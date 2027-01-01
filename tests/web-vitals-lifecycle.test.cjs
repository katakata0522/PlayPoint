'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/web-vitals.js'), 'utf8')
    .replace("import { ANALYTICS } from './config.js';", '')
    .replace('export function initWebVitalsMonitoring', 'function initWebVitalsMonitoring');

function setup({ unsupported = [], noTakeRecords = false } = {}) {
    const observers = new Map(), events = [], docListeners = {}, winListeners = {};
    class Observer {
        constructor(callback) {
            this.callback = callback;
            this.pending = [];
            if (noTakeRecords) this.takeRecords = undefined;
        }
        observe(options) {
            if (unsupported.includes(options.type)) throw new Error('unsupported');
            observers.set(options.type, this);
        }
        takeRecords() { return this.pending.splice(0); }
        deliver() { const entries = this.pending.splice(0); this.callback({ getEntries: () => entries }); }
    }
    const document = {
        visibilityState: 'visible',
        querySelector: () => ({ src: 'https://playpoint-sim.com/js/main.js?v=example123' }),
        addEventListener: (name, fn) => { docListeners[name] = fn; }
    };
    const window = {
        location: { pathname: '/', href: 'https://playpoint-sim.com/' },
        addEventListener: (name, fn) => { winListeners[name] = fn; }
    };
    const context = vm.createContext({
        PerformanceObserver: Observer, window, document, URL,
        ANALYTICS: { track: (name, params) => events.push([name, JSON.parse(JSON.stringify(params))]) }
    });
    vm.runInContext(source + '\ninitWebVitalsMonitoring();', context);
    return {
        queue(type, ...entries) { observers.get(type).pending.push(...entries); },
        deliver(type) { observers.get(type).deliver(); },
        hide() { document.visibilityState = 'hidden'; docListeners.visibilitychange(); },
        show() { document.visibilityState = 'visible'; docListeners.visibilitychange(); },
        pagehide() { winListeners.pagehide(); },
        events
    };
}
const metric = (name, rating, bucket) => ['web_vital', {
    metric_name: name, metric_rating: rating, metric_value_bucket: bucket,
    page_group: 'calculator_home', release_version: 'example123'
}];

test('hidden直前にobserverへ到達しcallback未配送の3指標を取りこぼさない', () => {
    const r = setup();
    r.queue('largest-contentful-paint', { startTime: 5200 });
    r.queue('layout-shift', { hadRecentInput: false, value: 0.32 });
    r.queue('event', { interactionId: 1, duration: 600 });
    r.hide();
    assert.deepEqual(r.events, [metric('LCP','poor','4001_plus'), metric('CLS','poor','026_plus'), metric('INP','poor','501_plus')]);
    r.pagehide();
    assert.equal(r.events.length, 3);
});

test('配送済みの値とpagehide時の未配送値を合成し、古い評価を送らない', () => {
    const r = setup();
    r.queue('largest-contentful-paint', { startTime: 1200 }); r.deliver('largest-contentful-paint');
    r.queue('layout-shift', { hadRecentInput: false, value: 0.04 }); r.deliver('layout-shift');
    r.queue('event', { interactionId: 1, duration: 80 }); r.deliver('event');
    r.queue('largest-contentful-paint', { startTime: 3500 });
    r.queue('layout-shift', { hadRecentInput: false, value: 0.13 }, { hadRecentInput: true, value: 0.6 });
    r.queue('event', { interactionId: 0, duration: 900 }, { interactionId: 2, duration: 320 });
    r.pagehide();
    assert.deepEqual(r.events, [metric('LCP','needs_improvement','2501_4000'), metric('CLS','needs_improvement','011_025'), metric('INP','needs_improvement','201_500')]);
    r.hide(); r.show(); r.hide();
    assert.equal(r.events.length, 3);
});

test('未対応指標があっても既存の指標だけを送る。未観測の値は作らない', () => {
    const r = setup({ unsupported: ['event', 'layout-shift'] });
    r.queue('largest-contentful-paint', { startTime: 1400 }); r.deliver('largest-contentful-paint');
    r.hide(); r.pagehide();
    assert.deepEqual(r.events, [metric('LCP','good','0_2500')]);
    const empty = setup(); empty.hide(); empty.pagehide();
    assert.deepEqual(empty.events, []);
});

test('takeRecords未対応の環境でも従来通りcallback配送済み値を送る', () => {
    const r = setup({ noTakeRecords: true });
    r.queue('event', { interactionId: 1, duration: 80 }); r.deliver('event');
    r.hide();
    assert.deepEqual(r.events, [metric('INP','good','0_200')]);
});

test('visibleでは送信しない。すでに送った指標を再送しない', () => {
    const r = setup();
    r.queue('event', { interactionId: 1, duration: 80 }); r.deliver('event');
    r.show(); assert.deepEqual(r.events, []);
    r.hide();
    r.queue('event', { interactionId: 2, duration: 600 }); r.deliver('event');
    r.show(); r.hide(); r.pagehide();
    assert.deepEqual(r.events, [metric('INP','good','0_200')]);
});
