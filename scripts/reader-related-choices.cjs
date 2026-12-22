'use strict';
// 各記事を読んだ後の確認順。テーマの一致だけで他ゲームや低頻度の手続きへ誘導しない。
const RELATED_CHOICES = {
  'google-play-gift-card-not-working': ["google-play-balance-charge-limit", "play-country-change-points", "play-credit-not-working"],
  'google-play-balance-use-up': ["google-play-balance-combine-payment", "google-play-gift-card-balance-expiration", "play-credit-subscription-2026"],
  'google-play-gift-card-balance-expiration': ["expiration", "google-play-balance-use-up", "play-country-change-points"],
  'monster-hunter-now-web-store-vs-google-play': ["web-store-external-billing-points", "suikoden-star-leap-google-play-vs-store", "discount-gift-cards"],
  'google-play-balance-charge-limit': ["google-play-gift-card-not-working", "gift-card", "discount-gift-cards"],
  'google-play-payment-failed': ["2026-12-07-google-play-error-codes-fix", "google-play-purchase-history-budget", "google-play-balance-combine-payment"],
  'google-play-pass-after-cancellation': ["play-pass-worth-it", "diamond-play-pass-break-even-2026", "weekly-reward"],
  '2026-11-25-play-credit-rate-change-2027': ['2026-11-28-play-points-new-best-use-2027', 'google-play-balance-combine-payment', 'google-play-credit-uses'],
  '2026-11-25-play-points-renewal-2026': ['2026-11-25-play-credit-rate-change-2027', 'play-games', '2026-11-25-december-rank-maintenance-checklist-2026'],
  '2026-11-25-december-rank-maintenance-checklist-2026': ["playpoints-rank-maintenance", "january-rank-reset", "2026-11-30-tgs-special-code-year-boundary"],
  '2026-11-28-play-points-new-best-use-2027': ['2026-11-25-play-credit-rate-change-2027', 'best-use', 'play-points-coupon-not-applied'],
  '2026-11-28-play-store-pc-webstore-three-billing-routes': ["pc-play-games-points", "honkai3rd-google-play-vs-charge-center-2026", "2026-12-07-wutheringwaves-lunite-subscription-play-points"],
  '2026-11-28-fgo-new-year-2027-lucky-bag-play-points': ['2026-11-25-december-rank-maintenance-checklist-2026', '2026-11-25-play-credit-rate-change-2027', 'fgo-pity-cost-2026'],
  '2026-11-28-genshin-starrail-year-end-topup-routes': ['genshin-welkin-value-2026', 'starrail-supply-pass-value-2026', 'zzz-membership-value-2026'],
  'google-play-balance-combine-payment': ['best-use', 'play-credit-subscription-2026', 'play-credit-not-working'],
  'play-points-pc-redeem-2026': ['best-use', 'pc-play-games-points', 'play-credit-not-working'],
  '2026-10-23-seven-eleven-gift-card-lottery': ["2026-10-23-familymart-gift-card-lottery", "2026-10-23-google-play-gift-card-comparison", "discount-gift-cards"],
  '2026-10-23-familymart-gift-card-lottery': ["2026-10-23-seven-eleven-gift-card-lottery", "2026-10-23-google-play-gift-card-comparison", "discount-gift-cards"],
  '2026-10-23-google-play-gift-card-comparison': ["2026-10-23-seven-eleven-gift-card-lottery", "2026-10-23-familymart-gift-card-lottery", "discount-gift-cards"],
  'best-use': ['google-play-credit-uses', 'points-value-100', 'expiration'],
  'google-play-credit-uses': ['best-use', 'google-play-balance-combine-payment', 'play-credit-subscription-2026'],
  'google-store-points-uses': ['play-points-google-store', 'google-play-credit-uses', 'best-use'],
  'google-play-quests': ['2026-11-30-play-games-sprint-rewards', 'install-offer-points-not-received', 'earn-play-points-free'],
  'super-weekly-reward': ['super-weekly-reward-prize-history', 'google-play-super-ticket-2026', 'weekly-reward-not-showing'],
  'weekly-reward': ['super-weekly-reward', 'weekly-reward-not-showing', 'earn-play-points-free'],
  'super-weekly-reward-prize-history': ['super-weekly-reward', 'google-play-super-ticket-2026', 'weekly-reward-not-showing'],
  'google-play-super-ticket-2026': ['super-weekly-reward', 'super-weekly-reward-prize-history', 'weekly-reward'],
  'play-points-calendar-schedule-guide-2026': ['play-points-day', 'weekly-reward', 'super-weekly-reward'],
  'black-diamond-diamond-vip-2026': ['play-points-levels-guide', 'diamond-vip', 'tgs-google-play-vip'],
  'getting-started': ['check-balance', 'earn-play-points-free', 'play-points-levels-guide'],
  'earn-play-points-free': ['weekly-reward', 'google-play-quests', 'install-offer-points-not-received'],
  'points-value-1': ['points-value-100', 'best-use', 'play-points-levels-guide'],
  'points-value-100': ['points-value-1', 'points-value-500-1000', 'best-use'],
  'points-value-500-1000': ['points-value-1', 'play-points-multiplier-stacking', 'best-use'],
  'expiration': ['check-balance', 'best-use', 'points-disappeared'],
  'refund': ['play-points-reflection-timing', 'playpoints-rank-maintenance', 'youtube-premium-play-points'],
  'family-sharing': ['family-link-play-points', 'multiple-accounts', 'payment-methods-points'],
  'check-balance': ['expiration', '2026-12-07-google-play-receipt-invoice', 'play-points-reflection-timing'],
  'points-disappeared': ['expiration', '2026-12-07-google-account-delete-play-points', 'refund'],
  'family-link-play-points': ['play-points-cannot-join', 'family-sharing', 'multiple-accounts'],
  'january-rank-reset': ['playpoints-rank-maintenance', 'play-points-levels-guide', 'points-disappeared'],
  'playpoints-rank-maintenance': ['january-rank-reset', 'play-points-levels-guide', 'gold-platinum-worth-it'],
  'play-points-levels-guide': ['fastest-gold', 'gold-platinum-worth-it', 'playpoints-rank-maintenance'],
  'fastest-silver': ['weekly-reward', 'earn-play-points-free', 'play-points-multiplier-stacking'],
  'fastest-gold': ['play-points-levels-guide', 'gold-platinum-worth-it', 'playpoints-rank-maintenance'],
  'fastest-platinum': ['gold-platinum-worth-it', 'playpoints-rank-maintenance', 'diamond-worth-it'],
  'gold-platinum-worth-it': ['fastest-gold', 'fastest-platinum', 'playpoints-rank-maintenance'],
  'diamond-worth-it': ['diamond-vip', 'super-weekly-reward', 'playpoints-rank-maintenance'],
  'premium-support': ['gold-platinum-worth-it', 'play-points-reflection-timing', 'refund'],
  'play-points-cannot-join': ['family-link-play-points', 'multiple-accounts', 'play-country-change-points'],
  'device-change': ['2026-12-07-iphone-to-android-google-play-points', 'check-balance', 'multiple-accounts'],
  'play-points-cash-conversion': ['best-use', 'points-value-1', 'expiration'],
  'play-points-coupon-not-applied': ['check-balance', 'play-credit-not-working', 'best-use'],
  'play-credit-not-working': ['play-points-coupon-not-applied', 'play-country-change-points', 'best-use'],
  'play-points-promotion-not-showing': ['campaign', 'play-points-multiplier-stacking', 'play-points-reflection-timing'],
  'weekly-reward-not-showing': ['weekly-reward', 'super-weekly-reward', 'january-rank-reset'],
  'play-points-day': ['campaign', 'play-points-multiplier-stacking', 'play-points-reflection-timing'],
  'new-year-campaign': ['2026-11-28-fgo-new-year-2027-lucky-bag-play-points', '2026-11-28-genshin-starrail-year-end-topup-routes', 'playpoints-rank-maintenance'],
  'campaign': ['play-points-day', 'play-points-multiplier-stacking', 'play-points-promotion-not-showing'],
  'pixel-discount-coupon': ['play-points-google-store', 'super-weekly-reward', 'diamond-vip'],
  'play-pass-worth-it': ['google-play-pass-after-cancellation', 'weekly-reward', 'subscription'],
  'youtube-premium-play-points': ['subscription', 'play-points-reflection-timing', 'refund'],
  'subscription': ['payment-methods-points', 'play-points-reflection-timing', 'refund'],
  'payment-methods-points': ['gift-card', 'web-store-external-billing-points', 'subscription'],
  'discount-gift-cards': ['2026-12-07-google-play-gift-card-present', 'payment-methods-points', 'play-points-multiplier-stacking'],
  'pc-play-games-points': ['play-games', 'play-points-pc-redeem-2026', 'play-points-reflection-timing'],
  'play-games': ['pc-play-games-points', 'google-play-quests', 'play-points-reflection-timing'],
  'play-country-change-points': ['2026-12-07-play-points-country-differences', 'check-balance', 'play-credit-not-working'],
  'play-points-reflection-timing': ['check-balance', 'payment-methods-points', 'refund'],
  'play-points-multiplier-stacking': ['points-value-1', 'campaign', 'play-points-reflection-timing'],
  'nikke-monthly-card-midasbuy-2026': ['web-store-external-billing-points', 'bluearchive-monthly-packs-guide-2026', 'payment-methods-points'],
  'bluearchive-monthly-packs-guide-2026': ['web-store-external-billing-points', 'arknights-monthly-pass-limited-scout-2026', 'play-points-multiplier-stacking'],
  'gakumas-webshop-google-play-2026': ['web-store-external-billing-points', 'proseka-google-play-vs-webstore-2026', 'phantomparade-google-play-vs-webshop-2026'],
  'pokemon-sleep-play-points-coupon-2026': ['2026-11-30-pokepoke-poke-gold-paid-free', 'play-points-coupon-not-applied', 'expiration'],
  'monst-in-app-packs-guide-2026': ['monst-web-shop-vs-google-play-2026', 'play-points-day', 'subscription'],
  'monst-web-shop-vs-google-play-2026': ['monst-in-app-packs-guide-2026', 'web-store-external-billing-points', 'play-points-multiplier-stacking'],
  'pad-puzzle-and-dragons-play-points': ['pad-pass-value-2026', 'web-store-external-billing-points', 'best-use'],
  'dokkan-battle-dragon-ball-play-points': ['dokkan-google-play-vs-webstore-2026', 'web-store-external-billing-points', 'best-use']
};
const GUIDE_RETURNS = {
  'ranks': ['play-points-levels-guide', 'fastest-silver', 'fastest-gold', 'fastest-platinum', 'playpoints-rank-maintenance', 'january-rank-reset', 'gold-platinum-worth-it', 'diamond-worth-it'],
  'using-points': ['google-play-balance-combine-payment', 'play-points-pc-redeem-2026', 'best-use', 'play-points-cash-conversion', 'points-value-1', 'points-value-100', 'expiration', 'play-points-coupon-not-applied', 'play-credit-not-working', 'play-points-google-store'],
  'troubleshooting': ['points-disappeared', 'play-points-cannot-join', 'play-points-reflection-timing', 'weekly-reward-not-showing', 'redeemed-item-not-received', 'install-offer-points-not-received', 'play-points-locked', 'google-play-quests']
};
const GUIDE_LABELS = { ranks: 'ランクの必要額・維持条件から選ぶ', 'using-points': '使う予定・期限から交換先を選ぶ', troubleshooting: '困っている状況から確認手順を選ぶ' };
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function improveReaderLinks(html, article, byId) {
  const ids = RELATED_CHOICES[article.id];
  const sectionPattern = /<(section|aside)\b[^>]*class="[^"]*(?:related-links-section|contextual-guide-links|article-related-guides)[^"]*"[^>]*>[\s\S]*?<\/\1>/;
  if (ids && !html.includes('data-editorial-next="true"')) {
    const previous = html.match(sectionPattern)?.[0];
    if (!previous) throw new Error(article.id + ': 関連記事の配置が見つかりません');
    const languageSection = previous.includes('他の言語で読む');
    const headingId = languageSection ? 'reader-related-guides' : previous.match(/<h2\b[^>]*id="([^"]+)"/)?.[1] || 'reader-related-guides';
    const links = ids.map(id => {
      const target = byId.get(id);
      if (!target || target.listed === false || id === article.id) throw new Error(article.id + ': 不正な関連記事 ' + id);
      return '<li><a href="/' + escape(target.file.slice(3).replace(/\/index\.html$/, '/')) + '">' + escape(target.listTitle || target.title) + '</a></li>';
    }).join('');
    const className = article.id === 'points-value-1' ? 'section contextual-guide-links related-links-section' : 'section related-links-section';
    const section = '<section class="' + className + '"><h2 id="' + headingId + '">こちらの記事もおすすめ</h2><ul>' + links + '</ul></section>';
    html = html.replace(previous, section + (languageSection ? '\n' + previous.replace('related-links-section', 'article-language-links') : ''));
  }
  const existingReturn = /<!-- reader-topic-return:start -->[\s\S]*?<!-- reader-topic-return:end -->/g;
  const guide = Object.keys(GUIDE_RETURNS).find(key => GUIDE_RETURNS[key].includes(article.id));
  if (guide) {
    const entry = '<!-- reader-topic-return:start --><p class="reader-topic-return"><a href="/guides/' + guide + '/">' + GUIDE_LABELS[guide] + ' →</a></p><!-- reader-topic-return:end -->\n';
    const existing = [...html.matchAll(existingReturn)];
    if (existing.length === 1 && sectionPattern.test(html)) return html.replace(existing[0][0], entry.trimEnd());
    html = html.replace(/<!-- reader-topic-return:start -->[\s\S]*?<!-- reader-topic-return:end -->\s*/g, '');
    const related = html.match(sectionPattern)?.[0];
    if (related) html = html.replace(related, entry + related);
  } else {
    html = html.replace(/<!-- reader-topic-return:start -->[\s\S]*?<!-- reader-topic-return:end -->\s*/g, '');
  }
  return html;
}
module.exports = { RELATED_CHOICES, GUIDE_RETURNS, improveReaderLinks };

