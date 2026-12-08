'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { createPhaseRunner } = require('../.github/scripts/ci-phase-runner.cjs');
const { classifyPhase, classifyJob, cleanError, finalize } = require('../.github/scripts/ci-evidence.cjs');
const { MAX_NAVIGATION_ATTEMPTS, withNavigationRetry } = require('../.github/scripts/browser-navigation-retry.cjs');
const { classifyDeployImpact } = require('../.github/scripts/detect-deploy-impact.cjs');
const root = path.resolve(__dirname, '..');
function temporary(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'playpoint-ci-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('上流失敗は依存工程だけを止め、独立工程を続行し全体を失敗にする', t => {
  const outputPath = path.join(temporary(t), 'phases.json');
  const runner = createPhaseRunner({ outputPath });
  const ran = [];
  runner.run({ id: 'build', name: 'build', deterministic: true }, () => ({ status: 1 }));
  runner.run({ id: 'minify', name: 'minify', dependsOn: ['build'] }, () => { throw new Error('must not run'); });
  runner.run({ id: 'post', name: 'post', dependsOn: ['minify'] }, () => { throw new Error('must not run'); });
  runner.run({ id: 'regression', name: 'regression' }, () => { ran.push('regression'); return { status: 0 }; });
  assert.deepEqual(ran, ['regression']);
  const report = runner.finish();
  assert.equal(report.passed, false);
  assert.deepEqual(report.phases.map(p => p.classification), ['DETERMINISTIC_FAIL', 'UPSTREAM_SKIPPED', 'UPSTREAM_SKIPPED', 'PASS']);
  assert.deepEqual(report.phases[1].blockedBy, ['build']);
  assert.deepEqual(JSON.parse(fs.readFileSync(outputPath)), report);
});
test('全工程成功と空の実行を区別し、未定義・重複の工程IDを拒否する', () => {
  const runner = createPhaseRunner({});
  assert.equal(runner.finish().passed, false);
  assert.throws(() => runner.run({ id: 'child', dependsOn: ['missing'] }, () => ({ status: 0 })), /未定義/);
  runner.run({ id: 'one', name: 'one' }, () => ({ status: 0 }));
  runner.run({ id: 'two', name: 'two', dependsOn: ['one'] }, () => ({ status: 0 }));
  assert.throws(() => runner.run({ id: 'one' }, () => ({ status: 0 })), /重複/);
  assert.equal(runner.finish().passed, true);
});
test('通常の検査例外を環境故障と断定せず、起動不能・中断を区別する', () => {
  assert.equal(classifyPhase({ status: 1 }), 'CHECK_FAIL');
  assert.equal(classifyPhase({ error: new Error('assertion') }), 'CHECK_FAIL');
  assert.equal(classifyPhase({ error: { code: 'ENOENT' } }), 'ENVIRONMENT_FAIL');
  assert.equal(classifyPhase({ signal: 'SIGTERM' }), 'CANCELLED');
  assert.equal(classifyJob('cancelled', {}), 'CANCELLED');
  assert.equal(classifyJob('cancelled', {}, true), 'CANCELLED_BY_NEW_COMMIT');
  assert.equal(classifyJob('failure', { ci_browser: { outcome: 'failure' } }), 'ENVIRONMENT_FAIL');
  assert.equal(classifyJob('failure', { test: { outcome: 'failure' } }), 'CHECK_FAIL');
  assert.equal(classifyJob('success', { test: { outcome: 'failure', conclusion: 'success' } }), 'CHECK_FAIL');
});
test('例外で中断した工程もjournalに残り成功しない', t => {
  const outputPath = path.join(temporary(t), 'phases.json');
  const runner = createPhaseRunner({ outputPath });
  runner.run({ id: 'throw', name: 'throw' }, () => { throw new Error('unexpected failure'); });
  const report = runner.finish();
  assert.equal(report.passed, false);
  assert.equal(report.phases[0].error, 'unexpected failure');
  assert.equal(report.phases[0].classification, 'CHECK_FAIL');
});
test('初回navigation失敗と再試行成功を両方保存する', async () => {
  const events = [], delays = [];
  let calls = 0;
  const result = await withNavigationRetry({ url: 'https://user:password@example.com/test?q=secret#fragment',
    operation: async () => { if (++calls === 1) throw new Error('timeout'); return 'page'; },
    delay: async ms => delays.push(ms), onAttempt: item => events.push(item) });
  assert.equal(result, 'page');
  assert.equal(calls, 2);
  assert.deepEqual(delays, [1000]);
  assert.deepEqual(events.map(e => e.classification), ['CHECK_FAIL', 'FLAKY_RECOVERED']);
  assert.deepEqual(events.map(e => e.attempt), [1, 2]);
  assert.ok(events.every(e => e.url === 'https://example.com/test'));
});
test('navigationはSSOT上限までで失敗を伝播し、初回成功を再試行しない', async () => {
  assert.ok(Number.isInteger(MAX_NAVIGATION_ATTEMPTS) && MAX_NAVIGATION_ATTEMPTS >= 1 && MAX_NAVIGATION_ATTEMPTS <= 5);
  const events = [];
  await assert.rejects(withNavigationRetry({ url: 'https://example.com/', operation: async () => { throw new Error('still failing'); },
    delay: async () => {}, onAttempt: item => events.push(item) }), /still failing/);
  assert.equal(events.length, MAX_NAVIGATION_ATTEMPTS);
  const success = [];
  await withNavigationRetry({ url: 'https://example.com/', operation: async () => true, delay: async () => { throw new Error('unexpected retry'); }, onAttempt: item => success.push(item) });
  assert.equal(success.length, 1);
  assert.equal(success[0].classification, 'PASS');
});
test('証跡保存の失敗をnavigationの失敗として再試行しない', async () => {
  let calls = 0;
  await assert.rejects(withNavigationRetry({ url: 'https://example.com/', operation: async () => ++calls,
    delay: async () => {}, onAttempt: () => { throw new Error('disk full'); } }), /disk full/);
  assert.equal(calls, 1);
  await assert.rejects(withNavigationRetry({ maxAttempts: MAX_NAVIGATION_ATTEMPTS + 1 }), new RegExp(`1\\.\\.${MAX_NAVIGATION_ATTEMPTS}`));
  assert.equal(cleanError(new Error('timeout https://u:pw@example.com/path?q=token\nsecond line')), 'timeout https://example.com/path');
});
test('job証跡は任意の環境変数・step outputs・event本文を記録しない', t => {
  const dir = temporary(t);
  const eventFile = path.join(dir, 'event.json');
  fs.writeFileSync(eventFile, JSON.stringify({ secret: 'private-event-value', pull_request: { head: { sha: 'a'.repeat(40) }, base: { sha: 'b'.repeat(40) } } }));
  const env = { ...process.env, CI_EVIDENCE_DIR: dir, GITHUB_EVENT_PATH: eventFile, GITHUB_SHA: 'c'.repeat(40),
    GITHUB_RUN_ID: '123', GITHUB_RUN_ATTEMPT: '2', GITHUB_JOB: 'test', CI_JOB_STATUS: 'failure',
    GITHUB_STEP_SUMMARY: path.join(dir, 'summary.md'), SECRET_SENTINEL: 'private-environment-value',
    CI_STEPS_JSON: JSON.stringify({ gate: { outcome: 'failure', conclusion: 'failure', outputs: { token: 'private-output-value' } } }) };
  const result = finalize(env);
  assert.equal(result.source.prHeadSha, 'a'.repeat(40));
  assert.equal(result.source.eventSha, 'c'.repeat(40));
  assert.equal(result.run.attempt, '2');
  assert.equal(result.classification, 'CHECK_FAIL');
  const text = fs.readFileSync(path.join(dir, 'job-result.json'), 'utf8');
  assert.doesNotMatch(text, /private-(event|environment|output)-value/);
  assert.equal(result.fingerprint.length, 64);
});
test('共通CI runtimeの入力を配信判定へ含め、性能専用依存を分離する', () => {
  for (const file of ['.github/ci-runtime/package.json', '.github/ci-runtime/package-lock.json', '.github/ci-runtime/node-version',
    '.github/scripts/ci-evidence.cjs', '.github/scripts/ci-phase-runner.cjs', '.github/scripts/browser-navigation-retry.cjs']) {
    assert.equal(classifyDeployImpact(file).deploy, true, file);
  }
  assert.equal(classifyDeployImpact('.github/ci-runtime/lighthouse/package-lock.json').deploy, false);
});

