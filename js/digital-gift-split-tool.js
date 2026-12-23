(function () {
  'use strict';

  // 1件購入あたりの還元額（記事記載の階段式早見表に準拠）
  const TIERS = [
    { min: 10000, reward: 2000 },
    { min: 5000, reward: 1000 },
    { min: 3000, reward: 600 },
    { min: 2000, reward: 400 },
    { min: 1000, reward: 200 },
    { min: 500, reward: 100 }
  ];

  function rewardForSingle(amount) {
    for (const tier of TIERS) {
      if (amount >= tier.min) return tier.reward;
    }
    return 0;
  }

  function optimizeSplit(total) {
    const counts = new Map();
    let remain = total;
    let reward = 0;
    let txCount = 0;

    for (const tier of TIERS) {
      const n = Math.floor(remain / tier.min);
      if (n > 0) {
        counts.set(tier.min, n);
        remain -= n * tier.min;
        reward += n * tier.reward;
        txCount += n;
      }
    }
    return { counts, remain, reward, txCount };
  }

  function bindAutoSelect(input) {
    let suppressNextMouseUp = false;
    input.addEventListener('focus', function () {
      try {
        input.select();
        suppressNextMouseUp = true;
      } catch (_) {}
    });
    input.addEventListener('mouseup', function (event) {
      if (!suppressNextMouseUp) return;
      suppressNextMouseUp = false;
      event.preventDefault();
    });
    input.addEventListener('blur', function () {
      suppressNextMouseUp = false;
    });
  }

  function init() {
    const root = document.querySelector('[data-dg-split-tool]');
    if (!root) return;
    const input = root.querySelector('#dg-split-amount');
    const output = root.querySelector('#dg-split-output');
    if (!input || !output) return;

    bindAutoSelect(input);

    function render() {
      const raw = Number(input.value);
      const amount = Number.isFinite(raw) ? Math.min(300000, Math.max(0, Math.floor(raw))) : 0;
      if (amount < 500) {
        output.innerHTML = '<p class="dg-split-empty">500円以上の金額を入力すると、20%還元に近づける買い分け例を計算します。</p>';
        return;
      }

      const split = optimizeSplit(amount);
      const singleReward = rewardForSingle(amount);
      const diff = split.reward - singleReward;
      const items = [];
      for (const tier of TIERS) {
        const n = split.counts.get(tier.min) || 0;
        if (n > 0) {
          items.push(`<li><strong>${tier.min.toLocaleString('ja-JP')}円</strong> × ${n}回（還元 ${(tier.reward * n).toLocaleString('ja-JP')}円分）</li>`);
        }
      }
      if (split.remain > 0) {
        items.push(`<li>端数 <strong>${split.remain.toLocaleString('ja-JP')}円</strong>（500円未満のため対象外。必要なら500円単位へ調整）</li>`);
      }

      const eligibleTotal = amount - split.remain;
      const effectiveRate = amount > 0 ? ((split.reward / amount) * 100).toFixed(1) : '0.0';
      const warnings = [];
      if (split.txCount > 10) warnings.push('1タームの応募上限（10回）を超える回数です。第2・第3タームに分けて応募してください。');
      if (split.txCount > 30) warnings.push('全ターム合計の応募上限（30回）を超えています。');
      if (amount > 50000) warnings.push('Google Play ストアの1日あたり購入上限（5万円）を超えるため、日を分けて購入する必要があります。');

      output.innerHTML =
        `<p class="dg-split-summary">買い分け合計の還元目安：<strong>${split.reward.toLocaleString('ja-JP')}円分</strong>（実質 ${effectiveRate}%／対象額 ${eligibleTotal.toLocaleString('ja-JP')}円）</p>` +
        `<p class="dg-split-compare">1回でまとめて買うと <strong>${singleReward.toLocaleString('ja-JP')}円分</strong>` +
        (diff > 0 ? ` → 買い分けで <strong class="dg-split-diff">+${diff.toLocaleString('ja-JP')}円分</strong>` : '（同じ還元額です）') +
        '</p>' +
        `<ul class="dg-split-list">${items.join('')}</ul>` +
        (warnings.length ? `<p class="dg-split-warn">${warnings.join(' ')}</p>` : '') +
        '<p class="dg-split-note">※先着上限・受付状況・対象端末（Android版Google Play ストアアプリ限定）および購入締切（2027年1月5日）を公式ページで確認したうえでご利用ください。</p>';
    }

    input.addEventListener('input', render);
    root.querySelectorAll('[data-dg-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        input.value = btn.getAttribute('data-dg-preset') || '0';
        render();
      });
    });

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
