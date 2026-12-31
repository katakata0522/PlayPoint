'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { runBrowserProcess, coreDeadlineMs, secondaryDeadlineMs } = require('../.github/scripts/run-release-browser-checks.cjs');

function fixture(t, source) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-release-browser-timeout-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const filename = path.join(directory, 'fixture.cjs');
  fs.writeFileSync(filename, source);
  return { directory, filename, options: { evidence: directory, timeoutMs: 1000 } };
}

test('本番Chromiumの個別期限は通常値に十分余裕を残し、総ジョブ期限より早い', () => {
  assert.equal(coreDeadlineMs, 480000);
  assert.equal(secondaryDeadlineMs, 300000);
  assert.ok(5 * secondaryDeadlineMs < 50 * 60 * 1000);
});

test('通常成功は従来どおり、期限後に誤った失敗証跡を残さない', async t => {
  const f = fixture(t, 'process.exit(0)');
  await runBrowserProcess(f.filename, [], f.options);
  assert.equal(fs.existsSync(path.join(f.directory, 'timeout-fixture.cjs.json')), false);
});

test('通常の非ゼロ終了を成功扱いしない', async t => {
  const f = fixture(t, 'process.exit(7)');
  await assert.rejects(runBrowserProcess(f.filename, [], f.options), /failed \(7\)/);
  assert.equal(fs.existsSync(path.join(f.directory, 'timeout-fixture.cjs.json')), false);
});

test('終わらない実子プロセスを期限で止め、失敗の証跡を保存する', async t => {
  const f = fixture(t, 'setInterval(() => {}, 1000)');
  const before = Date.now();
  await assert.rejects(runBrowserProcess(f.filename, [], f.options), /BROWSER_TIMEOUT/);
  assert.ok(Date.now() - before < 8000);
  const detail = JSON.parse(fs.readFileSync(path.join(f.directory, 'timeout-fixture.cjs.json')));
  assert.equal(detail.classification, 'BROWSER_TIMEOUT');
  assert.equal(detail.timeoutMs, 1000);
  assert.equal(detail.script, 'fixture.cjs');
  assert.ok(detail.elapsedMs >= 900);
});

test('Linuxでは停止した子だけでなく同じグループの孫プロセスも終了させる', async t => {
  if (process.platform !== 'linux') return t.skip('production process group test is Linux-only');
  const f = fixture(t, `const {spawn}=require('node:child_process'); const fs=require('node:fs'); const p=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'}); fs.writeFileSync(process.argv[2],String(p.pid)); setInterval(()=>{},1000);`);
  const pidFile = path.join(f.directory, 'pid');
  await assert.rejects(runBrowserProcess(f.filename, [pidFile], { ...f.options, timeoutMs: 1500 }), /BROWSER_TIMEOUT/);
  const pid = Number(fs.readFileSync(pidFile, 'utf8'));
  // A reaped process is absent; a zombie is no longer executing browser work.
  let gone = false;
  for (let i=0;i<20 && !gone;i++) {
    try { gone = /^\d+ \(.+\) Z /.test(fs.readFileSync(`/proc/${pid}/stat`, 'utf8')); } catch (e) { if (e.code === 'ENOENT') gone = true; else throw e; }
    if (!gone) await new Promise(r=>setTimeout(r,50));
  }
  assert.ok(gone, 'descendant must not keep executing after timeout');
});
