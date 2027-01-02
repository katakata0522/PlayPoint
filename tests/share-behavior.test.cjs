'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { CALC_PURE } = require('../js/calculator-core.js');

const root = path.resolve(__dirname, '..');

function createSelect(values, current = values[0], labels = {}) {
  const options = values.map(value => ({
    value: String(value),
    dataset: labels[value] ? { statusLabel: labels[value] } : {}
  }));
  const selectedIndex = Math.max(0, values.findIndex(value => String(value) === String(current)));
  return {
    value: String(current),
    options,
    selectedIndex
  };
}

function loadShare({ search = '', href = 'https://playpoint-sim.com/?utm_source=test#result', pathname = new URL(href).pathname, dom = {}, sessionStorage, document } = {}) {
  const calls = [];
  const STATE = { dom, currentRegion: 'JP' };
  const CALC = {
    getValidNumberInput(element, min, max = Infinity) {
      if (!element || element.validity?.valid === false) return null;
      const value = Number(element.value);
      return Number.isFinite(value) && value >= min && value <= max ? value : null;
    },
    getValidMoneyInput(element, min) { return CALC_PURE.parseDecimalInput(element?.value) === null ? null : this.getValidNumberInput(element, min); },
    updateReverseBaseRate() { calls.push('updateReverseBaseRate'); },
    reverseCalculate() { calls.push('reverseCalculate'); },
    updateBaseRateAndTarget() { calls.push('updateBaseRateAndTarget'); },
    updateNeededPointsConstraint() { calls.push('updateNeededPointsConstraint'); },
    calculate() { calls.push('calculate'); }
  };
  const UI = {
    switchMode(mode) { calls.push(['switchMode', mode]); },
    displayResult(target, content, isError) { calls.push(['displayResult', content, isError]); }
  };
  const CONSTANTS = { MODE_MAIN: 'main', MODE_REVERSE: 'reverse' };
  const window = {
    location: { search, href, pathname },
    __TEST_ENV__: true,
    PP_APP: {}
  };
  if (sessionStorage !== undefined) window.sessionStorage = sessionStorage;

  const source = fs.readFileSync(path.join(root, 'js', 'share.js'), 'utf8')
    .replace(/^import\s+.*$/gm, '')
    .replace(/^export\s+/gm, '')
    .concat('\n;globalThis.__testShare = SHARE;');
  const context = {
    CALC_PURE,
    CONFIGS: Object.fromEntries(Object.entries(require('../js/region-rules.js').REGION_RULES).map(([key, rule]) => [key, { ...rule, tierIdsByLabel:Object.fromEntries(rule.tiers.map(t => [t.label,t.id])), uiText: {errorEligibleAmount: 'eligible-error', errorInput: 'main-error', errorInputReverse: 'reverse-error', errorNeededPoints: 'points-error', errorPromotionRate: 'rate-error-{max}'} }])),
    STATE,
    CONSTANTS,
    CALC,
    UI,
    window,
    URL,
    URLSearchParams,
    console
  };
  if (document !== undefined) context.document = document;
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'share.js' });

  return { SHARE: context.__testShare, STATE, CALC, UI, calls, window };
}

test('main share URL serializes the current calculator state and removes unrelated query/hash state', () => {
  const dom = {
    neededPoints: { value: '1728' },
    multiplier: { value: '3' },
    currentStatus: createSelect([1, 1.25, 1.5, 1.75, 2], 1.5),
    targetStatus: createSelect([1000, 4000], 4000, { 1000: 'Gold', 4000: 'Platinum' })
  };
  dom.targetStatus.selectedIndex = 1;
  const { SHARE } = loadShare({ dom });

  const url = new URL(SHARE.buildMainShareUrl());

  assert.equal(url.origin + url.pathname, 'https://playpoint-sim.com/');
  assert.equal(url.hash, '');
  assert.deepEqual(
    Object.fromEntries(url.searchParams.entries()),
    {
      mode: 'main',
      status: '1.5',
      target: 'platinum',
      points: '1728',
      multiplier: '3'
    }
  );
});

