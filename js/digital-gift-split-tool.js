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
        output.innerHTML = '<p class="dg-split-empty">500円以上の金額を入力すると、受付期間中の条件での買い分け例を確認できます。</p>';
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
        items.push(`<li>端数 <strong>${split.remain.toLocaleString('ja-JP')}円</strong>（500円未満のため当時の特典の対象外）</li>`);
      }

      const eligibleTotal = amount - split.remain;
      const effectiveRate = amount > 0 ? ((split.reward / amount) * 100).toFixed(1) : '0.0';
      const warnings = [];
      if (split.txCount > 10) warnings.push('この試算は当時の1タームあたりの応募上限（10回）を超えています。現在はどのタームにも応募できません。');
      if (split.txCount > 30) warnings.push('この試算は当時の全ターム合計の応募上限（30回）を超えています。');
      if (amount > 50000) warnings.push('この試算額は、受付期間中のGoogle Play ストアの1日あたり購入上限（5万円）を超えています。');

      output.innerHTML =
        `<p class="dg-split-summary">当時の買い分け例での特典合計：<strong>${split.reward.toLocaleString('ja-JP')}円分</strong>（実質 ${effectiveRate}%／対象額 ${eligibleTotal.toLocaleString('ja-JP')}円）</p>` +
        `<p class="dg-split-compare">当時、1回の注文だった場合は <strong>${singleReward.toLocaleString('ja-JP')}円分</strong>` +
        (diff > 0 ? ` → 当時の買い分け例との差 <strong class="dg-split-diff">+${diff.toLocaleString('ja-JP')}円分</strong>` : '（同じ還元額です）') +
        '</p>' +
        `<ul class="dg-split-list">${items.join('')}</ul>` +
        (warnings.length ? `<p class="dg-split-warn">${warnings.join(' ')}</p>` : '') +
        '<p class="dg-split-note">※応募は終了しました。これは当時の条件での試算です。実際の特典は、条件を満たして応募した注文ごとに決まります。</p>';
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
