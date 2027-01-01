'use strict';

/**
 * PlayPoint Analytics P1/P2 collector.
 *
 * P1:
 * - Search -> organic landing -> article CTA -> calculator start -> first success
 * - page-level publisher revenue from GA4 publisher metrics
 * - GA4 Organic Search source/medium split
 * - GSC query × country / device non-overlapping 28-day comparison
 *
 * P2:
 * - URL Inspection for a small priority set (fixed critical URLs + top GSC pages)
 * - structured logs with stage + actual error text (never "#ERROR!" only)
 *
 * This module intentionally does not use AdSense PAGE_URL breakdown because the current
 * workbook repeatedly receives "The combination of requested dimensions is unavailable".
 */

var PLAYPOINT_P12_CONFIG = Object.freeze({
  pageValueSheet: '📊ページ価値ファネル',
  searchCrossSheet: '🔎検索クロス分析',
  urlInspectionSheet: '🧭URL検査',
  logSheet: '実行ログ',
  healthSheet: '🩺データ鮮度・システム状態',
  healthComponents: Object.freeze({
    PAGE_VALUE: 'P1 ページ価値ファネル',
    SEARCH_CROSS: 'P1 検索クロス分析',
    URL_INSPECTION: 'P2 URL Inspection'
  }),
  ga4PropertyIdDefault: '489079798',
  ga4Timezone: 'Asia/Tokyo',
  ga4WindowDays: 30,
  ga4LagDays: 3,
  gscTimezone: 'America/Los_Angeles',
  gscSearchType: 'web',
  gscRowLimit: 25000,
  crossSheetMaxRows: 50000,
  urlInspectionMaxUrls: 30,
  urlInspectionBatchSize: 5,
  captureBudgetMs: 5 * 60 * 1000, // Apps Script実行上限までの余裕を残す
  urlInspectionLanguage: 'ja-JP',
  fixedInspectionUrls: Object.freeze([
    'https://playpoint-sim.com/',
    'https://playpoint-sim.com/latest/',
    'https://playpoint-sim.com/blog/',
    'https://playpoint-sim.com/games/',
    'https://playpoint-sim.com/about-playpoints.html',
    'https://playpoint-sim.com/info.html',
    'https://playpoint-sim.com/status/diamond/',
    'https://playpoint-sim.com/maintenance/diamond/',
    'https://playpoint-sim.com/maintenance/platinum/',
    'https://playpoint-sim.com/campaign/2x/'
  ])
});

function capturePlayPointAnalyticsP1P2(e) {
  if (typeof playPointAutomationTriggerAllowed_ === 'function' &&
      !playPointAutomationTriggerAllowed_('capturePlayPointAnalyticsP1P2', e)) {
    return [{ stage: 'AUTOMATION', status: 'SKIPPED_STALE_TRIGGER' }];
  }

  var deadlineMs = Date.now() + PLAYPOINT_P12_CONFIG.captureBudgetMs;
  var spreadsheet = playPointP12GetSpreadsheet_();
  var summary = [];

  var pageValue = playPointP12RunStage_('PAGE_VALUE', function() {
    return playPointP12CapturePageValueFunnel_(spreadsheet);
  });
  summary.push(pageValue);

  // Portfolioは新しいP1のみに依存する。遅いURL検査や他の取得処理の後ろに置かない。
  if (typeof refreshPlayPointArticlePortfolio === 'function') {
    if (pageValue.status !== 'OK') {
      playPointP12Log_('WARN', 'PORTFOLIO', 'P1 PAGE_VALUE=' + pageValue.status + ' のため前回の台帳を保持');
      summary.push({ stage: 'PORTFOLIO', status: 'SKIPPED_PAGE_VALUE_NOT_OK' });
    } else {
      try {
        summary.push({ stage: 'PORTFOLIO', status: 'OK', result: refreshPlayPointArticlePortfolio() });
      } catch (portfolioError) {
        playPointP12Log_('ERROR', 'PORTFOLIO', playPointP12ErrorText_(portfolioError));
        summary.push({ stage: 'PORTFOLIO', status: 'ERROR', error: playPointP12ErrorText_(portfolioError) });
      }
    }
  }

  summary.push(playPointP12RunStage_('SEARCH_CROSS', function() {
    return playPointP12CaptureSearchCross_(spreadsheet);
  }));

  // 定期読者/日次イベントは既存の9時キュー・7時診断へ委譲。手動P1は従来どおり個別実行可。
  var delegatedAnalytics=!!(e&&typeof playPointAnalyticsRunQueue_==='function');
  if (!delegatedAnalytics && typeof capturePlayPointReaderOutcomes === 'function') {
    try {
      var readerResult=typeof playPointAnalyticsWithDeadline_==='function'?
        playPointAnalyticsWithDeadline_(deadlineMs,capturePlayPointReaderOutcomes):capturePlayPointReaderOutcomes();
      summary.push({ stage: 'READER_OUTCOMES', status: readerResult&&readerResult.state||'OK', result:readerResult });
    } catch (readerError) {
      playPointP12Log_('ERROR', 'READER_OUTCOMES', playPointP12ErrorText_(readerError));
      summary.push({ stage: 'READER_OUTCOMES', status: 'ERROR', error: playPointP12ErrorText_(readerError) });
    }
  }

  // GSCの確定日付に依存しない直近日次イベントを、同じ週次トリガーでも更新する。
  if (!delegatedAnalytics && typeof capturePlayPointEventDailyReview === 'function') {
    try {
      var dailyResult=typeof playPointAnalyticsWithDeadline_==='function'?
        playPointAnalyticsWithDeadline_(deadlineMs,capturePlayPointEventDailyReview):capturePlayPointEventDailyReview();
      summary.push({ stage:'EVENT_DAILY',status:dailyResult&&dailyResult.state||'OK',result:dailyResult });
    } catch (eventDailyError) {
      playPointP12Log_('ERROR', 'EVENT_DAILY', playPointP12ErrorText_(eventDailyError));
      summary.push({ stage: 'EVENT_DAILY', status: 'ERROR', error: playPointP12ErrorText_(eventDailyError) });
    }
  }

  summary.push(playPointP12RunStage_('URL_INSPECTION', function() {
    return playPointP12CaptureUrlInspection_(spreadsheet, deadlineMs);
  }));

  var failed = summary.filter(function(item) { return item.status === 'ERROR'; });
  if (failed.length) {
    throw new Error(
      'PlayPoint P1/P2 capture finished with ' + failed.length +
      ' failed stage(s): ' +
      failed.map(function(item) { return item.stage + '=' + item.error; }).join(' | ')
    );
  }

  return summary;
}

// 手動のURL検査再実行専用。既存の週次トリガー・registryやP1を変更しない。
function capturePlayPointUrlInspectionOnly() {
  var deadlineMs = Date.now() + PLAYPOINT_P12_CONFIG.captureBudgetMs;
  var spreadsheet = playPointP12GetSpreadsheet_();
  var result = playPointP12RunStage_('URL_INSPECTION', function() {
    return playPointP12CaptureUrlInspection_(spreadsheet, deadlineMs);
  });
  if (result.status === 'ERROR') throw new Error(result.error || 'URL Inspection failed');
  return result;
}

function installPlayPointAnalyticsP1P2WeeklyTrigger() {
  var handler = 'capturePlayPointAnalyticsP1P2';
  var existing = ScriptApp.getProjectTriggers().filter(function(trigger) {
    return trigger.getHandlerFunction() === handler;
  });

  if (typeof playPointAutomationRegisterTrigger_ === 'function') {
    var created = null;
    try {
      created = ScriptApp.newTrigger(handler)
        .timeBased()
        .onWeekDay(ScriptApp.WeekDay.FRIDAY)
        .atHour(9)
        .inTimezone(PLAYPOINT_P12_CONFIG.ga4Timezone)
        .create();

      playPointAutomationRegisterTrigger_(handler, created);
      existing.forEach(function(trigger) {
        try { ScriptApp.deleteTrigger(trigger); } catch (ignored) {}
      });
      return 'CREATED_ACTIVE_WEEKLY_FRIDAY_TRIGGER';
    } catch (error) {
      if (created) {
        try { ScriptApp.deleteTrigger(created); } catch (ignoredRollback) {}
      }
      throw error;
    }
  }

  if (existing.length) return 'EXISTING_TRIGGER';
  ScriptApp.newTrigger(handler)
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.FRIDAY)
    .atHour(9)
    .inTimezone(PLAYPOINT_P12_CONFIG.ga4Timezone)
    .create();

  return 'CREATED_WEEKLY_FRIDAY_TRIGGER';
}

