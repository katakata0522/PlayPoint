'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js/analytics-core.js'), 'utf8');

function createRuntime(consentStatus) {
  const storage = new Map();
  const listeners = new Map();
  const context = {
    console: { warn() {} },
    URL,
    URLSearchParams,
    location: {
      href: 'https://playpoint-sim.com/articles/guide.html',
      origin: 'https://playpoint-sim.com',
      pathname: '/articles/guide.html',
      search: ''
    },
    sessionStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      removeItem(key) { storage.delete(key); },
      setItem(key, value) { storage.set(key, String(value)); }
    },
    dispatchEvent() {},
    CustomEvent: class CustomEvent {
      constructor(type) { this.type = type; }
    },
    document: {
      addEventListener(type, listener) { listeners.set(type, listener); },
      dispatchEvent(event) {
        const listener = listeners.get(event.type);
        if (listener) listener(event);
      }
    }
  };
  if (consentStatus !== undefined) {
    context.PlayPointConsent = { getStatus: () => consentStatus };
  }
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'analytics-core.js' });
  return { context, storage };
}

function eventItems(context, eventName) {
  return Array.from(context.dataLayer || [])
    .filter(item => item && item[0] === 'event' && item[1] === eventName);
}

function eventCalls(context, eventName) {
  return eventItems(context, eventName)
    .map(item => {
      // URL文脈はanalytics-runtime-attributionの生payload検査が担当する。
      const { page_location, page_referrer, ...customParams } = JSON.parse(JSON.stringify(item[2]));
      return customParams;
    });
}

test('購入先比較は共有の同意を守り、入力した特典価値を送信しない', () => {
  for (const consent of ['granted', 'denied']) {
    const { context } = createRuntime(consent);
    const analytics = context.PlayPointAnalytics;
    analytics.markAnalyticsReady();
    for (const event of ['purchase_comparison_opened', 'purchase_comparison_completed']) {
      analytics.track(event, { game_id: 'monst', region: 'JP', play_value: 700, web_value: 200, query: 'private@example.com' });
      const calls = eventCalls(context, event);
      assert.equal(calls.length, consent === 'granted' ? 1 : 0);
      if (calls.length) assert.deepEqual(calls[0], { game_id: 'monst', region: 'JP' });
      analytics.track(event, { game_id: 'unknown', region: 'JP' });
      assert.equal(eventCalls(context, event).length, calls.length);
    }
  }
});

test('絞り込みと確認日のダウンロードは同意を守り、固定選択肢と件数だけ記録する', () => {
  for (const consent of ['granted', 'denied']) {
    const { context } = createRuntime(consent), analytics = context.PlayPointAnalytics;
    analytics.markAnalyticsReady();
    analytics.track('benefit_filter_changed', { rank_filter: 'gold', pass_filter: 'no', benefit_tab: 'active', results_count: 3, query: 'private@example.com' });
    analytics.track('reader_calendar_download', { results_count: 2, filename: 'private@example.com' });
    assert.equal(eventCalls(context, 'benefit_filter_changed').length, consent === 'granted' ? 1 : 0);
    assert.equal(eventCalls(context, 'reader_calendar_download').length, consent === 'granted' ? 1 : 0);
    if (consent === 'granted') {
      assert.deepEqual(eventCalls(context, 'benefit_filter_changed')[0], { rank_filter: 'gold', pass_filter: 'no', benefit_tab: 'active', results_count: 3 });
      assert.deepEqual(eventCalls(context, 'reader_calendar_download')[0], { results_count: 2 });
      analytics.track('benefit_filter_changed', { rank_filter: 'private@example.com', pass_filter: 'invalid', benefit_tab: 'invalid' });
      assert.deepEqual(eventCalls(context, 'benefit_filter_changed')[1], {});
      for (const tab of ['all', 'upcoming', 'ended']) {
        analytics.track('benefit_filter_changed', { benefit_tab:tab, results_count:0 });
        assert.deepEqual(eventCalls(context, 'benefit_filter_changed').at(-1), { benefit_tab:tab, results_count:0 });
      }
    }
  }
});

