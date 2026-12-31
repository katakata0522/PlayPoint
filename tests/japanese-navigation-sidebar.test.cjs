'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { BROWSE_CATEGORIES, transformArticle, nextFor, renderSidebar } = require('../scripts/japanese-navigation-sidebar.cjs');
const { JAPANESE_POPULAR_GUIDES, POPULAR_GUIDES_SNAPSHOT, POPULAR_GUIDES_WINDOW } = require('../scripts/japanese-popular-guides.cjs');
const root = path.resolve(__dirname, '..');
const articles = JSON.parse(fs.readFileSync(path.join(root, 'blog/articles.json'), 'utf8')).filter(a => a.listed !== false)
  .map(a => ({ ...a, path: a.file.replace(/^\.\.\//, ''), href: '/' + a.file.replace(/^\.\.\//, '').replace(/\/index\.html$/, '/'), label: a.title }));

test('日本語の全公開記事は検索・人気5件・次行動1件を持ち、関連記事は本文に集約する', () => {
  for (const article of articles) {
    const html = fs.readFileSync(path.join(root, article.path), 'utf8');
    const sidebar = html.match(/<aside class="sidebar-column ja-article-sidebar"[\s\S]*?<\/aside>/)?.[0];
    assert.ok(sidebar, article.path);
    assert.match(sidebar, /class="sidebar-search-form" action="\/blog\/" method="get"/, article.path);
    assert.match(sidebar, /class="sidebar-search-input"[^>]*name="q"/, article.path);
    assert.equal((sidebar.match(/class="sidebar-browse-category"/g) || []).length, BROWSE_CATEGORIES.length, article.path);
    assert.ok(sidebar.includes('/blog/?topic='), article.path);
    assert.equal((sidebar.match(/class="sidebar-popular-item(?: sidebar-popular-item--(?:featured|thumb))?(?: is-current)?"/g) || []).length, 5, article.path);
    assert.equal((sidebar.match(/sidebar-popular-item--featured/g) || []).length, 1, article.path);
    assert.ok(sidebar.includes('よく読まれている記事'), article.path);
    assert.ok(sidebar.includes('集計期間 ' + POPULAR_GUIDES_WINDOW), article.path);
    assert.ok(!/\bPV\b|ページビュー/.test(sidebar), article.path + ': PV数は公開しない');
    assert.equal((sidebar.match(/class="sidebar-next-link"/g) || []).length, 1, article.path);
    const links = [...sidebar.matchAll(/class="sidebar-related-link" href="([^"]+)"/g)].map(m => m[1]);
    assert.ok(links.length <= 1, article.path + ': 次の関連記事は1件に絞る');
    assert.ok(sidebar.indexOf('sidebar-widget--next') < sidebar.indexOf('sidebar-widget--popular'), article.path + ': 記事に合う次の行動を先にする');
    assert.match(html, /related-links-section|contextual-guide-links|article-related-guides/, article.path);
    assert.ok(sidebar.includes('sidebar-widget--author'), article.path + ': 運営者の紹介を残す');
    assert.ok(sidebar.includes('href="/author/katakata.html"'), article.path + ': 運営者の確認先を残す');
    assert.ok(html.includes('/articles/japanese-shell.css?v='), article.path);
    assert.ok(!html.includes('/articles/japanese-sidebar-v2.css'), article.path + ': sidebar CSSは共通CSSへ統合');
    assert.equal(transformArticle(html, article, articles), html, article.path + ': 再生成は冪等');
  }
});

test('サイドバー用7分類は公開記事を重複なく覆い、件数は台帳から導出できる', () => {
  assert.deepEqual(BROWSE_CATEGORIES, [
    'はじめて・基本',
    'ランク・ステータス',
    '貯める・キャンペーン',
    '使う・交換',
    'トラブル・アカウント',
    'ゲーム別課金',
    '最新情報・イベント'
  ]);
  assert.ok(articles.length > BROWSE_CATEGORIES.length);
  assert.ok(articles.every(article => BROWSE_CATEGORIES.includes(article.browseCategory)));
  for (const label of BROWSE_CATEGORIES) {
    assert.ok(articles.filter(article => article.browseCategory === label).length > 0, label);
  }
});

test("人気ランキングの保存データは公開日本語記事5件と実在する日付を持つ", () => {
  assert.match(POPULAR_GUIDES_SNAPSHOT,/^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new Date(POPULAR_GUIDES_SNAPSHOT+'T00:00:00Z').toISOString().slice(0,10),POPULAR_GUIDES_SNAPSHOT);
  assert.equal(JAPANESE_POPULAR_GUIDES.length,5);assert.equal(new Set(JAPANESE_POPULAR_GUIDES.map(item=>item[0])).size,5);
  const publicPaths=new Set(articles.map(article=>article.href));for(const [href,label]of JAPANESE_POPULAR_GUIDES){assert.ok(publicPaths.has(href));assert.ok(label.trim());}
});

test('本文とSEO情報は変更せず、サイドバーがない記事にも導線を追加できる', () => {
  const article = articles.find(a => /check-balance/.test(a.path));
  const content = '<article class="content"><h1>元の題名</h1><p>本文と主CTAを保持</p></article>';
  for (const sidebar of ['', '<aside class="sidebar-column"><p>旧案内</p></aside>']) {
    const html = '<html><head><title>元のtitle</title></head><body><nav class="global-nav">旧ナビ</nav><div class="layout-container">' + content + sidebar + '</div></body></html>';
    const result = transformArticle(html, article, articles);
    assert.ok(result.includes(content));
    assert.ok(result.includes('<title>元のtitle</title>'));
    assert.equal((result.match(/ja-article-sidebar/g) || []).length, 1);
    assert.equal(transformArticle(result, article, articles), result);
  }
});

test('問題解決や基礎記事を一律に計算機へ誘導しない', () => {
  const related = [{ href: '/articles/check.html', label: '残高を確認する' }];
  for (const role of ['troubleshooting', 'reference', 'decision_support']) assert.deepEqual(nextFor(role, related), [related[0].href, related[0].label]);
  assert.equal(nextFor('calculator_bridge', related)[0], '/');
  assert.equal(nextFor('retention', related)[0], '/latest/');
});


test('検索・人気記事のスタイルは既存の日本語共通CSSへ統合する', () => {
  const css = fs.readFileSync(path.join(root, 'articles', 'japanese-shell.css'), 'utf8');
  assert.match(css, /\.sidebar-search-form/);
  assert.match(css, /\.sidebar-popular-item/);
  assert.match(css, /\.sidebar-widget--author/);
  assert.ok(!fs.existsSync(path.join(root, 'articles', 'japanese-sidebar-v2.css')));
});

test('記事一覧・最新情報・本文は同じ分類と7つの行き先を持つ', () => {
  const pages = ['blog/index.html', 'latest/index.html', articles[0].path];
  const targets = pages.map(file => {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal((html.match(/class="site-header guide-header"/g) || []).length, 1, file);
    const nav = html.match(/<nav class="global-nav ja-global-nav"[\s\S]*?<\/nav>/)?.[0];
    assert.ok(nav, file);
    assert.ok(!html.includes('id="sidebar-toggle"'), file + ': 主導線をメニュー内に隠さない');
    return [...nav.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
  });
  assert.equal(targets[0].length, 7);
  assert.deepEqual(targets[1], targets[0]);
  assert.deepEqual(targets[2], targets[0]);
  assert.ok(targets[0].includes('/latest/'));
  for (const file of pages.slice(0, 2)) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.ok(html.includes(`data-popular-snapshot="${POPULAR_GUIDES_SNAPSHOT}"`), file);
    assert.equal((html.match(/<main\b/g) || []).length, 1, file);
    assert.equal((html.match(/<h1\b/g) || []).length, 1, file);
  }
});


test('ゲーム記事の次の行動は本文台帳の同じゲームの計算機を使う', () => {
  assert.deepEqual(nextFor('game_decision', [], {gameTitle:'ブルアカ', related:[['/games/bluearchive/','計算する']]}), ['/games/bluearchive/','ブルアカの購入額を計算する']);
  assert.equal(nextFor('game_decision', [], {gameTitle:'ポケスリ'})[0], '/articles/2026-07-25-play-points-coupon-not-applied.html');
});


test('人気記事の小画像は原本の内容と一致する派生だけを使い、欠損・更新時は原本へ戻す', t => {
  const os = require('node:os');
  const { createHash } = require('node:crypto');
  const { publicThumbnail } = require('../scripts/japanese-navigation-sidebar.cjs');
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'playpoint-sidebar-thumbnail-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  fs.mkdirSync(path.join(fixture, 'articles/ogp'), { recursive: true });
  fs.mkdirSync(path.join(fixture, 'articles/thumbnails'), { recursive: true });
  fs.mkdirSync(path.join(fixture, 'images/navigation-thumbnails'), { recursive: true });
  const source = 'articles/ogp/example.png';
  fs.writeFileSync(path.join(fixture, source), 'original');
  const digest = createHash('sha256').update('original').digest('hex').slice(0, 16);
  const derivative = `images/navigation-thumbnails/${digest}-186.webp`;
  assert.equal(publicThumbnail('../' + source, fixture), '/' + source);
  fs.writeFileSync(path.join(fixture, derivative), 'small');
  assert.equal(publicThumbnail('../' + source, fixture), '/' + derivative);
  fs.writeFileSync(path.join(fixture, source), 'updated');
  assert.equal(publicThumbnail('../' + source, fixture), '/' + source);
  const squareSource = 'articles/thumbnails/example-square-v1.webp';
  fs.writeFileSync(path.join(fixture, squareSource), 'square');
  const squareDigest = createHash('sha256').update('square').digest('hex').slice(0, 16);
  assert.equal(publicThumbnail('../' + squareSource, fixture), '/' + squareSource);
  fs.writeFileSync(path.join(fixture, `images/navigation-thumbnails/${squareDigest}-186.webp`), 'small-square');
  assert.equal(publicThumbnail('../' + squareSource, fixture), `/images/navigation-thumbnails/${squareDigest}-186.webp`);
  for (const unsafe of ['https://example.com/a.png', '../../outside.png', 'javascript:alert(1)', '']) {
    assert.equal(publicThumbnail(unsafe, fixture), '');
  }
});

test('人気記事の正方形画像だけ正方形の表示クラスを持ち、横長OGPは従来枠を使う', () => {
  const popularCatalog = JAPANESE_POPULAR_GUIDES.map(([href], index) => ({
    href,
    browseCategory: '最新情報・イベント',
    thumbnail: index === 0 ? '../articles/thumbnails/example-square-v1.webp' : '../articles/ogp/example.png'
  }));
  const squareSidebar = renderSidebar({ href: '/articles/current.html' }, 'reference', [], popularCatalog);
  assert.match(squareSidebar, /class="sidebar-popular-thumb sidebar-popular-thumb--square"/);

  const ogpCatalog = popularCatalog.map(item => ({ ...item, thumbnail: '../articles/ogp/example.png' }));
  const ogpSidebar = renderSidebar({ href: '/articles/current.html' }, 'reference', [], ogpCatalog);
  assert.match(ogpSidebar, /class="sidebar-popular-thumb"/);
  assert.doesNotMatch(ogpSidebar, /sidebar-popular-thumb sidebar-popular-thumb--square/);

  const css = fs.readFileSync(path.join(root, 'articles', 'guide-editorial.css'), 'utf8');
  assert.match(css, /\.sidebar-popular-thumb\.sidebar-popular-thumb--square\s*\{[\s\S]*?aspect-ratio:1/);
});

test('人気記事の順位・期間は維持し、タイトルは現在の台帳を優先する', () => {
  const [href, snapshotLabel] = JAPANESE_POPULAR_GUIDES[4];
  const item = { href, listTitle: '更新後の一覧タイトル & 確認', title: '元の見出し' };
  const sidebar = renderSidebar({ href: '/articles/current.html' }, 'reference', [], [item]);
  assert.ok(sidebar.includes('data-rank="5"'));
  assert.ok(sidebar.includes('集計期間 ' + POPULAR_GUIDES_WINDOW));
  assert.ok(sidebar.includes('href="' + href + '">更新後の一覧タイトル &amp; 確認</a>'));
  assert.ok(!sidebar.includes(snapshotLabel));
  const current = renderSidebar({ href }, 'reference', [], [item]);
  assert.ok(current.includes('class="sidebar-popular-current-title">更新後の一覧タイトル &amp; 確認</span>'));
  const fallback = renderSidebar({ href: '/articles/current.html' }, 'reference', [], [{ href }]);
  assert.ok(fallback.includes(snapshotLabel));
});
