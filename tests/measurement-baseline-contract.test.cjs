'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { PHASE2_MEASUREMENT_BASELINE: baseline } = require('../scripts/measurement-baseline.cjs');

const root = path.resolve(__dirname, '..');
const read = relativePath => fs.readFileSync(path.join(root, relativePath), 'utf8');

function inclusiveDays(start, end) {
  const day = 24 * 60 * 60 * 1000;
  return Math.floor((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / day) + 1;
}

test("保存済み計測baselineは有効な比較窓と利用者単位を区別する", () => {
  assert.equal(inclusiveDays(baseline.sourceWindow.start, baseline.sourceWindow.end), baseline.sourceWindow.days);
  assert.ok(baseline.sourceWindow.days > 0);
  assert.equal(baseline.decisionUnits.primaryUserUnit, 'activeUsers');
  assert.equal(baseline.decisionUnits.diagnosticCountUnit, 'eventCount');
  assert.equal(baseline.decisionUnits.unavailableValue, 'UNAVAILABLE');
});

test("legacy AdSense PAGE_URL breakdown is diagnostic-only and cannot become the scheduled page-revenue SSOT", () => {
  const { source } = loadP12Runtime();
  // 自動収集モジュールにAdSense PAGE_URL呼出を混在させないownership境界。
  assert.doesNotMatch(source, /AdSense[^\n]*PAGE_URL[^\n]*reports:generate/);
});

function loadGscCaptureRuntime() {
  const source = read('scripts/gsc-nonoverlap-28d.gs');
  const context = {Utilities:{
    DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF_8'},
    computeDigest:(_algo,value)=>Array.from(require('node:crypto').createHash('sha256').update(value,'utf8').digest())
  }};
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'gsc-nonoverlap-28d.gs' });
  return { source, context };
}

test("GSC capture module keeps adjacent non-overlapping 28-day query × exact URL FINAL windows", () => {
  const { context } = loadGscCaptureRuntime();
  const windows = context.playPointGscBuildWindows_('2026-09-11');
  assert.deepEqual(JSON.parse(JSON.stringify(windows)), {
    current: { start: '2026-08-15', end: '2026-09-11', days: 28 },
    previous: { start: '2026-07-18', end: '2026-08-14', days: 28 }
  });
  const requests = [];
  context.PLAYPOINT_GSC_28D_CONFIG = { ...context.PLAYPOINT_GSC_28D_CONFIG, rowLimit: 2 };
  context.playPointGscQueryApi_ = (_site, body) => {
    requests.push(JSON.parse(JSON.stringify(body)));
    assert.ok(requests.length <= 3, 'ページ送りが進まない');
    return { responseAggregationType: body.aggregationType, rows: body.aggregationType==='byProperty'?
      [{clicks:4,impressions:6,ctr:4/6,position:2}]:body.startRow === 0 ? [
      { keys: ['q', 'https://playpoint-sim.com/a#one'], clicks: 1, impressions: 2,ctr:0.5,position:2 },
      { keys: ['q', 'https://playpoint-sim.com/a#two'], clicks: 3, impressions: 4,ctr:0.75,position:2 }
    ] : [] };
  };
  const raw = context.playPointGscFetchQueryPageRows_('sc-domain:playpoint-sim.com', windows.current.start, windows.current.end);
  assert.equal(raw.rows.length, 2);
  assert.equal(raw.rows[0].exactUrl, 'https://playpoint-sim.com/a#one');
  assert.equal(raw.rows[0].baseUrl, 'https://playpoint-sim.com/a');
  assert.deepEqual(requests.map(r => r.startRow), [0, 2]);
  for (const request of requests) {
    assert.deepEqual(request.dimensions, ['query', 'page']);
    assert.equal(request.dataState, 'final');
    assert.equal(request.aggregationType, 'byPage');
    assert.equal(request.startDate, windows.current.start);
    assert.equal(request.endDate, windows.current.end);
  }
  context.playPointGscFetchPropertyTotal_('sc-domain:playpoint-sim.com', windows.current.start, windows.current.end);
  assert.deepEqual(requests.at(-1).dimensions, []);
  assert.equal(requests.at(-1).aggregationType, 'byProperty');
  assert.equal(requests.at(-1).dataState, 'final');
  context.playPointGscQueryApi_ = () => ({ responseAggregationType: 'byProperty', rows: [] });
  assert.throws(() => context.playPointGscFetchQueryPageRows_('site', '2026-08-15', '2026-09-11'), /aggregation/i);
});
test('GSC normalization strips fragments only and aggregates position by impressions', () => {
  const { context } = loadGscCaptureRuntime();
  const rows = context.playPointGscNormalizeRows_([
    {
      query: 'diamond cost',
      exactUrl: 'https://playpoint-sim.com/status/diamond/#result',
      clicks: 2,
      impressions: 10,
      ctr: 0.2,
      position: 4
    },
    {
      query: 'diamond cost',
      exactUrl: 'https://playpoint-sim.com/status/diamond/#details',
      clicks: 1,
      impressions: 30,
      ctr: 1 / 30,
      position: 8
    }
  ]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].baseUrl, 'https://playpoint-sim.com/status/diamond/');
  assert.equal(rows[0].clicks, 3);
  assert.equal(rows[0].impressions, 40);
  assert.equal(rows[0].ctr, 3 / 40);
  assert.equal(rows[0].position, 7);
});

test('GSC P0 capture requires Raw, Normalized and Property Total for both windows', () => {
  const { source, context } = loadGscCaptureRuntime();

  const makeRow = (role, layer) => {
    const row = Array(23).fill('');
    row[0] = 'pair';
    row[1] = role;
    row[2] = layer;
    return row;
  };

  const complete = [
    makeRow('current_28d', 'raw'),
    makeRow('current_28d', 'normalized'),
    makeRow('current_28d', 'property_total'),
    makeRow('previous_28d', 'raw'),
    makeRow('previous_28d', 'normalized'),
    makeRow('previous_28d', 'property_total')
  ];

  assert.equal(context.playPointGscPairComplete_(complete), true);
  for (let index = 0; index < complete.length; index += 1) {
    assert.equal(context.playPointGscPairComplete_(complete.filter((_, i) => i !== index)), false);
  }
  assert.equal(context.playPointGscPairComplete_([]), false);
  assert.match(source, /QUERY_PAGE_RAW/);
  assert.match(source, /QUERY_BASE_URL_NORMALIZED/);
  assert.match(source, /PROPERTY_TOTAL/);
  assert.match(source, /site_property/);
  assert.match(source, /request_aggregation_type/);
  assert.match(source, /response_aggregation_type/);
});

test("GSC scheduled capture separates trigger event objects from manual final-end-date strings", () => {
  const { context } = loadGscCaptureRuntime();
  const gateCalls = [];
  context.playPointAutomationTriggerAllowed_ = (handler, event) => { gateCalls.push({handler, event}); return false; };
  const event = { triggerUid: 'stale' };
  assert.equal(context.captureGscNonOverlapping28d(event).status, 'SKIPPED_STALE_TRIGGER');
  assert.equal(gateCalls[0].event, event);
  context.captureGscNonOverlapping28d('2026-09-11');
  assert.equal(gateCalls[1].event, null);
  context.playPointAutomationTriggerAllowed_ = () => true;
  context.playPointGscGetSpreadsheet_ = () => ({});
  context.playPointGscGetSiteUrl_ = () => 'site';
  context.playPointGscFindLatestFinalDate_ = () => '2026-09-10';
  context.playPointGscEnsureHistorySheet_ = () => ({});
  context.playPointGscRowsForPair_ = () => [Array.from({length:23},(_,i)=>i===5?'PAIR_RECEIPT':'')];
  context.playPointGscVerifiedPair_ = () => true;
  context.playPointGscRebuildComparisonViews_ = () => {};
  assert.equal(context.captureGscNonOverlapping28d('2026-09-11').current.end, '2026-09-11');
  assert.equal(context.captureGscNonOverlapping28d(event).current.end, '2026-09-10');
});
test("GSC capture module exposes one idempotent weekly installer and dedicated history/comparison sheets", () => {
  const { context } = loadGscCaptureRuntime();
  const handler = 'captureGscNonOverlapping28d';
  const fixture = stubTriggers(context, handler);
  context.installPlayPointGsc28dWeeklyTrigger();
  context.ScriptApp.getProjectTriggers = () => [fixture.created];
  assert.equal(context.installPlayPointGsc28dWeeklyTrigger(), 'EXISTING_TRIGGER');
  assert.equal(fixture.calls.filter(c => c[0] === 'create').length, 1);
  for (const name of ['historySheet', 'comparisonSheet', 'normalizedComparisonSheet']) assert.ok(context.PLAYPOINT_GSC_28D_CONFIG[name]);
});

function loadP12Runtime() {
  const source = read('scripts/playpoint-analytics-p1p2.gs');
  const context = {};
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'playpoint-analytics-p1p2.gs' });
  return { source, context };
}

test("P1/P2 and GSC installers roll back a newly-created trigger if registry activation fails", () => {
  for (const [context, installer, handler] of installerRuntimes()) {
    const old = { getHandlerFunction: () => handler };
    const fixture = stubTriggers(context, handler, [old]);
    context.playPointAutomationRegisterTrigger_ = () => { throw new Error('activation failed'); };
    assert.throws(() => context[installer](), /activation failed/);
    assert.deepEqual(fixture.calls.filter(c => c[0] === 'delete').map(c => c[1]), [fixture.created]);
  }
});
test("P1/P2 and GSC installers can register an active trigger UID when the v11.6 core is present", () => {
  for (const [context, installer, handler] of installerRuntimes()) {
    const old = { getHandlerFunction: () => handler };
    const unrelated = { getHandlerFunction: () => 'other' };
    const fixture = stubTriggers(context, handler, [old, unrelated]);
    context.playPointAutomationRegisterTrigger_ = (name, trigger) => { fixture.calls.push(['register', name, trigger]); };
    context[installer]();
    const register = fixture.calls.findIndex(c => c[0] === 'register');
    const deletion = fixture.calls.findIndex(c => c[0] === 'delete');
    assert.ok(register >= 0 && register < deletion);
    assert.equal(fixture.calls[register][1], handler);
    assert.equal(fixture.calls[register][2], fixture.created);
    assert.deepEqual(fixture.calls.filter(c => c[0] === 'delete').map(c => c[1]), [old]);
    context.playPointAutomationTriggerAllowed_ = () => false;
    const result = context[handler]({ triggerUid: 'old' });
    assert.equal(Array.isArray(result) ? result[0].status : result.status, 'SKIPPED_STALE_TRIGGER');
  }
});
test("P1/P2 and GSC weekly triggers pin Asia/Tokyo explicitly", () => {
  for (const [context, installer, handler] of installerRuntimes()) {
    const fixture = stubTriggers(context, handler);
    context[installer]();
    assert.deepEqual(fixture.calls.filter(c => c[0] === 'inTimezone'), [['inTimezone', 'Asia/Tokyo']]);
    assert.deepEqual(fixture.calls.filter(c => c[0] === 'onWeekDay'), [['onWeekDay', 'FRIDAY']]);
  }
});
test("P1/P2 and GSC can reuse the core CONFIG instead of depending on hidden script properties", () => {
  for (const [context] of installerRuntimes()) {
    let properties = {};
    context.PropertiesService = { getScriptProperties: () => ({ getProperty: key => properties[key] || null }) };
    context.CONFIG = { SEARCH_CONSOLE_SITE_URL: 'sc-domain:core.example', GA4_PROPERTY_ID: 'core-id' };
    const site = context.playPointP12GetSiteUrl_ || context.playPointGscGetSiteUrl_;
    assert.equal(site(), 'sc-domain:core.example');
    properties.SEARCH_CONSOLE_SITE_URL = 'sc-domain:property.example';
    assert.equal(site(), 'sc-domain:property.example');
    if (context.playPointP12GetGa4PropertyId_) {
      assert.equal(context.playPointP12GetGa4PropertyId_(), 'core-id');
      properties.GA4_PROPERTY_ID = 'property-id';
      assert.equal(context.playPointP12GetGa4PropertyId_(), 'property-id');
    }
  }
});

