'use strict';

const { LOCALES } = require('./intl-seo-content.cjs');
const { formatArticleDateTime } = require('./article-date-contract.cjs');
const { renderArticleChrome, renderSidebar } = require('./intl-article-layout.cjs');
const { ogpPathForRelativePage } = require('./generate-site-ogp-cards.cjs');

const UPDATED_AT = '2026-10-08';

const AUTHOR_CONTENT = Object.freeze({
  en: {
    title: 'About Katakata & editorial standards',
    seoTitle: 'About Katakata & Editorial Policy | Google Play Points Calculator',
    description: 'Editorial standards and calculator verification notes by Katakata: checking first-party Google Play Help docs and country rules before publishing.',
    eyebrow: 'Operator profile',
    lead: 'Katakata builds and runs the Google Play Points Calculator and edits guides on Play Points math, redemptions, regional differences, and troubleshooting. Reaching Diamond tier in September 2026 myself (nobody was more surprised than me!), I maintain these tools and weekly reward logs while actually using Play Points across mobile games and everyday apps.',
    purposeTitle: 'Make the purchase decision easier', purposeBody: 'PlayPoint brings the product, its timing, and the points calculation into one flow. A monthly pack can work well for rewards you will collect over time; a top-up may fit a deadline today. The guides help you compare those choices before you enter a spending amount.', verificationTitle: 'How guides are verified',
    verification: [
      'Google Play Help and other first-party sources are checked first.',
      'Rules that can vary by country, account, or time are described with those limits instead of being presented as universal.',
      'Calculation examples are checked against the calculator settings used on this site.',
      'When an important rule changes, the affected guide and its verification date are reviewed.'
    ],
    calculatorTitle: 'How the calculator handles inputs',
    calculatorBody: 'Values entered in the calculator are processed in your browser for the calculation and the raw input values are not sent externally. The estimate uses the points you still need and the earning condition you selected. Actual points can differ because of per-purchase rounding, tax treatment, eligible items, and the offer shown to your account; confirm the final conditions in Google Play.',
    workflowTitle: 'Checks before publication',
    workflow: [
      'Match the claim, source, and verification date against first-party information.',
      'Reproduce calculation examples in the calculator and confirm the result.',
      'Check calculation consistency, internal links, and page readability across each language version before publishing.',
      'After deployment, verify that key production pages and assets are serving the intended revision.'
    ],
    correctionsTitle: 'Corrections and updates',
    correctionsBody: 'Google Play Points benefits and rules can change. If a guide is incorrect or outdated, the page is reviewed and corrected rather than silently relying on old assumptions.',
    regionalTitle: 'Regional rule',
    regionalBody: 'The language of a page does not determine Play Points rules. Your Google Play country, account, current level, eligible purchase, and the offer shown in Google Play are the final conditions to check.',
    linksTitle: 'More about the operator',
    contact: 'Contact form',
    lab: 'KatakataLab profile',
    note: 'note profile',
    back: 'Back to guides'
  },
  ko: {
    title: '운영자 Katakata와 기사 검증 기준',
    description: 'Google Play Points 계산기와 지역별 가이드의 검증 원칙을 안내합니다. 공식 도움말 대조, 계산 재현, 수정 기준을 확인하세요.',
    eyebrow: '운영자 프로필',
    lead: 'Katakata는 Google Play Points 계산기를 직접 개발·운영하며 적립 계산, 포인트 사용법, 국가별 차이, 문제 해결 가이드를 편집합니다. 2026년 9월 직접 다이아몬드 등급에 도달한 경험을 바탕으로(제 자신이 가장 놀랐습니다!), 실제 모바일 게임 결제와 주간 리워드 기록에 활용하면서 누구나 쉽게 다음 등급까지 필요한 금액을 가늠할 수 있도록 도구를 가꾸고 있습니다.',
    purposeTitle: '구매 결정을 더 쉽게', purposeBody: 'PlayPoint는 상품 내용, 보상 시점, 포인트 계산을 한 흐름으로 연결합니다. 앞으로 받을 보상에는 월간 상품이 맞을 수 있고 오늘 마감하는 목표에는 즉시 충전이 맞을 수 있습니다. 결제 금액을 입력하기 전에 이 차이를 비교할 수 있도록 안내합니다.', verificationTitle: '기사 검증 원칙',
    verification: [
      'Google Play 공식 도움말 등 1차 정보를 우선 확인합니다.',
      '국가·계정·시기에 따라 달라질 수 있는 조건은 공통 규칙처럼 단정하지 않습니다.',
      '계산 예시는 사이트 계산기의 입력 조건과 결과가 일치하는지 확인합니다.',
      '중요한 규칙 변경을 확인하면 관련 기사와 검증 날짜를 다시 점검합니다.'
    ],
    calculatorTitle: '계산기 입력값 처리 방식',
    calculatorBody: '계산기에 입력한 값은 계산을 위해 이 브라우저에서 처리되며 입력값 자체를 외부로 전송하지 않습니다. 필요한 포인트와 선택한 적립 조건으로 필요 금액과 예상 포인트를 계산합니다. 실제 적립은 구매별 반올림, 세금 처리, 대상 상품, 계정에 표시된 프로모션 조건에 따라 달라질 수 있으므로 최종 조건은 Google Play 화면에서 확인하세요.',
    workflowTitle: '공개 전 확인 절차',
    workflow: [
      '기사의 주장, 근거, 확인 날짜를 공식 정보와 대조합니다.',
      '계산 예시를 실제 계산기에 입력해 결과를 확인합니다.',
      '공개 전 계산 결과와 내부 링크, 각 언어 페이지 표시가 어색하지 않은지 함께 점검합니다.',
      '배포 후 주요 운영 페이지와 정적 파일이 의도한 리비전을 제공하는지 확인합니다.'
    ],
    correctionsTitle: '수정 및 업데이트',
    correctionsBody: 'Google Play Points 혜택과 조건은 변경될 수 있습니다. 잘못되었거나 오래된 내용을 확인하면 기존 가정을 그대로 두지 않고 해당 페이지를 검토해 수정합니다.',
    regionalTitle: '국가별 기준',
    regionalBody: '페이지 언어가 Play Points 규칙을 결정하지 않습니다. 실제 Google Play 국가, 계정, 현재 등급, 대상 결제, Google Play에 표시된 오퍼 조건을 최종 기준으로 확인하세요.',
    linksTitle: '운영자 관련 링크',
    contact: '문의하기',
    lab: 'KatakataLab 프로필',
    note: 'note 프로필',
    back: '가이드로 돌아가기'
  },
  tw: {
    title: '營運者 Katakata 與文章驗證標準',
    description: '說明 Google Play Points 計算器與各地區指南的查證標準：優先核對 Google 官方說明、重現計算並持續更新修正。',
    eyebrow: '營運者簡介',
    lead: 'Katakata 開發並維護 Google Play Points 計算器，同時撰寫點數計算、兌換方式、各地區規則差異與問題排解指南。自己在 2026 年 9 月實際升上鑽石級（最驚訝的其實是自己！），平時就在手遊課金與每週獎勵紀錄中實際使用這些點數，並把這個個人試算工具持續維護至今。',
    purposeTitle: '讓消費選擇更容易', purposeBody: 'PlayPoint 把商品內容、獎勵時間與點數計算放在同一條閱讀路線。能慢慢領取的獎勵可以比較月卡；今天就要達成的目標，可能需要立即儲值。指南先幫你比較這些差別，再帶入消費金額。', verificationTitle: '文章驗證原則',
    verification: [
      '優先確認 Google Play 官方說明等第一手資訊。',
      '會因國家、帳號或時間改變的條件，不會寫成所有人都相同的固定規則。',
      '計算範例會與本站計算器的輸入條件與結果互相核對。',
      '確認重要規則變更後，會重新檢查相關文章與驗證日期。'
    ],
    calculatorTitle: '計算器如何處理輸入值',
    calculatorBody: '計算器中的輸入值會在此瀏覽器中處理，不會把原始輸入值傳送到外部。系統會依尚缺點數與所選獲點條件估算所需金額與可獲得點數。實際獲點可能因每筆購買的取整、稅務處理、適用商品及帳號顯示的活動條件而不同，請以 Google Play 畫面顯示的最終條件為準。',
    workflowTitle: '發布前檢查流程',
    workflow: [
      '把文章主張、來源與確認日期和官方資訊逐一核對。',
      '將計算範例實際輸入計算器，確認結果一致。',
      '發布前逐一確認各語言版本的計算結果、站內連結與閱讀版面。',
      '部署後確認主要正式環境頁面與靜態檔案已提供預期版本。'
    ],
    correctionsTitle: '更正與更新',
    correctionsBody: 'Google Play Points 的回饋與規則可能改變。若發現文章內容錯誤或過時，會重新檢查並修正，而不是沿用舊的假設。',
    regionalTitle: '地區規則',
    regionalBody: '頁面語言不會決定 Play Points 規則。請以實際 Google Play 國家或地區、帳號、目前等級、適用購買，以及 Google Play 顯示的活動條件為最終確認基準。',
    linksTitle: '營運者相關連結',
    contact: '聯絡我們',
    lab: 'KatakataLab 個人頁',
    note: 'note 個人頁',
    back: '返回指南'
  }
});

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderList(items) {
  return '<ul>' + items.map(item => '<li>' + escapeHtml(item) + '</li>').join('') + '</ul>';
}