test('手入力した通常獲得率と達成済みの0ptを共有先でも復元する', () => {
  const dom = {
    currentStatus: createSelect([1]), targetStatus: createSelect([250], 250, { 250: 'Silver' }),
    neededPoints: { value: '0', max: '250' }, baseRate: { value: '2.5' }, multiplier: { value: '1' }
  };
  const { SHARE } = loadShare({ dom });
  const url = new URL(SHARE.buildMainShareUrl());
  dom.baseRate.value = '1';
  dom.neededPoints.value = '';
  const restored = loadShare({ search: url.search, dom });
  restored.SHARE.applyFromUrl();
  assert.equal(restored.calls.at(-1), 'calculate', '0ptは未入力ではない');
  assert.equal(dom.baseRate.value, '2.5');
  assert.equal(dom.neededPoints.value, '0');
  dom.baseRate.value = '1';
  dom.neededPoints.value = '125';
  loadShare({ search: '?mode=main&points=&baseRate=999', dom }).SHARE.applyFromUrl();
  assert.equal(dom.baseRate.value, '1');
  assert.equal(dom.neededPoints.value, '125');
});

test('逆算の共有でも変更した獲得率と税抜対象額を一緒に復元する', () => {
  const dom = {
    reverseStatus: createSelect([1]), amountYen: { value: '5000' }, reverseEligibleAmount: { value: '4000' },
    reverseBaseRate: { value: '2.5' }, reverseMultiplier: { value: '1' }
  };
  const url = new URL(loadShare({ dom }).SHARE.buildReverseShareUrl());
  dom.reverseBaseRate.value = '1';
  dom.reverseEligibleAmount.value = '';
  loadShare({ search: url.search, dom }).SHARE.applyFromUrl();
  assert.equal(dom.reverseBaseRate.value, '2.5');
  assert.equal(dom.reverseEligibleAmount.value, '4000');
});

test('main share URL hydration restores only validated values and runs the normal calculator flow', () => {
  const dom = {
    currentStatus: createSelect([1, 1.25, 1.5, 1.75, 2], 1),
    targetStatus: createSelect([1000, 4000], 1000, { 1000: 'Gold', 4000: 'Platinum' }),
    neededPoints: { value: '1', max: '4000' },
    multiplier: { value: '1' }
  };
  const { SHARE, calls } = loadShare({
    search: '?mode=main&status=1.5&target=platinum&points=1728&multiplier=3',
    dom
  });

  SHARE.applyFromUrl();

  assert.equal(dom.currentStatus.value, '1.5');
  assert.equal(dom.targetStatus.selectedIndex, 1);
  assert.equal(dom.neededPoints.value, '1728');
  assert.equal(dom.multiplier.value, '3');
  assert.deepEqual(calls, [
    'updateBaseRateAndTarget',
    'updateNeededPointsConstraint',
    ['switchMode', 'main'],
    'calculate'
  ]);
});

test('share URL hydration rejects unsupported status and out-of-range numeric values', () => {
  const dom = {
    currentStatus: createSelect([1, 1.25, 1.5, 1.75, 2], 1.25),
    targetStatus: createSelect([1000, 4000], 1000, { 1000: 'Gold', 4000: 'Platinum' }),
    neededPoints: { value: '250', max: '4000' },
    multiplier: { value: '2' }
  };
  const { SHARE, calls } = loadShare({
    search: '?mode=main&status=9&target=unknown&points=999999&multiplier=99',
    dom
  });

  SHARE.applyFromUrl();

  assert.equal(dom.currentStatus.value, '');
  assert.equal(dom.targetStatus.selectedIndex, -1);
  assert.equal(dom.neededPoints.value, '');
  assert.equal(dom.multiplier.value, '99', '不正な明示値を有効な既定値に置換しない');
  assert.deepEqual(calls, [
    'updateBaseRateAndTarget',
    'updateNeededPointsConstraint',
    ['switchMode', 'main'],
    ['displayResult', 'rate-error-15', true]
  ]);
});

