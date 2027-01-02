'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { createRuntime, basicResponse, request, ORIGIN } = require('./helpers/service-worker-runtime.cjs');

test('precache成功時だけ最新版をreload取得してskipWaitingする', async () => {
  const success = createRuntime();
  await success.fireInstall();

  assert.equal(success.addAllCalls.length, 1);
  assert.ok(success.addAllCalls[0].length > 0);
  assert.ok(success.addAllCalls[0].every(item => typeof item.url === 'string' && item.cache === 'reload'));
  assert.equal(success.skipWaitingCalls, 1);
  assert.equal(success.openedCaches.length, 1, 'install should open exactly one active cache');
  assert.ok(success.openedCaches[0], 'active cache name should be observable through caches.open');

  const failure = createRuntime({ installFailure: true });
  await assert.rejects(failure.fireInstall(), /precache failed/);
  assert.equal(failure.skipWaitingCalls, 0, 'precache失敗を握りつぶして有効化しています');
});

test('activateはPlayPointの古い世代だけを削除し現行cacheと他アプリcacheを残す', async () => {
  const probe = createRuntime();
  await probe.fireInstall();
  const currentCacheName = probe.openedCaches[0];

  const runtime = createRuntime({
    cacheNames: [
      'playpoint-calc-vold',
      currentCacheName,
      'other-app-cache'
    ]
  });

  await runtime.fireActivate();

  assert.deepEqual(runtime.deletedCaches, ['playpoint-calc-vold']);
  assert.equal(runtime.claimCalls, 1);
});

test('オンラインで温めなくても日本語ホームと日記の初回圏外描画に必要な配信資産が揃う', async () => {
  const root = path.join(__dirname, '..');
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const asset = (file, pattern) => {
    const value = read(file).match(pattern)?.[1];
    assert.ok(value, `${file}: ${pattern}`);
    return new URL(value, ORIGIN).href;
  };
  const dependencies = [
    [asset('index.html', /src="(js\/third-party\.js\?v=[a-z0-9]+)"/), 'script'],
    [asset('js/ui.js', /import\('(\/js\/home-experience\.js\?v=[a-z0-9]+)'/), 'script'],
    [asset('index.html', /src="(images\/calculation-flow-compact\.svg)"/), 'image'],
    ...Array.from(read('region-selector.css').matchAll(/url\("(images\/flags\/[^"]+)"\)/g), match => [
      new URL(match[1], ORIGIN).href, 'image'
    ]),
    ...['diary', 'weekly-experience-copy', 'storage-write-lock'].map(name => [`${ORIGIN}/js/${name}.js`, 'script'])
  ];
  assert.equal(dependencies.length, 12);
  let online = true;
  const worker = createRuntime({ cacheStorage: new Map(), networkHandler: async request => {
    if (!online) throw new Error(`Offline before first visits: ${request.url}`);
    return basicResponse(new URL(request.url).pathname);
  } });
  await worker.fireInstall();
  await worker.fireActivate();
  online = false;
  for (const [url, destination] of dependencies) {
    const result = await worker.fireFetch(request(url, { destination }));
    assert.equal(result.response?.label, new URL(url).pathname, url);
  }
  await worker.settleBackground();
});

