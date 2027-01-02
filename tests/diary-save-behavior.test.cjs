'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../js/diary.js'), 'utf8')
  .replace(/^import[^\n]+\n/gm, '')
  .replace(/^export\s+/gm, '');

const guardSource = fs.readFileSync(path.join(__dirname, '../js/language-suggestion.js'), 'utf8')
  .replace(/\nexport \{[\s\S]*?\} from '\.\/first-view\.js';\s*$/, '\n')
  .replace(/^export\s+/gm, '');

function validateStoredDiaryInFixture() {
  return vm.runInNewContext(guardSource + '\nvalidateDiaryStore');
}

const toPlain = (value) => JSON.parse(JSON.stringify(value));

function createRuntime({ writeLock = async (_key, fn) => fn(), saveFails = false, pointsValue = '125', sharedDiary = null, week = '1', renderFirstWeek = false, exportIO } = {}) {
  const analyticsEvents = [];
  const dispatchedEvents = [];
  const toastCalls = [];
  const savedValues = [];
  let engagedCalls = 0;
  let summaryCalls = 0;

  const row = { dataset: {}, querySelector(selector) { return selector.endsWith('_points') ? pointsInput : null; } };
  const pointsInput = { value: pointsValue, closest: () => sharedDiary ? row : null, addEventListener() {} };
  const prizeSelect = { value: 'Silver reward' };
  const button = {
    tagName: 'BUTTON',
    dataset: { week },
    classList: { contains(name) { return name === 'diary-save-btn'; } },
    textContent: '保存',
    disabled: false
  };

  const context = {
    console: { log() {}, warn() {}, error() {} },
    withStorageWriteLock: writeLock,
    Date,
    CONFIGS: {
      JP: {
        lang: 'ja-JP',
        uiText: {
          toastDiarySaveSuccess: '保存しました',
          toastDiarySaveError: '保存に失敗しました',
          saveButton: '保存',
          prizeOptions: [''],
          monthNames: Array.from({ length: 12 }, (_, i) => String(i + 1))
        }
      }
    },
    STATE: {
      currentRegion: 'JP',
      diaryState: { currentYear: 2026, currentMonth: 8 },
      dom: {
        weekInputs: {
          appendChild() {},
          querySelector(selector) {
            if (selector === '#week' + week + '_points') return pointsInput;
            if (selector === '#week' + week + '_prize') return prizeSelect;
            return null;
          }
        }
      }
    },
    CONSTANTS: {
      DIARY_DATA_KEY: 'hokuhokuDiaryData',
      SAVE_CONFIRMATION_DURATION: 100,
      CLASS_ACTIVE: 'active',
      CLASS_HIDDEN: 'hidden'
    },
    ANALYTICS: {
      track(name, params) { analyticsEvents.push({ name, params }); },
      markEngaged() { engagedCalls += 1; }
    },
    UI: {
      showToast(message, type) { toastCalls.push({ message, type }); }
    },
    SHARE: {},
    validateDiaryStore: validateStoredDiaryInFixture(),
    localStorage: {
      getItem() { return exportIO ? exportIO.read() : sharedDiary?.raw ?? null; },
      setItem(key, value) {
        if (saveFails) throw new Error('storage unavailable');
        savedValues.push({ key, value });
        if (sharedDiary) sharedDiary.raw = value;
      }
    },
    document: {
      dispatchEvent(event) { dispatchedEvents.push(event); },
      createElement() { return renderFirstWeek ? row : {}; }
    },
    CustomEvent: class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
    navigator: { clipboard: { writeText: async (value) => { if (exportIO) await exportIO.write(value); } } },
    setTimeout(callback) { callback(); return 1; }
  };

  context.window = context;
  vm.createContext(context);
  vm.runInContext(`${source}\nglobalThis.__DIARY = DIARY; globalThis.__DIARY_PURE = DIARY_PURE;`, context, { filename: 'diary.js' });
  context.__DIARY.updateSummary = () => { summaryCalls += 1; };
  if (sharedDiary) {
    const weeklyData = JSON.parse(sharedDiary.raw)?.[2026]?.[8]?.[week];
    context.__DIARY.refreshWeeklyAchievement = () => {};
    context.__DIARY.isCurrentDiaryWeek = () => false;
    context.__DIARY.getWeeklyExperienceCopy = () => ({ yearBest: 'Best' });
    if (renderFirstWeek) {
      context.STATE.dom.selectedMonth = {};
      context.__DIARY.getFridays = () => [new Date(2026, 7, 7, 12)];
      context.__DIARY.renderWeekInputs();
    } else {
      context.__DIARY.setSavedWeek(row, weeklyData);
    }
  }

  return {
    analyticsEvents,
    pointsInput,
    prizeSelect,
    button,
    diary: context.__DIARY,
    context,
    pure: context.__DIARY_PURE,
    dispatchedEvents,
    get engagedCalls() { return engagedCalls; },
    get summaryCalls() { return summaryCalls; },
    savedValues,
    toastCalls
  };
}


test('incomplete browser number does not erase a saved diary entry', async () => {
  const storedDiary = JSON.stringify({ 2026: { 8: { 1: { points: '125', prize: '' } } } });
  const runtime = createRuntime({ pointsValue: '' });
  runtime.diary.loadDiaryData = () => JSON.parse(storedDiary);
  runtime.prizeSelect.value = '';
  runtime.pointsInput.validity = { badInput: true };

  await runtime.diary.handleDiarySave({ target: runtime.button });

  assert.deepEqual(runtime.savedValues, []);
  assert.deepEqual(runtime.analyticsEvents, []);
  assert.equal(runtime.summaryCalls, 0);
  assert.deepEqual(runtime.dispatchedEvents, []);
  assert.deepEqual(runtime.toastCalls.map(call => call.type), ['error']);
});

test('actually blank points clear the record; zero saves a valid record', async () => {
  const storedDiary = JSON.stringify({ 2026: { 8: { 1: { points: '125', prize: '' } } } });
  for (const pointsValue of ['', '0']) {
    const runtime = createRuntime({ pointsValue });
    runtime.diary.loadDiaryData = () => JSON.parse(storedDiary);
    runtime.prizeSelect.value = '';
    runtime.pointsInput.validity = { badInput: false };

    await runtime.diary.handleDiarySave({ target: runtime.button });

    assert.equal(runtime.savedValues.length, 1);
    assert.deepEqual(JSON.parse(runtime.savedValues[0].value), pointsValue === '' ? {} : {
      2026: { 8: { 1: { points: '0', prize: '' } } }
    });
    assert.equal(runtime.toastCalls.some(call => call.type === 'error'), false);
  }
});


