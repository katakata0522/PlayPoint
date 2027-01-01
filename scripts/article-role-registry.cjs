'use strict';

const path = require('node:path');
const { isGameGuideArticlePath } = require('./game-guide-article-catalog.cjs');
const { isLocalizedGameGuideArticlePath } = require('./intl-game-guide-expansion.cjs');

/**
 * 記事カテゴリー（ランク/使い方/トラブル等）とは別に、
 * 「PlayPoint全体の中で何の仕事をするページか」を定義する。
 *
 * primaryKpi は改善判断の第一指標。未計測の指標は、
 * 無理に別指標で代用せず measurementStatus で明示する。
 */
const ROLE_DEFINITIONS = Object.freeze({
  calculator_bridge: Object.freeze({
    label: '計算・個別判断への橋渡し',
    job: '一般条件を読者自身の不足ポイント・金額・ランク条件へ落とし込み、計算結果まで到達させる',
    primaryKpi: 'view_to_first_calculation_success',
    secondaryKpis: ['article_to_calculator_rate', 'calculator_start_rate', 'search_ctr'],
    measurementStatus: 'measurable_now',
    doNotOptimizeBy: ['滞在時間だけ', 'PVだけ']
  }),
  decision_support: Object.freeze({
    label: '選択・意思決定支援',
    job: '交換・購入・キャンペーン等の選択肢を比較し、読者が自分の条件で次の行動を選べるようにする',
    primaryKpi: 'contextual_next_action_rate',
    secondaryKpis: ['organic_landing_users', 'search_ctr', 'assisted_calculation_success'],
    measurementStatus: 'partial',
    doNotOptimizeBy: ['計算機クリック率だけ', '記事滞在時間だけ']
  }),
  troubleshooting: Object.freeze({
    label: '問題解決',
    job: '症状を切り分け、公式確認・設定確認・再試行など解決に必要な次の行動へ案内する',
    primaryKpi: 'resolution_next_action_rate',
    secondaryKpis: ['organic_landing_users', 'search_ctr', 'return_to_site_rate'],
    measurementStatus: 'partial',
    doNotOptimizeBy: ['計算機クリック率', '長い滞在時間']
  }),
  retention: Object.freeze({
    label: '再訪・継続利用',
    job: '週次特典・クエスト・季節施策など、時間とともに変わる情報を理由にPlayPointへ戻る習慣を作る',
    primaryKpi: 'returning_user_rate',
    secondaryKpis: ['repeat_landing_users', 'search_demand', 'related_navigation_rate'],
    measurementStatus: 'partial',
    doNotOptimizeBy: ['単発PVだけ', '初回計算率だけ']
  }),
  game_decision: Object.freeze({
    label: 'ゲーム別課金判断',
    job: '抽象的なPlay Points条件を特定ゲームの実際の購入候補へ接続し、比較・計算で意思決定を助ける',
    primaryKpi: 'game_article_to_calculator_success',
    secondaryKpis: ['game_calculator_click_rate', 'organic_landing_users', 'search_ctr'],
    measurementStatus: 'partial',
    doNotOptimizeBy: ['攻略断定の強さ', 'PVだけ']
  }),
  reference: Object.freeze({
    label: '基礎理解・参照',
    job: '制度・アカウント・購入条件などの基礎を正確に説明し、他の判断や問題解決を支える参照点になる',
    primaryKpi: 'assisted_navigation_rate',
    secondaryKpis: ['organic_landing_users', 'search_ctr', 'return_to_site_rate'],
    measurementStatus: 'partial',
    doNotOptimizeBy: ['計算機クリック率だけ', '文字数']
  }),
  hold: Object.freeze({
    label: '検索品質保留',
    job: '公式確認が足りないテーマを検索流入へ出さず、発表後に公開判断できる状態で保持する',
    primaryKpi: 'verified_before_indexing',
    secondaryKpis: ['source_freshness'],
    measurementStatus: 'operational',
    doNotOptimizeBy: ['検索流入', '公開速度']
  })
});

