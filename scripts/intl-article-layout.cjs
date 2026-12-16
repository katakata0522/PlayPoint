'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { LOCALES } = require('./intl-seo-content.cjs');
const { selectRelatedArticles } = require('./intl-related-guides.cjs');
const { getIntlGuideCategory } = require('./intl-guide-taxonomy.cjs');
const { insertIntlArticlePrompt } = require('./intl-article-reading-flow.cjs');

const CHROME_START = '<!-- INTL_ARTICLE_CHROME_START -->';
const CHROME_END = '<!-- INTL_ARTICLE_CHROME_END -->';
const LAYOUT_START = '<!-- INTL_ARTICLE_LAYOUT_START -->';
const LAYOUT_END = '<!-- INTL_ARTICLE_LAYOUT_END -->';

// 国際記事は article-shared.css を視覚契約の正本とし、このCSSは言語・既存要素の差分だけを持つ。
// intl-seo-pages.cjs が正規生成時にこの内容を intl-article.css へ一度だけ書き出す。
const INTL_LAYOUT_CSS = `* { box-sizing: border-box; }

body {
font-family: "Noto Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
}

html:lang(ko) body {
font-family: "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", "맑은 고딕", sans-serif;
}

html:lang(zh-TW) body {
font-family: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", "微軟正黑體", sans-serif;
}

.intl-article-breadcrumbs .intl-breadcrumb-current {
color: var(--reading-muted, #475569);
}

.intl-layout-container .main-card {
flex: 1;
min-width: 0;
max-width: none;
margin: 0;
background: var(--reading-surface, #ffffff);
border: 1px solid var(--reading-border, #d7e3df);
border-radius: 12px;
padding: 28px 32px;
box-shadow: none;
overflow: visible;
}

.intl-layout-container .hero {
background: transparent;
padding: 0;
text-align: left;
}

.intl-layout-container .hero-badge {
display: inline-block;
border: 0;
color: var(--reading-brand, #126458);
font-size: 12px;
font-weight: 700;
padding: 4px 9px;
border-radius: 4px;
margin-bottom: 8px;
background: var(--reading-soft, #edf4f1);
letter-spacing: normal;
}

.intl-layout-container .hero h1 {
max-width: none;
font-size: clamp(25px, 2.7vw, 34px);
font-weight: 800;
line-height: 1.38;
letter-spacing: -0.02em;
margin-bottom: 12px;
overflow-wrap: anywhere;
}

.intl-layout-container .hero h1,
.intl-layout-container .content h2,
.intl-layout-container .content h3,
.intl-layout-container .sidebar-widget-title {
text-wrap: balance;
}

.intl-layout-container .sidebar-article-list li,
.intl-layout-container .content .cta-box .cta-btn,
.intl-article-breadcrumbs nav {
text-wrap: pretty;
}

.intl-layout-container .content {
padding: 0;
max-width: none;
}

body .intl-layout-container .hero .hero-badge {
padding: 4px 9px;
border: 0;
border-radius: 4px;
background: var(--reading-soft, #edf4f1);
color: var(--reading-brand, #126458);
}
html[lang]:not([lang="ja"]) body .intl-layout-container .main-card .content :is(.section, section) > h2,
html[lang]:not([lang="ja"]) body .intl-layout-container .main-card .content > h2 {
display: block;
background: none !important;
color: var(--reading-text, #16221e) !important;
border: 0 !important;
border-bottom: 2px solid var(--reading-brand, #0e6458) !important;
border-radius: 0 !important;
box-shadow: none !important;
padding: 0 0 10px !important;
margin: 36px 0 16px;
font-size: 1.3rem;
font-weight: 800;
line-height: 1.45;
text-wrap: balance;
scroll-margin-top: 80px;
}
body .intl-layout-container .main-card .content :is(h3) {
display: block;
background: transparent;
color: var(--article-ds-text, #193438);
border: 0;
border-left: 3px solid var(--article-accent, #164e63);
border-radius: 0;
box-shadow: none;
padding: 3px 0 3px 12px;
margin: 28px 0 14px;
font-size: 1.1rem;
line-height: 1.5;
}
body .intl-layout-container .main-card a:not(.cta-btn):not(.article-calculator-prompt__button):not(.intl-guide-card):not(.intl-hub-purpose-card),
body .intl-layout-container .author-box a {
color: var(--reading-link, #126458);
font-weight: 600;
text-decoration: underline;
text-underline-offset: 0.18em;
}
body .intl-layout-container .main-card a:not(.cta-btn):not(.article-calculator-prompt__button):not(.intl-guide-card):not(.intl-hub-purpose-card):hover,
body .intl-layout-container .author-box a:hover {
color: var(--reading-brand, #0e4f45);
}
body .intl-layout-container .content > :is(.answer-box, .editorial-answer) {
position: relative;
background: linear-gradient(135deg, var(--article-accent-soft, var(--reading-note-bg, #f0f7fa)) 0%, var(--reading-surface, #ffffff) 82%);
border: 1px solid var(--article-ds-border, #d7e3df);
border-left: 5px solid var(--article-accent, #164e63);
border-radius: 10px;
padding: 18px 20px 18px 54px;
margin: 20px 0 28px;
color: var(--reading-text, #1f2937);
box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);
font-size: 1rem;
text-align: left;
}
body .intl-layout-container .content > :is(.answer-box, .editorial-answer)::before {
content: "💡";
position: absolute;
left: 18px;
top: 18px;
font-size: 24px;
line-height: 1;
}
body .intl-layout-container .content > :is(.answer-box, .editorial-answer, .summary-box) > h2,
html[lang]:not([lang="ja"]) body .intl-layout-container .main-card .content :is(.answer-box, .editorial-answer, .summary-box, .decision-box, .official-source-note, .source-list, .intl-article-toc, .article-calculator-prompt, .cta-box) > h2,
body .intl-layout-container .content :is(.decision-box, .official-source-note, .source-list) h2 {
margin: 0 0 10px !important;
font-size: 1.15rem;
background: none !important;
border: 0 !important;
border-bottom: 0 !important;
border-radius: 0 !important;
box-shadow: none !important;
padding: 0 !important;
color: var(--reading-brand, #0e6458) !important;
}
html[lang]:not([lang="ja"]) body .intl-layout-container .main-card .content .intl-hub-result-heading > h2 {
margin: 0 !important;
font-size: 20px;
font-weight: 800;
background: none !important;
border: 0 !important;
border-bottom: 0 !important;
border-radius: 0 !important;
box-shadow: none !important;
padding: 0 !important;
color: var(--reading-text, #16221e) !important;
}
.faq-item {
padding: 14px 16px;
margin: 12px 0;
border: 1px solid var(--reading-border, #d7e3df);
border-radius: 8px;
background: var(--reading-soft, #f8fafc);
}
.faq-item h3 {
margin-top: 0 !important;
border-left: 0 !important;
padding-left: 0 !important;
}
body .intl-layout-container .content > .intro {
border: 0 !important;
border-left: 2px solid var(--reading-brand-text, #164e63) !important;
padding: 0 0 0 16px !important;
margin: 0 0 24px !important;
}
body .intl-layout-container .intl-article-toc {
background: transparent;
border: 0;
border-block: 1px solid var(--reading-border, #cbd5e1);
border-radius: 0;
box-shadow: none;
padding: 16px 0;
}
body .intl-layout-container .intl-article-toc > h2 { margin: 0 0 10px !important; font-size: 1rem !important; }
body .intl-layout-container .content :is(.cta-box, .article-calculator-prompt) {
background: var(--reading-soft, #f1f5f9);
border: 0;
border-radius: 0;
box-shadow: none;
padding: 20px;
}
body .intl-layout-container .content .cta-btn,
body .intl-layout-container .article-calculator-prompt__button {
display: inline-flex;
align-items: center;
gap: 6px;
padding: 10px 16px;
border-radius: 8px;
background: var(--reading-action, #126458);
color: var(--reading-on-action, #ffffff) !important;
font-weight: 700;
text-decoration: none !important;
box-shadow: none;
transform: none;
}
body .intl-layout-container .content .cta-btn:hover,
body .intl-layout-container .content .cta-btn:focus-visible,
body .intl-layout-container .article-calculator-prompt__button:hover,
body .intl-layout-container .article-calculator-prompt__button:focus-visible {
opacity: 0.92;
text-decoration: none !important;
}
body .intl-layout-container .reading-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; font-size: 12.5px; margin: 4px 0 12px; }
body .intl-layout-container .reading-tools button {
display: inline-flex;
align-items: center;
justify-content: center;
gap: 6px;
border: 1px solid var(--reading-border, #dce4e0);
border-radius: 8px;
background: var(--reading-surface, #ffffff);
color: var(--reading-text, #16221e);
padding: 6px 12px;
min-height: 40px;
font: inherit;
font-weight: 700;
text-decoration: none;
cursor: pointer;
}
body .intl-layout-container .reading-tools button:hover {
border-color: var(--reading-brand, #0e6458);
background: var(--reading-soft, #eef3f0);
}
body .intl-layout-container .reading-tools button[aria-pressed="true"] {
border-color: var(--reading-selected, #0e6458);
background: var(--reading-selected, #0e6458);
color: var(--reading-on-selected, #ffffff);
}
body .intl-layout-container .reading-tools a { color: var(--reading-muted, #51615a); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
body .intl-layout-container .reading-tools a:hover { color: var(--reading-link, #0e6458); }
body .intl-layout-container .reading-metadata { margin: 4px 0; }
body .intl-layout-container .article-region-scope { margin: 8px 0 4px; }
html:lang(ko) .intl-layout-container :is(h1, h2, h3, .sidebar-related-link, .intl-guide-card__title) {
word-break: keep-all;
overflow-wrap: anywhere;
}
html:lang(zh-TW) .intl-layout-container :is(h1, h2, h3) {
word-break: keep-all;
overflow-wrap: anywhere;
line-break: strict;
text-wrap: pretty;
letter-spacing: 0;
}

.intl-article-toc {
margin: 28px 0;
}

.comparison-table {
width: 100%;
min-width: 520px;
border-collapse: collapse;
font-size: 14.5px;
background: var(--reading-surface, #ffffff);
}

.table-wrap {
max-width: 100%;
overflow-x: auto;
scrollbar-gutter: auto !important;
-webkit-overflow-scrolling: touch;
margin: 24px 0;
border: 1px solid var(--reading-border, #dce4e0);
border-radius: 10px;
background: var(--reading-surface, #ffffff);
}

.table-wrap > table {
width: 100%;
margin: 0;
border: 0 !important;
border-collapse: collapse;
}

.comparison-table th,
.comparison-table td,
.table-wrap > table th,
.table-wrap > table td {
padding: 12px 16px;
border: 1px solid var(--reading-border, #dce4e0);
text-align: left;
}

.table-wrap > table tr > :first-child { border-left: 0; }
.table-wrap > table tr > :last-child { border-right: 0; }
.table-wrap > table thead tr:first-child > * { border-top: 0; }
.table-wrap > table tbody tr:last-child > * { border-bottom: 0; }

.comparison-table th {
background: var(--reading-soft, #f1f5f9);
font-weight: 700;
color: var(--reading-text, #1e293b);
}

.decision-box,
.official-source-note {
margin: 24px 0;
padding: 18px 20px;
border: 0;
border-left: 4px solid var(--article-accent);
border-radius: 0;
background: var(--reading-soft, #f8fafc);
}

.decision-box strong {
color: var(--article-accent-dark);
}
.article-source-details { margin: 28px 0; padding-top: 16px; border-top: 1px solid var(--reading-border, #cbd5e1); font-size: .9rem; color: var(--reading-muted, #526176); }
.article-source-details summary { cursor: pointer; min-height: 44px; font-weight: 600; }
.article-source-details a { overflow-wrap: anywhere; }

.number-note,
.small {
font-size: 0.88rem;
color: var(--cocoon-muted);
}

.intl-layout-container > .main-card > .author-box {
display: block;
margin-top: 48px;
}

.intl-layout-container > .main-card > .author-box p + p {
margin-top: 6px;
}

.article-footer {
margin-top: 28px;
padding-top: 20px;
border-top: 1px solid var(--cocoon-border);
font-size: 0.88rem;
color: var(--cocoon-muted);
}

.article-footer a,
.intl-sidebar-policy a {
color: var(--cocoon-link);
text-decoration: none;
}

.article-footer a:hover,
.intl-sidebar-policy a:hover {
text-decoration: underline;
}


.intl-article-hub .intl-hub-intro {
margin: 0 0 28px;
padding: 0;
border: 0;
border-radius: 0;
background: transparent;
font-size: 15px;
}

.intl-article-hub .related-links-section {
margin: 34px 0 0;
}

.intl-article-hub .related-links-section h2 {
margin-top: 0;
}

.intl-article-hub .related-links-section ul {
display: grid;
grid-template-columns: repeat(2, minmax(0, 1fr));
gap: 12px;
}

.intl-article-hub .related-links-section ul {
list-style: none;
padding-left: 0;
margin-bottom: 0;
}

.intl-article-hub .related-links-section li {
margin: 0;
}

.intl-article-hub .related-links-section a {
display: flex;
align-items: center;
min-height: 68px;
padding: 14px 16px;
border: 1px solid var(--reading-border, #dbe2ea);
border-radius: 8px;
background: var(--reading-surface, #ffffff);
color: var(--reading-link, #0f4c81);
font-weight: 700;
line-height: 1.55;
text-decoration: none !important;
box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s;
text-wrap: pretty;
}

.intl-article-hub .related-links-section a:hover {
border-color: var(--reading-border, #94a3b8);
box-shadow: 0 5px 14px rgba(15, 23, 42, 0.08);
transform: translateY(-1px);
}

@media (max-width: 680px) {
.intl-article-hub .related-links-section ul {
grid-template-columns: 1fr;
}

.intl-article-hub .related-links-section a {
min-height: 60px;
}
}

@media (max-width: 860px) {
.intl-layout-container .main-card {
width: 100%;
padding: 20px 16px;
border-radius: 10px;
}
body .intl-layout-container .content > :is(.answer-box, .editorial-answer) { padding: 16px 16px 16px 44px; }
body .intl-layout-container .content > :is(.answer-box, .editorial-answer)::before { left: 12px; top: 16px; font-size: 20px; }
body .intl-layout-container .content h2 { font-size: 1.25rem; }
body .intl-layout-container .hero h1 { font-size: 28px; }
}
`;

