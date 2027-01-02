'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const searchEngine = require('../js/article-search.js');

const root = path.resolve(__dirname, '..');
const hub = fs.readFileSync(path.join(root, 'js/intl-guide-hub.js'), 'utf8');

function fixture({ page = 2, responses = [200], query = 'body-keyword', locale = 'en', sort } = {}) {
  const notices = [];
  const tracked = [];
  const sidebarListeners = {};
  const timers = new Map();
  const requests = [], fetchOptions = [];
  let nextTimerId = 0;
  const listeners = {};
  const attr = {};
  const base = { dataset: {}, replaceChildren() {}, append() {}, setAttribute() {},
    classList: { toggle() {}, remove() {} }, addEventListener() {} };
  const start = new URL('https://playpoint-sim.com/' + locale + '/articles/');
  if (query) start.searchParams.set('pp_q', query);
  if (sort) start.searchParams.set('sort', sort);
  if (page > 1) start.searchParams.set('page', String(page));
  const cards = Array.from({ length: 31 }, (_, i) => {
    const urlPath = '/' + locale + '/articles/fixture-' + i + '.html';
    const title = i === 0 ? 'One body-keyword refresher' : 'Reading guide ' + i;
    return { ...base, _href: new URL(urlPath, start).href,
      get href() { return this._href; },
      set href(v) { this._href = new URL(v, start).href; },
      dataset: { category: 'games', search: title },
      hidden: false,
      getAttribute: () => urlPath,
      setAttribute(k, v) { this.href = v; },
      querySelector: selector => selector === '.intl-guide-card__title' ? { textContent: title } : null };
  });
  const articles = cards.map(card => ({
    path: new URL(card.href).pathname,
    title: card.dataset.search,
    description: '',
    sections: [{ id: 'article-title', heading: '', text: 'body-keyword in this article' }]
  }));
  const result = { ...base, setAttribute(k, v) { attr[k] = v; } };
  const empty = { ...base, after() {} };
  const pageSummary = { ...base, hidden: false };
  const search = { ...base, value: '', addEventListener(n, fn) { listeners[n] = fn; },
    after(node) { notices.push(node); } };
  const grid = { ...base, dataset: { pageSize: '12' }, querySelectorAll: () => cards };
  const sortListeners = {};
  const sortSelect = { ...base, querySelector: () => null, addEventListener(n, fn) { sortListeners[n] = fn; } };
  const sidebarSearch = { value: '' };
  const sidebarForm = { querySelector: () => sidebarSearch, addEventListener: (name, fn) => { sidebarListeners[name] = fn; } };
  grid.scrollIntoView = () => {};
  grid.closest = () => grid;
  const elements = {
    '.sidebar-search-form': sidebarForm, '[data-guide-sort]': sortSelect,
    '[data-guide-grid]': grid, '[data-guide-search]': search, '[data-guide-result]': result,
    '[data-guide-empty]': empty, '[data-guide-page-summary]': pageSummary
  };
  const doc = { body: base, querySelector: name => elements[name] || null, querySelectorAll: () => [],
    createElement: () => ({ ...base, removed: false, remove() { this.removed = true; } }) };
  const window = { PlayPointSearch: searchEngine, PlayPointAnalytics: { track: (name, params) => tracked.push({ name, params }) }, addEventListener() {} };
  const storage = { getItem() { return null; } };
  const writeUrl = (_, __, url) => { start.href = url.href; };
  const history = { replaceState:writeUrl, pushState:writeUrl };
  const fetch = async (url, opts) => {
    fetchOptions.push(opts);
    const response = responses[requests.length] ?? 200;
    requests.push(url);
    if (response === 'network-error') throw new TypeError('Network unavailable');
    if (typeof response === 'function') return response();
    return { ok: response === 200, status: response, json: async () => ({ version:1, locale, articleCount:articles.length, articles }) };
  };
  function setTimeout(fn, delay) {
    const id = ++nextTimerId;
    timers.set(id, { fn, delay });
    return id;
  }
  function clearTimeout(id) { timers.delete(id); }
  const loaded = new Function('document', 'window', 'location', 'localStorage', 'history', 'fetch',
    'setTimeout', 'clearTimeout', hub);
  loaded(doc, window, start, storage, history, fetch, setTimeout, clearTimeout);
  return { listeners, search, requests, fetchOptions, pageSummary, notices, attr, articles, start, tracked, result,
    sortSelect, chooseSort(value) { sortSelect.value = value; sortListeners.change(); },
    submit(value) { sidebarSearch.value = value; sidebarListeners.submit({ preventDefault() {} }); },
    index: () => ({ ok: true, status: 200, json: async () => ({ version:1, locale, articleCount:articles.length, articles }) }),
    async advance(delay) {
      await new Promise(resolve => setImmediate(resolve));
      for (const [id, item] of [...timers]) if (item.delay === delay) {
        timers.delete(id);
        item.fn();
      }
    },
    edit(value) { search.value = value; listeners.input(); },
  };
}

