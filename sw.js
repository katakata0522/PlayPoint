'use strict';

const CACHE_PREFIX = 'playpoint-calc-v';
const CACHE_NAME = 'playpoint-calc-v20261230_1548-6d031e7d';
// 計算機・日記と記事一覧の起動画面を先読みし、個別の記事は閲覧時に保存する。
const ASSETS = [
  './js/ad-url-privacy.js?v=23412c06ee',
  './',
  './style.css?v=fd92e7bf68',
  './region-selector.css?v=01460f47c6',
  './visitor-thanks.css?v=d8a0258873',
  './favicon.svg',
  './manifest.json',
  './pwa-launch.html',
  './blog/',
  './articles/home-screen.css?v=7c11aaa3ac',
  './blog/style.css?v=eb8464134d',
  './icon-192.png',
  './icon-512.png',
  './js/analytics-core.js?v=df7758e9f5',
  './js/config.js',
  './js/ui.js',
  './js/calculator.js',
  './js/calculator-core.js',
  './js/calculator-result-view.js',
  './js/region-rules.js',
  './js/share.js',
  './js/main-calculator-ui.js?v=b6f5d78d32',
  './js/main.js?v=ae8f25bf9f',
  './js/intl-copy-overrides.js?v=ea8aab7ba1',
  './js/third-party.js?v=e4d8b53a98',
  './js/consent.js?v=8c5b4cd6f2',
  './js/weekly-reward-ui.js?v=12723362b0',
  './js/home-experience.js?v=e612b103ca',
  './js/home-back-to-top.js',
  './images/flags/jp.svg',
  './images/flags/us.svg',
  './images/flags/kr.svg',
  './images/flags/tw.svg',
  './images/flags/hk.svg',
  './images/flags/in.svg',
  './images/calculation-flow-compact.svg',
  './js/diary.js',
  './js/weekly-experience-copy.js',
  './js/web-vitals.js',
  './js/region-navigation.js',
  './js/region-expansion-config.js',
  './js/result-navigation-config.js',
  './js/language-suggestion.js',
  './js/first-view.js',
  './js/calendar-reminder.js',
  './js/pwa-install.js',
  './js/home-screen-install.js',
  './js/widget-referral.js',
  './js/service-worker-registration.js',
  './js/calculator-funnel-analytics.js',
  './en/',
  './ko/',
  './tw/',
  './hk/',
  './in/'
];

// インストール時に静的アセットをキャッシュ
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        // キャッシュインストール時にHTTPキャッシュをバイパスし、必ずサーバーから最新版を取得
        const bypassRequests = ASSETS.map(url => new Request(url, { cache: 'reload' }));
        return cache.addAll(bypassRequests).then(() => self.skipWaiting());
      })
  );
});

// アクティベート時に古いキャッシュを破棄
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache.startsWith(CACHE_PREFIX) && cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    }).then(async () => {
      if (self.registration?.navigationPreload) {
        await self.registration.navigationPreload.enable().catch(() => {});
      }
      // 以前の版で多く保存された端末も、起動資産を残して上限へ揃える。
      await trimRuntimeCache(await openRuntimeCache(), true);
      return self.clients.claim();
    })
  );
});

const CACHEABLE_DESTINATIONS = new Set(['document', 'style', 'script', 'image', 'font', 'manifest']);
// 記事・画像の補助保存は上限を設け、起動に必要な先読み資産を残す。
const CORE_CACHE_KEYS = new Set(ASSETS.map(asset => new URL(asset, self.registration.scope).href));
const MAX_RUNTIME_ENTRIES = 100;

function isCacheableRequest(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);

  // WordPressの管理・プレビュー・認証情報を端末の補助キャッシュへ残さない。
  if (url.pathname === '/cms' || url.pathname.startsWith('/cms/')) return false;

  // サービスワーカー自身やサブアプリのSWスクリプトはキャッシュしない
  if (url.pathname.endsWith('sw.js') || url.pathname.endsWith('service-worker.js')) {
    return false;
  }

  return url.origin === self.location.origin && CACHEABLE_DESTINATIONS.has(request.destination);
}

// 共有・計測用クエリをキャッシュキーから除き、静的アセットの版番号だけを保持する
function getCacheKey(request) {
  const url = new URL(request.url);
  const version = request.destination === 'document' ? null : url.searchParams.get('v');
  url.search = version ? `?v=${encodeURIComponent(version)}` : '';
  url.hash = '';
  return url.toString();
}