function playPointP12RunStage_(stage, fn) {
  if (stage === 'URL_INSPECTION') {
    return playPointP12InspectionLease_(function() { return playPointP12RunStageUnlocked_(stage, fn); });
  }
  // 本体のシート置換・健康状態更新と同じロックを使い、監視行の消失を防ぐ。
  if (typeof withScriptLock_ === 'function') {
    return withScriptLock_(function() { return playPointP12RunStageUnlocked_(stage, fn); });
  }
  return playPointP12RunStageUnlocked_(stage, fn);
}

function playPointP12InspectionWrite_(fn) {
  return typeof withScriptLock_ === 'function' ? withScriptLock_(fn) : fn();
}

function playPointP12InspectionLease_(fn) {
  if (typeof withScriptLock_ !== 'function') return fn();
  var props = PropertiesService.getScriptProperties(), key = 'PLAYPOINT_P12_INSPECTION_LEASE';
  // 共通ロックをAPI通信中に持たず、同じ検査の重複だけを期限付きで防ぐ。
  var lease = JSON.stringify({ token: Date.now() + '-' + Math.random(), until: Date.now() + 7 * 60000 });
  playPointP12InspectionWrite_(function() {
    var current = null;
    try { current = JSON.parse(props.getProperty(key) || 'null'); } catch (ignore) { /* 壊れた一時leaseは復旧する。 */ }
    if (current && Number.isFinite(current.until) && current.until > Date.now()) throw new Error('URL検査は別の実行が進行中です。後で再試行してください。');
    props.setProperty(key, lease);
  });
  try { return fn(); }
  finally {
    playPointP12InspectionWrite_(function() {
      if (props.getProperty(key) === lease) props.deleteProperty(key);
    });
  }
}

function playPointP12StageWrite_(stage, fn) {
  return stage === 'URL_INSPECTION' ? playPointP12InspectionWrite_(fn) : fn();
}

function playPointP12RunStageUnlocked_(stage, fn) {
  var started = new Date();
  playPointP12StageWrite_(stage, function() {
    playPointP12Log_('INFO', stage, 'started');
    playPointP12TryHealth_(stage, function() { playPointP12HealthStart_(stage, started); });
  });

  try {
    var result = fn();
    var finished = new Date();
    var resultState = playPointP12ResultState_(stage, result);
    playPointP12StageWrite_(stage, function() {
      playPointP12Log_(
      resultState === 'PARTIAL' ? 'WARN' : 'INFO',
      stage,
      'success state=' + resultState + ' ' + playPointP12CompactJson_(result)
    );
      playPointP12TryHealth_(stage, function() { playPointP12HealthSuccess_(stage, finished, resultState, result); });
    });
    return {
      stage: stage,
      status: resultState,
      startedAt: started,
      finishedAt: finished,
      result: result
    };
  } catch (error) {
    var finished = new Date();
    var message = playPointP12ErrorText_(error);
    playPointP12StageWrite_(stage, function() {
      playPointP12Log_('ERROR', stage, message);
      playPointP12TryHealth_(stage, function() { playPointP12HealthError_(stage, finished, message); });
    });
    return {
      stage: stage,
      status: 'ERROR',
      startedAt: started,
      finishedAt: finished,
      error: message
    };
  }
}

function playPointP12CapturePageValueFunnel_(spreadsheet) {
  var propertyId = playPointP12GetGa4PropertyId_();
  var siteUrl = playPointP12GetSiteUrl_();
  var ga4CandidatePeriod = playPointP12BuildGa4Period_();
  var period = Object.assign({}, ga4CandidatePeriod);
  var gscFinalError = '';

  try {
    var latestGscFinal = playPointP12FindLatestGscFinalDate_(siteUrl);
    var commonEnd = latestGscFinal < ga4CandidatePeriod.end
      ? latestGscFinal
      : ga4CandidatePeriod.end;
    period = {
      start: playPointP12ShiftIsoDate_(commonEnd, -(PLAYPOINT_P12_CONFIG.ga4WindowDays - 1)),
      end: commonEnd,
      days: PLAYPOINT_P12_CONFIG.ga4WindowDays,
      lagDays: PLAYPOINT_P12_CONFIG.ga4LagDays,
      ga4CandidateEnd: ga4CandidatePeriod.end,
      gscFinalEnd: latestGscFinal
    };
  } catch (periodError) {
    gscFinalError = playPointP12ErrorText_(periodError);
  }

  var gsc = playPointP12SafeSource_(function() {
    if (gscFinalError) throw new Error(gscFinalError);
    return playPointP12FetchGscPage_(siteUrl, period.start, period.end);
  });
  var organic = playPointP12SafeSource_(function() {
    return playPointP12FetchOrganicLandings_(propertyId, period);
  });
  var articleClicks = playPointP12SafeSource_(function() {
    return playPointP12FetchArticleClicks_(propertyId, period);
  });
  var attributed = playPointP12SafeSource_(function() {
    return playPointP12FetchAttributedFunnel_(propertyId, period);
  });
  var revenue = playPointP12SafeSource_(function() {
    return playPointP12FetchPageRevenue_(propertyId, period);
  });
  if ([gsc, organic, articleClicks, attributed, revenue].every(function(source) { return !source.ok; })) {
    throw new Error('All page-value sources unavailable; previous report preserved.');
  }

  var rows = playPointP12BuildPageValueRows_({
    gscRows: gsc.rows,
    organicRows: organic.rows,
    articleClickRows: articleClicks.rows,
    attributedRows: attributed.rows,
    revenueRows: revenue.rows,
    availability: {
      gsc: gsc.ok,
      organic: organic.ok,
      articleClicks: articleClicks.ok,
      attributed: attributed.ok,
      revenue: revenue.ok
    }
  });
  var joinIntegrity = playPointP12AssessPageValueJoin_(rows);

  var sheet = playPointP12EnsureSheet_(spreadsheet, PLAYPOINT_P12_CONFIG.pageValueSheet, 14);
  sheet.clearContents();

  sheet.getRange('A1').setValue('📊 PlayPoint ページ価値ファネル｜検索 → 計算 → 収益');
  sheet.getRange('A2:N4').setValues([
    [
      '対象期間', period.start + ' ～ ' + period.end,
      'GA4 property', propertyId,
      'GSC property', siteUrl,
      '主単位', 'activeUsers',
      '収益source', 'GA4 publisher metrics',
      '状態', playPointP12PageValueStateLabel_(
        [gsc, organic, articleClicks, attributed, revenue],
        joinIntegrity
      ),
      '', ''
    ],
    [
      'GSC', playPointP12SourceLabel_(gsc),
      'Organic LP', playPointP12SourceLabel_(organic),
      '記事→計算', playPointP12SourceLabel_(articleClicks),
      '計算帰属', playPointP12SourceLabel_(attributed),
      'ページ収益', playPointP12SourceLabel_(revenue),
      '取得日時', playPointP12NowText_(),
      '', ''
    ],
    [
      '方針',
      'Search/GA4/収益を同じ期間で再構築。AdSense PAGE_URLの失敗をページ別収益のSSOTにしない。',
      '未取得値', '空欄（0にしない）',
      '計算開始/成功', 'entry_source_pathで元ページへ帰属',
      '収益', 'totalAdRevenue（全流入ページ収益） / publisherAdImpressions / publisherAdClicks',
      'SEO変更', '母数と検索意図を別途確認',
      '', '', '', ''
    ]
  ]);

  var headers = [
    'ページ',
    '検索クリック',
    '検索表示',
    '検索CTR',
    'Organic LPセッション',
    'Organic LPユーザー',
    'GA4 PV',
    '記事→計算ユーザー',
    '計算開始ユーザー',
    '初回計算成功ユーザー',
    'Success users / Start users（期間内比率）',
    'ページ広告収益',
    '全流入ページ収益 / Organic LPユーザー（参考）',
    '状態'
  ];
  sheet.getRange(5, 1, 1, headers.length).setValues([headers]);

  if (rows.length) {
    playPointP12EnsureRows_(sheet, rows.length + 5);
    sheet.getRange(6, 1, rows.length, headers.length).setValues(rows.map(function(row) {
      return [
        row.page,
        row.searchClicks,
        row.searchImpressions,
        row.searchCtr,
        row.organicSessions,
        row.organicUsers,
        row.pageViews,
        row.articleToCalculatorUsers,
        row.calculatorStartUsers,
        row.firstSuccessUsers,
        row.userCompletionRate,
        row.pageAdRevenue,
        row.revenuePerOrganicUser,
        row.state
      ];
    }));
  }

  playPointP12StylePageValueSheet_(sheet, rows.length);

  return {
    period: period,
    rows: rows.length,
    availability: {
      gsc: gsc.ok,
      organic: organic.ok,
      articleClicks: articleClicks.ok,
      attributed: attributed.ok,
      revenue: revenue.ok
    },
    joinIntegrity: joinIntegrity
  };
}

