'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadConfigs } = require('./helpers/playpoint-calculator-test-context.cjs');
const test = require('node:test');
const { openingTags } = require('./helpers/markup-contract.cjs');

const root = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

const elementText = html => [...html.matchAll(/<!--[\s\S]*?(?:-->|$)|<(script|style)\b[^>]*>[\s\S]*?(?:<\/\1(?=[\s/>])[^>]*>|$)|<\/?[a-z][\w:-]*\b(?:"[^"]*"|'[^']*'|[^'">])*>|([^<]+)/gi)]
  .filter(match => match[2] !== undefined).map(match => match[2]).join('');

// --- former playpoint-nine-fixes ---

test('著者ページのOGP画像は実在する', () => {
  const tags = openingTags(read('author/katakata.html'));
  const images = tags.filter(node => node.tag === 'meta' && node.attrs.property === 'og:image');
  assert.equal(images.length, 1);
  const url = new URL(images[0].attrs.content);
  assert.equal(url.origin, 'https://playpoint-sim.com');
  assert.ok(fs.statSync(path.join(root, url.pathname.slice(1))).isFile());
});

test('Consentの公開UIと広告境界に旧独自同意フローを戻さない', () => {
  const consent = read('js/consent.js');
  const article = read('blog/article.js');
  const privacy = read('privacy.html');

  assert.ok(privacy.includes('プライバシー設定'), 'ユーザーが同意設定を開く公開導線がありません');
  assert.match(privacy, /js\/consent\.js\?v=[a-f0-9]+/, 'Consent管理スクリプトが公開ページから読み込まれていません');
  assert.ok(!privacy.includes('許可を与えたものとみなします'), '閲覧だけで同意扱いする旧文言が戻っています');
  assert.doesNotMatch(consent, /data-consent-accept/, '廃止した独自同意UIが戻っています');
  assert.match(article, /PlayPointConsent\.whenAdsAllowed/, '記事広告が共通Consent境界を利用していません');
});