test("P1/P2 collector is valid JavaScript and exposes one capture plus one idempotent weekly installer", () => {
  const { context } = loadP12Runtime();
  assert.equal(typeof context.capturePlayPointAnalyticsP1P2, 'function');
  const fixture = stubTriggers(context, 'capturePlayPointAnalyticsP1P2');
  context.installPlayPointAnalyticsP1P2WeeklyTrigger();
  context.ScriptApp.getProjectTriggers = () => [fixture.created];
  context.installPlayPointAnalyticsP1P2WeeklyTrigger();
  assert.equal(fixture.calls.filter(c => c[0] === 'create').length, 1);
});
test("P1 Organic landing uses query-free landingPage so activeUsers are not re-summed across query variants", () => {
  const { context } = loadP12Runtime();
  let request;
  context.playPointP12Ga4Report_ = (_id, body) => { request = body; return { rows: [{ dimensionValues: [{ value: '/article' }], metricValues: [{ value: '7' }, { value: '4' }] }] }; };
  const rows = context.playPointP12FetchOrganicLandings_('id', {start:'2026-08-01',end:'2026-08-30'});
  assert.deepEqual(JSON.parse(JSON.stringify(request.dimensions)), [{name:'landingPage'}]);
  assert.deepEqual(JSON.parse(JSON.stringify(request.metrics)), [{name:'sessions'},{name:'activeUsers'}]);
  assert.equal(request.dimensionFilter.filter.stringFilter.value, 'Organic Search');
  assert.equal(rows[0].page, '/article');
  assert.equal(rows[0].activeUsers, 4);
});
test('P1 page-value aggregation keeps unavailable GSC and Organic metrics blank instead of false zeroes', () => {
  const { context } = loadP12Runtime();
  const rows = context.playPointP12BuildPageValueRows_({
    gscRows: [],
    organicRows: [],
    articleClickRows: [],
    attributedRows: [],
    revenueRows: [{
      page: '/article',
      totalAdRevenue: 3,
      publisherAdImpressions: 10,
      publisherAdClicks: 1,
      screenPageViews: 20
    }],
    availability: {
      gsc: false,
      organic: false,
      articleClicks: false,
      attributed: false,
      revenue: true
    }
  });

  assert.equal(rows.length, 1);
  assert.equal(rows[0].searchClicks, null);
  assert.equal(rows[0].searchImpressions, null);
  assert.equal(rows[0].searchCtr, null);
  assert.equal(rows[0].organicSessions, null);
  assert.equal(rows[0].organicUsers, null);
  assert.equal(rows[0].pageAdRevenue, 3);
  assert.equal(rows[0].revenuePerOrganicUser, null);
  assert.match(rows[0].state, /GSC/);
  assert.match(rows[0].state, /Organic/);
});

test('P1 page-value aggregation keeps unavailable funnel/revenue blank instead of coercing them to zero', () => {
  const { context } = loadP12Runtime();
  const rows = context.playPointP12BuildPageValueRows_({
    gscRows: [{ page: '/article', clicks: 2, impressions: 100 }],
    organicRows: [{ page: '/article', sessions: 10, activeUsers: 8 }],
    articleClickRows: [],
    attributedRows: [],
    revenueRows: [],
    availability: {
      gsc: true,
      organic: true,
      articleClicks: false,
      attributed: false,
      revenue: false
    }
  });

  assert.equal(rows.length, 1);
  assert.equal(rows[0].searchCtr, 0.02);
  assert.equal(rows[0].organicUsers, 8);
  assert.equal(rows[0].articleToCalculatorUsers, null);
  assert.equal(rows[0].calculatorStartUsers, null);
  assert.equal(rows[0].firstSuccessUsers, null);
  assert.equal(rows[0].userCompletionRate, null);
  assert.equal(rows[0].pageAdRevenue, null);
  assert.equal(rows[0].revenuePerOrganicUser, null);
  assert.match(rows[0].state, /CTA/);
  assert.match(rows[0].state, /Funnel/);
  assert.match(rows[0].state, /Revenue/);
});

test('P1 page-value aggregation uses activeUsers attribution and derives user completion and revenue per organic user', () => {
  const { context } = loadP12Runtime();
  const rows = context.playPointP12BuildPageValueRows_({
    gscRows: [{ page: '/article', clicks: 3, impressions: 60 }],
    organicRows: [{ page: '/article', sessions: 12, activeUsers: 10 }],
    articleClickRows: [{ page: '/article', activeUsers: 4, eventCount: 7 }],
    attributedRows: [
      { page: '/article', eventName: 'calculator_form_started', activeUsers: 3, eventCount: 5 },
      { page: '/article', eventName: 'calculator_funnel_completed', activeUsers: 2, eventCount: 4 }
    ],
    revenueRows: [{
      page: '/article',
      totalAdRevenue: 5,
      publisherAdImpressions: 20,
      publisherAdClicks: 1,
      screenPageViews: 15
    }],
    availability: {
      gsc: true,
      organic: true,
      articleClicks: true,
      attributed: true,
      revenue: true
    }
  });

  assert.equal(rows.length, 1);
  assert.equal(rows[0].articleToCalculatorUsers, 4);
  assert.equal(rows[0].calculatorStartUsers, 3);
  assert.equal(rows[0].firstSuccessUsers, 2);
  assert.equal(rows[0].userCompletionRate, 2 / 3);
  assert.equal(rows[0].pageAdRevenue, 5);
  assert.equal(rows[0].revenuePerOrganicUser, 0.5);
  assert.equal(rows[0].state, 'OK');
});

test('P1 page normalization joins Search Console absolute URLs with GA4 paths without URL global', () => {
  const { source, context } = loadP12Runtime();

  assert.doesNotMatch(source, /new URL\(/);
  assert.equal(
    context.playPointP12NormalizePage_('https://playpoint-sim.com/articles/example.html?utm=x#section'),
    '/articles/example.html'
  );
  assert.equal(
    context.playPointP12NormalizePage_('/articles/example.html/?utm=x#section'),
    '/articles/example.html'
  );
  assert.equal(
    context.playPointP12NormalizePage_('articles/example.html'),
    '/articles/example.html'
  );
  assert.equal(
    context.playPointP12NormalizePage_('https://example.com/articles/example.html'),
    ''
  );

  const rows = context.playPointP12BuildPageValueRows_({
    gscRows: [{
      page: 'https://playpoint-sim.com/articles/example.html',
      clicks: 12,
      impressions: 300
    }],
    organicRows: [{
      page: '/articles/example.html',
      sessions: 20,
      activeUsers: 18
    }],
    articleClickRows: [],
    attributedRows: [],
    revenueRows: [],
    availability: {
      gsc: true,
      organic: true,
      articleClicks: false,
      attributed: false,
      revenue: false
    }
  });

  assert.equal(rows.length, 1);
  assert.equal(rows[0].page, '/articles/example.html');
  assert.equal(rows[0].searchClicks, 12);
  assert.equal(rows[0].organicSessions, 20);
});

test("P1 page-value GSC source uses page-only byPage FINAL evidence instead of query by page totals", () => {
  const { context } = loadP12Runtime();
  const requests = [];
  context.playPointP12GoogleJson_ = (url, options) => {
    requests.push({url, body: options.payload});
    return { rows: [{ keys: ['https://playpoint-sim.com/articles/example.html'], clicks: 9, impressions: 240 }], responseAggregationType: 'byPage' };
  };
  const rows = context.playPointP12FetchGscPage_('sc-domain:playpoint-sim.com', '2026-08-18', '2026-09-16');
  assert.equal(requests.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(requests[0].body.dimensions)), ['page']);
  assert.equal(requests[0].body.aggregationType, 'byPage');
  assert.equal(requests[0].body.dataState, 'final');
  assert.equal(requests[0].body.startDate, '2026-08-18');
  assert.equal(requests[0].body.endDate, '2026-09-16');
  assert.equal(rows[0].page, '/articles/example.html');
  assert.equal(rows[0].clicks, 9);
  context.playPointP12GoogleJson_ = () => ({ rows: [], responseAggregationType: 'byProperty' });
  assert.throws(() => context.playPointP12FetchGscPage_('site', '2026-08-18', '2026-09-16'), /aggregation/i);
});
test('P1 page-value join integrity fails closed to PARTIAL when GSC and GA4 keys split', () => {
  const { context } = loadP12Runtime();

  const broken = context.playPointP12AssessPageValueJoin_([
    {
      page: 'https://playpoint-sim.com/articles/example.html',
      searchClicks: 30,
      organicSessions: 0,
      organicUsers: 0
    },
    {
      page: '/articles/example.html',
      searchClicks: 0,
      organicSessions: 40,
      organicUsers: 35
    }
  ]);

  assert.equal(broken.status, 'PARTIAL');
  assert.equal(broken.absoluteUrlKeys, 1);
  assert.equal(broken.joinRate, 0);
  assert.equal(
    context.playPointP12ResultState_('PAGE_VALUE', {
      availability: {
        gsc: true,
        organic: true,
        articleClicks: true,
        attributed: true,
        revenue: true
      },
      joinIntegrity: broken
    }),
    'PARTIAL'
  );

  const healthy = context.playPointP12AssessPageValueJoin_([
    {
      page: '/articles/example.html',
      searchClicks: 30,
      organicSessions: 40,
      organicUsers: 35
    }
  ]);
  assert.equal(healthy.status, 'OK');
  assert.equal(healthy.joinRate, 1);
});

