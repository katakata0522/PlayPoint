'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { prepareSnapshots } = require('../scripts/update-popular-guides.cjs');
const { PICKS, renderSpotlight } = require('../scripts/reader-spotlight.cjs');
const root = path.resolve(__dirname, '..');

test('人気順位は同一期間の全言語を検証してから更新し、公開物にPVを含めない', () => {
  const ja = require('../scripts/japanese-popular-guides.snapshot.json');
  const intl = require('../scripts/intl-popular-guides.snapshot.json');
  const guides = [...ja.guides, ...Object.values(intl.guides).flat()];
  const input = { source:'PlayPoint Analytics / 📄ページ別分析', status:'COMPLETE', complete:true, start:'2026-10-01', end:'2026-10-30', fetchedAt:'2026-10-31', rows:guides.map(([href],i)=>({path:href,pv:1000-i})) };
  const changes = prepareSnapshots(input, root, '2026-10-31');
  assert.equal(changes.length, 2);
  const result = changes.find(([file])=>file.includes('intl-'))[1];
  for (const locale of ['en','ko','tw']) {
    assert.equal(result.guides[locale].length, 5);
    assert.ok(result.guides[locale].every(([href])=>href.startsWith('/'+locale+'/articles/')));
  }
  assert.doesNotMatch(JSON.stringify(changes), /"pv"/);
  const unchanged = fs.readFileSync(path.join(root,'scripts/intl-popular-guides.snapshot.json'),'utf8');
  assert.throws(()=>prepareSnapshots({...input,rows:input.rows.filter(row=>!row.path.startsWith('/tw/'))},root,'2026-10-31'));
  assert.equal(fs.readFileSync(path.join(root,'scripts/intl-popular-guides.snapshot.json'),'utf8'),unchanged);
});

test('各国のフェス記事は本文で選んだPlay Pass記事へ続き、無関係なゲーム記事を推薦しない',()=>{
  for(const locale of ['en','ko','tw']) {
    const html=fs.readFileSync(path.join(root,locale,'articles/2026-10-12-google-play-fest-2026.html'),'utf8');
    const sidebar=html.match(/<section class="sidebar-widget sidebar-widget--related"[\s\S]*?<\/section>/)?.[0]||'';
    assert.match(sidebar,/2026-10-12-play-pass-double-points-6x\.html/);
    assert.doesNotMatch(sidebar,/arknights|bluearchive/);
    assert.equal((sidebar.match(/class="sidebar-related-link"/g)||[]).length,2);
  }
});

test('注目枠は各地域の案内を表示し、日本語では新着攻略記事にも直接移動できる',()=>{
  for(const locale of ['ja','en','ko','tw']) {
    const [,href,,,expires]=PICKS[locale];
    assert.ok(fs.existsSync(path.join(root,href.slice(1),href.endsWith('/')?'index.html':'')));
    assert.equal(expires,null);
    const html=renderSpotlight(locale);
    const links = [...html.matchAll(/<a href="([^"]+)"/g)].map(match => match[1]);
    assert.equal(links[0], href);
    if (locale === 'ja') {
      assert.deepEqual(links.slice(1), [
        '/articles/2026-12-08-diamond-valley-2026-quiz.html',
        '/articles/2026-12-10-diamond-valley-2026-vip-quiz.html',
        '/articles/2026-12-21-diamond-valley-2026-week3.html',
        '/articles/2026-12-08-diamond-valley-2026-prizes-list.html'
      ]);
      for (const link of links.slice(1)) {
        const [url, id] = link.split('#');
        const target = path.join(root, url.slice(1), url.endsWith('/') ? 'index.html' : '');
        assert.ok(fs.existsSync(target), link);
        if (id) assert.ok(fs.readFileSync(target, 'utf8').includes(`id="${id}"`), link);
      }
    } else {
      assert.equal(links.length, 1);
    }
    assert.doesNotMatch(html,/ hidden>|data-expires=|play-fest/i);
    assert.doesNotMatch(html,/人気1位|most popular|1위|第一名/);
  }
});

test('常設の注目枠はJavaScript実行後も表示し、期限タイマーを作らない',()=>{
  const timers=[];
  const pick={hidden:false,dataset:{}};
  const document={readyState:'complete',documentElement:{lang:'ja'},body:{classList:{add(){}}},querySelector:selector=>selector==='[data-reader-spotlight]'?pick:null,addEventListener(){}};
  vm.runInNewContext(fs.readFileSync(path.join(root,'js/guide-navigation.js'),'utf8'),{document,window:{},location:{search:''},URLSearchParams,Date,queueMicrotask:fn=>fn(),setTimeout:fn=>timers.push(fn)});
  assert.equal(pick.hidden,false);
  assert.equal(timers.length,0);
});

