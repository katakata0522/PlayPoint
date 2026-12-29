'use strict';

const path = require('node:path');

const { ALL_GUIDES } = require('./intl-game-guide-expansion.cjs');

const CATEGORY_KEYS = Object.freeze(['account', 'earn', 'games', 'levels', 'troubleshooting']);

const CATEGORY_LABELS = Object.freeze({
  en: Object.freeze({
    account: 'Account & basics',
    earn: 'Earning & spending',
    games: 'Game billing',
    levels: 'Levels & rewards',
    troubleshooting: 'Troubleshooting'
  }),
  ko: Object.freeze({
    account: '계정·기본',
    earn: '적립·사용',
    games: '게임별 결제',
    levels: '등급·리워드',
    troubleshooting: '문제 해결'
  }),
  tw: Object.freeze({
    account: '帳號與基本',
    earn: '積點與使用',
    games: '各遊戲課金',
    levels: '等級與回饋',
    troubleshooting: '問題排解'
  })
});

const GAME_GUIDE_SLUGS = new Set([
  ...ALL_GUIDES.map(item => item.slug),
  'monster-hunter-now-web-store-vs-google-play',
  'nikke-monthly-card-midasbuy-vs-google-play',
  'pokemon-sleep-premium-pass-plans',
  'bluearchive-recruitment-stack-update-2026',
  'gakuen-idolmaster-japan-google-play-vs-web-shop'
]);

// Keep the first five guides intentionally locale-specific. Search demand and
// landing-page behavior differ by market, so a single translated shortlist can
// hide the questions users in that locale actually arrive with. These are
// curation priorities, not ranking claims; article bodies remain independently
// reviewed and are not rewritten just because a guide is featured here.
const START_HERE_SLUGS = Object.freeze({
  en: Object.freeze([
    'google-play-points-cash-conversion',
    'google-play-quests',
    'google-play-points-not-showing',
    'google-play-points-country-differences',
    'google-play-points-gift-cards'
  ]),
  ko: Object.freeze([
    'google-play-points-cash-conversion',
    'google-play-points-super-weekly-reward',
    'google-play-points-use-coupons',
    'google-play-points-platinum-diamond-cost',
    'google-play-quests'
  ]),
  tw: Object.freeze([
    'google-play-points-weekly-reward',
    'google-play-points-platinum-diamond-cost',
    'google-play-points-play-credit-not-working',
    'google-play-points-coupon-not-applied',
    'google-play-quests'
  ])
});