// shell自体を実行するが、apt/npm/browserは一時PATHのstubで置き換える。
for (const [label, scenario, extra, expected] of [
  ['通常jobは性能依存をinstallしない', '', [], 0],
  ['性能jobだけ独立lockをinstallする', '', ['--performance'], 0],
  ['Node不一致はinstall前に停止する', 'node-mismatch', [], 2],
  ['公式索引の取得失敗はrunnerの索引へ一度だけ切り替える', 'index-fallback', [], 0],
  ['公式フォントの取得失敗はrunnerの索引から再開する', 'font-fallback', [], 0],
  ['公式のOS依存取得失敗はrunnerの候補で再計画する', 'deps-fallback', [], 0],
  ['両方の索引がタイムアウトしたら取得を止める', 'index-timeout', [], 124],
  ['両方のフォント取得がタイムアウトしたら導入しない', 'font-timeout', [], 124],
  ['両方のOS依存取得に失敗したら導入しない', 'deps-failure', [], 100],
  ['OS依存が揃っているときは追加取得を省く', 'deps-present', [], 0],
  ['想定外の依存一覧をaptへ渡さない', 'invalid-plan', [], 1],
  ['パッケージ設定の失敗は再試行せずに伝える', 'install-failure', [], 100],
  ['導入後の依存不足をブラウザ成功にしない', 'incomplete-install', [], 1],
  ['フォントが導入されていなければブラウザを起動しない', 'missing-font', [], 1],
  ['lockのinstall失敗を隠さない', 'npm-failure', [], 7],
  ['Chromium取得失敗をPATHのChromeで代替しない', 'browser-failure', [], 9]
]) {
  test(label, t => {
    if (process.platform === 'win32') return t.skip('shell stubはPOSIXのCIで検証する');
    const dir = temporary(t), bin = path.join(dir, 'bin'), runtime = path.join(dir, '.github/ci-runtime');
    fs.mkdirSync(bin); fs.mkdirSync(runtime, { recursive: true });
    fs.writeFileSync(path.join(runtime, 'package-lock.json'), '{}');
    fs.writeFileSync(path.join(runtime, 'node-version'), '22.23.2\n');
    const log = path.join(dir, 'commands.txt');
    for (const name of ['npm', 'fc-match', 'fake-chrome', 'dpkg-query']) {
      const body = name === 'npm' ? 'if [ "$SCENARIO" = npm-failure ]; then exit 7; fi\n'
        : name === 'dpkg-query' ? 'if [ "$SCENARIO" != missing-font ]; then echo "install ok installed"; fi\n' : '';
      fs.writeFileSync(path.join(bin, name), `#!/bin/bash\nprintf '%s\\n' "${name} $*" >> "$MOCK_LOG"\n${body}exit 0\n`, { mode: 0o755 });
    }
    fs.writeFileSync(path.join(bin, 'timeout'), `#!/bin/bash
printf '%s\\n' "timeout $1 $2" >> "$MOCK_LOG"
shift 2
exec "$@"
`, { mode: 0o755 });
    fs.writeFileSync(path.join(bin, 'sudo'), `#!/bin/bash
set -eu
config=\${1#APT_CONFIG=}
shift
[[ $1 == apt-get ]] || exit 99
route=runner
if [[ $config != /dev/null ]]; then
  route=ubuntu
  sources=$(sed -n 's/^Dir::Etc::sourcelist "\\(.*\\)";$/\\1/p' "$config")
  cat "$sources" >> "$MOCK_LOG"
fi
printf '%s\\n' "apt $route $*" >> "$MOCK_LOG"
case "$*" in
  *" update "*) [[ $SCENARIO != index-timeout && $route/$SCENARIO != ubuntu/index-fallback ]] || exit 124 ;;
  *--download-only*fonts-noto-cjk*) [[ $SCENARIO != font-timeout && $route/$SCENARIO != ubuntu/font-fallback ]] || exit 124 ;;
  *--download-only*) [[ $SCENARIO != deps-failure && $route/$SCENARIO != ubuntu/deps-fallback ]] || exit 100 ;;
  *--no-download*) [[ $SCENARIO != install-failure ]] || exit 100; touch "$MOCK_BIN/installed" ;;
  *) exit 98 ;;
esac
`, { mode: 0o755 });
    fs.writeFileSync(path.join(bin, 'node'), `#!/bin/bash
printf '%s\\n' "node $*" >> "$MOCK_LOG"
if [ "$1" = -p ]; then
  if [[ "$2" == *process.versions.node* ]]; then
    if [ "$SCENARIO" = node-mismatch ]; then echo 0.0.0; else echo 22.23.2; fi
  else echo "$MOCK_BIN/fake-chrome"; fi
elif [[ "$*" == *"install-deps --dry-run chromium" ]]; then
  if [[ $SCENARIO == invalid-plan ]]; then printf 'Missing system dependencies (2):\\n  liba\\n  --bad-option\\n'; exit 1; fi
  if [[ $SCENARIO != deps-present && ( ! -f "$MOCK_BIN/installed" || $SCENARIO == incomplete-install ) ]]; then
    library=libexample:amd64
    if [[ $APT_CONFIG == /dev/null ]]; then library=libalternate; fi
    printf 'Missing system dependencies (2):\\n  fonts-liberation\\n  %s\\n' "$library"
    exit 1
  fi
elif [[ "$*" == *"install --no-shell chromium" && $SCENARIO == browser-failure ]]; then exit 9; fi
`, { mode: 0o755 });
    const result = spawnSync('bash', [path.join(root, '.github/scripts/setup-browser-runtime.sh'), ...extra], {
      encoding: 'utf8', env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH, MOCK_BIN: bin, MOCK_LOG: log,
        SCENARIO: scenario, GITHUB_ENV: path.join(dir, 'env'), GITHUB_WORKSPACE: dir, RUNNER_TEMP: dir } });
    assert.equal(result.status, expected, result.stdout + result.stderr);
    const commands = fs.readFileSync(log, 'utf8');
    const routes = [...commands.matchAll(/^apt (ubuntu|runner) .* update -qq$/gm)].map(match => match[1]);
    if (['node-mismatch', 'npm-failure'].includes(scenario)) {
      assert.equal(routes.length, 0);
    } else {
      const fallback = /fallback|timeout|deps-failure|invalid-plan/.test(scenario);
      assert.deepEqual(routes, fallback ? ['ubuntu', 'runner'] : ['ubuntu']);
      assert.match(commands, /signed-by=\/usr\/share\/keyrings\/ubuntu-archive-keyring\.gpg\] https:\/\/archive\.ubuntu\.com\/ubuntu noble-updates main universe/);
      assert.match(commands, /https:\/\/security\.ubuntu\.com\/ubuntu noble-security main universe/);
    }
    if (expected === 0) {
      assert.equal((commands.match(/^npm ci/gm) || []).length, extra.length ? 2 : 1);
      const installed = commands.split('\n').filter(line => line.startsWith('apt ') && line.includes('--no-download'));
      assert.equal(installed.length, 1);
      assert.match(installed[0], /install -y --no-install-recommends fonts-noto-cjk/);
      if (scenario === 'deps-present') assert.doesNotMatch(commands, /--download-only .*fonts-liberation/);
      else assert.ok(installed[0].endsWith('fonts-liberation ' + (routes.includes('runner') ? 'libalternate' : 'libexample:amd64')));
      assert.match(commands, /timeout --kill-after=10s 90s/);
      assert.match(commands, /timeout --kill-after=10s 120s/);
      assert.match(commands, /Acquire::Retries=1.*APT::Update::Error-Mode=any/);
      assert.match(commands, /--no-download[^\n]*\nnode [^\n]*install-deps --dry-run chromium\n/);
      assert.match(result.stdout, /\[browser-runtime\] chromium \d+s \(exit 0\)/);
      assert.match(fs.readFileSync(path.join(dir, 'env'), 'utf8'), /CHROME_PATH=.*fake-chrome/);
    } else {
      assert.equal(fs.existsSync(path.join(dir, 'env')), false);
      if (scenario === 'node-mismatch') assert.doesNotMatch(commands, /npm|sudo/);
      if (scenario !== 'browser-failure') assert.doesNotMatch(commands, / install --no-shell chromium/);
      if (['index-timeout', 'font-timeout', 'deps-failure', 'invalid-plan'].includes(scenario)) assert.doesNotMatch(commands, /--no-download|--bad-option/);
    }
  });
}