test('日本の特別獲得率15は両モードの共有URLから復元し、上限を超える値は引き継がない', () => {
  for (const mode of ['main', 'reverse']) {
    for (const rate of [15, 15.1]) {
      const field = { value: '1' };
      const dom = { [mode === 'main' ? 'multiplier' : 'reverseMultiplier']: field };
      const { SHARE } = loadShare({ search: `?mode=${mode}&multiplier=${rate}`, dom });
      SHARE.applyFromUrl();
      assert.equal(field.value, rate === 15 ? '15' : '1');
    }
  }
});

test('reverse share URL hydration validates status, amount and multiplier before calculating', () => {
  const dom = {
    reverseStatus: createSelect([1, 1.25, 1.5, 1.75, 2], 1),
    amountYen: { value: '0' },
    reverseMultiplier: { value: '1' }
  };
  const { SHARE, calls } = loadShare({
    search: '?mode=reverse&status=1.75&amount=12000&multiplier=4',
    dom
  });

  SHARE.applyFromUrl();

  assert.equal(dom.reverseStatus.value, '1.75');
  assert.equal(dom.amountYen.value, '12000');
  assert.equal(dom.reverseMultiplier.value, '4');
  assert.deepEqual(calls, [
    'updateReverseBaseRate',
    ['switchMode', 'reverse'],
    'reverseCalculate'
  ]);
});

test('対象額を共有URLへ保存し、復元・省略・不正値の扱いを確認する', () => {
  const dom = {
    reverseStatus: createSelect([1, 1.25], 1),
    amountYen: { value: '1000' }, reverseMultiplier: { value: '1' },
    reverseEligibleAmount: { value: '909' }
  };
  const { SHARE } = loadShare({ dom });
  assert.equal(new URL(SHARE.buildReverseShareUrl()).searchParams.get('eligible'), '909');
  dom.reverseEligibleAmount.value = '';
  assert.equal(new URL(SHARE.buildReverseShareUrl()).searchParams.has('eligible'), false);
  dom.reverseEligibleAmount.value = '1001';
  assert.equal(SHARE.buildReverseShareUrl(), '');
  for (const [param, expected, invalid] of [['909', '909', false], ['0', '0', false], ['1000', '1000', false], ['', '', false], ['-1', '-1', true], ['1001', '1001', true], ['NaN', '', true], ['Infinity', '', true]]) {
    dom.reverseEligibleAmount.value = '123';
    const settings = { open: false };
    dom.reverseEligibleAmount.closest = () => settings;
    const ctx = loadShare({ search: '?mode=reverse&amount=1000&status=1&multiplier=1&eligible=' + param, dom });
    ctx.SHARE.applyFromUrl();
    assert.equal(dom.reverseEligibleAmount.value, expected);
    assert.equal(settings.open, param !== '');
    assert.equal(ctx.calls.includes('reverseCalculate'), !invalid);
    if (invalid) assert.deepEqual(ctx.calls.at(-1), ['displayResult', 'eligible-error', true]);
  }
  dom.reverseEligibleAmount.value = '909';
  loadShare({ search: '?mode=reverse&amount=1000&status=1&multiplier=1', dom }).SHARE.applyFromUrl();
  assert.equal(dom.reverseEligibleAmount.value, '', '従来URLは対象額を持ち越さない');
});