test('検索目的は固定IDだけ送り、自由入力や連絡先をパラメータに含めない', () => {
  const { context } = createRuntime('granted');
  const analytics = context.PlayPointAnalytics;
  analytics.markAnalyticsReady();
  analytics.track('search', { results_count: 3, intent_id: 'use_points', query: 'private@example.com' });
  assert.deepEqual(eventCalls(context, 'search')[0], { results_count: 3, intent_id: 'use_points' });
  analytics.track('search', { results_count: 0, intent_id: 'private@example.com' });
  assert.deepEqual(eventCalls(context, 'search')[1], { results_count: 0 });
});

test('質問入口のクリックは同意済みだけ送信し、URLクエリを送らない', () => {
  for (const consent of ['granted', 'denied']) {
    const { context } = createRuntime(consent);
    context.PlayPointAnalytics.markAnalyticsReady();
    const link = {
      href: 'https://playpoint-sim.com/latest/?q=private@example.com',
      getAttribute: name => name === 'data-reader-question' ? 'current_benefits' : 'https://playpoint-sim.com/latest/?q=private@example.com'
    };
    context.document.dispatchEvent({ type: 'click', target: { closest: () => link } });
    const calls = eventCalls(context, 'reader_question_clicked');
    assert.equal(calls.length, consent === 'granted' ? 1 : 0);
    if (calls.length) assert.deepEqual(calls[0], { candidate_id:'current_benefits', source_path:'/articles/guide.html', target_path:'/latest/' });
  }
});

test('GA4初期化前のイベントは保持し、準備完了後に一度だけ送信する', () => {
  const { context } = createRuntime('granted');
  const analytics = context.PlayPointAnalytics;

  assert.equal(analytics.track('calculation_completed', {
    calculation_mode: 'main',
    region: 'JP'
  }), false);
  assert.equal(eventCalls(context, 'calculation_completed').length, 0);

  analytics.markAnalyticsReady();

  const flushed = eventCalls(context, 'calculation_completed');
  assert.equal(flushed.length, 1);
  assert.deepEqual(flushed[0], {
    calculation_mode: 'main',
    region: 'JP'
  });
  assert.equal(
    Array.isArray(eventItems(context, 'calculation_completed')[0]),
    false,
    'gtag公式形と異なる通常配列がdataLayerへ積まれています'
  );

  analytics.markAnalyticsReady();
  assert.equal(eventCalls(context, 'calculation_completed').length, 1);
});

test('手動page_viewモードでは保留イベントより先に一度だけpage_viewを送る', () => {
  const { context } = createRuntime('granted');
  const analytics = context.PlayPointAnalytics;
  context.__playpointManualPageView = true;
  analytics.track('theme_change', { theme_mode: 'dark' });

  analytics.markAnalyticsReady();

  const sentNames = context.dataLayer
    .filter(item => item && item[0] === 'event')
    .map(item => item[1]);
  assert.equal(sentNames[0], 'page_view');
  assert.equal(sentNames[1], 'theme_change');
  assert.equal(eventCalls(context, 'page_view').length, 1);

  analytics.markAnalyticsReady();
  analytics.flushPending();
  assert.equal(eventCalls(context, 'page_view').length, 1, '初回page_viewが重複送信されています');
});

