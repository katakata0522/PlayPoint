'use strict';
const { INTERNATIONAL_LOCALES } = require('./locale-ids.cjs');

const fs = require('node:fs');
const path = require('node:path');
const { LABELS: GAME_LABELS, metadata: gameMetadata } = require('./intl-game-article-discovery.cjs');
const {
  CATEGORY_KEYS,
  getCategoryLabels,
  getIntlGuideCategory
} = require('./intl-guide-taxonomy.cjs');

const HUB_COPY = Object.freeze({
  en: {
    purposeAria: 'Browse by goal',
    purposes: [
      { href: '/en/articles/google-play-points-basics.html', title: 'New to Play Points', filter: '', icon: 'compass' },
      { href: '#intl-hub-levels', title: 'Levels & perks', filter: 'levels', icon: 'star' },
      { href: '#intl-hub-earn', title: 'Earn & spend', filter: 'earn', icon: 'tag' },
      { href: '#intl-hub-trouble', title: 'Troubleshooting', filter: 'troubleshooting', icon: 'help' }
    ],
    browse: 'Guides',
    searchLabel: 'Search guides',
    searchPlaceholder: 'Search guides...',
    categoryLabel: 'Category',
    all: 'All guides',
    sortLabel: 'Sort by',
    sortOptions: Object.freeze({ relevance: 'Relevance', newest: 'Newest', oldest: 'Oldest', updated: 'Recently updated' }),
    moreFilters: 'Game & purchase filters',
    result: count => `${count} guide${count === 1 ? '' : 's'}`,
    pageSummary: (start, end, total, page, pages) => `Showing ${start}–${end} of ${total} · Page ${page} of ${pages}`,
    prevLabel: '← Prev',
    nextLabel: 'Next →',
    paginationAria: 'Guide pagination',
    updatedPrefix: 'Updated ',
    publishedPrefix: 'Published ',
    regionNoticeHtml: '<p class="intl-hub-region-note" role="note" data-intl-hub-region-note>Guides use US rules unless the title names another country. Reading from India? Open the <a href="/in/" hreflang="en-IN">India (INR) calculator</a> or <a href="/in/google-play-points-guide.html" hreflang="en-IN">India ₹5 &amp; levels guide</a>.</p>',
    empty: 'No guides match this search. Try another keyword or category.'
  },
  ko: {
    purposeAria: '목적별 가이드',
    purposes: [
      { href: '/ko/articles/google-play-points-basics.html', title: '입문자 안내', filter: '', icon: 'compass' },
      { href: '#intl-hub-levels', title: '등급·리워드', filter: 'levels', icon: 'star' },
      { href: '#intl-hub-earn', title: '적립·사용', filter: 'earn', icon: 'tag' },
      { href: '#intl-hub-trouble', title: '문제 해결', filter: 'troubleshooting', icon: 'help' }
    ],
    browse: '가이드 목록',
    searchLabel: '가이드 검색',
    searchPlaceholder: '키워드로 검색',
    categoryLabel: '분류',
    all: '모든 가이드',
    sortLabel: '정렬',
    sortOptions: Object.freeze({ relevance: '관련도순', newest: '최신순', oldest: '오래된순', updated: '업데이트순' }),
    moreFilters: '게임·결제 유형 필터',
    result: count => `${count}개 가이드`,
    pageSummary: (start, end, total, page, pages) => `전체 ${total}개 중 ${start}–${end}번째 · ${page} / ${pages}페이지`,
    prevLabel: '← 이전',
    nextLabel: '다음 →',
    paginationAria: '페이지 이동',
    updatedPrefix: '',
    publishedPrefix: '',
    regionNoticeHtml: '',
    empty: '검색 조건에 맞는 가이드가 없습니다. 다른 키워드나 분류를 선택해 보세요.'
  },
  tw: {
    purposeAria: '依需求尋找指南',
    purposes: [
      { href: '/tw/articles/google-play-points-basics.html', title: '新手入門', filter: '', icon: 'compass' },
      { href: '#intl-hub-levels', title: '等級與回饋', filter: 'levels', icon: 'star' },
      { href: '#intl-hub-earn', title: '積點與使用', filter: 'earn', icon: 'tag' },
      { href: '#intl-hub-trouble', title: '問題排解', filter: 'troubleshooting', icon: 'help' }
    ],
    browse: '指南列表',
    searchLabel: '搜尋指南',
    searchPlaceholder: '搜尋關鍵字',
    categoryLabel: '分類',
    all: '全部指南',
    sortLabel: '排序',
    sortOptions: Object.freeze({ relevance: '相關度', newest: '最新發布', oldest: '最舊優先', updated: '最近更新' }),
    moreFilters: '遊戲與消費類型篩選',
    result: count => `共 ${count} 篇指南`,
    pageSummary: (start, end, total, page, pages) => `共 ${total} 篇，顯示第 ${start}–${end} 篇 · 第 ${page} / ${pages} 頁`,
    prevLabel: '← 上一頁',
    nextLabel: '下一頁 →',
    paginationAria: '文章分頁',
    updatedPrefix: '',
    publishedPrefix: '',
    regionNoticeHtml: '<p class="intl-hub-region-note" role="note" data-intl-hub-region-note>本頁內容以台灣（NT$）規則為主。香港讀者可使用 <a href="/hk/" hreflang="zh-HK">香港版計算器</a> 並參考 <a href="/hk/google-play-points-guide.html" hreflang="zh-HK">香港等級與 HK$7 指南</a>。</p>',
    empty: '找不到符合條件的指南，請改用其他關鍵字或分類。'
  }
});

