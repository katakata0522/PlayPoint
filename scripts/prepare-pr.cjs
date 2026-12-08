'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

function run(name, args, extraEnv = {}) {
  console.log('\n=== ' + name + ' ===');
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv }
  });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status || 1);
}

function committedBuildPins() {
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const modifiedDate = indexHtml.match(/<meta name="last-modified" content="(\d{4}-\d{2}-\d{2})">/)?.[1];
  const assetVersion = serviceWorker.match(/playpoint-calc-v([0-9_]+)-[a-f0-9]+/)?.[1];
  if (!modifiedDate || !assetVersion) {
    console.error('index.html の last-modified または sw.js のアセット版を読めません。');
    process.exit(1);
  }
  return { modifiedDate, assetVersion };
}

const pins = committedBuildPins();
run('生成物の同期（日付・アセット版はコミット済み値で固定）', ['scripts/build-html.js'], {
  PLAYPOINT_MODIFIED_DATE: pins.modifiedDate,
  PLAYPOINT_ASSET_VERSION: pins.assetVersion
});
// 記事内関連リンクの正規化はbuild-html.js内で完了している。
run('公開記事の到達性・クリック深度観測', ['scripts/site-click-depth.cjs']);

run('公開記事本文の公式出典と品質（PRと共通）', ['--test', 'tests/all-article-quality-audit.test.cjs']);

const status = spawnSync('git', ['--no-pager', 'status', '--short'], {
  cwd: root,
  encoding: 'utf8',
  env: { ...process.env, PAGER: 'cat', GIT_PAGER: 'cat' }
});
console.log('\n作業ツリー:');
console.log((status.stdout || '').trim() || '(clean)');
console.log('\n生成物を確認してコミットしてください。日付とアセット版は固定済みです:');
console.log(`  PLAYPOINT_MODIFIED_DATE=${pins.modifiedDate}`);
console.log(`  PLAYPOINT_ASSET_VERSION=${pins.assetVersion}`);
console.log('\n全事前検証は node .github/scripts/preflight.cjs --prepare-deploy です。');
