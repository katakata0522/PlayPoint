'use strict';

(() => {
  const MAX_REFRESH_MS = 60000;
  const SOON_MS = 7 * 24 * 60 * 60 * 1000;
  // 終了時刻は排他的な境界。地域や端末のタイムゾーンには依存しない。
  function classifyBenefit(offer, now = Date.now()) {
    const start = offer.start ? Date.parse(offer.start) : null;
    const end = offer.end ? Date.parse(offer.end) : null;
    const eventStart = offer.eventStart ? Date.parse(offer.eventStart) : null;
    if ([start, eventStart, end].some(time => time !== null && !Number.isFinite(time))) return 'unknown';
    if (offer.kind === 'report' && start === null && end === null) return 'unknown';
    if (end !== null && now >= end) return 'ended';
    if (start !== null && now < start) return 'upcoming';
    if (eventStart !== null && now < eventStart) return 'registration';
    if (end !== null && end - now <= SOON_MS) return 'soon';
    return 'active';
  }
  const RANKS = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
  function matchesAudience(offer, rank = '', pass = '') {
    const selectedRank = RANKS.indexOf(rank), minimum = RANKS.indexOf(offer.minRank);
    if (selectedRank >= 0 && minimum >= 0 && selectedRank < minimum) return false;
    return !(offer.requiresPass === 'true' && pass === 'no');
  }
  function matchesFilter(state, filter = 'all') {
    if (filter === 'all') return true;
    return filter === 'active' ? ['registration', 'active', 'soon'].includes(state) : state === filter;
  }
  function sortBucket(state, offer = {}) {
    if (state === 'ended') return 5;
    if (state === 'unknown') return 4;
    if (offer.category === 'other') return 3;
    if (offer.kind === 'weekly' || offer.kind === 'account') return 2;
    if (state === 'upcoming') return 1;
    return 0;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { classifyBenefit, matchesAudience, matchesFilter, sortBucket };
  if (typeof document === 'undefined') return;
  const board = document.querySelector('.benefit-board');
  if (!board) return;
  const tabs = [...board.querySelectorAll('[role="tab"]')];
  const cards = [...board.querySelectorAll('[data-benefit-id]')];
  const grid = board.querySelector('#benefit-panel .benefit-grid');
  const panel = board.querySelector('#benefit-panel');
  const count = board.querySelector('.benefit-count');
  const empty = board.querySelector('.benefit-empty');
  const note = board.querySelector('[data-filter-note]');
  const audience = board.querySelector('.benefit-audience');
  const rankSelect = board.querySelector('#benefit-rank');
  const passSelect = board.querySelector('#benefit-pass');
  const audienceSummary = board.querySelector('[data-audience-summary]');
  const clearAudience = board.querySelector('[data-clear-audience]');
  const descriptions = {
    all: '開催中・開始予定・終了した企画と、個別に確認できる特典をまとめています。配布報告や未確認の条件は、各カードに区別して記載しています。',
    active: '掲載期間内の企画と、毎週・アカウント別に確認できる特典です。実際の対象は各特典の条件で確認できます。',
    upcoming: '開始日時が確認できた、これからの企画です。',
    ended: '掲載されていた開催期間が終了した企画です。購入後の応募・受け取り期限は、各記事で確認できます。'
  };
  const emptyMessages = {
    all: '掲載中の特典はありません。次の情報を確認でき次第、ご案内します。',
    active: '開催中としてご案内できる特典は、現在掲載していません。',
    upcoming: '開始日時が確認できた新しい企画は、現在掲載していません。',
    ended: '掲載中の情報に、終了した企画はありません。'
  };
  // 古い種類別リンクは全件へ、終了間近・無指定時は開催中へ引き継ぐ。
  const initial = /(?:^|[?&])filter=(all|active|ended|points|gift|soon|upcoming|other)(?:&|$)/.exec(window.location?.search || '')?.[1] || 'active';
  let selected = initial === 'soon' ? 'active' : ['points', 'gift', 'other'].includes(initial) ? 'all' : initial;
  // 同じ履歴エントリの再読み込み時だけ選択を復元し、新規訪問は従来の初期タブを使う。
  try {
    const restored = window.history?.state?.playpointBenefitTab;
    if (tabs.some(tab => tab.dataset.filter === restored)) selected = restored;
  } catch { /* 履歴が利用できない場合は既存の初期表示。 */ }
  let lastRender = '';
  function render(filter, focus = false, now = Date.now()) {
    selected = filter;
    const states = cards.map(card => classifyBenefit(card.dataset, now));
    const rank = rankSelect?.value || '', pass = passSelect?.value || '';
    const signature = JSON.stringify([filter, states, rank, pass, cards.map(card => card.dataset.kind)]);
    // 定期確認は続けるが、期限・タブが変わらなければDOMと読み上げ領域を更新しない。
    if (signature === lastRender) {
      if (focus) tabs.find(tab => tab.dataset.filter === filter)?.focus();
      return;
    }
    lastRender = signature;
    let visible = 0;
    tabs.forEach(tab => {
      const current = tab.dataset.filter === filter;
      tab.setAttribute('aria-selected', String(current));
      tab.tabIndex = current ? 0 : -1;
      const countEl = tab.querySelector?.('[data-tab-count]');
      if (countEl) {
        const tabTotal = cards.filter((card, idx) => matchesFilter(states[idx], tab.dataset.filter) && matchesAudience(card.dataset, rank, pass)).length;
        countEl.textContent = tabTotal > 0 ? String(tabTotal) : '';
      }
      if (current && focus) tab.focus();
    });
    // 全件では期間限定の開催中・まもなく終了・開始予定を先に、通常特典を中段、終了済みを最後に置く。同じ区分の中は掲載順を保つ。
    const ordered = cards.map((card, index) => ({ card, index, bucket: sortBucket(states[index], card.dataset) }))
      .sort((a, b) => a.bucket - b.bucket);
    let hasDatedVisible = false;
    let firstEvergreenCard = null;
    ordered.forEach(({ card, index, bucket }, position) => {
      const state = states[index];
      const badge = card.querySelector('[data-benefit-status]');
      const positionedCard = [...grid.children].filter(child => cards.includes(child))[position];
      if (positionedCard !== card) grid.insertBefore(card, positionedCard || null);
      const shown = matchesFilter(state, filter) && matchesAudience(card.dataset, rank, pass);
      card.dataset.benefitState = state;
      card.hidden = !shown;
      if (shown) {
        visible++;
        if (bucket < 2) hasDatedVisible = true;
        else if (bucket <= 3 && !firstEvergreenCard) firstEvergreenCard = card;
      }
      badge.textContent = state === 'ended' ? '終了' : state === 'upcoming' ? '開始予定' : state === 'registration' ? '事前登録受付中' : state === 'soon' ? 'まもなく終了' : card.dataset.kind === 'report' ? '配布報告・条件は個別確認' : state === 'unknown' ? '日時を確認中' : card.dataset.category === 'other' ? '個別の対象を確認' : card.dataset.kind === 'weekly' ? '毎週チェック' : card.dataset.kind === 'account' ? 'アカウント別' : '開催中';
    });
    const evergreenDivider = grid.querySelector?.('[data-benefit-divider="evergreen"]');
    if (evergreenDivider) {
      if (hasDatedVisible && firstEvergreenCard) {
        evergreenDivider.hidden = false;
        grid.insertBefore(evergreenDivider, firstEvergreenCard);
      } else {
        evergreenDivider.hidden = true;
      }
    }
    note.textContent = descriptions[filter];
    count.textContent = visible + '件の情報';
    note.hidden = visible === 0;
    empty.hidden = visible !== 0;
    const unfilteredCount = cards.filter((card, index) => matchesFilter(states[index], filter)).length;
    empty.querySelector('[data-empty-message]').textContent = unfilteredCount && (rank || pass)
      ? 'このランク・加入状況に合う掲載情報はありません。「条件を解除」で、このタブの全件を確認できます。' : emptyMessages[filter];
    const emptyLink = empty.querySelector('a');
    emptyLink.href = filter === 'upcoming' || filter === 'ended' ? '?filter=active' : '#next-campaign-title';
    emptyLink.textContent = filter === 'upcoming' || filter === 'ended' ? '開催中の特典を見る' : '次回のポイント増量について確認する';
    if (audienceSummary) audienceSummary.textContent = rank || pass ? '絞り込み中' : '';
    panel.setAttribute('aria-labelledby', 'benefit-tab-' + filter);
  }
  function trackFilter(conditions = {}) {
    window.PlayPointAnalytics?.track('benefit_filter_changed', {
      ...conditions, benefit_tab: selected,
      results_count: cards.filter(card => !card.hidden && card.parentElement === grid).length
    });
  }
  function selectTab(tab, focus = false) {
    const previous = selected;
    render(tab.dataset.filter, focus);
    // 初期描画・再選択・時刻による更新を操作数に含めない。
    if (previous !== selected) {
      // タブだけ履歴状態へ保持する。URLにクエリを作らず、広告URL保護を緩めない。
      try {
        const state = window.history.state;
        if (state === null || (typeof state === 'object' && !Array.isArray(state))) {
          window.history.replaceState({ ...state, playpointBenefitTab: selected }, '');
        }
      } catch { /* 履歴APIが使えない環境でも絞り込みは継続する。 */ }
      trackFilter();
    }
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next === undefined) return;
      event.preventDefault();
      selectTab(tabs[next], true);
    });
  });
  panel.setAttribute('role', 'tabpanel');
  panel.tabIndex = 0;
  function changeAudience() {
    render(selected);
    trackFilter({ rank_filter: rankSelect.value || 'all', pass_filter: passSelect.value || 'all' });
  }
  // 初期HTMLの編集リンクだけに登録し、後から入る広告やインテントの操作は拾わない。
  for (const card of cards) {
    const id = card.dataset.benefitId;
    if (!id || !/^[a-z0-9-]{1,60}$/.test(id)) continue;
    for (const link of card.querySelectorAll('a.benefit-action[href], a[data-benefit-reference][href]')) {
      const original = link.href;
      link.addEventListener('click', event => {
        if (event.defaultPrevented || card.hidden || card.parentElement !== grid || link.href !== original) return;
        const analytics = window.PlayPointAnalytics;
        if (!analytics?.hasConsent()) return;
        let url;
        try { url = new URL(original); } catch { return; }
        if (!['https:', 'http:'].includes(url.protocol)) return;
        const here = window.location;
        const type = url.origin !== here.origin ? 'external'
          : url.pathname === here.pathname && url.hash ? 'section' : 'internal';
        const kind = link.hasAttribute('data-benefit-reference') ? 'source' : 'action';
        const params = { source_path: here.pathname, link_context: `benefit/${selected}/${type}/${kind}/${id}` };
        if (type === 'internal') params.target_path = url.pathname;
        analytics.track('lp_related_link_clicked', params);
      });
    }
  }
  [rankSelect, passSelect].forEach(control => control?.addEventListener('change', changeAudience));
  clearAudience?.addEventListener('click', () => { rankSelect.value = ''; passSelect.value = ''; changeAudience(); });
  if (audience) audience.hidden = false;
  // 次の境界が1分以内ならそこで更新し、時刻設定が変わった場合の定期確認も維持する。
  const boundaries = cards.flatMap(({ dataset }) => {
    const end = Date.parse(dataset.end);
    return [Date.parse(dataset.start), Date.parse(dataset.eventStart), end - SOON_MS, end];
  }).filter(Number.isFinite).sort((a, b) => a - b);
  let refreshTimer;
  function refreshTimedBenefits() {
    if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
    refreshTimer = undefined;
    if (document.hidden) return;
    const now = Date.now();
    render(selected, false, now);
    const next = boundaries.find(time => time > now) ?? Infinity;
    const delay = Math.min(MAX_REFRESH_MS, Math.max(0, next - Date.now()));
    refreshTimer = window.setTimeout(refreshTimedBenefits, delay);
  }
  refreshTimedBenefits();
  board.querySelector('[role="tablist"]').hidden = false;
  count.hidden = false;
  document.addEventListener('visibilitychange', refreshTimedBenefits);
  window.addEventListener('pageshow', refreshTimedBenefits);

  // 折りたたんだ情報への従来のアンカーも、対象を開いてから案内する。
  function revealHash() {
    let target;
    try { target = document.getElementById(decodeURIComponent(window.location.hash.slice(1))); } catch { return; }
    if (!target) return;
    let parent = target.closest('details');
    while (parent) { parent.open = true; parent = parent.parentElement?.closest('details'); }
    target.scrollIntoView({ block: 'start' });
  }
  if (window.location?.hash) revealHash();
  window.addEventListener?.('hashchange', revealHash);
})();
