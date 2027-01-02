'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  KEY,
  RECOVERY_KEY,
  BLOG_KEY,
  BLOG_RECOVERY_KEY,
  makeStore,
  validateReadingStore,
  validateBlogSettings,
  installArticleStorageSafety
} = require('../js/reading-library.js');

function targetWith(entries = {}) {
  class FakeStorage {
    constructor(initialEntries = {}) {
      this.values = new Map(Object.entries(initialEntries).map(([key, value]) => [key, String(value)]));
    }
    getItem(key) { return this.values.has(String(key)) ? this.values.get(String(key)) : null; }
    setItem(key, value) { this.values.set(String(key), String(value)); }
    removeItem(key) { this.values.delete(String(key)); }
  }
  return {
    Storage: FakeStorage,
    localStorage: new FakeStorage(entries),
    sessionStorage: new FakeStorage(),
    console: { warn() {} }
  };
}

const articleA = { path: '/articles/a.html', title: 'A' };
const validReading = JSON.stringify({ saved: [articleA], recent: [], historyEnabled: true });
const validBlog = JSON.stringify({ theme: 'dark', sortNewestFirst: true });

test('記事保存とブログ設定は現行schemaだけを正常値として受け入れる', () => {
  assert.equal(validateReadingStore(JSON.parse(validReading)), true);
  assert.equal(validateReadingStore({ saved: [articleA, articleA], recent: [], historyEnabled: true }), false);
  assert.equal(validateReadingStore({ saved: [{ ...articleA, path: '/games/fgo/pity-cost/index.html' }] }), false);
  assert.equal(validateReadingStore({ saved: [], recent: [], historyEnabled: 'yes' }), false);
  assert.equal(validateBlogSettings({ theme: 'light', sortNewestFirst: false }), true);
  assert.equal(validateBlogSettings({ theme: 'dark', sortNewestFirst: true, legacyPreference: 'keep' }), true);
  assert.equal(validateBlogSettings({ theme: 'blue' }), false);
  assert.equal(validateBlogSettings([]), false);
});

test('壊れた記事保存JSONは最初の正常置換前にrawのまま退避する', () => {
  const target = targetWith({ [KEY]: '{broken' });
  assert.equal(installArticleStorageSafety(target, () => '2026-09-17T00:00:00.000Z'), true);

  target.localStorage.setItem(KEY, validReading);

  assert.equal(target.localStorage.getItem(KEY), validReading);
  assert.deepEqual(JSON.parse(target.localStorage.getItem(RECOVERY_KEY)), {
    version: 1,
    sourceKey: KEY,
    reason: 'malformed-json',
    capturedAt: '2026-09-17T00:00:00.000Z',
    raw: '{broken'
  });
});

test('読み取れるが不正な記事保存schemaは表示時に正規化でき、書き換え前に元rawを退避する', () => {
  const invalidRaw = JSON.stringify({
    saved: [articleA, articleA],
    recent: [{ path: '/games/fgo/pity-cost/index.html', title: 'FGO' }],
    historyEnabled: true
  });
  const target = targetWith({ [KEY]: invalidRaw });
  installArticleStorageSafety(target, () => '2026-09-17T00:00:00.000Z');
  const store = makeStore(target.localStorage);

  assert.deepEqual(store.read().saved, [articleA]);
  assert.deepEqual(store.read().recent, [{ path: '/games/fgo/pity-cost/', title: 'FGO' }]);
  store.remove('saved', articleA.path);

  assert.equal(JSON.parse(target.localStorage.getItem(RECOVERY_KEY)).raw, invalidRaw);
  assert.deepEqual(store.read().saved, []);
});

test('壊れたブログ設定は既定値扱いで読ませつつ、最初の正常保存前に退避する', () => {
  const target = targetWith({ [BLOG_KEY]: '{broken' });
  installArticleStorageSafety(target, () => '2026-09-17T00:00:00.000Z');

  assert.equal(target.localStorage.getItem(BLOG_KEY), null);
  target.localStorage.setItem(BLOG_KEY, validBlog);

  assert.equal(target.localStorage.getItem(BLOG_KEY), validBlog);
  const recovery = JSON.parse(target.localStorage.getItem(BLOG_RECOVERY_KEY));
  assert.equal(recovery.raw, '{broken');
  assert.equal(recovery.reason, 'malformed-json');
});

