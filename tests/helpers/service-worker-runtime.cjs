'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../../sw.js'), 'utf8');
const ORIGIN = 'https://playpoint-sim.com';

class FakeRequest {
  constructor(url, options = {}) {
    this.url = String(url);
    this.cache = options.cache;
  }
}

function basicResponse(label) {
  return {
    label,
    ok: true,
    type: 'basic',
    clone() { return basicResponse(`${label}:clone`); }
  };
}

function createRuntime({
  cacheNames = [],
  cacheEntries = new Map(),
  cacheStorage = null,
  installFailure = false,
  networkHandler = async () => basicResponse('network'),
  openFailure = false,
  matchFailure = false,
  putHandler = async () => {},
  workerSource = source,
  timers = { setTimeout, clearTimeout }
} = {}) {
  const listeners = new Map();
  const addAllCalls = [];
  const deletedCaches = [];
  const openedCaches = [];
  const putCalls = [];
  const matchCalls = [];
  const fetchCalls = [];
  let skipWaitingCalls = 0;
  let claimCalls = 0;

  const createCache = entries => ({
    async keys() { return [...entries.keys()].map(url => ({ url })); },
    async delete(request) { return entries.delete(request.url || String(request)); },
    async addAll(requests) {
      addAllCalls.push(requests);
      if (installFailure) throw new Error('precache failed');
      if (cacheStorage) {
        const downloaded = await Promise.all(requests.map(async item => {
          const url = new URL(item.url, `${ORIGIN}/`).href;
          const response = await networkHandler(new FakeRequest(url, { cache: item.cache }));
          if (!response.ok) throw new Error(`precache failed: ${url}`);
          return [url, response];
        }));
        for (const [url, response] of downloaded) entries.set(url, response);
      }
    },
    async put(key, response) {
      putCalls.push({ key, response });
      await putHandler(key, response);
      entries.set(String(key), response);
    },
    async match(key) {
      if (matchFailure) throw new Error('cache read unavailable');
      const normalized = String(key);
      matchCalls.push(normalized);
      return entries.get(normalized) || null;
    }
  });
  const cache = createCache(cacheEntries);

  const context = {
    console: { log() {}, warn() {}, error() {} },
    URL,
    Set,
    AbortController,
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    Request: FakeRequest,
    Response,
    caches: {
      async open(name) {
        openedCaches.push(String(name));
        if (openFailure) throw new Error('cache open unavailable');
        if (!cacheStorage) return cache;
        if (!cacheStorage.has(name)) cacheStorage.set(name, new Map());
        return createCache(cacheStorage.get(name));
      },
      async keys() { return cacheStorage ? [...cacheStorage.keys()] : [...cacheNames]; },
      async delete(name) { deletedCaches.push(name); return cacheStorage ? cacheStorage.delete(name) : true; }
    },
    async fetch(request) {
      fetchCalls.push(request);
      return networkHandler(request);
    }
  };

  context.self = {
    location: { origin: ORIGIN },
    registration: { scope: `${ORIGIN}/` },
    clients: {
      async claim() { claimCalls += 1; }
    },
    async skipWaiting() { skipWaitingCalls += 1; },
    addEventListener(type, listener) { listeners.set(type, listener); }
  };

  vm.createContext(context);
  vm.runInContext(workerSource, context, { filename: 'sw.js' });

  function lifecycle(type) {
    let promise;
    listeners.get(type)({ waitUntil(value) { promise = Promise.resolve(value); } });
    assert.ok(promise, `${type}: waitUntil が呼ばれていません`);
    return promise;
  }

  const background = [];
  async function fireFetch(request) {
    let responded = false;
    let responsePromise;
    listeners.get('fetch')({
      request,
      waitUntil(value) { background.push(Promise.resolve(value)); },
      respondWith(value) {
        responded = true;
        responsePromise = Promise.resolve(value);
      }
    });
    return {
      responded,
      response: responded ? await responsePromise : undefined
    };
  }

  return {
    addAllCalls,
    background,
    cacheEntries,
    async settleBackground() { await Promise.all(background); },
    deletedCaches,
    fetchCalls,
    fireActivate: () => lifecycle('activate'),
    fireFetch,
    fireInstall: () => lifecycle('install'),
    get claimCalls() { return claimCalls; },
    get skipWaitingCalls() { return skipWaitingCalls; },
    matchCalls,
    openedCaches,
    putCalls
  };
}

function request(url, {
  method = 'GET',
  destination = 'document',
  mode = destination === 'document' ? 'navigate' : 'cors'
} = {}) {
  return { url, method, destination, mode };
}


module.exports = { createRuntime, basicResponse, request, ORIGIN };