function playPointP12CaptureSearchCross_(spreadsheet) {
  var propertyId = playPointP12GetGa4PropertyId_();
  var siteUrl = playPointP12GetSiteUrl_();
  var ga4Period = playPointP12BuildGa4Period_();
  var finalEnd = playPointP12FindLatestGscFinalDate_(siteUrl);
  var gscPeriods = playPointP12BuildNonOverlapping28d_(finalEnd);

  var engines = playPointP12SafeSource_(function() {
    return playPointP12FetchOrganicEngines_(propertyId, ga4Period);
  });
  var queryCountry = playPointP12SafeSource_(function() {
    return playPointP12FetchGscCrossPair_(siteUrl, gscPeriods, ['query', 'country']);
  });
  var queryDevice = playPointP12SafeSource_(function() {
    return playPointP12FetchGscCrossPair_(siteUrl, gscPeriods, ['query', 'device']);
  });
  if ([engines, queryCountry, queryDevice].every(function(source) { return !source.ok; })) {
    throw new Error('All search-cross sources unavailable; previous report preserved.');
  }

  var sheet = playPointP12EnsureSheet_(spreadsheet, PLAYPOINT_P12_CONFIG.searchCrossSheet, 16);
  sheet.clearContents();

  sheet.getRange('A1').setValue('🔎 検索クロス分析｜GA4検索エンジン + GSC国・端末');
  sheet.getRange('A2:F3').setValues([
    [
      'GA4期間', ga4Period.start + ' ～ ' + ga4Period.end,
      'GSC current', gscPeriods.current.start + ' ～ ' + gscPeriods.current.end,
      '状態', playPointP12AvailabilityLabel_([engines, queryCountry, queryDevice])
    ],
    [
      'GSC previous', gscPeriods.previous.start + ' ～ ' + gscPeriods.previous.end,
      'GSC property', siteUrl,
      '取得日時', playPointP12NowText_()
    ]
  ]);

  var engineHeaderRow = 5;
  sheet.getRange(engineHeaderRow, 1, 1, 5).setValues([[
    'GA4 Organic source / medium',
    'セッション',
    'アクティブユーザー',
    'エンゲージメント率',
    '対象期間'
  ]]);

  var engineRows = engines.rows || [];
  if (engineRows.length) {
    playPointP12EnsureRows_(sheet, engineHeaderRow + engineRows.length + 3);
    sheet.getRange(engineHeaderRow + 1, 1, engineRows.length, 5).setValues(engineRows.map(function(row) {
      return [
        row.sourceMedium,
        row.sessions,
        row.activeUsers,
        row.engagementRate,
        ga4Period.start + ' ～ ' + ga4Period.end
      ];
    }));
  }

  var crossHeaderRow = Math.max(10, engineHeaderRow + engineRows.length + 3);
  var crossHeaders = [
    '種別',
    '検索クエリ',
    '値',
    '現Click',
    '前Click',
    '現Imp.',
    '前Imp.',
    '現CTR',
    '前CTR',
    '現Pos',
    '前Pos',
    'ΔImp.',
    'ΔCTR',
    '現期間',
    '前期間',
    'response aggregation'
  ];
  sheet.getRange(crossHeaderRow, 1, 1, crossHeaders.length).setValues([crossHeaders]);

  var crossRows = []
    .concat(playPointP12CrossOutputRows_('COUNTRY', queryCountry, gscPeriods))
    .concat(playPointP12CrossOutputRows_('DEVICE', queryDevice, gscPeriods));

  crossRows.sort(function(a, b) {
    return Math.max(Number(b[5] || 0), Number(b[6] || 0)) -
      Math.max(Number(a[5] || 0), Number(a[6] || 0));
  });

  var crossRowsTotal = crossRows.length;
  var crossRowsTruncated = crossRowsTotal > PLAYPOINT_P12_CONFIG.crossSheetMaxRows;
  if (crossRowsTruncated) {
    crossRows = crossRows.slice(0, PLAYPOINT_P12_CONFIG.crossSheetMaxRows);
  }

  var crossSourceState = playPointP12AvailabilityLabel_([engines, queryCountry, queryDevice]);
  var crossState = crossSourceState;
  if (crossRowsTruncated) {
    crossState = (crossSourceState === 'OK' ? 'PARTIAL' : crossSourceState) +
      ' (TRUNCATED ' + crossRows.length + ' / ' + crossRowsTotal + ')';
  }
  sheet.getRange('F2').setValue(crossState);
  sheet.getRange('A4:F4').setValues([[
    'クロス総行数', crossRowsTotal,
    'シート表示行数', crossRows.length,
    '表示上限', PLAYPOINT_P12_CONFIG.crossSheetMaxRows
  ]]);

  if (crossRows.length) {
    playPointP12EnsureRows_(sheet, crossHeaderRow + crossRows.length);
    sheet.getRange(crossHeaderRow + 1, 1, crossRows.length, 3).setNumberFormat('@');
    sheet.getRange(crossHeaderRow + 1, 1, crossRows.length, crossHeaders.length)
      .setValues(crossRows.map(playPointP12LiteralRow_));
  }

  playPointP12StyleSearchCrossSheet_(sheet, engineHeaderRow, engineRows.length, crossHeaderRow, crossRows.length);

  return {
    ga4Period: ga4Period,
    gscPeriods: gscPeriods,
    organicEngineRows: engineRows.length,
    crossRows: crossRows.length,
    crossRowsTotal: crossRowsTotal,
    truncated: crossRowsTruncated,
    availability: {
      engines: engines.ok,
      queryCountry: queryCountry.ok,
      queryDevice: queryDevice.ok
    }
  };
}

function playPointP12CaptureUrlInspection_(spreadsheet, deadlineMs) {
  deadlineMs = deadlineMs || (Date.now() + PLAYPOINT_P12_CONFIG.captureBudgetMs);
  playPointP12CheckInspectionBudget_(deadlineMs);
  var siteUrl = playPointP12GetSiteUrl_();
  var priority = playPointP12InspectionWrite_(function() { return playPointP12BuildInspectionPriority_(spreadsheet); });
  var rows = [];
  var responses = playPointP12InspectBatches_(siteUrl, priority, deadlineMs);

  priority.forEach(function(item, i) {
    try {
      if (responses[i].error) throw responses[i].error;
      var payload = responses[i].payload;
      if (!payload || !payload.inspectionResult || !payload.inspectionResult.indexStatusResult) throw new Error('URL Inspectionのインデックス検査結果がありません。');
      var result = payload.inspectionResult || {};
      var index = result.indexStatusResult || {};
      var mobile = result.mobileUsabilityResult || {};

      rows.push([
        item.url,
        item.source,
        index.verdict || '',
        index.coverageState || '',
        index.indexingState || '',
        index.pageFetchState || '',
        index.robotsTxtState || '',
        index.googleCanonical || '',
        index.userCanonical || '',
        index.lastCrawlTime || '',
        mobile.verdict || '',
        playPointP12NowText_(),
        'OK',
        ''
      ]);
    } catch (error) {
      rows.push([
        item.url,
        item.source,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        playPointP12NowText_(),
        'ERROR',
        playPointP12ErrorText_(error)
      ]);
    }
  });

  if (!rows.length || rows.every(function(row) { return row[12] === 'ERROR'; })) {
    throw new Error('URL Inspectionの全対象を取得できません。前回の検査表を保持します。' + (rows[0] ? ' ' + rows[0][13] : ''));
  }
  return playPointP12InspectionWrite_(function() { return playPointP12PublishUrlInspection_(spreadsheet, siteUrl, rows); });
}

function playPointP12PublishUrlInspection_(spreadsheet, siteUrl, rows) {
  var sheet = playPointP12EnsureSheet_(spreadsheet, PLAYPOINT_P12_CONFIG.urlInspectionSheet, 14);
  sheet.clearContents();

  sheet.getRange('A1').setValue('🧭 URL Inspection｜重要URLだけを軽量監視');
  sheet.getRange('A2:F4').setValues([
    [
      '状態', rows.some(function(row) { return row[12] === 'ERROR'; }) ? 'PARTIAL' : 'OK',
      '件数', rows.length,
      '上限', PLAYPOINT_P12_CONFIG.urlInspectionMaxUrls
    ],
    [
      'property', siteUrl,
      '対象', '固定重要URL + Search Console表示上位URL',
      '取得日時', playPointP12NowText_()
    ],
    [
      '方針', '全URLを毎回検査しない。フラグメント別の観測表示合計で優先（ユニーク表示数ではない）。',
      '履歴', 'このタブは最新状態。詳細変更履歴は実行ログへ残す。',
      '', ''
    ]
  ]);

  var headers = [
    'URL',
    '優先理由',
    'Verdict',
    'Coverage',
    'Indexing',
    'Page fetch',
    'Robots',
    'Google canonical',
    'User canonical',
    'Last crawl',
    'Mobile verdict',
    '検査日時',
    '状態',
    'エラー'
  ];
  sheet.getRange(6, 1, 1, headers.length).setValues([headers]);

  if (rows.length) {
    playPointP12EnsureRows_(sheet, rows.length + 6);
    sheet.getRange(7, 1, rows.length, headers.length).setValues(rows);
  }

  playPointP12StyleUrlInspectionSheet_(sheet, rows.length);

  return {
    inspected: rows.length,
    errors: rows.filter(function(row) { return row[12] === 'ERROR'; }).length
  };
}

