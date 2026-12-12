'use strict';

const path = require('node:path');
const {
  getGameContentDate,
  getGamePageHtmlFiles
} = require('./game-page-targets.cjs');
const { GAME_LOCALE_DIRECTORIES } = require('./locale-ids.cjs');
const { getLatestHubVerificationDate } = require('./latest-hub-audit.cjs');
const { VERIFIED_AT: GAME_SEO_VERIFIED_AT } = require('./game-seo-data.cjs');
const { VERIFIED_AT: GAME_SEO_WAVE5_VERIFIED_AT } = require('./game-seo-wave5-data.cjs');
const { GAME_GUIDE_ARTICLES } = require('./game-guide-article-catalog.cjs');
const { SPECIAL_OFFERS, REVIEWED_AT: SPECIAL_OFFERS_REVIEWED_AT } = require('./game-special-offers.cjs');
const { GAME_EVIDENCE, REVIEWED_AT: INTL_GAME_REVIEWED_AT, locales: INTL_GAME_LOCALES, getReviewedAt: getIntlGameReviewedAt } = require('./intl-game-evidence.cjs');

// Content dates only change when the corresponding page receives a meaningful
// editorial update. Build timestamps and asset cache versions are kept separate.
const TOP_PAGE_CONTENT_DATES = Object.freeze({
  ja: '2026-12-08',
  en: '2026-10-08',
  ko: '2026-10-08',
  tw: '2026-10-13'
});

const rootDir = path.resolve(__dirname, '..');
const GENERATED_INTL_PAGE_CONTENT_DATE = '2026-08-18';
const GENERATED_INTL_PAGE_CONTENT_DATE_OVERRIDES = Object.freeze({
  'diamond:ko': '2026-08-21',
  'platinum:en': '2026-08-21',
  'platinum:ko': '2026-08-21',
  'platinum:tw': '2026-08-21',
  'gold:en': '2026-09-23',
  'gold:ko': '2026-09-23',
  'gold:tw': '2026-09-23',
  'campaignWait:en': '2026-08-21',
  'campaignWait:ko': '2026-08-21',
  'campaignWait:tw': '2026-08-21'
});

function getGeneratedIntlPageContentDate(pageKey, localeKey) {
  return GENERATED_INTL_PAGE_CONTENT_DATE_OVERRIDES[`${pageKey}:${localeKey}`] || GENERATED_INTL_PAGE_CONTENT_DATE;
}

const GENERATED_GAME_PAGE_CONTENT_DATE = getGameContentDate(rootDir);
const GAME_PAGE_CONTENT_DATE_OVERRIDES = Object.freeze({
  'games/arknights/index.html': GAME_SEO_VERIFIED_AT,
  'games/arknights/monthly-pass-limited-scout/index.html': GAME_SEO_VERIFIED_AT,
  'games/bluearchive/index.html': GAME_SEO_VERIFIED_AT,
  'games/dokkan/index.html': GAME_SEO_VERIFIED_AT,
  'games/dokkan/google-play-vs-webstore/index.html': '2026-10-08',
  'games/fgo/index.html': GAME_SEO_VERIFIED_AT,
  'games/fgo/pity-cost/index.html': '2026-09-23',
  'games/gakumas/index.html': GAME_SEO_VERIFIED_AT,
  'games/genshin/index.html': '2026-09-27',
  'games/genshin/welkin-value/index.html': '2026-09-27',
  'games/hbr/index.html': GAME_SEO_VERIFIED_AT,
  'games/hbr/google-play-vs-webshop/index.html': GAME_SEO_VERIFIED_AT,
  'games/honkai3rd/index.html': GAME_SEO_VERIFIED_AT,
  'games/honkai3rd/google-play-vs-charge-center/index.html': '2026-09-27',
  'games/monst/index.html': GAME_SEO_VERIFIED_AT,
  'games/monst/google-play-vs-webshop/index.html': '2026-09-22',
  'games/nikke/index.html': GAME_SEO_VERIFIED_AT,
  'games/pad/index.html': GAME_SEO_VERIFIED_AT,
  'games/pad/pad-pass-value/index.html': '2026-09-23',
  'games/phantomparade/index.html': GAME_SEO_VERIFIED_AT,
  'games/phantomparade/google-play-vs-webshop/index.html': GAME_SEO_VERIFIED_AT,
  'games/pokepoke/index.html': GAME_SEO_VERIFIED_AT,
  'games/pokepoke/premium-pass-guide/index.html': GAME_SEO_VERIFIED_AT,
  'games/proseka/index.html': GAME_SEO_VERIFIED_AT,
  'games/proseka/google-play-vs-webstore/index.html': '2026-10-08',
  'games/reverse1999/index.html': GAME_SEO_VERIFIED_AT,
  'games/starrail/index.html': '2026-09-27',
  'games/starrail/supply-pass-value/index.html': '2026-10-08',
  'games/umamusume/index.html': GAME_SEO_VERIFIED_AT,
  'games/umamusume/umasuku-value/index.html': '2026-09-23',
  'games/wutheringwaves/index.html': GAME_SEO_VERIFIED_AT,
  'games/zzz/index.html': '2026-09-27',
  'games/zzz/membership-value/index.html': '2026-09-27',
  'games/prospi-a/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'en/games/prospi-a/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'ko/games/prospi-a/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'tw/games/prospi-a/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'games/prospi-a/google-play-vs-konami-store/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'games/pokemon-go/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'en/games/pokemon-go/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'ko/games/pokemon-go/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'tw/games/pokemon-go/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'games/pokemon-go/google-play-vs-webstore/index.html': '2026-09-27',
  'games/efootball/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'en/games/efootball/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'ko/games/efootball/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'tw/games/efootball/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  'games/efootball/google-play-points-vs-efootball-points/index.html': GAME_SEO_WAVE5_VERIFIED_AT,
  ...Object.fromEntries(GAME_GUIDE_ARTICLES.map(article => [article.file.slice(3), article.modified])),
  ...Object.fromEntries(Object.keys(SPECIAL_OFFERS).map(id => [`games/${id}/index.html`, SPECIAL_OFFERS_REVIEWED_AT])),
  ...Object.fromEntries(INTL_GAME_LOCALES.flatMap(locale => ['index', ...Object.keys(GAME_EVIDENCE)].map(id => [`${locale}/games/${id === 'index' ? '' : id + '/'}index.html`, id === 'index' ? INTL_GAME_REVIEWED_AT : getIntlGameReviewedAt(locale, id)]))),
  // 個別改稿の日付は特別商品共通の確認日より優先する。
  'games/fgo/index.html': '2026-10-28',
  'games/mementomori/index.html': '2026-12-07',
  'games/shadowversewb/index.html': '2026-12-07',
  // モンストの商品名・同梱品を公式のリニューアル告知に合わせた日。
  'games/monst/index.html': '2026-11-16'
});
const LATEST_HUB_VERIFICATION_DATE = getLatestHubVerificationDate(rootDir);

