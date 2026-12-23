'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { mapOutsideForeignTerminology } = require('./tw-terminology-contract.cjs');
const { populateStaticStatusSelects } = require('./static-calculator-layout.cjs');

const SITE_ORIGIN = 'https://playpoint-sim.com';
const REGION_CONTENT_DATE = '2026-10-08';

const REGION_PAGES = Object.freeze({
  hk: {
    source: 'tw',
    contentDate: '2026-10-13',
    hreflang: 'zh-HK',
    currency: 'HKD',
    title: 'Google Play Points 計算器（香港）｜香港等級與消費金額試算',
    description: '香港 Play Points 升級要花多少？以鉑金級 4,000 分、鑽石級 15,000 分及每 HK$7 的獲點率，估算尚欠積分與港元消費金額。',
    mainTitle: 'Google Play Points 計算器（香港）',
    siteDescription: "輸入目前等級與尚欠積分，試算香港升級所需的港元消費金額。",
    articleDrawerSection: `<!-- ARTICLE_DRAWER_START -->
    <section class="section home-secondary-section home-guides-section">
      <h2 data-lang-key="articleDrawerTitle">香港常見問題與攻略指南</h2>
      <p class="home-guides-lead">從香港 HK$7 計分規則到付款排解，按常見情況快速查閱。</p>
      <ul class="article-link-list home-rank-links" aria-label="香港版精選指南">
        <li><a class="article-link-card home-rank-card home-rank-card--diamond" href="google-play-points-guide.html"><span class="article-link-tag">香港規則</span><span class="article-link-title">HK$7 積分與<wbr>等級攻略</span><span class="home-rank-hint">銅級至鑽石級<wbr>獲點率整理</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--gold" href="google-play-payment-failed.html"><span class="article-link-tag">付款排解</span><span class="article-link-title">付款失敗與<wbr>無法計分</span><span class="home-rank-hint">檢查扣款與<wbr>常見錯誤原因</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--platinum" href="google-play-balance-uses.html"><span class="article-link-tag">餘額用法</span><span class="article-link-title">Play 餘額<wbr>適用項目</span><span class="home-rank-hint">合併付款與<wbr>上限說明</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--silver" href="octopus-alipay-google-play-points.html"><span class="article-link-tag">儲值方式</span><span class="article-link-title">八達通／<wbr>AlipayHK</span><span class="home-rank-hint">香港付款方式<wbr>積分與比較</span></a></li>
      </ul>
      <nav class="home-guide-shortcuts" aria-label="其他香港版及相關指南">
        <a href="google-play-points-negative-balance.html">負積分餘額排解</a>
        <a href="../tw/articles/">繁體中文指南（台灣版）</a>
        <a href="../attention.html">國家／地區規則總覽（日文）</a>
      </nav>
    </section>
    <!-- ARTICLE_DRAWER_END -->`,
    factNote: `<div class="region-fact-note" role="note" aria-label="香港 Play Points 官方條件"><p><strong>香港版：</strong>基本獲點率以每 HK$7 計算。香港目前有銅級、銀級、金級、鉑金級、鑽石級五個等級。鉑金級需要一年度內賺取 4,000 分，鑽石級需要 15,000 分；升級看的是年度積分進度，不是兌換後剩下的積分餘額。</p><p><strong>升級要花多少？</strong>例如剛達到金級、年度進度為 1,000 分，升至鉑金級尚欠 3,000 分。按金級每 HK$7 賺 1.5 分計算，約需 HK$14,000。若剛達到鉑金級、年度進度為 4,000 分，升至鑽石級尚欠 11,000 分，按每 HK$7 賺 1.75 分計算，約需 HK$44,000。</p><p>以上是維持該基本獲點率、不計活動或獎賞的合資格消費試算（香港無消費稅）；Google 會按每宗交易四捨五入。你的年度進度通常不會剛好停在門檻，將 Play Points 畫面顯示的尚欠分數填入下方，會更貼近自己的情況。</p><p><a href="google-play-points-guide.html">香港版 Play Points 完整等級、HK$7 計分與獎賞攻略</a> · <a href="https://support.google.com/googleplay/answer/9080348?co=GENIE.CountryCode%3DHK&hl=zh-HK" target="_blank" rel="noopener noreferrer">香港官方等級與獲點率</a> · <a href="https://support.google.com/googleplay/answer/9077192?co=GENIE.CountryCode%3DHK&hl=zh-HK" target="_blank" rel="noopener noreferrer">年度進度、兌換與獲點計算方式</a></p></div>`
  },
  in: {
    source: 'en',
    contentDate: '2026-10-13',
    hreflang: 'en-IN',
    currency: 'INR',
    title: 'Google Play Points Calculator for India | INR level-up estimate',
    description: 'Calculate Play Points earned from Indian rupee spending and the INR needed to level up. Bronze earns 1 point per ₹5 spent; reward redemption values are separate.',
    mainTitle: 'Google Play Points Calculator — India',
    siteDescription: 'Select your current and target levels and enter the points needed to estimate spending in Indian rupees.',
    articleDrawerSection: `<!-- ARTICLE_DRAWER_START -->
    <section class="section home-secondary-section home-guides-section">
      <h2 data-lang-key="articleDrawerTitle">Popular India Play Points Guides</h2>
      <p class="home-guides-lead">Browse India-specific guides covering ₹5 pre-GST earn rates, UPI payments, and troubleshooting.</p>
      <ul class="article-link-list home-rank-links" aria-label="Recommended India guides">
        <li><a class="article-link-card home-rank-card home-rank-card--diamond" href="google-play-points-guide.html"><span class="article-link-tag">India rules</span><span class="article-link-title">Levels &amp; ₹5<wbr> Earn Rates</span><span class="home-rank-hint">Bronze to Platinum<wbr> &amp; pre-GST math</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--gold" href="google-play-payment-failed.html"><span class="article-link-tag">Troubleshooting</span><span class="article-link-title">Payment Failed<wbr> Fixes</span><span class="home-rank-hint">Missing points &amp;<wbr> declined charges</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--platinum" href="google-play-balance-uses.html"><span class="article-link-tag">Play balance</span><span class="article-link-title">Google Play<wbr> Balance Uses</span><span class="home-rank-hint">What you can buy<wbr> &amp; split payments</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--silver" href="upi-google-play-points.html"><span class="article-link-tag">UPI &amp; billing</span><span class="article-link-title">UPI &amp; Play<wbr> Points</span><span class="home-rank-hint">Autopay, cards &amp;<wbr> GST impact</span></a></li>
      </ul>
      <nav class="home-guide-shortcuts" aria-label="More India and related guides">
        <a href="google-play-points-negative-balance.html">Negative balance fixes</a>
        <a href="../en/articles/">U.S. English guides</a>
        <a href="../attention.html">Country &amp; Region Guide (Japanese)</a>
      </nav>
    </section>
    <!-- ARTICLE_DRAWER_END -->`,
    factNote: `<div class="region-fact-note" role="note" aria-label="India Play Points official conditions"><p><strong>India edition:</strong> Bronze earns 1 point per ₹5 of eligible pre-GST spending; ₹5 is the earning unit, not the rupee cash value of a point. Google currently lists Bronze, Silver, Gold, and Platinum for India, with Platinum starting at 4,000 points.</p><p>For example, ₹500 of eligible pre-GST spending earns about 100 points at Bronze; to value points you already have, compare the reward and required points in your Play Points Use tab. Points cannot be converted to cash.</p><p><a href="google-play-points-guide.html">Read the India Play Points Levels &amp; ₹5 Earning Guide (Bronze–Platinum)</a> · <a href="https://support.google.com/googleplay/answer/9080348?co=GENIE.CountryCode%3DIN&hl=en-IN" target="_blank" rel="noopener noreferrer">Check the official Google Play India level and earn-rate table</a> · <a href="https://support.google.com/googleplay/answer/9077192?co=GENIE.CountryCode%3DIN&hl=en-IN" target="_blank" rel="noopener noreferrer">India earning and redemption rules</a></p></div>`
  }
});

