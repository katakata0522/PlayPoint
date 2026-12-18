'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');
const { loadConfigs } = require('./helpers/playpoint-calculator-test-context.cjs');

// 仮の設定ではなく、本番と同じconfig.jsとregion-expansion-config.jsの6地域分を使う。
const REGION_CONFIGS = loadConfigs(true);
const REGION_KEYS = ['JP', 'US', 'KR', 'TW', 'HK', 'IN'];

async function loadResultView() {
  const source = read('js/calculator-result-view.js');
  const dataUrl = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
  return import(dataUrl);
}

function jpConfig() {
  return REGION_CONFIGS.JP;
}

function stripHtmlTags(html) {
  let out = '';
  let inTag = false;
  for (const ch of String(html || '')) {
    if (ch === '<') inTag = true;
    else if (ch === '>') inTag = false;
    else if (!inTag) out += ch;
  }
  return out;
}

// 画面と同じく、数字の要素へ地域の区切りで最終値を入れてから文字列にする。
function visibleText(html, config) {
  const hydrated = String(html || '')
    .replace(/data-value="([\d.]+)">0</g, (match, value) => `>${Number(value).toLocaleString(config.lang)}<`);
  return stripHtmlTags(hydrated)
    .replace(/\s+/g, ' ')
    .trim();
}

test('必要課金額は主役の数字として出し、単位の円は数字と別要素にする', async () => {
  const { renderCurrencyAmount, renderMainResult } = await loadResultView();
  const amount = renderCurrencyAmount(75000, jpConfig());
  assert.match(amount, /class="[^"]*result-amount__value[^"]*"/);
  assert.match(amount, /class="[^"]*result-amount__unit[^"]*"/);
  assert.match(amount, />円</);
  assert.doesNotMatch(amount, /75000<\/span> 円/);

  const { resultContent } = renderMainResult({
    config: jpConfig(),
    neededPoints: 750,
    totalAmountNeeded: 75000,
    remainingMonths: 4,
    remainingDays: 120,
    finalRate: 1,
    rateSourceLabel: '',
    comparison: null
  });

  assert.match(resultContent, /class="result-hero"/);
  assert.match(resultContent, /class="result-hero__amount"/);
  assert.match(resultContent, /data-value="75000"/);
  assert.match(resultContent, /data-value="750"/);
  assert.match(resultContent, /class="result-hero__pace"/);
  assert.match(resultContent, /data-value="18750"/);
  assert.match(resultContent, /data-value="625"/);
});

test('逆算の獲得ポイントも同じ金額コンポーネントで主役にする', async () => {
  const { renderReverseResult } = await loadResultView();
  const html = renderReverseResult({
    config: jpConfig(),
    earnedPoints: 125,
    finalRate: 1.25,
    rateSourceLabel: ''
  });
  assert.match(html, /class="result-hero"/);
  assert.match(html, /data-value="125"/);
  assert.match(html, /result-amount__value/);
  assert.match(html, /result-amount__unit/);
});

test('計算前の空結果カードと閉じた詳細の空洞をCSSで潰す', () => {
  const css = read('style.css');
  assert.match(css, /#mainMode>\.section:has\(>#result\):not\(:has\(\.has-result\)\)/);
  assert.match(css, /\.result:not\(\.has-result\)\s*\{[^}]*display:\s*none/);
  assert.match(css, /--result-amount-color:/);
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /\.result-hero__amount[\s\S]*?\.result-amount__value\s*\{[^}]*font-size:/);
  assert.match(css, /\.result-amount__unit\s*\{[^}]*color:/);
  assert.doesNotMatch(css, /\.result b \{[\r\n]+color: var\(--link-hover-color\);[\r\n]+\}/);
});

test('日本語見出しは単語の途中で折らず、説明文の途中改行を置かない', () => {
  const css = read('style.css');
  const html = read('index.html');
  const description = html.match(/<!-- DESCRIPTION_SECTION_START -->([\s\S]*?)<!-- DESCRIPTION_SECTION_END -->/)?.[1] || '';
  const articles = html.match(/<!-- ARTICLE_DRAWER_START -->([\s\S]*?)<!-- ARTICLE_DRAWER_END -->/)?.[1] || '';

  assert.match(css, /h1,[\r\n]+\.lp-hero h1,[\r\n]+\.article-link-title,[\r\n]+\.home-rank-hint \{[\r\n]+word-break: keep-all;[\r\n]+overflow-wrap: break-word;[\r\n]+line-break: strict;[\r\n]+\}/);
  assert.doesNotMatch(css, /h1 \{[\r\n]+font-size: 1\.38em;[\r\n]+line-height: 1\.35;[\r\n]+overflow-wrap: anywhere;[\r\n]+\}/);
  const intro = description.match(/<p class="home-description-lead">([\s\S]*?)<\/p>/)?.[1] || '';
  assert.ok(intro.trim(), '機能説明の導入文が存在すること');
  assert.doesNotMatch(intro, /<br\b/i, '導入文を任意の途中位置で強制改行しないこと');
  assert.match(articles, /ダイヤモンドに<wbr>なるには？/);
  assert.match(articles, /クエストって何？<wbr>どう達成する？/);
  assert.match(articles, /貯まったポイント、<wbr>何に使う？/);
  assert.match(articles, /Google Play<wbr> 大感謝祭2026/);
  assert.match(articles, /クイズの答え・<wbr>宝箱・景品応募/);
});