// 閲覧中のCache APIは補助保存。初回installの必須先読みとは失敗方針を分ける。
async function openRuntimeCache() {
  try { return await caches.open(CACHE_NAME); } catch { return null; }
}

async function matchRuntimeCache(cache, key) {
  try { return cache ? await cache.match(key) : undefined; } catch { return undefined; }
}

let runtimeExtraCount = null;

async function storeRuntimeResponse(cache, key, response) {
  if (!cache || !response || !response.ok || response.type !== 'basic') return;
  let forceTrim = false;
  try {
    await cache.put(key, response.clone());
    if (!CORE_CACHE_KEYS.has(key) && runtimeExtraCount !== null) {
      runtimeExtraCount += 1;
    }
  } catch {
    // 容量不足などの保存失敗で、取得済みの正常な応答を失わせない。
    forceTrim = true;
  }
  await trimRuntimeCache(cache, forceTrim);
}

async function trimRuntimeCache(cache, force = false) {
  if (!cache) return;
  if (!force && runtimeExtraCount !== null && runtimeExtraCount <= MAX_RUNTIME_ENTRIES) return;
  try {
    const extra = (await cache.keys()).filter(request => !CORE_CACHE_KEYS.has(request.url));
    const excess = Math.max(0, extra.length - MAX_RUNTIME_ENTRIES);
    for (const request of extra.slice(0, excess)) {
      await cache.delete(request);
    }
    runtimeExtraCount = extra.length - excess;
  } catch {
    // 補助保存の整理が失敗しても、応答と有効化を妨げない。
  }
}

// HTMLはネットワーク優先。通信が失敗した時だけ同一ページ／トップへ戻す。
const OFFLINE_FALLBACK_URL = new URL('./', self.registration.scope).toString();

// フォールバック可能なHTML遷移では本文の停滞も監視し、静的資産と初回表示はそのままストリーム返却する。
async function fetchWithTimeout(request, timeoutMs = 4000, waitForBody = false, preloadPromise = null) {
  const controller = new AbortController();
  let timer;
  try {
    return await Promise.race([
      (async () => {
        const preloaded = preloadPromise ? await preloadPromise.catch(() => null) : null;
        const response = preloaded || await fetch(request, { signal: controller.signal });
        if (waitForBody && typeof response.clone().arrayBuffer === 'function') {
          await response.clone().arrayBuffer();
        }
        return response;
      })(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('PWA通信待ちの上限に達しました'));
        }, timeoutMs);
      })
    ]);
  } finally { clearTimeout(timer); }
}

function trackResponseStorage(event) {
  let finish;
  event.waitUntil(new Promise(resolve => { finish = resolve; }));
  return finish;
}

function cachedDirectoryAlias(path) {
  // 公開側のindex.html正規化・旧計算機/記事ハブ転送と同じ行き先に限る。
  const dir = path.replace(/\/index\.html$/, '/');
  if (dir === '/calculator.html') return '/';
  if (/^\/articles\/?$/.test(dir)) return '/blog/';
  if (/^\/hk\/articles\/?$/.test(dir)) return '/tw/articles/';
  if (/^\/in\/articles\/?$/.test(dir)) return '/en/articles/';
  if (dir !== path) return dir;
  // 既知のディレクトリ以外の末尾を推測しない。
  return /^\/(?:en|ko|tw|hk|in|blog(?:\/page\/[1-9]\d*)?|(?:en|ko|tw)\/articles|(?:en\/|ko\/|tw\/)?points-cost|latest)$/.test(dir) ? dir + '/' : '';
}