test('旧版を使った後は日記と海外ページ用の既存資産を新世代でオフライン取得できる', async () => {
  const diaryModules = ['/js/diary.js', '/js/weekly-experience-copy.js', '/js/storage-write-lock.js'];
  const regionalAssets = [
    ['/en/', /\.\.\/js\/intl-copy-overrides\.js\?v=[^"]+/g, 'script'],
    ['/ko/', /\.\.\/visitor-thanks\.css\?v=[^"]+/g, 'style'],
    ['/tw/', /\.\.\/visitor-thanks\.css\?v=[^"]+/g, 'style'],
    ['/hk/', /\.\.\/visitor-thanks\.css\?v=[^"]+/g, 'style'],
    ['/ko/', /\.\.\/js\/intl-copy-overrides\.js\?v=[^"]+/g, 'script'],
    ['/tw/', /\.\.\/js\/intl-copy-overrides\.js\?v=[^"]+/g, 'script']
  ].map(([route, pattern, destination]) => {
    const html = fs.readFileSync(path.join(__dirname, '..', route, 'index.html'), 'utf8');
    const [asset] = html.match(pattern) || [];
    assert.ok(asset, route + ': 既存の画面資産が見つからない');
    return { url: new URL(asset, ORIGIN + route).href, destination };
  });
  const workerSource = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
  const oldCache = 'playpoint-calc-vold-diary';
  const oldSource = workerSource
    .replace(/const CACHE_NAME = '[^']+';/, "const CACHE_NAME = '" + oldCache + "';")
    .replace(/^.*['"]\.\/js\/(?:diary|weekly-experience-copy|storage-write-lock)\.js['"],\s*\n/gm, '');
  const cacheStorage = new Map();
  let generation = 'old';
  let online = true;
  const networkHandler = async request => {
    if (!online) throw new Error('offline');
    return basicResponse(generation + ':' + new URL(request.url).pathname);
  };
  const previous = createRuntime({ workerSource: oldSource, cacheStorage, networkHandler });
  await previous.fireInstall();
  await previous.fireActivate();
  for (const moduleUrl of diaryModules) {
    const url = ORIGIN + moduleUrl;
    assert.equal(cacheStorage.get(oldCache).has(url), false);
    await previous.fireFetch(request(url, { destination: 'script' }));
    await previous.settleBackground();
    assert.equal(cacheStorage.get(oldCache).get(url)?.label, 'old:' + moduleUrl + ':clone');
  }

  generation = 'new';
  const updated = createRuntime({ cacheStorage, networkHandler });
  await updated.fireInstall();
  const newCache = updated.openedCaches[0];
  assert.notEqual(newCache, oldCache, '旧版と新版でキャッシュを分ける');
  assert.ok(cacheStorage.has(oldCache), '有効化までは旧版を維持する');
  await updated.fireActivate();
  assert.deepEqual(updated.deletedCaches, [oldCache]);
  assert.equal(cacheStorage.has(oldCache), false);
  assert.equal(updated.claimCalls, 1);
  online = false;
  const page = await updated.fireFetch(request(ORIGIN + '/?mode=diary&week=current'));
  assert.equal(page.response.label, 'new:/');
  for (const [url, destination] of [
    ...diaryModules.map(moduleUrl => [ORIGIN + moduleUrl, 'script']),
    ...regionalAssets.map(asset => [asset.url, asset.destination])
  ]) {
    const result = await updated.fireFetch(request(url, { destination }));
    assert.equal(result.response?.label, 'new:' + new URL(url).pathname, url);
  }
  await updated.settleBackground();
});

test('GETかつ同一originの許可destinationだけをfetch処理する', async () => {
  const runtime = createRuntime();

  for (const unsafe of [
    request(`${ORIGIN}/api`, { method: 'POST', destination: 'document' }),
    request('https://example.com/app.js', { destination: 'script' }),
    request(`${ORIGIN}/sw.js`, { destination: 'script' }),
    request(`${ORIGIN}/nested/service-worker.js`, { destination: 'script' }),
    ...['/cms', '/cms/', '/cms/wp-login.php', '/cms/wp-admin/admin-post.php?preview=1', '/cms/wp-json/wp/v2/posts', '/cms/wp-content/uploads/private.png'].map(path => request(`${ORIGIN}${path}`, { destination: 'document' })),
    request(`${ORIGIN}/api`, { method: 'HEAD' }),
    ...['', 'audio', 'video', 'worker', 'object'].map(destination => request(`${ORIGIN}/api`, { destination }))
  ]) {
    const result = await runtime.fireFetch(unsafe);
    assert.equal(result.responded, false, unsafe.url);
  }

  assert.equal(runtime.fetchCalls.length, 0);
  for (const destination of ['document', 'style', 'script', 'image', 'font', 'manifest']) {
    assert.equal((await runtime.fireFetch(request(`${ORIGIN}/allowed-${destination}`, { destination }))).responded, true, destination);
  }
  assert.equal((await runtime.fireFetch(request(`${ORIGIN}/cms-guide.html`, { destination: 'document' }))).responded, true, '似た公開パスは除外しない');
  await runtime.settleBackground();
});

test('画面遷移はcacheがあってもnetwork-firstで更新し追跡queryをcache keyから外す', async () => {
  const pageKey = `${ORIGIN}/articles/guide.html`;
  const cached = basicResponse('cached');
  const network = basicResponse('fresh');
  const runtime = createRuntime({
    cacheEntries: new Map([[pageKey, cached]]),
    networkHandler: async () => network
  });

  const result = await runtime.fireFetch(
    request(`${pageKey}?utm_source=x&v=ignored#section`, { destination: 'document', mode: 'navigate' })
  );

  assert.equal(result.responded, true);
  assert.equal(result.response, network);
  assert.equal(runtime.fetchCalls.length, 1, 'cacheがある時もnetwork取得を先に試す必要があります');
  assert.equal(runtime.putCalls.length, 1);
  assert.equal(runtime.putCalls[0].key, pageKey);
});

test('画面遷移のnetwork失敗時は同一ページcache、なければトップへfallbackする', async () => {
  const cachedKey = `${ORIGIN}/cached/`;
  const fallbackKey = `${ORIGIN}/`;
  const cached = basicResponse('cached-page');
  const fallback = basicResponse('fallback');
  const runtime = createRuntime({
    cacheEntries: new Map([[cachedKey, cached], [fallbackKey, fallback]]),
    networkHandler: async () => { throw new Error('offline'); }
  });

  const cachedResult = await runtime.fireFetch(request(`${cachedKey}?utm_source=x`));
  assert.equal(cachedResult.response, cached);

  const fallbackResult = await runtime.fireFetch(request(`${ORIGIN}/missing/?utm_source=x`));
  assert.equal(fallbackResult.response.status, 302);
  assert.equal(fallbackResult.response.headers.get('location'), fallbackKey);
  assert.ok(runtime.matchCalls.includes(fallbackKey));
});

test('未保存記事の圏外・5xxは保存済み地域ホームの正規URLへ戻す', async () => {
  for (const region of ['en', 'ko', 'tw', 'hk', 'in']) {
    const home = ORIGIN + '/' + region + '/';
    const deep = home + 'article/uncached.html?utm_source=example';
    for (const offline of [true, false]) for (const regionalHomeCached of [true, false]) {
      const entries = new Map([[ORIGIN + '/', basicResponse('jp-home')]]);
      if (regionalHomeCached) entries.set(home, basicResponse('region-home'));
      const runtime = createRuntime({
        cacheEntries: entries,
        networkHandler: async () => {
          if (offline) throw Error('offline');
          return { ...basicResponse('unavailable'), ok: false, status: 503 };
        }
      });
      const destination = regionalHomeCached ? home : ORIGIN + '/';
      const redirect = (await runtime.fireFetch(request(deep))).response;
      assert.equal(redirect.status, 302);
      assert.equal(redirect.headers.get('location'), destination);
      // 二度目は同じURLのキャッシュを返し、リダイレクトループを作らない。
      assert.equal((await runtime.fireFetch(request(destination))).response, entries.get(destination));
      assert.equal(entries.size, regionalHomeCached ? 2 : 1);
      await runtime.settleBackground();
    }
  }
});

test('圏外の旧URLは同一の保存済み正規ページへ必要な状態だけを引き継ぐ', async () => {
  for (const [legacy, target, state] of [
    ['/blog/index.html', '/blog/', 'pp_q=gift&sort=oldest'],
    ['/blog/page/2/index.html', '/blog/page/2/', 'pp_q=credit'],
    ['/blog/page/2', '/blog/page/2/', 'page=2'],
    ['/en/articles/index.html','/en/articles/','q=weekly'],
    ['/articles', '/blog/', 'category=games'],
    ['/hk/articles', '/tw/articles/', 'pp_q=test'],
    ['/index.html','/','mode=diary&week=current'],
    ['/en','/en/','mode=reverse&amount=150'],
    ['/ko/index.html','/ko/','mode=reverse&eligible=0'],
    ['/in/articles','/en/articles/','pp_q=test'],
    ['/points-cost','/points-cost/','points=3'],
    ['/latest/index.html','/latest/','filter=ended']
  ]) for (const status of ['offline', 503, 404, 200]) {
    const home = basicResponse('home'), exact = basicResponse('canonical-page');
    const url = ORIGIN + legacy + '?' + state + '&utm_source=private&token=private&next=https%3A%2F%2Fexample.com';
    const entries = new Map([[ORIGIN+'/', home],[ORIGIN+target, exact]]);
    const mock = createRuntime({ cacheEntries: entries, networkHandler: async () => {
      if (status === 'offline') throw Error('offline');
      return { ...basicResponse('server'), status, ok: status === 200 };
    }});
    const first = (await mock.fireFetch(request(url))).response;
    if (status === 404 || status === 200) { assert.equal(first.status, status); continue; }
    const location = first.headers.get('location');
    assert.equal(first.status, 302);
    assert.equal(location, ORIGIN + target + '?' + state.replace(/^q=/,'pp_q='), legacy);
    assert.equal((await mock.fireFetch(request(location))).response, exact, '同一ページから転送を繰り返さない');
    assert.ok(mock.matchCalls.every(key => !String(key).includes('?')), '個人の検索・計算条件をキャッシュキーに入れない');
    await mock.settleBackground();
  }
  for (const [legacy, target, expected] of [
    ['/index.html?mode=reverse&amount=100&amount=200','/','?mode=reverse&amount=100&amount=200'],
    ['/points-cost/index.html?points=4&points=9999','/points-cost/','?points=4&points=9999'],
    ['/blog/index.html?q=legacy&pp_q=official&pp_q=second','/blog/','?pp_q=official&pp_q=second'],
    ['/blog/index.html?q=a&q=b','/blog/','?pp_q=a&pp_q=b']
  ]) {
    const mock = createRuntime({cacheEntries:new Map([[ORIGIN+target,basicResponse('canonical-page')]]),networkHandler:async()=>{throw Error('offline');}});
    assert.equal((await mock.fireFetch(request(ORIGIN+legacy))).response.headers.get('location'), ORIGIN+target+expected);
    await mock.settleBackground();
  }
  const cacheEntries = new Map([[ORIGIN+'/',basicResponse('home')],[ORIGIN+'/unknown/',basicResponse('other')]]);
  const mock = createRuntime({cacheEntries,networkHandler:async()=>{throw Error('offline');}});
  assert.equal((await mock.fireFetch(request(ORIGIN+'/unknown?mode=reverse'))).response.headers.get('location'), ORIGIN+'/', '未知の末尾スラッシュや別ページに条件を渡さない');
  assert.equal((await mock.fireFetch(request(ORIGIN+'/calculator.html?mode=main&points=100'))).response.headers.get('location'), ORIGIN+'/', '廃止済みの計算機パスを復活させず条件も引き継がない');
  await mock.settleBackground();
});

test('静的assetのcache keyは版番号vだけを残し追跡queryを捨てる', async () => {
  const runtime = createRuntime();
  const result = await runtime.fireFetch(
    request(`${ORIGIN}/js/main.js?v=abc123&utm_source=x&ref=share`, { destination: 'script', mode: 'cors' })
  );

  assert.equal(result.responded, true);
  assert.ok(runtime.matchCalls.includes(`${ORIGIN}/js/main.js?v=abc123`));
  assert.equal(runtime.putCalls[0].key, `${ORIGIN}/js/main.js?v=abc123`);
});

// SW07: Cache APIが使えなくても、取得できた応答を古いページ／空応答へ差し替えない。
test('閲覧時のcache open・match・put失敗は正常なnetwork応答を失わせない', async () => {
  for (const destination of ['document', 'script']) {
    for (const failure of ['open', 'match', 'put']) {
      const fresh = basicResponse(`fresh-${destination}-${failure}`);
      const runtime = createRuntime({
        openFailure: failure === 'open', matchFailure: failure === 'match',
        putHandler: async () => { if (failure === 'put') throw new Error('quota unavailable'); },
        networkHandler: async () => fresh
      });
      const result = await runtime.fireFetch(request(`${ORIGIN}/resource`, { destination }));
      assert.equal(result.response, fresh, `${destination}/${failure}: 正常なnetwork応答を保持`);
      await runtime.settleBackground();
    }
  }
});

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

test('サーバー障害は同じ地域の保存画面へ戻り、保存がなければ元のエラーを保つ', async () => {
  for (const status of [500, 502, 503, 504]) {
    for (const region of ['', 'en/', 'ko/', 'tw/', 'hk/', 'in/']) {
      const key = `${ORIGIN}/${region}`;
      const cached = basicResponse('same-region');
      const root = basicResponse('root-fallback');
      const failure = { ...basicResponse('server-error'), ok: false, status };
      const runtime = createRuntime({
        cacheEntries: new Map([[`${ORIGIN}/`, root], [key, cached]]),
        networkHandler: async () => failure
      });
      assert.equal((await runtime.fireFetch(request(key))).response, cached);
      await runtime.settleBackground();
      assert.equal(runtime.putCalls.length, 0);
    }
    const failure = { ...basicResponse('server-error'), ok: false, status };
    const empty = createRuntime({ networkHandler: async () => failure });
    assert.equal((await empty.fireFetch(request(`${ORIGIN}/`))).response, failure);
    await empty.settleBackground();
  }
});

test('記事・画像の保存件数を制限し、必須起動資産と地域別入口は残す', async () => {
  const runtime = createRuntime();
  await runtime.fireInstall();
  const coreUrls = runtime.addAllCalls[0].map(item => new URL(item.url, `${ORIGIN}/`).href);
  for (const url of coreUrls) runtime.cacheEntries.set(url, basicResponse('core'));
  for (let index = 0; index < 135; index++) {
    const url = `${ORIGIN}/articles/ogp/extra-${index}.jpg`;
    await runtime.fireFetch(request(url, { destination: 'image' }));
    await runtime.settleBackground();
  }
  assert.ok(coreUrls.every(url => runtime.cacheEntries.has(url)), '必須資産を削除しない');
  const extra = [...runtime.cacheEntries.keys()].filter(url => !coreUrls.includes(url));
  assert.equal(extra.length, 100);
  assert.equal(runtime.cacheEntries.has(`${ORIGIN}/articles/ogp/extra-0.jpg`), false);
  assert.equal(runtime.cacheEntries.has(`${ORIGIN}/articles/ogp/extra-134.jpg`), true);
});

test('旧版で増えた保存内容は有効化時と容量不足時にも必須資産を残して整理する', async () => {
  for (const stage of ['activate', 'quota']) {
    const runtime = createRuntime({ putHandler: async () => { throw new Error('quota'); } });
    await runtime.fireInstall();
    const core = runtime.addAllCalls[0].map(item => new URL(item.url, `${ORIGIN}/`).href);
    for (const url of core) runtime.cacheEntries.set(url, basicResponse('core'));
    for (let index = 0; index < 135; index++) runtime.cacheEntries.set(`${ORIGIN}/old-${index}.jpg`, basicResponse('old'));
    if (stage === 'activate') await runtime.fireActivate();
    else {
      const fresh = await runtime.fireFetch(request(`${ORIGIN}/new.jpg`, { destination: 'image' }));
      assert.equal(fresh.response.label, 'network', '容量不足でも正常応答を返す');
      await runtime.settleBackground();
    }
    assert.ok(core.every(url => runtime.cacheEntries.has(url)));
    assert.equal(runtime.cacheEntries.size, core.length + 100);
  }
});

test('静的cache hitは即応答し、再取得と保存の完了までfetch eventを延長する', async () => {
  const key = `${ORIGIN}/js/main.js?v=current`;
  const cached = basicResponse('cached');
  const fresh = basicResponse('fresh');
  const network = deferred();
  const stored = deferred();
  const runtime = createRuntime({
    cacheEntries: new Map([[key, cached]]),
    networkHandler: () => network.promise,
    putHandler: () => stored.promise
  });
  const response = runtime.fireFetch(request(key, { destination: 'script' }));
  try {
    const pending = Symbol('networkを待っている');
    const result = await Promise.race([response, new Promise(resolve => setImmediate(() => resolve(pending)))]);
    assert.notEqual(result, pending, 'cache hitがnetwork完了を待っている');
    assert.equal(result.response, cached, 'network完了を待たず既存資産を返す');
    assert.ok(runtime.background.length > 0, '再取得をevent.waitUntilへ渡していない');
    let finished = false;
    const background = runtime.settleBackground().then(() => { finished = true; });
    network.resolve(fresh);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(finished, false, '保存が終わる前にイベント延長が完了している');
    stored.resolve();
    await background;
    assert.equal(runtime.cacheEntries.get(key).label, 'fresh:clone');
  } finally {
    network.resolve(fresh); stored.resolve();
    await Promise.allSettled([response, ...runtime.background]);
  }
});

test('静的資産の再取得失敗は既存cacheを保ち、cache missでは明示的にrejectする', async () => {
  const key = `${ORIGIN}/style.css?v=current`;
  const cached = basicResponse('cached');
  const offline = async () => { throw new Error('offline'); };
  const hit = createRuntime({ cacheEntries: new Map([[key, cached]]), networkHandler: offline });
  assert.equal((await hit.fireFetch(request(key, { destination: 'style' }))).response, cached);
  await hit.settleBackground();
  assert.equal(hit.putCalls.length, 0);
  for (const destination of ['style', 'document']) {
    const miss = createRuntime({ networkHandler: offline });
    await assert.rejects(miss.fireFetch(request(`${ORIGIN}/missing`, { destination })), /offline/);
    await miss.settleBackground();
  }
});

test('HTTPエラー・非basic応答は返してもcacheへ保存せず正常cacheを上書きしない', async () => {
  for (const destination of ['document', 'script']) {
    for (const response of [
      { ...basicResponse('not-found'), ok: false, status: 404 },
      { ...basicResponse('server-error'), ok: false, status: 503 },
      { ...basicResponse('opaque'), type: 'opaque' },
      { ...basicResponse('cors'), type: 'cors' }
    ]) {
      const key = `${ORIGIN}/resource`;
      const previous = basicResponse('previous');
      const entries = destination === 'document' ? new Map([[key, previous]]) : new Map();
      const runtime = createRuntime({ cacheEntries: entries, networkHandler: async () => response });
      const expected = destination === 'document' && response.status >= 500 ? previous : response;
      assert.equal((await runtime.fireFetch(request(key, { destination }))).response, expected);
      if (destination === 'document') assert.equal(entries.get(key), previous);
      await runtime.settleBackground();
      assert.equal(runtime.putCalls.length, 0, `${destination}/${response.label}`);
    }
  }
});

test('初回installのcache open失敗を握りつぶさずskipWaitingもclaimもしない', async () => {
  const runtime = createRuntime({ openFailure: true });
  await assert.rejects(runtime.fireInstall(), /cache open unavailable/);
  assert.equal(runtime.skipWaitingCalls, 0);
  assert.equal(runtime.claimCalls, 0);
});

test('異なる資産版は追跡queryが違っても混線せず、network失敗で別版を返さない', async () => {
  const oldKey = `${ORIGIN}/js/main.js?v=old`;
  const old = basicResponse('old');
  const runtime = createRuntime({
    cacheEntries: new Map([[oldKey, old]]),
    networkHandler: async () => { throw new Error('offline'); }
  });
  assert.equal((await runtime.fireFetch(request(`${oldKey}&utm_source=a`, { destination: 'script' }))).response, old);
  await assert.rejects(runtime.fireFetch(request(`${ORIGIN}/js/main.js?v=new&utm_source=a`, { destination: 'script' })), /offline/);
  await runtime.settleBackground();
});

test('応答しない通信や本文は待機上限で同一ページcacheへ戻る', async () => {
  const cached = basicResponse('cached-page');
  for (const bodyStall of [false, true]) {
    const runtime = createRuntime({
      cacheEntries: new Map([[ORIGIN + '/', cached]]),
      networkHandler: bodyStall ? async () => ({
        ...basicResponse('headers-only'),
        clone() { return { arrayBuffer: () => new Promise(() => {}) }; }
      }) : () => new Promise(() => {}),
      timers: { setTimeout: callback => setImmediate(callback), clearTimeout: clearImmediate }
    });
    assert.equal((await runtime.fireFetch(request(ORIGIN + '/'))).response, cached);
    await runtime.settleBackground();
  }
});

test('未保存の静的資産の通信停滞は上限で失敗し、HTMLを返さない', async () => {
  const runtime = createRuntime({
    networkHandler: () => new Promise(() => {}),
    timers: { setTimeout: callback => setImmediate(callback), clearTimeout: clearImmediate }
  });
  await assert.rejects(runtime.fireFetch(request(ORIGIN + '/js/missing.js', { destination: 'script' })), /上限/);
  await runtime.settleBackground();
});

test('取得できた画面・未保存資産はcache保存の完了を待たず返る', async () => {
  for (const destination of ['document', 'script']) {
    const stored = deferred();
    const fresh = basicResponse('fresh');
    const runtime = createRuntime({ putHandler: () => stored.promise, networkHandler: async () => fresh });
    const response = runtime.fireFetch(request(ORIGIN + '/resource', { destination }));
    try {
      const pending = Symbol('保存待ち');
      const result = await Promise.race([response, new Promise(resolve => setImmediate(() => resolve(pending)))]);
      assert.notEqual(result, pending);
      assert.equal(result.response, fresh);
    } finally { stored.resolve(); await runtime.settleBackground(); }
  }
});
