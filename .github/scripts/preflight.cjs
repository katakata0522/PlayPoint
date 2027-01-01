'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createPhaseRunner } = require('./ci-phase-runner.cjs');
const { evidenceDir } = require('./ci-evidence.cjs');
const { generatedFiles } = require('../../scripts/build-targets.cjs');
const { assetSyncMutableJsTargets, cssTargets, jsMinifyTargets = [] } = require('./minify.cjs');

const root = path.resolve(__dirname, '../..');
if (process.argv.includes('--analytics')) {
  if (process.argv.length !== 3) throw new Error('分析検証の引数が不正です');
  const { ANALYTICS_SCRIPTS, ANALYTICS_TESTS } = require('./detect-pr-gate-impact.cjs');
  const { Script } = require('node:vm');
  for (const filename of ANALYTICS_SCRIPTS) new Script(fs.readFileSync(path.join(root, filename), 'utf8'), { filename });
  const run = spawnSync(process.execPath, ['--test', ...ANALYTICS_TESTS], { cwd: root, stdio: 'inherit' });
  process.exit(run.status ?? 1);
}
const syntaxSnapshot = path.join(require('node:os').tmpdir(), 'playpoint-js-' + require('node:crypto').randomUUID() + '.json');
const prepareDeploy = process.argv.includes('--prepare-deploy');
const testFiles = fs.readdirSync(path.join(root, 'tests'))
  .filter(file => file.endsWith('.test.cjs'))
  .sort()
  .map(file => 'tests/' + file);
// 子プロセスの実時間を検査する既存1秒fixtureは、他のNode workerの起動競合を
// 混ぜずに検査する。期限・assertion・実子/孫の停止確認は変更しない。
const processDeadlineTest = 'tests/release-browser-timeout.test.cjs';
const parallelRegressionFiles = testFiles.filter(file => file !== processDeadlineTest);
// 全回帰は圧縮前に一度実行済み。圧縮後はCSS圧縮・asset version同期によって
// 実際に変わる配信境界（公開HTML/モジュール参照/Service Worker）だけ再検査する。
const postMinifyTestFiles = [
  'tests/static-calculator-delivery.test.cjs',
  'tests/runtime-module-guards.test.cjs'
];
// 通常検証では、CSS圧縮とasset version同期が触り得る公開資産を元へ戻す。
// --prepare-deploy は配信用の生成・圧縮差分だけを保持し、記事正規化は常にcheck-onlyで扱う。
const mutableFiles = [...new Set([...generatedFiles, ...cssTargets, ...assetSyncMutableJsTargets, ...jsMinifyTargets])];
const requiredPublicFiles = [
  'index.html',
  'en/index.html',
  'ko/index.html',
  'tw/index.html',
  'hk/index.html',
  'in/index.html',
  'pwa-launch.html'
];
const snapshots = new Map();
const failures = [];
const phases = createPhaseRunner({ outputPath: path.join(evidenceDir(), 'preflight.json'), metadata: { prepareDeploy } });
const phaseConfig = {
  'JavaScript構文検証': { id: 'syntax', deterministic: true },
  '生成物の再現性検証': { id: 'build-output', deterministic: true },
  '並列回帰テスト': { id: 'regression', dependsOn: ['required-tests'] },
  '子プロセス期限回帰テスト': { id: 'process-deadline-regression', dependsOn: ['required-tests'] },
  '公開アセット圧縮': { id: 'minify', dependsOn: ['syntax', 'public-files', 'build-output', 'required-tests'] },
  '圧縮後JavaScript構文検証': { id: 'post-minify-syntax', dependsOn: ['minify'], deterministic: true },
  '圧縮後の配信境界回帰テスト': { id: 'post-minify-tests', dependsOn: ['minify', 'post-minify-syntax'] }
};