const LOCALE_LAYOUT = Object.freeze({
  en: {
    navigation: 'Article navigation',
    breadcrumb: 'Breadcrumb',
    primary: 'Primary navigation',
    sidebar: 'Article sidebar',
    policy: 'Editorial policy'
  },
  ko: {
    navigation: '기사 탐색',
    breadcrumb: '탐색 경로',
    primary: '주요 탐색',
    sidebar: '기사 사이드바',
    policy: '운영 및 검증 방침'
  },
  tw: {
    navigation: '文章導覽',
    breadcrumb: '導覽路徑',
    primary: '主要導覽',
    sidebar: '文章側欄',
    policy: '營運與驗證方針'
  }
});

const INTL_NAV = Object.freeze({
  en: { account: 'Account & basics', earn: 'Earn & spend', games: 'Game billing', levels: 'Levels & rewards', troubleshooting: 'Troubleshooting' },
  ko: { account: '계정·기본', earn: '적립·사용', games: '게임별 결제', levels: '등급·리워드', troubleshooting: '문제 해결' },
  tw: { account: '帳號與基本', earn: '積點與使用', games: '遊戲別課金', levels: '等級與回饋', troubleshooting: '問題排解' }
});

const INTL_NAV_SUB = Object.freeze({
  en: {
    home: 'Cost simulator',
    guides: 'Play Points guide',
    account: 'Country, eligibility, setup',
    earn: 'Purchases, coupons, credit',
    games: 'Passes & web shops',
    levels: 'Progress & weekly perks',
    troubleshooting: 'Missing points & errors'
  },
  ko: {
    home: '필요 금액 계산',
    guides: 'Play Points 가이드',
    account: '국가·계정 설정',
    earn: '결제·쿠폰·교환',
    games: '패스·웹샵 비교',
    levels: '진행도·주간 혜택',
    troubleshooting: '미반영·오류 확인'
  },
  tw: {
    home: '所需金額估算',
    guides: 'Play Points 指南',
    account: '地區與帳號設定',
    earn: '購買、優惠與兌換',
    games: '月卡與網頁商店',
    levels: '進度與每週福利',
    troubleshooting: '未入帳與錯誤確認'
  }
});