function keepNavigationState(destination, requestUrl) {
  const path = destination.pathname;
  const keys = /^\/(?:en\/|ko\/|tw\/|hk\/|in\/)?$/.test(path)
    ? ['mode', 'week', 'status', 'target', 'points', 'baseRate', 'multiplier', 'amount', 'eligible']
    : /^\/(?:blog(?:\/page\/[1-9]\d*)?|(?:en|ko|tw)\/articles)\/$/.test(path)
      ? ['pp_q', 'q', 'category', 'game', 'topic', 'page', 'sort']
      : /^\/(?:en\/|ko\/|tw\/)?points-cost\/$/.test(path) ? ['points', 'status', 'multiplier']
      : path === '/latest/' ? ['filter'] : [];
  const query = new URL(requestUrl).searchParams;
  for (const key of keys) {
    if (key === 'q' && query.has('pp_q')) continue;
    const name = key === 'q' ? 'pp_q' : key;
    // 相反する同名条件を先頭1件に変えず、計算機本体の検証へそのまま渡す。
    for (const value of query.getAll(key)) destination.searchParams.append(name, value);
  }
  return destination.href;
}

async function getNavigationFallback(cache, cacheKey, requestUrl) {
  const exact = await matchRuntimeCache(cache, cacheKey);
  if (exact || !cache) return exact;
  const target = new URL(cacheKey);
  const alias = cachedDirectoryAlias(target.pathname);
  if (alias && alias !== target.pathname) {
    target.pathname = alias;
    if (await matchRuntimeCache(cache, target.href)) return Response.redirect(keepNavigationState(target, requestUrl), 302);
  }
  // 別ページのホームへは検索語・個別条件を引き継がない。
  const region = new URL(cacheKey).pathname.match(/^\/(en|ko|tw|hk|in)(?:\/|$)/)?.[1];
  const homes = region
    ? [new URL('./' + region + '/', self.registration.scope).href, OFFLINE_FALLBACK_URL]
    : [OFFLINE_FALLBACK_URL];
  for (const home of homes) {
    if (home !== cacheKey && await matchRuntimeCache(cache, home)) return Response.redirect(home, 302);
  }
}

async function handleNavigationRequest(request, cacheKey, event) {
  const finish = trackResponseStorage(event);
  const cache = await openRuntimeCache();
  const fallback = await getNavigationFallback(cache, cacheKey, request.url);
  const preloadPromise = event.preloadResponse
    ? Promise.resolve(event.preloadResponse).catch(() => null)
    : null;
  try {
    const networkResponse = await fetchWithTimeout(request, 4000, Boolean(fallback), preloadPromise);
    // 通信できてもサーバー障害なら、保存済みの正常画面を使う。404はそのまま返す。
    if (networkResponse.status >= 500) {
      finish();
      return fallback || networkResponse;
    }
    storeRuntimeResponse(cache, cacheKey, networkResponse).finally(finish);
    return networkResponse;
  } catch (error) {
    finish();
    if (fallback) return fallback;
    throw error;
  }
}

const IMMUTABLE_VERSION_QUERY_PATTERN = /[?&]v=[a-f0-9]{10}[a-z]?(?:&|$)/i;

// 静的資産は既存cacheを先に返す。内容ハッシュ付きキャッシュヒット時は不要な再取得を省く。
function handleStaticRequest(request, cacheKey, event) {
  const finish = trackResponseStorage(event);
  const cachePromise = openRuntimeCache();

  const responseAndWork = cachePromise.then(async (cache) => {
    const cachedResponse = await matchRuntimeCache(cache, cacheKey);
    if (cachedResponse && IMMUTABLE_VERSION_QUERY_PATTERN.test(cacheKey)) {
      finish();
      return { response: cachedResponse, background: null };
    }
    const refreshed = (async () => {
      const networkResponse = await fetchWithTimeout(request);
      storeRuntimeResponse(cache, cacheKey, networkResponse).finally(finish);
      return networkResponse;
    })();
    if (cachedResponse) {
      return { response: cachedResponse, background: refreshed };
    }
    const networkResponse = await refreshed;
    return { response: networkResponse, background: null };
  });

  // cache hitでもworker終了で再取得が途中放棄されないよう、dispatch中に登録する。
  // background失敗は処理済みにするが、cache missの応答側には通信エラーを伝える。
  event.waitUntil(
    responseAndWork
      .then((item) => item.background || undefined)
      .catch(() => { finish(); })
  );
  return responseAndWork.then((item) => item.response);
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !isCacheableRequest(event.request)) return;

  const cacheKey = getCacheKey(event.request);
  const isNavigation = event.request.mode === 'navigate' || event.request.destination === 'document';

  event.respondWith(
    isNavigation
      ? handleNavigationRequest(event.request, cacheKey, event)
      : handleStaticRequest(event.request, cacheKey, event)
  );
});