const PURPOSE_ICONS = Object.freeze({
  compass: '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/>',
  star: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>'
});

const JP_TEXT_THUMBNAILS = new Set([
  'google-play-fest-2026-editorial-square-v1.webp',
  'play-pass-fest-bonus-2026-square-v1.webp',
  'google-play-balance-combine-payment-square-v1.webp',
  'play-points-stamp-cards-square-v1.webp',
  'play-credit-subscription-2026-square-v1.webp',
  'google-play-credit-uses-square-v1.webp',
  'google-play-gift-card-not-working-square-v1.webp',
  'google-play-pass-after-cancellation-square-v1.webp',
  'google-play-payment-failed-square-v1.webp'
]);

const SLUG_THUMBNAIL_OVERRIDES = Object.freeze({
  'cod-mobile-cp-web-store-vs-google-play': '/images/game-icons/cod-mobile.webp',
  'codmobile-holiday': '/images/game-icons/cod-mobile.webp',
  'genshin-top-up-center-vs-google-play': '/images/game-icons/genshin.webp',
  'nikke-monthly-card-midasbuy-vs-google-play': '/images/game-icons/nikke.webp',
  'google-play-credit-uses': '/articles/thumbnails/best-use-square-v1.webp',
  'google-play-points-use-coupons': '/articles/thumbnails/pixel-discount-coupon-square-v1.webp',
  'google-play-gift-card-not-working': '/articles/thumbnails/gift-card-square-v1.webp',
  'google-play-pass-after-cancellation': '/articles/thumbnails/play-pass-worth-it-square-v1.webp',
  'google-play-payment-failed': '/articles/thumbnails/play-credit-not-working-square-v1.webp',
  'google-play-credit-subscriptions': '/articles/thumbnails/subscription-square-v1.webp',
  'google-play-points-stamp-cards': '/articles/thumbnails/earn-play-points-free-square-v1.webp',
  '2026-10-12-google-play-fest-2026': '/articles/thumbnails/campaign-square-v1.webp',
  '2026-10-12-play-pass-double-points-6x': '/articles/thumbnails/play-pass-worth-it-square-v1.webp',
  'google-play-balance-combine-payment': '/articles/thumbnails/payment-methods-points-square-v1.webp',
  'google-play-points-platinum-diamond-cost': '/articles/thumbnails/diamond-worth-it-square-v1.webp',
  'google-play-points-reward-codes': '/articles/thumbnails/promo-code-square-v1.webp',
  'google-play-points-rounding-tax': '/articles/thumbnails/points-value-100-square-v1.webp',
  'google-play-points-country-differences': '/articles/thumbnails/play-country-change-points-square-v1.webp',
  'google-play-points-level-maintenance-reset': '/articles/thumbnails/january-rank-reset-square-v1.webp',
  'google-play-points-promotion-not-applied': '/articles/thumbnails/play-points-promotion-not-showing-square-v1.webp'
});