test('記事・LPからの流入は開始・初回成功へ引き継ぎ、計算完了には一度だけ付与する', () => {
  const { context, storage } = createRuntime('granted');
  const analytics = context.PlayPointAnalytics;
  analytics.markAnalyticsReady();

  assert.equal(analytics.rememberCalculatorEntry('/?mode=main', {
    source_path: '/articles/guide.html',
    link_context: 'article_cta'
  }), true);

  analytics.track('calculator_form_started', {
    calculation_mode: 'rank_up',
    region: 'JP',
    start_field: 'needed_points'
  });
  assert.deepEqual(eventCalls(context, 'calculator_form_started')[0], {
    calculation_mode: 'rank_up',
    region: 'JP',
    start_field: 'needed_points',
    entry_source_path: '/articles/guide.html',
    entry_link_context: 'article_cta',
    calculator_preset: 'preset'
  });
  assert.equal(storage.size, 0, '計算機到着後も流入情報がsessionStorageに残っています');

  analytics.track('calculation_completed', {
    calculation_mode: 'rank_up',
    region: 'JP',
    target_status: 'platinum',
    needed_points: '送信してはいけない値'
  });
  assert.deepEqual(eventCalls(context, 'calculation_completed')[0], {
    calculation_mode: 'rank_up',
    region: 'JP',
    target_status: 'platinum',
    entry_source_path: '/articles/guide.html',
    entry_link_context: 'article_cta',
    calculator_preset: 'preset'
  });

  analytics.track('calculator_funnel_completed', {
    calculation_mode: 'rank_up',
    region: 'JP'
  });
  assert.deepEqual(eventCalls(context, 'calculator_funnel_completed')[0], {
    calculation_mode: 'rank_up',
    region: 'JP',
    entry_source_path: '/articles/guide.html',
    entry_link_context: 'article_cta',
    calculator_preset: 'preset'
  });

  analytics.track('calculation_completed', { calculation_mode: 'rank_up', region: 'JP' });
  const completions = eventCalls(context, 'calculation_completed');
  assert.equal(completions.length, 2);
  assert.equal(completions[1].entry_source_path, undefined, '同じ流入が複数回の計算完了へ付与されています');
});

test('計算完了が初回成功イベントより先でも記事起点を失わない', () => {
  const { context } = createRuntime('granted');
  const analytics = context.PlayPointAnalytics;
  analytics.markAnalyticsReady();
  analytics.rememberCalculatorEntry('/', {
    source_path: '/tw/articles/google-play-quests.html',
    link_context: 'article_calculator_prompt'
  });

  analytics.track('calculation_completed', { calculation_mode: 'rank_up', region: 'TW' });
  analytics.track('calculator_funnel_completed', { calculation_mode: 'rank_up', region: 'TW' });

  assert.equal(eventCalls(context, 'calculation_completed')[0].entry_source_path, '/tw/articles/google-play-quests.html');
  assert.equal(eventCalls(context, 'calculator_funnel_completed')[0].entry_source_path, '/tw/articles/google-play-quests.html');
});


test('許可外イベント・パラメータ・外部遷移は送信または保存しない', () => {
  const { context, storage } = createRuntime('granted');
  const analytics = context.PlayPointAnalytics;
  analytics.markAnalyticsReady();

  assert.equal(analytics.track('unknown_event', { region: 'JP' }), false);
  assert.equal(analytics.rememberCalculatorEntry('https://example.com/', {
    source_path: '/articles/guide.html'
  }), false);

  for (const params of [null, undefined, false, 0, 'private input', [], {}]) {
    assert.equal(analytics.sanitizeParams('article_navigation_click', params), null);
    assert.equal(analytics.track('article_navigation_click', params), false);
  }

  analytics.track('search', {
    search_term: '<script>very long</script>',
    results_count: -1,
    secret: 'drop'
  });
  analytics.track('search', {
    search_term: 'private@example.com',
    results_count: 3,
    secret: 'drop'
  });

  assert.equal(eventCalls(context, 'unknown_event').length, 0);
  assert.equal(eventCalls(context, 'article_navigation_click').length, 0);
  assert.deepEqual(eventCalls(context, 'search')[0], {});
  assert.deepEqual(eventCalls(context, 'search')[1], { results_count: 3 });
  assert.equal(storage.size, 0);
  for (const [value, expected] of [[0, 0], [2.5, undefined], [Infinity, undefined], [NaN, undefined]]) {
    analytics.track('search', { results_count: value, search_term: 'private@example.com' });
    const sent = eventCalls(context, 'search').at(-1);
    assert.equal(sent.results_count, expected);
    assert.equal(sent.search_term, undefined);
  }
  analytics.track('lp_related_link_clicked', {
    source_path: '/status/gold/?amount=9800#private',
    target_path: 'https://playpoint-sim.com/articles/guide.html?points=1728#private'
  });
  assert.deepEqual(eventCalls(context, 'lp_related_link_clicked').at(-1), {
    source_path: '/status/gold/', target_path: '/articles/guide.html'
  });
});