const INTL_SIDEBAR = Object.freeze({
  en: {
    calculatorHeading: 'Estimate your remaining cost',
    calculatorBody: 'Use the points still needed and the final earn rate shown for the account that will make the purchase.',
    calculatorCta: 'Open calculator',
    quickTitle: 'Levels & rewards',
    quickLinks: [
      ['/en/articles/google-play-points-levels.html', 'Levels', 'How the level system works'],
      ['/en/articles/google-play-points-platinum-diamond-cost.html', 'Platinum / Diamond', 'Plan the remaining cost'],
      ['/en/articles/google-play-points-weekly-reward.html', 'Weekly prizes', 'Eligibility and timing'],
      ['/en/articles/google-play-points-balance-history-progress.html', 'Progress', 'Balance and history']
    ],
    checkTitle: 'Before you buy',
    checkItems: [
      ['Account', 'Use the Play country and Google account that will actually make the purchase.'],
      ['Offer', 'Confirm eligible items, the offer period, and the final special earn rate shown in Google Play.'],
      ['After purchase', 'Recheck credited points and the remaining progress instead of assuming the estimate was exact.']
    ],
    tipTitle: 'Quick rule',
    tipBody: 'Page language does not change earning rules. Your Play country, account, eligible purchase, and current offer determine the conditions.',
    categoriesTitle: 'Browse guides',
    categories: [['Account & basics', 'intl-hub-account'], ['Earning & spending', 'intl-hub-earn'], ['Game billing', 'intl-hub-game-billing'], ['Levels & rewards', 'intl-hub-levels'], ['Troubleshooting', 'intl-hub-trouble']]
  },
  ko: {
    calculatorHeading: '남은 필요 금액 계산',
    calculatorBody: '실제로 결제할 계정의 남은 포인트와 Google Play에 표시된 최종 적립률을 기준으로 계산하세요.',
    calculatorCta: '계산기 열기',
    quickTitle: '등급·리워드',
    quickLinks: [
      ['/ko/articles/google-play-points-levels.html', '등급', '등급 구조 확인'],
      ['/ko/articles/google-play-points-platinum-diamond-cost.html', '플래티넘·다이아', '남은 필요 금액 계획'],
      ['/ko/articles/google-play-points-weekly-reward.html', '주간 특별 혜택', '대상과 시점 확인'],
      ['/ko/articles/google-play-points-balance-history-progress.html', '진행도', '잔액과 내역 확인']
    ],
    checkTitle: '결제 전 확인',
    checkItems: [
      ['계정', '실제로 결제할 Google 계정과 Play 국가를 기준으로 확인하세요.'],
      ['오퍼', '대상 상품, 기간, Google Play에 표시된 최종 특별 적립률을 확인하세요.'],
      ['결제 후', '예상치만 믿지 말고 실제 적립 포인트와 남은 진행도를 다시 확인하세요.']
    ],
    tipTitle: '핵심 기준',
    tipBody: '페이지 언어가 적립 규칙을 바꾸지 않습니다. Play 국가, 계정, 대상 결제, 현재 오퍼가 실제 조건을 결정합니다.',
    categoriesTitle: '가이드 찾아보기',
    categories: [['계정·기본', 'intl-hub-account'], ['적립·사용', 'intl-hub-earn'], ['게임별 결제', 'intl-hub-game-billing'], ['등급·리워드', 'intl-hub-levels'], ['문제 해결', 'intl-hub-trouble']]
  },
  tw: {
    calculatorHeading: '估算剩餘所需金額',
    calculatorBody: '請使用實際付款帳號還差的點數，以及 Google Play 顯示的最終積點率來估算。',
    calculatorCta: '開啟計算機',
    quickTitle: '等級與回饋',
    quickLinks: [
      ['/tw/articles/google-play-points-levels.html', '等級', '確認等級制度'],
      ['/tw/articles/google-play-points-platinum-diamond-cost.html', '白金級／鑽石級', '規劃剩餘所需金額'],
      ['/tw/articles/google-play-points-weekly-reward.html', '每週回饋', '確認資格與時間'],
      ['/tw/articles/google-play-points-balance-history-progress.html', '進度', '查看點數與紀錄']
    ],
    checkTitle: '購買前確認',
    checkItems: [
      ['帳號', '以實際付款的 Google 帳號與 Play 國家或地區為準。'],
      ['活動', '確認適用商品、活動期間，以及 Google Play 顯示的最終活動特別積點率。'],
      ['購買後', '請重新確認實際入帳點數與剩餘進度，不要把估算值當成保證結果。']
    ],
    tipTitle: '快速判斷',
    tipBody: '頁面語言不會改變積點規則。Play 國家或地區、帳號、適用購買與目前活動才是實際條件。',
    categoriesTitle: '瀏覽指南',
    categories: [['帳號與基本', 'intl-hub-account'], ['積點與使用', 'intl-hub-earn'], ['各遊戲課金', 'intl-hub-game-billing'], ['等級與回饋', 'intl-hub-levels'], ['問題排解', 'intl-hub-trouble']]
  }
});

