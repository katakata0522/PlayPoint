'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { LOCALES } = require('./intl-seo-content.cjs');
const { getIntlGuideCategory } = require('./intl-guide-taxonomy.cjs');
const { selectRelatedArticles } = require('./intl-related-guides.cjs');
const { extractRelatedTargets } = require('./article-role-next-action-audit.cjs');
const { classifyArticleRole } = require('./article-role-registry.cjs');
const { getPopularGuides, POPULAR_GUIDES_SNAPSHOT, POPULAR_GUIDES_WINDOW_START, POPULAR_GUIDES_WINDOW_END } = require('./intl-popular-guides.cjs');
const { COPY } = require('./intl-shell-copy.cjs');
const { readPublicImageDimensions } = require('./seo-head-audit.cjs');
const { loadBlogThumbMap, resolveCardThumbnail } = require('./intl-hub-discovery.cjs');

const CHROME_START = '<!-- INTL_ARTICLE_CHROME_START -->';
const CHROME_END = '<!-- INTL_ARTICLE_CHROME_END -->';
const FOOTER_START = '<!-- INTL_SITE_FOOTER_START -->';
const FOOTER_END = '<!-- INTL_SITE_FOOTER_END -->';
const SHELL_STYLESHEET = '/articles/intl-shell-v1.css';
const SECTION_ORDER = ['guides', 'levels', 'earn', 'games', 'troubleshooting', 'account', 'home'];
const CALC_NAV_ICON = '<svg class="nav-calc-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/></svg>';
const SECTION_ANCHORS = Object.freeze({ account: 'intl-hub-account', earn: 'intl-hub-earn', games: 'intl-hub-game-billing', levels: 'intl-hub-levels', troubleshooting: 'intl-hub-trouble' });
const REGION_PATHS = Object.freeze({ ja: '/', en: '/en/', ko: '/ko/', tw: '/tw/', hk: '/hk/', in: '/in/' });
const HUB_REGION_PATHS = Object.freeze({ ja: '/blog/', en: '/en/articles/', ko: '/ko/articles/', tw: '/tw/articles/', hk: '/hk/', in: '/in/' });