test('PLAYWRIGHT_BROWSERS_PATH配下の検証済みキャッシュがあるときだけChromium再取得を省く', t => {
  if (process.platform === 'win32') return t.skip('shell stubはPOSIXのCIで検証する');
  const dir = temporary(t), bin = path.join(dir, 'bin'), runtime = path.join(dir, '.github/ci-runtime');
  const cachedChrome = path.join(dir, 'playpoint-browsers/chromium-1234/chrome-linux/chrome');
  fs.mkdirSync(bin); fs.mkdirSync(runtime, { recursive: true });
  fs.mkdirSync(path.dirname(cachedChrome), { recursive: true });
  fs.writeFileSync(path.join(runtime, 'package-lock.json'), '{}');
  fs.writeFileSync(path.join(runtime, 'node-version'), '22.23.2\n');
  const log = path.join(dir, 'commands.txt');
  for (const name of ['npm', 'fc-match', 'dpkg-query']) {
    const body = name === 'dpkg-query' ? 'echo "install ok installed"\n' : '';
    fs.writeFileSync(path.join(bin, name), `#!/bin/bash\nprintf '%s\\n' "${name} $*" >> "$MOCK_LOG"\n${body}exit 0\n`, { mode: 0o755 });
  }
  fs.writeFileSync(cachedChrome, '#!/bin/bash\necho "Chromium 140.0.0.0"\n', { mode: 0o755 });
  fs.writeFileSync(path.join(bin, 'timeout'), '#!/bin/bash\nshift 2\nexec "$@"\n', { mode: 0o755 });
  fs.writeFileSync(path.join(bin, 'sudo'), '#!/bin/bash\nshift; [[ $1 == apt-get ]] || exit 99\nexit 0\n', { mode: 0o755 });
  fs.writeFileSync(path.join(bin, 'node'), `#!/bin/bash
printf '%s\\n' "node $*" >> "$MOCK_LOG"
if [ "$1" = -p ]; then
  if [[ "$2" == *process.versions.node* ]]; then echo 22.23.2
  else echo "$CACHED_CHROME"; fi
fi
`, { mode: 0o755 });
  const result = spawnSync('bash', [path.join(root, '.github/scripts/setup-browser-runtime.sh')], {
    encoding: 'utf8',
    env: {
      ...process.env, PATH: bin + path.delimiter + process.env.PATH,
      MOCK_LOG: log, CACHED_CHROME: cachedChrome,
      GITHUB_ENV: path.join(dir, 'env'), GITHUB_WORKSPACE: dir, RUNNER_TEMP: dir,
    },
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /\[browser-runtime\] chromium cache hit/);
  assert.doesNotMatch(fs.readFileSync(log, 'utf8'), /install --no-shell chromium/);
  assert.match(fs.readFileSync(path.join(dir, 'env'), 'utf8'), /CHROME_PATH=.*playpoint-browsers/);
});

test('PLAYPOINT_APT_CACHE_DIRが一致すればapt通信を省き、不一致時は公式aptへ戻る', t => {
  if (process.platform === 'win32') return t.skip('shell stubはPOSIXのCIで検証する');
  const crypto = require('node:crypto');
  const execFileSync = require('node:child_process').execFileSync;
  for (const scenario of ['hit', 'stale']) {
    const dir = temporary(t), bin = path.join(dir, 'bin'), runtime = path.join(dir, '.github/ci-runtime');
    const aptCache = path.join(dir, 'playpoint-apt-cache');
    fs.mkdirSync(bin); fs.mkdirSync(runtime, { recursive: true }); fs.mkdirSync(aptCache, { recursive: true });
    fs.writeFileSync(path.join(runtime, 'package-lock.json'), '{"lockfileVersion":3}');
    fs.writeFileSync(path.join(runtime, 'node-version'), '22.23.2\n');
    const osVersion = execFileSync('bash', ['-c', '. /etc/os-release 2>/dev/null && printf "%s" "${VERSION_ID:-unknown}" || printf "unknown"'], { encoding: 'utf8' });
    const lockSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(runtime, 'package-lock.json'))).digest('hex');
    fs.writeFileSync(path.join(aptCache, 'ready.manifest'), `${scenario === 'hit' ? osVersion : 'stale'}:${lockSha}\n`);
    fs.writeFileSync(path.join(aptCache, 'fonts-noto-cjk.deb'), 'deb-stub');
    const log = path.join(dir, 'commands.txt');
    for (const name of ['npm', 'fc-match', 'fake-chrome', 'dpkg-query']) {
      const body = name === 'dpkg-query' ? 'echo "install ok installed"\n' : '';
      fs.writeFileSync(path.join(bin, name), `#!/bin/bash\nprintf '%s\\n' "${name} $*" >> "$MOCK_LOG"\n${body}exit 0\n`, { mode: 0o755 });
    }
    fs.writeFileSync(path.join(bin, 'fake-chrome'), '#!/bin/bash\necho "Chromium 140.0.0.0"\n', { mode: 0o755 });
    fs.writeFileSync(path.join(bin, 'timeout'), '#!/bin/bash\nshift 2\nexec "$@"\n', { mode: 0o755 });
    fs.writeFileSync(path.join(bin, 'sudo'), `#!/bin/bash
printf '%s\\n' "sudo $*" >> "$MOCK_LOG"
if [ "$1" = dpkg ]; then exit 0; fi
shift
[[ $1 == apt-get ]] || exit 99
exit 0
`, { mode: 0o755 });
    fs.writeFileSync(path.join(bin, 'node'), `#!/bin/bash
printf '%s\\n' "node $*" >> "$MOCK_LOG"
if [ "$1" = -p ]; then
  if [[ "$2" == *process.versions.node* ]]; then echo 22.23.2
  else echo "$MOCK_BIN/fake-chrome"; fi
fi
`, { mode: 0o755 });
    const result = spawnSync('bash', [path.join(root, '.github/scripts/setup-browser-runtime.sh')], {
      encoding: 'utf8',
      env: {
        ...process.env, PATH: bin + path.delimiter + process.env.PATH,
        MOCK_BIN: bin, MOCK_LOG: log, PLAYPOINT_APT_CACHE_DIR: aptCache,
        GITHUB_ENV: path.join(dir, 'env'), GITHUB_WORKSPACE: dir, RUNNER_TEMP: dir,
      },
    });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const commands = fs.readFileSync(log, 'utf8');
    if (scenario === 'hit') {
      assert.match(result.stdout, /\[browser-runtime\] apt cache hit/);
      assert.match(commands, /^sudo dpkg -i --force-same-version/m);
      assert.doesNotMatch(commands, /apt-get/);
    } else {
      assert.doesNotMatch(result.stdout, /\[browser-runtime\] apt cache hit/);
      assert.match(commands, /apt-get .* update -qq/);
    }
    assert.match(fs.readFileSync(path.join(dir, 'env'), 'utf8'), /CHROME_PATH=.*fake-chrome/);
  }
});