test('将来versionは現行runtimeから隠し、downgrade前に退避する', () => {
  for (const [key, recoveryKey, futureValue, replacement] of [
    [KEY, RECOVERY_KEY, { version: 2, saved: [articleA] }, JSON.parse(validReading)],
    [BLOG_KEY, BLOG_RECOVERY_KEY, { version: 2, theme: 'light' }, JSON.parse(validBlog)]
  ]) {
    const futureRaw = JSON.stringify(futureValue);
    const target = targetWith({ [key]: futureRaw });
    installArticleStorageSafety(target);
    assert.equal(target.localStorage.getItem(key), null);
    target.localStorage.setItem(key, JSON.stringify(replacement));
    const recovery = JSON.parse(target.localStorage.getItem(recoveryKey));
    assert.equal(recovery.raw, futureRaw);
    assert.equal(recovery.reason, 'future-version');
  }
});

test('不正な置換と異なる既存recoveryは元データを変更せず拒否する', () => {
  const target = targetWith({
    [BLOG_KEY]: validBlog,
    [RECOVERY_KEY]: JSON.stringify({ version: 1, sourceKey: KEY, raw: '{older' }),
    [KEY]: '{newer'
  });
  installArticleStorageSafety(target);

  assert.throws(() => target.localStorage.setItem(BLOG_KEY, JSON.stringify({ theme: 'blue' })), /refused to write invalid data/);
  assert.equal(target.localStorage.getItem(BLOG_KEY), validBlog);
  assert.throws(() => target.localStorage.setItem(KEY, validReading), /different recovery copy already exists/);
  assert.equal(target.localStorage.getItem(KEY), '{newer');
});

test('guardは反復導入可能で、sessionStorageと無関係なlocalStorageを変更しない', () => {
  const target = targetWith();
  assert.equal(installArticleStorageSafety(target), true);
  assert.equal(installArticleStorageSafety(target), true);

  target.sessionStorage.setItem(KEY, '{not-json');
  target.localStorage.setItem('unrelated', '{not-json');

  assert.equal(target.sessionStorage.getItem(KEY), '{not-json');
  assert.equal(target.localStorage.getItem('unrelated'), '{not-json');
});

test('explicit recovery backs up corrupt data, preserves other keys, and rejects conflicting or future backups', () => {
  const {recoverStore} = require('../js/reading-library.js');
  const target = targetWith({[KEY]:'{broken', diary:'untouched'});
  installArticleStorageSafety(target);
  assert.equal(recoverStore(target.localStorage,()=> '2026-09-19T00:00:00Z'),true);
  assert.equal(JSON.parse(target.localStorage.getItem(RECOVERY_KEY)).raw,'{broken');
  assert.deepEqual(makeStore(target.localStorage).read(),{saved:[],recent:[],historyEnabled:true});
  assert.equal(target.localStorage.getItem('diary'),'untouched');
  assert.equal(recoverStore(target.localStorage),false);
  const conflict = targetWith({[KEY]:'{new', [RECOVERY_KEY]:JSON.stringify({sourceKey:KEY,raw:'{old'})});
  installArticleStorageSafety(conflict);
  assert.throws(()=>recoverStore(conflict.localStorage),e=>e.code==='recovery_conflict');
  assert.equal(conflict.localStorage.getItem(KEY),'{new');
  const raw = JSON.stringify({version:2,saved:[articleA]});
  const future = targetWith({[KEY]:raw}); installArticleStorageSafety(future);
  assert.throws(()=>makeStore(future.localStorage).visit(articleA),e=>e.code==='future_version');
  assert.throws(()=>recoverStore(future.localStorage),e=>e.code==='future_version');
  assert.equal(future.localStorage.values.get(KEY),raw);
  assert.equal(future.localStorage.getItem(RECOVERY_KEY),null);
});

test('履歴停止・連続再訪などの無変更操作は、別タブの更新を上書きしない', () => {
  let writes = 0;
  let raw = JSON.stringify({ saved: [], recent: [], historyEnabled: false });
  let concurrentUpdate;
  const storage = {
    getItem() {
      const snapshot = raw;
      if (concurrentUpdate) { raw = concurrentUpdate; concurrentUpdate = null; }
      return snapshot;
    },
    setItem(key, value) { writes++; raw = value; }
  };
  const store = makeStore(storage);
  concurrentUpdate = JSON.stringify({ saved: [articleA], recent: [], historyEnabled: false });
  store.visit(articleA);
  assert.deepEqual(store.read().saved, [articleA]);
  assert.equal(writes, 0);
  store.history(true);
  store.visit(articleA);
  assert.equal(writes, 2);
  store.visit(articleA);
  store.history(true);
  store.remove('recent', '/articles/missing.html');
  assert.equal(writes, 2);
  store.visit({ ...articleA, title: 'Updated' });
  assert.equal(writes, 3, '同じ記事でもタイトル更新は保存する');
  store.clear('recent');
  store.clear('recent');
  assert.equal(writes, 4);
  store.toggle({path: articleA.path});
  assert.deepEqual(store.read().saved, [], '既存toggleのpathのみの解除も維持');
  store.toggle({path: articleA.path});
  assert.deepEqual(store.read().saved, [], 'タイトルなしの新規項目を増やさない');
});

