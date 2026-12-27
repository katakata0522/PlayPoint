'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SEASONAL_INTL_ARTICLE_FILES = Object.freeze([
  'en/articles/black-desert-calpheon-codes.html',
  'en/articles/black-desert-calpheon-step-up.html',
  'en/articles/clash-blizzard-axe.html',
  'en/articles/cod-mobile-cp-web-store-vs-google-play.html',
  'en/articles/genshin-top-up-center-vs-google-play.html',
  'en/articles/codmobile-holiday.html',
  'en/articles/colorful-stage-december-2026-premium-mission-pass.html',
  'en/articles/dispatch-android.html',
  'en/articles/fgo-na-christmas-2026-santa-abigail-advent-deadlines.html',
  'en/articles/fortnite-crew.html',
  'en/articles/genshin-free-blazing-lionfang.html',
  'en/articles/hsr-4-7-nameless-honor-deadline.html',
  'en/articles/hsr-4-8-fleeting-glow-shards-and-bangboo-jade.html',
  'en/articles/hsr-free-astra-yao.html',
  'en/articles/kotor-google-play-sale.html',
  'en/articles/pokemon-go-armored-mewtwo-clone-raid-day-2026.html',
  'en/articles/pokemon-go-chingling-hatch-day-ticket-2026.html',
  'en/articles/pokemon-go-choose-your-path-daydream.html',
  'en/articles/pokemon-go-december-pass-web-store.html',
  'en/articles/pokemon-go-lucky-trades-new-year-2027.html',
  'en/articles/pokemon-go-winter-holiday-pass-2026.html',
  'en/articles/pokemon-masters-ex-new-year-masters-fest-free-rewards.html',
  'en/articles/pokemon-sleep-holiday-2026-candy-boost.html',
  'en/articles/pokemon-tcg-pocket-silver-ocean-rental-decks.html',
  'en/articles/pokemon-unite-library.html',
  'en/articles/replaced-android.html',
  'en/articles/warframe-tennobaum-free.html',
  'en/articles/zzz-3-4-filmgoer-6480-7000-ticket-stubs.html',
  'ko/articles/seven-deadly-sins-origin-hana.html',
  'ko/articles/temppal-8x-boost.html',
  'ko/articles/temppal-pc-75.html',
  'tw/articles/mabinogi-paladin-packs-tw.html',
  'tw/articles/taiwan-carrier-december.html',
  'tw/articles/wuthering-waves-mycard-2026-12.html',
]);

