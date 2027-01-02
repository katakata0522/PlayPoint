'use strict';

import './analytics-core.js?v=df7758e9f5';
import { CALC_PURE } from './calculator-core.js';

const REGIONS = {
  JP: {
    locale: 'ja-JP',
    currency: 'JPY',
    unit: 100,
    unitLabel: '¥100',
    precision: 0,
    statuses: [
      ['ブロンズ', 1],
      ['シルバー', 1.25],
      ['ゴールド', 1.5],
      ['プラチナ', 1.75],
      ['ダイヤモンド', 2]
    ],
    resultLabel: '必要な購入額の目安',
    rateLabel: '適用レート',
    note: '購入ごとにポイントが四捨五入されるため、実際の合計は購入の分け方や対象金額で前後します。',
    error: 'ポイント数と特別獲得率を正しく入力してください。',
    rateError: '特別獲得率は100円あたり1〜{max}ポイントの範囲で、0.1刻みで入力してください。',
    copied: '計算条件のURLをコピーしました'
  },
  US: {
    locale: 'en-US',
    currency: 'USD',
    unit: 1,
    unitLabel: '$1',
    precision: 2,
    statuses: [
      ['Bronze', 1],
      ['Silver', 1.1],
      ['Gold', 1.2],
      ['Platinum', 1.4],
      ['Diamond', 1.6]
    ],
    resultLabel: 'Estimated eligible spend',
    rateLabel: 'Applied earn rate',
    note: 'Google rounds points for each item, so the actual total can vary with item prices, taxes, and eligibility.',
    error: 'Enter valid points and a valid special earn rate.',
    rateError: 'Enter a special earn rate between 1 and {max} points per $1 (in 0.1 steps).',
    copied: 'Calculation link copied'
  },
  KR: {
    locale: 'ko-KR',
    currency: 'KRW',
    unit: 1000,
    unitLabel: '₩1,000',
    precision: 0,
    statuses: [
      ['브론즈', 1],
      ['실버', 1.1],
      ['골드', 1.3],
      ['플래티넘', 1.6],
      ['다이아몬드', 2]
    ],
    resultLabel: '예상 필요 결제액',
    rateLabel: '적용 적립률',
    note: '포인트는 구매 건별로 반올림되므로 상품 가격, 세금, 적립 대상 여부에 따라 실제 합계가 달라질 수 있습니다.',
    error: '포인트와 특별 적립률을 올바르게 입력하세요.',
    rateError: '특별 적립률은 ₩1,000당 1~{max}포인트 범위에서 0.1 단위로 입력하세요.',
    copied: '계산 조건 링크를 복사했습니다'
  },
  TW: {
    locale: 'zh-TW',
    currency: 'TWD',
    unit: 30,
    unitLabel: 'NT$30',
    precision: 0,
    statuses: [
      ['銅級', 1],
      ['銀級', 1.25],
      ['黃金級', 1.5],
      ['白金級', 1.75],
      ['鑽石級', 2]
    ],
    resultLabel: '預估所需消費金額',
    rateLabel: '套用積點率',
    note: '點數會依每筆商品價格四捨五入，因此實際結果可能因購買拆分、稅金與適用資格而不同。',
    error: '請輸入有效點數與活動特別積點率。',
    rateError: '活動特別積點率請輸入每 NT$30 1 至 {max} 點之間的數值（以 0.1 為單位）。',
    copied: '已複製計算條件連結'
  }
};

function getNumber(input, min, max) {
  if (!input || !String(input.value).trim() || (input.validity && !input.validity.valid)) return null;
  const value = CALC_PURE.parseDecimalInput(input.value);
  return Number.isFinite(value) && value >= min && value <= max ? value : null;
}

function formatMoney(value, config) {
  const numberOptions = {
    minimumFractionDigits: config.precision,
    maximumFractionDigits: config.precision
  };
  if (config.currency === 'TWD') {
    return 'NT$' + new Intl.NumberFormat(config.locale, numberOptions).format(value);
  }
  return new Intl.NumberFormat(config.locale, {
    style: 'currency',
    currency: config.currency,
    ...numberOptions
  }).format(value);
}

function pointBucket(points) {
  if (points < 100) return '1_99';
  if (points < 500) return '100_499';
  if (points < 1000) return '500_999';
  return '1000_plus';
}

function trackCalculation(region, status, points) {
  if (!window.PlayPointAnalytics) return;
  window.PlayPointAnalytics.track('points_cost_calculation_completed', {
    region,
    status,
    point_bucket: pointBucket(points)
  });
}

function updateUrl(points, statusIndex, multiplier) {
  const url = new URL(window.location.href);
  url.searchParams.set('points', String(points));
  url.searchParams.set('status', String(statusIndex));
  url.searchParams.set('multiplier', String(multiplier));
  // 履歴更新は補助。拒否されても計算結果と生成済みの共有URLを失わない。
  try { history.replaceState(history.state, '', url); } catch { /* 現在のURLだけを維持。 */ }
  return url.toString();
}