function playPointP12BuildPageValueRows_(input) {
  input = input || {};
  var map = {};

  function ensure(page) {
    var key = playPointP12NormalizePage_(page);
    if (!key || key === '(not set)') return null;
    if (!map[key]) {
      map[key] = {
        page: key,
        searchClicks: null,
        searchImpressions: null,
        searchCtr: null,
        organicSessions: null,
        organicUsers: null,
        pageViews: null,
        articleToCalculatorUsers: null,
        calculatorStartUsers: null,
        firstSuccessUsers: null,
        userCompletionRate: null,
        pageAdRevenue: null,
        revenuePerOrganicUser: null
      };
    }
    return map[key];
  }

  if (input.availability && input.availability.gsc) {
    (input.gscRows || []).forEach(function(row) {
      var item = ensure(row.page);
      if (!item) return;
      if (item.searchClicks === null) item.searchClicks = 0;
      if (item.searchImpressions === null) item.searchImpressions = 0;
      item.searchClicks += Number(row.clicks || 0);
      item.searchImpressions += Number(row.impressions || 0);
    });
  }

  if (input.availability && input.availability.organic) {
    (input.organicRows || []).forEach(function(row) {
      var item = ensure(row.page);
      if (!item) return;
      if (item.organicSessions === null) item.organicSessions = 0;
      if (item.organicUsers === null) item.organicUsers = 0;
      item.organicSessions += Number(row.sessions || 0);
      item.organicUsers += Number(row.activeUsers || 0);
    });
  }

  if (input.availability && input.availability.articleClicks) {
    (input.articleClickRows || []).forEach(function(row) {
      var item = ensure(row.page);
      if (!item) return;
      if (item.articleToCalculatorUsers === null) item.articleToCalculatorUsers = 0;
      item.articleToCalculatorUsers += Number(row.activeUsers || 0);
    });
  }

  if (input.availability && input.availability.attributed) {
    (input.attributedRows || []).forEach(function(row) {
      var item = ensure(row.page);
      if (!item) return;
      if (item.calculatorStartUsers === null) item.calculatorStartUsers = 0;
      if (item.firstSuccessUsers === null) item.firstSuccessUsers = 0;
      if (row.eventName === 'calculator_form_started') {
        item.calculatorStartUsers += Number(row.activeUsers || 0);
      } else if (row.eventName === 'calculator_funnel_completed') {
        item.firstSuccessUsers += Number(row.activeUsers || 0);
      }
    });
  }

  if (input.availability && input.availability.revenue) {
    (input.revenueRows || []).forEach(function(row) {
      var item = ensure(row.page);
      if (!item) return;
      if (item.pageViews === null) item.pageViews = 0;
      if (item.pageAdRevenue === null) item.pageAdRevenue = 0;
      item.pageViews += Number(row.screenPageViews || 0);
      item.pageAdRevenue += Number(row.totalAdRevenue || 0);
    });
  }

  Object.keys(map).forEach(function(key) {
    var item = map[key];
    item.searchCtr = item.searchImpressions === null
      ? null
      : (item.searchImpressions > 0 ? item.searchClicks / item.searchImpressions : 0);

    if (item.calculatorStartUsers !== null && item.firstSuccessUsers !== null) {
      item.userCompletionRate = item.calculatorStartUsers > 0
        ? item.firstSuccessUsers / item.calculatorStartUsers
        : null;
    }

    if (item.pageAdRevenue !== null) {
      item.revenuePerOrganicUser = item.organicUsers > 0
        ? item.pageAdRevenue / item.organicUsers
        : null;
    }

    var missing = [];
    if (!input.availability || !input.availability.gsc) missing.push('GSC');
    if (!input.availability || !input.availability.organic) missing.push('Organic');
    if (!input.availability || !input.availability.articleClicks) missing.push('CTA');
    if (!input.availability || !input.availability.attributed) missing.push('Funnel');
    if (!input.availability || !input.availability.revenue) missing.push('Revenue');
    item.state = missing.length ? 'PARTIAL: ' + missing.join(',') : 'OK';
  });

  return Object.keys(map).map(function(key) { return map[key]; }).sort(function(a, b) {
    return Number(b.firstSuccessUsers || 0) - Number(a.firstSuccessUsers || 0) ||
      Number(b.organicUsers || 0) - Number(a.organicUsers || 0) ||
      Number(b.pageAdRevenue || 0) - Number(a.pageAdRevenue || 0) ||
      Number(b.searchImpressions || 0) - Number(a.searchImpressions || 0);
  });
}