const MANUAL_INTL_ARTICLE_FILES = Object.freeze([
  ...SEASONAL_INTL_ARTICLE_FILES,
  'en/articles/google-play-pass-guide.html',
  'ko/articles/bluearchive-recruitment-stack-update-2026.html',
  'tw/articles/google-play-points-reward-codes.html',
  'ko/articles/google-play-credit-uses.html',
  'tw/articles/google-play-credit-uses.html',
  'en/articles/google-play-points-install-offer-not-received.html',
  'en/articles/google-play-points-account-locked.html',
  'tw/articles/gakuen-idolmaster-japan-google-play-vs-web-shop.html',
  'en/articles/2026-10-12-google-play-fest-2026.html',
  'en/articles/2026-10-12-play-pass-double-points-6x.html',
  'ko/articles/2026-10-12-google-play-fest-2026.html',
  'ko/articles/2026-10-12-play-pass-double-points-6x.html',
  'tw/articles/2026-10-12-google-play-fest-2026.html',
  'tw/articles/2026-10-12-play-pass-double-points-6x.html',
  'en/articles/google-play-quests.html',
  'en/articles/google-play-points-cash-conversion.html',
  'en/articles/google-play-points-use-coupons.html',
  'ko/articles/google-play-quests.html',
  'ko/articles/google-play-points-cash-conversion.html',
  'ko/articles/google-play-points-use-coupons.html',
  'tw/articles/google-play-quests.html',
  'tw/articles/google-play-points-cash-conversion.html',
  'tw/articles/google-play-points-use-coupons.html',
  'en/articles/2026-06-20-discount-gift-cards.html',
  'en/articles/google-play-points-100-value.html',
  'en/articles/google-play-points-country-change.html',
  'en/articles/google-play-points-country-differences.html',
  'en/articles/google-play-points-earn-free.html',
  'en/articles/google-play-points-fastest-silver.html',
  'en/articles/google-play-points-gift-cards.html',
  'en/articles/google-play-points-join-eligibility.html',
  'en/articles/google-play-points-levels.html',
  'en/articles/google-play-points-not-showing.html',
  'en/articles/google-play-points-platinum-diamond-cost.html',
  'en/articles/google-play-points-promotion-not-applied.html',
  'en/articles/google-play-points-promotion-stacking.html',
  'en/articles/google-play-points-subscriptions.html',
  'en/articles/google-play-points-super-weekly-reward.html',
  'en/articles/google-play-points-weekly-reward.html',
  'ko/articles/2026-06-20-discount-gift-cards.html',
  'ko/articles/google-play-points-100-value.html',
  'ko/articles/google-play-points-country-change.html',
  'ko/articles/google-play-points-country-differences.html',
  'ko/articles/google-play-points-earn-free.html',
  'ko/articles/google-play-points-fastest-silver.html',
  'ko/articles/google-play-points-gift-cards.html',
  'ko/articles/google-play-points-join-eligibility.html',
  'ko/articles/google-play-points-levels.html',
  'ko/articles/google-play-points-not-showing.html',
  'ko/articles/google-play-points-platinum-diamond-cost.html',
  'ko/articles/google-play-points-promotion-stacking.html',
  'ko/articles/google-play-points-subscriptions.html',
  'ko/articles/google-play-points-super-weekly-reward.html',
  'ko/articles/google-play-points-weekly-reward.html',
  'tw/articles/2026-06-20-discount-gift-cards.html',
  'tw/articles/google-play-points-100-value.html',
  'tw/articles/google-play-points-country-change.html',
  'tw/articles/google-play-points-country-differences.html',
  'tw/articles/google-play-points-earn-free.html',
  'tw/articles/google-play-points-fastest-silver.html',
  'tw/articles/google-play-points-gift-cards.html',
  'tw/articles/google-play-points-join-eligibility.html',
  'tw/articles/google-play-points-levels.html',
  'tw/articles/google-play-points-not-showing.html',
  'tw/articles/google-play-points-platinum-diamond-cost.html',
  'tw/articles/google-play-points-promotion-stacking.html',
  'tw/articles/google-play-points-subscriptions.html',
  'tw/articles/google-play-points-super-weekly-reward.html',
  'tw/articles/google-play-points-weekly-reward.html',
]);
const MANUAL_INTL_ARTICLE_FILE_SET = new Set(MANUAL_INTL_ARTICLE_FILES);
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function extractUniqueDate(html, pattern, label, relativePath) {
  const dates = [...html.matchAll(pattern)].map(match => match[1]);
  const uniqueDates = [...new Set(dates)];
  if (uniqueDates.length !== 1 || !ISO_DATE_PATTERN.test(uniqueDates[0])) {
    throw new Error(`${relativePath}: expected one valid ${label}, found ${uniqueDates.join(', ') || 'none'}`);
  }
  return uniqueDates[0];
}

function readManualIntlArticleDates(rootDir, relativePath) {
  if (!MANUAL_INTL_ARTICLE_FILE_SET.has(relativePath)) return null;

  const absolutePath = path.join(rootDir, relativePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Manual international article is missing: ${relativePath}`);
  }

  const html = fs.readFileSync(absolutePath, 'utf8');
  const publishedAt = extractUniqueDate(
    html,
    /"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?"/g,
    'datePublished',
    relativePath
  );
  const modifiedAt = extractUniqueDate(
    html,
    /"dateModified"\s*:\s*"(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?"/g,
    'dateModified',
    relativePath
  );
  const metaModifiedAt = extractUniqueDate(
    html,
    /<meta name="last-modified" content="(\d{4}-\d{2}-\d{2})">/g,
    'last-modified metadata',
    relativePath
  );

  if (modifiedAt !== metaModifiedAt) {
    throw new Error(`${relativePath}: dateModified (${modifiedAt}) does not match last-modified (${metaModifiedAt})`);
  }
  if (publishedAt > modifiedAt) {
    throw new Error(`${relativePath}: datePublished (${publishedAt}) is later than dateModified (${modifiedAt})`);
  }

  return { publishedAt, modifiedAt, manual: true };
}

module.exports = {
  MANUAL_INTL_ARTICLE_FILES,
  SEASONAL_INTL_ARTICLE_FILES,
  readManualIntlArticleDates
};