function inferIntlSection(relativePath) {
  return getIntlGuideCategory(relativePath);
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
    .replace(/&(amp|lt|gt|quot|#39);/g, entity => ({
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
      '&quot;': '"',
      '&#39;': "'"
    })[entity]);
}

function markerPattern(start, end) {
  const escapePattern = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('\\s*' + escapePattern(start) + '[\\s\\S]*?' + escapePattern(end) + '\\s*', 'g');
}

function extractArticleTitle(html, relativePath) {
  const match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if (!match) throw new Error(relativePath + ': article h1 is missing');
  const rawTitle = match[1].trim();
  if (/[<>]/.test(rawTitle)) throw new Error(relativePath + ': article h1 must contain plain text');
  return decodeHtmlEntities(rawTitle.replace(/\s+/g, ' '));
}

function findMainBlock(html, relativePath) {
  const matches = [...html.matchAll(/<main\b[^>]*class=["'][^"']*\bmain-card\b[^"']*["'][^>]*>/gi)];
  if (matches.length !== 1) {
    throw new Error(relativePath + ': expected exactly one main-card, found ' + matches.length);
  }
  const start = matches[0].index;
  const openEnd = start + matches[0][0].length;
  const closeStart = html.indexOf('</main>', openEnd);
  if (closeStart < 0) throw new Error(relativePath + ': main-card closing tag is missing');
  return { start, end: closeStart + '</main>'.length };
}

function unwrapGeneratedLayout(html, relativePath) {
  const start = html.indexOf(LAYOUT_START);
  if (start < 0) return html;
  const endStart = html.indexOf(LAYOUT_END, start);
  if (endStart < 0) throw new Error(relativePath + ': generated layout end marker is missing');
  const end = endStart + LAYOUT_END.length;
  const generatedBlock = html.slice(start, end);
  const main = findMainBlock(generatedBlock, relativePath);
  const mainHtml = generatedBlock.slice(main.start, main.end);
  return html.slice(0, start) + mainHtml + html.slice(end).replace(/^\s*/, '');
}

function renderArticleChrome(localeKey, title, newline, options = {}) {
  const locale = LOCALES[localeKey];
  const labels = LOCALE_LAYOUT[localeKey];
  const navLabels = INTL_NAV[localeKey];
  const navSubs = INTL_NAV_SUB[localeKey];
  const isHub = options.isHub === true;
  const isPolicy = options.isPolicy === true;
  const section = options.section || 'guides';
  const homeHref = '/' + localeKey + '/';
  const guidesHref = homeHref + 'articles/';
  const policyHref = homeHref + 'author/katakata.html';
  const navClass = key => 'nav-item' + (section === key ? ' active' : '');
  return [
    CHROME_START,
    '<header class="site-header intl-article-site-header">',
    '  <div class="site-header-inner">',
    '    <a class="site-logo" href="' + homeHref + '"><span aria-hidden="true">🎮</span><span class="site-logo-text">' + escapeHtml(locale.siteName) + '</span></a>',
    '    <nav class="site-header-links" aria-label="' + escapeHtml(labels.navigation) + '">',
    '      <a href="' + guidesHref + '">' + escapeHtml(locale.blog) + '</a>',
    '      <a href="' + policyHref + '">' + escapeHtml(labels.policy) + '</a>',
    '    </nav>',
    '  </div>',
    '</header>',
    '<nav class="global-nav intl-global-nav" aria-label="' + escapeHtml(labels.primary) + '">',
    '  <div class="global-nav-inner">',
    '    <a class="' + navClass('home') + '" href="' + homeHref + '"><span>' + escapeHtml(locale.home) + '</span><span class="nav-sub">' + escapeHtml(navSubs.home) + '</span></a>',
    '    <a class="' + navClass('guides') + '" href="' + guidesHref + '"><span>' + escapeHtml(locale.blog) + '</span><span class="nav-sub">' + escapeHtml(navSubs.guides) + '</span></a>',
    '    <a class="' + navClass('account') + '" href="' + guidesHref + '#intl-hub-account"><span>' + escapeHtml(navLabels.account) + '</span><span class="nav-sub">' + escapeHtml(navSubs.account) + '</span></a>',
    '    <a class="' + navClass('earn') + '" href="' + guidesHref + '#intl-hub-earn"><span>' + escapeHtml(navLabels.earn) + '</span><span class="nav-sub">' + escapeHtml(navSubs.earn) + '</span></a>',
    '    <a class="' + navClass('games') + '" href="' + guidesHref + '#intl-hub-game-billing"><span>' + escapeHtml(navLabels.games) + '</span><span class="nav-sub">' + escapeHtml(navSubs.games) + '</span></a>',
    '    <a class="' + navClass('levels') + '" href="' + guidesHref + '#intl-hub-levels"><span>' + escapeHtml(navLabels.levels) + '</span><span class="nav-sub">' + escapeHtml(navSubs.levels) + '</span></a>',
    '    <a class="' + navClass('troubleshooting') + '" href="' + guidesHref + '#intl-hub-trouble"><span>' + escapeHtml(navLabels.troubleshooting) + '</span><span class="nav-sub">' + escapeHtml(navSubs.troubleshooting) + '</span></a>',
    '  </div>',
    '</nav>',
    '<div class="breadcrumbs-wrapper intl-article-breadcrumbs">',
    '  <nav aria-label="' + escapeHtml(labels.breadcrumb) + '">',
    '    <a href="' + homeHref + '">' + escapeHtml(locale.home) + '</a><span aria-hidden="true">&gt;</span>',
    ...(isPolicy
      ? ['    <span class="intl-breadcrumb-current">' + escapeHtml(title) + '</span>']
      : [
        '    <a href="' + guidesHref + '">' + escapeHtml(locale.blog) + '</a>' + (isHub ? '' : '<span aria-hidden="true">&gt;</span>'),
        ...(isHub ? [] : ['    <span class="intl-breadcrumb-current">' + escapeHtml(title) + '</span>'])
      ]),
    '  </nav>',
    '</div>',
    CHROME_END
  ].join(newline);
}

function renderSidebar(localeKey, newline, relatedArticles = null) {
  const locale = LOCALES[localeKey];
  const labels = LOCALE_LAYOUT[localeKey];
  const sidebar = INTL_SIDEBAR[localeKey];
  const homeHref = '/' + localeKey + '/';
  const guidesHref = homeHref + 'articles/';
  const policyHref = homeHref + 'author/katakata.html';
  const articles = Array.isArray(relatedArticles)
    ? relatedArticles
    : (Array.isArray(locale.articles) ? locale.articles.slice(0, 4) : []);
  return [
    '<aside class="sidebar-column intl-article-sidebar" aria-label="' + escapeHtml(labels.sidebar) + '">',
    '  <section class="sidebar-widget">',
    '    <h2 class="sidebar-widget-title">🧮 ' + escapeHtml(locale.siteName) + '</h2>',
    '    <div class="sidebar-widget-body">',
    '      <div class="sidebar-calc-banner">',
    '        <h4>' + escapeHtml(sidebar.calculatorHeading) + '</h4>',
    '        <p>' + escapeHtml(sidebar.calculatorBody) + '</p>',
    '        <a class="sidebar-calc-btn" href="' + homeHref + '">' + escapeHtml(sidebar.calculatorCta) + ' ➔</a>',
    '      </div>',
    '    </div>',
    '  </section>',
    '  <section class="sidebar-widget">',
    '    <h2 class="sidebar-widget-title">🎯 ' + escapeHtml(sidebar.quickTitle) + '</h2>',
    '    <div class="sidebar-widget-body">',
    '      <div class="sidebar-rank-grid">',
    ...sidebar.quickLinks.map(([href, name, detail]) => '        <a class="sidebar-rank-link" href="' + escapeHtml(href) + '"><span class="sidebar-rank-name">' + escapeHtml(name) + '</span><span class="sidebar-rank-pt">' + escapeHtml(detail) + '</span></a>'),
    '      </div>',
    '    </div>',
    '  </section>',
    '  <section class="sidebar-widget">',
    '    <h2 class="sidebar-widget-title">📅 ' + escapeHtml(sidebar.checkTitle) + '</h2>',
    '    <div class="sidebar-widget-body">',
    ...sidebar.checkItems.map(([tag, text]) => '      <div class="sidebar-event-item"><span class="sidebar-event-tag">' + escapeHtml(tag) + '</span><span>' + escapeHtml(text) + '</span></div>'),
    '    </div>',
    '  </section>',
    '  <section class="sidebar-widget">',
    '    <h2 class="sidebar-widget-title">💡 ' + escapeHtml(sidebar.tipTitle) + '</h2>',
    '    <div class="sidebar-widget-body"><div class="sidebar-tip-box">' + escapeHtml(sidebar.tipBody) + '</div></div>',
    '  </section>',
    '  <section class="sidebar-widget">',
    '    <h2 class="sidebar-widget-title">📁 ' + escapeHtml(sidebar.categoriesTitle) + '</h2>',
    '    <div class="sidebar-widget-body"><ul class="sidebar-category-list">',
    ...sidebar.categories.map(([label, anchor]) => '      <li><a href="' + guidesHref + '#' + escapeHtml(anchor) + '">' + escapeHtml(label) + '</a></li>'),
    '    </ul></div>',
    '  </section>',
    '  <section class="sidebar-widget">',
    '    <h2 class="sidebar-widget-title">🔥 ' + escapeHtml(locale.relatedTitle) + '</h2>',
    '    <div class="sidebar-widget-body">',
    '      <ul class="sidebar-article-list">',
    ...articles.map(([href, label]) => '        <li><a href="' + escapeHtml(href) + '">' + escapeHtml(label) + '</a></li>'),
    '      </ul>',
    '    </div>',
    '  </section>',
    '  <section class="sidebar-widget intl-sidebar-policy">',
    '    <h2 class="sidebar-widget-title">✍️ ' + escapeHtml(labels.policy) + '</h2>',
    '    <div class="sidebar-widget-body"><a href="' + policyHref + '">' + escapeHtml(locale.policyLabel) + '</a></div>',
    '  </section>',
    '</aside>'
  ].join(newline);
}

function renderArticleLayout(localeKey, mainHtml, newline, relatedArticles = null) {
  return [
    LAYOUT_START,
    '<div class="layout-container intl-layout-container">',
    mainHtml,
    renderSidebar(localeKey, newline, relatedArticles),
    '</div>',
    LAYOUT_END
  ].join(newline);
}

function normalizeIntlArticleStylesheets(html, newline, relativePath) {
  let next = html.replace(/\s*<link\b[^>]*href=["'][^"']*article-gift-card\.css(?:\?[^"']*)?["'][^>]*\/?>\s*/gi, newline);
  next = next.replace(/\s*<link\b[^>]*href=["'][^"']*(?:\/en\/articles\/intl-article\.css|\/articles\/intl-article\.css)(?:\?[^"']*)?["'][^>]*\/?>\s*/gi, newline);
  const shared = next.match(/<link\b[^>]*href=["'][^"']*\/articles\/article-shared\.css(?:\?[^"']*)?["'][^>]*\/?>/i);
  if (!shared) return next;
  return next.replace(shared[0], shared[0] + newline + '  <link rel="stylesheet" href="/articles/intl-article.css">');
}

function synchronizeArticle(html, localeKey, relativePath, relatedArticles = null) {
  const newline = html.includes('\r\n') ? '\r\n' : '\n';
  const styledHtml = normalizeIntlArticleStylesheets(html, newline, relativePath);
  const localAuthorHref = '/' + localeKey + '/author/katakata.html';
  const localAuthorUrl = 'https://playpoint-sim.com' + localAuthorHref;
  const localizedHtml = styledHtml
    .replace(/href=(["'])(?:(?:\.\.\/){1,2}|\/)?author\/katakata\.html\1/gi, 'href=$1' + localAuthorHref + '$1')
    .replace(/https:\/\/playpoint-sim\.com\/author\/katakata\.html/g, localAuthorUrl);
  const withoutChrome = localizedHtml.replace(markerPattern(CHROME_START, CHROME_END), newline);
  const unwrapped = unwrapGeneratedLayout(withoutChrome, relativePath);
  const title = extractArticleTitle(unwrapped, relativePath);
  const main = findMainBlock(unwrapped, relativePath);
  const mainHtml = insertIntlArticlePrompt(unwrapped.slice(main.start, main.end), localeKey, { relativePath });
  const chrome = renderArticleChrome(localeKey, title, newline, { section: inferIntlSection(relativePath) });
  const layout = renderArticleLayout(localeKey, mainHtml, newline, relatedArticles);
  const trailingHtml = unwrapped.slice(main.end).replace(/^\s*/, '');
  return unwrapped.slice(0, main.start).replace(/\s*$/, newline) + chrome + newline + layout
    + (trailingHtml ? newline + trailingHtml : '');
}

function synchronizeIntlArticleLayouts(rootDir) {
  const summary = { checked: 0, changed: 0 };
  for (const localeKey of Object.keys(LOCALE_LAYOUT)) {
    const articleDir = path.join(rootDir, localeKey, 'articles');
    if (!fs.existsSync(articleDir)) continue;
    const files = fs.readdirSync(articleDir)
      .filter(file => file.endsWith('.html') && file !== 'index.html')
      .sort();
    const catalog = files.map(file => {
      const absolutePath = path.join(articleDir, file);
      const relativePath = path.posix.join(localeKey, 'articles', file);
      const html = fs.readFileSync(absolutePath, 'utf8');
      return {
        path: relativePath,
        href: '/' + relativePath,
        label: extractArticleTitle(html, relativePath)
      };
    });
    for (const file of files) {
      const absolutePath = path.join(articleDir, file);
      const relativePath = path.posix.join(localeKey, 'articles', file);
      const before = fs.readFileSync(absolutePath, 'utf8');
      const relatedArticles = selectRelatedArticles(catalog, relativePath, 4);
      const after = synchronizeArticle(before, localeKey, relativePath, relatedArticles);
      summary.checked++;
      if (after === before) continue;
      fs.writeFileSync(absolutePath, after, 'utf8');
      summary.changed++;
    }
  }
  return summary;
}

module.exports = {
  CHROME_END,
  CHROME_START,
  INTL_LAYOUT_CSS,
  LAYOUT_END,
  LAYOUT_START,
  inferIntlSection,
  renderArticleChrome,
  renderSidebar,
  synchronizeIntlArticleLayouts
};