const HREF_THUMBNAIL_OVERRIDES = Object.freeze({
  '/status/silver/': '/articles/thumbnails/fastest-silver-square-v1.webp',
  '/status/gold/': '/articles/thumbnails/fastest-gold-square-v1.webp',
  '/status/platinum/': '/articles/thumbnails/fastest-platinum-square-v1.webp',
  '/status/diamond/': '/articles/thumbnails/diamond-vip-square-v1.webp',
  '/maintenance/platinum/': '/articles/thumbnails/gold-platinum-worth-it-square-v1.webp',
  '/maintenance/diamond/': '/articles/thumbnails/playpoints-rank-maintenance-square-v1.webp',
  '/campaign/2x/': '/articles/thumbnails/play-points-day-square-v1.webp',
  '/campaign/3x/': '/articles/thumbnails/play-points-calendar-schedule-guide-2026-square-v1.webp',
  '/campaign/wait/': '/articles/thumbnails/new-year-campaign-square-v1.webp',
  '/amount/10000/': '/articles/thumbnails/points-value-500-1000-square-v1.webp',
  '/points-cost/': '/articles/thumbnails/points-value-1-square-v1.webp'
});

const CATEGORY_FALLBACK_THUMBNAIL = Object.freeze({
  levels: '/articles/thumbnails/playpoints-rank-maintenance-square-v1.webp',
  earn: '/articles/thumbnails/best-use-square-v1.webp',
  games: '/articles/thumbnails/play-games-square-v1.webp',
  troubleshooting: '/articles/thumbnails/play-credit-not-working-square-v1.webp',
  account: '/articles/thumbnails/getting-started-square-v1.webp'
});

const HTML_ENTITY_TEXT = Object.freeze({
  '&nbsp;': ' ',
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&lt;': '<',
  '&gt;': '>'
});

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function decodeHtmlText(value) {
  return String(value).replace(/&(?:nbsp|amp|quot|lt|gt|#39|#x27|#\d+);/gi, entity => {
    const normalized = entity.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(HTML_ENTITY_TEXT, normalized)) {
      return HTML_ENTITY_TEXT[normalized];
    }

    const numeric = normalized.match(/^&#(\d+);$/);
    if (!numeric) return entity;
    const codePoint = Number(numeric[1]);
    return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
      ? String.fromCodePoint(codePoint)
      : entity;
  });
}

function extractHubLinks(articleHtml) {
  const seen = new Set();
  const links = [];
  // The source hub contract is intentionally narrow: guide titles must be plain
  // text inside the anchor. Rejecting embedded markup is safer than stripping
  // arbitrary tags and then treating the remainder as trusted text.
  const linkPattern = /<li>\s*<a href="([^"]+)">([^<]*)<\/a>\s*<\/li>/g;
  for (const match of articleHtml.matchAll(linkPattern)) {
    const href = match[1];
    if (!/^\/(?:en|ko|tw)\/(?:articles\/|maintenance\/|status\/|campaign\/|points-cost\/$|amount\/10000\/$)/.test(href) || seen.has(href)) continue;
    const title = decodeHtmlText(match[2].trim());
    if (!title) continue;
    seen.add(href);
    links.push({ href, title, category: getIntlGuideCategory(href) });
  }
  return links;
}

