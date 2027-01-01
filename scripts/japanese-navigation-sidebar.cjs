'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { renderGuideBrand } = require('./japanese-guide-brand.cjs');
const { classifyArticleRole } = require('./article-role-registry.cjs');
const { normalizeSharedArticleCopy } = require('./article-static-usability.cjs');
const { extractRelatedTargets } = require('./article-role-next-action-audit.cjs');
const { selectRelatedArticles } = require('./intl-related-guides.cjs');
const BlogUtils = require('../blog/utils.js');
const { getJapanesePopularGuides, POPULAR_GUIDES_SNAPSHOT, POPULAR_GUIDES_WINDOW } = require('./japanese-popular-guides.cjs');
const { readPublicImageDimensions } = require('./seo-head-audit.cjs');

const BROWSE_CATEGORIES = Object.freeze([
  'はじめて・基本',
  'ランク・ステータス',
  '貯める・キャンペーン',
  '使う・交換',
  'トラブル・アカウント',
  'ゲーム別課金',
  '最新情報・イベント'
]);

const NAV = Object.freeze([
  ['/blog/?category=' + encodeURIComponent('キャンペーン'), 'お得な情報'],
  ['/latest/', '開催中の特典'],
  ['/guides/ranks/', 'ランク・維持条件'],
  ['/blog/?topic=' + encodeURIComponent('貯める・キャンペーン'), '貯める・キャンペーン'],
  ['/guides/using-points/', '使い道を選ぶ'],
  ['/guides/troubleshooting/', '困ったときの確認'],
  ['/', '必要額を計算する']
]);
const BLOG_NAV_LABELS = new Map([
  ['/blog/?category=' + encodeURIComponent('キャンペーン'), 'お得な情報'],
  ['/latest/', '開催中の特典'],
  ['/guides/ranks/', 'ランク・維持'],
  ['/blog/?topic=' + encodeURIComponent('貯める・キャンペーン'), '貯める・増量'],
  ['/guides/using-points/', '使い道'],
  ['/guides/troubleshooting/', 'トラブル'],
  ['/', 'PlayPoint計算機へ']
]);
const CALC_ICON_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/></svg>';
const BOOKMARK_ICON_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/></svg>';
const CHEVRON_ICON_SVG = '<svg class="accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const SUN_ICON_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
const escapeHtml = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SIDEBAR = /<aside\b[^>]*class=["'][^"']*\bsidebar-column\b[^"']*["'][^>]*>[\s\S]*?<\/aside>/i;
const GLOBAL_NAV = /<nav\b[^>]*class=["'][^"']*\bglobal-nav\b[^"']*["'][^>]*>[\s\S]*?<\/nav>/i;

const LEGACY_SIDEBAR_LINKS = Object.freeze([
  '<link rel="stylesheet" href="/articles/japanese-sidebar-v2.css?v=a151192444">\n',
  '<link rel="stylesheet" href="/articles/japanese-sidebar-v2.css">\n'
]);

function removeLegacySidebarStylesheet(html) {
  let result = html;
  for (const link of LEGACY_SIDEBAR_LINKS) result = result.replaceAll(link, '');
  return result;
}


function categoryFor(article, role) {
  if (role === 'troubleshooting') return 'troubleshooting';
  if (article.category === 'ランク') return 'levels';
  if (article.category === 'キャンペーン' || role === 'decision_support' || role === 'retention') return 'earn';
  return 'account';
}

function relatedFor(article, html, catalog) {
  const byPath = new Map(catalog.map(item => [item.path, item]));
  const selected = extractRelatedTargets(article.path, html).filter(target => target !== article.path && byPath.has(target));
  // 本文に3件そろっている場合は、全候補の採点・並べ替えを省く。
  if (selected.length < 3) {
    for (const [href] of selectRelatedArticles(catalog, article.path, catalog.length)) {
      const target = href.replace(/^\//, '');
      if (!selected.includes(target)) selected.push(target);
      if (selected.length >= 3) break;
    }
  }
  return selected.slice(0, 3).map(target => byPath.get(target));
}

function nextFor(role, related, article) {
  // 期間限定特典から加入の判断へ、損益比較から基本条件へつなぐ。
  if (article?.path === 'articles/2026-10-10-play-pass-double-points-6x.html') return ['/articles/2026-10-10-diamond-play-pass-value.html', 'Play Passの年額と使う特典を比較する'];
  if (article?.path === 'articles/2026-10-10-diamond-play-pass-value.html') return ['/articles/2026-08-16-play-pass-worth-it.html', 'Play Passの基本と加入条件を確かめる'];
  if (/pixel-discount/.test(article?.path || '')) return ['/latest/', '最新情報の「その他の特典」を確認する'];
  if (role === 'calculator_bridge') return ['/', 'あなたの必要額を計算する'];
  if (role === 'retention') return ['/latest/', '開催中の特典を確認する'];
  if (role === 'game_decision') {
    const match = String(article?.path || '').match(/^games\/([^/]+)\/[^/]+\/index\.html$/);
    if (match) return ['/games/' + match[1] + '/', '同じゲームの課金額を計算する'];
    const calculator = (article?.related || []).find(([href]) => /^\/games\/[a-z0-9-]+\/$/.test(href));
    if (calculator) return [calculator[0], (article.gameTitle || '同じゲーム') + 'の購入額を計算する'];
    if (article?.gameTitle === 'ポケスリ') return ['/articles/2026-07-25-play-points-coupon-not-applied.html', 'クーポンが使えないときの確認順を見る'];
    return ['/games/', 'ゲーム別の購入額を試算する'];
  }
  if (role === 'hold' || !related.length) return ['/blog/', '公開中のガイドを探す'];
  return [related[0].href, related[0].label];
}

function renderSearchWidget() {
  return `  <section class="sidebar-widget sidebar-widget--search"><h2 class="sidebar-widget-title">記事を探す</h2><div class="sidebar-widget-body"><form class="sidebar-search-form" action="/blog/" method="get" role="search"><input class="sidebar-search-input" type="search" name="q" aria-label="記事を検索"><button class="sidebar-search-button" type="submit">検索</button></form><div class="sidebar-search-footer"><a class="sidebar-browse-link" href="/blog/">すべての記事を見る</a></div></div></section>`;
}

function renderBrowseWidget(catalog = [], currentArticle = null) {
  const counts = new Map(BROWSE_CATEGORIES.map(label => [label, 0]));
  for (const article of catalog) {
    if (counts.has(article.browseCategory)) counts.set(article.browseCategory, counts.get(article.browseCategory) + 1);
  }
  return `  <section class="sidebar-widget sidebar-widget--browse"><h2 class="sidebar-widget-title">カテゴリーで絞る</h2><div class="sidebar-widget-body"><ul class="sidebar-browse-list">${BROWSE_CATEGORIES.map(label => {
    const count = counts.get(label) || 0;
    const current = currentArticle?.browseCategory === label;
    return `<li class="sidebar-browse-item${current ? ' is-current-topic' : ''}"><a class="sidebar-browse-category" href="/blog/?topic=${encodeURIComponent(label)}"><span>${escapeHtml(label)}</span><span class="sidebar-browse-count" aria-label="${count}件">${count}</span></a></li>`;
  }).join('')}</ul></div></section>`;
}

function publicThumbnail(value, rootDir = path.resolve(__dirname, '..')) {
  const relative = String(value || '').replace(/^\.\.\//, '');
  if (!/^(?:articles\/ogp\/[^/?#]+\.png|articles\/thumbnails\/[a-z0-9-]+\.webp|images\/game-icons\/[a-z0-9-]+\.(?:png|jpe?g|webp)|ogp\.png)$/i.test(relative)) return '';
  const original = '/' + relative;
  const sourcePath = path.join(rootDir, relative);
  if (!fs.existsSync(sourcePath)) return original;
  // 小表示用の派生画像は原本の内容に結び付ける。原本更新時は古い派生を使わない。
  const digest = createHash('sha256').update(fs.readFileSync(sourcePath)).digest('hex').slice(0, 16);
  const thumbnail = `images/navigation-thumbnails/${digest}-186.webp`;
  return fs.existsSync(path.join(rootDir, thumbnail)) ? '/' + thumbnail : original;
}

function isSquareThumbnail(value) {
  const relative = String(value || '').replace(/^\.\.\//, '');
  return /^(?:articles\/thumbnails\/[a-z0-9-]+\.webp|images\/game-icons\/[a-z0-9-]+\.(?:png|jpe?g|webp))$/i.test(relative);
}

const isEndedPopularGuide = item => /【(?:開催|会場|応募(?:・抽選)?)?終了】/.test(item && item.title || '');

function renderPopularWidget(article, catalog = [], root = path.resolve(__dirname, '..'), imageCache = new Map(), { thumbsTop = 5, compact = false, idAttr = '' } = {}) {
  const popularAll = getJapanesePopularGuides(article.href, 5)
    .slice()
    .sort((a, b) => Number(isEndedPopularGuide(a)) - Number(isEndedPopularGuide(b)));
  const popular = compact ? popularAll.slice(0, 3) : popularAll;
  const byHref = new Map(catalog.map(item => [item.href, item]));
  const itemsHtml = popular.map((item, idx) => {
    const rank = String(item.rank).padStart(2, '0');
    const meta = byHref.get(item.href);
    const featured = item.rank === 1;
    const showThumb = idx < thumbsTop;
    const thumbnail = showThumb ? publicThumbnail(meta?.thumbnail, root) : '';
    const thumbDim = thumbnail ? readPublicImageDimensions(root, thumbnail, imageCache) : null;
    const squareThumbnail = thumbnail && isSquareThumbnail(meta?.thumbnail);
    const topic = showThumb && meta?.browseCategory ? `<span class="sidebar-popular-topic">${escapeHtml(meta.browseCategory)}</span>` : '';
    // 集計順位・期間はスナップショットのまま、公開タイトルだけ現在の台帳に合わせる。
    const label = String(meta?.listTitle || meta?.title || '').trim() || item.label;
    const title = item.isCurrent
      ? `<span class="sidebar-popular-current-title">${escapeHtml(label)}</span><span class="sidebar-popular-reading">閲覧中</span>`
      : `<a class="sidebar-popular-link" href="${escapeHtml(item.href)}">${escapeHtml(label)}</a>`;
    const rankAttr = ` data-rank="${item.rank}"`;
    if (featured) {
      return `<li class="sidebar-popular-item sidebar-popular-item--featured${thumbnail ? '' : ' sidebar-popular-item--text-only'}${item.isCurrent ? ' is-current' : ''}"${rankAttr}><span class="sidebar-popular-rank">${rank}</span>${thumbnail ? `<div class="sidebar-popular-thumb${squareThumbnail ? ' sidebar-popular-thumb--square' : ''}"><img src="${escapeHtml(thumbnail)}"${thumbDim ? ` width="${thumbDim.width}" height="${thumbDim.height}"` : ''} alt="" loading="lazy" decoding="async"></div>` : ''}<div class="sidebar-popular-feature-copy">${topic}${title}</div></li>`;
    }
    if (thumbnail) {
      return `<li class="sidebar-popular-item sidebar-popular-item--thumb${item.isCurrent ? ' is-current' : ''}"${rankAttr}><span class="sidebar-popular-rank">${rank}</span><div class="sidebar-popular-thumb${squareThumbnail ? ' sidebar-popular-thumb--square' : ''}"><img src="${escapeHtml(thumbnail)}"${thumbDim ? ` width="${thumbDim.width}" height="${thumbDim.height}"` : ''} alt="" loading="lazy" decoding="async"></div><div class="sidebar-popular-feature-copy">${topic}${title}</div></li>`;
    }
    return `<li class="sidebar-popular-item${item.isCurrent ? ' is-current' : ''}"${rankAttr}><span class="sidebar-popular-rank">${rank}</span><div>${title}</div></li>`;
  }).join('');
  if (compact) {
    return `<section class="hub-mobile-popular" aria-label="よく読まれている記事"><h2 class="hub-mobile-popular-title"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/></svg><span>よく読まれている記事</span></h2><ol class="sidebar-popular-list">${itemsHtml}</ol></section>`;
  }
  return `  <section${idAttr ? ` id="${idAttr}"` : ''} class="sidebar-widget sidebar-widget--popular google-anno-skip" data-popular-snapshot="${escapeHtml(POPULAR_GUIDES_SNAPSHOT)}"><h2 class="sidebar-widget-title">よく読まれている記事</h2><div class="sidebar-widget-body"><p class="sidebar-widget-note">集計期間 ${escapeHtml(POPULAR_GUIDES_WINDOW)}</p><ol class="sidebar-popular-list">${itemsHtml}</ol></div></section>`;
}

function renderAuthorWidget() {
  return `  <section class="sidebar-widget sidebar-widget--author"><h2 class="sidebar-widget-title">運営者情報</h2><div class="sidebar-widget-body"><div class="sidebar-author-avatar" aria-hidden="true">か</div><p class="sidebar-author-name">かたかた</p><p class="sidebar-author-copy">2026年9月、ついにGoogle Play Pointsのダイヤモンドに到達。本人がいちばんびっくりしつつ、お得なゲーム課金やGoogle Playまわりの情報を、実際に使いながら調べて発信しています。</p><div class="sidebar-author-links"><a href="/author/katakata.html">運営者について</a><a href="https://katakatalab.com/" target="_blank" rel="noopener noreferrer">KatakataLab</a></div></div></section>`;
}

function renderHubSearchWidget() {
  return `  <section class="sidebar-widget sidebar-widget--search sidebar-tools-widget"><h2 class="sidebar-widget-title">記事を探す</h2><div class="sidebar-widget-body"><form class="sidebar-search-form" action="/blog/" method="get" role="search"><div class="sidebar-search-wrap"><svg class="sidebar-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/></svg><input id="sidebar-search-input" class="sidebar-search-input" type="search" name="q" placeholder="キーワード（例：ポケスリ）" aria-label="記事を検索"></div><button class="sidebar-search-button" type="submit">検索</button></form><button type="button" class="sidebar-library-btn" data-open-reading-library><span class="sidebar-library-left">${BOOKMARK_ICON_SVG}<span class="sidebar-library-copy"><strong>保存・閲覧履歴</strong><span data-library-hint>あとで読む・最近見た記事</span></span></span><span class="sidebar-library-right"><span class="saved-badge" data-saved-count hidden>0</span><svg class="sidebar-library-arrow" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></span></button></div></section>`;
}

function renderHubBrowseWidget(catalog = [], { currentArticle = null, includeAll = true } = {}) {
  const counts = new Map(BROWSE_CATEGORIES.map(label => [label, 0]));
  for (const article of catalog) {
    if (counts.has(article.browseCategory)) counts.set(article.browseCategory, counts.get(article.browseCategory) + 1);
  }
  const allItem = includeAll
    ? `<li class="sidebar-browse-item is-current-topic"><a class="sidebar-browse-category" href="/blog/" data-topic=""><span>すべての記事</span><span class="sidebar-browse-count" aria-label="${catalog.length}件">${catalog.length}</span></a></li>`
    : '';
  const catItems = BROWSE_CATEGORIES.map(label => {
    const count = counts.get(label) || 0;
    const current = currentArticle?.browseCategory === label;
    return `<li class="sidebar-browse-item${current ? ' is-current-topic' : ''}"><a class="sidebar-browse-category" href="/blog/?topic=${encodeURIComponent(label)}" data-topic="${escapeHtml(label)}"><span>${escapeHtml(label)}</span><span class="sidebar-browse-count" aria-label="${count}件">${count}</span></a></li>`;
  }).join('');
  const catsId = includeAll ? ' id="sidebar-cats-accordion"' : '';
  return `  <div class="sidebar-widget sidebar-widget--browse"><details${catsId} class="sidebar-accordion" open><summary class="sidebar-accordion-summary"><span>カテゴリーで絞る</span>${CHEVRON_ICON_SVG}</summary><div class="sidebar-widget-body"><ul class="sidebar-browse-list">${allItem}${catItems}</ul></div></details></div>`;
}

function renderHubGamesWidget(catalog = []) {
  const games = BlogUtils.gameTitleFilters(catalog).filter(name => catalog.some(item => item.gameTitle && BlogUtils.articleMatchesGameTitle({ gameTitle: item.gameTitle }, name))).sort((a, b) => a.localeCompare(b, 'ja'));
  return `  <div class="sidebar-widget sidebar-widget--games"><details id="sidebar-games-accordion" class="sidebar-accordion"><summary class="sidebar-accordion-summary"><span>ゲーム別に探す</span>${CHEVRON_ICON_SVG}</summary><div class="sidebar-widget-body"><ul class="sidebar-game-list">${games.map(name => `<li><a href="/blog/?game=${encodeURIComponent(name)}" data-game="${escapeHtml(name)}">${escapeHtml(name === 'ポケモンスリープ' ? 'ポケスリ' : name)}</a></li>`).join('')}</ul><a class="sidebar-games-calc-link" href="/games/">ゲーム別の計算機を見る →</a></div></details></div>`;
}

function renderInstallWidget() {
  return `  <section class="sidebar-widget sidebar-widget--install"><h2 class="sidebar-widget-title">このサイトをアプリに</h2><div class="sidebar-widget-body">
    <p>ホーム画面に置きたい方を選ぶと、追加の手順が開きます。</p>
    <div class="sidebar-install-links">
      <a href="/blog/#install-app"><img src="/blog/icon-192.png" width="32" height="32" loading="lazy" alt=""><span><span class="install-phrase">Play Points</span> <wbr><span class="install-phrase">まとめニュース</span><wbr><span class="install-phrase">をアプリに</span></span></a>
      <a href="/#install-app"><img src="/icon-192.png" width="32" height="32" loading="lazy" alt=""><span><span class="install-phrase">Playポイント計算機</span><wbr><span class="install-phrase">をアプリに</span></span></a>
    </div></div></section>`;
}

function renderHubAuthorWidget() {
  return `  <section class="sidebar-widget sidebar-widget--author"><h2 class="sidebar-widget-title">運営者情報</h2><div class="sidebar-widget-body"><div class="sidebar-author-avatar" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div><p class="sidebar-author-name">かたかた</p><p class="sidebar-author-copy">2026年9月、ついにGoogle Play Pointsのダイヤモンドに到達しました。いちばんびっくりしたのは私です。今週のリワードは何ポイント？ このゲーム、どこで課金するとお得？ 気になったことを自分で試して書いています。</p><div class="author-links sidebar-author-links"><a href="/author/katakata.html">運営者・検証方針</a><a href="https://katakatalab.com/" target="_blank" rel="noopener noreferrer">KatakataLab</a></div></div></section>`;
}

// 一覧・本文・最新情報・著者ページで同じ入口と見た目を使う。
function renderHeader(isBlog = false, current = '/blog/') {
  const brandHtml = isBlog
    ? `<h1 class="brand-heading"><a href="/blog/" class="brand">${renderGuideBrand(true)}</a></h1>`
    : `<div class="brand-heading"><a href="/blog/" class="site-logo">${renderGuideBrand(false)}</a></div>`;
  return `<header class="site-header guide-header"><div class="site-header-inner">${brandHtml}${renderNavigation(current, { blogMasthead: true })}<div class="site-header-links"><button type="button" class="header-library-btn" data-open-reading-library aria-label="保存した記事・閲覧履歴" title="保存した記事・閲覧履歴">${BOOKMARK_ICON_SVG}<span class="saved-badge header-saved-badge" data-saved-count hidden>0</span></button><button type="button" id="theme-toggle" class="reading-theme-toggle" aria-label="テーマ切替">${SUN_ICON_SVG}</button></div></div></header>`;
}

const FOOTER_LINK_ITEMS = Object.freeze([
  ['/', 'トップ計算機'],
  ['/games/', 'ゲーム計算機'],
  ['/blog/', '記事トップ'],
  ['/author/katakata.html', '運営者・検証方針'],
  ['/privacy.html', 'プライバシーポリシー'],
  ['/terms.html', '利用規約']
]);

function renderJapaneseArticleFooter({ footerClass = 'site-footer' } = {}) {
  const safeClass = escapeHtml(footerClass);
  const linksHtml = FOOTER_LINK_ITEMS
    .map(([href, label]) => `    <a href="${href}">${escapeHtml(label)}</a>`)
    .join('\n    <span class="footer-separator" aria-hidden="true">|</span>\n');
  return `<footer class="${safeClass}">\n  <p class="footer-nav-links">\n${linksHtml}\n  </p>\n  <p class="copyright">© 2026 Play Points まとめニュース / Playポイント計算機 All Rights Reserved.</p>\n  <p class="site-footer-trademark">Google Play、Google Play ロゴ、Android は Google LLC の商標です。当サイトは個人によって運営される非公式のファンサイト・計算ツールであり、Google LLC および掲載されている各ゲームの配信元・開発会社とは一切関係ありません。</p>\n</footer>`;
}

function syncFooterHtml(html, footerClass = 'site-footer') {
  const rendered = renderJapaneseArticleFooter({ footerClass });
  const pattern = new RegExp(`<footer\\b[^>]*class=["'][^"']*\\b${escapeHtml(footerClass)}\\b[^"']*["'][^>]*>[\\s\\S]*?<\\/footer>`, 'i');
  if (pattern.test(html)) {
    return html.replace(pattern, () => rendered);
  }
  return html;
}

function navigationAssets(html) {
  const existing = html.match(/<!-- guide-navigation-assets:start -->[\s\S]*?<!-- guide-navigation-assets:end -->/)?.[0];
  if (existing?.includes('/articles/guide-editorial.css')) {
    if (/\bguide-navigation\.js(?:\?[^"]*)?"[^>]*\bdefer\b/.test(existing)) return html;
    const updated = existing.replace(
      /(<script\b[^>]*\bsrc="\/js\/guide-navigation\.js(?:\?[^"]*)?"[^>]*)(>)/i,
      '$1 defer$2'
    );
    if (updated !== existing) return html.replace(existing, () => updated);
  }
  // 生成済みの専用ブロックを置換する。旧配置は独立した行ごと移行する。
  html = html.replace(/<!-- guide-navigation-assets:start -->[\s\S]*?<!-- guide-navigation-assets:end -->\n?/g, '');
  html = html.split('\n').filter(line => !/^\s*<(?:link|script)\s[^<>]*(?:href="\/articles\/(?:guide-navigation|guide-editorial)\.css|src="\/js\/guide-navigation\.js)/.test(line)).join('\n');
  return html.replace('</head>', '<!-- guide-navigation-assets:start -->\n<link rel="stylesheet" href="/articles/guide-navigation.css">\n<script src="/js/guide-navigation.js" defer></script>\n<link rel="stylesheet" href="/articles/guide-editorial.css">\n<!-- guide-navigation-assets:end -->\n</head>');
}

function renderGamesWidget(catalog) {
  const games = BlogUtils.gameTitleFilters(catalog).filter(name => catalog.some(item => item.gameTitle && BlogUtils.articleMatchesGameTitle({ gameTitle: item.gameTitle }, name))).sort((a, b) => a.localeCompare(b, 'ja'));
  return `<section class="sidebar-widget sidebar-widget--games"><h2 class="sidebar-widget-title">ゲーム別に探す</h2><div class="sidebar-widget-body"><ul class="sidebar-game-list">${games.map(name => `<li><a href="/blog/?game=${encodeURIComponent(name)}">${escapeHtml(BlogUtils.gameTitleLabel(name))}</a></li>`).join('')}</ul><a href="/games/">ゲーム別の計算機を見る</a></div></section>`;
}

function renderNavigation(current, { blogMasthead = false } = {}) {
  const guideByTopic = { 'ランク・ステータス': '/guides/ranks/', '使う・交換': '/guides/using-points/', 'トラブル・アカウント': '/guides/troubleshooting/' };
  const topic = new URL(current || '/', 'https://playpoint-sim.com').searchParams.get('topic');
  current = guideByTopic[topic] || current;
  return '<nav class="global-nav ja-global-nav" aria-label="目的から探す"><div class="global-nav-inner">'
    + NAV.map(([href, label]) => {
      if (blogMasthead) {
        const compactLabel = BLOG_NAV_LABELS.get(href) || label;
        const isCalc = href === '/';
        return `<a class="nav-item${isCalc ? ' nav-item--calc' : ''}" href="${escapeHtml(href)}"${href === current ? ' aria-current="page"' : ''}>${isCalc ? CALC_ICON_SVG : ''}<span>${compactLabel}</span></a>`;
      }
      return `<a class="nav-item" href="${escapeHtml(href)}"${href === current ? ' aria-current="page"' : ''}><span>${label}</span></a>`;
    }).join('') + '</div></nav>';
}

function renderHubSidebar(current, catalog = [], root = path.resolve(__dirname, '..'), imageCache = new Map()) {
  const isBlog = current === '/blog/';
  return `<aside class="sidebar-column ja-article-sidebar guide-hub-sidebar" aria-label="検索・お気に入り・人気記事・カテゴリーと運営者情報">
${renderHubSearchWidget()}
${renderPopularWidget({ href: current }, catalog, root, imageCache, { thumbsTop: 5 })}
${renderHubBrowseWidget(catalog, { includeAll: isBlog })}
${renderHubGamesWidget(catalog)}
  <section class="sidebar-widget sidebar-widget--calc"><h2 class="sidebar-widget-title">必要額を計算する</h2><div class="sidebar-widget-body"><div class="sidebar-calc-card"><p>目標ランクまであといくら必要か、現在のステータスとポイントからすぐ逆算できます。</p><a class="sidebar-next-link sidebar-calc-cta" href="/">${CALC_ICON_SVG}<span>Playポイント計算機へ</span></a></div></div></section>
${renderInstallWidget()}
${renderHubAuthorWidget()}
</aside>`;
}

const DIAMOND_VALLEY_FEATURE = '/campaign/diamond-valley-2026/';

function isDiamondValleyArticle(article) {
  return article.tags?.includes('大感謝祭2026') && article.tags.includes('DIAMOND VALLEY');
}

function syncGuideHubs(root, catalog, imageCache = new Map()) {
  for (const [file, current] of [['blog/index.html', '/blog/'], ['latest/index.html', '/latest/']]) {
    const absolute = path.join(root, file);
    if (!fs.existsSync(absolute)) continue;
    const before = fs.readFileSync(absolute, 'utf8');
    let html = before;
    const isBlog = current === '/blog/';
    const header = renderHeader(isBlog, current);
    if (html.includes('<!-- guide-header:start -->')) {
      html = html.replace(/<!-- guide-header:start -->[\s\S]*?<!-- guide-header:end -->/, `<!-- guide-header:start -->${header}<!-- guide-header:end -->`);
    } else if (isBlog) {
      html = html.replace(/<header class="blog-header[\s\S]*?<\/aside>/, `<!-- guide-header:start -->${header}<!-- guide-header:end -->`);
      html = html.replace('<main>', '<div class="guide-hub-layout"><main class="guide-hub-main">');
      html = html.replace('</main>', '</main><!-- guide-sidebar:start --><!-- guide-sidebar:end --></div>');
    } else {
      html = html.replace(/[ \t]*<header class="lp-page-header">[\s\S]*?<\/header>/, '');
      html = html.replace(/(<main class="calculator-wrapper lp-wrapper latest-visual">)/, `<!-- guide-header:start -->${header}<!-- guide-header:end --><div class="guide-hub-layout guide-latest-layout">$1`);
      html = html.replace('</main>', '</main><!-- guide-sidebar:start --><!-- guide-sidebar:end --></div>');
      html = html.replace('<html lang="ja">', '<html lang="ja" data-reading-theme="light">');
      html = html.replace('</head>', '<script>(function(){var d=document.documentElement,t=\'\';d.dataset.guideJs=\'1\';try{var s=JSON.parse(localStorage.getItem(\'katakata_blog_settings\')||\'{}\');if(s&&typeof s===\'object\'&&!Array.isArray(s)&&!(s.version>1)&&(s.theme===\'light\'||s.theme===\'dark\'))t=s.theme;}catch(e){}d.dataset.readingTheme=t||(matchMedia(\'(prefers-color-scheme:dark)\').matches?\'dark\':\'light\');})()</script>\n<script defer src="/js/reading-theme.js"></script>\n<link rel="stylesheet" href="/articles/reading-theme.css">\n</head>');
    }
    html = html.replace(/<!-- guide-sidebar:start -->[\s\S]*?<!-- guide-sidebar:end -->/, `<!-- guide-sidebar:start -->${renderHubSidebar(current, catalog, root, imageCache)}<!-- guide-sidebar:end -->`);
    if (isBlog) {
      const mobilePopular = renderPopularWidget({ href: current }, catalog, root, imageCache, { thumbsTop: 3, compact: true });
      const popularBlock = `<!-- hub-mobile-popular:start -->${mobilePopular}<!-- hub-mobile-popular:end -->`;
      if (/<!-- hub-mobile-popular:start -->[\s\S]*?<!-- hub-mobile-popular:end -->/.test(html)) {
        html = html.replace(/<!-- hub-mobile-popular:start -->[\s\S]*?<!-- hub-mobile-popular:end -->/, popularBlock);
      } else if (html.includes('<nav class="hub-reading-next"')) {
        html = html.replace('<nav class="hub-reading-next"', popularBlock + '\n        <nav class="hub-reading-next"');
      }
    }
    if (!html.includes('/articles/japanese-shell.css')) html = html.replace('</head>', '<link rel="stylesheet" href="/articles/japanese-shell.css">\n</head>');
    html = navigationAssets(html);
    html = syncFooterHtml(html, 'page-footer');
    if (before !== html) fs.writeFileSync(absolute, html);
  }

  const featureFile = path.join(root, DIAMOND_VALLEY_FEATURE.slice(1), 'index.html');
  if (fs.existsSync(featureFile)) {
    const before = fs.readFileSync(featureFile, 'utf8');
    const feature = { href: DIAMOND_VALLEY_FEATURE, category: 'キャンペーン', browseCategory: '最新情報・イベント' };
    const activeRelated = catalog.filter(isDiamondValleyArticle)
      .filter(item => !/【(?:受付|開催|会場|応募(?:・抽選)?)?終了】/.test(String(item.listTitle || item.label || '')));
    const priority = ['/articles/2026-12-29-diamond-valley-2026-week4.html', '/articles/2026-12-21-diamond-valley-2026-week3.html', '/articles/2026-12-07-diamond-valley-2026-guide.html'];
    const related = activeRelated.slice().sort((a, b) => {
      const ia = priority.indexOf(a.href), ib = priority.indexOf(b.href);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return 0;
    });
    const sidebar = renderSidebar(feature, 'reference', related, catalog, root, imageCache);
    let after = before;
    if (after.includes('<!-- guide-header:start -->')) {
      after = after.replace(/<!-- guide-header:start -->[\s\S]*?<!-- guide-header:end -->/, `<!-- guide-header:start -->${renderHeader(false, DIAMOND_VALLEY_FEATURE)}<!-- guide-header:end -->`);
    }
    after = after.replace(/<!-- guide-sidebar:start -->[\s\S]*?<!-- guide-sidebar:end -->/,
      () => `<!-- guide-sidebar:start -->${sidebar}<!-- guide-sidebar:end -->`);
    after = syncFooterHtml(after, 'site-footer');
    if (before !== after) fs.writeFileSync(featureFile, after);
  }

  const authorFile = path.join(root, 'author', 'katakata.html');
  if (fs.existsSync(authorFile)) {
    const before = fs.readFileSync(authorFile, 'utf8');
    let after = before;
    if (after.includes('<!-- guide-header:start -->')) {
      after = after.replace(/<!-- guide-header:start -->[\s\S]*?<!-- guide-header:end -->/, `<!-- guide-header:start -->${renderHeader(false, '/author/katakata.html')}<!-- guide-header:end -->`);
    }
    after = syncFooterHtml(after, 'site-footer');
    if (before !== after) fs.writeFileSync(authorFile, after);
  }
}

function renderSidebar(article, role, related, catalog = [], root = path.resolve(__dirname, '..'), imageCache = new Map()) {
  const canonical = href => String(href || '').replace(/\/index\.html$/, '/');
  const [rawHref, label] = nextFor(role, related, article);
  const href = canonical(rawHref);
  const nextRead = related.find(item => canonical(item.href) !== href);
  const nextReadHref = nextRead ? canonical(nextRead.href) : '';
  return `<aside class="sidebar-column ja-article-sidebar" aria-label="記事検索・カテゴリー・人気記事・次の行動" data-article-role="${role}" data-article-category="${categoryFor(article, role)}">
${renderHubSearchWidget()}
  <section class="sidebar-widget sidebar-widget--next sidebar-widget--role-${role} google-anno-skip"><h2 class="sidebar-widget-title">次にやること</h2><div class="sidebar-widget-body"><a class="sidebar-next-link" href="${escapeHtml(href)}">${escapeHtml(label)}</a>${nextRead ? '<p class="reader-next-read"><a class="sidebar-related-link" href="' + escapeHtml(nextReadHref) + '">' + escapeHtml(nextRead.label) + '</a></p>' : ''}</div></section>
${renderPopularWidget(article, catalog, root, imageCache, { thumbsTop: 5 })}
${renderHubBrowseWidget(catalog, { currentArticle: article, includeAll: false })}
${renderHubGamesWidget(catalog)}
${renderInstallWidget()}
${renderHubAuthorWidget()}
</aside>`;
}

function transformArticle(html, article, catalog, root = path.resolve(__dirname, '..'), imageCache = new Map()) {
  if (!GLOBAL_NAV.test(html)) throw new Error(article.path + ': 記事の共通ナビ・サイドバーが見つかりません');
  const role = classifyArticleRole(article.path, { listed: article.listed !== false });
  if (!role) throw new Error(article.path + ': 記事Roleがありません');
  const related = relatedFor(article, html, catalog);
  const nav = renderNavigation(article.href, { blogMasthead: true });
  const sidebar = renderSidebar(article, role, related, catalog, root, imageCache);
  const HEADER_TAG = /<header\b[^>]*class="[^"]*\bsite-header\b[^"]*"[^>]*>[\s\S]*?<\/header>/;
  let after = html;
  if (HEADER_TAG.test(after)) {
    const headerToken = '__PP_SITE_HEADER_TOKEN__';
    after = after.replace(HEADER_TAG, headerToken);
    after = after.replace(new RegExp('[ \\t]*' + GLOBAL_NAV.source + '\\s*', 'i'), '\n');
    after = after.replace(headerToken, () => renderHeader(false, article.href));
    after = normalizeSharedArticleCopy(removeLegacySidebarStylesheet(after));
  } else {
    after = normalizeSharedArticleCopy(removeLegacySidebarStylesheet(after.replace(GLOBAL_NAV, nav)));
  }
  const topic = article.browseCategory || categoryFor(article, role);
  const trail = [{ name: '記事トップ', href: '/blog/' },
    { name: topic, href: '/blog/?topic=' + encodeURIComponent(topic) }];
  if (isDiamondValleyArticle(article)) {
    trail.push({ name: '大感謝祭2026特集', href: DIAMOND_VALLEY_FEATURE });
  }
  const label = (article.listTitle || article.title).split('｜').join('：');
  const breadcrumb = `<div class="breadcrumbs-wrapper"><nav class="google-anno-skip" aria-label="パンくずリスト">${trail.map(item => `<a href="${item.href}">${escapeHtml(item.name)}</a> <span aria-hidden="true">&gt;</span> `).join('')}<span aria-current="page">この記事</span></nav></div>`;
  after = after.replace(/<div class="breadcrumbs-wrapper(?:\s+google-anno-skip)?">[\s\S]*?<\/div>/, breadcrumb);
  const canonicalHref = article.href.replace(/\/index\.html$/, '/');
  const breadcrumbItems = [...trail, { name: label, href: canonicalHref }]
    .map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: 'https://playpoint-sim.com' + item.href }));
  let hasBreadcrumbSchema = false;
  after = after.replace(/(<script\b[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g, (whole, start, json, end) => {
    const data = JSON.parse(json);
    const update = node => {
      if (!node || typeof node !== 'object') return;
      if ([].concat(node['@type'] || []).includes('BreadcrumbList')) {
        node.itemListElement = breadcrumbItems;
        hasBreadcrumbSchema = true;
      }
      if (Array.isArray(node)) node.forEach(update); else Object.values(node).forEach(update);
    };
    update(data); return start + JSON.stringify(data).replaceAll('<', '\\u003c') + end;
  });
  if (!hasBreadcrumbSchema) {
    const schema = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: breadcrumbItems };
    after = after.replace('</head>', '<script type="application/ld+json">' + JSON.stringify(schema).replaceAll('<', '\\u003c') + '</script>\n</head>');
  }
  if (SIDEBAR.test(after)) after = after.replace(SIDEBAR, sidebar);
  else {
    const end = after.lastIndexOf('</article>');
    if (end < 0) throw new Error(article.path + ': 本文の終端がありません');
    after = after.slice(0, end + 10) + '\n' + sidebar + after.slice(end + 10);
  }
  if (!after.includes('/articles/japanese-shell.css')) after = after.replace('</head>', '<link rel="stylesheet" href="/articles/japanese-shell.css">\n</head>');
  after = syncFooterHtml(after, 'site-footer');
  return navigationAssets(after);
}

function syncJapaneseNavigation(root) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'blog/articles.json'), 'utf8'));
  const articles = manifest.map(item => ({ ...item, path: item.file.replace(/^\.\.\//, ''), href: '/' + item.file.replace(/^\.\.\//, '').replace(/\/index\.html$/, '/'), label: item.title }));
  const catalog = articles.filter(item => item.listed !== false);
  const imageCache = new Map();
  let changed = 0;
  for (const article of catalog) {
    const absolute = path.join(root, article.path);
    const before = fs.readFileSync(absolute, 'utf8');
    const after = transformArticle(before, article, catalog, root, imageCache);
    if (before !== after) { fs.writeFileSync(absolute, after); changed++; }
  }
  syncGuideHubs(root, catalog, imageCache);
  const home = path.join(root, 'index.html');
  const homeBefore = fs.readFileSync(home, 'utf8');
  // 計算機トップは9月22日の独立したヘッダーを維持する。
  const homeAfter = homeBefore
    .replace(/<!-- guide-navigation-assets:start -->[\s\S]*?<!-- guide-navigation-assets:end -->\s*/g, '')
    .replace(/<!-- guide-calculator-header:start -->[\s\S]*?<!-- guide-calculator-header:end -->\s*/g, '');
  if (homeAfter !== homeBefore) fs.writeFileSync(home, homeAfter);
  return { checked: catalog.length, changed };
}
module.exports = { publicThumbnail, isSquareThumbnail, BROWSE_CATEGORIES, NAV, relatedFor, nextFor, renderBrowseWidget, renderSidebar, renderHeader, renderJapaneseArticleFooter, renderNavigation, syncGuideHubs, transformArticle, syncJapaneseNavigation };