function init() {
  const region = document.body.dataset.region;
  const config = REGIONS[region];
  if (!config) return;

  const form = document.getElementById('points-cost-form');
  const pointsInput = document.getElementById('points-target');
  const statusSelect = document.getElementById('points-status');
  const multiplierInput = document.getElementById('points-multiplier');
  const result = document.getElementById('points-cost-result');
  const copyButton = document.getElementById('copy-points-cost-link');

  config.statuses.forEach(([label, rate], index) => {
    const unitLabel = config.unitLabel || config.unit.toLocaleString(config.locale);
    const option = new Option(`${label} — ${rate} pt / ${unitLabel}`, String(index));
    statusSelect.add(option);
  });

  function clearResult() {
    result.textContent = '';
    result.classList.remove('is-error');
    delete result.dataset.shareUrl;
    copyButton.hidden = true;
    copyButton.textContent = copyButton.dataset.defaultLabel;
  }

  function calculate({ track = true } = {}) {
    const points = getNumber(pointsInput, 1, 1000000);
    const multiplier = getNumber(multiplierInput, 1, Number(multiplierInput.max));
    const statusIndex = statusSelect.value === '' ? -1 : Number(statusSelect.value);
    const status = config.statuses[statusIndex];

    if (!Number.isSafeInteger(points) || multiplier === null || !status) {
      clearResult();
      result.classList.add('is-error');
      result.textContent = multiplier === null && config.rateError
        ? config.rateError.replace('{max}', multiplierInput.max)
        : config.error;
      return;
    }

    const finalRate = Math.max(status[1], multiplier);
    // 最小通貨単位で一度だけ切り上げる。境界計算はトップ計算機と共通。
    const factor = 10 ** config.precision;
    const spend = CALC_PURE.computeMainResult({
      neededPoints: points, finalRate, spendUnit: config.unit * factor
    }).totalAmountNeeded / factor;
    const url = updateUrl(points, statusIndex, multiplier);
    const unitLabel = config.unitLabel || config.unit.toLocaleString(config.locale);
    result.classList.remove('is-error');
    result.innerHTML = `
      <p class="points-cost-result-label">${config.resultLabel}</p>
      <p class="points-cost-result-value">${formatMoney(spend, config)}</p>
      <p class="points-cost-result-rate">${config.rateLabel}: ${finalRate.toFixed(2)} pt / ${unitLabel}</p>
      <p class="points-cost-result-note">${config.note}</p>
    `;
    result.dataset.shareUrl = url;
    copyButton.hidden = false;
    if (track) trackCalculation(region, status[0], points);
  }

  form.addEventListener('input', clearResult);
  form.addEventListener('change', clearResult);
  form.addEventListener('submit', event => {
    event.preventDefault();
    calculate();
  });

  document.querySelectorAll('[data-points-preset]').forEach(button => {
    button.addEventListener('click', () => {
      pointsInput.value = button.dataset.pointsPreset;
      calculate();
    });
  });

  copyButton.addEventListener('click', async () => {
    const url = result.dataset.shareUrl;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      if (result.dataset.shareUrl !== url) return;
      copyButton.textContent = config.copied;
      window.setTimeout(() => {
        copyButton.textContent = copyButton.dataset.defaultLabel;
      }, 1800);
    } catch (error) {
      if (result.dataset.shareUrl === url) window.prompt('', url);
    }
  });

  const params = new URLSearchParams(window.location.search);
  // 省略した条件だけ既定値を使う。明示した不正値を既定値へ置き換えて計算しない。
  function restoreNumber(name, input) {
    if (!params.has(name)) return;
    const value = CALC_PURE.hasConflictingValues(params.getAll(name)) ? null : CALC_PURE.parseDecimalInput(params.get(name));
    input.value = value === null ? '' : String(value);
  }
  restoreNumber('points', pointsInput);
  restoreNumber('multiplier', multiplierInput);
  if (params.has('status')) {
    const index = CALC_PURE.hasConflictingValues(params.getAll('status')) ? null : CALC_PURE.parseDecimalInput(params.get('status'));
    statusSelect.value = Number.isInteger(index) && config.statuses[index] ? String(index) : '';
  }
  document.querySelectorAll('input[type="number"]').forEach((input) => {
    let suppressNextMouseUp = false;
    input.addEventListener('focus', () => {
      try { input.select(); suppressNextMouseUp = true; } catch {}
    });
    input.addEventListener('mouseup', (event) => {
      if (!suppressNextMouseUp) return;
      suppressNextMouseUp = false;
      event.preventDefault();
    });
    input.addEventListener('blur', () => { suppressNextMouseUp = false; });
  });

  if (params.has('points')) calculate({ track: false });
}

document.addEventListener('DOMContentLoaded', init);