function snapshotMutableFiles() {
  for (const relativePath of mutableFiles) {
    const absolutePath = path.join(root, relativePath);
    snapshots.set(relativePath, fs.existsSync(absolutePath)
      ? fs.readFileSync(absolutePath)
      : null);
  }
}

function restoreMutableFiles() {
  for (const [relativePath, content] of snapshots) {
    const absolutePath = path.join(root, relativePath);
    if (content === null) {
      fs.rmSync(absolutePath, { force: true });
      continue;
    }
    fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
    fs.writeFileSync(absolutePath, content);
  }
}

// 同じテスト実行を端末と保存済み証跡へ出力する。再実行や判定の書換えは行わない。
// 出力先は公開tree外の既存CI証跡ディレクトリ。失敗時も既存always()保管で取得できる。
function testArgs(files, reportName, isolated = false) {
  const concurrency = isolated ? 1 : Math.min(8, Math.max(4, (os.availableParallelism ? os.availableParallelism() : 2) * 2));
  return ['--test', `--test-concurrency=${concurrency}`, '--test-reporter=tap', '--test-reporter-destination=stdout',
    '--test-reporter=tap', '--test-reporter-destination=' + path.join(evidenceDir(), reportName), ...files];
}

function runPhase(name, command, args) {
  console.log('\n=== ' + name + ' ===');
  const phase = phases.run({ name, id: args[0], ...phaseConfig[name] }, () => spawnSync(command, args, {
    cwd: root, stdio: 'inherit', env: process.env
  }));
  if (!['PASS', 'UPSTREAM_SKIPPED'].includes(phase.classification)) {
    failures.push(name);
    if (phase.error) console.error(phase.error);
  }
}

function runInlinePhase(id, name, execute) {
  const before = failures.length;
  const phase = phases.run({ id, name, deterministic: true }, () => {
    execute();
    return { status: failures.length === before ? 0 : 1 };
  });
  if (phase.classification !== 'PASS' && failures.length === before) failures.push(name);
}

function verifyRequiredPublicFiles() {
  console.log('\n=== 公開必須ファイル検証 ===');
  const missingFiles = requiredPublicFiles.filter(relativePath => !fs.existsSync(path.join(root, relativePath)));

  if (missingFiles.length > 0) {
    missingFiles.forEach(relativePath => console.error('公開必須ファイルがありません: ' + relativePath));
    failures.push('公開必須ファイル検証');
    return;
  }

  console.log('公開必須ファイルが揃っています。');
}

function verifyRequiredTests() {
  if (testFiles.length === 0) throw new Error('全回帰テストが空です。自動探索へフォールバックしません。');
  if (!parallelRegressionFiles.length) throw new Error('並列回帰テストが空です。');
  for (const relativePath of [...postMinifyTestFiles, processDeadlineTest]) {
    const absolutePath = path.join(root, relativePath);
    if (!fs.existsSync(absolutePath) || !fs.statSync(absolutePath).isFile() || !testFiles.includes(relativePath)) {
      throw new Error('必須回帰テストがありません: ' + relativePath);
    }
  }
}