test('P1 safe-source wrapper preserves structured GSC cross rows and response aggregation', () => {
  const { context } = loadP12Runtime();

  const structured = context.playPointP12SafeSource_(() => ({
    rows: [{ query: 'diamond', value: 'jpn' }],
    responseAggregationType: 'byProperty'
  }));

  assert.equal(structured.ok, true);
  assert.equal(Array.isArray(structured.rows), true);
  assert.equal(structured.rows.length, 1);
  assert.equal(structured.rows[0].query, 'diamond');
  assert.equal(structured.responseAggregationType, 'byProperty');
  assert.equal(structured.error, '');

  const simple = context.playPointP12SafeSource_(() => [{ sourceMedium: 'google / organic' }]);
  assert.equal(simple.ok, true);
  assert.equal(Array.isArray(simple.rows), true);
  assert.equal(simple.rows.length, 1);
});

test("P1 GSC cross windows are adjacent non-overlapping 28 days and use query×country/device byProperty FINAL evidence", () => {
  const { context } = loadP12Runtime();
  const windows = context.playPointP12BuildNonOverlapping28d_('2026-09-11');
  assert.deepEqual(JSON.parse(JSON.stringify(windows)), {
    current: { start: '2026-08-15', end: '2026-09-11', days: 28 },
    previous: { start: '2026-07-18', end: '2026-08-14', days: 28 }
  });
  const requests = [];
  context.playPointP12GoogleJson_ = (_url, options) => {
    requests.push(JSON.parse(JSON.stringify(options.payload)));
    return { rows: [], responseAggregationType: 'byProperty' };
  };
  for (const dims of [['query','country'],['query','device']]) context.playPointP12FetchGscCrossPair_('site', windows, dims);
  assert.equal(requests.length, 4);
  for (const [index, request] of requests.entries()) {
    assert.deepEqual(request.dimensions, index < 2 ? ['query','country'] : ['query','device']);
    assert.equal(request.dataState, 'final');
    assert.equal(request.aggregationType, 'byProperty');
    assert.equal(request.startDate, index % 2 === 0 ? windows.current.start : windows.previous.start);
    assert.equal(request.endDate, index % 2 === 0 ? windows.current.end : windows.previous.end);
  }
  let organicRequest;
  context.playPointP12Ga4Report_ = (_id, body) => { organicRequest = body; return { rows: [] }; };
  context.playPointP12FetchOrganicEngines_('id', windows.current);
  assert.deepEqual(JSON.parse(JSON.stringify(organicRequest.dimensions)), [{name:'sessionSourceMedium'}]);
});
test("P2 URL Inspection stays bounded to critical and top-search URLs and records actual per-URL errors", () => {
  const { context } = loadP12Runtime();
  const writes = stubAnalyticsSheet(context);
  context.playPointP12StyleUrlInspectionSheet_ = () => {};
  const candidates = Array.from({length:40}, (_, i) => ['', '', 'https://playpoint-sim.com/article-' + i, '', 100-i]);
  candidates.push(['','','https://example.com/private','',1000]);
  const gsc = {getLastRow:()=>candidates.length+1,getLastColumn:()=>9,getRange:()=>({getValues:()=>candidates})};
  const spreadsheet = {getSheetByName:()=>gsc};
  const priority = context.playPointP12BuildInspectionPriority_(spreadsheet);
  assert.equal(priority.length, 30);
  assert.equal(priority[0].url, 'https://playpoint-sim.com/');
  assert.ok(priority.some(item => item.url === 'https://playpoint-sim.com/games/'));
  assert.ok(priority.every(item => item.url.startsWith('https://playpoint-sim.com/')));
  assert.equal(new Set(priority.map(item=>item.url)).size, priority.length);
  const requests = [];
  context.playPointP12GoogleJson_ = (url, options) => {
    requests.push({url,body:options.payload});
    if (options.payload.inspectionUrl === priority[1].url) throw new Error('fixture URL failure');
    return {inspectionResult:{indexStatusResult:{verdict:'PASS'}}};
  };
  const result = context.playPointP12CaptureUrlInspection_(spreadsheet);
  assert.equal(result.inspected, 30);
  assert.equal(result.errors, 1);
  assert.equal(requests.length, 30);
  assert.ok(requests.every(r=>r.url.endsWith('/urlInspection/index:inspect')));
  const data = writes.find(w=>w.args[0]===7).value;
  assert.equal(data[1][12], 'ERROR');
  assert.match(data[1][13], /fixture URL failure/);
  assert.equal(data.at(-1)[12], 'OK', '個別URL失敗で後続処理を止めない');
});
test('URL検査はフラグメント別の観測表示を合算して30件の優先順位を決める', () => {
  const { context } = loadP12Runtime();
  const row = (url, impressions) => ['', '', url, '', impressions];
  const root = 'https://playpoint-sim.com/';
  const candidates = Array.from({length:19}, (_, i) => row(root + 'priority-' + i, 300-i));
  candidates.push(row(root+'a#first',60), row(root+'a#second',60),
    row(root+'b',100), row(root+'games/#old',10000),
    row('https://example.com/a#first',99999), row(root+'a?separate=1',80));
  const gsc = {getLastRow:()=>candidates.length+1,getLastColumn:()=>9,getRange:()=>({getValues:()=>candidates})};
  const priority = context.playPointP12BuildInspectionPriority_({getSheetByName:()=>gsc});
  assert.equal(priority.length,30);
  assert.equal(priority.at(-1).url,root+'a');
  assert.equal(priority.at(-1).source,'TOP_GSC_IMPRESSIONS');
  assert.equal(priority.filter(item=>item.url===root+'games/').length,1);
  assert.ok(priority.every(item=>!item.url.includes('#')));
  assert.ok(!priority.some(item=>item.url===root+'b'));
  // フラグメントだけをまとめる。検索パラメータの別URLは混ぜない。
  assert.ok(!priority.some(item=>item.url===root+'a?separate=1'));
  candidates.splice(0,3);
  const smaller = context.playPointP12BuildInspectionPriority_({getSheetByName:()=>gsc});
  assert.ok(smaller.some(item=>item.url===root+'a?separate=1'));
  assert.ok(smaller.some(item=>item.url===root+'a'));
});
test("P1/P2 health reporting failures are logged instead of being silently swallowed", () => {
  const { context } = loadP12Runtime();
  const logs = [];
  context.playPointP12Log_ = (...args) => logs.push(args);
  assert.doesNotThrow(() => context.playPointP12TryHealth_('PAGE_VALUE', () => { throw new Error('fixture health failed'); }));
  assert.equal(logs.length, 1);
  assert.equal(logs[0][0], 'WARN');
  assert.equal(logs[0][1], 'PAGE_VALUE');
  assert.match(logs[0][2], /fixture health failed/);
});
test("P1/P2 collector updates health rows from WAITING to RUNNING/OK/PARTIAL/ERROR semantics", () => {
  const { context } = loadP12Runtime();
  const transitions = [];
  context.playPointP12Log_ = () => {};
  context.playPointP12HealthStart_ = stage => transitions.push([stage, 'RUNNING']);
  context.playPointP12HealthSuccess_ = (stage, _at, state) => transitions.push([stage, state]);
  context.playPointP12HealthError_ = (stage, _at, message) => transitions.push([stage, 'ERROR', message]);
  const complete = { availability:{gsc:true,organic:true,articleClicks:true,attributed:true,revenue:true},joinIntegrity:{status:'OK'} };
  for (const [result, expected] of [[complete,'OK'],[{...complete,availability:{...complete.availability,attributed:false}},'PARTIAL']]) {
    assert.equal(context.playPointP12RunStage_('PAGE_VALUE',()=>result).status, expected);
    assert.deepEqual(transitions.splice(0), [['PAGE_VALUE','RUNNING'],['PAGE_VALUE',expected]]);
  }
  assert.equal(context.playPointP12RunStage_('URL_INSPECTION',()=>({errors:2})).status, 'PARTIAL');
  transitions.length=0;
  const failure = context.playPointP12RunStage_('PAGE_VALUE',()=>{throw new Error('fixture stage failed');});
  assert.equal(failure.status, 'ERROR');
  assert.match(failure.error, /fixture stage failed/);
  assert.equal(transitions[0][1], 'RUNNING');
  assert.equal(transitions[1][1], 'ERROR');
});