function resolveCardThumbnail(rootDir, href, category, sourceHtml, blogThumbByFile = new Map()) {
  const market = href.match(/^\/(en|ko|tw|hk|in)\/(?:articles\/)?([\w-]+)\.html$/);
  if (market) {
    const src = '/articles/thumbnails/' + market[1] + '-' + market[2] + '-square-v1.webp';
    if (fs.existsSync(path.join(rootDir, src))) return { src, kind: 'visual' };
  }
  const game = gameMetadata(href);
  const gameId = game?.id || (/bluearchive-recruitment-stack-update-2026\.html$/i.test(href) ? 'bluearchive' : (/gakuen-idolmaster-/i.test(href) ? 'gakumas' : ''));
  if (gameId === 'dokkan') {
    return { src: '/articles/thumbnails/play-games-square-v1.webp', kind: 'visual' };
  }
  if (gameId && fs.existsSync(path.join(rootDir, 'images', 'game-icons', `${gameId}.webp`))) {
    return { src: `/images/game-icons/${gameId}.webp`, kind: 'app-icon' };
  }
  const localeStrippedHref = String(href || '').split(/[?#]/, 1)[0].replace(/^\/(?:en|ko|tw)(?=\/)/, '');
  const hrefOverride = HREF_THUMBNAIL_OVERRIDES[localeStrippedHref];
  if (hrefOverride && fs.existsSync(path.join(rootDir, hrefOverride.replace(/^\//, '')))) {
    return { src: hrefOverride, kind: 'visual' };
  }
  const rawSlug = path.posix.basename(String(href || '').split(/[?#]/, 1)[0], '.html').toLowerCase();
  const slugOverride = SLUG_THUMBNAIL_OVERRIDES[rawSlug] || SLUG_THUMBNAIL_OVERRIDES[rawSlug.replace(/^\d{4}-\d{2}-\d{2}-/, '')];
  if (slugOverride && fs.existsSync(path.join(rootDir, slugOverride.replace(/^\//, '')))) {
    return { src: slugOverride, kind: slugOverride.startsWith('/images/game-icons/') ? 'app-icon' : 'visual' };
  }
  const jaHref = String(sourceHtml || '').match(/<link[^>]*hreflang=["']ja["'][^>]*href=["']https:\/\/playpoint-sim\.com\/([^"']+)["']/i)?.[1];
  if (jaHref) {
    const mapped = blogThumbByFile.get(jaHref.replace(/\/index\.html$/, '/'));
    if (mapped) {
      const normalized = mapped.replace(/^\.\.\//, '');
      const base = path.posix.basename(normalized);
      if (!JP_TEXT_THUMBNAILS.has(base) && fs.existsSync(path.join(rootDir, normalized))) {
        return { src: `/${normalized}`, kind: normalized.startsWith('images/game-icons/') ? 'app-icon' : 'visual' };
      }
    }
  }
  const fallback = CATEGORY_FALLBACK_THUMBNAIL[category] || CATEGORY_FALLBACK_THUMBNAIL.earn;
  return { src: fallback, kind: 'visual' };
}

function loadBlogThumbMap(rootDir) {
  const blogJsonPath = path.join(rootDir, 'blog', 'articles.json');
  if (!fs.existsSync(blogJsonPath)) return new Map();
  const blogArticles = JSON.parse(fs.readFileSync(blogJsonPath, 'utf8'));
  return new Map(
    blogArticles
      .filter(item => item && item.file && item.thumbnail)
      .map(item => [String(item.file).replace(/^\.\.\//, '').replace(/\/index\.html$/, '/'), String(item.thumbnail)])
  );
}

function collectLinkMetadata(rootDir, links) {
  const blogThumbByFile = loadBlogThumbMap(rootDir);
  const metaByHref = new Map();
  for (const link of links) {
    const filePath = path.join(rootDir, link.href.replace(/^\//, '').replace(/\/$/, '/index.html'));
    const source = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
    const datePublished = source.match(/"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})/)?.[1] || '';
    const dateModified = source.match(/"dateModified"\s*:\s*"(\d{4}-\d{2}-\d{2})/)?.[1] || datePublished;
    const rawDesc = source.match(/<meta\s+name=(["'])description\1\s+content=(["'])([\s\S]*?)\2\s*\/?>/i)?.[3] || '';
    const description = decodeHtmlText(rawDesc).replace(/\s+/g, ' ').trim();
    const thumb = resolveCardThumbnail(rootDir, link.href, link.category, source, blogThumbByFile);
    metaByHref.set(link.href, { datePublished, dateModified, description, thumb });
  }
  return metaByHref;
}

function renderCard(link, labels, _unused = false, meta = {}, index = 0, copy = HUB_COPY.en) {
  const categoryLabel = labels[link.category];
  const game = gameMetadata(link.href);
  const tags = game ? game.tags.map(tag => GAME_LABELS[game.locale][tag]) : [];
  const search = `${link.title} ${categoryLabel} ${game?.name || ''} ${tags.join(' ')}`.toLocaleLowerCase();
  const thumb = meta.thumb || {
    src: game && game.id !== 'dokkan'
      ? `/images/game-icons/${game.id}.webp`
      : (CATEGORY_FALLBACK_THUMBNAIL[link.category] || CATEGORY_FALLBACK_THUMBNAIL.earn),
    kind: game && game.id !== 'dokkan' ? 'app-icon' : 'visual'
  };
  const datePublished = meta.datePublished || '';
  const dateModified = meta.dateModified || datePublished;
  const isUpdated = Boolean(dateModified && datePublished && dateModified !== datePublished);
  const dateText = isUpdated ? dateModified : (datePublished || dateModified || '');
  const datePrefix = isUpdated ? (copy.updatedPrefix || '') : (copy.publishedPrefix || '');
  const dateMarkup = dateText ? `<time class="intl-guide-card__date" datetime="${escapeHtml(dateText)}">${escapeHtml(datePrefix + dateText)}</time>` : '';
  const badgeText = game ? game.name : categoryLabel;
  const summaryMarkup = meta.description ? `<span class="intl-guide-card__summary">${escapeHtml(meta.description)}</span>` : '';
  return `<a class="intl-guide-card intl-guide-card--${thumb.kind}" href="${escapeHtml(link.href)}" data-guide-card data-category="${escapeHtml(link.category)}" data-published="${escapeHtml(datePublished)}" data-modified="${escapeHtml(dateModified)}" data-search="${escapeHtml(search)}">
        <span class="intl-guide-card__thumb intl-guide-card__thumb--${thumb.kind}"><img src="${escapeHtml(thumb.src)}" width="96" height="96" loading="${index < 3 ? 'eager' : 'lazy'}" decoding="async" alt=""></span>
        <span class="intl-guide-card__body">
          <span class="intl-guide-card__meta">
            <span class="intl-guide-card__category"${game ? ` data-game="${game.id}" data-topics="${game.tags.join(' ')}"` : ''}>${escapeHtml(badgeText)}</span>
            ${dateMarkup}
          </span>
          <span class="intl-guide-card__title">${escapeHtml(link.title)}</span>
          ${summaryMarkup}
        </span>
      </a>`.replace(/[ \t]+$/gm, '');
}

function renderPurposeStrip(copy) {
  const cards = (copy.purposes || []).map(item => {
    const filterAttr = item.filter ? ` data-purpose-filter="${escapeHtml(item.filter)}"` : '';
    return `<a class="intl-hub-purpose-card" href="${escapeHtml(item.href)}"${filterAttr}>
        <span class="intl-hub-purpose-card__head">
          <svg class="intl-hub-purpose-icon intl-hub-purpose-icon--${escapeHtml(item.icon)}" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PURPOSE_ICONS[item.icon] || ''}</svg>
          <span class="intl-hub-purpose-card__title">${escapeHtml(item.title)}</span>
        </span>
        <svg class="intl-hub-purpose-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
      </a>`;
  }).join('\n      ');
  return `<nav class="intl-hub-purpose-strip" aria-label="${escapeHtml(copy.purposeAria || copy.browse)}">
      ${cards}
    </nav>`;
}

function renderHubBody(localeKey, links, metaByHref = new Map()) {
  const copy = HUB_COPY[localeKey] || HUB_COPY.en;
  const labels = getCategoryLabels(localeKey);
  const gameCopy = GAME_LABELS[localeKey];
  const games = [...new Map(links.map(link => gameMetadata(link.href)).filter(Boolean).map(game => [game.id, game])).values()];
  const counts = Object.fromEntries(CATEGORY_KEYS.map(key => [key, links.filter(link => link.category === key).length]));
  const categoryOptions = [
    `<option value="all">${escapeHtml(copy.all)} (${links.length})</option>`,
    ...CATEGORY_KEYS.map(key => `<option value="${key}">${escapeHtml(labels[key])} (${counts[key]})</option>`)
  ].join('');
  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(links.length / pageSize));
  const initialSummary = copy.pageSummary(1, Math.min(pageSize, links.length), links.length, 1, totalPages);

  const regionNotice = copy.regionNoticeHtml ? `\n    ${copy.regionNoticeHtml}` : '';
  return `${renderPurposeStrip(copy)}
    <div class="intl-guide-controls" data-intl-guide-controls>
      <div class="intl-hub-anchors" aria-hidden="true"><span id="intl-hub-account"></span><span id="intl-hub-earn"></span><span id="intl-hub-game-billing"></span><span id="intl-hub-levels"></span><span id="intl-hub-trouble"></span></div>
      <div class="intl-hub-search-row">
        <div class="intl-hub-search-field">
          <label class="visually-hidden" for="intl-guide-search">${escapeHtml(copy.searchLabel)}</label>
          <svg class="intl-hub-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/></svg>
          <input id="intl-guide-search" type="search" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="search" placeholder="${escapeHtml(copy.searchPlaceholder)}" data-guide-search>
        </div>
        <div class="intl-hub-category-field">
          <label class="visually-hidden" for="intl-guide-category">${escapeHtml(copy.categoryLabel)}</label>
          <select id="intl-guide-category" class="intl-category-select" data-guide-category aria-label="${escapeHtml(copy.categoryLabel)}">${categoryOptions}</select>
        </div>
      </div>
      <div class="intl-guide-shortcuts">
      <details class="intl-guide-more" data-guide-more><summary>${escapeHtml(copy.moreFilters)}</summary>
      <div class="intl-game-discovery" id="intl-hub-games"><div><label for="intl-guide-game">${escapeHtml(gameCopy.game)}</label><select id="intl-guide-game" data-guide-game><option value="all">${escapeHtml(gameCopy.all)}</option><option value="games">${escapeHtml(gameCopy.games)}</option>${games.map(game => `<option value="${game.id}">${escapeHtml(game.name)}</option>`).join('')}</select></div><div><label for="intl-guide-topic">${escapeHtml(gameCopy.topic)}</label><select id="intl-guide-topic" data-guide-topic><option value="all">${escapeHtml(gameCopy.any)}</option>${['pass', 'trial', 'shop', 'rewards', 'version'].map(tag => `<option value="${tag}">${escapeHtml(gameCopy[tag])}</option>`).join('')}</select></div></div>
      </details>
      </div>
    </div>

    <section class="intl-hub-browser" aria-labelledby="intl-hub-browse">
      <div class="intl-hub-result-toolbar">
        <div class="intl-hub-result-heading">
          <h2 id="intl-hub-browse" tabindex="-1">${escapeHtml(copy.browse)}</h2>
          <p class="intl-guide-result" data-guide-result role="status" aria-live="polite">${escapeHtml(copy.result(links.length))}</p>
        </div>
        <div class="intl-hub-sort-container">
          <label class="visually-hidden" for="intl-guide-sort">${escapeHtml(copy.sortLabel)}</label>
          <select id="intl-guide-sort" class="intl-sort-select" data-guide-sort aria-label="${escapeHtml(copy.sortLabel)}">
            <option value="relevance" hidden disabled>${escapeHtml(copy.sortOptions.relevance)}</option>
            <option value="newest">${escapeHtml(copy.sortOptions.newest)}</option>
            <option value="oldest">${escapeHtml(copy.sortOptions.oldest)}</option>
            <option value="updated">${escapeHtml(copy.sortOptions.updated)}</option>
          </select>
        </div>
      </div>
      <p class="intl-hub-page-summary" data-guide-page-summary>${escapeHtml(initialSummary)}</p>
      <div class="intl-guide-grid" data-guide-grid data-page-size="${pageSize}" data-result-template="${escapeHtml(copy.result('{count}'))}" data-result-template-single="${escapeHtml(copy.result(1))}" data-page-summary-template="${escapeHtml(copy.pageSummary('{start}', '{end}', '{total}', '{page}', '{pages}'))}" data-prev-label="${escapeHtml(copy.prevLabel)}" data-next-label="${escapeHtml(copy.nextLabel)}" data-pagination-label="${escapeHtml(copy.paginationAria)}">
        ${links.map((link, index) => renderCard(link, labels, false, metaByHref.get(link.href), index, copy)).join('\n        ')}
      </div>
      <div class="intl-hub-pagination" data-guide-pagination></div>
      <p class="intl-guide-empty" data-guide-empty hidden>${escapeHtml(copy.empty)}</p>
    </section>${regionNotice}
    <div data-intl-reading-library-slot></div>`;
}

function synchronizeHubFile(rootDir, localeKey) {
  const file = path.join(rootDir, localeKey, 'articles', 'index.html');
  if (!fs.existsSync(file)) return false;
  let html = fs.readFileSync(file, 'utf8');
  const match = html.match(/<article class="content">([\s\S]*?)<\/article>/);
  if (!match) throw new Error(`international hub content not found: ${localeKey}`);
  const links = extractHubLinks(match[1]);
  if (links.length < 10) throw new Error(`international hub link catalog unexpectedly small: ${localeKey} (${links.length})`);

  // 更新日ではなく記事自身の公開日で並べる。日付のない案内ページには日付を作らない。
  const metaByHref = collectLinkMetadata(rootDir, links);
  links.sort((a, b) => (metaByHref.get(b.href)?.datePublished || '').localeCompare(metaByHref.get(a.href)?.datePublished || ''));
  const body = renderHubBody(localeKey, links, metaByHref);
  html = html.replace(match[0], `<article class="content">\n      ${body}\n    </article>`);

  if (!html.includes('data-intl-hub-discovery-style')) {
    html = html.replace('</head>', '    <link rel="stylesheet" href="/articles/intl-hub.css?v=1" data-intl-hub-discovery-style>\n</head>');
  }
  if (!html.includes('data-intl-hub-discovery-script')) {
    html = html.replace('</body>', '<script src="/js/intl-guide-hub.js?v=1" defer data-intl-hub-discovery-script></script>\n</body>');
  }

  const previous = fs.readFileSync(file, 'utf8');
  if (previous === html) return false;
  fs.writeFileSync(file, html, 'utf8');
  return true;
}

function syncIntlHubDiscovery(rootDir) {
  let changed = 0;
  for (const localeKey of INTERNATIONAL_LOCALES) {
    if (synchronizeHubFile(rootDir, localeKey)) changed += 1;
  }
  return { checked: 3, changed };
}

module.exports = {
  HUB_COPY,
  extractHubLinks,
  loadBlogThumbMap,
  renderHubBody,
  resolveCardThumbnail,
  syncIntlHubDiscovery
};