test('a shared search page survives the one-result title fallback', async () => {
  const app = fixture();
  assert.equal(app.pageSummary.textContent, '1-1 / 1');
  await app.listeners.focus();
  assert.equal(app.pageSummary.textContent, '13-24 / 31');
  assert.equal(app.start.searchParams.get('page'), '2');
  assert.equal(app.attr['aria-busy'], 'false');
  assert.equal(app.requests.length, 1);
});

test('an out-of-range shared page is clamped to the final page after indexing', async () => {
  const app = fixture({ page: 99 });
  await app.listeners.focus();
  assert.equal(app.pageSummary.textContent, '25-31 / 31');
});

test('changing the query during initial loading resets the requested page', async () => {
  let resolveRequest;
  const responses = [() => new Promise(resolve => { resolveRequest = resolve; })];
  const app = fixture({ responses });
  app.edit('body-keyword in');
  resolveRequest(app.index());
  await app.listeners.focus();
  assert.equal(app.pageSummary.textContent, '1-12 / 31');
  assert.equal(app.requests.length, 1);
});

for (const failure of [503, 'network-error']) {
  test(`transient ${failure} retries once and restores the requested page`, async () => {
    const app = fixture({ responses: [failure, 200] });
    const pending1 = app.listeners.focus(), pending2 = app.listeners.focus();
    assert.equal(pending1, pending2);
    assert.equal(app.requests.length, 1);
    await app.advance(350);
    await pending1;
    assert.equal(app.requests.length, 2);
    assert.equal(app.pageSummary.textContent, '13-24 / 31');
    assert.equal(app.notices.length, 0);
  });
}

test('persistent failure keeps title results and a later search can recover', async () => {
  const app = fixture({ responses: [503, 503, 200] });
  const pending = app.listeners.focus();
  await app.advance(350);
  await pending;
  assert.equal(app.requests.length, 2);
  assert.equal(app.pageSummary.textContent, '1-1 / 1');
  assert.equal(app.notices.filter(node => !node.removed).length, 1);
  app.edit('body-');
  app.edit('body-keyword');
  assert.equal(app.requests.length, 2);
  await app.advance(400);
  await app.listeners.focus();
  assert.equal(app.requests.length, 3);
  assert.equal(app.pageSummary.textContent, '1-12 / 31');
  assert.equal(app.notices.filter(node => !node.removed).length, 0);
});

test('404 does not auto-retry; unsearched pagination does not fetch an index', async () => {
  const idle = fixture({ query: '' });
  assert.equal(idle.requests.length, 0);
  assert.equal(idle.pageSummary.textContent, '13-24 / 31');
  const missing = fixture({ responses: [404] });
  await missing.listeners.focus();
  await missing.advance(350);
  assert.equal(missing.requests.length, 1);
  assert.equal(missing.pageSummary.textContent, '1-1 / 1');
});