test('v11.6.2 Drive safety patch separates reconciled analytics success from owner-sensitive archive maintenance', () => {
  const patch = read('docs/patches/playpoint-analytics-v11.6.2-drive-safe.patch');
  const added = patch.split('\n')
    .filter(line => line.startsWith('+') && !line.startsWith('+++'))
    .map(line => line.slice(1))
    .join('\n');

  assert.match(added, /VERSION:\s*'11\.6\.2'/);
  assert.match(added, /recordHealthSuccess_\('DAILY_RECONCILE'/);
  assert.match(added, /月初Driveバックアップを保留（分析本体は成功）/);
  assert.match(added, /完了月Driveアーカイブを保留（分析本体は成功）/);
  assert.ok(
    added.indexOf("recordHealthSuccess_('DAILY_RECONCILE'") <
      added.indexOf('maybeCreateMonthlyBackup_'),
    'daily reconciliation must be marked successful before optional Drive maintenance'
  );

  assert.match(added, /file\.setContent\(content\)/);
  assert.match(added, /uniqueArchiveFallbackName_/);
  assert.doesNotMatch(added, /existing\.next\(\)\.setTrashed\(true\)/);

  const runbook = read('docs/PLAYPOINT_ANALYTICS_DRIVE_SAFETY_2026-09-30.md');
  assert.match(runbook, /Drive補助保存だけ失敗.*日次再照合はRECONCILED/s);
  assert.match(runbook, /trash-first置換を廃止/);
  assert.match(runbook, /6\/6 success/);
});

function stubAnalyticsSheet(context) {
  const writes = [];
  writes.formats = [];
  const sheet = { clearContents() {}, getRange(...args) { return {
    setValue(value) { writes.push({ args, value }); },
    setValues(value) { writes.push({ args, value }); },
    setNumberFormat(format) { writes.formats.push({ args, format }); }
  }; } };
  context.PropertiesService = { getScriptProperties: () => ({ getProperty: key => key === 'SEARCH_CONSOLE_SITE_URL' ? 'sc-domain:playpoint-sim.com' : null }) };
  context.playPointP12EnsureSheet_ = () => sheet;
  context.playPointP12EnsureRows_ = () => {};
  context.playPointP12StylePageValueSheet_ = () => {};
  context.playPointP12StyleSearchCrossSheet_ = () => {};
  context.playPointP12NowText_ = () => '2026-09-30';
  context.playPointP12BuildGa4Period_ = () => ({ start: '2026-08-29', end: '2026-09-27', days: 30 });
  return writes;
}

test('P1 capture sends the same common window to every source and preserves GA4 when the FINAL probe fails', () => {
  for (const finalEnd of ['2026-09-25', '2026-09-29', null]) {
    const { context } = loadP12Runtime();
    stubAnalyticsSheet(context);
    const requests = [];
    context.playPointP12FindLatestGscFinalDate_ = () => {
      if (!finalEnd) throw new Error('GSC unavailable');
      return finalEnd;
    };
    context.playPointP12FetchGscPage_ = (_site, start, end) => {
      requests.push({ source: 'gsc', start, end }); return [];
    };
    for (const name of ['OrganicLandings', 'ArticleClicks', 'AttributedFunnel', 'PageRevenue']) {
      context[`playPointP12Fetch${name}_`] = (_id, period) => {
        requests.push({ source: name, start: period.start, end: period.end }); return [];
      };
    }
    const result = context.playPointP12CapturePageValueFunnel_({});
    const expectedEnd = finalEnd === '2026-09-25' ? finalEnd : '2026-09-27';
    assert.equal(result.period.end, expectedEnd);
    assert.equal(inclusiveDays(result.period.start, result.period.end), 30);
    assert.equal(requests.length, finalEnd ? 5 : 4);
    for (const request of requests) {
      assert.equal(request.start, result.period.start);
      assert.equal(request.end, result.period.end);
    }
    assert.equal(result.availability.gsc, Boolean(finalEnd));
    assert.equal(result.availability.organic, true);
    assert.equal(result.availability.revenue, true);
    assert.equal(context.playPointP12ResultState_('PAGE_VALUE', result), finalEnd ? 'OK' : 'PARTIAL');
  }
});

test('P1 search-cross caps sheet output while preserving totals and truthful health state', () => {
  for (const count of [0, 5313, 50000, 50001]) {
    const { context } = loadP12Runtime();
    const writes = stubAnalyticsSheet(context);
    context.playPointP12FindLatestGscFinalDate_ = () => '2026-09-25';
    context.playPointP12FetchOrganicEngines_ = () => [];
    context.playPointP12FetchGscCrossPair_ = () => ({ current: [], previous: [] });
    context.playPointP12CrossOutputRows_ = type => type === 'COUNTRY'
      ? Array.from({ length: count }, (_, i) => ['COUNTRY', `query-${i}`, 'jp', 1, 0, i, 0]) : [];
    const result = context.playPointP12CaptureSearchCross_({});
    assert.equal(result.crossRowsTotal, count);
    assert.equal(result.crossRows, Math.min(50000, count));
    assert.equal(result.truncated, count > 50000);
    assert.equal(context.playPointP12ResultState_('SEARCH_CROSS', result), count > 50000 ? 'PARTIAL' : 'OK');
    const status = writes.find(write => write.args[0] === 'F2').value;
    assert.equal(status, count > 50000 ? 'PARTIAL (TRUNCATED 50000 / 50001)' : 'OK');
    if (count > 0) {
      const data = writes.find(write => write.args.length === 4 && write.args[2] === Math.min(50000, count));
      assert.equal(data.value.length, Math.min(50000, count));
      assert.deepEqual(writes.formats.find(f=>f.format==='@').args,[data.args[0],1,Math.min(50000,count),3]);
    }
  }
});

test('Drive safety patch is a valid unified diff for the existing saved core filename', () => {
  const { execFileSync } = require('node:child_process');
  const patch = read('docs/patches/playpoint-analytics-v11.6.2-drive-safe.patch');
  const stat = execFileSync('git', ['apply', '--numstat', '-'], { cwd: root, input: patch, encoding: 'utf8' });
  assert.match(stat, /^\d+\t\d+\tPlayPoint_Analytics_v11_6_1_UiSafe_Code\.gs\s*$/);
});

test('Drive safety patch preserves LF context on Windows checkouts', () => {
  const patchPath='docs/patches/playpoint-analytics-v11.6.2-drive-safe.patch';
  const {execFileSync}=require('node:child_process');
  assert.equal(read(patchPath).includes('\r'),false);
  assert.match(execFileSync('git',['check-attr','eol','--',patchPath],{cwd:root,encoding:'utf8'}), /: eol: lf\s*$/);
});

function installerRuntimes() {
  return [[loadP12Runtime().context, 'installPlayPointAnalyticsP1P2WeeklyTrigger', 'capturePlayPointAnalyticsP1P2'],
    [loadGscCaptureRuntime().context, 'installPlayPointGsc28dWeeklyTrigger', 'captureGscNonOverlapping28d']];
}

test('GA4 P1 fetch follows rowCount through offsets and refuses a missing page', () => {
  const { context } = loadP12Runtime();
  const requests = [];
  context.playPointP12GoogleJson_ = (_url, request) => {
    requests.push(JSON.parse(JSON.stringify(request.payload)));
    return { rowCount: 3, rows: request.payload.offset ? [{id:3}] : [{id:1},{id:2}] };
  };
  assert.equal(context.playPointP12Ga4Report_('id', {limit:'2'}).rows.length, 3);
  assert.deepEqual(requests.map(r=>r.offset || '0'), ['0','2']);
  context.playPointP12GoogleJson_ = (_url, request) => ({rowCount:3,rows:request.payload.offset?[]:[{id:1},{id:2}]});
  assert.throws(()=>context.playPointP12Ga4Report_('id',{limit:'2'}), /incomplete/);
});

test('GA4後続ページの品質制限を保持し、欠落した数値をゼロにしない', () => {
  const {context}=loadP12Runtime();
  context.playPointP12GoogleJson_=(_url,request)=>request.payload.offset?
    {rowCount:2,rows:[{id:2}],metadata:{subjectToThresholding:true,samplingMetadatas:[{samplesReadCount:'1'}]}}:
    {rowCount:2,rows:[{id:1}]};
  const r=context.playPointP12Ga4Report_('id',{limit:'1'});
  assert.equal(r.metadata.subjectToThresholding,true);assert.equal(r.metadata.samplingMetadatas.length,1);
  for(const value of [undefined,'','not-a-number']) {
    assert.throws(()=>context.playPointP12ParseGa4Rows_({rows:[{metricValues:[{value}]}]},[],['sessions']),/missing or invalid/);
  }
  assert.equal(context.playPointP12ParseGa4Rows_({rows:[{metricValues:[{value:'0'}]}]},[],['sessions'])[0].sessions,0);
});

test('編集候補の全GA4取得経路は制限されたレポートをOKとして返さない', () => {
  const {context}=loadP12Runtime();
  for(const metadata of [{subjectToThresholding:true},{dataLossFromOtherRow:true},{samplingMetadatas:[{}]}]) {
    context.playPointP12Ga4Report_=()=>({metadata,rows:[]});
    for(const name of ['OrganicLandings','ArticleClicks','AttributedFunnel','PageRevenue','OrganicEngines']) {
      assert.throws(()=>context['playPointP12Fetch'+name+'_']('p',{start:'2026-09-01',end:'2026-09-30'}),/sourceを保留/);
    }
  }
  context.playPointP12Ga4Report_=()=>({rows:[]});
  assert.equal(context.playPointP12FetchOrganicLandings_('p',{}).length,0);
});

test('ページ広告収益は明示した円通貨で取得し、異なる通貨を円として表示しない', () => {
  const {context}=loadP12Runtime();let request;
  context.playPointP12Ga4Report_=(_p,body)=>{request=body;return {metadata:{currencyCode:'JPY'},rows:[]};};
  context.playPointP12FetchPageRevenue_('p',{});assert.equal(request.currencyCode,'JPY');
  context.playPointP12Ga4Report_=()=>({metadata:{currencyCode:'USD'},rows:[]});
  assert.throws(()=>context.playPointP12FetchPageRevenue_('p',{}),/通貨/);
});

test('日次拡張の鮮度は36時間、週次は9日で判定し、ERRORを消さない', () => {
  const patch=read('docs/patches/playpoint-analytics-v11.6.4-health.patch');
  const after=patch.split(/\r?\n/).filter(line=>line.startsWith(' ')||(line.startsWith('+')&&!line.startsWith('+++')))
    .map(line=>line.slice(1)).join('\n');
  const fn=after.match(/function effectiveExtensionHealthState_\(row\) \{[\s\S]*?\n\}/)[0];
  class Clock extends Date { static now(){return Date.parse('2026-10-09T08:00:00+09:00');} }
  const c=vm.createContext({Date:Clock,DATA_STATE:{ERROR:'ERROR',STALE:'STALE'}});vm.runInContext(fn,c);
  const row=['P1P2 EVENT_DAILY','','2026-10-07 00:00:00','','OK'];
  assert.equal(c.effectiveExtensionHealthState_(row),'STALE');
  row[0]='P1 ページ価値ファネル';assert.equal(c.effectiveExtensionHealthState_(row),'OK');
  row[0]='P1P2 READER_OUTCOMES';row[2]='2026-10-08 08:00:00';assert.equal(c.effectiveExtensionHealthState_(row),'OK');
  row[4]='ERROR';assert.equal(c.effectiveExtensionHealthState_(row),'ERROR');
  row[4]='RUNNING';row[1]='2026-10-09 06:00:00';assert.equal(c.effectiveExtensionHealthState_(row),'STALE');
});

test('Google transport retries 429 and server errors but stops on an authorization error', () => {
  const { context } = loadP12Runtime();
  let calls=0;
  context.ScriptApp={getOAuthToken:()=> 'test-token'};
  context.Utilities={sleep:()=>{}};
  context.UrlFetchApp={fetch:()=>{calls++;const code=calls===1?429:200;return {getResponseCode:()=>code,getContentText:()=> '{}'};}};
  context.playPointP12GoogleJson_('https://example.invalid',{});
  assert.equal(calls,2);
  calls=0;
  context.UrlFetchApp={fetch:()=>{calls++;return {getResponseCode:()=>403,getContentText:()=> '{}'};}};
  assert.throws(()=>context.playPointP12GoogleJson_('https://example.invalid',{}), /403/);
  assert.equal(calls,1);
});

test('Extension stages and history writes reuse the core lock and preserve monitoring failures', () => {
  const {context}=loadP12Runtime();
  const events=[];
  context.withScriptLock_=fn=>{events.push('lock');try{return fn();}finally{events.push('unlock');}};
  context.playPointP12Log_=()=>{};context.playPointP12TryHealth_=()=>{};
  context.playPointP12RunStage_('PAGE_VALUE',()=>{events.push('write');return {};});
  assert.deepEqual(events,['lock','write','unlock']);
  const gsc=loadGscCaptureRuntime().context;
  gsc.withScriptLock_=context.withScriptLock_;
  gsc.playPointGscCaptureUnlocked_=()=>({status:'SKIPPED_STALE_TRIGGER'});
  assert.equal(gsc.captureGscNonOverlapping28d().status,'SKIPPED_STALE_TRIGGER');
  assert.deepEqual(events.slice(-2),['lock','unlock']);
});

test('URL Inspection releases the common lock during network calls and locks only sheet access', () => {
  const {context} = loadP12Runtime(); const writes = stubAnalyticsSheet(context);
  let depth = 0, otherUpdated = false;
  context.withScriptLock_ = fn => { assert.equal(depth,0); depth++; try {return fn();} finally {depth--;} };
  context.playPointP12BuildInspectionPriority_ = () => {assert.equal(depth,1);return [{url:'https://playpoint-sim.com/',source:'fixed'}];};
  context.playPointP12InspectUrl_ = () => {
    assert.equal(depth,0);
    context.withScriptLock_(() => {otherUpdated = true;});
    return {inspectionResult:{indexStatusResult:{verdict:'PASS'}}};
  };
  context.playPointP12StyleUrlInspectionSheet_ = () => assert.equal(depth,1);
  assert.equal(context.playPointP12CaptureUrlInspection_({}).inspected,1);
  assert.equal(otherUpdated,true); assert.ok(writes.length > 0); assert.equal(depth,0);
});

test('URL Inspection lease rejects overlap, recovers expiry, and releases on failure', () => {
  const {context} = loadP12Runtime(); const props = new Map(); let depth = 0;
  context.PropertiesService = {getScriptProperties:()=>({getProperty:key=>props.get(key),setProperty:(key,value)=>props.set(key,value),deleteProperty:key=>props.delete(key)})};
  context.withScriptLock_ = fn => {assert.equal(depth,0);depth++;try{return fn();}finally{depth--;}};
  context.playPointP12Log_ = () => assert.equal(depth,1);
  context.playPointP12TryHealth_ = (_stage,fn) => fn();
  for (const name of ['playPointP12HealthStart_','playPointP12HealthSuccess_','playPointP12HealthError_']) context[name] = () => assert.equal(depth,1);
  const result = context.playPointP12RunStage_('URL_INSPECTION',()=>{
    assert.equal(depth,0);
    assert.throws(()=>context.playPointP12RunStage_('URL_INSPECTION',()=>({errors:0})), /別の実行/);
    return {errors:0};
  });
  assert.equal(result.status,'OK'); assert.equal(props.size,0);
  props.set('PLAYPOINT_P12_INSPECTION_LEASE',JSON.stringify({until:Date.now()-1}));
  const failed = context.playPointP12RunStage_('URL_INSPECTION',()=>{throw Error('inspection failed');});
  assert.equal(failed.status,'ERROR'); assert.equal(props.size,0); assert.equal(depth,0);
  props.set('PLAYPOINT_P12_INSPECTION_LEASE','{broken');
  assert.equal(context.playPointP12RunStage_('URL_INSPECTION',()=>({errors:0})).status,'OK');
  assert.equal(props.size,0);
});

test('All URL Inspection failures or empty responses preserve the previous inspection report', () => {
  for (const empty of [false,true]) {
    const {context} = loadP12Runtime();
    context.playPointP12NowText_ = () => '2026-10-05 14:00:00';
    context.playPointP12GetSiteUrl_ = () => 'sc-domain:playpoint-sim.com';
    context.playPointP12BuildInspectionPriority_ = () => [{url:'https://playpoint-sim.com/',source:'fixed'}];
    context.playPointP12InspectUrl_ = () => {if (empty) return {};throw Error('permission failed');};
    context.playPointP12EnsureSheet_ = () => {throw Error('must not replace the old report');};
    assert.throws(()=>context.playPointP12CaptureUrlInspection_({}), /全対象.*前回/);
  }
});

test('All-source failures preserve previous analytical reports before any sheet clear', () => {
  const {context}=loadP12Runtime();
  context.playPointP12GetGa4PropertyId_=()=> 'id';context.playPointP12GetSiteUrl_=()=> 'site';
  context.playPointP12BuildGa4Period_=()=>({start:'2026-09-01',end:'2026-09-30'});
  context.playPointP12FindLatestGscFinalDate_=()=> '2026-09-30';
  context.playPointP12SafeSource_=()=>({ok:false,rows:[],error:'unavailable'});
  context.playPointP12EnsureSheet_=()=>{throw Error('must not clear the old report');};
  assert.throws(()=>context.playPointP12CapturePageValueFunnel_({}), /previous report preserved/);
  assert.throws(()=>context.playPointP12CaptureSearchCross_({}), /previous report preserved/);
});

test('GSC manual periods reject nonexistent dates and query text cannot become a formula', () => {
  const {context}=loadGscCaptureRuntime();
  assert.throws(()=>context.playPointGscBuildWindows_('2026-02-31'), /date/);
  assert.equal(context.playPointGscBuildWindows_('2024-02-29').current.end,'2024-02-29');
  assert.deepEqual(JSON.parse(JSON.stringify(context.playPointGscLiteralRow_(['=IMPORTXML("x")',0]))), ["'=IMPORTXML(\"x\")",0]);
});
function stubTriggers(context, handler, existing = []) {
  const calls = [];
  const created = { getHandlerFunction: () => handler, getUniqueId: () => 'new-uid' };
  const chain = Object.fromEntries(['timeBased', 'onWeekDay', 'atHour', 'inTimezone'].map(method => [method, value => { calls.push([method, value]); return chain; }]));
  chain.create = () => { calls.push(['create']); return created; };
  context.ScriptApp = { WeekDay: { FRIDAY: 'FRIDAY' }, getProjectTriggers: () => existing,
    newTrigger(name) { calls.push(['new', name]); return chain; }, deleteTrigger(trigger) { calls.push(['delete', trigger]); } };
  return { calls, created };
}


test('search cross writes explicit integer formats despite changing header row', () => {
  const { context } = loadP12Runtime();
  const formats = [];
  const range = (...args) => ({
    setFontWeight() { return this; },
    setFontSize() { return this; },
    setNumberFormat(format) { formats.push([args,format]); return this; }
  });
  context.playPointP12StyleSearchCrossSheet_({getRange:range,setFrozenRows(){},setColumnWidth(){}},5,12,20,30);
  assert.deepEqual(formats,[
    [[6,2,12,2],'#,##0'],[[6,4,12,1],'0.00%'],
    [[21,4,30,4],'#,##0'],[[21,8,30,2],'0.00%'],
    [[21,10,30,2],'0.00'],[[21,12,30,1],'#,##0'],[[21,13,30,1],'0.00%']
  ]);
});

test('URL Inspection uses bounded batches, preserves order, and retries only transient failures', () => {
  const { context } = loadP12Runtime();
  const items = Array.from({length:12},(_,i)=>({url:'https://playpoint-sim.com/a'+i}));
  const sizes=[],retried=[];
  context.ScriptApp={getOAuthToken:()=> 'fixture-token'};
  context.UrlFetchApp={fetchAll(requests){
    sizes.push(requests.length);
    return requests.map(request=>{
      const input=JSON.parse(request.payload);
      assert.equal(request.url,'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect');
      assert.equal(request.headers.Authorization,'Bearer fixture-token');
      assert.equal(input.siteUrl,'sc-domain:playpoint-sim.com');
      const status=input.inspectionUrl.endsWith('/a1')?429:input.inspectionUrl.endsWith('/a2')?403:200;
      return {getResponseCode:()=>status,getContentText:()=>JSON.stringify({url:input.inspectionUrl})};
    });
  }};
  context.playPointP12InspectUrl_=(_site,url)=>{retried.push(url);return {url};};
  const result=context.playPointP12InspectBatches_('sc-domain:playpoint-sim.com',items,Date.now()+60000);
  assert.deepEqual(sizes,[5,5,2]);
  assert.deepEqual(retried,[items[1].url]);
  assert.equal(result.length,12);
  assert.equal(result[1].payload.url,items[1].url);
  assert.match(result[2].error.message,/403/);
  assert.equal(result[11].payload.url,items[11].url);
});

test('URL Inspection time budget is checked before new requests and leaves old report untouched', () => {
  const { context } = loadP12Runtime();
  context.playPointP12GetSiteUrl_=()=>{throw Error('must not fetch after deadline');};
  context.playPointP12EnsureSheet_=()=>{throw Error('must not overwrite report');};
  assert.throws(()=>context.playPointP12CaptureUrlInspection_({},Date.now()-1),/実行時間予算.*前回の検査表/);
});

test('manual inspection retries without changing other analytics stages or triggers', () => {
  const { context } = loadP12Runtime();
  context.playPointP12GetSpreadsheet_=()=>({});
  const calls=[];
  context.playPointP12RunStage_=stage=>{calls.push(stage);return {stage,status:'OK'};};
  assert.equal(context.capturePlayPointUrlInspectionOnly().status,'OK');
  assert.deepEqual(calls,['URL_INSPECTION']);
});


function fakeGscIndexBook(context, historyRows) {
  const reads=[], writes=[];
  const sheets=[];
  function sheet(name, values, id, cols) {
    let data=values.map(row=>row.slice());
    const api={
      getParent:()=>book,getSheetId:()=>id,getLastRow:()=>data.length,
      getMaxRows:()=>Math.max(1000,data.length),getMaxColumns:()=>cols,
      insertRowsAfter(){},insertColumnsAfter(){},setFrozenRows(){},setColumnWidth(){},setColumnWidths(){},
      getRange(row,col,count=1,width=1){
        const range={
          getValue(){reads.push({name,row,col,count:1,width:1,kind:'value'});return data[row-1]?.[col-1]??'';},
          getValues(){reads.push({name,row,col,count,width,kind:'values'});return Array.from({length:count},(_,i)=>
            Array.from({length:width},(_,j)=>data[row-1+i]?.[col-1+j]??''));},
          setValues(rows){writes.push({name,row,col,count,width});rows.forEach((values,i)=>{
            data[row-1+i]??=[];values.forEach((v,j)=>data[row-1+i][col-1+j]=v);
          });return range;},
          clearContent(){data.splice(row-1,count);return range;},
          setFontWeight(){return range;},setNumberFormat(){return range;}
        };return range;
      },
      append(row){data.push(row.slice());},
      set(row,col,value){data[row-1][col-1]=value;},
      values(){return data.map(row=>row.slice());}
    };
    sheets.push({name,api});return api;
  }
  const book={getSheetByName(name){return sheets.find(x=>x.name===name)?.api??null;},
    insertSheet(name){return sheet(name,[],987,26);},getSheets(){return sheets.map(x=>x.api);}};
  const history=sheet(context.PLAYPOINT_GSC_28D_CONFIG.historySheet,historyRows,456,23);
  return {book,history,reads,writes,index:()=>book.getSheetByName(context.PLAYPOINT_GSC_28D_CONFIG.indexSheet)};
}

test('GSC index reads only appended IDs and exact pair blocks; noncontiguous recovery is preserved',()=>{
  const {context:c}=loadGscCaptureRuntime();
  const a='2026-09-01__2026-09-28',b='2026-09-08__2026-10-05',d='2026-09-15__2026-10-12';
  const row=(id,label)=>[id,'current_28d','raw','','','QUERY_PAGE_RAW',label];
  const f=fakeGscIndexBook(c,[Array.from(c.PLAYPOINT_GSC_28D_CONFIG.headers),row(a,'a1'),row(a,'a2'),row(b,'b1'),row(b,'b2'),row(b,'b3')]);
  const first=c.playPointGscRowsForPair_(f.history,a);
  assert.equal(first.length,2);
  const historyName=c.PLAYPOINT_GSC_28D_CONFIG.historySheet;
  const scan=()=>f.reads.filter(x=>x.name===historyName&&x.kind==='values'&&x.width===1).map(x=>[x.row,x.count]);
  assert.deepEqual(scan(),[[2,5]]);
  f.reads.length=0;
  assert.equal(c.playPointGscRowsForPair_(f.history,b).length,3);
  assert.deepEqual(scan(),[]);
  f.history.append(row(d,'d1'));f.history.append(row(d,'d2'));f.history.append(row(a,'a3'));
  f.reads.length=0;
  const recovered=c.playPointGscRowsForPair_(f.history,a);
  assert.deepEqual(Array.from(recovered,x=>x[6]),['a1','a2','a3']);
  assert.deepEqual(scan(),[[7,3]]);
  const index=f.index().values();
  assert.equal(index[1][1],9);
  assert.deepEqual(index.slice(3).map(x=>x.slice(0,4)),[[a,2,3,2],[b,4,6,3],[d,7,8,2],[a,9,9,1]]);
  assert.equal(f.writes.some(x=>x.name===historyName),false);
});

test('GSC index detects old/invalid cursor or source mismatch and repairs shifted pair blocks without rewriting raw history',()=>{
  const {context:c}=loadGscCaptureRuntime();
  const a='2026-09-01__2026-09-28',b='2026-09-08__2026-10-05',d='2026-09-15__2026-10-12';
  const f=fakeGscIndexBook(c,[Array.from(c.PLAYPOINT_GSC_28D_CONFIG.headers),[a],[a],[b],[b],[d]]);
  assert.equal(c.playPointGscRowsForPair_(f.history,a).length,2);
  f.history.set(3,1,b); // indexed block now includes a different pair; force full reindex
  assert.equal(c.playPointGscRowsForPair_(f.history,a).length,1);
  assert.equal(c.playPointGscRowsForPair_(f.history,b).length,3);
  const old=f.index().values(),now=Date.now();
  assert.equal(c.playPointGscIndexRead_(old,999,6,now),null);
  assert.equal(c.playPointGscIndexRead_(old,456,3,now),null);
  old[1][2]=now-c.PLAYPOINT_GSC_28D_CONFIG.indexAuditMs;
  assert.equal(c.playPointGscIndexRead_(old,456,6,now),null);
  old[0][0]='unrelated';
  assert.throws(()=>c.playPointGscIndexRead_(old,456,6,now),/同名/);
  assert.equal(f.writes.some(x=>x.name===c.PLAYPOINT_GSC_28D_CONFIG.historySheet),false);
});

test('GSC index rejects invalid IDs and reports a conservative cell planning budget rather than deleting history',()=>{
  const {context:c}=loadGscCaptureRuntime();
  assert.equal(c.playPointGscIndexPairValid_('2026-02-30__2026-03-29'),false);
  assert.equal(c.playPointGscIndexPairValid_('2026-09-01__2026-09-29'),false);
  assert.throws(()=>c.playPointGscIndexAppendIds_([], [['']],2),/不正pair_id/);
  const a='2026-09-01__2026-09-28',b='2026-09-08__2026-10-05';
  const history={getMaxRows:()=>335000,getMaxColumns:()=>23};
  const ss={getSheets:()=>[history,{getMaxRows:()=>10000,getMaxColumns:()=>26}]};
  const capacity=c.playPointGscIndexCapacity_(ss,history,[[a,2,10001,10000],[b,10002,20001,10000]],20001);
  assert.equal(capacity.cells,7965000);assert.equal(capacity.nextRows,10000);
  assert.equal(capacity.state,'PLAN_ARCHIVE');assert.equal(capacity.historyRows,20000);
  assert.equal(capacity.pairs,2);
});

test('GSC append formats only the appended CTR and position ranges, and never scans/formats entire columns',()=>{
  const {context:c}=loadGscCaptureRuntime(),calls=[];
  const sheet={getLastRow:()=>10,getMaxRows:()=>100,getRange(...args){return {
    setNumberFormat(format){calls.push(['format',args,format]);},
    setValues(rows){calls.push(['write',args,rows.length]);}
  };}};
  c.playPointGscAppendRows_(sheet,[['x'],['y']]);
  assert.deepEqual(calls,[['format',[11,1,2,9],'@'],['format',[11,14,2,10],'@'],['format',[11,12,2,1],'0.00%'],['format',[11,13,2,1],'0.00'],
    ['write',[11,1,2,23],2]]);
});


function verifiedGscFixture(c){
  const windows=c.playPointGscBuildWindows_('2026-11-17'),pairId=windows.current.start+'__'+windows.current.end,site='sc-domain:playpoint-sim.com';
  const raw={rows:[{query:'q',exactUrl:'https://playpoint-sim.com/a',baseUrl:'https://playpoint-sim.com/a',clicks:2,impressions:10,ctr:0.2,position:3},
    {query:'q2',exactUrl:'https://playpoint-sim.com/b#x',baseUrl:'https://playpoint-sim.com/b',clicks:1,impressions:5,ctr:0.2,position:4}],
    requestAggregationType:'byPage',responseAggregationType:'byPage'};
  const bundle={raw,normalized:c.playPointGscNormalizeRows_(raw.rows),propertyTotal:{clicks:4,impressions:25,ctr:0.16,position:3,requestAggregationType:'byProperty',responseAggregationType:'byProperty'}};
  const rows=[...c.playPointGscBundleHistoryValues_(pairId,'current_28d',windows.current,bundle,site,'2026-11-25 09:00:00'),
    ...c.playPointGscBundleHistoryValues_(pairId,'previous_28d',windows.previous,bundle,site,'2026-11-25 09:00:00')];
  return {windows,pairId,site,rows};
}
test('GSC receipt proves complete returned rows, detects lost rows despite six layers, edits and duplicate receipts',()=>{
  const {context:c}=loadGscCaptureRuntime();
  const {windows,pairId,site,rows}=verifiedGscFixture(c);
  const evidence=c.playPointGscEvidence_(rows,pairId,windows,site);
  assert.equal(evidence.count,10);assert.match(evidence.digest,/^[a-f0-9]{64}$/);
  assert.equal(c.playPointGscVerifiedPair_(rows,pairId,windows,site),false);
  const receipt=c.playPointGscReceiptRow_(pairId,windows,site,'2026-11-25 09:00:00',evidence);
  const all=[...rows,receipt];
  assert.equal(c.playPointGscVerifiedPair_(all,pairId,windows,site),true);
  assert.equal(c.playPointGscVerifiedPair_(all.slice().reverse(),pairId,windows,site),true);
  const missing=all.slice(1);
  assert.equal(c.playPointGscPairComplete_(missing),true);
  assert.equal(c.playPointGscVerifiedPair_(missing,pairId,windows,site),false);
  const changed=all.map(r=>Array.from(r));changed[0][9]++;
  assert.equal(c.playPointGscVerifiedPair_(changed,pairId,windows,site),false);
  assert.equal(c.playPointGscVerifiedPair_(all.concat([receipt]),pairId,windows,site),false);
  assert.equal(c.playPointGscVerifiedPair_(all,pairId,windows,'wrong site'),false);
  const fetched=all.map(r=>Array.from(r));fetched[0][20]='2026-11-26 09:00:00';
  assert.equal(c.playPointGscVerifiedPair_(fetched,pairId,windows,site),true);
});
test('GSC rejects absent property totals, invalid metrics and repeated API pages rather than silently constructing zeros',()=>{
  const {context:c}=loadGscCaptureRuntime();
  c.playPointGscQueryApi_=()=>({responseAggregationType:'byProperty',rows:[]});
  assert.throws(()=>c.playPointGscFetchPropertyTotal_('site','2026-10-21','2026-11-17'),/未取得/);
  c.PLAYPOINT_GSC_28D_CONFIG={...c.PLAYPOINT_GSC_28D_CONFIG,rowLimit:1};
  c.playPointGscQueryApi_=()=>({responseAggregationType:'byPage',rows:[{keys:['a','https://playpoint-sim.com/a'],clicks:1,impressions:3,ctr:1/3,position:3}]});
  assert.throws(()=>c.playPointGscFetchQueryPageRows_('site','2026-10-21','2026-11-17'),/重複/);
  c.playPointGscQueryApi_=()=>({responseAggregationType:'byPage',rows:[{keys:['a','https://playpoint-sim.com/a'],clicks:1,impressions:3,ctr:0.3}]});
  assert.throws(()=>c.playPointGscFetchQueryPageRows_('site','2026-10-21','2026-11-17'),/不正/);
});


test('legacy GSC data with date-coerced and numeric queries remains internally auditable but never receives a verified receipt',()=>{
  const {context:c}=loadGscCaptureRuntime();
  const {windows,pairId,site,rows}=verifiedGscFixture(c);
  const legacy=rows.map(row=>Array.from(row));
  // Actual Sheets reads a date-formatted query as a Date, not the original text.
  const date=vm.runInContext("new Date('2026-10-13T00:00:00+09:00')",c);
  legacy.forEach(row=>{if(row[6]==='q')row[6]=date;else if(row[6]==='q2')row[6]=10000;});
  const original=JSON.stringify(legacy);
  const audit=c.playPointGscAuditLegacyPair_(legacy,pairId,windows,site);
  assert.equal(audit.state,'LEGACY_UNVERIFIED');
  assert.equal(audit.rows,10);assert.equal(audit.ambiguousQueries,8);
  assert.equal(JSON.stringify(legacy),original);
  assert.throws(()=>c.playPointGscEvidence_(legacy,pairId,windows,site),/不正/);
  const corrupted=legacy.map(row=>row.slice());corrupted.find(row=>row[5]==='QUERY_BASE_URL_NORMALIZED')[10]++;
  assert.throws(()=>c.playPointGscAuditLegacyPair_(corrupted,pairId,windows,site),/内部整合/);
  const result=c.playPointGscLegacyResult_(pairId,windows,audit,'original unavailable');
  assert.equal(result.status,'LEGACY_UNVERIFIED');assert.match(result.detail,/8行/);
});

test('legacy capture marks only the matching comparison view and does not refetch or append ambiguous query records',()=>{
  const {context:c}=loadGscCaptureRuntime();
  const {windows,pairId,site,rows}=verifiedGscFixture(c);
  const legacy=rows.map(row=>Array.from(row));
  legacy.forEach(row=>{if(row[6]==='q')row[6]=123;});
  const writes=[];
  const matching={getLastRow:()=>20,getRange:a=>({
    getValue:()=>a==='B2'?pairId:a==='A5'?'比較状態':'',
    setValue:v=>writes.push([a,v])
  })};
  const different={getLastRow:()=>20,getRange:a=>({getValue:()=>a==='B2'?'2026-10-14__2026-11-10':'比較状態',setValue:()=>{throw Error('unrelated write');}})};
  c.playPointGscGetSpreadsheet_=()=>({getSheetByName:n=>n===c.PLAYPOINT_GSC_28D_CONFIG.comparisonSheet?matching:different});
  c.playPointGscGetSiteUrl_=()=>site;
  c.playPointGscEnsureHistorySheet_=()=>({});
  c.playPointGscRowsForPair_=()=>legacy;
  c.playPointGscAppendRows_=()=>{throw Error('unexpected append');};
  c.playPointGscFetchWindowBundle_=()=>{throw Error('unexpected API request');};
  const result=c.playPointGscCaptureUnlocked_(windows.current.end);
  assert.equal(result.status,'LEGACY_UNVERIFIED');
  assert.equal(writes.length,2);assert.deepEqual(writes[0],['B5','LEGACY_UNVERIFIED']);
  assert.match(writes[1][1],/原文未確認の型変換 4行/);
});

test('GSC comparison writes ISO periods and literal query columns before the full grid, never auto-converts 10/13 or 001',()=>{
  const {context:c}=loadGscCaptureRuntime();
  const {windows,pairId,site,rows}=verifiedGscFixture(c);
  rows.forEach(row=>{if(row[6]==='q')row[6]='10/13';else if(row[6]==='q2')row[6]='001';});
  const evidence=c.playPointGscEvidence_(rows,pairId,windows,site);
  const all=[...rows,c.playPointGscReceiptRow_(pairId,windows,site,'2026-11-25',evidence)];
  const calls=[];let grid;
  const sheet={getLastRow:()=>0,getMaxColumns:()=>14,getMaxRows:()=>1000,setFrozenRows(){},autoResizeColumns(){},
    getRange(...args){const range={setNumberFormat(v){calls.push(['format',args,v]);return range;},setValues(v){calls.push(['write',args]);grid=v;return range;},setFontWeight(){return range;},setFontSize(){return range;},clearContent(){return range;}};return range;}};
  c.playPointGscBuildLayerComparisonSheet_({getSheetByName:()=>sheet},'view',all,pairId,'raw','Raw','exact URL',7);
  assert.deepEqual(calls[0],['format',[16,1,2,2],'@']);
  assert.equal(calls[1][0],'write');
  assert.equal(grid[2][1],windows.current.start+' ～ '+windows.current.end);
  assert.deepEqual(Array.from(grid.slice(15),r=>r[0]).sort(),['001','10/13']);
});

function searchDemandRuntime(fetch) {
  const {context:c}=loadGscCaptureRuntime();
  vm.runInContext(read('scripts/gsc-daily-demand.gs'),c);
  c.fetchSearchConsoleRaw_=fetch;
  c.ppGscSnapshot_=()=>({});
  c.withScriptLock_=callback=>callback();
  c.pacificDateString_=()=> '2026-12-13';
  c.getTargetSpreadsheet_=()=>({});
  c.getOrCreateLogSheet_=()=>({});
  c.loadHealthState_=()=>({});
  c.Utilities.formatDate=()=> '2026-12-13';
  c.currentTimestamp_=()=> '2026-12-13 22:00:00';
  c.SpreadsheetApp={flush(){}};
  c.errorMessage_=String;
  c.recordHealthAttempt_=c.recordHealthSuccess_=c.recordHealthFailure_=c.updateHealthSheet_=c.writeLog_=()=>{};
  return c;
}

function demandResponse(p) {
  const responseAggregationType=p.aggregationType;
  if (p.dimensions[0]==='date') {
    return {responseAggregationType,rows:Array.from({length:14},(_,i)=>({keys:[new Date(Date.UTC(2026,11,11-i)).toISOString().slice(0,10)]}))};
  }
  const keys=p.dimensions.length===1?['001']:['001','https://example.org/page#fragment'];
  return {responseAggregationType,rows:[{keys,clicks:1,impressions:2,ctr:0.5,position:2}]};
}

test('検索需要はPT確定14日と未確定日を再照合し、ページ明細を検索語に加算しない',()=>{
  const requests=[];
  const c=searchDemandRuntime(p=>{requests.push(p);return demandResponse(p);});
  let data;
  c.ppSearchPublish_=(_,v)=>{data=v;};
  const done=c.capturePlayPointSearchDemand();
  assert.equal(done.end,'2026-12-11');
  assert.equal(done.status,'FINAL');
  assert.equal(requests.length,24);
  assert.equal(requests[0].dataState,'final');
  for (const p of requests.slice(1)) {
    assert.equal(p.startDate,p.endDate);
    assert.equal(p.type,'web');
    assert.equal(p.dataState,p.endDate==='2026-12-12'?'all':'final');
    assert.equal(p.aggregationType,p.dimensions.includes('page')?'byPage':'byProperty');
  }
  assert.equal(data.queries.length,15);
  assert.equal(data.pages.length,8);
  assert.equal(data.queries[0][6],'PROVISIONAL');
  assert.equal(data.queries[14][0],'2026-11-28');
  const row=c.ppSearchTrends_(data)[0];
  assert.deepEqual(Array.from(row.slice(0,8)),['001','',14,14,0,7,7,0]);
  assert.deepEqual(Array.from(row.slice(17)),['https://example.org/page#fragment','2026-12-11','2026-12-05 ～ 2026-12-11','2026-11-28 ～ 2026-12-04']);
});

test('最終日初出・上昇・減少を区別し、CTRを再計算し順位を表示で加重する',()=>{
  const c=searchDemandRuntime();
  const queries=[
    ['2026-12-11','10/13',0,30,0,1,'FINAL'],
    ['2026-12-11','q',1,10,0.1,2,'FINAL'],['2026-12-10','q',9,90,0.1,4,'FINAL'],
    ['2026-12-04','q',0,30,0,1,'FINAL'],['2026-12-12','q',20,400,0.05,1,'PROVISIONAL'],
    ['2026-12-02','old',2,100,0.02,8,'FINAL'],['2026-12-05','old',1,10,0.1,3,'FINAL'],
    ['2026-12-04','missing',0,2,0,1,'FINAL']
  ];
  const rows=c.ppSearchTrends_({end:'2026-12-11',queries,pages:[]});
  const row=q=>rows.find(r=>r[0]===q);
  assert.equal(row('10/13')[1],'最終日初出 / 新規候補 / 3日急伸 / 7日急伸 / クリックなし');
  assert.equal(row('q')[1],'3日急伸 / 7日急伸');
  assert.deepEqual(Array.from(row('q').slice(8,17)),[0.1,0,3.8,1,100,0,100,10,90]);
  assert.equal(row('old')[1],'7日減少');
  assert.equal(row('missing')[1],'直近未観測');
  assert.equal(row('missing')[8],'');
  assert.equal(row('missing')[10],'');
});

test('日別ページ送りを行い、不正集計・空の確定日・取得途中の障害を前回表へ書かない',()=>{
  const offsets=[];
  const c=searchDemandRuntime(p=>{offsets.push(p.startRow);return p.startRow?{responseAggregationType:'byProperty'}:demandResponse(p);});
  const src=read('scripts/gsc-daily-demand.gs').replace('rowLimit: 25000','rowLimit: 1');
  const small={...c,fetchSearchConsoleRaw_:c.fetchSearchConsoleRaw_};
  vm.runInNewContext(src,small);
  assert.equal(small.ppSearchDay_('2026-12-11',true,false,Infinity).length,1);
  assert.deepEqual(offsets,[0,1]);
  small.fetchSearchConsoleRaw_=demandResponse;
  assert.throws(()=>small.ppSearchDay_('2026-12-11',true,false,Infinity),/重複/);
  for (const kind of ['empty','aggregate','gap','network','invalid']) {
    let writes=0,failures=0;
    const t=searchDemandRuntime(p=>{
      const r=demandResponse(p);
      if(kind==='gap'&&p.dimensions[0]==='date')r.rows.splice(4,1);
      if(p.startDate==='2026-12-09'){
        if(kind==='network')throw Error('通信失敗');
        if(kind==='empty')r.rows=[];
        if(kind==='aggregate')r.responseAggregationType='auto';
        if(kind==='invalid')r.rows[0].position=NaN;
      }
      return r;
    });
    t.ppSearchPublish_=()=>writes++;
    t.recordHealthFailure_=()=>failures++;
    assert.throws(()=>t.capturePlayPointSearchDemand());
    assert.equal(writes,0);
    assert.equal(failures,1);
  }
});

test('同一PT日の重複取得を抑止し、確定日の進行・失敗・手動実行時は再取得する',()=>{
  let writes=0;
  const c=searchDemandRuntime(demandResponse);
  const last={dataThrough:'2026-12-11',lastSuccessEpochMs:1,dataState:'FINAL'};
  c.loadHealthState_=()=>({GSC_DAILY_DEMAND:last});
  c.ppSearchPublish_=()=>writes++;
  c.runSearchConsoleProvisionalCore_=()=>({success:true});
  assert.equal(c.ppSearchScheduled_().success,true);
  assert.equal(writes,0);
  c.capturePlayPointSearchDemand();
  last.dataThrough='2026-12-10';
  c.ppSearchScheduled_();
  last.dataThrough='2026-12-11';
  last.dataState='ERROR';
  c.runSearchConsoleProvisionalCore_=()=>{throw Error('速報エラー');};
  assert.throws(()=>c.ppSearchScheduled_(),/速報エラー/);
  assert.equal(writes,3);
  last.dataThrough='2026-12-12';
  assert.throws(()=>c.capturePlayPointSearchDemand(),/後退/);
  assert.equal(writes,3);
});

test('時間別はPT日単位で上限を明記し、夏時間の重複時刻と未確定開始を区別する',()=>{
  const requests=[];
  const c=searchDemandRuntime(p=>{
    requests.push(p);
    const d=p.startDate;
    const row=(time,clicks)=>({keys:[d+'T'+time,'q','https://example.org/'],clicks,impressions:10,ctr:clicks/10,position:2});
    return {responseAggregationType:'byPage',metadata:d==='2026-11-01'?{firstIncompleteHour:d+'T01:00:00-07:00'}:{first_incomplete_hour:d+'T00:00:00-08:00'},
      rows:d==='2026-11-01'?[row('01:00:00-07:00',6),row('01:00:00-08:00',3),row('00:00:00-07:00',1)]:[]};
  });
  const result=c.ppSearchHourly_('2026-11-01','2026-11-02',2);
  assert.equal(requests.length,2);
  assert.equal(requests[1].rowLimit,3);
  assert.equal(requests[0].dataState,'hourly_all');
  assert.equal(result.rows.length,2);
  assert.equal(result.latest,'2026-11-01T01:00:00-08:00');
  assert.equal(result.first,'2026-11-01T01:00:00-07:00');
  assert.match(result.detail,/制限 2026-11-01/);
  assert.throws(()=>c.ppSearchHourly_('2026-11-02','2026-11-02',2),/行がありません/);
});

test('タブの作成直後にタイムアウトしても再作成せず、登録済みの列を維持する',()=>{
  const c=searchDemandRuntime();
  let sheet=null, creates=0, expands=0, waits=0, deletes=0;
  const ss={getSheetByName:()=>sheet,insertSheet(){
    creates++;
    sheet={getLastRow:()=>0,getMaxColumns:()=>26,getMaxRows:()=>1000,deleteColumns(i,n){deletes++;assert.deepEqual([i,n],[10,17]);}};
    throw Error('スプレッドシート のサービスがタイムアウトしました。');
  }};
  c.Utilities.sleep=()=>waits++;
  c.ensureSheetSize_=()=>expands++;
  c.ppSearchPrepare_(ss,'test',Array(9),2000);
  assert.deepEqual([creates,expands,waits,deletes],[1,1,1,1]);
  sheet.getLastRow=()=>5;
  c.ppSearchPrepare_(ss,'test',Array(9),2000);
  assert.deepEqual([creates,expands,waits,deletes],[1,2,1,1]);
  sheet.getLastRow=()=>{throw Error('権限不足');};
  assert.throws(()=>c.ppSearchPrepare_(ss,'test',Array(9),2000),/権限不足/);
  assert.equal(waits,1);
});

function gscArchiveFixture(){
  const {context:c}=loadGscCaptureRuntime(), files=[];
  const {gzipSync,gunzipSync}=require('node:zlib');
  const {windows,pairId,site,rows}=verifiedGscFixture(c);
  const evidence=c.playPointGscEvidence_(rows,pairId,windows,site);
  rows.push(c.playPointGscReceiptRow_(pairId,windows,site,'2026-11-25 09:00:00',evidence));
  c.CONFIG={SEARCH_CONSOLE_SITE_URL:site};
  c.playPointGscGetSiteUrl_=()=>site;
  c.Utilities.formatDate=()=> '2026-12-10 10:00:00';
  c.Utilities.newBlob=(s,type,name)=>({s,type,name});
  c.Utilities.gzip=(b,name)=>({bytes:gzipSync(b.s),name});
  c.Utilities.ungzip=b=>({getDataAsString:()=>gunzipSync(b.bytes).toString()});
  c.SpreadsheetApp={flush(){}};
  c.DriveApp={getFileById:id=>files.find(f=>f.id===id)};
  function iterator(values){return {hasNext:()=>values.length>0,next:()=>values.shift()};}
  const folder={getFilesByName:name=>iterator(files.filter(f=>f.blob.name===name)),createFile(blob){
    const id=String(files.length+1);
    const file={id,blob,isTrashed:()=>false,getBlob:()=>file.blob,getUrl:()=>'https://drive.google.com/file/d/'+id+'/view'};
    files.push(file);
    return file;
  }};
  c.ppGscFolder_=()=>folder;
  let grid=[];
  const store={history:{getLastRow:()=>rows.length+1},number:2,row:[pairId,'WRITING','link'],
    catalog:{getRange(){return {setValues:v=>grid=v,getValues:()=>grid};}}};
  return {c,store,rows,files,folder,pairId,site};
}

test('圧縮スナップショットはUTF-8を復元し、同一内容を再利用、変更時は別版とする',()=>{
  const {c,files}=gscArchiveFixture();
  const save=n=>c.ppGscSnapshot_('Daily','2026-12-12',{query:'検索 001 =1',n});
  const a=save(1),b=save(1),d=save(2);
  assert.equal(files.length,2);assert.equal(a.url,b.url);assert.notEqual(a.digest,d.digest);
  assert.equal(c.ppGscUnpack_(files[0],a.digest).payload.query,'検索 001 =1');
  files[0].blob.bytes=files[1].blob.bytes;
  assert.throws(()=>save(1),/SHA-256/);
});

test('分割保存の証跡と保全用ファイルを照合し、再実行で二重に作らない',()=>{
  const {c,store,rows,files,pairId}=gscArchiveFixture();
  c.ppGscCommitBook_(store,rows);
  assert.equal(store.row[1],'VERIFIED');
  c.ppGscCommitBook_(store,rows);
  assert.equal(files.length,1);
  c.playPointGscGetSpreadsheet_=()=>({});
  c.ppGscCatalog_=()=>({entries:{[pairId]:store}});
  c.ppGscOpenBook_=()=>store;
  c.withScriptLock_=cb=>cb();
  c.playPointGscRowsForPair_=()=>rows;
  assert.equal(c.verifyPlayPointGscStorage().rows,rows.length);
  const stamp=rows[0][20];
  rows[0][20]='取得日時の改変';
  assert.throws(()=>c.verifyPlayPointGscStorage(),/差異/);
  rows[0][20]=stamp;
  rows[0][9]++;
  assert.throws(()=>c.verifyPlayPointGscStorage(),/差異/);
  files[0].isTrashed=()=>true;
  assert.throws(()=>c.ppGscVerifyBackup_(store.row),/ゴミ箱/);
});

test('保全用コピーの保存失敗は未完了のまま残し、期間の混在を拒否する',()=>{
  const {c,store,rows,folder}=gscArchiveFixture();
  folder.createFile=()=>{throw Error('Drive unavailable');};
  assert.throws(()=>c.ppGscCommitBook_(store,rows),/unavailable/);
  assert.equal(store.row[1],'WRITING');
  rows[0][0]='wrong';
  assert.throws(()=>c.ppGscCommitBook_(store,rows),/証跡/);
});

test('保存先の消失・重複時に代替ブックを生成しない',()=>{
  const {c,pairId,folder,store}=gscArchiveFixture();
  c.ppGscCatalog_=()=>({entries:{[pairId]:store}});
  let made=0;
  c.SpreadsheetApp.create=()=>made++;
  assert.throws(()=>c.ppGscOpenBook_({},pairId),/再作成/);
  folder.getFilesByName=()=>({hasNext:()=>true,next:()=>({})});
  assert.throws(()=>c.ppGscOpenBook_({},pairId),/重複/);
  assert.equal(made,0);
});

test('既存の期間は本体を参照し、新規の期間は別ブックで検証してから比較に使う',()=>{
  const {c,pairId,store,site,rows}=gscArchiveFixture();
  const main={},old={};
  c.playPointGscGetSpreadsheet_=()=>main;
  c.playPointGscEnsureHistorySheet_=()=>old;
  let split=false,opens=0,views=0;
  c.ppGscOpenBook_=()=>{opens++;return store;};
  c.playPointGscRowsForPair_=sheet=>sheet===old&&split?[]:rows;
  c.playPointGscRebuildComparisonViews_=(ss,values,key)=>{
    assert.equal(ss,main);assert.equal(key,pairId);assert.equal(values[0][18],site);
    if(split)assert.equal(store.row[1],'VERIFIED');
    views++;
  };
  c.ppGscStorageStatus_=()=>({});
  c.playPointGscCaptureUnlocked_(pairId.slice(-10));
  assert.equal(opens,0);
  split=true;
  c.playPointGscCaptureUnlocked_(pairId.slice(-10));
  assert.equal(opens,1);assert.equal(views,2);
  rows[0][9]++;
  assert.throws(()=>c.playPointGscCaptureUnlocked_(pairId.slice(-10)),/不一致/);
  assert.equal(views,2);
});

test('分割後の容量監視は主表の実測、Drive余裕、未完了を区別する',()=>{
  const {c,store,rows,pairId}=gscArchiveFixture();
  store.row[2]='https://docs.google.com/spreadsheets/d/1/edit';
  c.ppGscCommitBook_(store,rows);
  const cfg=c.PLAYPOINT_GSC_28D_CONFIG;
  let cells=6000000,used=50,grid;
  const index={getRange:()=>({getValues:()=>[[cfg.indexVersion],[12,25],[]],setValues:v=>grid=v})};
  const old={getSheetId:()=>12,getLastRow:()=>25,getMaxRows:()=>cells/10,getMaxColumns:()=>10};
  const ss={getSheetByName:n=>n===cfg.indexSheet?index:old,getSheets:()=>[old]};
  c.ppGscCatalog_=()=>({entries:{[pairId]:store}});
  c.DriveApp.getStorageLimit=()=>100;
  c.DriveApp.getStorageUsed=()=>used;
  assert.equal(c.ppGscStorageStatus_(ss).state,'OK');assert.equal(grid[2][3],2000000);
  used=94;assert.equal(c.ppGscStorageStatus_(ss).state,'PLAN_SOON');
  cells=8010000;assert.equal(c.ppGscStorageStatus_(ss).state,'PLAN_ARCHIVE');
  store.row[1]='WRITING';assert.equal(c.ppGscStorageStatus_(ss).state,'CHECK');
});

test('日次の退避が失敗した時点では既存の集計表を書き換えない',()=>{
  const c=searchDemandRuntime(demandResponse);
  let publishes=0;
  c.ppGscSnapshot_=()=>{throw Error('保存失敗');};
  c.ppSearchPublish_=()=>publishes++;
  assert.throws(()=>c.capturePlayPointSearchDemand(),/保存失敗/);
  assert.equal(publishes,0);
});

test('旧版の見積りを期間数と残セル数に直し、履歴本体は書き換えない',()=>{
  const {context:c}=loadGscCaptureRuntime();
  const f=fakeGscIndexBook(c,[Array.from(c.PLAYPOINT_GSC_28D_CONFIG.headers),['2026-09-01__2026-09-28']]);
  c.playPointGscEnsureIndex_(f.history,false);
  f.index().set(1,8,'weekly_estimate_rows');
  f.index().set(3,8,14);
  c.playPointGscEnsureIndex_(f.history,false);
  const grid=f.index().values();
  assert.equal(grid[1][7],1);
  assert.equal(grid[2][7],8000000-49000);
  assert.ok(f.writes.every(write=>write.name===c.PLAYPOINT_GSC_28D_CONFIG.indexSheet));
});

test('台帳作成中のタイムアウト後は作成済みタブを使用し、保全先の欠落を検出する',()=>{
  const {c,pairId}=gscArchiveFixture();
  const record=[pairId,'VERIFIED','https://docs.google.com/spreadsheets/d/test/edit',100,'2026-12-13',
    'https://drive.google.com/file/d/backup/view','1'.repeat(64),'a'.repeat(64)];
  const sheet={getLastRow:()=>2,getRange:()=>({getValues:()=>[c.PP_GSC_STORAGE.header,record]})};
  let created=0;
  const ss={getSheetByName:()=>created?sheet:null,insertSheet(){created++;throw Error('timeout');}};
  assert.throws(()=>c.ppGscCatalog_(ss),/台帳/);
  assert.equal(created,0);
  assert.equal(c.ppGscCatalog_(ss,true).entries[pairId].number,2);
  record[5]='';
  assert.throws(()=>c.ppGscCatalog_(ss),/不足/);
  assert.equal(created,1);
});