function playPointP12AssessPageValueJoin_(rows) {
  var totalGscClicks = 0;
  var joinedGscClicks = 0;
  var gscClickRows = 0;
  var joinedGscClickRows = 0;
  var absoluteUrlKeys = 0;

  (rows || []).forEach(function(row) {
    var page = String(row.page || '');
    if (/^https?:\/\//i.test(page)) absoluteUrlKeys += 1;

    var clicks = Number(row.searchClicks || 0);
    if (clicks <= 0) return;

    gscClickRows += 1;
    totalGscClicks += clicks;

    if (Number(row.organicSessions || 0) > 0 || Number(row.organicUsers || 0) > 0) {
      joinedGscClickRows += 1;
      joinedGscClicks += clicks;
    }
  });

  var joinRate = totalGscClicks > 0 ? joinedGscClicks / totalGscClicks : null;
  var status = 'OK';
  var reason = '';

  if (absoluteUrlKeys > 0) {
    status = 'PARTIAL';
    reason = 'unnormalized_absolute_url_keys';
  } else if (totalGscClicks >= 20 && joinRate < 0.5) {
    status = 'PARTIAL';
    reason = 'low_gsc_ga4_join_rate';
  } else if (totalGscClicks < 20) {
    status = 'LOW_SAMPLE';
    reason = 'gsc_click_sample_below_20';
  }

  return {
    status: status,
    reason: reason,
    totalGscClicks: totalGscClicks,
    joinedGscClicks: joinedGscClicks,
    joinRate: joinRate,
    gscClickRows: gscClickRows,
    joinedGscClickRows: joinedGscClickRows,
    absoluteUrlKeys: absoluteUrlKeys,
    minimumClicks: 20,
    minimumJoinRate: 0.5
  };
}

function playPointP12JoinIntegrityText_(joinIntegrity) {
  if (!joinIntegrity) return 'join=unknown';
  var rate = joinIntegrity.joinRate === null
    ? 'n/a'
    : (joinIntegrity.joinRate * 100).toFixed(1) + '%';
  return 'join=' + rate +
    ', GSC clicks=' + Number(joinIntegrity.totalGscClicks || 0) +
    ', joined clicks=' + Number(joinIntegrity.joinedGscClicks || 0) +
    ', absolute URL keys=' + Number(joinIntegrity.absoluteUrlKeys || 0) +
    (joinIntegrity.reason ? ', reason=' + joinIntegrity.reason : '');
}

function playPointP12PageValueStateLabel_(sources, joinIntegrity) {
  var sourceLabel = playPointP12AvailabilityLabel_(sources);
  if (sourceLabel !== 'OK') return sourceLabel;
  if (!joinIntegrity) return 'PARTIAL (join integrity unavailable)';
  if (joinIntegrity.status === 'PARTIAL') {
    return 'PARTIAL (' + playPointP12JoinIntegrityText_(joinIntegrity) + ')';
  }
  if (joinIntegrity.status === 'LOW_SAMPLE') {
    return 'OK (join sample small: ' + playPointP12JoinIntegrityText_(joinIntegrity) + ')';
  }
  return 'OK (' + playPointP12JoinIntegrityText_(joinIntegrity) + ')';
}

function playPointP12CrossOutputRows_(type, result, periods) {
  if (!result.ok) return [];
  return (result.rows || []).map(function(row) {
    return [
      type,
      row.query,
      row.value,
      row.current ? row.current.clicks : null,
      row.previous ? row.previous.clicks : null,
      row.current ? row.current.impressions : null,
      row.previous ? row.previous.impressions : null,
      row.current ? row.current.ctr : null,
      row.previous ? row.previous.ctr : null,
      row.current ? row.current.position : null,
      row.previous ? row.previous.position : null,
      row.current && row.previous ? row.current.impressions - row.previous.impressions : null,
      row.current && row.previous ? row.current.ctr - row.previous.ctr : null,
      periods.current.start + ' ～ ' + periods.current.end,
      periods.previous.start + ' ～ ' + periods.previous.end,
      result.responseAggregationType || ''
    ];
  });
}

function playPointP12FetchGscCrossPair_(siteUrl, periods, dimensions) {
  var current = playPointP12FetchGscRows_(
    siteUrl,
    periods.current.start,
    periods.current.end,
    dimensions,
    'byProperty'
  );
  var previous = playPointP12FetchGscRows_(
    siteUrl,
    periods.previous.start,
    periods.previous.end,
    dimensions,
    'byProperty'
  );

  var map = {};

  function ingest(rows, role) {
    (rows.rows || []).forEach(function(row) {
      var query = row.keys && row.keys[0] ? row.keys[0] : '';
      var value = row.keys && row.keys[1] ? row.keys[1] : '';
      var key = query + '\u0000' + value;
      if (!map[key]) map[key] = { query: query, value: value, current: null, previous: null };
      map[key][role] = {
        clicks: Number(row.clicks || 0),
        impressions: Number(row.impressions || 0),
        ctr: Number(row.ctr || 0),
        position: Number(row.position || 0)
      };
    });
  }

  ingest(current, 'current');
  ingest(previous, 'previous');

  return {
    rows: Object.keys(map).map(function(key) { return map[key]; }),
    responseAggregationType: current.responseAggregationType || previous.responseAggregationType || ''
  };
}

function playPointP12FetchGscPage_(siteUrl, startDate, endDate) {
  // Page-value funnel needs page totals, not query × page rows.
  // Query dimensions can omit anonymized/long-tail rows and are owned by the
  // dedicated Search Console intent-analysis sheets instead.
  var result = playPointP12FetchGscRows_(
    siteUrl,
    startDate,
    endDate,
    ['page'],
    'byPage'
  );

  return result.rows.map(function(row) {
    return {
      page: playPointP12NormalizePage_(row.keys && row.keys[0] ? row.keys[0] : ''),
      clicks: Number(row.clicks || 0),
      impressions: Number(row.impressions || 0)
    };
  });
}

function playPointP12FetchGscRows_(siteUrl, startDate, endDate, dimensions, aggregationType) {
  var rows = [];
  var startRow = 0;
  var responseAggregationType = '';

  while (true) {
    var payload = playPointP12GoogleJson_(
      'https://searchconsole.googleapis.com/webmasters/v3/sites/' +
      encodeURIComponent(siteUrl) +
      '/searchAnalytics/query',
      {
        method: 'post',
        payload: {
          startDate: startDate,
          endDate: endDate,
          dimensions: dimensions,
          type: PLAYPOINT_P12_CONFIG.gscSearchType,
          dataState: 'final',
          aggregationType: aggregationType,
          rowLimit: PLAYPOINT_P12_CONFIG.gscRowLimit,
          startRow: startRow
        }
      }
    );

    if (payload.responseAggregationType && payload.responseAggregationType !== aggregationType) {
      throw new Error(
        'GSC aggregation mismatch for ' + dimensions.join(',') +
        ': expected ' + aggregationType +
        ', got ' + payload.responseAggregationType
      );
    }

    responseAggregationType = payload.responseAggregationType || responseAggregationType;
    var batch = payload.rows || [];
    rows = rows.concat(batch);

    if (batch.length < PLAYPOINT_P12_CONFIG.gscRowLimit) break;
    startRow += batch.length;
  }

  return {
    rows: rows,
    responseAggregationType: responseAggregationType
  };
}

function playPointP12FetchOrganicLandings_(propertyId, period) {
  var payload = playPointP12Ga4Report_(propertyId, {
    dateRanges: [{ startDate: period.start, endDate: period.end }],
    dimensions: [{ name: 'landingPage' }],
    metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
    dimensionFilter: {
      filter: {
        fieldName: 'sessionDefaultChannelGroup',
        stringFilter: { matchType: 'EXACT', value: 'Organic Search', caseSensitive: false }
      }
    },
    limit: '10000'
  });

  playPointP12AssertDecisionQuality_(payload);
  return playPointP12ParseGa4Rows_(payload, ['page'], ['sessions', 'activeUsers']).map(function(row) {
    row.page = playPointP12NormalizePage_(row.page);
    return row;
  });
}

function playPointP12FetchArticleClicks_(propertyId, period) {
  var payload = playPointP12Ga4Report_(propertyId, {
    dateRanges: [{ startDate: period.start, endDate: period.end }],
    dimensions: [{ name: 'pagePath' }],
    metrics: [{ name: 'activeUsers' }, { name: 'eventCount' }],
    dimensionFilter: {
      filter: {
        fieldName: 'eventName',
        stringFilter: {
          matchType: 'EXACT',
          value: 'article_to_calculator_clicked',
          caseSensitive: true
        }
      }
    },
    limit: '10000'
  });

  playPointP12AssertDecisionQuality_(payload);
  return playPointP12ParseGa4Rows_(payload, ['page'], ['activeUsers', 'eventCount']).map(function(row) {
    row.page = playPointP12NormalizePage_(row.page);
    return row;
  });
}

function playPointP12FetchAttributedFunnel_(propertyId, period) {
  var payload = playPointP12Ga4Report_(propertyId, {
    dateRanges: [{ startDate: period.start, endDate: period.end }],
    dimensions: [
      { name: 'customEvent:entry_source_path' },
      { name: 'eventName' }
    ],
    metrics: [{ name: 'activeUsers' }, { name: 'eventCount' }],
    dimensionFilter: {
      filter: {
        fieldName: 'eventName',
        inListFilter: {
          values: ['calculator_form_started', 'calculator_funnel_completed'],
          caseSensitive: true
        }
      }
    },
    limit: '10000'
  });

  playPointP12AssertDecisionQuality_(payload);
  return playPointP12ParseGa4Rows_(
    payload,
    ['page', 'eventName'],
    ['activeUsers', 'eventCount']
  ).map(function(row) {
    row.page = playPointP12NormalizePage_(row.page);
    return row;
  }).filter(function(row) {
    return row.page && row.page !== '(not set)';
  });
}

function playPointP12FetchPageRevenue_(propertyId, period) {
  var currency = typeof CONFIG !== 'undefined' && CONFIG.CURRENCY_CODE ? CONFIG.CURRENCY_CODE : 'JPY';
  var payload = playPointP12Ga4Report_(propertyId, {
    currencyCode: currency,
    dateRanges: [{ startDate: period.start, endDate: period.end }],
    dimensions: [{ name: 'pagePath' }],
    metrics: [
      { name: 'totalAdRevenue' },
      { name: 'publisherAdImpressions' },
      { name: 'publisherAdClicks' },
      { name: 'screenPageViews' }
    ],
    limit: '10000'
  });

  playPointP12AssertDecisionQuality_(payload);
  if (payload.metadata && payload.metadata.currencyCode && payload.metadata.currencyCode !== currency) {
    throw new Error('GA4ページ収益の通貨が設定と一致しません。');
  }
  return playPointP12ParseGa4Rows_(
    payload,
    ['page'],
    ['totalAdRevenue', 'publisherAdImpressions', 'publisherAdClicks', 'screenPageViews']
  ).map(function(row) {
    row.page = playPointP12NormalizePage_(row.page);
    return row;
  });
}

function playPointP12FetchOrganicEngines_(propertyId, period) {
  var payload = playPointP12Ga4Report_(propertyId, {
    dateRanges: [{ startDate: period.start, endDate: period.end }],
    dimensions: [{ name: 'sessionSourceMedium' }],
    metrics: [
      { name: 'sessions' },
      { name: 'activeUsers' },
      { name: 'engagementRate' }
    ],
    dimensionFilter: {
      filter: {
        fieldName: 'sessionDefaultChannelGroup',
        stringFilter: { matchType: 'EXACT', value: 'Organic Search', caseSensitive: false }
      }
    },
    orderBys: [{
      metric: { metricName: 'sessions' },
      desc: true
    }],
    limit: '100'
  });

  playPointP12AssertDecisionQuality_(payload);
  return playPointP12ParseGa4Rows_(
    payload,
    ['sourceMedium'],
    ['sessions', 'activeUsers', 'engagementRate']
  );
}

function playPointP12AssertDecisionQuality_(payload) {
  var metadata = payload.metadata || {};
  if (metadata.subjectToThresholding || metadata.dataLossFromOtherRow ||
      (metadata.samplingMetadatas && metadata.samplingMetadatas.length)) {
    throw new Error('GA4はしきい値・サンプリング・other集約あり。編集判断の全数として使わず、このsourceを保留します。');
  }
}

function playPointP12Ga4Report_(propertyId, body) {
  var endpoint = 'https://analyticsdata.googleapis.com/v1beta/properties/' +
    encodeURIComponent(propertyId) + ':runReport';
  var request = Object.assign({}, body, { returnPropertyQuota: true });
  var response = playPointP12GoogleJson_(endpoint, { method: 'post', payload: request });
  var rows = (response.rows || []).slice();
  var expected = Number(response.rowCount || rows.length);
  // 不完全な集計をOKにしない。APIが申告する総行数まで取得する。
  if (expected > 100000) throw new Error('GA4 result exceeds safe capture size: ' + expected);
  if (typeof captureGa4Quota_ === 'function') captureGa4Quota_('core', response);
  while (rows.length < expected) {
    request.offset = String(rows.length);
    var page = playPointP12GoogleJson_(endpoint, { method: 'post', payload: request });
    if (typeof captureGa4Quota_ === 'function') captureGa4Quota_('core', page);
    var next = page.rows || [];
    if (!next.length || Number(page.rowCount || expected) !== expected) {
      throw new Error('GA4 capture incomplete or changed while paging: ' + rows.length + ' / ' + expected);
    }
    // 後続ページの品質制限も全レポートへ伝える。
    response.metadata = response.metadata || {};
    var pageMeta = page.metadata || {};
    ['subjectToThresholding', 'dataLossFromOtherRow'].forEach(function(key) {
      if (pageMeta[key]) response.metadata[key] = true;
    });
    if (pageMeta.samplingMetadatas && pageMeta.samplingMetadatas.length) {
      response.metadata.samplingMetadatas = (response.metadata.samplingMetadatas || []).concat(pageMeta.samplingMetadatas);
    }
    rows = rows.concat(next);
  }
  if (rows.length !== expected) throw new Error('GA4 capture incomplete: rowCount mismatch');
  response.rows = rows;
  return response;
}

function playPointP12ParseGa4Rows_(body, dimensionNames, metricNames) {
  return (body.rows || []).map(function(row) {
    var result = {};

    dimensionNames.forEach(function(name, index) {
      result[name] = row.dimensionValues && row.dimensionValues[index]
        ? row.dimensionValues[index].value || ''
        : '';
    });

    metricNames.forEach(function(name, index) {
      var raw = row.metricValues && row.metricValues[index] ? row.metricValues[index].value : undefined;
      if (raw === undefined || raw === null || String(raw).trim() === '' || !isFinite(Number(raw))) {
        throw new Error('GA4 metric missing or invalid: ' + name);
      }
      result[name] = Number(raw);
    });

    return result;
  });
}

function playPointP12FindLatestGscFinalDate_(siteUrl) {
  var today = Utilities.formatDate(new Date(), PLAYPOINT_P12_CONFIG.gscTimezone, 'yyyy-MM-dd');
  var start = playPointP12ShiftIsoDate_(today, -13);

  var probe = playPointP12GoogleJson_(
    'https://searchconsole.googleapis.com/webmasters/v3/sites/' +
    encodeURIComponent(siteUrl) +
    '/searchAnalytics/query',
    {
      method: 'post',
      payload: {
        startDate: start,
        endDate: today,
        dimensions: ['date'],
        type: PLAYPOINT_P12_CONFIG.gscSearchType,
        dataState: 'all',
        rowLimit: 14,
        startRow: 0
      }
    }
  );

  if (probe.metadata && probe.metadata.first_incomplete_date) {
    return playPointP12ShiftIsoDate_(probe.metadata.first_incomplete_date, -1);
  }

  var finalProbe = playPointP12GoogleJson_(
    'https://searchconsole.googleapis.com/webmasters/v3/sites/' +
    encodeURIComponent(siteUrl) +
    '/searchAnalytics/query',
    {
      method: 'post',
      payload: {
        startDate: start,
        endDate: today,
        dimensions: ['date'],
        type: PLAYPOINT_P12_CONFIG.gscSearchType,
        dataState: 'final',
        rowLimit: 14,
        startRow: 0
      }
    }
  );

  var dates = (finalProbe.rows || []).map(function(row) {
    return row.keys && row.keys[0] ? row.keys[0] : '';
  }).filter(Boolean).sort();

  if (!dates.length) throw new Error('Could not determine latest FINAL Search Console date.');
  return dates[dates.length - 1];
}

function playPointP12BuildGa4Period_() {
  var today = Utilities.formatDate(new Date(), PLAYPOINT_P12_CONFIG.ga4Timezone, 'yyyy-MM-dd');
  var end = playPointP12ShiftIsoDate_(today, -PLAYPOINT_P12_CONFIG.ga4LagDays);
  var start = playPointP12ShiftIsoDate_(end, -(PLAYPOINT_P12_CONFIG.ga4WindowDays - 1));
  return {
    start: start,
    end: end,
    days: PLAYPOINT_P12_CONFIG.ga4WindowDays,
    lagDays: PLAYPOINT_P12_CONFIG.ga4LagDays
  };
}

function playPointP12BuildNonOverlapping28d_(finalEnd) {
  var currentStart = playPointP12ShiftIsoDate_(finalEnd, -27);
  var previousEnd = playPointP12ShiftIsoDate_(currentStart, -1);
  var previousStart = playPointP12ShiftIsoDate_(previousEnd, -27);
  return {
    current: { start: currentStart, end: finalEnd, days: 28 },
    previous: { start: previousStart, end: previousEnd, days: 28 }
  };
}

function playPointP12BuildInspectionPriority_(spreadsheet) {
  var seen = Object.create(null);
  var rows = [];

  function inspectionUrl(url) {
    url = String(url || '').trim();
    return /^https:\/\/playpoint-sim\.com(?:\/|$)/.test(url) ? url.split('#')[0] : '';
  }

  function add(url, source) {
    url = inspectionUrl(url);
    if (!url) return;
    if (seen[url]) return;
    seen[url] = true;
    rows.push({ url: url, source: source });
  }

  PLAYPOINT_P12_CONFIG.fixedInspectionUrls.forEach(function(url) {
    add(url, 'FIXED_CRITICAL');
  });

  var gscSheet = spreadsheet.getSheetByName('🔎検索語×ページ');
  if (gscSheet && gscSheet.getLastRow() >= 2) {
    var values = gscSheet.getRange(2, 1, gscSheet.getLastRow() - 1, Math.min(9, gscSheet.getLastColumn())).getValues();
    var byUrl = Object.create(null);

    values.forEach(function(row) {
      // 同一検査URLにまとめてから優先順位を計算する。観測表示の合計でありユニーク表示数ではない。
      var url = inspectionUrl(row[2]);
      var impressions = Number(row[4] || 0);
      if (!url || !Number.isFinite(impressions) || impressions < 0) return;
      if (!byUrl[url]) byUrl[url] = 0;
      byUrl[url] += impressions;
    });

    Object.keys(byUrl).sort(function(a, b) {
      return byUrl[b] - byUrl[a];
    }).forEach(function(url) {
      add(url, 'TOP_GSC_IMPRESSIONS');
    });
  }

  return rows.slice(0, PLAYPOINT_P12_CONFIG.urlInspectionMaxUrls);
}

function playPointP12CheckInspectionBudget_(deadlineMs) {
  if (Date.now() >= deadlineMs) {
    throw new Error('URL Inspectionの実行時間予算に到達したため中断し、前回の検査表を保持します。capturePlayPointUrlInspectionOnlyで再実行できます。');
  }
}

function playPointP12InspectBatches_(siteUrl, items, deadlineMs) {
  var url = 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect';
  var results = [];
  var batchSize = PLAYPOINT_P12_CONFIG.urlInspectionBatchSize;
  var batchAvailable = typeof UrlFetchApp !== 'undefined' && typeof UrlFetchApp.fetchAll === 'function';
  function fetchSingle(item) {
    // 期限超過は個別エラーにせず、途中の結果で前回の表を置換しない。
    playPointP12CheckInspectionBudget_(deadlineMs);
    try { return { payload: playPointP12InspectUrl_(siteUrl, item.url) }; }
    catch (error) { return { error: error }; }
  }
  for (var offset = 0; offset < items.length; offset += batchSize) {
    playPointP12CheckInspectionBudget_(deadlineMs);
    var batch = items.slice(offset, offset + batchSize);
    if (!batchAvailable) {
      batch.forEach(function(item) { results.push(fetchSingle(item)); });
      continue;
    }
    var responses;
    try {
      var token = ScriptApp.getOAuthToken();
      responses = UrlFetchApp.fetchAll(batch.map(function(item) {
        return {
          url: url, method: 'post', contentType: 'application/json',
          headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true,
          payload: JSON.stringify({ inspectionUrl: item.url, siteUrl: siteUrl, languageCode: PLAYPOINT_P12_CONFIG.urlInspectionLanguage })
        };
      }));
    } catch (error) {
      // 通信エラー時だけ既存の単件・限定再試行経路へ戻す。
      responses = null;
    }
    if (!responses || responses.length !== batch.length) {
      batch.forEach(function(item) { results.push(fetchSingle(item)); });
      continue;
    }
    responses.forEach(function(response, i) {
      var code = response.getResponseCode();
      if (code === 429 || code >= 500) {
        results.push(fetchSingle(batch[i]));
        return;
      }
      try {
        var body = response.getContentText();
        if (code < 200 || code >= 300) throw new Error('Google API ' + code + ' ' + body.slice(0, 1200));
        results.push({ payload: body ? JSON.parse(body) : {} });
      } catch (error) { results.push({ error: error }); }
    });
  }
  return results;
}

function playPointP12InspectUrl_(siteUrl, inspectionUrl) {
  return playPointP12GoogleJson_(
    'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',
    {
      method: 'post',
      payload: {
        inspectionUrl: inspectionUrl,
        siteUrl: siteUrl,
        languageCode: PLAYPOINT_P12_CONFIG.urlInspectionLanguage
      }
    }
  );
}

function playPointP12GoogleJson_(url, options) {
  if(typeof playPointAnalyticsCheckBudget_==='function')playPointAnalyticsCheckBudget_();
  options = options || {};
  var request = {
    method: options.method || 'get',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + ScriptApp.getOAuthToken()
    },
    payload: options.payload === undefined ? undefined : JSON.stringify(options.payload),
    muteHttpExceptions: true
  };

  // 本体の限定再試行を共有。単体利用でも429/5xxだけを3回まで再試行する。
  // 期限付き実行時は新しい通信・再試行の開始前に期限を検査する。
  if (typeof fetchJsonWithRetry_ === 'function' &&
      !(typeof PLAYPOINT_ANALYTICS_DEADLINE_MS!=='undefined'&&PLAYPOINT_ANALYTICS_DEADLINE_MS)) return fetchJsonWithRetry_(url, request, 3);
  var response;
  for (var attempt = 0; attempt < 3; attempt += 1) {
    if(typeof playPointAnalyticsCheckBudget_==='function')playPointAnalyticsCheckBudget_();
    response = UrlFetchApp.fetch(url, request);
    var status = response.getResponseCode();
    if ((status !== 429 && status < 500) || attempt === 2) break;
    if(typeof playPointAnalyticsCheckBudget_==='function')playPointAnalyticsCheckBudget_();
    Utilities.sleep(Math.pow(2, attempt) * 1000);
  }

  var code = response.getResponseCode();
  var text = response.getContentText();

  if (code < 200 || code >= 300) {
    throw new Error('Google API ' + code + ' ' + text.slice(0, 1200));
  }

  return text ? JSON.parse(text) : {};
}