test('同意後でもGA4準備前はflushせず、拒否時は保存情報も破棄する', () => {
  const queued = createRuntime();
  queued.context.PlayPointAnalytics.track('theme_change', { theme_mode: 'dark' });
  assert.equal(eventCalls(queued.context, 'theme_change').length, 0);

  queued.context.PlayPointConsent = { getStatus: () => 'granted' };
  queued.context.document.dispatchEvent({ type: 'playpoint:consent-ready' });
  assert.equal(
    eventCalls(queued.context, 'theme_change').length,
    0,
    'GA4のconfig前に同意イベントだけで送信されています'
  );

  queued.context.PlayPointAnalytics.markAnalyticsReady();
  assert.equal(eventCalls(queued.context, 'theme_change').length, 1);

  const denied = createRuntime('granted');
  denied.context.PlayPointAnalytics.markAnalyticsReady();
  denied.context.PlayPointAnalytics.rememberCalculatorEntry('/', {
    source_path: '/campaign/2x/',
    link_context: 'hero_cta'
  });
  denied.context.PlayPointConsent = { getStatus: () => 'denied' };
  denied.context.PlayPointAnalytics.track('theme_change', { theme_mode: 'light' });
  assert.equal(denied.storage.size, 0);
  assert.equal(eventCalls(denied.context, 'theme_change').length, 0);
});

test('期限切れ・改ざん済み流入情報は計算値を上書きしない', () => {
  const { context, storage } = createRuntime('granted');
  context.PlayPointAnalytics.markAnalyticsReady();
  const key = 'playpointCalculatorEntryContext';
  storage.set(key, JSON.stringify({
    recorded_at: Date.now() - 31 * 60 * 1000,
    entry_source_path: '/old/',
    region: 'KR'
  }));
  context.PlayPointAnalytics.track('calculation_completed', { region: 'JP' });
  assert.deepEqual(eventCalls(context, 'calculation_completed')[0], { region: 'JP' });
  assert.equal(storage.size, 0);

  storage.set(key, JSON.stringify({
    recorded_at: Date.now(),
    entry_source_path: '/articles/guide.html',
    entry_link_context: 'article_link',
    region: 'KR'
  }));
  context.PlayPointAnalytics.track('calculation_completed', { region: 'JP' });
  assert.deepEqual(eventCalls(context, 'calculation_completed')[1], {
    region: 'JP',
    entry_source_path: '/articles/guide.html',
    entry_link_context: 'article_link'
  });
});


test('同意pending中はイベントを捨てず、明示拒否時だけ破棄する', () => {
  const pending = createRuntime('pending');
  pending.context.PlayPointAnalytics.markAnalyticsReady();
  pending.context.PlayPointAnalytics.track('theme_change', { theme_mode: 'dark' });
  assert.equal(eventCalls(pending.context, 'theme_change').length, 0);

  pending.context.PlayPointConsent = { getStatus: () => 'granted' };
  pending.context.document.dispatchEvent({ type: 'playpoint:consent-updated' });
  assert.equal(eventCalls(pending.context, 'theme_change').length, 1);

  const denied = createRuntime('pending');
  denied.context.PlayPointAnalytics.markAnalyticsReady();
  denied.context.PlayPointAnalytics.track('theme_change', { theme_mode: 'dark' });
  denied.context.PlayPointConsent = { getStatus: () => 'denied' };
  denied.context.document.dispatchEvent({ type: 'playpoint:consent-updated' });
  denied.context.PlayPointConsent = { getStatus: () => 'granted' };
  denied.context.document.dispatchEvent({ type: 'playpoint:consent-updated' });
  assert.equal(eventCalls(denied.context, 'theme_change').length, 0);
});

