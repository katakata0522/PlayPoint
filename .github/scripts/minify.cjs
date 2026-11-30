const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../..');

function minifyCSS(content) {
  const preserved = [];
  const hold = (token) => `\u0000${preserved.push(token) - 1}\u0000`;
  // 文字列リテラル・url()・コメントを順に扱い、calc()内の演算子空白と子孫結合子の空白は壊さない。
  let stripped = content.replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\(\s*(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^)]*)\s*\)/gi, (match) => {
    if (match.startsWith('/*')) return '';
    return hold(match);
  });
  stripped = stripped
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,])\s*/g, '$1')
    .replace(/([;{][ \t]*[a-zA-Z_-]+)\s*:\s+/g, '$1:')
    .replace(/;}/g, '}')
    .trim();
  return stripped.replace(/\u0000(\d+)\u0000/g, (_m, idx) => preserved[Number(idx)]);
}

function listCssInDir(relativeDir) {
  const dir = path.join(root, relativeDir);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(file => file.endsWith('.css'))
    .sort()
    .map(file => path.posix.join(relativeDir, file));
}

const cssTargets = [...new Set([
  'style.css',
  'region-selector.css',
  'visitor-thanks.css',
  'site-shell-vnext.css',
  'points-cost.css',
  'blog/style.css',
  'blog/common-components.css',
  'blog/index-compact.css',
  'blog/article-list.css',
  'blog/noscript.css',
  'games/games.css',
  'games/directory.css',
  'latest/hub.css',
  'maintenance/intl-maintenance.css',
  ...listCssInDir('articles'),
  ...listCssInDir('articles/styles')
])].filter(file => fs.existsSync(path.join(root, file)));

// JSは圧縮しない。下記はasset version同期によって実際に内容が変わり得るJSだけ。
// preflightの通常実行時に作業ツリーを復元するため、変更可能範囲を明示する。
const assetSyncMutableJsTargets = [
  'sw.js',
  'js/third-party.js',
  'js/config.js',
  'js/main.js',
  'js/intl-copy-overrides.js',
  'js/points-cost.js',
  'blog/article.js',
  'blog/components.js'
];

function resolveTargets(targets) {
  return targets.map((target) => path.join(root, target));
}

function main() {
  const {
    collectAssetVersions,
    syncRootServiceWorker,
    syncSharedRuntimeAssetVersions
  } = require('../../scripts/asset-sync.cjs');
  const {
    syncDynamicArticleStylesheetVersion,
    syncPublicAssetVersions
  } = require('../../scripts/article-asset-versioning.cjs');

  for (const file of resolveTargets(cssTargets)) {
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, 'utf8');
      const min = minifyCSS(raw);
      if (min !== raw) fs.writeFileSync(file, min, 'utf8');
      console.log(`Minified CSS: ${path.basename(file)} (${raw.length} -> ${min.length} bytes)`);
    }
  }

  syncDynamicArticleStylesheetVersion(root);
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  let versions = collectAssetVersions(root, indexHtml);
  syncSharedRuntimeAssetVersions(root, versions);
  versions = collectAssetVersions(root, indexHtml);

  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const assetVersion = serviceWorker.match(/playpoint-calc-v([0-9_]+)-[a-f0-9]+/)?.[1];
  if (!assetVersion) throw new Error('Service Workerのビルド識別子を取得できません。');
  syncRootServiceWorker(root, assetVersion, versions);
  syncPublicAssetVersions(root);
}

if (require.main === module) {
  main();
}

module.exports = { assetSyncMutableJsTargets, cssTargets, minifyCSS, main };
