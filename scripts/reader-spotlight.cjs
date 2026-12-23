'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { INTERNATIONAL_LOCALES } = require('./locale-ids.cjs');
const PICKS = Object.freeze({
  ja: ['DIAMOND VALLEY', '/campaign/diamond-valley-2026/', 'Google Play 大感謝祭2026 攻略特集', 'クイズ全65問の答えや第3週の鍵が手に入る場所、おすすめの景品選びまで全{count}記事をまとめています。', null],
  en: ['Before you buy', '/en/articles/google-play-points-promotion-not-applied.html', 'Check whether your Play Points offer applies', 'Eligibility, activation and deadlines', null],
  ko: ['구매 전 확인', '/ko/articles/google-play-points-promotion-not-applied.html', '내 구매에 포인트 프로모션이 적용되는지 확인하기', '대상·활성화·기한 확인', null],
  tw: ['購買前確認', '/tw/articles/google-play-points-promotion-not-applied.html', '確認你的購買是否符合點數優惠條件', '適用資格、啟用方式與期限', null]
});
function countFeatureCards(root) {
  const file = path.join(root, 'campaign/diamond-valley-2026/index.html');
  if (!fs.existsSync(file)) return 25;
  const html = fs.readFileSync(file, 'utf8');
  return new Set([...html.matchAll(/class="dv-card\b[^"]*"\s+href="([^"]+)"/g)].map(m => m[1])).size;
}
function renderSpotlight(locale, root) {
  const [label, href, title, rawUntil, expires] = PICKS[locale];
  const until = (locale === 'ja' && root) ? rawUntil.replace('{count}', String(countFeatureCards(root))) : rawUntil;
  const timing = expires ? ` data-expires="${expires}" hidden` : '';
  if (locale === 'ja') {
    const thumb = '<div class="hub-spotlight-thumb"><img src="/articles/thumbnails/2026-12-07-diamond-valley-2026-guide-scene-square-v1.webp" alt="" width="108" height="108" loading="eager"></div>';
    const flame = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/></svg>';
    const guides = [
      ['/articles/2026-12-08-diamond-valley-2026-quiz.html', 'クイズ全60問の答え'],
      ['/articles/2026-12-10-diamond-valley-2026-vip-quiz.html', 'VIP限定部屋5問'],
      ['/articles/2026-12-08-diamond-valley-2026-prizes-list.html', '景品の必要ダイヤ'],
      ['/articles/2026-12-08-diamond-valley-2026-valley-pass.html', 'Valley Passの報酬']
    ];
    const links = guides.map(([url, name]) => `<a href="${url}">${name}</a>`).join('');
    return `<!-- reader-spotlight:start --><aside class="reader-spotlight" data-reader-spotlight${timing}>${thumb}<div class="hub-spotlight-body"><div class="hub-spotlight-kicker">${flame}<span class="reader-spotlight-label">${label}</span></div><h2 class="hub-spotlight-title"><a href="${href}">${title}</a></h2><span class="reader-spotlight-until">${until}</span><nav class="hub-spotlight-links" aria-label="大感謝祭の攻略記事">${links}</nav></div></aside><!-- reader-spotlight:end -->`;
  }
  return `<!-- reader-spotlight:start --><aside class="reader-spotlight" data-reader-spotlight${timing}><span class="reader-spotlight-label">${label}</span><a href="${href}">${title}</a><span class="reader-spotlight-until">${until}</span></aside><!-- reader-spotlight:end -->`;
}
function syncReaderSpotlights(root) {
  for (const locale of ['ja', ...INTERNATIONAL_LOCALES]) {
    const file = path.join(root, locale === 'ja' ? 'blog/index.html' : locale + '/articles/index.html');
    let html = fs.readFileSync(file, 'utf8').replace(/<!-- reader-spotlight:start -->[\s\S]*?<!-- reader-spotlight:end -->\s*/g, '');
    if (locale === 'ja') {
      const entryEnd = '<!-- reader-hub-entry:end -->';
      if (html.includes(entryEnd)) {
        html = html.replace(entryEnd, entryEnd + '\n' + renderSpotlight(locale, root));
        fs.writeFileSync(file, html);
        continue;
      }
    }
    const anchor = locale === 'ja' ? '<div class="hub-result-toolbar">' : '<section class="intl-hub-browser"';
    if (!html.includes(anchor)) throw Error('注目記事の表示先がありません: ' + file);
    html = html.replace(anchor, renderSpotlight(locale, root) + '\n' + anchor);
    fs.writeFileSync(file, html);
  }
}
module.exports = { PICKS, renderSpotlight, syncReaderSpotlights };