test('内部gtag bridgeへの直接eventも許可リストと記事起点を維持する', () => {
  const { context } = createRuntime('granted');
  context.PlayPointAnalytics.rememberCalculatorEntry('/?mode=main', {
    source_path: '/articles/guide.html',
    link_context: 'article_cta'
  });

  context.gtag('event', 'calculator_form_started', {
    calculation_mode: 'rank_up',
    region: 'JP',
    start_field: 'current_status',
    secret: 'drop'
  });

  assert.deepEqual(eventCalls(context, 'calculator_form_started')[0], {
    calculation_mode: 'rank_up',
    region: 'JP',
    start_field: 'current_status',
    entry_source_path: '/articles/guide.html',
    entry_link_context: 'article_cta',
    calculator_preset: 'preset'
  });
});

test('計算機遷移判定は公開中の6地域だけを同一オリジンで許可する', () => {
  const { context } = createRuntime('granted');
  const analytics = context.PlayPointAnalytics;

  for (const calculatorPath of ['/', '/en/', '/ko/', '/tw/', '/hk/', '/in/']) {
    assert.equal(analytics.isCalculatorDestination(calculatorPath), true, calculatorPath);
  }
  assert.equal(analytics.isCalculatorDestination('/games/'), false);
  assert.equal(analytics.isCalculatorDestination('/en/games/pokepoke/'), true);
  assert.equal(analytics.isCalculatorDestination('/games/monst/'), true);
  assert.equal(analytics.isCalculatorDestination('/games/monst/google-play-vs-webshop/'), false);
  assert.equal(analytics.isCalculatorDestination('https://example.com/'), false);

  assert.equal(analytics.rememberCalculatorEntry('/hk/?mode=main', {
    source_path: '/campaign/2x/',
    link_context: 'hero_cta'
  }), true);
});

test('ゲーム計算と記事絞り込みは同意と固定選択肢を守り、金額・自由入力を送らない', () => {
  const { context } = createRuntime('granted');
  context.PlayPointAnalytics.markAnalyticsReady();
  context.PlayPointAnalytics.track('game_calculation_completed', { game_id: 'monst', region: 'JP', amount_bucket: '10_to_99_units', calculation_basis: 'eligible_price', amount: 909.09, query: 'private input' });
  assert.deepEqual(eventCalls(context, 'game_calculation_completed')[0], { game_id: 'monst', region: 'JP', amount_bucket: '10_to_99_units', calculation_basis: 'eligible_price' });
  context.PlayPointAnalytics.track('game_calculation_completed', { game_id: 'private input', region: 'JP', amount_bucket: '909.09', calculation_basis: 'eligible_price' });
  assert.equal(eventCalls(context, 'game_calculation_completed').length, 1);
  context.PlayPointAnalytics.track('guide_filter_changed', { locale: 'en', game_id: 'fgo', purchase_topic: 'pass', category_name: 'earn', query: 'private input' });
  assert.deepEqual(eventCalls(context, 'guide_filter_changed')[0], { locale: 'en', game_id: 'fgo', purchase_topic: 'pass', category_name: 'earn' });
  const denied = createRuntime('denied').context;
  denied.PlayPointAnalytics.markAnalyticsReady();
  denied.PlayPointAnalytics.track('game_form_started', { game_id: 'monst', region: 'JP' });
  assert.equal(eventCalls(denied, 'game_form_started').length, 0);
});