test('クリーンURL遷移時はsessionStorageの一時プリセットから計算を復元して即時削除する', () => {
  const store = new Map();
  const sessionStorage = {
    getItem(key) { return store.has(key) ? store.get(key) : null; },
    setItem(key, value) { store.set(key, String(value)); },
    removeItem(key) { store.delete(key); }
  };
  const createDom = () => ({
    currentStatus: createSelect([1, 1.25, 1.5, 1.75, 2], 1),
    targetStatus: createSelect([1000, 4000], 1000, { 1000: 'Gold', 4000: 'Platinum' }),
    neededPoints: { value: '', max: '1000000' },
    multiplier: { value: '1' },
    baseRate: { value: '1' },
    reverseStatus: createSelect([1, 1.25, 1.5, 1.75, 2], 1),
    amountYen: { value: '' },
    reverseMultiplier: { value: '1' }
  });
  const createDoc = () => {
    const attrs = new Map();
    const wrapperClasses = new Set();
    const toggleAttrs = new Map();
    const bodyAttrs = new Map([['aria-hidden', 'true']]);
    const body = { inert: true, setAttribute(k, v) { bodyAttrs.set(k, String(v)); } };
    const toggle = { setAttribute(k, v) { toggleAttrs.set(k, String(v)); } };
    const wrapper = {
      classList: { add(name) { wrapperClasses.add(name); } },
      querySelector(sel) { return sel === '.calculator-advanced-settings__toggle' ? toggle : null; }
    };
    return {
      attrs,
      wrapperClasses,
      toggleAttrs,
      bodyAttrs,
      body,
      documentElement: { setAttribute(k, v) { attrs.set(k, String(v)); } },
      getElementById(id) {
        if (id === 'calculator-advanced-settings') return wrapper;
        if (id === 'calculator-advanced-settings-body') return body;
        return null;
      }
    };
  };

  store.set('playpointPendingCalculatorPreset', JSON.stringify({
    pathname: '/',
    search: '?mode=main&status=1.75&target=platinum&points=1728&multiplier=3',
    recorded_at: Date.now()
  }));
  const domMain = createDom();
  const docMain = createDoc();
  const mainCtx = loadShare({
    search: '',
    href: 'https://playpoint-sim.com/',
    pathname: '/',
    dom: domMain,
    sessionStorage,
    document: docMain
  });
  mainCtx.SHARE.applyFromUrl();

  assert.equal(domMain.currentStatus.value, '1.75');
  assert.equal(domMain.targetStatus.selectedIndex, 1);
  assert.equal(domMain.neededPoints.value, '1728');
  assert.equal(domMain.multiplier.value, '3');
  assert.equal(store.has('playpointPendingCalculatorPreset'), false);
  assert.equal(docMain.attrs.has('data-playpoint-advanced-settings'), false, '復元後に初期表示用CSSの展開状態を残さない');
  assert.equal(docMain.wrapperClasses.has('is-open'), true);
  assert.equal(docMain.toggleAttrs.get('aria-expanded'), 'true');
  assert.equal(docMain.bodyAttrs.get('aria-hidden'), 'false');
  assert.equal(docMain.body.inert, false);
  assert.deepEqual(mainCtx.calls.slice(-2), [['switchMode', 'main'], 'calculate']);

  store.set('playpointPendingCalculatorPreset', JSON.stringify({
    pathname: '/',
    search: '?mode=main&status=1.5&target=gold&points=1000',
    recorded_at: Date.now() - 3 * 60 * 1000
  }));
  const domExpired = createDom();
  const expiredCtx = loadShare({ search: '', href: 'https://playpoint-sim.com/', pathname: '/', dom: domExpired, sessionStorage });
  expiredCtx.SHARE.applyFromUrl();
  assert.equal(store.has('playpointPendingCalculatorPreset'), false);
  assert.deepEqual(expiredCtx.calls, []);

  store.set('playpointPendingCalculatorPreset', JSON.stringify({
    pathname: '/en/',
    search: '?mode=main&status=1.5&target=gold&points=1000',
    recorded_at: Date.now()
  }));
  const mismatchCtx = loadShare({ search: '', href: 'https://playpoint-sim.com/', pathname: '/', dom: createDom(), sessionStorage });
  mismatchCtx.SHARE.applyFromUrl();
  assert.equal(store.has('playpointPendingCalculatorPreset'), false);
  assert.deepEqual(mismatchCtx.calls, []);

  store.set('playpointPendingCalculatorPreset', JSON.stringify({
    pathname: '/',
    search: '?mode=main&status=1.75&target=platinum&points=1728',
    recorded_at: Date.now()
  }));
  const diaryCtx = loadShare({ search: '?mode=diary', href: 'https://playpoint-sim.com/?mode=diary', pathname: '/', dom: createDom(), sessionStorage });
  diaryCtx.SHARE.applyFromUrl();
  assert.deepEqual(diaryCtx.calls, []);

  store.clear();
  store.set('playpointPendingCalculatorPreset', JSON.stringify({
    pathname: '/en/',
    search: '?mode=reverse&status=1.5&amount=5000&multiplier=2',
    recorded_at: Date.now()
  }));
  const domReverse = createDom();
  const reverseCtx = loadShare({ search: '', href: 'https://playpoint-sim.com/en/', pathname: '/en/', dom: domReverse, sessionStorage });
  reverseCtx.SHARE.applyFromUrl();
  assert.equal(domReverse.reverseStatus.value, '1.5');
  assert.equal(domReverse.amountYen.value, '5000');
  assert.equal(domReverse.reverseMultiplier.value, '2');
  assert.equal(store.has('playpointPendingCalculatorPreset'), false);
  assert.deepEqual(reverseCtx.calls, ['updateReverseBaseRate', ['switchMode', 'reverse'], 'reverseCalculate']);
});

