'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const {
  CATEGORY_KEYS,
  getIntlGuideCategory,
  getStartHereHrefs
} = require('../scripts/intl-guide-taxonomy.cjs');
const {
  extractHubLinks,
  renderHubBody
} = require('../scripts/intl-hub-discovery.cjs');
const { INTERNATIONAL_LOCALES } = require('../scripts/locale-ids.cjs');
const { metadata } = require('../scripts/intl-game-article-discovery.cjs');
const { ALL_GUIDES } = require('../scripts/intl-game-guide-expansion.cjs');

const root = path.resolve(__dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

function getArticleContent(html) {
  const match = html.match(/<article class="content">([\s\S]*?)<\/article>/);
  assert.ok(match, 'international hub article content is missing');
  return match[1];
}

test('international guide taxonomy keeps known ambiguous guides in one SSOT category', () => {
  assert.equal(getIntlGuideCategory('/en/articles/google-play-points-use-coupons.html'), 'earn');
  assert.equal(getIntlGuideCategory('/en/articles/google-play-quests.html'), 'earn');
  assert.equal(getIntlGuideCategory('/en/articles/google-play-points-device-change.html'), 'account');
  assert.equal(getIntlGuideCategory('/en/articles/google-play-balance-combine-payment.html'), 'earn');
  assert.equal(getIntlGuideCategory('/en/articles/google-play-games-vs-play-points.html'), 'account');
  assert.equal(getIntlGuideCategory('/en/articles/google-play-points-levels.html'), 'levels');
  assert.equal(getIntlGuideCategory('/en/articles/google-play-points-not-showing.html'), 'troubleshooting');
  assert.equal(getIntlGuideCategory('/en/articles/google-play-points-install-offer-not-received.html'), 'troubleshooting');
  assert.equal(getIntlGuideCategory('/en/articles/google-play-points-coupon-not-applied.html'), 'troubleshooting');
});

test('hub title extraction decodes entities once and rejects embedded markup', () => {
  const source = [
    '<ul>',
    '<li><a href="/en/articles/google-play-points-use-coupons.html">Safe &amp;lt;script&gt; title</a></li>',
    '<li><a href="/en/articles/google-play-quests.html"><script>alert(1)</script>Quest guide</a></li>',
    '</ul>'
  ].join('');

  const links = extractHubLinks(source);
  assert.equal(links.length, 1);
  assert.equal(links[0].title, 'Safe &lt;script> title');

  const rendered = renderHubBody('en', links);
  assert.doesNotMatch(rendered, /<script>/i);
  assert.match(rendered, /&amp;lt;script&gt;/);
});

test('regional planning pages are reachable from the guide library and level guide', () => {
  for (const locale of INTERNATIONAL_LOCALES) {
    const hub = getArticleContent(read(`${locale}/articles/index.html`));
    const guide = read(`${locale}/articles/google-play-points-levels.html`);
    for (const slug of ['status/silver', 'status/gold', 'amount/10000']) {
      const href = `/${locale}/${slug}/`;
      assert.ok(hub.includes(`href="${href}"`), `${href}: library entrance missing`);
      assert.ok(guide.includes(`href="${href}"`), `${href}: related-guide entrance missing`);
      assert.ok(fs.existsSync(path.join(root, locale, slug, 'index.html')), `${href}: target missing`);
      assert.equal(getIntlGuideCategory(href), slug.startsWith('status/') ? 'levels' : 'earn');
    }
  }
});

test('international start guides are curated per locale instead of translated from one global list', () => {
  const byLocale = Object.fromEntries(INTERNATIONAL_LOCALES.map(locale => [locale, getStartHereHrefs(locale)]));

  for (const [locale, hrefs] of Object.entries(byLocale)) {
    assert.ok(hrefs.length > 0, `${locale}: curated start list must not be empty`);
    assert.equal(new Set(hrefs).size, hrefs.length, `${locale}: curated starts must be unique`);
    for (const href of hrefs) {
      assert.ok(href.startsWith(`/${locale}/articles/`), `${locale}: start guide must stay in locale`);
      assert.ok(fs.existsSync(path.join(root, href.slice(1))), `${locale}: missing curated start ${href}`);
    }
  }

  for (let i = 0; i < INTERNATIONAL_LOCALES.length; i += 1) {
    for (let j = i + 1; j < INTERNATIONAL_LOCALES.length; j += 1) {
      const left = INTERNATIONAL_LOCALES[i];
      const right = INTERNATIONAL_LOCALES[j];
      assert.notDeepEqual(byLocale[left], byLocale[right], `${left}/${right}: curation should remain market-specific`);
    }
  }
  assert.deepEqual(getStartHereHrefs('unsupported-locale'), byLocale.en);
});

test('international hubs render their curated starts plus searchable category cards', () => {
  for (const locale of INTERNATIONAL_LOCALES) {
    const html = read(`${locale}/articles/index.html`);
    const content = getArticleContent(html);
    const grid = content.split('data-guide-grid')[1];
    const hrefs = [...grid.matchAll(/href="([^"]+)" data-guide-card/g)].map(m => m[1]);
    const dates = hrefs.map(href => read(href.slice(1).replace(/\/$/, '/index.html')).match(/"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})/)?.[1] || '');
    assert.deepEqual(dates, [...dates].sort().reverse(), `${locale}: 公開日の新しい記事を先に並べる`);
    const articleDates = fs.readdirSync(path.join(root, locale, 'articles'))
      .filter(file => file.endsWith('.html') && file !== 'index.html')
      .map(file => ({
        href: `/${locale}/articles/${file}`,
        date: read(`${locale}/articles/${file}`).match(/"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})/)?.[1]
      }));
    const latestDate = articleDates.map(article => article.date).filter(Boolean).sort().at(-1);
    const latestHrefs = articleDates.filter(article => article.date === latestDate).map(article => article.href);
    assert.deepEqual(new Set(hrefs.slice(0, latestHrefs.length)), new Set(latestHrefs), `${locale}: 最新公開日の全記事へ先頭から到達できる`);
    assert.ok(hrefs.includes(`/${locale}/articles/2026-10-12-google-play-fest-2026.html`), `${locale}: 過去のイベントも一覧に残る`);

    assert.match(html, /\/articles\/intl-hub\.css\?v=[a-z0-9_-]+/i);
    assert.match(html, /\/js\/intl-guide-hub\.js\?v=[a-z0-9_-]+/i);
    assert.match(content, /data-guide-search/);
    assert.match(content, /data-guide-category/);
    assert.match(content, /<option value="all"/);
    assert.match(content, /data-guide-sort/);
    for (const sortValue of ['relevance', 'newest', 'oldest', 'updated']) {
      assert.match(content, new RegExp(`<option value="${sortValue}"`), `${locale}: missing sort option ${sortValue}`);
    }
    assert.doesNotMatch(content, /class="intl-hub-start"|data-guide-start|class="intl-guide-start-grid"/, `${locale}: Featured guides wall must be removed so articles start in first view`);
    assert.doesNotMatch(content, /class="section related-links-section"/);

    const allCards = [...content.matchAll(/data-guide-card data-category="([^"]+)"/g)].map(match => match[1]);
    assert.ok(allCards.length > 20, `${locale}: searchable catalog must cover all guides`);
    for (const category of allCards) assert.ok(CATEGORY_KEYS.includes(category), `${locale}: unknown category ${category}`);
    for (const category of CATEGORY_KEYS) {
      assert.ok(allCards.includes(category), `${locale}: catalog has no ${category} guide`);
      assert.match(content, new RegExp(`<select[^>]*data-guide-category[^>]*>[\\s\\S]*?<option value="${category}"`), `${locale}: missing ${category} select option`);
    }
  }
});

test('hub anchors and article active navigation share the taxonomy categories', () => {
  const enHub = read('en/articles/index.html');
  assert.match(enHub, /id="intl-hub-account"/);
  assert.match(enHub, /id="intl-hub-earn"/);
  assert.match(enHub, /id="intl-hub-game-billing"/);
  assert.match(enHub, /id="intl-hub-levels"/);
  assert.match(enHub, /id="intl-hub-trouble"/);
  assert.equal((enHub.match(/id="intl-hub-game-billing"/g) || []).length, 1, 'game billing anchor must stay unique');

  const coupons = read('en/articles/google-play-points-use-coupons.html');
  assert.match(coupons, /class="nav-item active" href="\/en\/articles\/#intl-hub-earn"/);
  const genshin = read('en/articles/genshin-welkin-moon-play-points.html');
  assert.match(genshin, /class="nav-item active" href="\/en\/articles\/#intl-hub-game-billing"/);
  const missing = read('en/articles/google-play-points-not-showing.html');
  assert.match(missing, /class="nav-item active" href="\/en\/articles\/#intl-hub-trouble"/);
});

test('英語版のポイント未表示ガイドは症状別に確認先を分ける', () => {
  const html = read('en/articles/google-play-points-not-showing.html');
  const index = JSON.parse(read('en/articles/article-search-index.json'));
  const record = index.articles.find(article => article.path === '/en/articles/google-play-points-not-showing.html');
  assert.ok(record, '本文検索インデックスへ収録する');
  for (const anchor of ['missing-play-points-menu', 'section-1', 'section-3']) {
    assert.ok(html.includes('href="#' + anchor + '"'), anchor + ' への分岐');
    assert.match(html, new RegExp('id="' + anchor + '"'), anchor + ' の到達先');
  }
  assert.match(html, /Do not buy anything again just to test/, '再購入による確認を勧めない');
  assert.ok(html.includes('/en/articles/google-play-points-join-eligibility.html'));
  assert.ok(html.includes('/en/articles/google-play-points-device-change.html'));
  assert.ok(record.sections.some(section => section.id === 'missing-play-points-menu'),
    '本文検索にも新しい症状を反映する');
});

test('ゲーム入口は全ゲームの実記事に対応し、地域固有の購入目的を表示する', () => {
  for (const locale of INTERNATIONAL_LOCALES) {
    const html = read(`${locale}/articles/index.html`);
    assert.match(html, /data-guide-game/);
    assert.match(html, /data-guide-topic/);
    for (const guide of ALL_GUIDES) {
      const entry = metadata(`/${locale}/articles/${guide.slug}.html`);
      assert.equal(entry.id, guide.gameId);
      assert.ok(entry.name);
      assert.ok(html.includes(`value="${entry.id}"`), entry.id);
      assert.ok(html.includes(`data-game="${entry.id}"`), entry.id);
      assert.ok(fs.existsSync(path.join(root, 'images/game-icons', entry.id + '.webp')));
    }
  }
  assert.ok(metadata('/en/articles/pokemon-tcg-pocket-premium-pass.html').tags.includes('trial'));
  assert.ok(!metadata('/en/articles/fgo-guaranteed-summon-play-points.html').tags.includes('pass'));
  assert.ok(metadata('/en/articles/pokemon-go-google-play-vs-web-store.html').tags.includes('pass'));
  assert.ok(!metadata('/tw/articles/puzzle-and-dragons-pass.html').tags.includes('pass'));
  assert.ok(!metadata('/tw/articles/puzzle-and-dragons-pass.html').tags.includes('trial'));
  assert.ok(metadata('/en/articles/monster-strike-google-play-vs-web-shop.html').tags.includes('version'));
  assert.equal(metadata('/en/articles/google-play-points-gift-cards.html'), null);
});

test('international hubs keep media-card layout, language-neutral thumbnails, pagination, and hub region switcher', () => {
  const jpThumbnails = [
    'google-play-fest-2026-editorial-square-v1.webp',
    'play-pass-fest-bonus-2026-square-v1.webp',
    'google-play-balance-combine-payment-square-v1.webp',
    'play-points-stamp-cards-square-v1.webp',
    'play-credit-subscription-2026-square-v1.webp'
  ];
  const expectedAllTargets = ['/blog/', '/en/articles/', '/ko/articles/', '/tw/articles/', '/hk/', '/in/'];

  for (const locale of INTERNATIONAL_LOCALES) {
    const html = read(`${locale}/articles/index.html`);
    const purposeCount = (html.match(/class="intl-hub-purpose-card"/g) || []).length;
    assert.equal(purposeCount, 4, `${locale}: expected 4 purpose cards`);
    assert.doesNotMatch(html, /class="intl-hub-purpose-card__desc"/, `${locale}: purpose strip should be slim single-row like JP /blog/`);
    assert.doesNotMatch(html, /<section class="intl-hub-start"/, `${locale}: curated start section must not push articles below the fold`);
    assert.match(html, /class="header-library-btn" data-open-reading-library/, `${locale}: missing header reading library trigger`);
    assert.match(html, /class="sidebar-library-btn" data-open-reading-library/, `${locale}: missing sidebar reading library trigger`);
    assert.ok(!html.includes('dokkan.webp'), `${locale}: Japanese-text Dokkan icon must not appear on intl hub`);
    assert.match(html, /data-page-size="12"/, `${locale}: missing 12-per-page pagination size`);
    assert.match(html, /data-guide-pagination/, `${locale}: missing pagination container`);

    for (const jpThumb of jpThumbnails) {
      assert.ok(!html.includes(jpThumb), `${locale}: Japanese-text or clashing badge thumbnail ${jpThumb} must not appear on intl hub`);
    }

    const switcher = html.match(/<div class="site-region-menu"[\s\S]*?<\/div>/)?.[0] || '';
    assert.ok(switcher, `${locale}: missing region switcher menu`);
    const actualHrefs = [...switcher.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
    const expectedHrefs = expectedAllTargets.filter(target => target !== `/${locale}/articles/`);
    assert.deepEqual(actualHrefs, expectedHrefs, `${locale}: region switcher must target regional article hubs`);

    assert.match(html, /class="site-footer intl-site-footer"/, `${locale}: hub missing full-width site footer`);
    assert.ok(html.indexOf('</aside>') < html.indexOf('class="site-footer intl-site-footer"'), `${locale}: hub footer must sit outside layout-container`);
    const popularSection = html.match(/id="reader-popular"[\s\S]*?<\/section>/)?.[0] || '';
    const popularThumbs = popularSection.match(/class="sidebar-popular-thumb sidebar-popular-thumb--square"/g) || [];
    assert.equal(popularThumbs.length, 3, `${locale}: popular widget must show 3 square thumbnails (#01-#03)`);

    const article = read(`${locale}/articles/google-play-points-levels.html`);
    assert.match(article, /<input class="sidebar-search-input"[^>]*placeholder="[^"]+"/i, `${locale}: article sidebar search input missing placeholder`);
    assert.match(article, /class="site-footer intl-site-footer"/, `${locale}: article missing full-width site footer`);
    assert.doesNotMatch(article, /class="article-footer"/, `${locale}: trapped article-footer must be removed`);
  }
});

test('international hubs surface HK/IN notice, game-billing category split, accurate Published/Updated dates, and compact US title', () => {
  const enHub = read('en/articles/index.html');
  const koHub = read('ko/articles/index.html');
  const twHub = read('tw/articles/index.html');

  assert.match(enHub, /data-intl-hub-region-note[^>]*>[\s\S]*href="\/in\/"[\s\S]*href="\/in\/google-play-points-guide\.html"/);
  assert.match(twHub, /data-intl-hub-region-note[^>]*>[\s\S]*href="\/hk\/"[\s\S]*href="\/hk\/google-play-points-guide\.html"/);
  assert.doesNotMatch(koHub, /data-intl-hub-region-note/);

  const enGamesCount = (enHub.match(/data-guide-card data-category="games"/g) || []).length;
  const enEarnCount = (enHub.match(/data-guide-card data-category="earn"/g) || []).length;
  assert.ok(enGamesCount >= 18, `US hub should separate game billing guides (${enGamesCount})`);
  assert.ok(enEarnCount <= 32, `US hub earn category should no longer be overloaded (${enEarnCount})`);

  const cardDates = [...enHub.matchAll(/data-guide-card data-category="[^"]+" data-published="([^"]*)" data-modified="([^"]*)"[\s\S]*?<time class="intl-guide-card__date"[^>]*>([^<]+)<\/time>/g)];
  assert.ok(cardDates.length > 0, 'US hub cards should include date badges');
  let publishedCount = 0;
  let updatedCount = 0;
  for (const [, published, modified, label] of cardDates) {
    if (published && modified && published === modified) {
      publishedCount += 1;
      assert.equal(label, `Published ${published}`, `Unmodified guide must show Published: ${label}`);
    } else if (modified && published && modified !== published) {
      updatedCount += 1;
      assert.equal(label, `Updated ${modified}`, `Modified guide must show Updated: ${label}`);
    }
  }
  assert.ok(publishedCount > 0 && updatedCount > 0, `US hub should distinguish Published (${publishedCount}) and Updated (${updatedCount})`);

  const enTitle = enHub.match(/<title>([^<]+)<\/title>/)?.[1] || '';
  assert.ok(enTitle.length > 0 && enTitle.length <= 65, `US hub <title> should stay compact (${enTitle.length} chars): ${enTitle}`);
});