function tabsWithDiary(first = { points: '42', prize: '' }) {
  const source = first == null ? {} : { 2026: { 8: { 1: first } } };
  const sharedDiary = { raw: JSON.stringify(source) };
  return {
    a: createRuntime({ sharedDiary }),
    b: createRuntime({ sharedDiary }),
    open: (week, renderFirstWeek = false) => createRuntime({ sharedDiary, week, renderFirstWeek }),
    read: () => JSON.parse(sharedDiary.raw)
  };
}

async function writeWeek(runtime, points, prize = '') {
  runtime.pointsInput.value = points;
  runtime.prizeSelect.value = prize;
  await runtime.diary.handleDiarySave({ target: runtime.button });
}

for (const {label,start,aPoints,bPoints,bPrize,bExpected} of [
  {label:'古いタブが別タブの更新を上書きしない',start:{points:'42',prize:''},aPoints:'75',bPoints:'60',bPrize:'',bExpected:{points:'60',prize:''}},
  {label:'古いタブで欄を空にしても別タブで更新した記録を消さない',start:{points:'42',prize:''},aPoints:'',bPoints:'60',bPrize:'',bExpected:{points:'60',prize:''}},
  {label:'両方で未記録だった週は先に保存した記録を保つ',start:null,aPoints:'75',bPoints:'42',bPrize:'',bExpected:{points:'42',prize:''}},
  {label:'先に消した記録を別タブの下書きで復活させない',start:{points:'42',prize:''},aPoints:'75',bPoints:'',bPrize:'',bExpected:undefined},
  {label:'別タブで景品だけ追加した記録を消さない',start:{points:'42',prize:''},aPoints:'75',bPoints:'42',bPrize:'イヤホン',bExpected:{points:'42',prize:'イヤホン'}}
]) {
  test(label, async () => {
    const { a, b, read } = tabsWithDiary(start);
    await writeWeek(b,bPoints,bPrize);
    assert.deepEqual(read()[2026]?.[8]?.[1],bExpected);
    await writeWeek(a,aPoints);
    assert.deepEqual(read()[2026]?.[8]?.[1],bExpected);
    assert.deepEqual(a.savedValues,[]);
    assert.deepEqual(a.dispatchedEvents,[]);
    assert.deepEqual(a.analyticsEvents,[]);
    assert.equal(a.summaryCalls,0);
    assert.equal(a.pointsInput.value,aPoints);
    assert.equal(a.prizeSelect.value,'');
    assert.equal(a.toastCalls.at(-1).type,'error');
  });
}

test('実際に描画した未記録の行も新規保存でき、空の初期値を既存記録と誤認しない', async () => {
  const sharedDiary = { raw: '{}' };
  const rendered = createRuntime({ sharedDiary, renderFirstWeek: true });
  await writeWeek(rendered,'0');
  assert.equal(JSON.parse(sharedDiary.raw)[2026][8][1].points,'0');
  assert.equal(rendered.savedValues.length,1);
});

test('別の週は引き続き別タブでも保存でき、同じタブで続けて訂正できる', async () => {
  const { a, open, read } = tabsWithDiary();
  const second = open('2');
  await writeWeek(second,'101','');
  await writeWeek(a,'65','');
  await writeWeek(a,'75','');
  assert.deepEqual(read(),{2026:{8:{1:{points:'75',prize:''},2:{points:'101',prize:''}}}});
  assert.equal(a.savedValues.length,2);
});

test('描画し直した画面の最初の保存は最新値を基準にし、再描画していない別タブは古いまま保護する', async () => {
  const { a,b,open,read } = tabsWithDiary();
  await writeWeek(b,'60');
  const refreshed = open('1',true);
  await writeWeek(refreshed,'80');
  await writeWeek(a,'65');
  assert.equal(refreshed.savedValues.length,1);
  assert.deepEqual(a.savedValues,[]);
  assert.equal(a.pointsInput.value,'65');
  assert.deepEqual(read()[2026][8][1],{points:'80',prize:''});
});

test('同じ最新値を確定する場合は追加書き込みなしで成功し、以後に訂正できる', async () => {
  const { a,b,read } = tabsWithDiary();
  await writeWeek(b,'19','');
  await writeWeek(a,'19','');
  assert.equal(a.toastCalls.at(-1).message,'保存しました');
  assert.deepEqual(a.savedValues,[]);
  await writeWeek(a,'23','');
  assert.deepEqual(read()[2026][8][1],{points:'23',prize:''});
  assert.equal(a.savedValues.length,1);
});

test('先頭ゼロ付きの既存記録を同じ値で確定しても二回目の変更を妨げない', async () => {
  const { a,read } = tabsWithDiary({points:'0042',prize:''});
  await writeWeek(a,'42','');
  assert.deepEqual(read()[2026][8][1],{points:'0042',prize:''});
  assert.deepEqual(a.savedValues,[]);
  await writeWeek(a,'43','');
  assert.deepEqual(read()[2026][8][1],{points:'43',prize:''});
  assert.equal(a.savedValues.length,1);
});

test('保存失敗時は成功扱いの計測・通知・UI更新を一切行わない', async () => {
  const runtime = createRuntime({ saveFails: true });

  await runtime.diary.handleDiarySave({ target: runtime.button });

  assert.deepEqual(runtime.analyticsEvents, []);
  assert.equal(runtime.engagedCalls, 0);
  assert.equal(runtime.summaryCalls, 0);
  assert.deepEqual(runtime.dispatchedEvents, []);
  assert.equal(runtime.button.textContent, '保存');
  assert.equal(runtime.button.disabled, false);
  assert.equal(runtime.toastCalls.some(call => call.message === '保存しました'), false);
  assert.equal(runtime.toastCalls.some(call => call.type === 'error'), true, '保存失敗をユーザーへ通知していません');
});

test('通常保存が成功した時だけ保存データ・計測・成功通知を一度ずつ確定する', async () => {
  const runtime = createRuntime();

  await runtime.diary.handleDiarySave({ target: runtime.button });

  assert.equal(runtime.savedValues.length, 1);
  assert.equal(runtime.savedValues[0].key, 'hokuhokuDiaryData');
  assert.deepEqual(JSON.parse(runtime.savedValues[0].value), {
    2026: { 8: { 1: { points: '125', prize: 'Silver reward' } } }
  });
  assert.deepEqual(toPlain(runtime.analyticsEvents), [{
    name: 'diary_entry_saved',
    params: { region: 'JP', entry_type: 'weekly_reward' }
  }]);
  assert.equal(runtime.engagedCalls, 1);
  assert.equal(runtime.summaryCalls, 1);
  assert.equal(runtime.dispatchedEvents.length, 1);
  assert.equal(runtime.dispatchedEvents[0].type, 'playpoint:diary-saved');
  assert.deepEqual(toPlain(runtime.dispatchedEvents[0].detail), { region: 'JP' });
  assert.equal(runtime.toastCalls.filter(call => call.message === '保存しました').length, 1);
  assert.equal(runtime.button.textContent, '保存');
  assert.equal(runtime.button.disabled, false);
});