function isGeneratedGamePagePath(file) {
  const normalized = String(file).replaceAll('\\', '/');

  return GAME_LOCALE_DIRECTORIES.some(localeDirectory => {
    const gamesPrefix = localeDirectory ? `${localeDirectory}/games/` : 'games/';
    if (!normalized.startsWith(gamesPrefix)) return false;

    const relativeGamePath = normalized.slice(gamesPrefix.length);
    return relativeGamePath === 'index.html' || /^(?:[^/]+\/)+index\.html$/.test(relativeGamePath);
  });
}

function getGeneratedGamePageContentDate(file) {
  const normalized = String(file).replaceAll('\\', '/');
  return GAME_PAGE_CONTENT_DATE_OVERRIDES[normalized] || GENERATED_GAME_PAGE_CONTENT_DATE;
}

const gameContentDateOverrides = Object.fromEntries(
  getGamePageHtmlFiles(rootDir).map(file => [file, getGeneratedGamePageContentDate(file)])
);

const REGIONAL_ARTICLE_DATES = Object.freeze({
  'hk/google-play-payment-failed.html': '2026-11-28',
  'in/google-play-payment-failed.html': '2026-11-28',
  'hk/google-play-balance-uses.html': '2026-12-09',
  'hk/google-play-points-negative-balance.html': '2026-12-09',
  'hk/octopus-alipay-google-play-points.html': '2026-12-09',
  'in/google-play-balance-uses.html': '2026-12-09',
  'in/google-play-points-negative-balance.html': '2026-12-09',
  'in/upi-google-play-points.html': '2026-12-09'
});

const CONTENT_DATE_OVERRIDES = Object.freeze({
  'author/katakata.html': '2026-10-08',
  'about-playpoints.html': '2026-10-14',
  'info.html': '2026-12-12',
  'changelog.html': '2026-12-12',
  'attention.html': '2026-11-21',
  'hk/google-play-points-guide.html': '2026-12-09',
  'in/google-play-points-guide.html': '2026-12-09',
  ...REGIONAL_ARTICLE_DATES,
  'privacy.html': '2026-09-15',
  'terms.html': '2026-09-15',
  'sitemap.html': '2026-12-08',
  'embed.html': '2026-10-16',
  // キャンペーン本文の更新日。未再確認の制度説明の公式確認日とは分ける。
  'latest/index.html': '2026-12-12',
  'status/diamond/index.html': '2026-08-21',
  'status/platinum/index.html': '2026-08-21',
  'status/gold/index.html': '2026-08-21',
  'status/silver/index.html': '2026-08-21',
  'maintenance/platinum/index.html': '2026-11-28',
  'maintenance/diamond/index.html': '2026-11-28',
  'campaign/2x/index.html': '2026-08-21',
  'campaign/diamond-valley-2026/index.html': '2026-12-12',
  'campaign/3x/index.html': '2026-12-06',
  'campaign/wait/index.html': '2026-08-21',
  'amount/10000/index.html': '2026-12-06',
  'compare/redemption-value/index.html': '2026-11-28',
  'compare/earning-rates/index.html': '2026-09-23',
  ...gameContentDateOverrides,
  'en/articles/2026-06-20-discount-gift-cards.html': '2026-08-05',
  'ko/articles/2026-06-20-discount-gift-cards.html': '2026-08-05',
  'tw/articles/2026-06-20-discount-gift-cards.html': '2026-08-05'
});

function getContentDateForFile(file) {
  if (isGeneratedGamePagePath(file)) {
    return getGeneratedGamePageContentDate(file);
  }
  return CONTENT_DATE_OVERRIDES[file];
}

module.exports = {
  REGIONAL_ARTICLE_DATES,
  CONTENT_DATE_OVERRIDES,
  GENERATED_GAME_PAGE_CONTENT_DATE,
  GAME_PAGE_CONTENT_DATE_OVERRIDES,
  GENERATED_INTL_PAGE_CONTENT_DATE,
  GENERATED_INTL_PAGE_CONTENT_DATE_OVERRIDES,
  LATEST_HUB_VERIFICATION_DATE,
  TOP_PAGE_CONTENT_DATES,
  getContentDateForFile,
  getGeneratedGamePageContentDate,
  getGeneratedIntlPageContentDate,
  isGeneratedGamePagePath
};