test('タブだけのリンクは直接遷移・一時プリセットのどちらでも自動計算しない', () => {
  for (const [mode, field, calculation] of [['main', 'points', 'calculate'], ['reverse', 'amount', 'reverseCalculate']]) {
    for (const suffix of ['', '&' + field + '=%20']) {
      const query = '?mode=' + mode + suffix;
      for (const pending of [false, true]) {
        let stored = pending ? JSON.stringify({ pathname: '/', search: query, recorded_at: Date.now() }) : null;
        const sessionStorage = {
          getItem() { return stored; },
          removeItem() { stored = null; }
        };
        const ctx = loadShare({ search: pending ? '' : query, sessionStorage });
        ctx.SHARE.applyFromUrl();
        assert.deepEqual(ctx.calls.at(-1), ['switchMode', mode]);
        assert.equal(ctx.calls.includes(calculation), false);
        assert.equal(stored, null);
      }
    }
    const invalid = loadShare({ search: '?mode=' + mode + '&' + field + '=invalid' });
    invalid.SHARE.applyFromUrl();
    assert.deepEqual(invalid.calls.at(-1), ['displayResult', mode === 'main' ? 'points-error' : 'reverse-error', true]);
    assert.equal(invalid.calls.includes(calculation), false, '他の条件で自動計算しない');
  }
});