test('サイレント保存はデータと計測を確定するが成功toast・公開イベントを出さない', async () => {
  const runtime = createRuntime();

  await runtime.diary.handleDiarySave({ target: runtime.button }, true);

  assert.equal(runtime.savedValues.length, 1);
  assert.equal(runtime.analyticsEvents.length, 1);
  assert.equal(runtime.analyticsEvents[0].name, 'diary_entry_saved');
  assert.equal(runtime.engagedCalls, 1);
  assert.equal(runtime.summaryCalls, 1);
  assert.deepEqual(runtime.dispatchedEvents, []);
  assert.equal(runtime.toastCalls.some(call => call.message === '保存しました'), false);
});


test('現在週の入力・blur・景品変更は自動保存せず変更状態だけを更新する', () => {
  const runtime = createRuntime();
  function events(element) {
    const listeners = new Map();
    element.addEventListener = (type, callback) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(callback);
    };
    return type => (listeners.get(type) || []).forEach(callback => callback({target: element}));
  }
  const inputEvent = events(runtime.pointsInput);
  const prizeEvent = events(runtime.prizeSelect);
  const edit = {};
  events(edit);
  const row = {dataset: {}, querySelector(selector) {
    return {'input[type="number"]': runtime.pointsInput, select: runtime.prizeSelect,
      '.diary-save-btn': runtime.button, '.weekly-record-edit': edit}[selector] || null;
  }};
  let dirtyCalls = 0;
  runtime.diary.getWeeklyExperienceCopy = () => ({});
  runtime.diary.setCurrentWeekRecordMode = () => {};
  runtime.diary.updateCurrentWeekDirtyState = () => { dirtyCalls += 1; };
  runtime.diary.configureCurrentWeekRecordState(row, {}, '未選択');
  runtime.pointsInput.value = '150';
  inputEvent('input');
  inputEvent('blur');
  runtime.prizeSelect.value = 'Gold reward';
  prizeEvent('change');
  assert.equal(dirtyCalls, 2, '実際に登録された変更ハンドラが動く');
  assert.deepEqual(runtime.savedValues, []);
  assert.deepEqual(runtime.analyticsEvents, []);
  assert.deepEqual(runtime.dispatchedEvents, []);
});

test('X共有ボタンは委譲クリックを通っても日記保存処理を起動しない', async () => {
  const runtime = createRuntime();
  const shareButton = {
    tagName: 'BUTTON',
    dataset: { week: '1' },
    classList: { contains(name) { return name === 'diary-x-share-btn'; } },
    textContent: '𝕏',
    disabled: false
  };

  await runtime.diary.handleDiarySave({ target: shareButton });

  assert.equal(runtime.savedValues.length, 0);
  assert.equal(runtime.analyticsEvents.length, 0);
  assert.equal(runtime.summaryCalls, 0);
  assert.equal(runtime.dispatchedEvents.length, 0);
  assert.equal(runtime.toastCalls.length, 0);
});


test('5桁以上だけ「本当に？」対象にし、4桁は通常値として扱う', () => {
  const runtime = createRuntime();
  assert.equal(runtime.pure.shouldQuestionLargePoints('9999'), false);
  assert.equal(runtime.pure.shouldQuestionLargePoints('10000'), true);
  assert.equal(runtime.pure.shouldQuestionLargePoints('99999'), true);
  assert.equal(runtime.pure.shouldQuestionLargePoints(''), false);
  assert.equal(runtime.pure.shouldQuestionLargePoints('abc'), false);
});

test('5桁のポイントも警告止まりで、そのまま記録すれば正規データとして保存する', async () => {
  const runtime = createRuntime({ pointsValue: '10000' });

  await runtime.diary.handleDiarySave({ target: runtime.button });

  assert.equal(runtime.savedValues.length, 1);
  assert.equal(JSON.parse(runtime.savedValues[0].value)[2026][8][1].points, '10000');
  assert.equal(runtime.toastCalls.some(call => call.type === 'error'), false);
});


test('年間自己ベストは既存記録を上回った時だけ成立し、初回記録は煽らない', () => {
  const runtime = createRuntime();
  const yearData = {
    1: { 1: { points: '40' }, 2: { points: '125' } },
    2: { 1: { points: '80' } }
  };

  assert.equal(runtime.pure.isNewYearBest({}, '150'), false);
  assert.equal(runtime.pure.isNewYearBest(yearData, '125'), false);
  assert.equal(runtime.pure.isNewYearBest(yearData, '124'), false);
  assert.equal(runtime.pure.isNewYearBest(yearData, '126'), true);
});

test('年間集計は月合計に加えて第1〜第5週の積み上げ値を保持する', () => {
  const runtime = createRuntime();
  const summary = toPlain(runtime.pure.summarizeYear({
    1: {
      1: { points: '10' },
      2: { points: '20' },
      5: { points: '50' }
    }
  }));

  assert.deepEqual(summary.monthlyTotals.slice(0, 2), [80, 0]);
  assert.deepEqual(summary.monthlyWeeks[0], [10, 20, 0, 0, 50]);
});

const key = 'hokuhokuDiaryData';
const recovery = 'hokuhokuDiaryDataRecoveryV1';
const existing = JSON.stringify({2026:{8:{2:{points:'0042', prize:'マウス'},3:{points:0, prize:'（景品なし）'},4:{prize:'イヤホン'}}}});
const backupText = JSON.stringify({2026:{8:{1:{points:'11', prize:'マウス'}}}});