const CATEGORY_OVERRIDES = Object.freeze({
  'seven-deadly-sins-origin-hana': 'earn',
  'taiwan-carrier-december': 'earn',
  'temppal-8x-boost': 'earn',
  'temppal-pc-75': 'earn',
  'cod-mobile-cp-web-store-vs-google-play': 'games',
  'genshin-top-up-center-vs-google-play': 'games',
  'genshin-free-blazing-lionfang': 'games',
  'mabinogi-paladin-packs-tw': 'games',
  'pokemon-unite-library': 'games',
  'wuthering-waves-mycard-2026-12': 'games',
  'colorful-stage-december-2026-premium-mission-pass': 'games',
  'fgo-na-christmas-2026-santa-abigail-advent-deadlines': 'games',
  'hsr-4-7-nameless-honor-deadline': 'games',
  'hsr-4-8-fleeting-glow-shards-and-bangboo-jade': 'games',
  'hsr-free-astra-yao': 'games',
  'zzz-3-4-filmgoer-6480-7000-ticket-stubs': 'games',
  'pokemon-go-december-pass-web-store': 'games',
  'pokemon-go-winter-holiday-pass-2026': 'games',
  'pokemon-go-chingling-hatch-day-ticket-2026': 'games',
  'pokemon-go-armored-mewtwo-clone-raid-day-2026': 'games',
  'pokemon-go-lucky-trades-new-year-2027': 'games',
  'pokemon-sleep-holiday-2026-candy-boost': 'games',
  'pokemon-masters-ex-new-year-masters-fest-free-rewards': 'games',
  'pokemon-tcg-pocket-silver-ocean-rental-decks': 'games',
  'pokemon-go-choose-your-path-daydream': 'games',
  'black-desert-calpheon-codes': 'games',
  'black-desert-calpheon-step-up': 'games',
  'clash-blizzard-axe': 'games',
  'codmobile-holiday': 'games',
  'dispatch-android': 'games',
  'fortnite-crew': 'games',
  'kotor-google-play-sale': 'games',
  'replaced-android': 'games',
  'warframe-tennobaum-free': 'games',
  'google-play-super-tickets-uk': 'levels',
  'diamond-valley-uk-2026-prize-results': 'levels',
  'google-play-points-negative-balance': 'troubleshooting',
  'google-play-balance-uses': 'earn',
  'google-play-payment-failed': 'troubleshooting',
  'google-play-points-basics': 'account',
  'google-play-credit-subscriptions': 'earn',
  'google-play-credit-uses': 'earn',
  'google-play-points-reward-codes': 'earn',
  'google-play-pass-guide': 'earn',
  'google-play-points-stamp-cards': 'earn',
  'pokemon-sleep-premium-pass-plans': 'games',
  'google-play-balance-combine-payment': 'earn',
  'google-play-games-vs-play-points': 'account',
  'google-play-points-use-coupons': 'earn',
  'google-play-quests': 'earn',
  'google-play-points-device-change': 'account',
  'google-play-points-refund': 'earn',
  'google-play-points-expiration': 'account',
  'google-play-points-cash-conversion': 'earn',
  'google-play-points-coupon-not-applied': 'troubleshooting',
  'google-play-points-promotion-not-applied': 'troubleshooting',
  'google-play-points-play-credit-not-working': 'troubleshooting',
  'google-play-points-not-showing': 'troubleshooting',
  'google-play-games-pc-play-points': 'earn',
  'web-store-external-billing-play-points': 'earn',
  'google-play-purchase-verification': 'account',
  'google-play-error-codes': 'troubleshooting',
  'iphone-to-android-play-points': 'account',
  'google-account-delete-play-points': 'account',
  'google-play-receipts-invoices': 'account',
  'google-play-gift-card-gifting': 'earn'
});

function normalizeGuideSlug(value) {
  return path.posix.basename(String(value || '').split(/[?#]/, 1)[0], '.html')
    .replace(/^\d{4}-\d{2}-\d{2}-/, '')
    .toLowerCase();
}

function getIntlGuideCategory(value) {
  const raw = String(value || '');
  const slug = normalizeGuideSlug(raw);
  if (!/\/(?:games|status|campaign|amount|maintenance|points-cost)\//.test('/' + raw.replace(/^\/+/, '')) && GAME_GUIDE_SLUGS.has(slug)) {
    return 'games';
  }
  if (CATEGORY_OVERRIDES[slug]) return CATEGORY_OVERRIDES[slug];

  if (/(?:not-showing|not-applied|not-working|not-received|locked|missing|cannot|error|problem)/.test(slug)) {
    return 'troubleshooting';
  }
  if (/(?:level|levels|silver|gold|platinum|diamond|weekly-reward|super-weekly|maintenance|rank|status)/.test(slug)) {
    return 'levels';
  }
  if (/(?:account|device|country|family|join|eligibility|balance|history|expiration|region)/.test(slug)) {
    return 'account';
  }
  return 'earn';
}

function getCategoryLabels(localeKey) {
  return CATEGORY_LABELS[localeKey] || CATEGORY_LABELS.en;
}

function getStartHereHrefs(localeKey) {
  const normalizedLocale = Object.prototype.hasOwnProperty.call(START_HERE_SLUGS, localeKey)
    ? localeKey
    : 'en';
  return START_HERE_SLUGS[normalizedLocale].map(slug => `/${normalizedLocale}/articles/${slug}.html`);
}

module.exports = {
  CATEGORY_KEYS,
  CATEGORY_LABELS,
  START_HERE_SLUGS,
  getCategoryLabels,
  getIntlGuideCategory,
  getStartHereHrefs,
  normalizeGuideSlug
};