function playPointP12GetSpreadsheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('PLAYPOINT_ANALYTICS_SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);

  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) throw new Error('PlayPoint Analytics spreadsheet is unavailable.');
  return active;
}

function playPointP12GetGa4PropertyId_() {
  var fromProperty = PropertiesService.getScriptProperties().getProperty('GA4_PROPERTY_ID');
  if (fromProperty) return fromProperty;
  if (typeof CONFIG !== 'undefined' && CONFIG && CONFIG.GA4_PROPERTY_ID) {
    return String(CONFIG.GA4_PROPERTY_ID);
  }
  return PLAYPOINT_P12_CONFIG.ga4PropertyIdDefault;
}

function playPointP12GetSiteUrl_() {
  var fromProperty = PropertiesService.getScriptProperties().getProperty('SEARCH_CONSOLE_SITE_URL');
  if (fromProperty) return fromProperty;

  if (typeof CONFIG !== 'undefined' && CONFIG && CONFIG.SEARCH_CONSOLE_SITE_URL) {
    return CONFIG.SEARCH_CONSOLE_SITE_URL;
  }
  if (typeof SEARCH_CONSOLE_SITE_URL !== 'undefined' && SEARCH_CONSOLE_SITE_URL) {
    return SEARCH_CONSOLE_SITE_URL;
  }

  throw new Error('SEARCH_CONSOLE_SITE_URL is missing.');
}