function createGuardedStorageRuntime(raw, { failRead = false, writeLock = async (_key, fn) => fn() } = {}) {
  const writes = [], toasts = [], events = [];
  let renders = 0;
  class Storage {
    constructor() { this.data = new Map(raw === null ? [] : [[key, raw]]); }
    getItem(k) {
      if (k === key && failRead) { failRead = false; throw Error('temporary read failure'); }
      return this.data.get(k) ?? null;
    }
    setItem(k, v) { writes.push(k); this.data.set(k, v); }
  }
  const storage = new Storage();
  const points = {value:'10'};
  const prize = {value:'（景品なし）'};
  const button = {tagName:'BUTTON', classList:{contains:n=>n==='diary-save-btn'}, dataset:{week:'1'}};
  const paste = {value:backupText};
  const wrapper = {hidden:false, classList:{add(){}}, setAttribute(){}};
  const context = {
    console:{error(){}}, Storage, localStorage:storage, withStorageWriteLock:writeLock,
    STATE:{currentRegion:'JP',diaryState:{currentYear:2026,currentMonth:8},dom:{
      weekInputs:{querySelector:q=>q.endsWith('_points')?points:prize},
      diaryBackupData:paste, backupInputWrapper:wrapper
    }},
    CONFIGS:{JP:{uiText:{
      prizeOptions:['（景品なし）','マウス','イヤホン'], toastDiaryLoadError:'read-error',
      toastDiarySaveError:'save-error', toastDiarySaveSuccess:'saved', toastCopyError:'copy-error',
      importSuccess:'imported', exportSuccess:'exported', importError:'import-error'
    }}},
    CONSTANTS:{DIARY_DATA_KEY:key,CLASS_HIDDEN:'hidden'},
    UI:{showToast:(message,type)=>toasts.push([message,type])}, document:{dispatchEvent:e=>events.push(e)},
    ANALYTICS:{track:name=>events.push(name),markEngaged(){}}, CustomEvent:class {}, navigator:{}, setTimeout(){},
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(guardSource+'\n'+source+'\nglobalThis.diary=DIARY;', context, { timeout: 500 });
  const diary = context.diary;
  diary.updateSummary = () => {};
  diary.refreshWeeklyAchievement = () => {};
  diary.renderDiary = () => { renders++; };
  return {
    diary, storage, writes, toasts, events, points, paste, wrapper, get renders() { return renders; },
    save: () => diary.handleDiarySave({target:button}), restore: () => diary.executeImport(),
    read: k => storage.data.get(k) ?? null,
  };
}


for (const op of ['save','restore']) {
  test(op + ' は最初の読み込みだけ失敗しても保存済みデータや入力を保ち、再試行できる', async () => {
    const r = createGuardedStorageRuntime(existing,{failRead:true});
    await r[op]();
    assert.deepEqual(r.writes, []);
    assert.deepEqual(r.toasts, [['read-error','error']]);
    assert.deepEqual(r.events, []);
    assert.equal(r.renders, 0);
    assert.equal(r.read(key), existing);
    assert.equal(r.read(recovery), null);
    assert.equal(r.points.value,'10');
    assert.equal(r.paste.value,backupText);
    assert.equal(r.wrapper.hidden,false);
    await r[op]();
    assert.deepEqual(r.writes, [key]);
    const data = JSON.parse(r.read(key));
    assert.deepEqual(data[2026][8][2],{points:'0042',prize:'マウス'});
    assert.deepEqual(data[2026][8][3],{points:0,prize:'（景品なし）'});
    assert.deepEqual(data[2026][8][4],{prize:'イヤホン'});
    assert.equal(data[2026][8][1].points,op==='save'?'10':'11');
  });

  test(op + ' は壊れた原本と別に保管済みの復旧枠を書き換えない', async () => {
    for (const raw of ['','{broken','null','[{}]','"log"','{"2026":{"8":[]}}','{"2026":{"8":{"1":{"points":"不明"}}}}']) {
      const r = createGuardedStorageRuntime(raw);
      await r[op]();
      assert.deepEqual(r.writes, [], raw);
      assert.equal(r.read(key),raw);
      assert.equal(r.read(recovery),null);
      r.storage.data.set(recovery,'既存の別の復旧枠');
      r.toasts.length = 0;
      await r[op]();
      assert.deepEqual(r.writes, [], raw);
      assert.deepEqual(r.events, [], raw);
      assert.deepEqual(r.toasts, [['read-error','error']], raw);
      assert.equal(r.read(key),raw);
      assert.equal(r.read(recovery),'既存の別の復旧枠');
      assert.equal(r.renders,0);
      assert.equal(r.points.value,'10');
      assert.equal(r.paste.value,backupText);
    }
  });

  test(op + ' は正常な空データと過去形式の記録を保存できる', async () => {
    for (const raw of [null,'{}',existing,'{"2020":{"1":{"5":{"points":"0004","prize":null}}}}','{"2026":{"2":{"5":{"points":"40"}}}}']) {
      const r = createGuardedStorageRuntime(raw);
      await r[op]();
      assert.deepEqual(r.writes,[key],raw);
      assert.equal(r.toasts[0][0],op==='save'?'saved':'imported');
      const result = JSON.parse(r.read(key));
      assert.equal(result[2026][8][1].points,op==='save'?'10':'11');
      for (const [year, months] of Object.entries(JSON.parse(raw ?? '{}'))) {
        for (const [month, weeks] of Object.entries(months)) {
          for (const [week, entry] of Object.entries(weeks)) assert.deepEqual(result[year][month][week],entry);
        }
      }
    }
  });
}

for (const [name, raw, readError, writeError, expected] of [
  ['storage denied', null, true, false, undefined],
  ['blank stored data', '  \n ', false, false, undefined],
  ['exact recovery bytes', ' {"2026":{}}\n', false, false, ' {"2026":{}}\n'],
  ['no diary stored', null, false, false, '{}'],
  ['clipboard denied', '{}', false, true, '{}']
]) {
  test('export diary: ' + name, async () => {
    const writes = [];
    const runtime = createRuntime({ exportIO: {
      read() { if (readError) throw new Error('read denied'); return raw; },
      async write(value) { writes.push(value); if (writeError) throw new Error('write denied'); }
    } });
    await runtime.diary.exportDiary();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(writes, expected === undefined ? [] : [expected]);
    const failed = readError || writeError || expected === undefined;
    assert.equal(runtime.toastCalls.length, 1);
    assert.equal(runtime.toastCalls[0].type, failed ? 'error' : undefined);
  });
}

for (const scenario of ['add','remove','same-remote','silent','stale']) {
 test('unchanged diary refresh latest summary: '+scenario, async () => {
  const {a,b,open,read}=tabsWithDiary({points:'42',prize:''});const second=open('2');
  await writeWeek(second,'30','');if(scenario==='remove')await writeWeek(second,'','');
  if(scenario==='same-remote'||scenario==='stale')await writeWeek(b,'60','');
  let captures=[];a.diary.updateSummary=(data,summary)=>captures.push({data:toPlain(data),summary:toPlain(summary)});
  const before=read();const value=scenario==='same-remote'?'60':'42';
  a.pointsInput.value=value;a.prizeSelect.value='';await a.diary.handleDiarySave({target:a.button},scenario==='silent');
  assert.deepEqual(read(),before);assert.deepEqual(a.savedValues,[]);assert.deepEqual(a.analyticsEvents,[]);assert.deepEqual(a.dispatchedEvents,[]);
  if(scenario==='silent'||scenario==='stale')assert.equal(captures.length,0);
  else{assert.equal(captures.length,1);assert.deepEqual(captures[0].data,before);assert.equal(captures[0].summary.total,scenario==='remove'?42:scenario==='same-remote'?90:72);}
 });
}

test('calendar summaries match actual Friday rows, excluding invisible legacy entries without mutation', () => {
  const {pure} = createRuntime();
  let months = 0;
  for (let year = 2020; year <= 2100; year++) {
    const data = {};
    const totals = [];
    const expectedWeeks = [];
    for (let month = 1; month <= 12; month++) {
      // Independent UTC calendar count, no reliance on the implementation's local loop.
      const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const first = (5 - new Date(Date.UTC(year, month-1, 1)).getUTCDay() + 7) % 7 + 1;
      const count = 1 + Math.floor((days-first)/7);
      const entries = {1:{points:'0'}, 2:{points:'20'}, 3:{points:''}, 4:{points:'25'}, 5:{points:'40'}, '05':{points:'9999'}, 6:{points:'9998'}};
      data[month] = entries;
      const actual = toPlain(pure.monthPointEntries(entries, year, month));
      const wanted = [[0,0],[1,20],[3,25],...(count === 5 ? [[4,40]] : [])];
      assert.deepEqual(actual, wanted, `${year}-${month}`);
      assert.equal(pure.getFridays(year, month).length, count);
      totals.push(count === 5 ? 85 : 45);
      expectedWeeks.push(count === 5 ? 4 : 3);
      months++;
    }
    data['01'] = {1:{points:'99999'}};
    const before = JSON.stringify(data);
    const summary = toPlain(pure.summarizeYear(data, year));
    assert.deepEqual(summary.monthlyTotals, totals);
    assert.equal(summary.total, totals.reduce((a,b)=>a+b,0));
    assert.equal(summary.recordedWeeks, expectedWeeks.reduce((a,b)=>a+b,0));
    assert.equal(summary.average, summary.total / summary.recordedWeeks);
    assert.equal(pure.isNewYearBest(data, '41', year), true);
    assert.equal(pure.isNewYearBest(data, '40', year), false);
    assert.equal(JSON.stringify(data), before);
  }
  assert.equal(months, 972);
});


test('unchanged save refresh uses calendar-aware summary after independent retention fix', async () => {
 const initial={2026:{8:{1:{points:'42',prize:''},5:{points:'5000',prize:'legacy'}}}};
 const sharedDiary={raw:JSON.stringify(initial)};
 const r=createRuntime({sharedDiary});
 const summary=[];r.diary.updateSummary=(data,yearly)=>summary.push(toPlain(yearly));
 r.pointsInput.value='42';r.prizeSelect.value='';
 await r.diary.handleDiarySave({target:r.button});
 assert.equal(summary.length,1);assert.equal(summary[0].total,42);
 assert.equal(summary[0].recordedWeeks,1);assert.equal(sharedDiary.raw,JSON.stringify(initial));
 assert.deepEqual(r.savedValues,[]);assert.deepEqual(r.analyticsEvents,[]);assert.deepEqual(r.dispatchedEvents,[]);
});


test('restore refuses duplicate accepted diary keys without losing saved or pasted data', async () => {
  const cases = [
    '{"2026":{"8":{"1":{"points":"1"}}},"2026":{"8":{"2":{"points":"2"}}}}',
    '{"2026":{"8":{"1":{"points":"1"}},"08":{"2":{"points":"2"}}}}',
    '{"2026":{"8":{"1":{"points":"1"},"01":{"points":"2"}}}}',
    '{"2026":{"8":{"1":{"points":"1","points":"2"}}}}',
    '{"2026":{"8":{"1":{"points":"1","\\u0070oints":"2"}}}}',
    '{"2026":{"8":{"1":{"prize":"x","prize":"y"}}}}'
  ];
  for(const raw of cases){const r=createGuardedStorageRuntime(existing);r.paste.value=raw;await r.restore();assert.equal(r.read(key),existing,raw);assert.deepEqual(r.writes,[],raw);assert.equal(r.paste.value,raw);assert.deepEqual(r.toasts,[['import-error','error']],raw);}
  const r=createGuardedStorageRuntime(existing);r.paste.value='{"metadata":{"a":1,"a":2},"2026":{"08":{"01":{"points":"11"}}}}';await r.restore();assert.equal(JSON.parse(r.read(key))[2026][8][1].points,'11');assert.equal(r.paste.value,'');
});


test('selected month preserves uncommitted rows without changing clean refresh or other month navigation', () => {
  for (const entry of [
    { saved:'', value:'', savedPrize:'', prize:'', dirty:false },
    { saved:'125', value:'125', savedPrize:'Silver', prize:'Silver', dirty:false },
    { saved:'', value:'137', savedPrize:'', prize:'', dirty:true },
    { saved:'', value:'0', savedPrize:'', prize:'', dirty:true },
    { saved:'', value:'', savedPrize:'', prize:'Silver', dirty:true },
    { saved:'125', value:'', savedPrize:'Silver', prize:'Silver', dirty:true },
    { saved:'', value:'', savedPrize:'', prize:'', badInput:true, dirty:true }
  ]) {
    for (let month=1; month<=12; month++) {
      const r=createRuntime();
      const {context,diary}=r;
      const buttons=[];
      const field={value:entry.value, validity:{badInput:!!entry.badInput}};
      const prize={value:entry.prize, options:[{value:''}]};
      const row={dataset:{savedPoints:entry.saved,savedPrize:entry.savedPrize},querySelector(selector){return selector==='input[type="number"]'?field:selector==='select'?prize:null;}};
      context.STATE.diaryState.currentMonth=month;
      context.STATE.dom.weekInputs.querySelectorAll=selector=>selector==='.week-row'?[row]:[];
      context.STATE.dom.monthSelector={innerHTML:'',appendChild(b){buttons.push(b)}};
      context.document.createElement=()=>({dataset:{},classList:{add(){}},addEventListener(name,cb){if(name==='click')this.click=cb;}});
      let redraw=0;
      diary.renderDiary=()=>{redraw++;};
      diary.renderMonthSelector();
      buttons[month-1].click();
      buttons[month-1].click();
      assert.equal(redraw,entry.dirty?0:2);
      assert.equal(context.STATE.diaryState.currentMonth,month);
      const other=month===12?1:month+1;
      buttons[other-1].click();
      assert.equal(redraw,entry.dirty?1:3);
      assert.equal(context.STATE.diaryState.currentMonth,other);
      assert.deepEqual(r.savedValues,[]);
    }
  }
});

test('月・年の往復でも週ごとの未確定入力と保存開始時の比較基準が保たれる', async () => {
  const shared = { raw: JSON.stringify({ 2027: { 1: { 1: { points: '42', prize: '' } } } }) };
  const r = createRuntime({ sharedDiary: shared });
  const { context, diary } = r;
  const dom = context.STATE.dom;
  const rows = [];
  dom.diaryMode = { hidden: false };
  dom.currentYear = {}; dom.selectedMonth = {};
  dom.weekInputs = {
    set innerHTML(_) { rows.length = 0; },
    appendChild(row) { rows.push(row); },
    querySelectorAll() { return rows; },
    querySelector(selector) { return rows.map(row => row.querySelector(selector)).find(Boolean); }
  };
  r.pure.currentWeek = () => ({ year: 2027, month: 1, week: 1 });
  diary.ensureWeeklyExperienceStyle = diary.renderMonthSelector = diary.bindCalendarSync = () => {};
  diary.decorateExplicitCurrentWeek = (row, week) => {
    if (diary.isCurrentDiaryWeek(week)) row.classList.add('is-weekly-current');
  };
  diary.renderWeeklyAchievement = () => {};
  diary.getWeeklyExperienceCopy = () => ({});
  context.document.createElement = () => {
    const classes = new Set();
    const row = { dataset: {}, classList: { add: (...names) => names.forEach(n => classes.add(n)), contains: n => classes.has(n) },
      set innerHTML(html) {
        const week = this.week = html.match(/data-week="(\d+)"/)[1];
        this.button = {tagName:'BUTTON', dataset:{week}, classList:{contains:n=>n==='diary-save-btn'}};
        this.field = {value:html.match(/id="week\d+_points"[^>]* value="([^"]*)"/)[1], validity:{}, closest:()=>this, addEventListener(){}};
        this.select = {value:'', options:[{value:''}]};
      },
      querySelector(selector) {
        if (selector === 'input[type="number"]' || selector === '#week' + this.week + '_points') return this.field;
        if (selector === 'select' || selector === '#week' + this.week + '_prize') return this.select;
        return selector === '.diary-save-btn' ? this.button : null;
      }
    };
    return row;
  };
  function view(year, month) { Object.assign(context.STATE.diaryState, {currentYear:year,currentMonth:month}); diary.renderDiary(); }
  view(2027,1);
  const jan = rows[0], partial = rows[1], clean = rows[2];
  jan.field.value='137';
  partial.field.value=''; partial.field.validity.badInput=true; // number入力中の '-' は.valueでは表せない。
  view(2027,2); const feb = rows[0]; feb.field.value='0';
  view(2026,2); assert.equal(rows[0].field.value,'');
  rows[0].select.value='景品';
  view(2027,2); assert.equal(rows[0],feb); assert.equal(rows[0].field.value,'0');
  view(2027,1);
  assert.equal(rows[0],jan); assert.equal(jan.field.value,'137');
  assert.equal(rows[1],partial); assert.equal(partial.field.validity.badInput,true);
  assert.notEqual(rows[2],clean,'変更していない週は最新の保存内容から描画');
  assert.deepEqual(r.savedValues,[]); assert.equal(JSON.parse(shared.raw)[2027][1][1].points,'42');
  view(2026,2); assert.equal(rows[0].select.value,'景品');
  shared.raw=JSON.stringify({2027:{1:{1:{points:'99',prize:''}}}}); // 別タブで更新
  view(2027,1);
  await diary.handleDiarySave({target:jan.button});
  assert.equal(JSON.parse(shared.raw)[2027][1][1].points,'99');
  assert.equal(jan.field.value,'137'); assert.equal(r.toastCalls.at(-1).type,'error');
  assert.deepEqual(r.savedValues,[]);
  view(2027,2);
  await diary.handleDiarySave({target:feb.button});
  assert.equal(JSON.parse(shared.raw)[2027][2][1].points,'0');
  view(2027,1); view(2027,2);
  assert.notEqual(rows[0],feb,'確定後は退避せず、保存した0を再描画');
  assert.equal(rows[0].field.value,'0');
});

test('復元は実在する第5金曜だけを受け付け、混在した不正な記録は1件も書き込まない', async () => {
  const r=createGuardedStorageRuntime(existing);
  let allowed=0, denied=0;
  const check = async (obj, valid) => {
    const raw=JSON.stringify(obj); r.storage.data.set(key,existing);
    r.writes.length=r.toasts.length=0; r.paste.value=raw;
    await r.restore();
    assert.equal(r.paste.value, valid ? '' : raw);
    assert.deepEqual(r.writes,valid ? [key] : []);
    assert.deepEqual(r.toasts,valid ? [['imported',undefined]] : [['import-error','error']]);
    if (!valid) assert.equal(r.read(key),existing);
  };
  for (let year=2020;year<=2100;year++) for (let month=1;month<=12;month++) {
    const lastDay=new Date(Date.UTC(year,month,0));
    const fifth=new Date(Date.UTC(year,month-1,1));
    while(fifth.getUTCDay()!==5) fifth.setUTCDate(fifth.getUTCDate()+1);
    const valid=fifth.getUTCDate()+28<=lastDay.getUTCDate();
    await check({[year]:{[month]:{5:{points:'137'}}}},valid);
    if(valid) allowed++; else denied++;
  }
  assert.deepEqual([allowed,denied],[339,633]);
  const good={1:{points:'20'}};
  for (const data of [
    {2027:{1:good,13:good}}, {2027:{1:good,2:[]}}, {2027:{1:good},2101:{1:good}},
    {2027:{1:{...good,2:{points:'3',prize:[]}}}}, {2027:{1:{...good,2:{points:[3]}}}},
    {2027:{1:{...good,2:{points:'3',unsupported:'other'}}}}
  ]) await check(data,false);
  assert.equal(r.read(recovery),null);
});

test('異なる地域の「景品なし」は未選択扱い。実在の景品、0pt、過去データの原文は保つ', async () => {
  const sentinels={JP:'（景品なし）',US:'No Prize',KR:'경품 없음',TW:'無獎品',HK:'無獎賞',IN:'No prize'};
  const shared={raw:'{}'}, r=createRuntime({sharedDiary:shared});
  for (const [region,none] of Object.entries(sentinels)) {
    r.context.CONFIGS[region]={lang:'en',uiText:{prizeOptions:[none,'景品'],saveButton:'Save',toastDiarySaveSuccess:'saved'}};
  }
  for (const [locale,none] of Object.entries(sentinels)) {
    r.context.STATE.currentRegion=locale;
    for (const original of Object.values(sentinels)) {
      const row=r.pointsInput.closest('.week-row');
      r.diary.setSavedWeek(row,{points:'',prize:original});
      assert.equal(row.dataset.savedPrize,undefined);
      const data={points:'0',prize:original}; shared.raw=JSON.stringify({2026:{8:{1:data}}});
      r.diary.setSavedWeek(row,data); assert.equal(row.dataset.savedPrize,none);
      const before=shared.raw;
      await writeWeek(r,'0',none);
      assert.equal(shared.raw,before);
      assert.equal(r.pure.hasMeaningfulEntry({ points:'', prize:original }, none), false);
      assert.equal(r.pure.hasMeaningfulEntry({ points:'', prize:'景品' }, none), true);
    }
  }
  assert.deepEqual(r.savedValues,[]);
});

test('復元欄は閉じる・再表示で貼付原文を保持し、復元成功後だけ空にする', async () => {
  const r = createGuardedStorageRuntime(existing);
  const classes = new Set();
  r.wrapper.classList = {
    contains: key => classes.has(key),
    toggle: (key, on) => on ? classes.add(key) : classes.delete(key),
    add: key => classes.add(key)
  };
  let focus = 0;
  r.paste.focus = () => { focus++; };
  function closeAndOpen() {
    const before = r.paste.value, stored = r.read(key), writes = r.writes.length, oldFocus = focus;
    r.diary.toggleImportArea();
    assert.equal(r.wrapper.hidden, true);
    assert.equal(r.paste.value, before);
    assert.equal(focus, oldFocus);
    r.diary.toggleImportArea();
    assert.equal(r.wrapper.hidden, false);
    assert.equal(r.paste.value, before);
    assert.equal(focus, oldFocus + 1);
    assert.equal(r.read(key), stored);
    assert.equal(r.writes.length, writes);
  }
  r.paste.value = '  {"途中":  ';
  closeAndOpen(); // 未実行のキャンセルも原文を保つ
  const bad = '  {"2027":{"2":{"1":{"points":"20"},"5":{"points":"137"}}}}  ';
  r.paste.value = bad;
  await r.restore();
  assert.deepEqual(r.toasts.at(-1), ['import-error','error']);
  closeAndOpen();
  assert.equal(r.paste.value, bad);
  r.paste.value = backupText;
  closeAndOpen();
  await r.restore();
  assert.equal(r.wrapper.hidden, true);
  assert.equal(r.paste.value, '');
  assert.equal(JSON.parse(r.read(key))[2026][8][1].points, '11');
  r.diary.toggleImportArea();
  assert.equal(r.wrapper.hidden, false);
  assert.equal(r.paste.value, '', '成功済みの原文を復活させない');
});

test('別の週を編集中に金曜をまたいでも、保存済みの前週を編集でき、他の下書きを変えない', () => {
  for (const focusInHiddenPanel of [false, true]) {
    const shared={raw:JSON.stringify({2027:{1:{1:{points:'11',prize:''},2:{points:'10',prize:''}}}})};
    const r=createRuntime({sharedDiary:shared});
    const before=shared.raw, doc=r.context.document;
    function week(current, value, saved) {
      const css=new Set(current?['is-weekly-current']:['is-weekly-compact','is-weekly-expanded']);
      const field={value,disabled:current,validity:{},focus(){doc.activeElement=field;}};
      const prize={value:'',disabled:current,options:[{value:''}]}, save={hidden:current,textContent:'保存'};
      const edit={}, state={hidden:!current,contains:el=>el===edit};
      return {dataset:{savedPoints:saved,savedPrize:'',...(current?{recordMode:'saved'}:{})},ownerDocument:doc,
        classList:{contains:k=>css.has(k),add:(...keys)=>keys.forEach(k=>css.add(k)),remove:(...keys)=>keys.forEach(k=>css.delete(k))},
        querySelector:k=>({'input[type="number"]':field,select:prize,'.diary-save-btn':save,'.weekly-record-state':state}[k]||null),
        field,prize,save,state,edit};
    }
    const previous=week(true,'11','11'), draft=week(false,'22','10');
    doc.activeElement=focusInHiddenPanel?previous.edit:draft.field;
    r.context.STATE.dom.weekInputs={querySelectorAll:()=>[previous,draft]};
    vm.runInContext('renderedCalendarWeek=syncedCalendarWeek={year:2027,month:1,week:1};',r.context);
    r.pure.currentWeek=()=>({year:2027,month:1,week:2});
    assert.equal(r.diary.syncCalendarWeek(),true);
    assert.equal(previous.classList.contains('is-weekly-expanded'),true);
    assert.equal(previous.state.hidden,true);
    assert.equal(previous.field.disabled,false);
    assert.equal(previous.prize.disabled,false);
    assert.equal(previous.save.hidden,false);
    assert.equal(previous.field.value,'11');
    assert.equal(draft.field.value,'22');
    assert.equal(doc.activeElement,focusInHiddenPanel?previous.field:draft.field);
    assert.equal(shared.raw,before);
    assert.deepEqual(r.savedValues,[]);
  }
});

function pausedDiaryWrites() {
  const waiting = [];
  return {
    waiting,
    lock(key, change) { return new Promise((resolve, reject) => waiting.push({
      key, run() { try { resolve(change()); } catch (error) { reject(error); } }, reject
    })); }
  };
}

test('同じ日記ロックで別週を再読して併合し、同じ週への競合は後の入力を残す', async () => {
  for (const sameWeek of [false, true]) {
    const gate = pausedDiaryWrites(), shared = { raw: '{}' };
    const a = createRuntime({ sharedDiary: shared, writeLock: gate.lock, week: '1' });
    const b = createRuntime({ sharedDiary: shared, writeLock: gate.lock, week: sameWeek ? '1' : '2' });
    const first = writeWeek(a, '10'), second = writeWeek(b, '20');
    assert.deepEqual(gate.waiting.map(req => req.key), [key, key]);
    assert.equal(shared.raw, '{}'); assert.equal(a.analyticsEvents.length + b.analyticsEvents.length, 0);
    for (const request of gate.waiting) request.run();
    await Promise.all([first, second]);
    assert.deepEqual(JSON.parse(shared.raw)[2026][8], sameWeek
      ? {1:{points:'10',prize:''}} : {1:{points:'10',prize:''},2:{points:'20',prize:''}});
    assert.equal(b.pointsInput.value, '20');
    assert.equal(b.savedValues.length, sameWeek ? 0 : 1);
    if (sameWeek) assert.equal(b.toastCalls.at(-1).type, 'error');
  }
});

test('待機中の二重確定・入力変更・月移動は別の値や週を確定しない', async () => {
  for (const action of ['duplicate', 'edit', 'month', 'resubmit']) {
    const gate = pausedDiaryWrites(), shared = {raw:'{}'};
    const a = createRuntime({sharedDiary:shared, writeLock:gate.lock});
    const first=writeWeek(a,'10');
    let second;
    if(action==='duplicate') second=writeWeek(a,'10');
    else if(action==='month') a.context.STATE.diaryState.currentMonth = 9;
    else if(action==='resubmit') second=writeWeek(a,'11');
    else a.pointsInput.value='11';
    assert.equal(gate.waiting.length, action==='resubmit' ? 2 : 1);
    for(const request of gate.waiting) request.run();
    await Promise.all([first, second]);
    assert.equal(a.savedValues.length, ['duplicate','resubmit'].includes(action) ? 1 : 0);
    if(a.savedValues.length) assert.equal(JSON.parse(shared.raw)[2026][8][1].points, action==='resubmit'?'11':'10');
    else assert.equal(shared.raw,'{}');
  }
});

test('ロック取得拒否では保存成功・データ更新・入力消去をしない', async () => {
  const denied = async () => { throw Error('storage coordination unavailable'); };
  const d = createRuntime({sharedDiary:{raw:'{}'}, writeLock:denied});
  await writeWeek(d,'123'); assert.equal(d.pointsInput.value,'123');
  assert.equal(d.savedValues.length+d.analyticsEvents.length+d.dispatchedEvents.length,0);
  assert.equal(d.toastCalls.at(-1).type,'error');
  const r = createGuardedStorageRuntime(existing,{writeLock:denied});
  await r.restore(); assert.equal(r.read(key),existing); assert.equal(r.paste.value,backupText);
  assert.equal(r.wrapper.hidden,false); assert.equal(r.renders,0); assert.deepEqual(r.writes,[]);
  assert.deepEqual(r.toasts,[['import-error','error']]);
});

test('削除と復元も同じロックを使い、取得前の別週を消さず復元仕様は従来通り', async () => {
  const gate=pausedDiaryWrites(), r=createGuardedStorageRuntime(existing,{writeLock:gate.lock});
  const ready = r.restore(), duplicate=r.restore();
  assert.equal(gate.waiting.length,1); assert.equal(gate.waiting[0].key,key);
  const updated=JSON.parse(existing); updated[2026][8][1]={points:'999',prize:'同じ週'};
  updated[2027]={1:{1:{points:'77',prize:'別の年'}}};r.storage.data.set(key,JSON.stringify(updated));
  gate.waiting[0].run();await Promise.all([ready,duplicate]);
  const final=JSON.parse(r.read(key)); assert.equal(final[2026][8][1].points,'11'); assert.deepEqual(final[2027],updated[2027]);
  assert.deepEqual(r.writes,[key]);assert.equal(r.paste.value,'');
  const shared={raw:JSON.stringify({2026:{8:{1:{points:'5',prize:''}}}})};
  const d=createRuntime({sharedDiary:shared,writeLock:gate.lock});
  const deleting=writeWeek(d,'');
  assert.equal(gate.waiting[1].key,key);const latest=JSON.parse(shared.raw);latest[2026][8][2]={points:'8',prize:''};shared.raw=JSON.stringify(latest);
  gate.waiting[1].run();await deleting;assert.deepEqual(JSON.parse(shared.raw)[2026][8],{2:{points:'8',prize:''}});
});

test('復元待機中に貼付原文を変更・パネルを閉じたら旧操作は書き込まない', async () => {
  for (const cancel of ['edit','close']) {
    const gate=pausedDiaryWrites(),r=createGuardedStorageRuntime(existing,{writeLock:gate.lock});
    const operation=r.restore();
    if(cancel==='edit') r.paste.value='新しく入力中';else r.wrapper.hidden=true;
    gate.waiting[0].run();await operation;
    assert.deepEqual(r.writes,[]);assert.equal(r.read(key),existing);assert.equal(r.renders,0);
    assert.equal(r.paste.value,cancel==='edit'?'新しく入力中':backupText);
  }
});


test('復元待機中に一度閉じて同じ原文を開き直しても再確定までは書き込まない', async () => {
  const gate=pausedDiaryWrites(),r=createGuardedStorageRuntime(existing,{writeLock:gate.lock});
  let hiddenClass=false;
  r.wrapper.classList={contains:()=>hiddenClass,toggle:(_name,next)=>{hiddenClass=next;},add:()=>{hiddenClass=true;}};
  r.paste.focus=()=>{};
  const pending=r.restore();
  r.diary.toggleImportArea();assert.equal(r.wrapper.hidden,true);
  r.diary.toggleImportArea();assert.equal(r.wrapper.hidden,false);
  gate.waiting[0].run();await pending;
  assert.equal(r.read(key),existing);assert.deepEqual(r.writes,[]);assert.equal(r.paste.value,backupText);
  const explicit=r.restore();gate.waiting[1].run();await explicit;
  assert.deepEqual(r.writes,[key]);assert.equal(r.paste.value,'');
});


test('取消済みの待機操作が後から拒否されても旧操作のエラーを表示しない', async () => {
  const gate=pausedDiaryWrites(),r=createGuardedStorageRuntime(existing,{writeLock:gate.lock});
  const operation=r.restore();r.wrapper.hidden=true;gate.waiting[0].reject(Error('cancelled timeout'));await operation;
  assert.deepEqual(r.writes,[]);assert.deepEqual(r.toasts,[]);assert.equal(r.paste.value,backupText);
  const g=pausedDiaryWrites(),d=createRuntime({sharedDiary:{raw:'{}'},writeLock:g.lock});
  const first=writeWeek(d,'10'),second=writeWeek(d,'11');
  g.waiting[0].reject(Error('old timeout'));g.waiting[1].run();await Promise.all([first,second]);
  assert.equal(d.toastCalls.some(t=>t.type==='error'),false);assert.equal(d.savedValues.length,1);
});