test('記事・ブログはGA4 eventを直接送らず共通計測境界を利用する', () => {
  const config = read('js/config.js');
  const article = read('blog/article.js');
  const blog = read('blog/script.js');
  const directGtagEvent = /(?:window\.)?gtag\s*\(\s*['"]event['"]/;

  assert.match(config, /PlayPointAnalytics/, '計算機が共通計測境界を参照していません');
  assert.doesNotMatch(article, directGtagEvent, '記事ページが共通計測境界を迂回しています');
  assert.doesNotMatch(blog, directGtagEvent, 'ブログ一覧が共通計測境界を迂回しています');
  assert.match(article, /PlayPointAnalytics/, '記事ページが共通計測境界を利用していません');
  assert.match(blog, /PlayPointAnalytics/, 'ブログ一覧が共通計測境界を利用していません');
});

// P04: deploy-cleanupの実rsync fixtureへ統合（root除外・同名サブ階層保持・別管理領域保護）。

test('公開CSSの圧縮対象は実在し、主要スタイルを含む', () => {
  const { cssTargets } = require('../.github/scripts/minify.cjs');

  for (const file of [
    'style.css',
    'region-selector.css',
    'visitor-thanks.css',
    'site-shell-vnext.css',
    'points-cost.css',
    'articles/article-shared.css',
    'articles/article-modern.css',
    'articles/article-discovery.css',
    'articles/game-guide-article.css',
    'articles/intl-article.css',
    'articles/intl-shell-v1.css',
    'articles/japanese-shell.css',
    'articles/reading-theme.css',
    'blog/style.css',
    'blog/common-components.css',
    'blog/index-compact.css',
    'games/games.css'
  ]) {
    assert.ok(cssTargets.includes(file), `CSS圧縮対象が不足しています: ${file}`);
  }
  for (const file of cssTargets) {
    assert.ok(file.endsWith('.css'), `CSS以外をCSS圧縮へ通しません: ${file}`);
    assert.ok(fs.existsSync(path.join(root, file)), `存在しないCSSを圧縮対象にしています: ${file}`);
  }
});

// P06/P13: preflight-execution-contractが実行順序・対象集合・構文エラー伝播を主担当として検証する。

test('CIデプロイはコミット済み成果物だけを公開する', () => {
  const workflow = read('.github/workflows/deploy.yml');
  const deployScript = read('.github/scripts/deploy-rsync.sh');
  const preflight = read('.github/scripts/preflight.cjs');
  const verifier = read('.github/scripts/verify-build-output.cjs');
  const deployIndex = workflow.indexOf('Deploy strict public mirror via rsync');
  assert.ok(deployIndex >= 0, 'rsyncデプロイ処理がありません');
  const beforeDeploy = workflow.slice(0, deployIndex);

  assert.ok(!beforeDeploy.includes('node scripts/build-html.js'), 'CI上で未コミット生成物を作ってから本番公開しています');
  assert.ok(beforeDeploy.includes('node .github/scripts/preflight.cjs --prepare-deploy'), '一括検証を通さずにデプロイしています');
  assert.ok(deployScript.includes('rsync -avz --delete-after --delete-excluded'), '厳密ミラーのrsync処理がありません');
  assert.ok(preflight.includes("runPhase('生成物の再現性検証'"), '一括検証に生成物の整合性検証がありません');
  assert.ok(verifier.includes("'git', ['diff', '--exit-code', '--', ...generatedFiles]"), '生成物の未コミット差分を対象ファイル単位で検出していません');
});

// P08: syntax-verifier-executionで実CLIに運用JSの構文エラーと必須ファイル欠損を与える。

test('日本語トップの3タブはユーザー指定の操作名を維持する', () => {
  const html = read('index.html');
  for (const [id, label] of [['tab-main', '目標ランクまでの金額'], ['tab-reverse', 'この課金で何ポイント？'], ['tab-diary', 'ウィークリーリワード記録']]) {
    const button = html.match(new RegExp('<button\\b[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)<\\/button>'));
    assert.ok(button, id);
    assert.equal(elementText(button[1]).trim(), label, id);
  }
});

test('多言語トップはJS実行前の主要文言も翻訳済みにする', () => {
  for (const [file, expected] of [['en/index.html', 'Google Play Points Calculator'], ['ko/index.html', 'Google Play Points 계산기'], ['tw/index.html', 'Google Play Points 計算機']]) {
    const html = read(file), tags = openingTags(html);
    const headings = tags.filter(node => node.tag === 'h1' && node.attrs.id === 'main-title');
    assert.equal(headings.length, 1, file);
    assert.equal(headings[0].attrs['data-lang-key'], 'mainTitle');
    const text = elementText(html.slice(headings[0].index).split(/<\/h1\s*>/i)[0]).trim();
    assert.equal(text, expected, file);
    const tab = tags.find(node => node.tag === 'button' && node.attrs['data-lang-key'] === 'tabMain');
    assert.ok(tab, file + ': main tab missing');
    assert.doesNotMatch(elementText(html.slice(tab.index).split(/<\/button\s*>/i)[0]), /目標ランクまでの金額|通常計算/);
  }
});

// T0821: T0219 / tests/ci-guardrails.test.cjs へ統合。監査IDと理由は履歴台帳へ保持。

// T0822: T0219 + T0963 + T0964 へ統合。監査IDと理由は履歴台帳へ保持。

// T0823: T0216 / tests/ci-guardrails.test.cjs へ統合。監査IDと理由は履歴台帳へ保持。

// P06/P13: preflight-execution-contractが実行順序・対象集合・構文エラー伝播を主担当として検証する。

test('本番スモークテストの期待文字列は配信元ファイルに存在する', () => {
  const smokeTest = read('.github/scripts/smoke-test.cjs');
  const targets = [...smokeTest.matchAll(/\{ url: '([^']+)', contains: '([^']+)' \}/g)];
  assert.ok(targets.length > 0);

  for (const [, urlValue, expected] of targets) {
    const url = new URL(urlValue);
    let relativePath = url.pathname.replace(/^\//, '');
    if (!relativePath || relativePath.endsWith('/')) relativePath += 'index.html';
    const source = read(relativePath);
    assert.ok(source.includes(expected), `${url.pathname}に期待文字列「${expected}」がありません`);
  }
});

test('本番スモークテストは主要PlayPointページと言語トップを確認する', () => {
  const smokeTest = read('.github/scripts/smoke-test.cjs');
  const requiredUrls = [
    'https://playpoint-sim.com/en/',
    'https://playpoint-sim.com/ko/',
    'https://playpoint-sim.com/tw/',
    'https://playpoint-sim.com/campaign/2x/',
    'https://playpoint-sim.com/campaign/3x/',
    'https://playpoint-sim.com/campaign/wait/',
    'https://playpoint-sim.com/amount/10000/',
    'https://playpoint-sim.com/en/status/platinum/',
    'https://playpoint-sim.com/ko/status/platinum/',
    'https://playpoint-sim.com/tw/status/platinum/',
    'https://playpoint-sim.com/embed.html'
  ];

  for (const url of requiredUrls) {
    assert.ok(smokeTest.includes(`url: '${url}'`), `本番スモーク対象が不足しています: ${url}`);
  }
});

// --- former playpoint-audit-fixes ---
test('海外向け案内は英語を全世界共通レートとして案内しない', () => {
  const html = read('attention.html');
  for (const misleadingPhrase of ['English / Global mode', 'US (Global) mode', 'not from Japan']) {
    assert.ok(!html.includes(misleadingPhrase), `誤解を招く案内が残っています: ${misleadingPhrase}`);
  }
  assert.match(html, /Japan, the United States, South Korea, Taiwan, Hong Kong, and India/);
  assert.match(html, /level thresholds, base earn rates, currency units, and available top levels can differ by country/i);
});

test('多言語トップの実行時記事リンクは各言語の記事一覧を指す', () => {
  const configs = loadConfigs();
  const expected = {
    US: { text: 'Articles', href: 'articles/' },
    KR: { text: '가이드', href: 'articles/' },
    TW: { text: '指南', href: 'articles/' }
  };
  for (const [region, link] of Object.entries(expected)) {
    assert.deepEqual(configs[region].uiText.linkArticles, link, region);
  }
});

test('日本語の必要ポイント例は初期状態とゴールドからプラチナの実例を使い分ける', () => {
  const configs = loadConfigs();
  const placeholder = configs.JP.uiText.neededPointsPlaceholder;
  const top = read('index.html');
  const info = read('info.html');
  assert.equal(placeholder, '例：250');
  assert.equal(configs.JP.neededPointsPlaceholderOverrides['ゴールド:プラチナ'], '例：1728');
  assert.match(top, new RegExp(`placeholder="${placeholder}"`));
  assert.match(top, /たびたび出てくる「1,728」って何ですか？/);
  assert.match(top, /info\.html#about-section/);
  assert.match(info, /1728という数字は私がプラチナ到達までに必要なリアルな数字/);
});

test('タブ・補足・復元欄はCSSが失敗してもhidden属性で初期非表示になる', () => {
  const html = read('index.html'), tags = openingTags(html);
  const hidden = node => Object.hasOwn(node.attrs, 'hidden') || /\shidden(?:\s|>)/.test(html.slice(node.index, html.indexOf('>', node.index) + 1));
  for (const id of ['reverseMode', 'diaryMode', 'backup-input-wrapper']) {
    const node = tags.find(node => node.attrs.id === id);
    assert.ok(node && hidden(node), id + ': hidden');
    assert.equal(node.attrs['aria-hidden'], 'true', id);
  }
  assert.ok(tags.some(node => node.tag === 'label' && node.attrs.for === 'diaryBackupData' && node.attrs['data-lang-key'] === 'backupDataLabel'));
  const boxes = tags.filter(node => (node.attrs.class || '').split(/\s+/).includes('tooltip-box'));
  assert.ok(boxes.length > 0); assert.ok(boxes.every(hidden));
});

test('ブログ初期表示は固定のおすすめと新着記事の計12件をHTMLで提供する', () => {
  const html = read('blog/index.html');
  const utils = require('../blog/utils.js');
  const listed = JSON.parse(read('blog/articles.json')).map(utils.normalizeArticle).filter(a => a.file !== '#' && a.listed);
  const expected = utils.sortListedArticles(listed, {mode:'updated', pinRecommended:true}).slice(0,12);
  const cards = openingTags(html).filter(node => node.tag === 'a' && node.attrs['data-blog-initial-card'] === 'true');
  assert.equal(cards.length,12);
  assert.deepEqual(cards.map(card => card.attrs.href),expected.map(article => article.file));
  const recommendedCount = expected.filter(article => article.recommended).length;
  assert.equal(recommendedCount, 3);
  assert.deepEqual(cards.filter(card => card.attrs['aria-label']?.startsWith('おすすめ、')), cards.slice(0, recommendedCount));
  const serializedText = elementText(html);
  for (const article of expected) {
    assert.ok(serializedText.includes(utils.escapeHtml(article.listTitle)), article.id + ' title');
    assert.ok(serializedText.includes(utils.escapeHtml(article.listDescription)), article.id + ' description');
  }
  assert.match(html, /<noscript>[\s\S]*href="noscript\.css\?v=[a-f0-9]+"/);
  assert.match(html, /<noscript>[\s\S]*class="static-article-fallback"[\s\S]*<\/noscript>/);
});

// P21: CSS記法ではなく必須browser-smokeの計算詳細実表示（項目・値・改行・はみ出し）で検証する。

test('計算結果リンクのhover規則を閉じ、後続のツールチップ非表示を巻き込まない', () => {
  const css = read('style.css');
  assert.match(css, /\.result-guidance-links a:hover\s*\{[^{}]*text-decoration:\s*underline;\s*\}/s);
  assert.match(css, /\.result-purchase-check a:hover\s*\{[^{}]*text-decoration:\s*underline;\s*\}/s);
  assert.match(css, /\.tooltip-box\s*\{[^{}]*display:\s*none;/s);
});

test('CSPは計測と広告品質確認で実際に使う接続先を許可する', () => {
  const htaccess = read('.htaccess');
  const policy = (htaccess.match(/Content-Security-Policy "([^"]+)"/) || [])[1] || '';
  const directives = Object.fromEntries(policy.split(';').map(part => {
    const [name, ...values] = part.trim().split(/\s+/);
    return [name, values];
  }));
  for (const origin of [
    'https://*.analytics.google.com',
    'https://www.googletagmanager.com',
    'https://*.g.doubleclick.net',
    'https://pagead2.googlesyndication.com'
  ]) {
    assert.ok(directives['connect-src']?.includes(origin), `connect-src に必要な接続先がありません: ${origin}`);
  }
  assert.ok(directives['script-src']?.includes('https://*.adtrafficquality.google'), '広告品質確認スクリプトの接続先がありません');
  assert.ok(directives['frame-src']?.includes('https://*.adtrafficquality.google'), '広告品質確認フレームの接続先がありません');
});

test('日記の景品選択には全言語で読み上げ可能な名前がある', () => {
  const configs = loadConfigs();
  for (const region of ['JP', 'US', 'KR', 'TW']) {
    assert.ok(configs[region].uiText.prizeLabel, `${region} の景品ラベルがありません`);
  }
  assert.match(read('js/diary.js'), /<select id="week\$\{weekNum\}_prize" aria-label="\$\{texts\.prizeLabel\}">/);
});

test('トップページは大きな画像プレビューとOGP画像サイズを明示する', () => {
  for (const file of ['index.html', 'en/index.html', 'ko/index.html', 'tw/index.html']) {
    const metas = openingTags(read(file)).filter(node => node.tag === 'meta');
    const robots = metas.find(node => node.attrs.name === 'robots')?.attrs.content || '';
    const expectedType = file === 'index.html' ? 'image/png' : 'image/jpeg';
    assert.ok(robots.split(/\s*,\s*/).includes('max-image-preview:large'), file);
    for (const [property, content] of [['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:type', expectedType]]) {
      assert.equal(metas.find(node => node.attrs.property === property)?.attrs.content, content, file + ': ' + property);
    }
  }
});

test('初期操作に必要なアプリモジュールは実際のimport URLと同じURLで先読みする', () => {
  const dependencyModules = ['config.js', 'ui.js', 'share.js', 'calculator.js'];
  for (const [file, prefix] of [['index.html', ''], ['en/index.html', '../'], ['ko/index.html', '../'], ['tw/index.html', '../']]) {
    const html = read(file);
    for (const moduleName of dependencyModules) {
      assert.match(
        html,
        new RegExp(`<link rel="modulepreload" href="${prefix}js/${moduleName}">`),
        `${file}: ${moduleName}`
      );
      assert.doesNotMatch(
        html,
        new RegExp(`<link rel="modulepreload" href="${prefix}js/${moduleName}\\?v=`),
        `${file}: ${moduleName}をimportと異なるURLで先読みしています`
      );
    }
    assert.doesNotMatch(html, new RegExp(`<link rel="modulepreload" href="${prefix}js/diary\\.js(?:\\?v=[^"]+)?">`), `${file}: diary.jsを初期先読みしています`);
    const preloadMain = html.match(new RegExp(`<link rel="modulepreload" href="${prefix}js/main\\.js\\?v=([a-f0-9]{10})">`));
    const executedMain = html.match(new RegExp(`<script type="module" src="${prefix}js/main\\.js\\?v=([a-f0-9]{10})"></script>`));
    assert.ok(preloadMain && executedMain, `${file}: main.jsの先読みまたは実行タグがありません`);
    assert.equal(preloadMain[1], executedMain[1], `${file}: main.jsを異なるURLで二重取得します`);
  }
});

test('日記の重複通知を表示せず、カレンダー登録は残す', () => {
  for (const file of ['index.html', 'en/index.html', 'ko/index.html', 'tw/index.html']) {
    const html = read(file);
    assert.ok(!html.includes('id="friday-reminder"'), `${file}: 重複する金曜日通知が残っています`);
    assert.ok(!html.includes('id="diary-hint-card"'), `${file}: 重複する日記ヒントが残っています`);
    assert.ok(html.includes('id="diaryMode"'), `${file}: 日記本体が消えています`);
    assert.ok(html.includes('id="register-google-cal-btn"'), `${file}: カレンダー登録が消えています`);
  }
});

test('地域差案内は見える位置に残し、海外版では現地語の条件へ案内する', () => {
  for (const file of ['index.html', 'en/index.html', 'ko/index.html', 'tw/index.html']) {
    const html = read(file);
    const links = openingTags(html).filter(node => node.tag === 'a' && /\bdata-country-notes-link\b/.test(html.slice(node.index, html.indexOf('>', node.index) + 1)));
    assert.equal(links.length, 1, file);
    const target = file === 'index.html' ? 'attention.html' : 'articles/google-play-points-country-differences.html';
    assert.ok(links[0].attrs.href?.endsWith(target), file);
    assert.ok(!Object.hasOwn(links[0].attrs, 'hidden') && !/\shidden(?:\s|>)/.test(html.slice(links[0].index, html.indexOf('>', links[0].index) + 1)), file);
    if (file === 'index.html') assert.match(html.slice(links[0].index).split(/<\/a\s*>/i)[0], /For users outside Japan/);
  }
});

test('計算と検証の説明責任はトップを占有せず運営・検証方針へ集約する', () => {
  for (const file of ['index.html', 'en/index.html', 'ko/index.html', 'tw/index.html', 'hk/index.html', 'in/index.html']) {
    const html = read(file);
    assert.doesNotMatch(html, /class="calculation-method-note"/, `${file}: top still contains verification prose`);
  }

  assert.match(read('author/katakata.html'), /計算機の扱い[\s\S]*入力値そのものを外部へ送信しません/);
  assert.match(read('en/author/katakata.html'), /How the calculator handles inputs[\s\S]*raw input values are not sent externally/);
  assert.match(read('ko/author/katakata.html'), /계산기 입력값 처리 방식[\s\S]*입력값 자체를 외부로 전송하지 않습니다/);
  assert.match(read('tw/author/katakata.html'), /計算機如何處理輸入值[\s\S]*原始輸入值傳送到外部/);
});

// T0839: tests/third-party-resilience.test.cjs + .github/scripts/browser-revenue-smoke.cjs へ統合。監査IDと理由は履歴台帳へ保持。