function playPointP12SafeSource_(fn) {
  try {
    var value = fn();

    if (Array.isArray(value)) {
      return { ok: true, rows: value, error: '' };
    }

    if (value && typeof value === 'object' && Array.isArray(value.rows)) {
      var structured = {
        ok: true,
        rows: value.rows,
        error: ''
      };

      Object.keys(value).forEach(function(key) {
        if (key === 'rows') return;
        structured[key] = value[key];
      });

      return structured;
    }

    return {
      ok: true,
      rows: [],
      value: value,
      error: ''
    };
  } catch (error) {
    return { ok: false, rows: [], error: playPointP12ErrorText_(error) };
  }
}

function playPointP12SourceLabel_(source) {
  return source.ok ? 'OK' : 'UNAVAILABLE: ' + source.error;
}

function playPointP12AvailabilityLabel_(sources) {
  var failed = (sources || []).filter(function(source) { return !source.ok; });
  return failed.length ? 'PARTIAL (' + failed.length + ' source errors)' : 'OK';
}

function playPointP12EnsureSheet_(spreadsheet, title, columns) {
  var sheet = spreadsheet.getSheetByName(title);
  if (!sheet) sheet = spreadsheet.insertSheet(title);
  if (sheet.getMaxColumns() < columns) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), columns - sheet.getMaxColumns());
  }
  return sheet;
}

function playPointP12LiteralRow_(row) {
  if (typeof analyticsLiteralRow_ === 'function') return analyticsLiteralRow_(row);
  return row.map(function(cell) { return typeof cell === 'string' && /^=/.test(cell) ? "'" + cell : cell; });
}

function playPointP12EnsureRows_(sheet, requiredRows) {
  if (sheet.getMaxRows() < requiredRows) {
    sheet.insertRowsAfter(sheet.getMaxRows(), requiredRows - sheet.getMaxRows());
  }
}

function playPointP12StylePageValueSheet_(sheet, dataRows) {
  sheet.setFrozenRows(5);
  sheet.getRange('A1').setFontWeight('bold').setFontSize(14);
  sheet.getRange(5, 1, 1, 14).setFontWeight('bold');
  if (dataRows) {
    sheet.getRange(6, 4, dataRows, 1).setNumberFormat('0.00%');
    sheet.getRange(6, 11, dataRows, 1).setNumberFormat('0.00%');
    sheet.getRange(6, 12, dataRows, 2).setNumberFormat('¥#,##0.00');
  }
  sheet.setColumnWidth(1, 360);
  sheet.setColumnWidth(14, 180);
}

function playPointP12StyleSearchCrossSheet_(sheet, engineHeaderRow, engineRows, crossHeaderRow, crossRows) {
  sheet.setFrozenRows(crossHeaderRow);
  sheet.getRange('A1').setFontWeight('bold').setFontSize(14);
  sheet.getRange(engineHeaderRow, 1, 1, 5).setFontWeight('bold');
  sheet.getRange(crossHeaderRow, 1, 1, 16).setFontWeight('bold');

  // 上段の行数が変わると旧CTR書式が下段のクリック列へ残るため、両段の数値列を毎回指定する。
  if (engineRows) {
    sheet.getRange(engineHeaderRow + 1, 2, engineRows, 2).setNumberFormat('#,##0');
    sheet.getRange(engineHeaderRow + 1, 4, engineRows, 1).setNumberFormat('0.00%');
  }
  if (crossRows) {
    sheet.getRange(crossHeaderRow + 1, 4, crossRows, 4).setNumberFormat('#,##0');
    sheet.getRange(crossHeaderRow + 1, 8, crossRows, 2).setNumberFormat('0.00%');
    sheet.getRange(crossHeaderRow + 1, 10, crossRows, 2).setNumberFormat('0.00');
    sheet.getRange(crossHeaderRow + 1, 12, crossRows, 1).setNumberFormat('#,##0');
    sheet.getRange(crossHeaderRow + 1, 13, crossRows, 1).setNumberFormat('0.00%');
  }
  sheet.setColumnWidth(1, 150);
  sheet.setColumnWidth(2, 320);
  sheet.setColumnWidth(3, 160);
}

function playPointP12StyleUrlInspectionSheet_(sheet, dataRows) {
  sheet.setFrozenRows(6);
  sheet.getRange('A1').setFontWeight('bold').setFontSize(14);
  sheet.getRange(6, 1, 1, 14).setFontWeight('bold');
  sheet.setColumnWidth(1, 420);
  sheet.setColumnWidth(4, 220);
  sheet.setColumnWidth(8, 420);
  sheet.setColumnWidth(9, 420);
  sheet.setColumnWidth(14, 360);
}

