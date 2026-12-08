'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

function evaluate(expression, github) {
  return vm.runInNewContext(expression, { github, always: () => true }, { timeout: 1000 });
}
function expand(value, github) {
  return value.replace(/\$\{\{([\s\S]*?)\}\}/g, (_, expr) => evaluate(expr, github));
}

for (const [file, job, requiredName] of [
  ['quality-check.yml', 'gate', 'PR Gate'],
  ['mobile-performance.yml', 'lighthouse', 'lighthouse'],
]) {
  test(`${requiredName}: Draftは必須名を上書きせず、readyで実検証する`, () => {
    const source = fs.readFileSync(path.join(__dirname, '../.github/workflows', file), 'utf8').replace(/\r\n/g, '\n');
    const body = source.split(`\n  ${job}:\n`)[1];
    assert.ok(body);
    const condition = body.match(/^    if: \$\{\{ (.*?) \}\}$/m)[1];
    const name = body.match(/^    name: (.+)$/m)[1];
    const group = source.match(/^  group: (.+)$/m)[1];
    for (const action of ['opened', 'synchronize', 'reopened', 'ready_for_review', 'converted_to_draft']) {
      assert.ok(source.match(/types: \[(.*?)\]/)[1].split(',').map(x => x.trim()).includes(action));
      for (const draft of [true, false]) {
        const github = { event_name: 'pull_request', head_ref: 'fix/example', ref: 'refs/pull/1/merge',
          run_id: 100, event: { action, pull_request: { number: 1, draft } } };
        assert.equal(evaluate(condition, github), !draft);
        assert.equal(expand(name, github) === requiredName, !draft);
        const next = { ...github, run_id: 101 };
        assert.equal(expand(group, github) === expand(group, next), !draft,
          '実検証だけ同じPRの旧実行をまとめ、Draftイベントで実検証をcancelしない');
        const ready = { ...github, event: { ...github.event, pull_request: { number: 1, draft: false } } };
        if (draft) assert.notEqual(expand(group, github), expand(group, ready));
      }
    }
    for (const event_name of ['workflow_dispatch', ...(file === 'mobile-performance.yml' ? ['schedule'] : [])]) {
      const github = { event_name, event: {}, ref: 'refs/heads/main', run_id: 102 };
      assert.equal(evaluate(condition, github), true);
      assert.equal(expand(name, github), requiredName);
    }
  });
}

test('PR Gateは全シャードでDraftを除外し、1シャードでもsuccess以外ならfail-closedで止める', () => {
  const { execFileSync } = require('node:child_process');
  const { spawnSync } = require('node:child_process');
  const source = fs.readFileSync(path.join(__dirname, '../.github/workflows/quality-check.yml'), 'utf8').replace(/\r\n/g, '\n');
  for (const jobName of ['preflight', 'browser', 'gate']) {
    const block = source.split(`\n  ${jobName}:\n`)[1].split(/\n  [a-z_]+:\n/)[0];
    const condition = block.match(/^    if: \$\{\{ (.*?) \}\}$/m)?.[1];
    assert.ok(condition, `${jobName}: if condition missing`);
    assert.equal(evaluate(condition, { event_name: 'pull_request', event: { pull_request: { draft: true } } }), false, jobName);
    assert.equal(evaluate(condition, { event_name: 'pull_request', event: { pull_request: { draft: false } } }), true, jobName);
  }
  const gateBlock = source.split('\n  gate:\n')[1];
  const gateScript = gateBlock.split('run: |\n')[1].replace(/^ {10}/gm, '');
  const bash = process.platform === 'win32' ? execFileSync('git', ['var', 'GIT_SHELL_PATH'], { encoding: 'utf8' }).trim() : 'bash';
  assert.equal(spawnSync(bash, ['-s'], {
    input: gateScript, encoding: 'utf8',
    env: { ...process.env, PREFLIGHT_RESULT: 'success', BROWSER_RESULT: 'success' }
  }).status, 0);
  for (const bad of ['failure', 'cancelled', 'skipped']) {
    assert.notEqual(spawnSync(bash, ['-s'], {
      input: gateScript, encoding: 'utf8',
      env: { ...process.env, PREFLIGHT_RESULT: 'success', BROWSER_RESULT: bad }
    }).status, 0, bad);
  }
});