test('注目記事は並び順に依存せず、期限を過ぎると開いたままでも消える',()=>{
  let now = Date.parse('2026-10-19T12:00:00-07:00');
  const timers=[];
  const pick={hidden:true,dataset:{expires:'2026-10-20T00:00:00-07:00'}};
  const document={readyState:'complete',documentElement:{lang:'en'},body:{dataset:{blogPage:'2'},classList:{add(){}}},querySelector:selector=>selector==='[data-reader-spotlight]'?pick:null,addEventListener(){}};
  const context={document,window:{},location:{search:'?sort=oldest'},URLSearchParams,Date:class extends Date {static now(){return now;}},queueMicrotask:fn=>fn(),setTimeout:fn=>timers.push(fn)};
  vm.runInNewContext(fs.readFileSync(path.join(root,'js/guide-navigation.js'),'utf8'),context);
  assert.equal(pick.hidden,false);
  assert.equal(timers.length,1);
  now=Date.parse(pick.dataset.expires)+1;
  timers[0]();
  assert.equal(pick.hidden,true);
});

// Festival feature contract on the verified weekly update.
{
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const feature = read('campaign/diamond-valley-2026/index.html');
const week3 = '/articles/2026-12-21-diamond-valley-2026-week3.html';
const prizes = '/articles/2026-12-08-diamond-valley-2026-prizes-list.html';
test('Japanese spotlight retains quiz-first priority and links to current weekly reward', () => {
  const markup = renderSpotlight('ja');
  const stored = read('blog/index.html').match(/<!-- reader-spotlight:start -->[\s\S]*?<!-- reader-spotlight:end -->/)[0];
  assert.equal(markup, stored);
  const nav = markup.match(/<nav class="hub-spotlight-links"[\s\S]*?<\/nav>/)[0];
  const links = [...nav.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(m => [m[1],m[2]]);
  assert.deepEqual(links, [
    ['/articles/2026-12-08-diamond-valley-2026-quiz.html','クイズ全60問の答え'],
    ['/articles/2026-12-10-diamond-valley-2026-vip-quiz.html','特別な部屋5問'],
    [week3,'第3週の鍵・宝箱'],
    [prizes,'景品の必要ダイヤ']
  ]);
  assert.match(markup,/クイズ全65問の答えから景品応募まで。VIP向けの第3週攻略も！/);
  for (const [href] of links) assert.ok(fs.existsSync(path.join(root,href.slice(1))));
});
test('festival mobile shortcut reaches weekly section without removing level-up path', () => {
  assert.ok(feature.includes('<a href="#rewards">第3週の報酬・レベル上げ</a>'));
  const section = feature.match(/<section class="dv-section" id="rewards"[\s\S]*?<\/section>/)[0];
  assert.equal(section.match(/<a class="dv-card[^"]*" href="([^"]+)"/)[1],week3);
  assert.ok(section.includes('/articles/2026-12-08-diamond-valley-2026-level100.html'));
});
test('festival sidebar prioritizes active weekly and prize links without relabeling article titles', () => {
  const sidebar = feature.match(/<section class="sidebar-widget sidebar-widget--next[\s\S]*?<\/section>/)[0];
  assert.ok(sidebar.includes('href="'+week3+'">VIP向け｜第3週の鍵・宝箱</a>'));
  assert.ok(sidebar.includes('href="'+prizes+'">景品一覧と必要ダイヤ</a>'));
  assert.ok(!sidebar.includes('guerrilla-characters'));
  assert.ok(feature.includes('href="/articles/2026-12-13-diamond-valley-2026-guerrilla-characters.html"'));
});
test('all 26 collection entries remain in the linked content and schema', () => {
  const itemList = [...feature.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(x=>JSON.parse(x[1])).flatMap(x=>x['@graph']||[x]).find(x=>x['@type']==='ItemList');
  const visible = [...feature.matchAll(/<a class="dv-(?:card|start)[^"]*" href="([^"]+)"/g)].map(x=>x[1]);
  const listed = itemList.itemListElement.map(x=>new URL(x.url).pathname);
  assert.equal(new Set(visible).size,26);
  assert.equal(itemList.numberOfItems,26);
  assert.deepEqual([...new Set(visible)].sort(),[...new Set(listed)].sort());
});

}
