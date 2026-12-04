'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

async function loadResultView() {
  const source = read('js/calculator-result-view.js');
  const dataUrl = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
  return import(dataUrl);
}

function jpConfig(overrides = {}) {
  return {
    currencyPosition: 'suffix',
    currencySymbol: '円',
    rateUnit: '100円',
    uiText: {
      calculationNote: '残り{months}か月の目安です。',
      resultLabelNeededPoints: '目標までの必要ポイント',
      resultLabelTotalYen: '合計の必要課金額目安',
      resultLabelMonthlyYen: '月平均目安',
      resultLabelDailyYen: '1日あたり目安',
      resultLabelMonths: 'か月',
      resultLabelRate: '適用獲得率',
      resultLabelEarnedPoints: '獲得ポイント目安',
      resultDetailsSummary: '計算の詳細を見る',
      roundingNoteWithoutPack: '購入ごとの丸めを含まない概算です。',
      roundingNoteReverse: '逆算の概算です。',
      approxLabel: '約',
      perMonth: '/月',
      perDay: '/日',
      ...overrides
    }
  };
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
  assert.match(articles, /Google Playを<wbr>お得に買うには？/);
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
  const enConfig = {
    currencySymbol: 'USD',
    rateUnit: '$1',
    uiText: {
      calculationNote: '*Pace estimate split across the remaining <b>{months} months</b> through December 31 of the current year.',
      resultLabelNeededPoints: 'Points needed for goal',
      resultLabelTotalYen: 'Estimated total spending',
      resultLabelMonthlyYen: 'Monthly average',
      resultLabelDailyYen: 'Daily average',
      resultLabelMonths: 'months',
      resultLabelRate: 'Effective rate',
      resultDetailsSummary: 'View calculation details',
      roundingNoteWithoutPack: 'Rough estimate.',
      approxLabel: 'Approx.',
      perMonth: '/month',
      perDay: '/day'
    }
  };
  const strip = html => {
    let prev;
    let next = String(html || '');
    do {
      prev = next;
      next = next.replace(/<[^>]*>?/g, '');
    } while (next !== prev);
    return next.replace(/[<>]/g, '');
  };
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