test('構文検査は取得したnode_modulesを除外するが正本の壊れたJSは落とす', t => {
  const dir = temporary(t), scripts = path.join(dir, '.github/scripts');
  fs.mkdirSync(scripts, { recursive: true });
  const checker = path.join(scripts, 'verify-js-syntax.cjs');
  fs.copyFileSync(path.join(root, '.github/scripts/verify-js-syntax.cjs'), checker);
  for (const name of ['smoke-test.cjs', 'verify-build-output.cjs']) fs.writeFileSync(path.join(scripts, name), 'const valid = true;');
  const dependency = path.join(dir, '.github/ci-runtime/node_modules/fixture');
  fs.mkdirSync(dependency, { recursive: true });
  fs.writeFileSync(path.join(dependency, 'not-node-fixture.js'), 'this is invalid js !');
  const before = spawnSync(process.execPath, [checker], { encoding: 'utf8' });
  assert.equal(before.status, 0, before.stderr);
  fs.writeFileSync(path.join(scripts, 'owned-broken.cjs'), 'const = ;');
  const after = spawnSync(process.execPath, [checker], { encoding: 'utf8' });
  assert.notEqual(after.status, 0);
  assert.match(after.stderr, /owned-broken\.cjs/);
});


test('証跡アップロードだけの失敗を本番検証失敗と区別し、混在する本物の失敗は隠さない', () => {
  const upload = { outcome: 'failure', conclusion: 'success' };
  assert.equal(classifyJob('success', { upload_production_browser_evidence: upload }), 'OBSERVABILITY_FAIL');
  assert.equal(classifyJob('failure', { upload_rollback_browser_evidence: { outcome: 'failure', conclusion: 'failure' } }), 'OBSERVABILITY_FAIL');
  assert.equal(classifyJob('failure', { upload_production_browser_evidence: upload, 'production-browser': { outcome: 'failure' } }), 'CHECK_FAIL');
  assert.equal(classifyJob('success', { unknown_check: upload }), 'CHECK_FAIL');
  assert.equal(classifyJob('cancelled', { upload_production_browser_evidence: upload }), 'CANCELLED');
});