test('内部プリセット遷移はsessionStorageへ退避してUTMだけを残したクリーンURLへ移動する', () => {
  const { context, storage } = createRuntime('denied');
  const assigned = [];
  context.location.assign = nextHref => assigned.push(nextHref);

  const createClickEvent = overrides => ({
    defaultPrevented: false,
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    preventDefault() { this.defaultPrevented = true; },
    ...overrides
  });
  const createLink = (href, extra = {}) => ({
    href,
    target: '',
    hasAttribute(name) { return Boolean(extra.attributes && extra.attributes.includes(name)); },
    ...extra
  });

  const validEvent = createClickEvent();
  const validLink = createLink('https://playpoint-sim.com/en/?mode=main&status=1.75&target=diamond&points=3000&utm_source=blog');
  assert.equal(context.PlayPointAnalytics.handoffCalculatorPresetNavigation(validEvent, validLink), true);
  assert.equal(validEvent.defaultPrevented, true);
  assert.deepEqual(assigned, ['https://playpoint-sim.com/en/?utm_source=blog']);
  const saved = JSON.parse(storage.get('playpointPendingCalculatorPreset'));
  assert.equal(saved.pathname, '/en/');
  assert.equal(saved.search, '?mode=main&status=1.75&target=diamond&points=3000&utm_source=blog');
  assert.equal(typeof saved.recorded_at, 'number');

  storage.clear();
  assigned.length = 0;
  const ignoredCases = [
    [createClickEvent({ ctrlKey: true }), validLink],
    [createClickEvent({ button: 1 }), validLink],
    [createClickEvent({ defaultPrevented: true }), validLink],
    [createClickEvent(), createLink('https://playpoint-sim.com/en/?mode=main&points=100', { target: '_blank' })],
    [createClickEvent(), createLink('https://playpoint-sim.com/en/?mode=main&points=100', { attributes: ['download'] })],
    [createClickEvent(), createLink('https://playpoint-sim.com/?mode=diary')],
    [createClickEvent(), createLink('https://playpoint-sim.com/games/genshin/?mode=main&points=100')],
    [createClickEvent(), createLink('https://playpoint-sim.com/')]
  ];
  for (const [ev, link] of ignoredCases) {
    assert.equal(context.PlayPointAnalytics.handoffCalculatorPresetNavigation(ev, link), false);
  }
  assert.equal(storage.size, 0);
  assert.deepEqual(assigned, []);

  context.sessionStorage.setItem = () => { throw new Error('storage blocked'); };
  const throwingEvent = createClickEvent();
  assert.equal(context.PlayPointAnalytics.handoffCalculatorPresetNavigation(throwingEvent, validLink), false);
  assert.equal(throwingEvent.defaultPrevented, false);
  assert.deepEqual(assigned, []);
});

