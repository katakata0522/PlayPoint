(function () {
  'use strict';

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

  function clampInt(value, min, max) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    return Math.min(max, Math.max(min, Math.floor(num)));
  }

  function init() {
    const root = document.querySelector('[data-rc-tool]');
    if (!root) return;
    const pointsInput = root.querySelector('#rc-tool-points');
    const spendInput = root.querySelector('#rc-tool-spend');
    const output = root.querySelector('#rc-tool-output');
    if (!pointsInput || !spendInput || !output) return;

    bindAutoSelect(pointsInput);
    bindAutoSelect(spendInput);

    function render() {
      const points = clampInt(pointsInput.value, 0, 10000000);
      const spend = clampInt(spendInput.value, 0, 10000000);

      if (points === 0) {
        output.innerHTML = '<p class="rc-tool__empty">保有ポイント数を入力すると、1月4日までに交換しておく目安と差額を表示します。</p>';
        return;
      }

      // 100pt単位で交換する場合の目安（改定前: 100pt=100円 / 改定対象後: 150pt=100円）
      const targetCredits = Math.min(Math.floor(points / 100) * 100, Math.floor(spend / 100) * 100);
      const keepPoints = points - targetCredits;
      const beforeAll = Math.floor(points / 100) * 100;
      const afterAll = Math.floor(points / 150) * 100;
      const afterAllRemain = points % 150;
      const diffAll = beforeAll - afterAll;
      const afterSame = Math.floor(targetCredits / 150) * 100;
      const diffTarget = targetCredits - afterSame;

      let summaryText = '';
      if (spend <= 0) {
        summaryText = '1年以内に使う予定がまだ決まっていないなら、焦って全額クレジットに換えず温存するのが無難です。交換後のクレジットは1年で失効し、延長できません。';
      } else if (targetCredits === 0) {
        summaryText = '100円未満の予定額・または100pt未満のため、無理に改定前交換を急ぐ必要はありません。';
      } else if (keepPoints === 0) {
        summaryText = `交換画面に「100pt＝100円分」と表示されていれば、<strong>${targetCredits.toLocaleString('ja-JP')}pt</strong> を1月4日までに交換しておくのが目安です。`;
      } else {
        summaryText = `交換画面に「100pt＝100円分」と表示されていれば、1年以内に使う予定の <strong>${targetCredits.toLocaleString('ja-JP')}pt（${targetCredits.toLocaleString('ja-JP')}円分）</strong> までを交換し、残り <strong>${keepPoints.toLocaleString('ja-JP')}pt</strong> は温存する考え方がすっきりします。`;
      }

      output.innerHTML =
        `<p class="rc-tool__lead">${summaryText}</p>` +
        '<dl class="rc-tool__grid">' +
        `<div><dt>予定額分の差額目安（改定対象の場合）</dt><dd>${targetCredits > 0 ? `約 ${diffTarget.toLocaleString('ja-JP')}円分` : '0円分'}</dd></div>` +
        `<div><dt>改定前に交換できる金額</dt><dd>${beforeAll.toLocaleString('ja-JP')}円分</dd></div>` +
        `<div><dt>改定後の対象枠で交換できる金額</dt><dd>${afterAll.toLocaleString('ja-JP')}円分<small>（端数 ${afterAllRemain.toLocaleString('ja-JP')}pt 残り）</small></dd></div>` +
        `<div><dt>受け取る金額の差の目安</dt><dd class="rc-tool__diff">${diffAll > 0 ? `最大 約 ${diffAll.toLocaleString('ja-JP')}円分` : '0円分'}</dd></div>` +
        '</dl>' +
        '<p class="rc-tool__note">※改定対象は「一部のPlayクレジット」です。100円分単位の例で、使わなかった端数のポイントは残ります。交換前にPlayストアの「使う」画面で実際の額面・必要ポイント数を確認してください。</p>';
    }

    pointsInput.addEventListener('input', render);
    spendInput.addEventListener('input', render);
    root.querySelectorAll('[data-rc-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        pointsInput.value = btn.getAttribute('data-rc-preset') || '0';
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