function playPointP12Log_(level, stage, message) {
  try {
    var spreadsheet = playPointP12GetSpreadsheet_();
    var sheet = spreadsheet.getSheetByName(PLAYPOINT_P12_CONFIG.logSheet);
    if (!sheet) {
      sheet = spreadsheet.insertSheet(PLAYPOINT_P12_CONFIG.logSheet);
      sheet.getRange('A1:C1').setValues([['日時', '種別', 'ログ詳細メッセージ']]);
    }

    sheet.appendRow([
      new Date(),
      level,
      '[P1P2:' + stage + '] ' + playPointP12OneLine_(message).slice(0, 1800)
    ]);
  } catch (ignored) {
    // Logging must never hide the original data-collection result.
  }
}

function playPointP12TryHealth_(stage, fn) {
  try {
    fn();
  } catch (error) {
    // Health reporting is secondary and must never hide collection results,
    // but monitoring failure itself must remain observable.
    playPointP12Log_(
      'WARN',
      stage || 'HEALTH',
      'health update failed: ' + playPointP12ErrorText_(error)
    );
  }
}

function playPointP12ResultState_(stage, result) {
  if (stage === 'PAGE_VALUE') {
    var availability = result && result.availability ? result.availability : {};
    var sourcePartial = Object.keys(availability).some(function(key) {
      return availability[key] === false;
    });
    var joinPartial = result && result.joinIntegrity &&
      result.joinIntegrity.status === 'PARTIAL';
    return sourcePartial || joinPartial ? 'PARTIAL' : 'OK';
  }

  if (stage === 'SEARCH_CROSS') {
    var cross = result && result.availability ? result.availability : {};
    var sourcePartial = Object.keys(cross).some(function(key) { return cross[key] === false; });
    return sourcePartial || (result && result.truncated) ? 'PARTIAL' : 'OK';
  }

  if (stage === 'URL_INSPECTION') {
    return result && Number(result.errors || 0) > 0 ? 'PARTIAL' : 'OK';
  }

  return 'OK';
}

function playPointP12ResultDataLatest_(stage, result) {
  if (stage === 'PAGE_VALUE' && result && result.period) {
    return result.period.end || '';
  }
  if (stage === 'SEARCH_CROSS' && result && result.gscPeriods && result.gscPeriods.current) {
    return result.gscPeriods.current.end || '';
  }
  if (stage === 'URL_INSPECTION') {
    return Utilities.formatDate(new Date(), PLAYPOINT_P12_CONFIG.ga4Timezone, 'yyyy-MM-dd');
  }
  return '';
}

function playPointP12HealthStart_(stage, started) {
  playPointP12UpsertHealth_(stage, {
    lastAttempt: started,
    state: 'RUNNING'
  });
}

function playPointP12HealthSuccess_(stage, finished, state, result) {
  var note = 'P1/P2 collector verified';
  if (state === 'PARTIAL') {
    if (stage === 'PAGE_VALUE' && result && result.joinIntegrity &&
        result.joinIntegrity.status === 'PARTIAL') {
      note = 'GSC/GA4 join integrity warning: ' +
        playPointP12JoinIntegrityText_(result.joinIntegrity) +
        '。実行ログの[P1P2:PAGE_VALUE]を確認';
    } else if (stage === 'SEARCH_CROSS' && result && result.truncated) {
      note = '検索クロス分析は表示上限で省略: ' +
        Number(result.crossRows || 0) + ' / ' + Number(result.crossRowsTotal || 0) +
        '。API取得失敗ではありません。';
    } else {
      note = '一部sourceが未取得。実行ログの[P1P2:' + stage + ']を確認';
    }
  }

  playPointP12UpsertHealth_(stage, {
    lastSuccess: finished,
    dataLatest: playPointP12ResultDataLatest_(stage, result),
    state: state,
    consecutiveFailures: 0,
    error: '',
    note: note
  });
}

function playPointP12HealthError_(stage, finished, message) {
  var current = playPointP12ReadHealthRow_(stage);
  playPointP12UpsertHealth_(stage, {
    state: 'ERROR',
    consecutiveFailures: Number(current.consecutiveFailures || 0) + 1,
    error: message,
    note: '実行ログの[P1P2:' + stage + ']に詳細あり'
  });
}

function playPointP12ReadHealthRow_(stage) {
  var spreadsheet = playPointP12GetSpreadsheet_();
  var sheet = spreadsheet.getSheetByName(PLAYPOINT_P12_CONFIG.healthSheet);
  var component = PLAYPOINT_P12_CONFIG.healthComponents[stage] || ('P1P2 ' + stage);

  if (!sheet || sheet.getLastRow() < 2) {
    return {
      row: null,
      component: component,
      values: [component, '', '', '', '', 0, '', ''],
      consecutiveFailures: 0
    };
  }

  var names = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < names.length; i += 1) {
    if (String(names[i][0] || '') === component) {
      var rowNumber = i + 2;
      var values = sheet.getRange(rowNumber, 1, 1, 8).getValues()[0];
      return {
        row: rowNumber,
        component: component,
        values: values,
        consecutiveFailures: Number(values[5] || 0)
      };
    }
  }

  return {
    row: null,
    component: component,
    values: [component, '', '', '', '', 0, '', ''],
    consecutiveFailures: 0
  };
}

function playPointP12UpsertHealth_(stage, changes) {
  var spreadsheet = playPointP12GetSpreadsheet_();
  var sheet = spreadsheet.getSheetByName(PLAYPOINT_P12_CONFIG.healthSheet);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(PLAYPOINT_P12_CONFIG.healthSheet);
    sheet.getRange('A1:H1').setValues([[
      'コンポーネント',
      '最終試行',
      '最終成功',
      'データ最新',
      '状態',
      '連続失敗',
      '最終エラー',
      '補足'
    ]]);
  }

  var current = playPointP12ReadHealthRow_(stage);
  var values = current.values.slice();
  values[0] = current.component;

  if (Object.prototype.hasOwnProperty.call(changes, 'lastAttempt')) values[1] = changes.lastAttempt;
  if (Object.prototype.hasOwnProperty.call(changes, 'lastSuccess')) values[2] = changes.lastSuccess;
  if (Object.prototype.hasOwnProperty.call(changes, 'dataLatest')) values[3] = changes.dataLatest;
  if (Object.prototype.hasOwnProperty.call(changes, 'state')) values[4] = changes.state;
  if (Object.prototype.hasOwnProperty.call(changes, 'consecutiveFailures')) values[5] = changes.consecutiveFailures;
  if (Object.prototype.hasOwnProperty.call(changes, 'error')) values[6] = changes.error;
  if (Object.prototype.hasOwnProperty.call(changes, 'note')) values[7] = changes.note;

  var targetRow = current.row || (sheet.getLastRow() + 1);
  sheet.getRange(targetRow, 1, 1, 8).setValues([values]);
  sheet.getRange(targetRow, 2, 1, 2).setNumberFormat('yyyy-mm-dd h:mm:ss');
}

function playPointP12NormalizePage_(value) {
  var text = String(value || '').trim();
  if (!text || text === '(not set)') return text;

  // Apps Script V8 does not provide the browser/Node URL global consistently.
  // Normalize with string operations so GSC absolute URLs and GA4 page paths
  // always join to the same site-relative key.
  var absolute = text.match(/^https?:\/\/([^\/?#]+)([^?#]*)/i);
  if (absolute) {
    var host = String(absolute[1] || '').toLowerCase();
    if (host !== 'playpoint-sim.com' && host !== 'www.playpoint-sim.com') {
      return '';
    }
    text = absolute[2] || '/';
  } else {
    text = text.split(/[?#]/, 1)[0] || '/';
  }

  text = text.split(/[?#]/, 1)[0] || '/';
  if (text.charAt(0) !== '/') text = '/' + text;
  if (text.length > 1 && text.charAt(text.length - 1) === '/') {
    text = text.slice(0, -1);
  }
  return text;
}

function playPointP12ShiftIsoDate_(iso, days) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) {
    throw new Error('Expected YYYY-MM-DD, got ' + iso);
  }
  var parts = iso.split('-').map(Number);
  var date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0')
  ].join('-');
}

function playPointP12NowText_() {
  return Utilities.formatDate(new Date(), PLAYPOINT_P12_CONFIG.ga4Timezone, 'yyyy-MM-dd HH:mm:ss');
}

function playPointP12ErrorText_(error) {
  if (!error) return 'Unknown error';
  var value = error.stack || error.message || String(error);
  return playPointP12OneLine_(value).slice(0, 1800);
}

function playPointP12OneLine_(value) {
  return String(value || '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

function playPointP12CompactJson_(value) {
  try {
    return JSON.stringify(value);
  } catch (ignored) {
    return String(value);
  }
}