function serviceWorkerAssetToLocalPath(assetUrl) {
  const pathWithoutQuery = assetUrl.split(/[?#]/, 1)[0].replace(/^\.\//, '');
  return pathWithoutQuery === '' || pathWithoutQuery.endsWith('/')
    ? path.join(pathWithoutQuery, 'index.html')
    : pathWithoutQuery;
}

function verifyServiceWorkerPrecacheAssets() {
  console.log('\n=== Service Worker先読み対象検証 ===');
  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const assetsBlock = serviceWorker.match(/const ASSETS = \[([\s\S]*?)\];/);

  if (!assetsBlock) {
    console.error('sw.jsのASSETS定義を解析できません。');
    failures.push('Service Worker先読み対象検証');
    return;
  }

  const assetUrls = [...assetsBlock[1].matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1]);
  const missingAssets = assetUrls
    .map(assetUrl => ({ assetUrl, localPath: serviceWorkerAssetToLocalPath(assetUrl) }))
    .filter(({ localPath }) => !fs.existsSync(path.join(root, localPath)));

  if (missingAssets.length > 0) {
    missingAssets.forEach(({ assetUrl, localPath }) => {
      console.error(`Service Worker先読み対象がありません: ${assetUrl} -> ${localPath}`);
    });
    failures.push('Service Worker先読み対象検証');
    return;
  }

  console.log(`Service Worker先読み対象が揃っています（${assetUrls.length}件）。`);
}

snapshotMutableFiles();

try {
  runPhase('JavaScript構文検証', process.execPath, ['.github/scripts/verify-js-syntax.cjs', '--record', syntaxSnapshot]);
  runInlinePhase('required-tests', '必須テストの実行対象検証', verifyRequiredTests);
  runInlinePhase('public-files', '公開必須ファイル検証', () => { verifyRequiredPublicFiles(); });
  runPhase('生成物の再現性検証', process.execPath, ['.github/scripts/verify-build-output.cjs']);
  runInlinePhase('sw-precache', 'Service Worker先読み対象検証', () => { verifyServiceWorkerPrecacheAssets(); });
  runPhase('最新情報ハブ鮮度検証', process.execPath, ['scripts/latest-hub-audit.cjs', '--fresh']);
  runPhase('公開記事の検索意図・内部リンク検証', process.execPath, ['scripts/article-content-navigation-normalize.cjs', '--check']);
  runPhase('記事Design System 2.0監査', process.execPath, ['scripts/article-design-system-audit.cjs']);
  runPhase('公開記事SEO検証', process.execPath, ['scripts/article-seo-normalize.cjs', '--check']);
  runPhase('送信URLのHead監査', process.execPath, ['scripts/seo-head-audit.cjs']);
  runPhase('SEO/セキュリティ契約監査', process.execPath, ['.github/scripts/security-seo-contract.cjs']);
  runPhase('公開導線・生成元棚卸し', process.execPath, [
    'scripts/navigation-source-map.cjs',
    '--write-evidence',
    '--evidence-dir',
    path.join(evidenceDir(), 'navigation-source-map')
  ]);
  runPhase('公開記事の到達性・クリック深度観測', process.execPath, ['scripts/site-click-depth.cjs']);
  runPhase('並列回帰テスト', process.execPath, testArgs(parallelRegressionFiles, 'regression.tap'));
  runPhase('子プロセス期限回帰テスト', process.execPath, testArgs([processDeadlineTest], 'regression-process-deadline.tap', true));
  runPhase('ads.txt検証', process.execPath, ['.github/scripts/check-ads-txt.cjs']);
  runPhase('公開アセット圧縮', process.execPath, ['.github/scripts/minify.cjs']);
  runPhase('圧縮後JavaScript構文検証', process.execPath, ['.github/scripts/verify-js-syntax.cjs', '--changed', syntaxSnapshot]);
  runPhase('圧縮後の配信境界回帰テスト', process.execPath, testArgs(postMinifyTestFiles, 'post-minify-tests.tap'));
} finally {
  try {
    fs.rmSync(syntaxSnapshot, { force: true });
    if (!prepareDeploy) restoreMutableFiles();
  } finally {
    if (!phases.finish().passed) process.exitCode = 1;
  }
}

if (failures.length > 0) {
  console.error('\n事前検証で失敗した工程:');
  failures.forEach(name => console.error('- ' + name));
  console.error('\n記事追加や生成物のずれなら、先に node scripts/prepare-pr.cjs を実行して差分をコミットしてください。');
  console.error('検査条件自体は変わりません。生成物・静的導線・公式リンクの手順漏れを先に揃えます。');
  process.exitCode = 1;
} else {
  console.log(
    '\n全事前検証に成功しました（全回帰: ' + testFiles.length
    + 'ファイル / 圧縮後配信境界: ' + postMinifyTestFiles.length + 'ファイル）。'
  );
}