function publicThumbnail(value, rootDir = path.resolve(__dirname, '..')) {
  const relative = String(value || '').replace(/^\.\.\//, '');
  if (!/^(?:articles\/ogp\/[^/?#]+\.png|articles\/thumbnails\/[a-z0-9-]+\.webp|images\/game-icons\/[a-z0-9-]+\.(?:png|jpe?g|webp)|ogp\.png)$/i.test(relative)) return '';
  const original = '/' + relative;
  const sourcePath = path.join(rootDir, relative);
  if (!fs.existsSync(sourcePath)) return original;
  const digest = createHash('sha256').update(fs.readFileSync(sourcePath)).digest('hex').slice(0, 16);
  const thumbnail = `images/navigation-thumbnails/${digest}-186.webp`;
  return fs.existsSync(path.join(rootDir, thumbnail)) ? '/' + thumbnail : original;
}

function isSquareThumbnail(value) {
  const relative = String(value || '').replace(/^\.\.\//, '');
  return /^(?:articles\/thumbnails\/[a-z0-9-]+\.webp|images\/game-icons\/[a-z0-9-]+\.(?:png|jpe?g|webp))$/i.test(relative);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeHtmlEntities(value) {
  return String(value)
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number.parseInt(code, 10)))
    .replace(/&(amp|lt|gt|quot|#39);/g, entity => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" })[entity]);
}

function stripMarkupTags(value) {
  let text = '';
  let inTag = false;
  for (const ch of String(value)) {
    if (ch === '<') inTag = true;
    else if (ch === '>') inTag = false;
    else if (!inTag) text += ch;
  }
  return text;
}

function extractTitle(html, relativePath) {
  const match = String(html).match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if (!match) throw new Error(relativePath + ': h1 is missing');
  return decodeHtmlEntities(stripMarkupTags(match[1]).replace(/\s+/g, ' ').trim());
}

function categoryHref(localeKey, section) {
  const anchor = SECTION_ANCHORS[section];
  return '/' + localeKey + '/articles/' + (anchor ? '#' + anchor : '');
}

function resolveTarget(localeKey, target) {
  if (target === 'calculator') return '/' + localeKey + '/';
  if (target === 'related') return '#related-guides';
  if (target === 'earn') return categoryHref(localeKey, 'earn');
  if (target === 'troubleshooting') return categoryHref(localeKey, 'troubleshooting');
  return '/' + localeKey + '/articles/';
}

const ENGLISH_MARKETS = {
  'en-GB': { code: 'GB', name: 'United Kingdom' },
  'en-AU': { code: 'AU', name: 'Australia' }
};

function renderRegionSwitcher(localeKey, copy, variant, market) {
  const regionName = market?.name || copy.regionNames[localeKey];
  const regionCode = market?.code || ({ en: 'US', ko: 'KR', tw: 'TW' })[localeKey];
  const paths = variant === 'hub' ? HUB_REGION_PATHS : REGION_PATHS;
  const options = Object.entries(paths).map(([key, href]) => {
    const label = copy.regionNames[key];
    if (key === localeKey && !market) return '        <span class="site-region-current" aria-current="true">' + escapeHtml(label) + '</span>';
    return '        <a href="' + href + '">' + escapeHtml(label) + '</a>';
  });
  if (market) options.unshift('        <span class="site-region-current" aria-current="true">' + escapeHtml(regionName) + '</span>');
  return [
    '    <details class="site-region-switcher">',
    '      <summary data-region-code="' + regionCode + '" aria-label="' + escapeHtml(copy.regionLabel + ': ' + regionName) + '"><span aria-hidden="true">🌐</span><span>' + escapeHtml(regionName) + '</span></summary>',
    '      <div class="site-region-menu">',
    '        <p class="site-region-menu-label">' + escapeHtml(copy.regionLabel) + '</p>',
    ...options,
    '      </div>',
    '    </details>'
  ];
}

function renderBreadcrumbs(localeKey, title, section, variant, copy) {
  const locale = LOCALES[localeKey];
  const homeHref = '/' + localeKey + '/';
  const guidesHref = homeHref + 'articles/';
  const items = ['    <a href="' + homeHref + '">' + escapeHtml(locale.home) + '</a>'];

  if (variant === 'policy') {
    items.push('    <span aria-hidden="true">&gt;</span>', '    <span class="intl-breadcrumb-current">' + escapeHtml(title) + '</span>');
  } else if (variant === 'hub') {
    items.push('    <span aria-hidden="true">&gt;</span>', '    <span class="intl-breadcrumb-current">' + escapeHtml(locale.blog) + '</span>');
  } else {
    items.push('    <span aria-hidden="true">&gt;</span>', '    <a href="' + guidesHref + '">' + escapeHtml(locale.blog) + '</a>');
    if (SECTION_ANCHORS[section] && copy.nav[section]) {
      items.push('    <span aria-hidden="true">&gt;</span>', '    <a class="intl-breadcrumb-category" href="' + categoryHref(localeKey, section) + '">' + escapeHtml(copy.nav[section]) + '</a>');
    }
    items.push('    <span aria-hidden="true">&gt;</span>', '    <span class="intl-breadcrumb-current">' + escapeHtml(title) + '</span>');
  }

  return ['<div class="breadcrumbs-wrapper intl-article-breadcrumbs">', '  <nav aria-label="' + escapeHtml(copy.breadcrumb) + '">', ...items, '  </nav>', '</div>'];
}


const SITE_ORIGIN = 'https://playpoint-sim.com';

function canonicalUrlForPath(relativePath) {
  let normalized = '/' + String(relativePath).replace(/^\/+/, '');
  if (normalized.endsWith('/index.html')) normalized = normalized.slice(0, -'index.html'.length);
  return SITE_ORIGIN + normalized;
}

function buildBreadcrumbItems(localeKey, title, section, variant, relativePath) {
  const locale = LOCALES[localeKey];
  const copy = COPY[localeKey];
  const homeHref = '/' + localeKey + '/';
  const guidesHref = homeHref + 'articles/';
  const items = [{ name: locale.home, item: SITE_ORIGIN + homeHref }];

  if (variant === 'hub') {
    items.push({ name: locale.blog, item: SITE_ORIGIN + guidesHref });
    return items;
  }

  if (variant === 'policy') {
    items.push({ name: title, item: canonicalUrlForPath(relativePath) });
    return items;
  }

  items.push({ name: locale.blog, item: SITE_ORIGIN + guidesHref });
  if (SECTION_ANCHORS[section] && copy.nav[section]) {
    items.push({ name: copy.nav[section], item: SITE_ORIGIN + categoryHref(localeKey, section) });
  }
  items.push({ name: title, item: canonicalUrlForPath(relativePath) });
  return items;
}

function renderBreadcrumbSchema(localeKey, title, section, variant, relativePath) {
  const itemListElement = buildBreadcrumbItems(localeKey, title, section, variant, relativePath)
    .map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: item.item }));
  const schema = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement };
  return '<script type="application/ld+json" data-intl-breadcrumbs>' + JSON.stringify(schema) + '</script>';
}

function upsertBreadcrumbSchema(html, localeKey, title, section, variant, relativePath, newline) {
  const rendered = renderBreadcrumbSchema(localeKey, title, section, variant, relativePath);
  const managed = /<script\b[^>]*data-intl-breadcrumbs[^>]*>[\s\S]*?<\/script>/i;
  if (managed.test(html)) return String(html).replace(managed, rendered);
  if (/"@type"\s*:\s*"BreadcrumbList"/.test(html)) return html;
  return String(html).replace(/<\/head>/i, rendered + newline + '</head>');
}

function renderChrome(localeKey, title, section, variant, newline, market) {
  const locale = LOCALES[localeKey];
  const copy = COPY[localeKey];
  const homeHref = '/' + localeKey + '/';
  const guidesHref = homeHref + 'articles/';
  const policyHref = homeHref + 'author/katakata.html';
  const navLinks = {
    home: [homeHref, market ? 'US calculator' : locale.home, copy.navSub.home],
    guides: [guidesHref, locale.blog, copy.navSub.guides],
    troubleshooting: [categoryHref(localeKey, 'troubleshooting'), copy.nav.troubleshooting, copy.navSub.troubleshooting],
    earn: [categoryHref(localeKey, 'earn'), copy.nav.earn, copy.navSub.earn],
    games: [categoryHref(localeKey, 'games'), copy.nav.games, copy.navSub.games],
    levels: [categoryHref(localeKey, 'levels'), copy.nav.levels, copy.navSub.levels],
    account: [categoryHref(localeKey, 'account'), copy.nav.account, copy.navSub.account]
  };

  return [
    CHROME_START,
    '<a class="skip-link" href="#main-content">' + escapeHtml(copy.skip) + '</a>',
    '<header class="site-header guide-header intl-article-site-header">',
    '  <div class="site-header-inner">',
    '    <a class="site-logo" href="' + guidesHref + '"><span class="guide-brand-full"><span class="guide-wordmark">Play Points<span class="guide-brand-points" aria-hidden="true"><i></i><i></i><i></i></span></span><span class="guide-brand-caption">' + escapeHtml(copy.brandCaption) + '</span></span><span class="guide-brand-short">Play Points<span>' + escapeHtml(copy.brandShortSub || locale.blog) + '</span></span></a>',
    '    <div class="site-header-links site-header-tools">',
    '      <a class="site-about-link" href="' + policyHref + '">' + escapeHtml(copy.about) + '</a>',
    ...renderRegionSwitcher(localeKey, copy, variant, market),
    '      <details class="intl-mobile-menu"><summary>' + ({ en: 'Menu', ko: '메뉴', tw: '選單' })[localeKey] + '</summary><nav aria-label="' + escapeHtml(copy.primary) + '">',
    ...SECTION_ORDER.map(key => '        <a href="' + navLinks[key][0] + '">' + escapeHtml(navLinks[key][1]) + '</a>'),
    '        <a href="#reader-popular" data-reader-popular>' + escapeHtml(copy.popularTitle) + '</a>',
    '        <a href="' + guidesHref + '#reading-library" data-reading-library-menu data-open-reading-library>' + escapeHtml(copy.libraryMenu) + '</a>',
    '        <a href="' + policyHref + '">' + escapeHtml(copy.about) + '</a>',
    '      </nav></details>',
    '      <button type="button" class="header-library-btn" data-open-reading-library aria-label="' + escapeHtml(copy.libraryAria) + '" title="' + escapeHtml(copy.libraryAria) + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/></svg><span class="saved-badge header-saved-badge" data-saved-count hidden>0</span></button>',
    '      <button type="button" id="theme-toggle" class="reading-theme-toggle" aria-label="' + escapeHtml(copy.themeLabel) + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg></button>',
    '    </div>',
    '  </div>',
    '</header>',
    '<nav class="global-nav intl-global-nav" aria-label="' + escapeHtml(copy.primary) + '">',
    '  <div class="global-nav-inner">',
    ...SECTION_ORDER.map(key => {
      const [href, label, sub] = navLinks[key];
      const active = section === key ? ' active' : '';
      const calcClass = key === 'home' ? ' nav-item--calc' : '';
      const calcIcon = key === 'home' ? CALC_NAV_ICON : '';
      const ariaCurrent = section === key ? ' aria-current="page"' : '';
      return '    <a class="nav-item' + calcClass + active + '" href="' + href + '"' + ariaCurrent + '>' + calcIcon + '<span>' + escapeHtml(label) + '</span><span class="nav-sub">' + escapeHtml(sub) + '</span></a>';
    }),
    '  </div>',
    '</nav>',
    ...renderBreadcrumbs(localeKey, title, section, variant, copy),
    CHROME_END
  ].join(newline);
}

function renderSearchWidget(localeKey, newline) {
  const copy = COPY[localeKey];
  return [
    '  <section class="sidebar-widget sidebar-widget--search">',
    '    <h2 class="sidebar-widget-title">' + escapeHtml(copy.searchTitle) + '</h2>',
    '    <div class="sidebar-widget-body">',
    '      <form class="sidebar-search-form" action="/' + localeKey + '/articles/" method="get" role="search">',
    '        <input class="sidebar-search-input" type="search" name="q" placeholder="' + escapeHtml(copy.searchPlaceholder || '') + '" aria-label="' + escapeHtml(copy.searchLabel) + '">',
    '        <button class="sidebar-search-button" type="submit">' + escapeHtml(copy.searchButton) + '</button>',
    '      </form>',
    '      <button type="button" class="sidebar-library-btn" data-open-reading-library><span class="sidebar-library-left"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/></svg><span class="sidebar-library-copy"><strong>' + escapeHtml(copy.libraryTitle) + '</strong><span data-library-hint>' + escapeHtml(copy.libraryHint) + '</span></span></span><span class="sidebar-library-right"><span class="saved-badge" data-saved-count hidden>0</span><svg class="sidebar-library-arrow" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></span></button>',
    '      <div class="sidebar-search-footer"><a class="sidebar-browse-link" href="/' + localeKey + '/articles/">' + escapeHtml(copy.allGuides) + '</a></div>',
    '    </div>',
    '  </section>'
  ].join(newline);
}

function renderNextWidget(localeKey, role, variant, newline, relativePath, rootDir) {
  const copy = COPY[localeKey];
  const config = variant === 'article' ? (copy.role[role] || copy.role.reference) : (variant === 'hub' ? copy.hub : null);
  if (!config) return '';
  const game = require('./intl-game-article-discovery.cjs').metadata('/' + relativePath.replace(/^\//, ''));
  const hasGameCalculator = game && fs.existsSync(path.join(rootDir, localeKey, 'games', game.id, 'index.html'));
  const target = hasGameCalculator ? `/${localeKey}/games/${game.id}/` : resolveTarget(localeKey, config.target);
  const roleClass = variant === 'article' ? ' sidebar-widget--role-' + (role || 'reference') : '';
  return [
    '  <section class="sidebar-widget sidebar-widget--next' + roleClass + '">',
    '    <h2 class="sidebar-widget-title">' + escapeHtml(config.kicker) + '</h2>',
    '    <div class="sidebar-widget-body">',
    ...(variant === 'hub' && config.body ? ['      <p class="sidebar-next-copy">' + escapeHtml(config.body) + '</p>'] : []),
    '      <a class="sidebar-next-link" href="' + escapeHtml(target) + '">' + escapeHtml(hasGameCalculator ? game.name + ' · ' + config.cta : config.cta) + '</a>',
    '    </div>',
    '  </section>'
  ].join(newline);
}

function renderPopularWidget(localeKey, currentPath, catalog = [], rootDir = path.resolve(__dirname, '..'), newline = '\n') {
  const copy = COPY[localeKey];
  const popular = getPopularGuides(localeKey, currentPath, 3);
  const byHref = new Map(catalog.map(item => [item.href, item]));
  const imageCache = new Map();
  return [
    '  <section class="sidebar-widget sidebar-widget--popular" id="reader-popular" data-popular-snapshot="' + escapeHtml(POPULAR_GUIDES_SNAPSHOT) + '">',
    '    <h2 class="sidebar-widget-title">' + escapeHtml(copy.popularTitle) + '</h2>',
    '    <div class="sidebar-widget-body">',
    '      <p class="sidebar-widget-note">' + escapeHtml(({ en: 'Readership: ', ko: '읽기 집계: ', tw: '閱讀統計：' })[localeKey] + POPULAR_GUIDES_WINDOW_START + '–' + POPULAR_GUIDES_WINDOW_END) + '</p>',
    '      <ol class="sidebar-popular-list">',
    ...popular.map(item => {
      const rank = String(item.rank).padStart(2, '0');
      const meta = byHref.get(item.href);
      const showThumb = item.rank <= 3;
      const thumbSrc = showThumb ? publicThumbnail(meta?.thumbnail, rootDir) : '';
      const dim = thumbSrc ? readPublicImageDimensions(rootDir, thumbSrc, imageCache) : null;
      const square = thumbSrc && isSquareThumbnail(meta?.thumbnail);
      const isCurrentClass = item.isCurrent ? ' is-current' : '';
      const title = item.isCurrent
        ? '<span class="sidebar-popular-current-title">' + escapeHtml(item.label) + '</span><span class="sidebar-popular-reading">' + escapeHtml(copy.reading) + '</span>'
        : '<a class="sidebar-popular-link" href="' + escapeHtml(item.href) + '">' + escapeHtml(item.label) + '</a>';
      if (thumbSrc) {
        return '        <li class="sidebar-popular-item' + isCurrentClass + ' sidebar-popular-has-thumb" data-rank="' + item.rank + '"><span class="sidebar-popular-rank">' + rank + '</span><div class="sidebar-popular-thumb' + (square ? ' sidebar-popular-thumb--square' : '') + '"><img src="' + escapeHtml(thumbSrc) + '"' + (dim ? ' width="' + dim.width + '" height="' + dim.height + '"' : '') + ' alt="" loading="lazy" decoding="async"></div><div class="sidebar-popular-feature-copy">' + title + '</div></li>';
      }
      return '        <li class="sidebar-popular-item' + isCurrentClass + '" data-rank="' + item.rank + '"><span class="sidebar-popular-rank">' + rank + '</span><div>' + title + '</div></li>';
    }),
    '      </ol>',
    '    </div>',
    '  </section>'
  ].join(newline);
}

function renderRelatedWidget(localeKey, relatedArticles, newline) {
  if (!Array.isArray(relatedArticles) || relatedArticles.length === 0) return '';
  const copy = COPY[localeKey];
  return [
    '  <section class="sidebar-widget sidebar-widget--related" id="related-guides">',
    '    <h2 class="sidebar-widget-title">' + escapeHtml(copy.relatedTitle) + '</h2>',
    '    <div class="sidebar-widget-body"><ul class="sidebar-related-list">',
    ...relatedArticles.map(([href, label]) => '      <li class="sidebar-related-item"><a class="sidebar-related-link" href="' + escapeHtml(href) + '">' + escapeHtml(label) + '</a></li>'),
    '    </ul></div>',
    '  </section>'
  ].join(newline);
}

function renderAuthorWidget(localeKey, newline) {
  const copy = COPY[localeKey];
  const policyHref = '/' + localeKey + '/author/katakata.html';
  return [
    '  <section class="sidebar-widget sidebar-widget--author">',
    '    <h2 class="sidebar-widget-title">' + escapeHtml(copy.authorTitle) + '</h2>',
    '    <div class="sidebar-widget-body sidebar-author-card">',
    '      <div class="sidebar-author-avatar" aria-hidden="true">K</div>',
    '      <div><p class="sidebar-author-name">Katakata</p><p class="sidebar-author-copy">' + escapeHtml(copy.authorTrust) + '</p></div>',
    '      <div class="sidebar-author-links">',
    '        <a href="' + policyHref + '">' + escapeHtml(copy.authorCta) + '</a>',
    '        <a href="https://katakatalab.com/who-is-katakata.html" target="_blank" rel="me noopener noreferrer">' + escapeHtml(copy.labCta) + '</a>',
    '      </div>',
    '    </div>',
    '  </section>'
  ].join(newline);
}

function renderBrowseWidget(localeKey, section, catalog = [], newline = '\n', rootDir = path.resolve(__dirname, '..')) {
  const copy = COPY[localeKey];
  const items = ['account', 'earn', 'games', 'levels', 'troubleshooting'];
  const counts = new Map(items.map(k => [k, 0]));
  for (const article of catalog) {
    const cat = article.section || 'account';
    if (counts.has(cat)) counts.set(cat, counts.get(cat) + 1);
  }
  // 一覧の最終カードから同じ範囲を集計し、紹介カードの重複は除く。
  const hub = path.join(rootDir, localeKey, 'articles', 'index.html');
  if (fs.existsSync(hub)) {
    const cards = new Map();
    for (const match of fs.readFileSync(hub, 'utf8').matchAll(/<a\b(?=[^>]*\bdata-guide-card)[^>]*>/g)) {
      const href = match[0].match(/\bhref="([^"]+)"/)?.[1];
      const category = match[0].match(/\bdata-category="([^"]+)"/)?.[1];
      if (href && counts.has(category)) cards.set(href, category);
    }
    if (cards.size) { for (const key of items) counts.set(key, 0); for (const category of cards.values()) counts.set(category, counts.get(category) + 1); }
  }
  return [
    '  <section class="sidebar-widget sidebar-widget--browse">',
    '    <h2 class="sidebar-widget-title">' + escapeHtml(copy.browseTitle) + '</h2>',
    '    <div class="sidebar-widget-body sidebar-browse-grid"><ul class="sidebar-browse-list">',
    ...items.map(key => {
      const count = counts.get(key) || 0;
      const isCurrent = section === key;
      const countLabel = count + (/^[a-z]/i.test(copy.countUnit) ? ' ' : '') + copy.countUnit;
      return '      <li class="sidebar-browse-item' + (isCurrent ? ' is-current-topic' : '') + '"><a class="sidebar-browse-category" href="' + categoryHref(localeKey, key) + '"><span>' + escapeHtml(copy.nav[key]) + '</span><span class="sidebar-browse-count" aria-label="' + escapeHtml(countLabel) + '">' + count + '</span></a></li>';
    }),
    '    </ul></div>',
    '  </section>'
  ].join(newline);
}

function renderSidebar(localeKey, relativePath, section, role, relatedArticles, variant, catalog = [], rootDir = path.resolve(__dirname, '..'), newline = '\n') {
  const copy = COPY[localeKey];
  const widgets = [];
  widgets.push(renderSearchWidget(localeKey, newline));
  widgets.push(renderPopularWidget(localeKey, '/' + String(relativePath).replace(/^\//, ''), catalog, rootDir, newline));
  widgets.push(renderBrowseWidget(localeKey, section, catalog, newline, rootDir));
  if (variant === 'article') {
    const related = renderRelatedWidget(localeKey, relatedArticles, newline);
    if (related) widgets.push(related);
  }
  const next = renderNextWidget(localeKey, role, variant, newline, relativePath, rootDir);
  if (next) widgets.push(next);
  if (variant !== 'policy') widgets.push(renderAuthorWidget(localeKey, newline));
  return ['<aside class="sidebar-column intl-article-sidebar" aria-label="' + escapeHtml(copy.sidebar) + '" data-article-role="' + (role || 'reference') + '" data-article-category="' + section + '">', ...widgets, '</aside>'].join(newline);
}

function renderSiteFooter(localeKey, newline) {
  const locale = LOCALES[localeKey];
  const copy = COPY[localeKey];
  const links = [
    ['/' + localeKey + '/', copy.footerLinks.calc],
    ['/' + localeKey + '/articles/', copy.footerLinks.guides],
    ['/' + localeKey + '/author/katakata.html', copy.footerLinks.about],
    ['/' + localeKey + '/privacy.html', copy.footerLinks.privacy],
    ['/' + localeKey + '/terms.html', copy.footerLinks.terms]
  ].map(([href, label]) => '<a href="' + href + '">' + escapeHtml(label) + '</a>').join(' ');
  return [
    FOOTER_START,
    '<footer class="site-footer intl-site-footer">',
    '  <div class="site-footer-links">' + links + '</div>',
    '  <p class="site-footer-disclaimer">' + escapeHtml(copy.footerDisclaimer) + '</p>',
    '  <p class="site-footer-trademark">' + escapeHtml(locale.trademarkNotice) + '</p>',
    '</footer>',
    FOOTER_END
  ].join(newline);
}

function upsertSiteFooter(html, rendered, newline) {
  let next = String(html)
    .replace(new RegExp(FOOTER_START + '[\\s\\S]*?' + FOOTER_END + '\\r?\\n?', 'g'), '')
    .replace(/[ \t]*<footer class="article-footer">[\s\S]*?<\/footer>\r?\n?/gi, '');
  if (next.includes('<!-- INTL_ARTICLE_LAYOUT_END -->')) {
    return next.replace('<!-- INTL_ARTICLE_LAYOUT_END -->', () => '<!-- INTL_ARTICLE_LAYOUT_END -->' + newline + rendered);
  }
  if (/(<\/aside>\s*<\/div>)/i.test(next)) {
    return next.replace(/(<\/aside>\s*<\/div>)/i, (_, closing) => closing + newline + rendered);
  }
  return next.replace(/<\/body>/i, rendered + newline + '</body>');
}

function ensureStylesheet(html, newline) {
  let next = html;
  if (!next.includes('/js/guide-navigation.js')) next = next.replace(/<\/head>/i, '<script src="/js/guide-navigation.js" defer></script>' + newline + '</head>');
  if (!next.includes(SHELL_STYLESHEET)) {
    const intlCss = /<link\b[^>]*href=["'][^"']*\/articles\/intl-article\.css(?:\?[^"']*)?["'][^>]*>/i;
    if (intlCss.test(next)) next = next.replace(intlCss, match => match + newline + '<link rel="stylesheet" href="' + SHELL_STYLESHEET + '">');
    else next = next.replace(/<\/head>/i, '<link rel="stylesheet" href="' + SHELL_STYLESHEET + '">' + newline + '</head>');
  }
  if (!next.includes('/articles/japanese-shell.css')) {
    next = next.replace(/<\/head>/i, '<link rel="stylesheet" href="/articles/japanese-shell.css">' + newline + '</head>');
  }
  // 海外記事で97%未使用だった日本語専用CSSはintl-shell-v1.cssへ抽出したため、既存参照を除去する。
  next = next.replace(/[ \t]*<link\b[^>]*\bhref=["'][^"']*\/articles\/(?:guide-navigation|guide-editorial)\.css(?:\?[^"']*)?["'][^>]*>\r?\n?/gi, '');
  return next;
}

function ensureMainTarget(html) {
  return String(html).replace(/<main\b([^>]*\bclass=["'][^"']*\bmain-card\b[^"']*["'][^>]*)>/i, (full, attrs) => {
    if (/\bid=["']main-content["']/i.test(full)) return full;
    return '<main id="main-content"' + attrs + '>';
  });
}

function enhanceAuthorBox(html, localeKey) {
  if (/class=["'][^"']*\bauthor-box-links\b/i.test(html)) return html;
  const copy = COPY[localeKey];
  const policyHref = '/' + localeKey + '/author/katakata.html';
  return String(html).replace(/(<aside\b[^>]*class=["'][^"']*\bauthor-box\b[^"']*["'][^>]*>[\s\S]*?)(<\/aside>)/i, (full, body, close) => {
    const links = '<p class="author-box-links"><a href="' + policyHref + '">' + escapeHtml(copy.authorCta) + '</a><span aria-hidden="true">·</span><a href="https://katakatalab.com/who-is-katakata.html" target="_blank" rel="me noopener noreferrer">' + escapeHtml(copy.labCta) + '</a></p>';
    return body + links + close;
  });
}

function replaceChrome(html, rendered) {
  const pattern = /<!-- INTL_ARTICLE_CHROME_START -->[\s\S]*?<!-- INTL_ARTICLE_CHROME_END -->/;
  if (!pattern.test(html)) throw new Error('international shell chrome marker is missing');
  return String(html).replace(pattern, rendered);
}

function replaceSidebar(html, rendered) {
  const pattern = /<aside\b[^>]*class=["'][^"']*\bsidebar-column\b[^"']*(?:intl-article-sidebar|ja-article-sidebar)[^"']*["'][^>]*>[\s\S]*?<\/aside>/i;
  if (!pattern.test(html)) throw new Error('sidebar column is missing');
  return String(html).replace(pattern, rendered);
}

function syncPage({ rootDir, localeKey, relativePath, section, role = null, relatedArticles = null, variant, catalog = [] }) {
  const absolutePath = path.join(rootDir, relativePath);
  if (!fs.existsSync(absolutePath)) return false;
  const before = fs.readFileSync(absolutePath, 'utf8');
  const newline = before.includes('\r\n') ? '\r\n' : '\n';
  const title = extractTitle(before, relativePath);
  let after = ensureStylesheet(before, newline);
  const language = before.match(/<html\b[^>]*\blang="([^"]+)"/i)?.[1];
  after = replaceChrome(after, renderChrome(localeKey, title, section, variant, newline, ENGLISH_MARKETS[language]));
  after = upsertBreadcrumbSchema(after, localeKey, title, section, variant, relativePath, newline);
  after = replaceSidebar(after, renderSidebar(localeKey, relativePath, section, role, relatedArticles, variant, catalog, rootDir, newline));
  after = upsertSiteFooter(after, renderSiteFooter(localeKey, newline), newline);
  after = ensureMainTarget(after);
  if (variant === 'article') after = enhanceAuthorBox(after, localeKey);
  if (after === before) return false;
  fs.writeFileSync(absolutePath, after, 'utf8');
  return true;
}

function buildCatalog(rootDir, localeKey) {
  const articleDir = path.join(rootDir, localeKey, 'articles');
  if (!fs.existsSync(articleDir)) return [];
  const blogThumbByFile = loadBlogThumbMap(rootDir);
  return fs.readdirSync(articleDir)
    .filter(file => file.endsWith('.html') && file !== 'index.html')
    .sort()
    .map(file => {
      const relativePath = path.posix.join(localeKey, 'articles', file);
      const html = fs.readFileSync(path.join(rootDir, relativePath), 'utf8');
      const section = getIntlGuideCategory(relativePath) || 'guides';
      const thumb = resolveCardThumbnail(rootDir, '/' + relativePath, section, html, blogThumbByFile);
      return {
        path: relativePath,
        href: '/' + relativePath,
        label: extractTitle(html, relativePath),
        section,
        thumbnail: thumb.src.replace(/^\//, '')
      };
    });
}

// 同じ単語があるだけで、既存記事のトラブル解決リンクや購入手順を置き換えない。
// この組の関連記事は組内からも選べる。記事一覧、検索、件数や本文リンクには適用しない。
const PURCHASE_GUIDE_SET = new Set([
  'google-account-delete-play-points', 'google-play-error-codes',
  'google-play-gift-card-gifting', 'google-play-purchase-verification',
  'google-play-receipts-invoices', 'iphone-to-android-play-points',
  'wuthering-waves-lunite-subscription-play-points', 'shadowverse-worlds-beyond-webstore-vs-google-play',
  'mementomori-monthly-boost-covenant-play-points', 'reverse-1999-roaring-month-play-points'
]);
const isPurchaseGuide = article => PURCHASE_GUIDE_SET.has(path.posix.basename(article.path, '.html'));
// 季節限定記事の追加は既存ガイドの常設導線を置き換えない。新規記事同士と本文のリンクは維持する。
const seasonalArticlePaths = new Set(require('./manual-intl-articles.cjs').SEASONAL_INTL_ARTICLE_FILES);


function syncIntlNavigationSidebarV1(rootDir) {
  const summary = { checked: 0, changed: 0 };
  for (const localeKey of Object.keys(COPY)) {
    const catalog = buildCatalog(rootDir, localeKey);
    const otherGuides = catalog.filter(article => !isPurchaseGuide(article));
    for (const article of catalog) {
      const html = fs.readFileSync(path.join(rootDir, article.path), 'utf8');
      const byPath = new Map(catalog.map(item => [item.path, item]));
      const curated = extractRelatedTargets(article.path, html).filter(target => target !== article.path && byPath.has(target));
      // ゲーム課金の記事は、購入・獲得率・税の既存3導線を維持する。
      const game = require('./intl-game-article-discovery.cjs').metadata('/' + article.path);
      const candidates = isPurchaseGuide(article) ? catalog : otherGuides;
      const relatedPool = seasonalArticlePaths.has(article.path)
        ? candidates
        : candidates.filter(candidate => !seasonalArticlePaths.has(candidate.path) || curated.includes(candidate.path));
      const relatedArticles = selectRelatedArticles(relatedPool, article.path, game ? 3 : 2, { preferredPaths: curated });
      const section = article.section || 'guides';
      const role = classifyArticleRole(article.path) || 'reference';
      summary.checked++;
      if (syncPage({ rootDir, localeKey, relativePath: article.path, section, role, relatedArticles, variant: 'article', catalog })) summary.changed++;
    }

    const hubPath = path.posix.join(localeKey, 'articles', 'index.html');
    if (fs.existsSync(path.join(rootDir, hubPath))) {
      summary.checked++;
      if (syncPage({ rootDir, localeKey, relativePath: hubPath, section: 'guides', variant: 'hub', catalog })) summary.changed++;
    }

    const policyPath = path.posix.join(localeKey, 'author', 'katakata.html');
    if (fs.existsSync(path.join(rootDir, policyPath))) {
      summary.checked++;
      if (syncPage({ rootDir, localeKey, relativePath: policyPath, section: 'policy', variant: 'policy', catalog })) summary.changed++;
    }
  }
  return summary;
}

module.exports = { COPY, SHELL_STYLESHEET, renderChrome, renderSidebar, syncIntlNavigationSidebarV1 };