test('早見表は数字と円を分けず、狭い画面では表の中だけ横スクロールする', () => {
  const css = read('style.css');
  assert.doesNotMatch(css, /\.lp-comparison-table th,[\r\n]+\.lp-comparison-table td \{[^{}]*overflow-wrap: anywhere;/);
  assert.match(css, /\.lp-comparison-table th,[\r\n]+\.lp-comparison-table td \{[^{}]*white-space: nowrap;/);
  assert.doesNotMatch(css, /\.lp-comparison-table \{[\r\n]+min-width: 0 !important;/);
  assert.match(css, /\.lp-table-wrap \{[^{}]*overflow-x: auto;/);
});

test('英語計算結果はApprox.とUSDの空白および1 month単複数を正しく保つ', async () => {
  const { renderMainResult, renderCurrencyAmount } = await loadResultView();
  const enConfig = REGION_CONFIGS.US;
  assert.equal(enConfig.currencyPosition, undefined, '本番の米国設定に通貨位置の項目がない状態で検査する');
  const strip = stripHtmlTags;
  const single = renderMainResult({
    config: enConfig,
    neededPoints: 100,
    totalAmountNeeded: 100,
    remainingMonths: 1,
    remainingDays: 27,
    finalRate: 1,
    rateSourceLabel: '',
    comparison: null
  });
  const singleText = strip(single.resultContent) + '\n' + strip(single.resultDetailsContent);
  assert.match(singleText, /Approx\. 0 USD/);
  assert.match(single.resultContent, /<span class="result-hero__approx">Approx\.<\/span> <span class="result-amount result-amount--spaced">/);
  assert.match(single.resultContent, /0<\/span> <span class="result-amount__unit">USD<\/span>/);
  assert.doesNotMatch(renderMainResult({ config: jpConfig(), neededPoints: 100, totalAmountNeeded: 10000, remainingMonths: 1, remainingDays: 27, finalRate: 1, rateSourceLabel: '', comparison: null }).resultContent, /result-amount--spaced/);
  assert.doesNotMatch(renderCurrencyAmount(100, { currencySymbol: 'NT$' }), /result-amount--spaced/);
  assert.match(read('style.css'), /\.result-amount--spaced\s*\{\s*display:\s*inline;\s*white-space:\s*nowrap;/);
  assert.match(singleText, /Monthly average \(1 month\)/);
  assert.doesNotMatch(singleText, /1months|1 months/);
  assert.match(singleText, /remaining 1 month through/);

  const multi = renderMainResult({
    config: enConfig,
    neededPoints: 300,
    totalAmountNeeded: 300,
    remainingMonths: 3,
    remainingDays: 90,
    finalRate: 1,
    rateSourceLabel: '',
    comparison: null
  });
  const multiText = strip(multi.resultContent) + '\n' + strip(multi.resultDetailsContent);
  assert.match(multiText, /Monthly average \(3 months\)/);
  assert.match(multiText, /remaining 3 months through/);
});

// 6地域の本番設定で、利用者に見える主な文字列を固定する。
// 通貨の位置・空白、単数/複数、表示言語の取り違えをここで検出する。
const EXPECTED_REGION_TEXT = {
  JP: { hero: '約1,000円', one: '月平均目安 (1ヶ月) 約 1,000円/月', other: '月平均目安 (3ヶ月) 約 334円/月', free: '約0円' },
  US: { hero: 'Approx. 1,000 USD', one: 'Monthly average (1 month) Approx. 1,000 USD/month', other: 'Monthly average (3 months) Approx. 334 USD/month', free: 'Approx. 0 USD' },
  KR: { hero: '약₩1,000', one: '월 평균 기준 (1개월) 약 ₩1,000/월', other: '월 평균 기준 (3개월) 약 ₩334/월', free: '약₩0' },
  TW: { hero: '約NT$1,000', one: '月平均參考 (1個月) 約 NT$1,000/月', other: '月平均參考 (3個月) 約 NT$334/月', free: '約NT$0' },
  HK: { hero: '約HK$1,000', one: '月平均參考 (1個月) 約 HK$1,000/月', other: '月平均參考 (3個月) 約 HK$334/月', free: '約HK$0' },
  IN: { hero: 'Approx. ₹1,000', one: 'Monthly average (1 month) Approx. ₹1,000/month', other: 'Monthly average (3 months) Approx. ₹334/month', free: 'Approx. ₹0' }
};

function renderRegion(view, config, overrides = {}) {
  return view.renderMainResult({
    config,
    neededPoints: 100,
    totalAmountNeeded: 1000,
    remainingMonths: 3,
    remainingDays: 90,
    finalRate: 1,
    rateSourceLabel: '',
    comparison: { baseAmount: 1200, selectedAmount: 1000, savedAmount: 200 },
    ...overrides
  });
}

test('6地域の本番設定で計算結果の表示文字列が固定値と一致する', async () => {
  const view = await loadResultView();
  for (const key of REGION_KEYS) {
    const config = REGION_CONFIGS[key];
    const expected = EXPECTED_REGION_TEXT[key];
    const single = renderRegion(view, config, { remainingMonths: 1, remainingDays: 27 });
    const multi = renderRegion(view, config);
    const free = renderRegion(view, config, { neededPoints: 0, totalAmountNeeded: 0, comparison: null });
    const singleHero = visibleText(single.resultContent.match(/<p class="result-hero__amount">[\s\S]*?<\/p>/)?.[0], config);

    assert.equal(singleHero, expected.hero, `${key} hero`);
    assert.ok(visibleText(single.resultDetailsContent, config).includes(expected.one), `${key} 1か月: ${visibleText(single.resultDetailsContent, config)}`);
    assert.ok(visibleText(multi.resultDetailsContent, config).includes(expected.other), `${key} 3か月: ${visibleText(multi.resultDetailsContent, config)}`);
    assert.ok(visibleText(free.resultContent, config).includes(expected.free), `${key} 0円通常表示`);
    assert.ok(visibleText(free.resultContent, config).includes('0pt'), `${key} 0pt表示`);
    assert.doesNotMatch(free.resultContent, /result-free-clear|🎉/);
  }
  // 英語の注記は1か月だけ単数形の文言へ切り替え、インドは自国の条件を書いた注記を保つ。
  const usOne = visibleText(renderRegion(view, REGION_CONFIGS.US, { remainingMonths: 1 }).resultDetailsContent, REGION_CONFIGS.US);
  assert.match(usOne, /remaining 1 month through/);
  assert.doesNotMatch(usOne, /1 months/);
  const inOne = visibleText(renderRegion(view, REGION_CONFIGS.IN, { remainingMonths: 1 }).resultDetailsContent, REGION_CONFIGS.IN);
  assert.match(inOne, /India Play Points conditions/);
});

test('表示処理が使う文言は6地域すべての設定に揃い、海外画面に日本語が混ざらない', async () => {
  const view = await loadResultView();
  const source = read('js/calculator-result-view.js');
  const requiredKeys = new Set([...source.matchAll(/texts\.(\w+)/g)].map(match => match[1]));
  // 単数形は任意（持たない言語は複数形の文言を使う）なので、必須なのは基本形だけ。
  requiredKeys.add('resultLabelMonths');
  requiredKeys.add('calculationNote');
  assert.ok(requiredKeys.size >= 20, `抽出した文言キーが少なすぎる: ${requiredKeys.size}`);
  const codeWithoutComments = source.replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/[\u3040-\u30ff]/.test(codeWithoutComments), '表示処理に日本語の予備文言を埋め込まない');

  for (const key of REGION_KEYS) {
    const texts = REGION_CONFIGS[key].uiText;
    for (const textKey of requiredKeys) {
      assert.equal(typeof texts[textKey], 'string', `${key}.uiText.${textKey} がない`);
      assert.ok(texts[textKey].trim(), `${key}.uiText.${textKey} が空`);
    }
    if (key === 'JP') continue;
    const config = REGION_CONFIGS[key];
    const outputs = [
      renderRegion(view, config, { remainingMonths: 1 }),
      renderRegion(view, config, { comparison: { baseAmount: 1000, selectedAmount: 1000, savedAmount: 0 } }),
      renderRegion(view, config, { neededPoints: 0, totalAmountNeeded: 0, comparison: null })
    ].map(result => result.resultContent + result.resultDetailsContent);
    outputs.push(view.renderReverseResult({ config, earnedPoints: 12, finalRate: 1.2, rateSourceLabel: '' }));
    for (const html of outputs) {
      assert.doesNotMatch(html, /[\u3040-\u30ff]/, `${key} の結果に日本語のかなが混ざっている`);
      if (key === 'US' || key === 'IN') assert.doesNotMatch(html, /[\u3000-\u9fff\uac00-\ud7af]/, `${key} の結果にCJK文字が混ざっている`);
    }
  }
});