function normalizeArticlePath(relativePath) {
  return String(relativePath || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
}

function stemOf(relativePath) {
  return path.basename(normalizeArticlePath(relativePath), '.html').toLowerCase();
}

const ROLE_RULES = Object.freeze([
  {
    role: 'game_decision',
    test: stem => /(?:pad-puzzle-and-dragons|dokkan-battle|umamusume-half-anniversary|umasuku-vs-umaplan|monst-|pokemon-sleep-|gakumas-|gakuen-idolmaster-|bluearchive-|nikke-|suikoden-star-leap-|monster-hunter-now|fgo-new-year-2027|genshin-starrail-year-end|battlecats-webstore-vs-google-play|monster-hunter-outlanders-midasbuy-vs-google-play|pokepoke-poke-gold-paid-free|umamusume-webstore-vs-google-play|wutheringwaves-lunite-subscription-play-points|shadowversewb-webstore-vs-google-play|mementomori-webstore-vs-google-play|reverse1999-roaring-month-play-points|pokemon-go-pass-december-2026-webstore|pokemon-go-reward-road-guide|pokemon-go-paid-gifts-2026)/.test(stem)
  },
  {
    role: 'troubleshooting',
    test: stem => /(?:google-play-points-negative-balance|not-showing|not-working|not-applied|cannot-join|locked|disappeared|not-received|reflection-timing|coupon-not-applied|promotion-not-applied|google-play-payment-failed|google-play-winning-notice-safety|google-play-purchase-authentication|google-play-error-codes-fix|google-play-digital-gift-not-delivered|google-play-error-codes|google-play-purchase-verification)/.test(stem)
  },
  {
    role: 'retention',
    test: stem => /(?:super-ticket|super-weekly-reward|weekly-reward|google-play-quests|play-points-day|new-year-campaign|tgs-google-play-vip|calendar-schedule|google-play-fest-2026|diamond-valley-festival-guide|diamond-valley-2026-(?:guide|weekly-chests|valley-pass)|google-play-games-leagues-rewards)/.test(stem)
  },
  {
    role: 'calculator_bridge',
    test: stem => /(?:fastest-|(?:^|-)1-value|100-value|500-1000-(?:value|cost)|platinum-diamond-cost|diamond-worth-it|rank-maintenance|level-maintenance-reset)/.test(stem)
  },
  {
    role: 'decision_support',
    test: stem => /(?:points-at-checkout|carrier-billing-points|upi-google-play-points|octopus-alipay-google-play-points|google-play-balance-uses|diamond-valley-2026-(?:items|prize-entries|free-guide|collab-goods|prizes-list|winning-points-rank|week2|week3|week4|diamond-farming|four-campaigns-checklist|guerrilla-characters)|best-use|cash-conversion|gift-card(?!-balance-expiration)|balance-use-up|pass-after-cancellation|play-credit-rate-change|three-billing-routes|discount|promo-code|discounts-promo-codes|promotion-stacking|multiplier-stacking|payment-methods|balance-combine-payment|external-billing|play-pass-worth-it|play-pass-double-points|diamond-play-pass-value|youtube-premium|pixel-discount|play-fest-deals|gold-platinum-worth-it|google-store|earn-play-points-free|points-earn-free|use-coupons|google-play-credit-uses$|google-play-pass-guide$|stamp-card|campaign$|tgs-special-code-year-boundary|au-kantan-kessai-google-play-campaign|google-play-gift-card-present|paypay-prepaid-card-play-points|rakuten-mobile-carrier-billing-play-points|google-play-digital-gift-20percent-2026|ace-attorney-winter-sale-google-play-2026|dpay-digital-egift-10000-lottery|dpay-game-webstore-lottery-2026|play-points-brand-gift-cards|google-play-pc-game-dojo-2026)/.test(stem)
  },
  {
    role: 'reference',
    test: stem => /(?:diamond-valley-uk-2026-prize-results|diamond-valley-2026-(?:quiz|vip-quiz|x-quiz|level100|town-map|samsung-house|gameplay-faq|winner-notice|fishing-guide|mining-guide|battle-guide|useful-tips)|google-play-points-basics|getting-started|check-balance|expiration|family-sharing|family-link|multiple-accounts|movies-books|play-games|games-vs-play-points|refund|subscription|subscriptions|device-change|country-change|country-differences|apps-books-purchases|balance-history-progress|purchase-history-budget|reward-codes|join-eligibility|balance-charge-limit|play-points-renewal|rounding-tax|diamond-vip|premium-support|pc-play-games-points|play-points-pc-redeem|redeemed-item|install-offer|january-rank-reset|levels(?:-guide)?$|play-games-sprint-rewards|iphone-to-android-google-play-points|google-play-receipt-invoice|google-account-delete-play-points|google-play-games-sidekick-guide|google-play-pass-pc-guide|iphone-to-android-play-points|google-play-receipts-invoices)/.test(stem)
  }
]);

// 日付・決済の異なる個別の季節記事は読者の主目的を明示する。
const SEASONAL_ROLES = Object.freeze({
  'articles/2027-01-01-new-year-greeting-2026-review-2027-goals.html': 'retention',
  'articles/famipay-google-play-gift-code.html': 'decision_support',
  'articles/2026-12-31-still-in-time-play-points-status.html': 'calculator_bridge',
  'articles/2026-12-29-pad-new-year-2027-magic-stone-sets-prices.html': 'game_decision',
  'articles/2026-12-29-play-points-gold-without-games.html': 'decision_support',
  'articles/2026-12-29-convenience-store-google-play-gift-card-new-year.html': 'decision_support',
  'articles/2026-12-29-bluearchive-publisher-transfer-billing-webshop.html': 'game_decision',
  'articles/2026-12-29-umamusume-cygames-id-2nd-webstore-new-year.html': 'game_decision',
  'ko/articles/nikke-monthly-card-midasbuy-vs-google-play.html': 'game_decision',
  'tw/articles/nikke-monthly-card-midasbuy-vs-google-play.html': 'game_decision',
  'articles/2026-12-29-gakumas-premium-mission-pass.html': 'game_decision',
  'articles/2026-12-29-fgo-paid-vs-free-saint-quartz.html': 'game_decision',
  'articles/2026-12-29-monst-webshop-year-end-cashback-2026.html': 'game_decision',
  'articles/2026-12-29-dokkan-webstore-points-free-stones.html': 'game_decision',
  'articles/2026-12-29-prospi-a-konami-store-year-end-campaign.html': 'game_decision',
  'articles/2026-12-29-pokemon-go-pass-january-2027-webstore.html': 'game_decision',
  'en/articles/genshin-top-up-center-vs-google-play.html': 'game_decision',
  'en/articles/cod-mobile-cp-web-store-vs-google-play.html': 'game_decision',
  'articles/2026-12-27-mufg-google-play-points-status-match.html': 'decision_support',
  'articles/2026-12-27-pokemon-masters-ex-new-year-fest-2026.html': 'retention',
  'articles/2026-12-27-chiipoke-gold-passport-worth-it.html': 'game_decision',
  'articles/2026-12-27-cod-mobile-web-store-vs-google-play.html': 'game_decision',
  'articles/2026-12-20-pokemon-go-web-store-order-history.html': 'game_decision',
  'articles/2026-12-20-google-play-subscription-still-active.html': 'troubleshooting',
  'articles/2026-12-18-google-play-winterland.html': 'decision_support',
  'ko/articles/seven-deadly-sins-origin-hana.html': 'decision_support',
  'tw/articles/taiwan-carrier-december.html': 'decision_support',
  'ko/articles/temppal-8x-boost.html': 'decision_support',
  'ko/articles/temppal-pc-75.html': 'decision_support',
  'en/articles/genshin-free-blazing-lionfang.html': 'retention',
  'tw/articles/mabinogi-paladin-packs-tw.html': 'decision_support',
  'en/articles/pokemon-unite-library.html': 'troubleshooting',
  'tw/articles/wuthering-waves-mycard-2026-12.html': 'decision_support',
  'en/articles/colorful-stage-december-2026-premium-mission-pass.html': 'decision_support',
  'en/articles/fgo-na-christmas-2026-santa-abigail-advent-deadlines.html': 'retention',
  'en/articles/hsr-4-7-nameless-honor-deadline.html': 'decision_support',
  'en/articles/hsr-4-8-fleeting-glow-shards-and-bangboo-jade.html': 'decision_support',
  'en/articles/hsr-free-astra-yao.html': 'retention',
  'en/articles/zzz-3-4-filmgoer-6480-7000-ticket-stubs.html': 'decision_support',
  'en/articles/pokemon-go-december-pass-web-store.html': 'decision_support',
  'en/articles/pokemon-go-winter-holiday-pass-2026.html': 'decision_support',
  'en/articles/pokemon-go-chingling-hatch-day-ticket-2026.html': 'decision_support',
  'en/articles/pokemon-go-armored-mewtwo-clone-raid-day-2026.html': 'retention',
  'en/articles/pokemon-go-lucky-trades-new-year-2027.html': 'retention',
  'en/articles/pokemon-sleep-holiday-2026-candy-boost.html': 'retention',
  'en/articles/pokemon-masters-ex-new-year-masters-fest-free-rewards.html': 'retention',
  'en/articles/pokemon-tcg-pocket-silver-ocean-rental-decks.html': 'retention',
  'en/articles/pokemon-go-choose-your-path-daydream.html': 'retention',
  'en/articles/black-desert-calpheon-codes.html': 'retention',
  'en/articles/black-desert-calpheon-step-up.html': 'decision_support',
  'en/articles/clash-blizzard-axe.html': 'decision_support',
  'en/articles/codmobile-holiday.html': 'decision_support',
  'en/articles/dispatch-android.html': 'decision_support',
  'en/articles/fortnite-crew.html': 'decision_support',
  'en/articles/kotor-google-play-sale.html': 'decision_support',
  'en/articles/replaced-android.html': 'decision_support',
  'en/articles/warframe-tennobaum-free.html': 'retention',
});

function classifyArticleRole(relativePath, { listed = true } = {}) {
  if (listed === false) return 'hold';
  const normalizedPath = normalizeArticlePath(relativePath);
  if (SEASONAL_ROLES[normalizedPath]) return SEASONAL_ROLES[normalizedPath];
  if (isGameGuideArticlePath(normalizedPath) || isLocalizedGameGuideArticlePath(normalizedPath)) return 'game_decision';
  const stem = stemOf(normalizedPath);
  for (const rule of ROLE_RULES) {
    if (rule.test(stem)) return rule.role;
  }
  return null;
}

function getArticleRoleContract(relativePath, options) {
  const role = classifyArticleRole(relativePath, options);
  if (!role) return null;
  return { role, ...ROLE_DEFINITIONS[role] };
}

/**
 * 汎用の「必要額を計算」CTAは、Primary KPI自体が計算成功である記事にだけ自動生成する。
 * それ以外のRoleは、記事固有の文脈CTAや関連記事を優先し、生成側から一律に計算へ寄せない。
 */
function shouldGenerateGenericCalculatorPrompt(relativePath, options) {
  return classifyArticleRole(relativePath, options) === 'calculator_bridge';
}

module.exports = {
  ROLE_DEFINITIONS,
  classifyArticleRole,
  getArticleRoleContract,
  normalizeArticlePath,
  shouldGenerateGenericCalculatorPrompt,
  stemOf
};