test('main calculation clipboard preserves failure notification and invocation region',async()=>{
 const src=fs.readFileSync(path.join(root,'js','calculator.js'),'utf8'),a=src.indexOf('    copyResult() {'),b=src.indexOf('    handleTweet() {',a);
 for(const region of ['JP','US','KR','TW','HK','IN'])for(const mode of ['success','reject','missing','method-missing','throw','delayed']){
  const events=[],toasts=[],copies=[];let resolve;
  const cfg={lang:'en-US',currencySymbol:'$',uiText:{copyResultTemplate:'{status} {yen}{symbol} {url}',toastCopyError:'error',toastCopySuccess:'success'}};
  const STATE={currentRegion:region,dom:{copyButton:{},result:{dataset:{requiredYen:'1000',targetStatusLabel:'Gold',shareUrl:'https://playpoint-sim.com/'},classList:{contains:()=>true}}}};
  const nav=mode==='missing'?{}:mode==='method-missing'?{clipboard:{}}:{clipboard:{writeText(text){copies.push(text);if(mode==='throw')throw Error('blocked');if(mode==='reject')return Promise.reject(Error('blocked'));if(mode==='delayed')return new Promise(r=>resolve=r);return Promise.resolve()}}};
  const ctx={STATE,CONFIGS:{[region]:cfg},CONSTANTS:{CLASS_HAS_RESULT:'has-result'},navigator:nav,UI:{showToast:(...args)=>toasts.push(args)},ANALYTICS:{track:(...args)=>events.push(args)}};
  vm.runInNewContext('globalThis.calc={'+src.slice(a,b)+'};',ctx);assert.doesNotThrow(()=>ctx.calc.copyResult());
  if(mode==='delayed'){STATE.currentRegion='other';resolve();}
  await new Promise(r=>setImmediate(r));
  if(['success','delayed'].includes(mode)){assert.deepEqual(toasts,[['success']]);assert.equal(events.length,1);assert.equal(events[0][1].region,region);assert.equal(copies[0],'Gold 1,000$ https://playpoint-sim.com/');}
  else {assert.deepEqual(toasts,[['error','error']]);assert.equal(events.length,0);}
 }
});

test('共有URLが指定した条件がひとつでも不正なら全6地域で自動計算しない', () => {
  for (const [region, rule] of Object.entries(require('../js/region-rules.js').REGION_RULES)) {
    for (const mode of ['main', 'reverse']) {
      const rates = rule.tiers.map(tier => tier.rate);
      const calculation = mode === 'main' ? 'calculate' : 'reverseCalculate';
      const field = (initial, step) => ({
        value: initial,
        get validity() {
          const n = Number(this.value);
          return { valid: this.value !== '' && Number.isFinite(n) && Math.abs(n / step - Math.round(n / step)) < 1e-8 };
        }
      });
      for (const [fragment, expected] of [
        ['status=1', null],
        ['status=' + rates[1] + '&multiplier=2.5&baseRate=2.15', null],
        ['status=9', mode === 'main' ? 'main-error' : 'reverse-error'],
        ['multiplier=999', 'rate-error-' + rule.maxPromotionRate],
        ['multiplier=1.23', 'rate-error-' + rule.maxPromotionRate],
        ['multiplier=', 'rate-error-' + rule.maxPromotionRate],
        ['baseRate=bad', mode === 'main' ? 'main-error' : 'reverse-error'],
        ['baseRate=0.001', mode === 'main' ? 'main-error' : 'reverse-error'],
        ...(mode === 'main' ? [['target=unknown', 'main-error']] : [])
      ]) {
        const dom = {
          currentStatus: createSelect(rates), reverseStatus: createSelect(rates),
          targetStatus: createSelect([250], 250, {250:'Silver'}), neededPoints:{value:'250',max:'250'},
          amountYen:field('10000',.01), baseRate:field('1',.01), reverseBaseRate:field('1',.01),
          multiplier:field('1',.1), reverseMultiplier:field('1',.1)
        };
        const query = '?mode=' + mode + '&' + (mode === 'main' ? 'points=100' : 'amount=10000') + '&' + fragment;
        const ctx = loadShare({search:query,dom});
        ctx.STATE.currentRegion = region;
        ctx.SHARE.applyFromUrl();
        assert.equal(ctx.calls.includes(calculation), expected === null, region + query);
        if (expected) assert.deepEqual(ctx.calls.at(-1), ['displayResult',expected,true], region + query);
      }
    }
  }
});