test('failed backup writes leave the original unreadable value unchanged', () => {
  const {recoverStore} = require('../js/reading-library.js');
  let raw = '{broken';
  const writes = [];
  const storage = {
    getItem: key => key === KEY ? raw : null,
    setItem(key, value) {
      writes.push(key);
      if (key === RECOVERY_KEY) throw Error('quota');
      if (key === KEY) raw = value;
    }
  };
  assert.throws(()=>recoverStore(storage),/quota/);
  assert.equal(raw,'{broken');
  assert.deepEqual(writes, [RECOVERY_KEY], '元データへの書込は退避成功後だけ');
});


test('open reading library recovers in place after another tab repairs stored data', async () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const path = require('node:path');
  const source = fs.readFileSync(path.join(__dirname, '../js/reading-library.js'), 'utf8')
    .replace("import(moduleHref)", 'Promise.resolve(mockLockModule)');
  const settled = () => new Promise(resolve => setImmediate(resolve));
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.dataset = {}; this.handlers = {}; this.textContent = ''; this.isConnected = true; }
    setAttribute(name, value) { this.attrs[name] = String(value); }
    getAttribute(name) { return this.attrs[name] ?? null; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    addEventListener(type, callback) { (this.handlers[type] ||= []).push(callback); }
    click() { for (const fn of this.handlers.click || []) fn({}); }
    querySelector() { return null; }
    closest() { return null; }
  }
  for (const locale of ['ja', 'en', 'ko', 'tw']) for (const localLibrary of [false, true]) for (const initial of ['malformed', 'future', 'valid-then-malformed', 'read-only']) {
    const articlePath = (locale === 'ja' ? '' : '/' + locale) + '/articles/qa.html';
    const article = {path: articlePath, title: 'QA'};
    const valid = JSON.stringify({saved: [], recent: [], historyEnabled: false});
    const raw = initial === 'read-only' ? JSON.stringify({saved:[article],recent:[],historyEnabled:true})
      : initial === 'malformed' ? '{broken' : initial === 'future' ? JSON.stringify({version: 2}) : valid;
    const entries = new Map([[KEY, raw]]);
    let writes = 0, renderEvents = 0;
    class Storage {
      getItem(key) { return entries.get(key) ?? null; }
      setItem(key, value) { writes++; if (initial === 'read-only') throw Error('read only'); entries.set(key, String(value)); }
      removeItem(key) { entries.delete(key); }
    }
    const h1 = new Element('h1'); h1.textContent = 'QA';
    const tools = new Element('div');
    const panel = new Element('details');
    const document = {
      readyState: 'complete',
      createElement: tag => new Element(tag),
      createElementNS: (_, tag) => new Element(tag),
      createTextNode: value => value,
      querySelectorAll: () => [],
      getElementById: id => id === 'reading-library' && localLibrary ? panel : null,
      querySelector(selector) {
        if (selector === 'main h1, h1') return h1;
        if (selector === '[data-reading-tools]') return tools;
        if (selector === '.guide-header' && localLibrary) return new Element('header');
        return null;
      },
    };
    const handlers = new Map();
    const root = {
      document, Storage, localStorage: new Storage(),
      location:{pathname: articlePath, href: 'https://playpoint-sim.com' + articlePath, origin: 'https://playpoint-sim.com', hash: ''},
      URL, console, mockLockModule: { withStorageWriteLock: async (key, action) => { assert.equal(key, KEY); return action(); } },
      CustomEvent: class { constructor(type) {this.type = type;} },
      addEventListener(type, fn) { if (!handlers.has(type)) handlers.set(type, []); handlers.get(type).push(fn); },
      dispatchEvent(event) { if(event.type === 'playpoint:reading-library-change') renderEvents++; }
    };
    vm.runInNewContext(source, root);
    await settled();
    const events = handlers.get('storage');
    const notify = key => events.forEach(fn => fn({key}));
    const button = tools.children[0], buttonStatus = tools.children[2];
    const panelStatus = localLibrary ? panel.children.at(-1) : null;
    const label = [locale, localLibrary, initial].join('/');
    if (initial === 'read-only') {
      assert.equal(button.getAttribute('aria-pressed'), 'true', label + ' 閲覧記録の保存に失敗しても保存済みを表示');
      assert.equal(button.children[1].textContent, root.PlayPointReading.COPY[locale][1], label);
      assert.ok(buttonStatus.textContent, label + ' 現在のエラー表示は残す');
      assert.equal(raw, entries.get(KEY), label);
      if (localLibrary) for (const initialEnabled of [true, false]) {
        const persisted = JSON.stringify({ saved: [article], recent: [], historyEnabled: initialEnabled });
        entries.set(KEY, persisted); notify(KEY);
        const checkbox = panel.children[2].children[0].children[0];
        checkbox.checked = !initialEnabled; await checkbox.handlers.change[0]();
        assert.equal(checkbox.checked, initialEnabled, label + ' 失敗した履歴変更を見かけだけ確定しない');
        assert.equal(entries.get(KEY), persisted);
        assert.ok(panelStatus.textContent);
      }
      continue;
    }
    if (initial === 'valid-then-malformed') {
      entries.set(KEY, '{broken after opening');
      notify(KEY);
    }
    assert.ok(buttonStatus.textContent, label);
    if (localLibrary) assert.ok(panelStatus.textContent, label);
    assert.equal(button.getAttribute('aria-pressed'), 'false', label);
    const recovered = JSON.stringify({saved:[article],recent:[],historyEnabled:false});
    entries.set(KEY,recovered);
    const oldWrites = writes, oldRenders = renderEvents;
    notify('unrelated-key');
    assert.ok(buttonStatus.textContent, label);
    assert.equal(writes,oldWrites,label);
    notify(KEY);
    assert.equal(events.length,1,label);
    assert.equal(button.getAttribute('aria-pressed'),'true',label);
    assert.equal(buttonStatus.textContent,'',label);
    if (localLibrary) {
      assert.equal(panelStatus.textContent,'',label);
      assert.equal(renderEvents,oldRenders+1,label);
    }
    assert.equal(entries.get(KEY),recovered,label);
    assert.equal(writes,oldWrites,label);
    // 未通知の別タブで、先に同じ保存/解除操作を完了した場合。
    entries.set(KEY, valid); button.click(); await settled();
    assert.equal(button.getAttribute('aria-pressed'), 'false', label);
    assert.equal(entries.get(KEY), valid, label + ' 解除を押して再保存しない');
    entries.set(KEY, recovered); button.click(); await settled();
    assert.equal(button.getAttribute('aria-pressed'), 'true', label);
    assert.equal(entries.get(KEY), recovered, label + ' 保存を押して解除しない');
    assert.equal(writes,oldWrites, label + ' 既に所望の状態なら書き込まない');
    button.click(); await settled();
    assert.equal(button.getAttribute('aria-pressed'),'false',label);
    assert.deepEqual(JSON.parse(entries.get(KEY)).saved,[],label);
    assert.equal(writes,oldWrites+1,label);
    assert.equal(buttonStatus.textContent,'',label + ' successful removal must not shift the button');
    assert.equal(button.children[1].textContent, root.PlayPointReading.COPY[locale][0], label);
    button.click(); await settled();
    assert.equal(button.getAttribute('aria-pressed'),'true',label);
    assert.equal(button.children[1].textContent, root.PlayPointReading.COPY[locale][1], label);
    assert.equal(buttonStatus.textContent,'',label + ' successful save must not shift the button');
    assert.deepEqual(JSON.parse(entries.get(KEY)).saved,[article],label);
    assert.equal(writes,oldWrites+2,label);
    button.click(); await settled();
    assert.equal(button.getAttribute('aria-pressed'),'false',label);
    assert.equal(buttonStatus.textContent,'',label);
    assert.deepEqual(JSON.parse(entries.get(KEY)).saved,[],label);
    assert.equal(writes,oldWrites+3,label);
    entries.set(KEY,'{broken again');notify(KEY);
    assert.ok(buttonStatus.textContent, label + ' actual storage errors remain visible');
    entries.delete(KEY);notify(null);
    assert.equal(buttonStatus.textContent,'',label);
    if (localLibrary) assert.equal(panelStatus.textContent,'',label);
    assert.equal(entries.has(KEY),false,label);
  }
});


test('一括削除は確認時に見えていた同一項目だけを1回で書き込み、後から加わった記録を保持する', () => {
  const b = {path:'/articles/b.html',title:'B'}, c = {path:'/articles/c.html',title:'C'};
  const before = {saved:[{...articleA,title:'新しいタイトル'},b,c],recent:[b],historyEnabled:false};
  const target = targetWith({[KEY]:JSON.stringify(before)});
  let n = 0; const original = target.localStorage.setItem.bind(target.localStorage);
  target.localStorage.setItem = (k,v) => {n++; original(k,v);};
  const store = makeStore(target.localStorage);
  store.removeShown('saved',[articleA,b]);
  assert.deepEqual(store.read(),{...before,saved:[before.saved[0],c]});
  assert.equal(n,1);
  store.removeShown('saved',[articleA,b]); assert.equal(n,1);
  target.localStorage.setItem = () => {throw new Error('quota');};
  assert.throws(()=>store.removeShown('saved',[c]),/quota/);
  assert.deepEqual(store.read().saved,[before.saved[0],c]);
});