// 採色待機は描画の安定だけを待ち、4.5の閾値・失敗・時間上限を保持する。
{
const vm = require('node:vm');
const source = fs.readFileSync(path.join(root, '.github/scripts/browser-reading-ui.cjs'), 'utf8');
const helperStart = source.indexOf('  async function palette(');
const helperEnd = source.indexOf('\n  try {', helperStart);
const blockStart = source.indexOf("        if (await page.locator('html').getAttribute('data-reading-theme')");
const blockEnd = source.indexOf('        const bg = await page.evaluate', blockStart);
assert(helperStart >= 0 && helperEnd > helperStart && blockStart >= 0 && blockEnd > blockStart, 'Exact source extraction anchors must exist');
const helper = source.slice(helperStart, helperEnd);
const block = source.slice(blockStart, blockEnd);

async function runScenario(options = {}) {
  const theme = options.theme || 'dark';
  const state = { frame: 0, now: 0, samples: 0, rAF: new Map(), timers: new Map(), nextId: 1, chosen: 0 };
  const background = options.background || (theme === 'dark' ? 'rgb(17, 25, 35)' : 'rgb(244, 247, 251)');
  const foreground = options.foreground || (theme === 'dark' ? 'rgb(235, 240, 247)' : 'rgb(25, 52, 56)');
  const staleForeground = theme === 'dark' ? 'rgb(25, 52, 56)' : 'rgb(235, 240, 247)';
  const body = { key: 'body', parentElement: null };
  function animations() {
    if (options.throwAnimation) throw Error('Synthetic animation inspection fault');
    if (state.frame >= (options.animationFrames || 0)) return [];
    const animation = { playState: options.pendingAnimation ? 'idle' : 'running', pending: Boolean(options.pendingAnimation) };
    if (options.keyframeProperty) animation.effect = { getKeyframes: () => [{ [options.keyframeProperty]: foreground }, { [options.keyframeProperty]: staleForeground }] };
    else animation.transitionProperty = options.transitionProperty || 'color';
    return [animation];
  }
  const elements = Object.fromEntries(['h1', '.article-card h3', '.article-card time', '#sort-toggle', '#search-input', '.card-category'].map(key => [key, [{ key, parentElement: body, getClientRects: () => [{}], getAnimations: () => options.ancestorAnimation ? [] : animations() }]]));
  body.getAnimations = () => options.ancestorAnimation ? animations() : [];
  if (options.hiddenAnimation) elements.h1.push({ key: 'h1', parentElement: body, getClientRects: () => [], getAnimations: () => [{ playState: 'running', transitionProperty: 'color' }] });
  const style = element => {
    if (element === body) return { backgroundColor: options.bodyNotReady ? 'rgb(128, 128, 128)' : background, color: foreground, visibility: 'visible' };
    if (options.throwSample && state.frame >= 2) throw Error('Synthetic color sampling fault');
    state.samples++;
    const delayed = state.frame < (element.key === '.card-category' ? (options.categoryDelay ?? options.delay ?? 0) : options.delay || 0);
    const bad = options.bad || delayed || state.frame >= (options.badAfter ?? Infinity);
    const color = options.flap ? (state.frame % 2 ? foreground : staleForeground) : bad ? staleForeground : foreground;
    return { color, backgroundColor: 'rgba(0, 0, 0, 0)', visibility: 'visible' };
  };
  const page = {
    locator(selector) {
      if (selector === 'html') return { getAttribute: async () => theme };
      if (selector === '.guide-header .brand') return { isVisible: async () => true, innerText: async () => 'Play Points まとめニュース' };
      if (selector === '.card-category:visible') return { count: async () => options.category ? 1 : 0 };
      throw Error('Unexpected locator ' + selector);
    },
    async waitForFunction(fn, arg) { if (!fn(arg)) throw Error('Requested theme surface timeout'); },
    async evaluate(fn, arg) { return fn(arg); }
  };
  const context = vm.createContext({
    assert, page, theme, width: 390,
    chooseTheme: async () => { state.chosen++; },
    document: { documentElement: { dataset: { readingTheme: theme } }, body, querySelectorAll: selector => selector === options.missing ? [] : elements[selector] || [] },
    getComputedStyle: style,
    performance: { now: () => state.now },
    requestAnimationFrame(fn) { const id = state.nextId++; state.rAF.set(id, fn); return id; },
    cancelAnimationFrame(id) { state.rAF.delete(id); },
    setTimeout(fn, delay) { const id = state.nextId++; state.timers.set(id, { fn, at: state.now + delay }); return id; },
    clearTimeout(id) { state.timers.delete(id); }
  });
  let finished = false, result, failure;
  const operation = options.direct ? "return await palette(page, ['h1']);" : block + '\n return samples;';
  const task = vm.runInContext(helper + '\n(async () => {\n' + operation + '\n })()', context);
  task.then(value => { result = value; finished = true; }, error => { failure = error; finished = true; });
  // 模擬描画時計を進める前に通常の非同期処理を完了させる。
  for (let i = 0; i < 8; i++) await new Promise(setImmediate);
  for (let tick = 0; !finished && tick < 700; tick++) {
    state.now += 16;
    if (!options.frozenFrames) {
      state.frame++;
      const callbacks = [...state.rAF.values()]; state.rAF.clear();
      for (const callback of callbacks) callback(state.now);
    }
    for (const [id, timer] of [...state.timers]) if (timer.at <= state.now) { state.timers.delete(id); timer.fn(); }
    for (let i = 0; i < 4; i++) await new Promise(setImmediate);
  }
  assert(finished, 'Operation exceeded 11,200 ms synthetic bounded observation');
  assert.equal(state.timers.size, 0, 'No timer leaked after completion');
  assert.equal(state.rAF.size, 0, 'No animation callback leaked after completion');
  if (failure) throw failure;
  return { result, state };
}

test('settled dark palette keeps strict gate', async () => { const r = await runScenario(); assert(r.result.every(x => x.ratio >= 4.5)); });
test('settled light palette keeps strict gate', async () => { const r = await runScenario({ theme: 'light' }); assert(r.result.every(x => x.ratio >= 4.5)); });
test('dark surface ready before foreground must not sample stale text', async () => { const r = await runScenario({ delay: 3 }); assert(r.state.frame >= 3); });
test('light surface ready before foreground must not sample stale text', async () => { const r = await runScenario({ theme: 'light', delay: 3 }); assert(r.state.frame >= 3); });
test('optional category participates in the same settled sample', async () => { const r = await runScenario({ category: true, categoryDelay: 3 }); assert(r.result.some(x => x.selector === '.card-category')); });
test('permanent bad dark contrast still fails', async () => { await assert.rejects(runScenario({ bad: true }), /dark\/390/); });
test('permanent bad light contrast still fails', async () => { await assert.rejects(runScenario({ theme: 'light', bad: true }), /light\/390/); });
for (const missing of ['h1', '.article-card h3', '.article-card time', '#sort-toggle', '#search-input']) {
  test('missing selector remains failure: ' + missing, async () => { await assert.rejects(runScenario({ missing }), /missing/); });
}
test('missing visible category remains failure', async () => { await assert.rejects(runScenario({ category: true, missing: '.card-category' }), /missing/); });
test('a wrong theme surface still fails', async () => { await assert.rejects(runScenario({ bodyNotReady: true }), /surface timeout/); });
test('never-settling colors fail within bounded timeout', async () => { await assert.rejects(runScenario({ flap: true }), /did not settle/); });
test('paused animation frames fail within bounded timeout', async () => { await assert.rejects(runScenario({ frozenFrames: true }), /did not settle/); });
test('running color animation is not taken as settled', async () => { const r = await runScenario({ animationFrames: 8, delay: 6 }); assert(r.state.frame >= 8); });
test('persistently running animation times out', async () => { await assert.rejects(runScenario({ animationFrames: Infinity }), /did not settle/); });
test('source keeps exact 4.5 gate and no contrast-based retry', () => {
  assert.match(block, /sample\.ratio>=4\.5/);
  const settling = helper.slice(helper.indexOf('if (!settle)'));
  if (settling) { assert.doesNotMatch(settling, /ratio\s*[><]=?/); assert.doesNotMatch(settling, /4\.5/); }
});


test('a stable failing palette is rejected before a later favorable value', async () => { await assert.rejects(runScenario({ delay: 8 }), /dark\/390/); });
test('non-color animations do not block palette readiness', async () => { const r = await runScenario({ animationFrames: Infinity, transitionProperty: 'transform' }); assert(r.result.every(x => x.ratio >= 4.5)); });
test('near-threshold 4.54 contrast passes unchanged', async () => { const r = await runScenario({ theme: 'light', background: 'rgb(255, 255, 255)', foreground: 'rgb(118, 118, 118)' }); assert(r.result[0].ratio > 4.5 && r.result[0].ratio < 4.6); });
test('near-threshold 4.48 contrast still fails', async () => { await assert.rejects(runScenario({ theme: 'light', background: 'rgb(255, 255, 255)', foreground: 'rgb(119, 119, 119)' }), /light\/390/); });
test('other palette callers retain immediate behavior by default', async () => { const r = await runScenario({ direct: true, frozenFrames: true }); assert.equal(r.state.frame, 0); assert(r.result[0].ratio >= 4.5); });
test('default palette still reports a bad ratio without hiding it', async () => { const r = await runScenario({ direct: true, bad: true }); assert(r.result[0].ratio < 4.5); });


test('CSSAnimation/WAAPI color keyframes wait beyond a stable initial step', async () => { const r = await runScenario({ keyframeProperty: 'color', animationFrames: 8, delay: 6 }); assert(r.state.frame >= 8); });
test('nonterminating color keyframes time out', async () => { await assert.rejects(runScenario({ keyframeProperty: 'color', animationFrames: Infinity }), /did not settle/); });
test('irrelevant transform keyframes do not block readiness', async () => { const r = await runScenario({ keyframeProperty: 'transform', animationFrames: Infinity }); assert(r.result[0].ratio >= 4.5); });
test('ancestor background-color keyframes participate in readiness', async () => { const r = await runScenario({ keyframeProperty: 'backgroundColor', animationFrames: 8, ancestorAnimation: true }); assert(r.state.frame >= 8); });
test('hidden matches do not delay visible palette', async () => { const r = await runScenario({ hiddenAnimation: true }); assert.equal(r.result.filter(x => x.selector === 'h1').length, 1); });
test('pending palette animation is awaited', async () => { const r = await runScenario({ pendingAnimation: true, animationFrames: 8 }); assert(r.state.frame >= 8); });


test('active keyframe animation cannot hide a later permanent failure', async () => { await assert.rejects(runScenario({ keyframeProperty: 'color', animationFrames: 8, badAfter: 8 }), /dark\/390/); });
test('sampling exception clears scheduled timer and frame', async () => { await assert.rejects(runScenario({ throwSample: true }), /Synthetic color sampling fault/); });
test('animation inspection exception clears scheduled timer and frame', async () => { await assert.rejects(runScenario({ throwAnimation: true }), /Synthetic animation inspection fault/); });

}