test('通常入力で作った高額の逆算URLも、同じ支払額・対象額・獲得率で復元する', () => {
  for (const amount of ['100000000', '100000000.01', '100000001', '1234567890.12']) {
    const dom = {
      reverseStatus:createSelect([1,1.25],1.25), amountYen:{value:amount},
      reverseEligibleAmount:{value:amount}, reverseBaseRate:{value:'1.25'}, reverseMultiplier:{value:'2.5'}
    };
    const url = new URL(loadShare({dom}).SHARE.buildReverseShareUrl());
    dom.amountYen.value = ''; dom.reverseEligibleAmount.value = ''; dom.reverseMultiplier.value = '1';
    const ctx = loadShare({search:url.search,dom});
    ctx.SHARE.applyFromUrl();
    assert.equal(ctx.calls.at(-1),'reverseCalculate');
    assert.equal(dom.amountYen.value,amount);
    assert.equal(dom.reverseEligibleAmount.value,amount);
    assert.equal(dom.reverseMultiplier.value,'2.5');
  }
});

test('共有条件は十進表記と正式なランクを使い、別の条件に解釈できるときは計算しない',()=>{
  function dom(){return {currentStatus:createSelect([1,1.25]), targetStatus:createSelect([250,1000],250,{250:'シルバー',1000:'ゴールド'}), neededPoints:{value:'',max:1000},baseRate:{value:'1'},multiplier:{value:'1'},reverseStatus:createSelect([1,1.25]),reverseBaseRate:{value:'1'},reverseMultiplier:{value:'1'},amountYen:{value:''},reverseEligibleAmount:{value:''}}}
  for(const q of ['points=10&target=notgold','points=10&target=silverxdiamond','points=0x64','points=0b101','points=1&points=10000','points=1&status=1&status=1.25','points=1&mode=reverse','points=1&target=gold&target=silver']){
    const d=dom(), c=loadShare({dom:d,search:'?mode=main&'+q});c.SHARE.applyFromUrl();
    assert.equal(c.calls.includes('calculate'),false,q);
    assert.equal(c.calls.at(-1)[0],'displayResult',q);
    assert.ok(d.neededPoints.value===''||d.targetStatus.selectedIndex===-1,q);
  }
  for(const q of ['target=gold','target=ゴールド','target=GOLD&target=ゴールド']){
    const c=loadShare({dom:dom(),search:'?mode=main&points=1e2&points=100&'+q});c.SHARE.applyFromUrl();assert.equal(c.calls.at(-1),'calculate',q);assert.equal(c.STATE.dom.neededPoints.value,'100');assert.equal(c.STATE.dom.targetStatus.selectedIndex,1);
  }
  for(const amount of ['1e308','9007199254740993','90071992547409.91','0x64','3.005','1e-999']){
    const d=dom(),c=loadShare({dom:d,search:'?mode=reverse&amount='+amount});c.SHARE.applyFromUrl();
    assert.equal(c.calls.includes('reverseCalculate'),false,amount);assert.equal(d.amountYen.value,'');
    d.amountYen.value=amount;assert.equal(c.SHARE.buildReverseShareUrl(),'',amount);
  }
  for(const [amount,want] of [['1e2',100],['.29',.29],['1000000000.05',1000000000.05],['0e999',0],['.33e2',33],['1.002e1',10.02]])assert.equal(CALC_PURE.parseDecimalInput(amount),want,amount);
});

test('任意対象額の壊れた共有値を省略とみなさず、実入力による訂正で復帰する',()=>{
  const field={value:'',validity:{valid:true},setCustomValidity(msg){this.validity={valid:!msg,customError:!!msg}},addEventListener(_,fn){this.onEdit=fn}};
  const dom={reverseStatus:createSelect([1]),amountYen:{value:'1000'},reverseBaseRate:{value:'1'},reverseMultiplier:{value:'1'},reverseEligibleAmount:field};
  const c=loadShare({dom,search:'?mode=reverse&amount=1000&eligible=bad'});c.SHARE.applyFromUrl();
  assert.equal(c.calls.at(-1)[1],'eligible-error');assert.equal(field.value,'');assert.equal(field.validity.customError,true);
  assert.equal(c.SHARE.buildReverseShareUrl(),'');
  field.value='0';field.onEdit();assert.equal(new URL(c.SHARE.buildReverseShareUrl()).searchParams.get('eligible'),'0');
});
