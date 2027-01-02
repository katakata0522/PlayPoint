'use strict';
const assert = require('node:assert/strict');

async function verifyStorageLockMode(browser, baseUrl, blockExternalRequests, mixed) {
  const origin = new URL(baseUrl).origin;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  try {
    await blockExternalRequests(context, origin);
    const fixture = new URL('/storage-lock-test-fixture', origin).href;
    await context.route(fixture, route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Storage lock regression</title>' }));
    await context.addInitScript(mixed => {
      if (!mixed) Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
      window.storageLockTransactions = 0;
      const original = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (...args) {
        if (this.name === 'playpoint-storage-write-lock-v1') window.storageLockTransactions++;
        return original.apply(this, args);
      };
    }, mixed);
    const a = await context.newPage(), b = await context.newPage();
    if (mixed) await b.addInitScript(() => Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined }));
    await Promise.all([a.goto(fixture), b.goto(fixture)]);
    if (mixed) assert.equal(await a.evaluate(() => typeof navigator.locks?.request), 'function');
    assert.equal(await b.evaluate(() => typeof navigator.locks), 'undefined');
    const moduleUrl = new URL('/js/storage-write-lock.js', origin).href;
    for (const page of [a, b]) await page.evaluate(async url => {
      window.lockStorage = (await import(url)).withStorageWriteLock;
    }, moduleUrl);
    await a.evaluate(async () => {
      await window.lockStorage('test', () => localStorage.setItem('qa-lock-fixture', '{}'));
      const db = await new Promise((resolve, reject) => {
        const r = indexedDB.open('playpoint-storage-write-lock-v1', 1);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const tx = db.transaction('locks', 'readwrite');
      window.releaseGate = false;
      window.gateActive = false;
      const poll = () => {
        const request = tx.objectStore('locks').get('test');
        request.onsuccess = () => {
          window.gateActive = true;
          if (!window.releaseGate) poll();
        };
      };
      tx.oncomplete = () => db.close();
      tx.onabort = () => db.close();
      poll();
    });
    await a.waitForFunction(() => window.gateActive === true);
    const counts = await Promise.all([a, b].map(p => p.evaluate(() => window.storageLockTransactions)));
    const write = (page, value) => page.evaluate(value => window.lockStorage('test', () => {
      window.callbackRan = true;
      const state = JSON.parse(localStorage.getItem('qa-lock-fixture'));
      state[value] = true;
      localStorage.setItem('qa-lock-fixture', JSON.stringify(state));
    }), value);
    const first = write(a, 'first'), second = write(b, 'second');
    try {
      await Promise.all([a, b].map((p, i) => p.waitForFunction(previous => window.storageLockTransactions > previous, counts[i])));
      for (const page of [a,b]) assert.equal(await page.evaluate(() => Boolean(window.callbackRan)), false, 'IndexedDB writer executed before earlier transaction released');
    } finally { await a.evaluate(() => { window.releaseGate = true; }); }
    await Promise.all([first, second]);
    assert.deepEqual(await b.evaluate(() => JSON.parse(localStorage.getItem('qa-lock-fixture'))), { first: true, second: true });
    const outcomes = await Promise.all([a, b].map((page, i) => page.evaluate(value => window.lockStorage('test', () => {
      const state = JSON.parse(localStorage.getItem('qa-lock-fixture'));
      if (state.same) return 'conflict';
      state.same = value;
      localStorage.setItem('qa-lock-fixture', JSON.stringify(state));
      return 'saved';
    }), i+1)));
    assert.deepEqual(outcomes.sort(), ['conflict','saved']);
    const failure = await a.evaluate(async () => {
      try { await window.lockStorage('test', () => { throw new Error('quota'); }); } catch (e) { if (e.message !== 'quota') throw e; }
      return window.lockStorage('test', () => 'continued');
    });
    assert.equal(failure, 'continued');
    return { passed: true, backend: 'IndexedDB', nativeLocksDisabled: !mixed, mixedNativeAndFallback: mixed, queuedBeforeRelease: true, unrelatedWritesPreserved: true, staleSameWeekRejected: true, releaseOnFailure: true };
  } finally { await context.close(); }
}
async function verifyStorageLockFallback(browser, baseUrl, blockExternalRequests) {
  const fallback = await verifyStorageLockMode(browser, baseUrl, blockExternalRequests, false);
  const mixed = await verifyStorageLockMode(browser, baseUrl, blockExternalRequests, true);
  return { passed: fallback.passed && mixed.passed, fallback, mixed };
}
module.exports = { verifyStorageLockFallback };