function replaceMetaContent(html, selector, value) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return html.replace(new RegExp(`(<meta ${escaped} content=")[^"]*(">)`), `$1${value}$2`);
}

function stripVisitorThanks(html) {
  return html.replace(/\n\s*<div class="visitor-thanks"[\s\S]*?<\/div>\s*\n/, '\n');
}

function deactivatePrimaryRegion(html, region) {
  const pattern = new RegExp(`(<button\\b(?=[^>]*\\bdata-region=["']${region}["'])[^>]*?)\\s+class=["']active["']([^>]*>)`, 'i');
  return html.replace(pattern, '$1$2');
}

function labelFallbackGameLink(html, href, text) {
  const pattern = /<a\b(?=[^>]*\bdata-lang-key=["']linkGames["'])[^>]*>[\s\S]*?<\/a>/i;
  return html.replace(pattern, `<a href="${href}" data-lang-key="linkGames">${text}</a>`);
}

function ensureTopHreflang(html) {
  let next = html
    .replace(/\s*<link rel="alternate" hreflang="zh-HK"[^>]*>\s*/g, '\n')
    .replace(/\s*<link rel="alternate" hreflang="en-IN"[^>]*>\s*/g, '\n');
  const insertion = `    <link rel="alternate" hreflang="zh-HK" href="${SITE_ORIGIN}/hk/">\n    <link rel="alternate" hreflang="en-IN" href="${SITE_ORIGIN}/in/">\n`;
  if (!next.includes('hreflang="x-default"')) {
    throw new Error('Top page is missing x-default hreflang anchor.');
  }
  return next.replace(/\s*(<link rel="alternate" hreflang="x-default")/, `\n${insertion}    $1`);
}

function replaceContentDate(html, contentDate = REGION_CONTENT_DATE) {
  return html
    .replace(/(<meta name="last-modified" content=")\d{4}-\d{2}-\d{2}(">)/, `$1${contentDate}$2`)
    .replace(/(<meta property="article:modified_time" content=")\d{4}-\d{2}-\d{2}T[^\"]*(">)/, `$1${contentDate}T00:00:00+09:00$2`)
    .replace(/("dateModified": ")\d{4}-\d{2}-\d{2}(")/g, `$1${contentDate}$2`)
    .replace(/((?:Last Updated|Content updated):\s*)\d{4}-\d{2}-\d{2}/g, `$1${contentDate}`)
    .replace(/((?:最後更新|內容更新)[:：]\s*)\d{4}-\d{2}-\d{2}/g, `$1${contentDate}`);
}

// 香港・インドは既存の同言語プロフィール・法務ページを参照し、遷移先言語を可視化する。
function labelFallbackLinks(html, targets, marker) {
  return html.replace(/<a\b([^>]*?\bhref=(["'])([^"']+)\2[^>]*)>([\s\S]*?)<\/a>/gi,
    (full, attributes, _quote, href, content) => {
      if (!targets.has(href) || content.includes(marker)) return full;
      return `<a${attributes}>${content}${marker}</a>`;
    });
}

function labelFallbackAuthorLinks(html, sourceLocale, marker) {
  return labelFallbackLinks(html, new Set([`/${sourceLocale}/author/katakata.html`]), marker);
}

function labelFallbackLegalLinks(html, sourceLocale, marker) {
  return labelFallbackLinks(
    html,
    new Set([`/${sourceLocale}/privacy.html`, `/${sourceLocale}/terms.html`]),
    marker
  );
}

function buildHongKongPage(source) {
  const config = REGION_PAGES.hk;
  let html = stripVisitorThanks(source);
  html = html.replace('<html lang="zh-TW">', '<html lang="zh-HK">');
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${config.title}</title>`);
  html = replaceMetaContent(html, 'name="description"', config.description);
  html = replaceMetaContent(html, 'property="og:title"', config.title);
  html = replaceMetaContent(html, 'property="og:description"', config.description);
  html = replaceMetaContent(html, 'property="og:site_name"', 'Google Play Points 計算器（香港）');
  html = replaceMetaContent(html, 'property="og:locale"', 'zh_HK');
  html = replaceMetaContent(html, 'property="og:image"', `${SITE_ORIGIN}/images/ogp/pages/hk-home.jpg`);
  html = replaceMetaContent(html, 'name="twitter:image"', `${SITE_ORIGIN}/images/ogp/pages/hk-home.jpg`);
  html = replaceMetaContent(html, 'property="og:image:type"', 'image/jpeg');
  html = replaceMetaContent(html, 'property="og:image:alt"', 'Google Play Points 計算器（香港） OGP 圖片');
  html = replaceMetaContent(html, 'name="twitter:image:alt"', 'Google Play Points 計算器（香港） OGP 圖片');
  html = replaceMetaContent(html, 'name="twitter:title"', config.title);
  html = replaceMetaContent(html, 'name="twitter:description"', config.description);
  html = html.replace(/("@type": "SoftwareApplication",[\s\S]*?"description": ")[^"]*(")/, `$1${config.description}$2`);
  html = html.replaceAll(`${SITE_ORIGIN}/tw/`, `${SITE_ORIGIN}/hk/`);
  html = html.replaceAll(`${SITE_ORIGIN}/hk/feed.xml`, `${SITE_ORIGIN}/tw/feed.xml`);
  html = html.replaceAll(`${SITE_ORIGIN}/hk/atom.xml`, `${SITE_ORIGIN}/tw/atom.xml`);
  html = html.replaceAll(`${SITE_ORIGIN}/hk/author/katakata.html`, `${SITE_ORIGIN}/tw/author/katakata.html`);
  html = html.replaceAll(`${SITE_ORIGIN}/hk/articles/`, `${SITE_ORIGIN}/tw/articles/`);
  html = html.replace(/"href_matches": "\/tw\/status\/\*"/g, '"href_matches": "/hk/google-play-points-guide.html"');
  html = html.replace(/"priceCurrency": "TWD"/g, '"priceCurrency": "HKD"');
  html = html.replace(/"inLanguage": "zh-TW"/g, '"inLanguage": "zh-HK"');
  html = deactivatePrimaryRegion(html, 'TW');
  html = html.replace('href="./articles/" data-lang-key="linkArticles"', 'href="../tw/articles/" data-lang-key="linkArticles"');
  html = labelFallbackGameLink(html, '../tw/games/', '遊戲計算（台灣規則，非香港）');
  html = labelFallbackAuthorLinks(html, 'tw', '（台灣版）');
  html = labelFallbackLegalLinks(html, 'tw', '（台灣版）');
  html = html.replace('href="/tw/articles/google-play-points-basics.html" data-lang-key="linkAbout"', 'href="google-play-points-guide.html" data-lang-key="linkAbout"');
  html = html.replace('什麼是 Play Points？', '甚麼是 Play Points？');
  html = html.replace(/(<h1 id="main-title"[^>]*>)[\s\S]*?(<\/h1>)/, `$1${config.mainTitle}$2`);
  html = html.replace(/(<p id="site-description"[^>]*>)[\s\S]*?(<\/p>)/, `$1${config.siteDescription}$2`);
  // HK$14などの金額を置換文字列の$1として解釈させず、そのまま挿入する。
  html = html.replace(/(<footer class="page-footer">)/, (_match, footer) => `${config.factNote}\n\n${footer}`);
  html = html.replace(/每 NT\$30 (?:獲得點數|回饋率|積點率)（(?:自動帶入，可修改|直接輸入)）/g, '每 HK$7 賺取積分（自動帶入，可修改）');
  html = html.replace(
    /計算[器機]會比較 Google Play 顯示的活動特別[獲積]點率與基本[獲積]點率，採用較高者；不會把目前等級的基本[獲積]點率再乘上活動數字。適用商品、上限與啟用條件請以 Google Play 為準。/g,
    '本頁使用香港的等級與基本獲點率。若 Google Play 顯示活動特別獲點率，系統會與基本獲點率比較並採用較高者；資格、上限及啟用條件請以 Google Play 為準。'
  );
  html = html.replace('placeholder="例如：1500" inputmode="decimal" data-lang-placeholder="amountYenPlaceholder"', 'placeholder="例如：350" inputmode="decimal" data-lang-placeholder="amountYenPlaceholder"');
  html = html.replace(/活動特別[獲積]點率（例：每 NT\$30 3 點）/g, '活動特別獲點率（例：每 HK$7 3 分）');
  html = html.replace(/調整[積獲]點率與活動（選填）/g, '調整獲點率與活動（選填）');
  html = html.replace(/消費金額 \(NT\$\)/g, '消費金額（HK$）');
  html = html.replace(/依消費算點數/g, '依消費算積分');
  html = html.replace(/距離目標所需點數/g, '距離目標尚欠積分');
  html = html.replace(/輸入 Google Play 顯示的距離目標等級尚需點數，不是可兌換的點數餘額。已達標時可輸入 0。/g, '輸入 Google Play 顯示的距離目標等級尚欠積分，並非可兌換的積分餘額。已達標時可輸入 0。');
  html = html.replace(/每 NT\$30 累積 2 點，1,728 點需要消費 NT\$25,920。/g, '每 HK$7 賺取 2 分，1,728 分需要消費 HK$6,048。');
  html = html.replace(/每週獎勵紀錄/g, '每週獎賞紀錄');
  html = html.replace(/每週獎勵/g, '每週獎賞');
  html = html.replace(/週五獎勵提醒/g, '週五獎賞提醒');
  html = html.replace(/指定稅前適用金額（選填）/g, '指定合資格消費金額（選填）');
  html = html.replace(/稅前點數適用金額/g, '合資格積分計算金額');
  html = html.replace(/知道稅前價格時才填寫。留空則使用上方金額估算。/g, '香港並無消費稅；如有不計分項目（例如運費或促銷抵用金），可在此輸入合資格商品金額。');
  html = html.replace(/不會自動移轉/g, '不會自動轉移');
  html = html.replace(/Google Play Points 計算機可以做什麼？/g, 'Google Play Points 計算器可以做甚麼？');
  html = html.replace(/Google Play Points 計算機/g, 'Google Play Points 計算器（香港）');
  html = html.replace(/Google Play 點數計算機/g, 'Google Play 積分計算器');
  // #79: 香港版に残存する台湾語彙「點數」を香港語彙「積分」へ統一
  html = html.replace(/計算點數/g, '計算積分');
  html = html.replace(/每月記錄的點數/g, '每月記錄的積分');
  html = html.replace(/距離目標還需要的點數/g, '距離目標尚欠積分');
  html = html.replace(/點數/g, '積分');
  html = html.replace(/社群營運之計算機與攻略指南/g, '社群營運之計算器與攻略指南');
  html = html.replace(/隱私權政策（台灣版）/g, '私隱政策（台灣版）');
  html = mapOutsideForeignTerminology(html, chunk => chunk
    .replace(/黃金級/g, '金級')
    .replace(/白金級/g, '鉑金級'));
  html = populateStaticStatusSelects(html, 'HK', { statusUp: '升級', lang: 'zh-HK' });
  html = html.replace(/<!-- ARTICLE_DRAWER_START -->[\s\S]*?<!-- ARTICLE_DRAWER_END -->/, config.articleDrawerSection);
  html = html.replace('<a href="/hk/" hreflang="zh-HK">香港 (HK)</a>', '<a href="/tw/" hreflang="zh-TW">台灣 (TW)</a>');
  html = replaceContentDate(html, config.contentDate);
  return ensureTopHreflang(html);
}

function buildIndiaPage(source) {
  const config = REGION_PAGES.in;
  let html = source;
  html = html.replace('<html lang="en">', '<html lang="en-IN">');
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${config.title}</title>`);
  html = replaceMetaContent(html, 'name="description"', config.description);
  html = replaceMetaContent(html, 'property="og:title"', config.title);
  html = replaceMetaContent(html, 'property="og:description"', config.description);
  html = replaceMetaContent(html, 'property="og:locale"', 'en_IN');
  html = replaceMetaContent(html, 'property="og:image"', `${SITE_ORIGIN}/images/ogp/pages/in-home.jpg`);
  html = replaceMetaContent(html, 'name="twitter:image"', `${SITE_ORIGIN}/images/ogp/pages/in-home.jpg`);
  html = replaceMetaContent(html, 'property="og:image:type"', 'image/jpeg');
  html = replaceMetaContent(html, 'property="og:image:alt"', 'Google Play Points Calculator India OGP Image');
  html = replaceMetaContent(html, 'name="twitter:image:alt"', 'Google Play Points Calculator India OGP Image');
  html = replaceMetaContent(html, 'name="twitter:title"', config.title);
  html = replaceMetaContent(html, 'name="twitter:description"', config.description);
  html = html.replace(/("@type": "SoftwareApplication",[\s\S]*?"description": ")[^"]*(")/, `$1${config.description}$2`);
  html = html.replaceAll(`${SITE_ORIGIN}/en/`, `${SITE_ORIGIN}/in/`);
  html = html.replaceAll(`${SITE_ORIGIN}/in/feed.xml`, `${SITE_ORIGIN}/en/feed.xml`);
  html = html.replaceAll(`${SITE_ORIGIN}/in/atom.xml`, `${SITE_ORIGIN}/en/atom.xml`);
  html = html.replaceAll(`${SITE_ORIGIN}/in/author/katakata.html`, `${SITE_ORIGIN}/en/author/katakata.html`);
  html = html.replaceAll(`${SITE_ORIGIN}/in/articles/`, `${SITE_ORIGIN}/en/articles/`);
  html = html.replace(/"href_matches": "\/en\/status\/\*"/g, '"href_matches": "/in/google-play-points-guide.html"');
  html = html.replace(/"priceCurrency": "USD"/g, '"priceCurrency": "INR"');
  html = html.replace(/"inLanguage": "en"/g, '"inLanguage": "en-IN"');
  html = deactivatePrimaryRegion(html, 'US');
  html = html.replace('href="./articles/" data-lang-key="linkArticles"', 'href="../en/articles/" data-lang-key="linkArticles"');
  html = labelFallbackGameLink(html, '../en/games/', 'Game calculators (U.S. rules, not India)');
  html = labelFallbackAuthorLinks(html, 'en', ' (English)');
  html = labelFallbackLegalLinks(html, 'en', ' (English)');
  html = html.replace('href="/en/articles/google-play-points-basics.html" data-lang-key="linkAbout"', 'href="google-play-points-guide.html" data-lang-key="linkAbout"');
  html = html.replace('Set eligible price before tax (optional)', 'Set eligible price before GST (optional)');
  html = html.replace('Eligible price before tax', 'Eligible price before GST (excluding 18% GST)');
  html = html.replace('Enter this only if you know the before-tax price. Leave blank to estimate from the amount above.', 'Indian Play Store prices include GST. Enter the pre-GST item price from your receipt if known, or leave blank for a rough estimate from the total above.');
  html = html.replace(/(<h1 id="main-title"[^>]*>)[\s\S]*?(<\/h1>)/, `$1${config.mainTitle}$2`);
  html = html.replace(/(<p id="site-description"[^>]*>)[\s\S]*?(<\/p>)/, `$1${config.siteDescription}$2`);
  html = html.replace(/(<footer class="page-footer">)/, (_match, footer) => `${config.factNote}\n\n${footer}`);
  html = html.replace('Points per $1 (auto-filled, editable)', 'Points per ₹5 (auto-filled, editable)');
  html = html.replace('Earn rate per $1 (direct entry)', 'Points per ₹5 (auto-filled, editable)');
  html = html.replace(
    /The calculator compares your base earn rate with the special earn rate shown in Google Play and uses the higher rate\. It does not multiply your level rate by the promotion number\. Confirm eligibility, caps, and activation in Google Play\./g,
    'This page uses India-specific Play Points levels and base earn rates. If Google Play shows a special promotion rate, the calculator compares it with your base rate and uses the higher one. Check eligibility, caps, and activation in Google Play.'
  );
  html = html.replace('placeholder="e.g., 50" inputmode="decimal" data-lang-placeholder="amountYenPlaceholder"', 'placeholder="e.g. 500" inputmode="decimal" data-lang-placeholder="amountYenPlaceholder"');
  html = html.replace(/Promotion special earn rate \(e\.g\. 3 pt \/ \$1\)/g, 'Promotion special earn rate (e.g. 3 pt / ₹5)');
  html = html.replace(/earn rate \(e\.g\., 2 pt \/ \$1 promo\)/g, 'earn rate (e.g., 2 pt / ₹5 promo)');
  html = html.replace(/Amount spent \(USD\)/g, 'Amount spent (INR)');
  html = html.replace(/Estimate the required spending to reach Platinum or Diamond status\./g, 'Estimate the required spending to reach Platinum status in India.');
  html = html.replace(/such as "just a little more to Platinum," "want to know if I can reach Diamond," or /g, 'such as "just a little more to Platinum" or ');
  html = populateStaticStatusSelects(html, 'IN', { statusUp: 'Level Up', lang: 'en-IN' });
  html = html.replace(/<!-- ARTICLE_DRAWER_START -->[\s\S]*?<!-- ARTICLE_DRAWER_END -->/, config.articleDrawerSection);
  html = html.replace('<a href="/in/" hreflang="en-IN">India (IN)</a>', '<a href="/en/" hreflang="en">United States (EN)</a>');
  html = replaceContentDate(html, config.contentDate);
  return ensureTopHreflang(html);
}

function writeFileIfChanged(filePath, content) {
  const normalized = content.replace(/\r\n/g, '\n');
  const current = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n') : '';
  if (current === normalized) return false;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, normalized, 'utf8');
  return true;
}

function syncTopHreflang(rootDir) {
  const files = ['index.html', 'en/index.html', 'ko/index.html', 'tw/index.html', 'hk/index.html', 'in/index.html'];
  let changed = 0;
  for (const relativePath of files) {
    const filePath = path.join(rootDir, relativePath);
    if (!fs.existsSync(filePath)) continue;
    const current = fs.readFileSync(filePath, 'utf8');
    if (writeFileIfChanged(filePath, ensureTopHreflang(current))) changed += 1;
  }
  return changed;
}

function syncRegionPages(rootDir) {
  const tw = fs.readFileSync(path.join(rootDir, 'tw', 'index.html'), 'utf8');
  const en = fs.readFileSync(path.join(rootDir, 'en', 'index.html'), 'utf8');
  const hkChanged = writeFileIfChanged(path.join(rootDir, 'hk', 'index.html'), buildHongKongPage(tw));
  const inChanged = writeFileIfChanged(path.join(rootDir, 'in', 'index.html'), buildIndiaPage(en));
  const hreflangChanged = syncTopHreflang(rootDir);
  console.log(`[region-pages] HK: ${hkChanged ? 'updated' : 'unchanged'}, IN: ${inChanged ? 'updated' : 'unchanged'}, hreflang files: ${hreflangChanged}`);
  return { hkChanged, inChanged, hreflangChanged };
}

function syncRegionSitemap(rootDir) {
  const sitemapPath = path.join(rootDir, 'sitemap.xml');
  if (!fs.existsSync(sitemapPath)) return false;
  let sitemap = fs.readFileSync(sitemapPath, 'utf8');
  for (const locale of ['hk', 'in']) {
    const url = `${SITE_ORIGIN}/${locale}/`;
    const contentDate = REGION_PAGES[locale].contentDate || REGION_CONTENT_DATE;
    const existing = new RegExp(`(<url>\\s*<loc>${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</loc>\\s*<lastmod>)[^<]+(</lastmod>[\\s\\S]*?</url>)`);
    if (existing.test(sitemap)) {
      sitemap = sitemap.replace(existing, `$1${contentDate}$2`);
    } else {
      sitemap = sitemap.replace('</urlset>', `  <url>\n    <loc>${url}</loc>\n    <lastmod>${contentDate}</lastmod>\n  </url>\n</urlset>`);
    }
  }
  return writeFileIfChanged(sitemapPath, sitemap);
}

module.exports = {
  REGION_CONTENT_DATE,
  REGION_PAGES,
  buildHongKongPage,
  buildIndiaPage,
  ensureTopHreflang,
  syncRegionPages,
  syncRegionSitemap
};