function renderIntlAuthorPage(localeKey, assetVersions = {}) {
  const locale = LOCALES[localeKey];
  const content = AUTHOR_CONTENT[localeKey];
  if (!locale || !content) throw new Error('Unsupported author locale: ' + localeKey);
  const canonical = `https://playpoint-sim.com/${localeKey}/author/katakata.html`;
  const articleCssVersion = assetVersions.articleCssVersion || '';
  const intlCssVersion = assetVersions.cssVersion || '';
  const chrome = renderArticleChrome(localeKey, content.title, '\n', { isPolicy: true, section: 'policy' });
  const sidebar = renderSidebar(localeKey, '\n');
  const sharedHref = '/articles/article-shared.css' + (articleCssVersion ? `?v=${articleCssVersion}` : '');
  const intlHref = '/articles/intl-article.css' + (intlCssVersion ? `?v=${intlCssVersion}` : '');
  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    name: content.title,
    url: canonical,
    dateModified: formatArticleDateTime(UPDATED_AT),
    mainEntity: {
      '@type': 'Person',
      name: 'Katakata',
      url: canonical,
      sameAs: ['https://katakatalab.com/who-is-katakata.html', 'https://note.com/cozy_snipe6552'],
      worksFor: { '@type': 'Organization', name: locale.siteName, url: `https://playpoint-sim.com/${localeKey}/` }
    }
  }, null, 2).replace(/</g, '\\u003c');

  const pageTitle = content.seoTitle || `${content.title} | ${locale.siteName}`;
  const pageDescription = content.description || content.lead;
  return `<!doctype html>
<html lang="${locale.lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="author" content="Katakata">
  <meta name="last-modified" content="${UPDATED_AT}">
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(pageDescription)}">
  <link rel="canonical" href="${canonical}">
  <link rel="alternate" hreflang="ja" href="https://playpoint-sim.com/author/katakata.html">
  <link rel="alternate" hreflang="en" href="https://playpoint-sim.com/en/author/katakata.html">
  <link rel="alternate" hreflang="ko" href="https://playpoint-sim.com/ko/author/katakata.html">
  <link rel="alternate" hreflang="zh-TW" href="https://playpoint-sim.com/tw/author/katakata.html">
  <link rel="alternate" hreflang="x-default" href="https://playpoint-sim.com/en/author/katakata.html">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${sharedHref}">
  <link rel="stylesheet" href="${intlHref}">
  <script>(function(){var d=document.documentElement,t='';d.dataset.guideJs='1';try{var s=JSON.parse(localStorage.getItem('katakata_blog_settings')||'{}');if(s&&typeof s==='object'&&!Array.isArray(s)&&!(s.version>1)&&(s.theme==='light'||s.theme==='dark'))t=s.theme;}catch(e){}d.dataset.readingTheme=t||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');})()</script>
  <script defer src="/js/reading-theme.js"></script>
  <link rel="stylesheet" href="/articles/reading-theme.css">
  <meta property="og:type" content="profile">
  <meta property="og:site_name" content="${escapeHtml(locale.siteName)}">
  <meta property="og:title" content="${escapeHtml(content.title)}">
  <meta property="og:description" content="${escapeHtml(pageDescription)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="https://playpoint-sim.com/${ogpPathForRelativePage(`${localeKey}/author/katakata.html`)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(content.title)}">
  <meta name="twitter:description" content="${escapeHtml(pageDescription)}">
  <meta name="twitter:image" content="https://playpoint-sim.com/${ogpPathForRelativePage(`${localeKey}/author/katakata.html`)}">
  <script type="application/ld+json">${schema}</script>
</head>
<body>
${chrome}
<div class="layout-container intl-layout-container">
<main class="main-card intl-policy-page">
  <header class="hero">
    <span class="hero-badge">${escapeHtml(content.eyebrow)}</span>
    <h1>${escapeHtml(content.title)}</h1>
    <p class="hero-meta">${escapeHtml(locale.lastUpdatedLabel)} ${UPDATED_AT}</p>
    <p>${escapeHtml(content.lead)}</p>
  </header>
  <article class="content">
    <section class="section"><h2>${escapeHtml(content.purposeTitle)}</h2><p>${escapeHtml(content.purposeBody)}</p></section>
    <section class="section"><h2>${escapeHtml(content.verificationTitle)}</h2>${renderList(content.verification)}</section>
    <section class="section"><h2>${escapeHtml(content.calculatorTitle)}</h2><p>${escapeHtml(content.calculatorBody)}</p></section>
    <section class="section"><h2>${escapeHtml(content.workflowTitle)}</h2><ol>${content.workflow.map(item => '<li>' + escapeHtml(item) + '</li>').join('')}</ol></section>
    <section class="section"><h2>${escapeHtml(content.correctionsTitle)}</h2><p>${escapeHtml(content.correctionsBody)}</p></section>
    <section class="section"><h2>${escapeHtml(content.regionalTitle)}</h2><div class="sidebar-tip-box">${escapeHtml(content.regionalBody)}</div></section>
    <section class="section"><h2>${escapeHtml(content.linksTitle)}</h2><ul>
      <li><a href="https://docs.google.com/forms/d/e/1FAIpQLSe0HDPLt-jfNXuiGmJ3gxlxUtgeGJ5-AM16Bz2yNw5bk3irNw/viewform" target="_blank" rel="noopener noreferrer">${escapeHtml(content.contact)}</a></li>
      <li><a href="https://katakatalab.com/who-is-katakata.html" target="_blank" rel="me noopener noreferrer">${escapeHtml(content.lab)}</a></li>
      <li><a href="https://note.com/cozy_snipe6552" target="_blank" rel="me noopener noreferrer">${escapeHtml(content.note)}</a></li>
    </ul></section>
  </article>
  <footer class="article-footer">
    <p><a href="/${localeKey}/articles/">${escapeHtml(content.back)}</a></p>
    <p><a href="${localeKey === 'en' ? '/en/privacy.html' : '/privacy.html'}">${escapeHtml(localeKey === 'en' ? 'Privacy Policy' : locale.privacyLabel)}</a> · <a href="${localeKey === 'en' ? '/en/terms.html' : '/terms.html'}">${escapeHtml(localeKey === 'en' ? 'Terms of Service' : locale.termsLabel)}</a></p>
    <p class="site-footer-trademark">${escapeHtml(locale.trademarkNotice)}</p>
  </footer>
</main>
${sidebar}
</div>
</body>
</html>\n`;
}

function getIntlAuthorPageFiles() {
  return Object.keys(AUTHOR_CONTENT).map(localeKey => `${localeKey}/author/katakata.html`);
}

function getIntlAuthorSitemapEntries() {
  return Object.keys(AUTHOR_CONTENT).map(localeKey => ({
    url: `https://playpoint-sim.com/${localeKey}/author/katakata.html`,
    lastmod: UPDATED_AT
  }));
}

function writeIntlAuthorPages(rootDir, assetVersions, writeFile) {
  for (const localeKey of Object.keys(AUTHOR_CONTENT)) {
    writeFile(rootDir, `${localeKey}/author/katakata.html`, renderIntlAuthorPage(localeKey, assetVersions));
  }
}

module.exports = {
  AUTHOR_CONTENT,
  getIntlAuthorPageFiles,
  getIntlAuthorSitemapEntries,
  renderIntlAuthorPage,
  writeIntlAuthorPages
};
