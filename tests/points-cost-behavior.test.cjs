'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { CALC_PURE } = require('../js/calculator-core.js');

const source = fs.readFileSync(path.join(__dirname, '../js/points-cost.js'), 'utf8').replace(/^import[^\n]+$/gm, '');
function mount(region, search, historyFails = false) {
  const writes = [], events = [], copies = [];
  function node(props = {}) {
    return Object.assign({
      listeners: {}, dataset: {}, addEventListener(type, fn) { this.listeners[type] = fn; },
      fire(type) { return this.listeners[type]?.({preventDefault(){}}); }
    }, props);
  }
  const input = (value, min, max, step) => node({value, min, max, step});
  const points = input('100',1,1000000,1), multiplier = input('1',1,region === 'JP' ? 15 : 10,.1);
  for (const field of [points,multiplier]) Object.defineProperty(field, 'validity', {get(){
    const n = Number(this.value), steps = (n - this.min) / this.step;
    return {valid: this.value !== '' && Number.isFinite(n) && n >= this.min && n <= this.max && Math.abs(steps - Math.round(steps)) < 1e-7};
  }});
  const status = node({value:'0',add(){}}), form = node(), result = node({classList:{
    flags:new Set(), add(x){this.flags.add(x)}, remove(x){this.flags.delete(x)}
  }}), copy=node({hidden:true,dataset:{defaultLabel:'copy'}});
  const nodes = {'points-cost-form':form,'points-target':points,'points-status':status,
    'points-multiplier':multiplier,'points-cost-result':result,'copy-points-cost-link':copy};
  const location = { href:'https://playpoint-sim.com/points-cost/' + search, search };
  const sandbox = {
    CALC_PURE, URL, URLSearchParams, Intl, Option:class {}, history:{state:{keep:1},replaceState(state,__,url){assert.equal(state.keep,1); if(historyFails)throw Error('denied'); writes.push(url.toString())}},
    navigator:{clipboard:{writeText:async url=>copies.push(url)}},
    window:{location,PlayPointAnalytics:{track:(...e)=>events.push(e)},setTimeout(){}},
    document:{body:{dataset:{region}},getElementById:id=>nodes[id],querySelectorAll:()=>[],
      addEventListener(type,fn){if(type==='DOMContentLoaded')fn()}}
  };
  vm.runInNewContext(source,sandbox);
  return {points,multiplier,status,form,result,copy,writes,events,copies};
}
test('4地域の必要額は最小通貨単位で切り上げ、編集直後に古い額も共有条件も消す',async()=>{
  for(const [region, multiplier, money] of [['JP','1.4','￥1,500'],['US','1.4','$15.00'],['KR','1.4','₩15,000'],['TW','1.4','NT$450']]){
    const page=mount(region,'?points=21&status=0&multiplier='+multiplier);
    assert.ok(page.result.innerHTML.normalize('NFKC').includes(money.normalize('NFKC')),region+': '+page.result.innerHTML);
    assert.equal(page.copy.hidden,false);
    assert.equal(page.writes.length,1);
    assert.equal(page.events.length,0);
    await page.copy.fire('click');
    assert.equal(page.copies[0],page.writes[0]);
    for (const event of ['input','change']) {
      page.points.value='100';
      page.form.fire(event);
      assert.equal(page.result.dataset.shareUrl,undefined);
      assert.equal(page.result.textContent,'');
      assert.equal(page.copy.hidden,true);
      await page.copy.fire('click');
      assert.equal(page.copies.length,1);
      page.form.fire('submit');
      assert.equal(new URL(page.result.dataset.shareUrl).searchParams.get('points'),'100');
      assert.equal(page.copy.hidden,false);
    }
  }
});
test('明示された不正なURLはエラーのまま保持し、既定条件で計算・コピー・URL更新しない',()=>{
  for(const region of ['JP','US','KR','TW']) for(const query of [
    'points=','points=bad','points=0','points=1000001','points=1.5','points=21&status=',
    'points=21&status=99','points=21&multiplier=bad','points=21&multiplier=0','points=21&multiplier=1.23'
  ]) {
    const p=mount(region,'?'+query);
    assert.ok(p.result.classList.flags.has('is-error'),region+'/'+query);
    assert.ok(p.result.textContent);
    assert.equal(p.copy.hidden,true); assert.equal(p.result.dataset.shareUrl,undefined);
    assert.equal(p.writes.length,0); assert.equal(p.events.length,0);
    p.points.value='1';p.status.value='0';p.multiplier.value='1';
    p.form.fire('submit');
    assert.equal(p.writes.length,1); assert.equal(p.events.length,1);
    assert.equal(p.result.classList.flags.has('is-error'),false);
  }
  assert.equal(mount('JP','').writes.length,0,'条件を指定していない訪問では自動計算しない');
  assert.equal(mount('JP','?points=10').writes.length,1,'省略可能な条件は既定値を使う');
});

test('履歴API拒否でも必要額と共有を維持し、相反する条件は初期値へすり替えない',async()=>{
  const unavailable=mount('JP','?points=21&status=0&multiplier=1.4',true);
  assert.ok(unavailable.result.innerHTML.normalize('NFKC').includes('¥1,500'));
  await unavailable.copy.fire('click');
  assert.equal(new URL(unavailable.copies[0]).searchParams.get('points'),'21');
  for(const raw of ['points=21&points=100','points=21&status=0&status=1','points=21&multiplier=1&multiplier=3','points=0x64','points=1e-1000']){
    const p=mount('JP','?'+raw);
    assert.equal(p.copy.hidden,true,raw); assert.deepEqual(p.writes,[],raw);
    assert.equal(p.result.classList.flags.has('is-error'),true,raw);
  }
  assert.equal(mount('JP','?points=21&points=2.1e1&status=0&multiplier=1.4').copy.hidden,false);
});