for (const locale of ['en', 'ko', 'tw']) {
  test(locale + ': input reports all matches, not just the first 12 cards, after the index is ready', async () => {
    let resolveRequest;
    const app = fixture({query:'', locale, responses:[() => new Promise(resolve => { resolveRequest = resolve; })]});
    app.edit('body-keyword');
    await app.advance(400);
    assert.deepEqual(app.tracked, []);
    resolveRequest(app.index());
    await app.listeners.focus();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(app.tracked, [{name:'search',params:{results_count:31}}]);
    assert.equal(app.pageSummary.textContent, '1-12 / 31');
  });
}
test('sidebar submit supersedes pending typing and reports the final total only once', async () => {
  const app = fixture({query:''});
  app.edit('body-keyword');
  app.submit('body-keyword');
  await app.listeners.focus();
  await app.advance(400);
  assert.deepEqual(app.tracked, [{name:'search',params:{results_count:31}}]);
});
test('failed index does not report fallback zero as a full-search result', async () => {
  const app = fixture({query:'',responses:[404]});
  app.edit('missing-private@example.com');
  await app.advance(400);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(app.tracked, [{name:'search',params:{}}]);
  assert.equal(JSON.stringify(app.tracked), '[{"name":"search","params":{}}]');
});
test('ready index reports a real zero for a query with no matches', async () => {
  const app = fixture({query:''});
  app.edit('does-not-exist-private@example.com');
  await app.listeners.focus();
  await app.advance(400);
  assert.deepEqual(app.tracked, [{name:'search',params:{results_count:0}}]);
});

test('focus without a query preserves the total result label while the index loads', async () => {
  let resolveRequest;
  const app = fixture({query:'',responses:[() => new Promise(resolve => { resolveRequest = resolve; })]});
  assert.equal(app.result.textContent,'31');
  const pending = app.listeners.focus();
  assert.equal(app.result.textContent,'31');
  resolveRequest(app.index()); await pending;
  assert.equal(app.result.textContent,'31');
});
test('a stale debounced search is not sent after a newer query wins the index race', async () => {
  let resolveRequest;
  const app = fixture({query:'',responses:[() => new Promise(resolve => { resolveRequest = resolve; })]});
  app.edit('body-keyword');
  await app.advance(400);
  app.edit('not-found');
  await app.advance(400);
  resolveRequest(app.index());
  await app.listeners.focus();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(app.tracked,[{name:'search',params:{results_count:0}}]);
});

test('海外の検索順は新着順・関連度順を明示しても共有URLと再読込で復元される', async () => {
  for (const locale of ['en','ko','tw']) {
    const app = fixture({locale,query:'body-keyword',page:1});
    await app.listeners.focus();
    for (const sort of ['newest','oldest','updated','relevance']) {
      app.chooseSort(sort);
      assert.equal(app.start.searchParams.get('sort'), sort, locale);
      assert.equal(fixture({locale,sort:app.start.searchParams.get('sort')}).sortSelect.value, sort);
    }
  }
});

test('海外3言語の不完全な200応答を確定せず、同じ語とページのまま再試行できる', async () => {
  for (const locale of ['en','ko','tw']) for (const mode of ['empty','missing','duplicate','meta','bad-section','wrong-locale']) {
    let app;
    const invalid = () => {
      let rows = app.articles;
      if (mode === 'empty') rows = [];
      if (mode === 'missing') rows = rows.slice(0, 1);
      if (mode === 'duplicate') rows = [...rows.slice(1), rows.at(-1)];
      if (mode === 'meta') rows = rows.map(r => ({...r,sections:[{heading:'Title',text:''}]}));
      if (mode === 'bad-section') rows = [{...rows[0],sections:[null]},...rows.slice(1)];
      return { ok:true, status:200, json:async () => ({ version:1, locale:mode === 'wrong-locale' ? 'ja' : locale, articleCount: rows.length, articles:rows }) };
    };
    app = fixture({locale,responses:[() => Promise.resolve().then(invalid),200],query:'body-keyword',page:2});
    await app.listeners.focus();
    assert.equal(app.attr['aria-busy'], 'false', mode);
    assert.equal(app.notices.filter(n => !n.removed).length, 1, mode);
    assert.equal(app.pageSummary.textContent, '1-1 / 1', mode);
    await app.listeners.focus();
    assert.equal(app.fetchOptions[1].cache, 'reload', mode);
    assert.equal(app.notices.filter(n => !n.removed).length, 0, mode);
    assert.equal(app.pageSummary.textContent, '13-24 / 31', mode);
  }
});
test('不完全な200応答の仮結果を0件として計測しない', async () => {
  const broken = { ok:true,status:200,json:async()=>({version:1,locale:'en',articleCount:0,articles:[]}) };
  const app=fixture({query:'',responses:[()=>broken]});
  app.edit('no-such-guide'); await app.advance(400); await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(app.tracked,[{name:'search',params:{}}]);
});