function createArticleIntegrationRuntime({
  pathname = '/ko/articles/google-play-points-cash-conversion.html',
  search = '',
  articleRole = 'decision_support',
  articleCategory = 'earn',
  consentStatus = 'granted',
  loadArticleJs = false,
  loadIntentTracking = false
} = {}) {
  const storage = new Map();
  const docListeners = new Map();
  const winListeners = new Map();
  const assigned = [];
  const localeMatch = pathname.match(/^\/(en|ko|tw)\/articles\//);
  const roleWidget = { className: `sidebar-widget sidebar-widget--next sidebar-widget--role-${articleRole}` };
  const jaSidebar = {
    getAttribute(name) {
      if (name === 'data-article-role') return articleRole;
      if (name === 'data-article-category') return articleCategory;
      return null;
    }
  };
  const categoryAnchorMap = {
    account: '#intl-hub-account',
    earn: '#intl-hub-earn',
    levels: '#intl-hub-levels',
    troubleshooting: '#intl-hub-trouble'
  };
  const categoryLink = {
    getAttribute(name) {
      return name === 'href' ? `/${localeMatch ? localeMatch[1] : 'en'}/articles/${categoryAnchorMap[articleCategory] || ''}` : null;
    }
  };
  const stubElement = () => ({
    id: '',
    className: '',
    style: {},
    dataset: {},
    innerHTML: '',
    textContent: '',
    children: [],
    setAttribute() {},
    appendChild() {},
    prepend() {},
    insertBefore() {},
    addEventListener() {},
    remove() {}
  });
  const context = {
    console: { log() {}, warn() {}, error() {} },
    URL,
    URLSearchParams,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    JSON,
    location: {
      href: `https://playpoint-sim.com${pathname}${search}`,
      origin: 'https://playpoint-sim.com',
      pathname,
      search,
      assign(nextHref) { assigned.push(nextHref); }
    },
    history: { state: null, replaceState() {} },
    sessionStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      removeItem(key) { storage.delete(key); },
      setItem(key, value) { storage.set(key, String(value)); }
    },
    PlayPointConsent: {
      getStatus: () => consentStatus,
      whenAdsAllowed() {},
      whenGranted() {}
    },
    dispatchEvent() {},
    addEventListener(type, listener) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(listener);
    },
    CustomEvent: class CustomEvent { constructor(type) { this.type = type; } },
    document: {
      referrer: '',
      documentElement: { clientHeight: 800, scrollHeight: 1600, setAttribute() {} },
      body: { prepend() {}, scrollTop: 0 },
      head: { appendChild() {} },
      getElementById() { return null; },
      querySelector(selector) {
        if (!localeMatch && pathname.startsWith('/articles/') && selector === '.ja-article-sidebar') return jaSidebar;
        if (localeMatch && selector === '.intl-article-sidebar .sidebar-widget--next') return roleWidget;
        if (localeMatch && selector === '.intl-breadcrumb-category') return categoryLink;
        return null;
      },
      querySelectorAll() { return []; },
      createElement() { return stubElement(); },
      addEventListener(type, listener) {
        if (!docListeners.has(type)) docListeners.set(type, []);
        docListeners.get(type).push(listener);
      },
      dispatchEvent(event) {
        for (const listener of docListeners.get(event.type) || []) listener(event);
      }
    }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'js/analytics-core.js' });
  if (loadIntentTracking) {
    const intentSource = fs.readFileSync(path.join(root, 'js/intent-tracking.js'), 'utf8');
    vm.runInContext(intentSource, context, { filename: 'js/intent-tracking.js' });
  }
  if (loadArticleJs) {
    const articleSource = fs.readFileSync(path.join(root, 'blog/article.js'), 'utf8');
    vm.runInContext(articleSource, context, { filename: 'blog/article.js' });
    context.document.dispatchEvent({ type: 'DOMContentLoaded' });
  }
  context.PlayPointAnalytics.markAnalyticsReady();

  const createClickEvent = (link) => ({
    defaultPrevented: false,
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    preventDefault() { this.defaultPrevented = true; },
    target: {
      closest(selector) {
        return selector === 'a[href]' ? link : null;
      }
    }
  });

  const createLink = (href, { ancestors = [], classes = [] } = {}) => {
    const classSet = new Set(classes);
    return {
      href: new URL(href, context.location.origin).href,
      target: '',
      classList: { contains: name => classSet.has(name) },
      hasAttribute() { return false; },
      closest(selector) {
        const parts = selector.split(',').map(part => part.trim());
        return parts.some(part => ancestors.includes(part)) ? {} : null;
      }
    };
  };

  return {
    context,
    storage,
    assigned,
    click(link) {
      const event = createClickEvent(link);
      context.document.dispatchEvent({ type: 'click', ...event });
      return event;
    },
    createLink
  };
}

test('blog/article.js無しの海外記事でも.cta-boxクリックでarticle_to_calculator_clickedを1回送信しプリセット遷移する', () => {
  const ko = createArticleIntegrationRuntime({
    pathname: '/ko/articles/google-play-points-cash-conversion.html',
    loadArticleJs: false,
    loadIntentTracking: false
  });
  assert.equal(ko.context.PlayPointAnalytics.handlesArticleCalculatorClicks, true);

  const ctaLink = ko.createLink('/ko/', { ancestors: ['article .cta-box', '.cta-box'] });
  ko.click(ctaLink);

  const events = eventCalls(ko.context, 'article_to_calculator_clicked');
  assert.deepEqual(events, [{
    source_path: '/ko/articles/google-play-points-cash-conversion.html',
    link_context: 'article_cta',
    destination_path: '/ko/'
  }]);
  const savedEntry = JSON.parse(ko.storage.get('playpointCalculatorEntryContext'));
  assert.equal(savedEntry.entry_source_path, '/ko/articles/google-play-points-cash-conversion.html');
  assert.equal(savedEntry.entry_link_context, 'article_cta');
  assert.equal(savedEntry.calculator_preset, 'blank');

  const en = createArticleIntegrationRuntime({
    pathname: '/en/articles/google-play-credit-subscriptions.html',
    loadArticleJs: false,
    loadIntentTracking: true
  });
  const presetLink = en.createLink('/en/?mode=main&points=300&utm_source=guide', {
    ancestors: ['article .cta-box', '.cta-box']
  });
  en.click(presetLink);

  assert.deepEqual(eventCalls(en.context, 'article_to_calculator_clicked'), [{
    source_path: '/en/articles/google-play-credit-subscriptions.html',
    link_context: 'article_cta',
    destination_path: '/en/'
  }]);
  assert.equal(eventCalls(en.context, 'lp_to_calculator_clicked').length, 0);
  assert.deepEqual(en.assigned, ['https://playpoint-sim.com/en/?utm_source=guide']);
  assert.equal(JSON.parse(en.storage.get('playpointCalculatorEntryContext')).calculator_preset, 'preset');
});

