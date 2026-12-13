// PlayPoint Analytics の検索速報・日次比較。既存本体と gsc-nonoverlap-28d.gs を共用する。
const PP_SEARCH_DEMAND = Object.freeze({
  daily: '📅検索語日次',
  pages: '🔗検索語×ページ日次',
  trends: '📈検索需要7日比較',
  component: 'GSC_DAILY_DEMAND',
  rowLimit: 25000,
  maxDetailRows: 35000,
  maxTrendRows: 15000
});

// 手動再照合では同日の成功済みデータも取り直す。
function capturePlayPointSearchDemand() {
  return ppSearchDaily_(true, Date.now() + 240000);
}

// 速報の成否と日次の成否を分離。旧トリガー判定と重複抑止は本体が先に行う。
function ppSearchScheduled_() {
  const deadline = Date.now() + 240000;
  let result, flashError;
  try {
    result = runSearchConsoleProvisionalCore_('定期Search速報更新');
  } catch (error) {
    flashError = error;
  }
  try {
    ppSearchDaily_(false, deadline);
  } catch (error) {
    if (!flashError) throw error;
    console.error(errorMessage_(error));
  }
  if (flashError) throw flashError;
  return result;
}

function ppSearchValidateRow_(row, dimensions) {
  if (!row || !Array.isArray(row.keys) || row.keys.length !== dimensions.length ||
      row.keys.some(k => typeof k !== 'string' || !k) ||
      !Number.isSafeInteger(row.clicks) || !Number.isSafeInteger(row.impressions) ||
      row.clicks < 0 || row.impressions < 1 || row.clicks > row.impressions ||
      !Number.isFinite(row.position) || row.position < 0 ||
      !Number.isFinite(row.ctr) || row.ctr < 0 || row.ctr > 1 ||
      (dimensions.includes('page') && !/^https?:\/\//.test(row.keys[dimensions.indexOf('page')]))) {
    throw new Error('GSC 日別データの形式が不正です。');
  }
}

// 時間別は従来の13列を維持し、日ごとに枠を分けて直近の日が埋もれるのを防ぐ。
function ppSearchHourly_(start, end, limit) {
  const rows = [], capped = [];
  const dims = ['hour', 'query', 'page'];
  let latest = '', first = '';
  for (let d = start; d <= end; d = playPointGscShiftIsoDate_(d, 1)) {
    const data = fetchSearchConsoleRaw_({startDate:d, endDate:d, dimensions:dims, type:'web',
      aggregationType:'byPage', dataState:'hourly_all', startRow:0, rowLimit:limit + 1});
    playPointGscAssertAggregation_(data.responseAggregationType, 'byPage', '時間別');
    const meta = data.metadata || {};
    const boundary = meta.firstIncompleteHour || meta.first_incomplete_hour;
    if (boundary) {
      if (!Number.isFinite(Date.parse(boundary))) throw new Error('未確定開始時刻が不正です。');
      if (!first || Date.parse(boundary) < Date.parse(first)) first = boundary;
    }
    const day = data.rows || [];
    if (day.length > limit) capped.push(d);
    day.slice(0, limit).forEach(row => {
      ppSearchValidateRow_(row, dims);
      const hour = row.keys[0];
      if (!hour.startsWith(d + 'T') || !Number.isFinite(Date.parse(hour))) throw new Error('GSC 速報時刻が不正です。');
      if (!latest || Date.parse(hour) > Date.parse(latest)) latest = hour;
      rows.push(row);
    });
  }
  if (!rows.length) throw new Error('検索速報に行がありません。前回の表を保持します。');
  rows.sort((a,b) => b.clicks - a.clicks || b.impressions - a.impressions || Date.parse(b.keys[0]) - Date.parse(a.keys[0]));
  // 保存を検証できなければ本体の前回値を維持し、既存の監視で通知する。
  ppGscSnapshot_('Hourly',end,{start:start,end:end,latest:latest,first:first,capped:capped,dimensions:dims,rows:rows});
  return {rows:rows, latest:latest, first:first, detail:rows.length + '行 / 観測最終 ' + latest +
    ' / 未確定開始 ' + (first || '情報なし') + (capped.length ? ' / 上位' + limit + '行に制限 ' + capped.join(',') : '')};
}

// 比較に採用するのは final の日別応答で連続14日を実際に確認できた場合のみ。
function ppSearchFinalEnd_(today) {
  const start = playPointGscShiftIsoDate_(today, -21);
  const data = fetchSearchConsoleRaw_({startDate:start, endDate:today, dimensions:['date'],
    type:'web', dataState:'final', aggregationType:'byProperty', rowLimit:22, startRow:0});
  playPointGscAssertAggregation_(data.responseAggregationType, 'byProperty', '確定日');
  const days = new Set();
  (data.rows || []).forEach(row => {
    const d = row.keys[0];
    playPointGscAssertIsoDate_(d);
    if (d < start || d >= today || days.has(d)) throw new Error('GSC 確定日の範囲または重複を確認してください。');
    days.add(d);
  });
  const end = Array.from(days).sort().pop();
  if (!end) throw new Error('GSC の確定日がありません。');
  for (let i = 0; i < 14; i++) {
    if (!days.has(playPointGscShiftIsoDate_(end, -i))) throw new Error('GSC 確定14日間に欠落があります。');
  }
  return end;
}

function ppSearchCheckDeadline_(deadline) {
  if (Date.now() >= deadline) throw new Error('検索需要の実行時間に余裕がないため次回再試行します。');
}

function ppSearchDay_(d, final, byPage, deadline) {
  const dims = byPage ? ['query','page'] : ['query'];
  const aggregation = byPage ? 'byPage' : 'byProperty';
  const limit = PP_SEARCH_DEMAND.rowLimit;
  const rows = [], seen = new Set();
  for (;;) {
    ppSearchCheckDeadline_(deadline);
    const data = fetchSearchConsoleRaw_({startDate:d, endDate:d, dimensions:dims, type:'web',
      dataState:final ? 'final' : 'all', aggregationType:aggregation, rowLimit:limit, startRow:rows.length});
    playPointGscAssertAggregation_(data.responseAggregationType, aggregation, d);
    const batch = data.rows || [];
    batch.forEach(row => {
      ppSearchValidateRow_(row, dims);
      const key = JSON.stringify(row.keys);
      if (seen.has(key)) throw new Error(d + ' 検索語の重複があります。');
      seen.add(key);
      rows.push(row);
    });
    if (rows.length >= 50000) throw new Error(d + ' GSC 日別上限に到達。比較を保留します。');
    if (batch.length < limit) break;
  }
  if (final && !rows.length) throw new Error(d + ' の確定明細が空です。');
  return rows;
}

function ppSearchCollect_(today, end, deadline) {
  const queries = [], pages = [];
  const start = playPointGscShiftIsoDate_(end, -13);
  const pageStart = playPointGscShiftIsoDate_(end, -6);
  const pending = [];
  for (let d = playPointGscShiftIsoDate_(today, -1); d >= start; d = playPointGscShiftIsoDate_(d, -1)) {
    const final = d <= end;
    const state = final ? 'FINAL' : 'PROVISIONAL';
    const q = ppSearchDay_(d, final, false, deadline);
    const p = d >= pageStart ? ppSearchDay_(d, final, true, deadline) : [];
    if (!final && (!q.length || !p.length)) pending.push(d);
    q.forEach(r => queries.push([d, r.keys[0], r.clicks, r.impressions, r.ctr, r.position, state]));
    p.forEach(r => pages.push([d, r.keys[0], r.keys[1], r.clicks, r.impressions, r.ctr, r.position, state]));
    if (Math.max(queries.length, pages.length) > PP_SEARCH_DEMAND.maxDetailRows) {
      throw new Error('検索日次の保存上限に到達。前回の表を保持します。');
    }
  }
  return {queries:queries, pages:pages, pending:pending, end:end};
}

// byProperty の表示回数で順位を加重する。byPage は代表URLの選定にだけ使う。
function ppSearchTrends_(data) {
  const groups = new Map(), best = new Map();
  data.pages.forEach(([d,q,url,c,i,,,state]) => {
    if (state !== 'FINAL') return;
    const old = best.get(q);
    if (!old || c > old.c || (c === old.c && i > old.i)) best.set(q, {url:url,c:c,i:i,d:d});
  });
  data.queries.forEach(([d,q,c,i,,p,state]) => {
    if (state !== 'FINAL') return;
    if (!groups.has(q)) groups.set(q, Array(14));
    const age = (Date.parse(data.end) - Date.parse(d)) / 86400000;
    const days = groups.get(q);
    if (!Number.isInteger(age) || age < 0 || age >= 14 || days[age]) throw new Error('比較日の重複または範囲外です。');
    days[age] = {c:c,i:i,p:p};
  });
  if (groups.size > PP_SEARCH_DEMAND.maxTrendRows) throw new Error('検索比較の保存上限です。');
  const rows = [];
  groups.forEach((days,q) => {
    function sum(offset, n) {
      let clicks = 0, imp = 0, weight = 0;
      days.slice(offset, offset + n).forEach(day => {
        clicks += day.c;
        imp += day.i;
        weight += day.i * day.p;
      });
      return {c:clicks,i:imp,ctr:imp ? clicks/imp : '',pos:imp ? weight/imp : ''};
    }
    const cur = sum(0,7), prev = sum(7,7), a = sum(0,3), b = sum(3,3);
    const last = sum(0,1), prior = sum(1,1), flags = [];
    if (last.i && !sum(1,13).i) flags.push('最終日初出');
    if (cur.i && !prev.i) flags.push('新規候補');
    if (a.i - b.i >= 10 && a.i >= b.i * 1.5) flags.push('3日急伸');
    if (cur.i - prev.i >= 20 && cur.i >= prev.i * 1.5) flags.push('7日急伸');
    if (cur.i >= 20 && !cur.c) flags.push('クリックなし');
    if (!cur.i) flags.push('直近未観測');
    else if (prev.i - cur.i >= 20 && prev.i >= cur.i * 1.5) flags.push('7日減少');
    const page = best.get(q);
    rows.push([q,flags.join(' / '),cur.i,prev.i,cur.i-prev.i,cur.c,prev.c,cur.c-prev.c,
      cur.ctr,prev.ctr,cur.pos,prev.pos,a.i,b.i,a.i-b.i,last.i,prior.i,
      page ? page.url : '',page ? page.d : '',
      playPointGscShiftIsoDate_(data.end,-6) + ' ～ ' + data.end,
      playPointGscShiftIsoDate_(data.end,-13) + ' ～ ' + playPointGscShiftIsoDate_(data.end,-7)]);
  });
  return rows.sort((x,y) => y[4]-x[4] || y[2]-x[2] || x[0].localeCompare(y[0]));
}

// タブ追加が成功した直後でも、次の読み出しがタイムアウトすることがある。
// 作成済みかを再確認し、構造変更と明細書き込みを混在させない。
function ppSearchPrepare_(ss, name, headers, count) {
  for (let attempt = 0; ; attempt++) {
    try {
      const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
      if (!sheet.getLastRow() && sheet.getMaxColumns() === 26 && sheet.getMaxRows() === 1000) {
        // 初期状態の空の専用表のみ、行追加前に不要な初期列を省く。
        sheet.deleteColumns(headers.length + 1, 26 - headers.length);
      }
      ensureSheetSize_(sheet, count + 1, headers.length);
      SpreadsheetApp.flush();
      return sheet;
    } catch (error) {
      if (attempt >= 2 || !/タイムアウト|timed out|timeout/i.test(errorMessage_(error))) throw error;
      Utilities.sleep(1000 * (attempt + 1));
    }
  }
}

function ppSearchPublish_(ss, data, stamp) {
  const cfg = PP_SEARCH_DEMAND;
  const metrics = ['クリック数','表示回数','CTR','平均掲載順位','データ状態','取得日時（JST）'];
  const tables = [
    [cfg.daily, ['日付（PT）','検索語'].concat(metrics), data.queries,
      [120,320,105,105,95,110,140,175], 5, [1,2]],
    [cfg.pages, ['日付（PT）','検索語','ページ（完全URL）'].concat(metrics), data.pages,
      [120,320,430,105,105,95,110,140,175], 6, [1,2,3]],
    [cfg.trends, ['検索語','注目点（観測分）','表示 7日','前7日 表示','表示差','クリック 7日','前7日 クリック','クリック差',
      'CTR 7日','前7日 CTR','順位 7日','前7日 順位','表示 3日','前3日 表示','3日 表示差','最終日 表示','前日 表示',
      '代表ページ（単日クリック最多）','代表日（PT）','確定7日（PT）','前7日（PT）','取得日時（JST）'], ppSearchTrends_(data),
      [305,290,95,100,90,105,110,100,95,95,95,100,95,100,100,100,100,430,120,220,220,175], 9, [1]]
  ];
  // 全表の取得・検証後に明細から更新し、比較表を最後に公開する。
  tables.forEach(([name,headers,rows]) => {
    const sheet = ss.getSheetByName(name);
    if (!rows.length || (sheet && sheet.getLastRow() &&
        (sheet.getLastColumn() !== headers.length ||
         sheet.getRange(1,1,1,headers.length).getValues()[0].some((h,i) => h !== headers[i])))) {
      throw new Error(name + ' の列構成または件数を確認してください。');
    }
  });
  const sheets = tables.map(([name,headers,rows]) => ppSearchPrepare_(ss,name,headers,rows.length));
  tables.forEach(([name,headers,rows,widths,ctr,textCols],index) => {
    const sheet = sheets[index];
    textCols.forEach(col => sheet.getRange(2,col,rows.length,1).setNumberFormat('@'));
    replaceSheet_(sheet,headers,rows.map(r => r.concat(stamp)),COLORS.SEARCH_BLUE);
    const n = name === cfg.trends ? 2 : 1;
    sheet.getRange(2,ctr,rows.length,n).setNumberFormat('0.00%');
    sheet.getRange(2,ctr+n,rows.length,n).setNumberFormat('0.00');
    sheet.setFrozenColumns(name === cfg.trends ? 1 : 2);
    widths.forEach((width,i) => sheet.setColumnWidth(i+1,width));
    if (name === cfg.trends) {
      sheet.getRange(1,2).setNote('確定日のみ。新規候補は前7日未観測、最終日初出は前13日未観測。' +
        '表示が前期比1.5倍以上かつ3日で10回増、7日で20回増から急伸。表示20回以上でクリックなし。' +
        '匿名化・上位行制限があるため未観測は検索自体がゼロとは限りません。');
    }
    SpreadsheetApp.flush();
  });
}

function ppSearchDaily_(force, deadline) {
  return withScriptLock_(function() {
    const id = PP_SEARCH_DEMAND.component, ss = getTargetSpreadsheet_();
    const today = pacificDateString_(0);
    const last = loadHealthState_()[id] || {};
    const log = getOrCreateLogSheet_(ss);
    let attempted = false;
    try {
      ppSearchCheckDeadline_(deadline);
      const end = ppSearchFinalEnd_(today);
      if (last.dataThrough && end < last.dataThrough) throw new Error('検索確定日が後退したため前回の表を保持します。');
      if (!force && last.dataState === 'FINAL' && last.dataThrough === end && last.lastSuccessEpochMs &&
          Utilities.formatDate(new Date(last.lastSuccessEpochMs),'America/Los_Angeles','yyyy-MM-dd') === today) {
        return {skipped:true,end:end};
      }
      recordHealthAttempt_(id);
      attempted = true;
      const data = ppSearchCollect_(today,end,deadline);
      ppSearchCheckDeadline_(deadline);
      const stamp = currentTimestamp_();
      ppGscSnapshot_('Daily',today,{queryColumns:['date','query','clicks','impressions','ctr','position','state'],
        pageColumns:['date','query','page','clicks','impressions','ctr','position','state'],data:data});
      ppSearchPublish_(ss,data,stamp);
      SpreadsheetApp.flush();
      const stale = end < playPointGscShiftIsoDate_(today,-4);
      const status = stale ? 'STALE' : data.pending.length ? 'PARTIAL' : 'FINAL';
      const detail = '比較は確定14日 / 日次 ' + data.queries.length + '行 / ページ ' + data.pages.length +
        '行（速報を含む）/ 匿名・上位行制限あり' + (data.pending.length ? ' / 速報待ち ' + data.pending.join(',') : '');
      recordHealthSuccess_(id,{dataThrough:end,dataState:status,detail:detail});
      updateHealthSheet_(ss);
      writeLog_(log,'INFO','検索需要 ' + end + ' PT / ' + status + ' / ' + detail);
      console.log(end + ' PT / ' + status + ' / ' + detail);
      return {end:end,status:status};
    } catch (error) {
      if (!attempted) recordHealthAttempt_(id);
      recordHealthFailure_(id,error);
      updateHealthSheet_(ss);
      writeLog_(log,'ERROR','検索需要の更新失敗: ' + errorMessage_(error));
      throw error;
    }
  });
}
