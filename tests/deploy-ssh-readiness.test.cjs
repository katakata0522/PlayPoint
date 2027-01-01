'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { runDeployTransport } = require('./helpers/deploy-transport-fixture.cjs');
const root = path.resolve(__dirname, '..');
const script = fs.readFileSync(path.join(root, '.github/scripts/deploy-rsync.sh'), 'utf8');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/deploy.yml'), 'utf8');
const mode = '--check-connectivity';
const limit = Number(script.match(/^CONNECTIVITY_MAX_ATTEMPTS=(\d+)$/m)[1]);

function verifyReadOnly(result) {
  for (const call of result.calls.filter(c=>c.command==='ssh')) {
    assert.equal(call.args.at(-1), 'true');
    for (const option of ['StrictHostKeyChecking=yes','BatchMode=yes','PasswordAuthentication=no','IdentitiesOnly=yes']) assert.ok(call.args.includes(option));
  }
  for (const call of result.calls.filter(c=>c.command==='timeout')) assert.deepEqual(call.args.slice(0,3), ['--kill-after=5s','25s','ssh']);
  assert.equal(result.calls.filter(c=>c.command==='rsync').length, 0);
}

test('通常時は読取専用probe一度で成功、待ち時間・転送なし', t=>{
  const r=runDeployTransport(t,{mode});if(!r)return;
  assert.equal(r.status,0,r.stderr);verifyReadOnly(r);
  assert.equal(r.calls.filter(c=>c.command==='ssh').length,1);
  assert.equal(r.calls.filter(c=>c.command==='sleep').length,0);
});

test('今回観測の5回の接続タイムアウト後、6回目が回復すれば同じrun内で進める', t=>{
  const r=runDeployTransport(t,{mode,sshExits:[255,255,255,255,255,0],sshErrors:['ssh: Connection timed out','ssh: Connection timed out','ssh: Connection timed out','ssh: Connection timed out','ssh: Connection timed out','']});if(!r)return;
  assert.equal(r.status,0,r.stderr);verifyReadOnly(r);
  assert.equal(r.calls.filter(c=>c.command==='ssh').length,6);
  assert.equal(r.calls.filter(c=>c.command==='sleep').length,5);
});

test('接続し続けられない時も有限回で失敗、snapshotやmirrorを開始しない',t=>{
  const r=runDeployTransport(t,{mode,sshExits:[255],sshErrors:['ssh: Connection timed out']});if(!r)return;
  assert.equal(limit,7);assert.equal(r.status,255,r.stderr);verifyReadOnly(r);
  assert.equal(r.calls.filter(c=>c.command==='ssh').length,limit);
  assert.equal(r.calls.filter(c=>c.command==='sleep').length,limit-1);
  assert.match(r.stderr,/before snapshot or production mutation/);
});

test('ホスト鍵と認証のエラーを通信障害扱いせず即時に失敗',t=>{
  for (const error of ['Host key verification failed.','WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!','Permission denied (publickey).','Load key: invalid format']) {
    const r=runDeployTransport(t,{mode,sshExits:[255],sshErrors:[error]});if(!r)return;
    assert.equal(r.status,2,r.stderr);verifyReadOnly(r);
    assert.equal(r.calls.filter(c=>c.command==='ssh').length,1);
    assert.equal(r.calls.filter(c=>c.command==='sleep').length,0);
  }
});

test('probeの強制期限切れのみ通信失敗として再試行する',t=>{
  for(const code of [124,137]){
    const r=runDeployTransport(t,{mode,timeoutExits:[code,0]});if(!r)return;
    assert.equal(r.status,0,r.stderr);verifyReadOnly(r);
    assert.equal(r.calls.filter(c=>c.command==='timeout').length,2);
    assert.equal(r.calls.filter(c=>c.command==='ssh').length,1);
    assert.match(r.stderr,/exceeded its deadline/);
  }
});

test('非通信エラーは再試行なし。正式配信はprobe→snapshot→検証→mirrorの順、既存復元ガード維持',t=>{
  const r=runDeployTransport(t,{mode,sshExits:[23]});if(!r)return;
  assert.equal(r.status,23);verifyReadOnly(r);
  assert.equal(r.calls.filter(c=>c.command==='sleep').length,0);
  const labels=['Setup SSH','Check Xserver connectivity before snapshot','Snapshot current verified production','Verify rollback snapshot before production mutation','Deploy strict public mirror via rsync','Verify production in Chromium before verified status','Publish verified deployment status'];
  const indices=labels.map(l=>workflow.indexOf('- name: '+l));
  assert.ok(indices.every((i,k)=>i>=0 && (!k||i>indices[k-1])));
  assert.match(workflow,/run: bash \.github\/scripts\/deploy-rsync\.sh --check-connectivity/);
  assert.match(workflow,/failure\(\) && steps\.rollback-snapshot\.outputs\.revision != ''/);
  assert.doesNotMatch(workflow,/actions:\s*write/);
});
