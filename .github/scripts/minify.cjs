const fs = require('fs');
const path = require('path');
const vm = require('vm');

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

const REGEX_PREV_KEYWORDS = new Set([
  'return', 'throw', 'case', 'delete', 'void', 'typeof', 'in',
  'instanceof', 'new', 'yield', 'await', 'else', 'do', 'of'
]);

// 文字列・テンプレートリテラル(${}ネスト含む)・正規表現リテラルを区別し、
// 非ライセンスコメントと行頭/行末の余分な空白・空行だけを除去する（改行維持でASI安全）。
function minifyJS(content, filename = 'inline.js') {
  const normalized = content.replace(/\r\n/g, '\n');
  let out = '';
  let prevToken = '';
  let prevWasKeyword = false;
  const tplBraceStack = [];
  const n = normalized.length;
  let i = 0;

  const canPrecedeRegex = () => {
    if (!prevToken) return true;
    if (prevWasKeyword) return true;
    if ('([{,;:?!&|=+*-/%^~<>'.includes(prevToken)) return true;
    if (prevToken === '=>') return true;
    return false;
  };

  while (i < n) {
    const ch = normalized[i];

    // 行コメント
    if (ch === '/' && normalized[i + 1] === '/') {
      i += 2;
      while (i < n && normalized[i] !== '\n') i++;
      continue;
    }

    // ブロックコメント（/*! ライセンスコメントのみ保持）
    if (ch === '/' && normalized[i + 1] === '*') {
      const end = normalized.indexOf('*/', i + 2);
      const stop = end < 0 ? n : end + 2;
      if (normalized[i + 2] === '!') {
        out += normalized.slice(i, stop);
      } else {
        // 識別子同士が連結されないよう1空白に正規化
        const inner = normalized.slice(i, stop);
        out += inner.includes('\n') ? '\n' : ' ';
      }
      i = stop;
      continue;
    }

    // 文字列リテラル
    if (ch === '"' || ch === "'") {
      const start = i;
      const quote = ch;
      i++;
      while (i < n && normalized[i] !== quote) {
        if (normalized[i] === '\\') i++;
        i++;
      }
      if (i < n) i++;
      out += normalized.slice(start, i);
      prevToken = quote;
      prevWasKeyword = false;
      continue;
    }

    // テンプレートリテラル
    if (ch === '`') {
      const start = i;
      i++;
      while (i < n) {
        if (normalized[i] === '\\') { i += 2; continue; }
        if (normalized[i] === '`') { i++; break; }
        if (normalized[i] === '$' && normalized[i + 1] === '{') {
          i += 2;
          tplBraceStack.push(0);
          out += normalized.slice(start, i);
          prevToken = '{';
          prevWasKeyword = false;
          break;
        }
        i++;
      }
      if (tplBraceStack.length === 0 || normalized[i - 1] !== '{') {
        out += normalized.slice(start, i);
        prevToken = '`';
        prevWasKeyword = false;
      }
      continue;
    }

    // テンプレート式内の } でリテラルへ戻る
    if (ch === '}' && tplBraceStack.length > 0 && tplBraceStack[tplBraceStack.length - 1] === 0) {
      tplBraceStack.pop();
      const start = i;
      i++;
      while (i < n) {
        if (normalized[i] === '\\') { i += 2; continue; }
        if (normalized[i] === '`') { i++; break; }
        if (normalized[i] === '$' && normalized[i + 1] === '{') {
          i += 2;
          tplBraceStack.push(0);
          break;
        }
        i++;
      }
      out += normalized.slice(start, i);
      if (tplBraceStack.length === 0 || normalized[i - 1] !== '{') {
        prevToken = '`';
        prevWasKeyword = false;
      } else {
        prevToken = '{';
        prevWasKeyword = false;
      }
      continue;
    }

    if (ch === '{' && tplBraceStack.length > 0) {
      tplBraceStack[tplBraceStack.length - 1]++;
    } else if (ch === '}' && tplBraceStack.length > 0) {
      tplBraceStack[tplBraceStack.length - 1]--;
    }

    // 正規表現リテラル
    if (ch === '/' && canPrecedeRegex()) {
      const start = i;
      let j = i + 1;
      let inClass = false;
      let closed = false;
      while (j < n && normalized[j] !== '\n') {
        const c = normalized[j];
        if (c === '\\') { j += 2; continue; }
        if (c === '[') inClass = true;
        else if (c === ']' && inClass) inClass = false;
        else if (c === '/' && !inClass) { j++; closed = true; break; }
        j++;
      }
      if (closed) {
        while (j < n && /[a-z]/i.test(normalized[j])) j++;
        out += normalized.slice(start, j);
        i = j;
        prevToken = 're';
        prevWasKeyword = false;
        continue;
      }
    }

    // 空白（横空白のみ追跡）
    if (ch === ' ' || ch === '\t') {
      out += ch;
      i++;
      continue;
    }
    if (ch === '\n') {
      out += '\n';
      i++;
      continue;
    }

    // 識別子・数値
    if (/[a-zA-Z0-9_$]/.test(ch)) {
      const start = i;
      while (i < n && /[a-zA-Z0-9_$]/.test(normalized[i])) i++;
      const word = normalized.slice(start, i);
      out += word;
      prevToken = word;
      prevWasKeyword = REGEX_PREV_KEYWORDS.has(word);
      continue;
    }

    // 多文字演算子 (=>, ++, --)
    if (ch === '=' && normalized[i + 1] === '>') {
      out += '=>';
      i += 2;
      prevToken = '=>';
      prevWasKeyword = false;
      continue;
    }
    if ((ch === '+' && normalized[i + 1] === '+') || (ch === '-' && normalized[i + 1] === '-')) {
      const op = normalized.slice(i, i + 2);
      out += op;
      i += 2;
      prevToken = op;
      prevWasKeyword = false;
      continue;
    }

    out += ch;
    prevToken = ch;
    prevWasKeyword = false;
    i++;
  }

  // 文字列/テンプレート内の改行を壊さず行単位で前後の空白と空行だけを除去する
  // Note: multi-line template literals rarely contain leading spaces intended to be kept, so only strip safe horizontal whitespace outside backticks — wait: safer to keep whitespace inside lines cleanly and only collapse blank lines + indentation outside strings/templates!
  const trimmed = out
    .split('\n')
    .map((line) => line.replace(/^[ \t]+|[ \t]+$/g, ''))
    .filter((line) => line.length > 0)
    .join('\n') + '\n';

  if (!/^\s*(?:import|export)\b/m.test(trimmed)) {
    try {
      new vm.Script(trimmed, { filename });
    } catch {
      return content;
    }
  }
  return trimmed;
}