test('analytics-core・intent-tracking・blog/article.js併用記事でも重複発火せずentry_link_contextを上書きしない', () => {
  for (const pathname of [
    '/articles/2025-12-25-best-use.html',
    '/ko/articles/google-play-points-cash-conversion.html'
  ]) {
    const runtime = createArticleIntegrationRuntime({
      pathname,
      loadArticleJs: true,
      loadIntentTracking: true
    });
    const destination = pathname.startsWith('/ko/') ? '/ko/' : '/';
    const ctaLink = runtime.createLink(destination, { ancestors: ['article .cta-box', '.cta-box'] });
    runtime.click(ctaLink);

    const calcEvents = eventCalls(runtime.context, 'article_to_calculator_clicked');
    assert.equal(calcEvents.length, 1, `${pathname}: article_to_calculator_clicked が重複しています`);
    assert.deepEqual(calcEvents[0], {
      source_path: pathname,
      link_context: 'article_cta',
      destination_path: destination
    });
    assert.equal(eventCalls(runtime.context, 'lp_to_calculator_clicked').length, 0);
    const savedEntry = JSON.parse(runtime.storage.get('playpointCalculatorEntryContext'));
    assert.equal(savedEntry.entry_link_context, 'article_cta');
  }
});

test('記事内の地域切替リンクではarticle_to_calculator_clickedを発火しない', () => {
  const runtime = createArticleIntegrationRuntime({
    pathname: '/ko/articles/google-play-points-cash-conversion.html',
    loadArticleJs: true,
    loadIntentTracking: true
  });
  const regionLink = runtime.createLink('/en/', { ancestors: ['.site-region-menu'] });
  runtime.click(regionLink);

  assert.equal(eventCalls(runtime.context, 'article_to_calculator_clicked').length, 0);
  assert.equal(eventCalls(runtime.context, 'lp_to_calculator_clicked').length, 0);
  assert.equal(eventCalls(runtime.context, 'article_navigation_click').length, 1);
  assert.equal(eventCalls(runtime.context, 'article_navigation_click')[0].component, 'region_switch');
  assert.equal(runtime.storage.size, 0);
});

test('LPページではhandlesArticleCalculatorClicksがfalseとなりintent-trackingの計測を維持する', () => {
  const lp = createArticleIntegrationRuntime({
    pathname: '/status/gold/',
    loadArticleJs: false,
    loadIntentTracking: true
  });
  assert.equal(lp.context.PlayPointAnalytics.handlesArticleCalculatorClicks, false);

  const heroLink = lp.createLink('/?mode=main&target=gold', { ancestors: ['.lp-action-row'] });
  lp.click(heroLink);

  assert.equal(eventCalls(lp.context, 'article_to_calculator_clicked').length, 0);
  assert.deepEqual(eventCalls(lp.context, 'lp_to_calculator_clicked'), [{
    source_path: '/status/gold/',
    source_surface: 'status_gold',
    link_context: 'hero_cta'
  }]);
  assert.deepEqual(lp.assigned, ['https://playpoint-sim.com/']);
});