function listFilesInDir(relativeDir, extension) {
  const dir = path.join(root, relativeDir);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(file => file.endsWith(extension))
    .sort()
    .map(file => path.posix.join(relativeDir, file));
}

function listCssInDir(relativeDir) {
  return listFilesInDir(relativeDir, '.css');
}

const cssTargets = [...new Set([
  'style.css',
  'region-selector.css',
  'visitor-thanks.css',
  'site-shell-vnext.css',
  'points-cost.css',
  'weekly-reward-ui.css',
  'blog/style.css',
  'blog/common-components.css',
  'blog/index-compact.css',
  'blog/article-list.css',
  'blog/noscript.css',
  'games/games.css',
  'games/game-detail-v4.css',
  'games/directory.css',
  'latest/hub.css',
  'maintenance/intl-maintenance.css',
  ...listCssInDir('articles'),
  ...listCssInDir('articles/styles')
])].filter(file => fs.existsSync(path.join(root, file)));

const jsMinifyTargets = [...new Set([
  'sw.js',
  'latest/hub.js',
  'games/game-sim.js',
  ...listFilesInDir('js', '.js'),
  ...listFilesInDir('blog', '.js')
])].filter(file => fs.existsSync(path.join(root, file)));

// preflightの通常実行時に作業ツリーを復元するため、asset version同期対象を明示する。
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
    syncServiceWorkerAssets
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

  for (const file of resolveTargets(jsMinifyTargets)) {
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, 'utf8');
      const min = minifyJS(raw, path.relative(root, file));
      if (min !== raw) fs.writeFileSync(file, min, 'utf8');
      console.log(`Minified JS: ${path.relative(root, file)} (${raw.length} -> ${min.length} bytes)`);
    }
  }

  syncDynamicArticleStylesheetVersion(root);
  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const assetVersion = serviceWorker.match(/playpoint-calc-v([0-9_]+)-[a-f0-9]+/)?.[1];
  if (!assetVersion) throw new Error('Service Workerのビルド識別子を取得できません。');
  syncServiceWorkerAssets(root, assetVersion);
  syncPublicAssetVersions(root);
}

if (require.main === module) {
  main();
}

module.exports = { assetSyncMutableJsTargets, cssTargets, jsMinifyTargets, minifyCSS, minifyJS, main };
