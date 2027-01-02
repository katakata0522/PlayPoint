'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { CONTENT_DATE_OVERRIDES } = require('../scripts/html-sync.cjs');
const {
  extractVerificationDate,
  validateLatestHub
} = require('../scripts/latest-hub-audit.cjs');

const root = path.resolve(__dirname, '..');
const latestPath = path.join(root, 'latest', 'index.html');
// 実ページそのものの契約確認と、日付ロジックの境界値テストを分離する。
// 境界値テストは最小の合成HTMLを使い、公開ページの本文や更新日へ結合させない。
const latestHtml = fs.readFileSync(latestPath, 'utf8');
const verificationDate = extractVerificationDate(latestHtml);
const contentUpdatedDate = CONTENT_DATE_OVERRIDES['latest/index.html'];

function buildLatestHubFixture({ verified = '2026-08-24', nextCheck = '2026-08-28' } = {}) {
  return `
    <time data-latest-verified datetime="${verified}">${verified}</time>
    <span>公開公式情報で確認</span>
    <span>アカウント内で確認</span>
    <span>未確認情報</span>
    <section data-source-scope="public"></section>
    <section data-source-scope="account"></section>
    <a href="https://support.google.com/googleplay/answer/9077312">公式</a>
    <a href="https://support.google.com/googleplay/answer/9077192">公式</a>
    <a href="https://support.google.com/googleplay/answer/9080348">公式</a>
    <a href="https://support.google.com/googleplay/answer/9077247">公式</a>
    <span>次回確認目安: ${nextCheck}頃</span>
  `;
}

test('最新情報ハブは確認範囲・公式参照・確認日・次回確認目安を明示する', () => {
  const result = validateLatestHub(latestHtml);

  assert.equal(result.verificationDate, verificationDate);
  assert.ok(result.nextCheckDates.length > 0, '次回確認目安が抽出できません');
  assert.ok(result.nextCheckDates.every(date => /^\d{4}-\d{2}-\d{2}$/.test(date)));
  assert.ok(latestHtml.includes(`<meta name="last-modified" content="${contentUpdatedDate}">`));
  assert.match(latestHtml, new RegExp(`"dateModified"\\s*:\\s*"${contentUpdatedDate}"`));
  assert.ok(latestHtml.includes(`最終更新: <time datetime="${contentUpdatedDate}">${contentUpdatedDate}</time>`));
  assert.match(latestHtml, /<header class="site-header guide-header"/);
  assert.match(latestHtml, /<nav class="global-nav ja-global-nav" aria-label="目的から探す"/);
});

test('最新情報ハブは週次3制度とクエストを別項目として扱う', () => {
  assert.ok(latestHtml.includes('通常週次｜公開公式情報で確認'));
  assert.ok(latestHtml.includes('スーパー週次｜公開公式情報で確認'));
  assert.ok(latestHtml.includes('Play Pass週次｜公開公式情報で確認'));
  assert.ok(latestHtml.includes('クエスト｜対象者はアカウント内で確認'));
  assert.ok(latestHtml.includes('../articles/2026-07-31-super-weekly-reward.html'));
  assert.ok(latestHtml.includes('../articles/2026-07-31-google-play-quests.html'));
});

test('生成処理は内容更新日と制度の公式確認日を区別し、確認日より古い更新日にしない', () => {
  assert.match(contentUpdatedDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(contentUpdatedDate >= verificationDate);
  assert.ok(latestHtml.includes(`data-latest-verified datetime="${verificationDate}">${verificationDate}</time>`));
});

test('鮮度検査は確認日から14日を超えた状態を検出する', () => {
  const html = buildLatestHubFixture({ verified: '2026-08-01', nextCheck: '2026-08-31' });

  assert.throws(
    () => validateLatestHub(html, {
      enforceFreshness: true,
      maxAgeDays: 14,
      now: new Date('2026-08-16T12:00:00+09:00')
    }),
    /公式確認から15日経過/
  );
});

test('次回確認目安の期限超過は明示的な監視時だけ失敗させる', () => {
  const html = buildLatestHubFixture({ verified: '2026-08-01', nextCheck: '2026-08-10' });
  const overdueNow = new Date('2026-08-11T12:00:00+09:00');

  assert.doesNotThrow(() => validateLatestHub(html, {
    enforceFreshness: true,
    maxAgeDays: 365,
    now: overdueNow
  }));

  assert.throws(
    () => validateLatestHub(html, {
      enforceFreshness: true,
      enforceNextCheckDates: true,
      maxAgeDays: 365,
      now: overdueNow
    }),
    /次回確認目安を1日超過/
  );
});

test('次回確認目安は公式確認日より前に設定できない', () => {
  const invalidHtml = buildLatestHubFixture({ verified: '2026-08-24', nextCheck: '2026-08-23' });

  assert.throws(
    () => validateLatestHub(invalidHtml),
    /次回確認目安が最終確認日より前/
  );
});

test('存在しない公式確認日をカレンダー上の日付へ丸めて受理しない', () => {
  const invalidHtml = buildLatestHubFixture({ verified: '2026-02-31', nextCheck: '2026-03-05' });

  assert.throws(
    () => validateLatestHub(invalidHtml),
    /日付として解析できません: 2026-02-31/
  );
});

test('存在しない次回確認目安をカレンダー上の日付へ丸めて受理しない', () => {
  const invalidHtml = buildLatestHubFixture({ verified: '2026-04-24', nextCheck: '2026-04-31' });

  assert.throws(
    () => validateLatestHub(invalidHtml),
    /日付として解析できません: 2026-04-31/
  );
});

test('うるう年の実在する2月29日は有効な日付として扱う', () => {
  const html = buildLatestHubFixture({ verified: '2028-02-29', nextCheck: '2028-03-05' });

  assert.doesNotThrow(() => validateLatestHub(html));
});

test('鮮度検査は日本時間の日付をUTC前日の未来日と誤判定しない', () => {
  const html = buildLatestHubFixture({ verified: '2026-08-24', nextCheck: '2026-08-28' });

  assert.doesNotThrow(() => validateLatestHub(html, {
    enforceFreshness: true,
    maxAgeDays: 14,
    now: new Date('2026-08-24T00:30:00+09:00')
  }));
});

test('運用手順は日付だけの更新と個別オファーの一般化を禁止する', () => {
  const guide = fs.readFileSync(path.join(root, 'docs', 'LATEST_HUB_MAINTENANCE.md'), 'utf8');

  assert.ok(guide.includes('確認せずに日付だけを更新しない'));
  assert.ok(guide.includes('個別オファーを全利用者向けの情報として掲載しない'));
  assert.ok(guide.includes('latest/index.html'));
  assert.ok(guide.includes('CONTENT_DATE_OVERRIDES'));
});

test('最新情報ハブはLP共通の同意付き計測runtimeを直接読み込む', () => {
  assert.match(latestHtml, /<script\s+src=["']\/js\/analytics-core\.js\?v=[^"']+["']/);
  assert.match(latestHtml, /<script\s+src=["']\/js\/intent-tracking\.js\?v=[^"']+["']/);
  assert.match(latestHtml, /<script\s+src=["']\/js\/third-party\.js\?v=[^"']+["']/);

  const analyticsIndex = latestHtml.indexOf('/js/analytics-core.js');
  const thirdPartyIndex = latestHtml.indexOf('/js/third-party.js');
  const componentsIndex = latestHtml.indexOf('../blog/components.js');
  assert.ok(analyticsIndex >= 0 && thirdPartyIndex > analyticsIndex);
  assert.ok(componentsIndex > thirdPartyIndex, 'latest: LP analytics/consent runtime must initialize before common components');
});

test('最新情報ハブの共通componentはlatest階層からサイトルートの同意管理を要求する', () => {
  assert.match(latestHtml, /<script\s+src=["']\.\.\/blog\/components\.js\?v=[^"']+["']/);

  const appended = [];
  let domReady = null;
  const makeElement = tagName => ({
    tagName: String(tagName).toUpperCase(),
    dataset: {},
    className: '',
    innerHTML: '',
    rel: '',
    href: '',
    src: '',
    async: false,
    crossOrigin: '',
    addEventListener() {},
    setAttribute() {},
    append() {},
    appendChild() {},
    insertAdjacentElement() {}
  });
  const document = {
    head: { appendChild(node) { appended.push(node); } },
    body: {
      firstChild: null,
      insertBefore() {},
      appendChild() {}
    },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement: makeElement,
    addEventListener(type, handler) {
      if (type === 'DOMContentLoaded') domReady = handler;
    }
  };
  const window = {
    location: { pathname: '/latest/' },
    PlayPointAdPrivacy: { protect() { return true; } },
    navigator: {},
    PlayPointAnalytics: {
      installGtagBridge() { return true; },
      markAnalyticsReady() {}
    },
    requestIdleCallback(callback) { callback(); },
    setTimeout(callback) { callback(); },
    matchMedia() { return { matches: false }; },
    gtag() {}
  };
  const context = {
    window,
    document,
    console: { error() {}, warn() {} },
    localStorage: { getItem() { return null; } },
    Date,
    Promise,
    setTimeout: window.setTimeout
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'blog', 'components.js'), 'utf8'), context, { filename: 'components.js' });
  assert.equal(typeof domReady, 'function');
  domReady();

  const consentRequest = appended.find(node => String(node.src || '').includes('/js/consent.js'));
  assert.ok(consentRequest, 'latest page did not request the shared consent manager');
  assert.match(consentRequest.src, /^\.\.\/js\/consent\.js\?v=/);
});


const { classifyBenefit, matchesAudience, matchesFilter } = require('../latest/hub.js');

test('大感謝祭は事前登録締切の分まで受付中とし、本編の開始と終了を日本時間で切り替える', () => {
  const card = latestHtml.match(/<article[^>]*data-benefit-id="diamond-valley-2026"[^>]*>/)[0];
  const get = name => card.match(new RegExp(`data-${name}="([^"]+)"`))[1];
  const offer = { start: get('start'), eventStart: get('event-start'), end: get('end') };
  const at = iso => classifyBenefit(offer, Date.parse(iso));
  assert.equal(at('2026-12-07T00:00:00+09:00'), 'registration');
  assert.equal(at('2026-12-07T08:59:59+09:00'), 'registration');
  assert.equal(matchesFilter('registration', 'active'), true);
  assert.equal(at('2026-12-07T09:00:00+09:00'), 'active');
  assert.equal(at('2027-01-11T08:59:59+09:00'), 'soon');
  assert.equal(at('2027-01-11T09:00:00+09:00'), 'ended');
});

test('特典の絞り込みは既知の対象条件だけ除外し、未指定や個別オファーを隠さない', () => {
  assert.equal(matchesAudience({ minRank: 'silver' }, 'bronze'), false);
  assert.equal(matchesAudience({ minRank: 'silver' }, 'silver'), true);
  assert.equal(matchesAudience({ minRank: 'platinum' }, 'gold'), false);
  assert.equal(matchesAudience({ minRank: 'platinum' }, 'diamond'), true);
  assert.equal(matchesAudience({ requiresPass: 'true' }, 'gold', 'no'), false);
  assert.equal(matchesAudience({ requiresPass: 'true' }, 'bronze', 'yes'), true);
  assert.equal(matchesAudience({ minRank: 'platinum', requiresPass: 'true' }), true);
  assert.equal(matchesAudience({ kind: 'account' }, 'bronze', 'no'), true);
});

test('期限付き企画は日本時間の開始・7日前・終了の境界で分類が切り替わる', () => {
  const offer = { category: 'points', start: '2026-09-10T10:00:00+09:00', end: '2026-10-16T10:00:00+09:00' };
  const at = value => classifyBenefit(offer, Date.parse(value));
  assert.equal(at('2026-09-10T09:59:59+09:00'), 'upcoming');
  assert.equal(at(offer.start), 'active');
  assert.equal(at('2026-10-09T09:59:59+09:00'), 'active');
  assert.equal(at('2026-10-09T10:00:00+09:00'), 'soon');
  assert.equal(at('2026-10-16T09:59:59+09:00'), 'soon');
  assert.equal(at(offer.end), 'ended');
});

test('製品割引も期間を独立して判定し、終了後は終了扱いにする', () => {
  const offer = { category: 'other', end: '2027-03-31T23:46:00+09:00' };
  assert.equal(classifyBenefit(offer, Date.parse('2027-03-30T12:00:00+09:00')), 'soon');
  assert.equal(classifyBenefit(offer, Date.parse(offer.end)), 'ended');
});

test('期限不明の配布報告と、継続中の週次・個別特典を区別する', () => {
  assert.equal(classifyBenefit({ category: 'other', kind: 'report' }), 'unknown');
  assert.equal(classifyBenefit({ category: 'points', kind: 'weekly' }), 'active');
  assert.equal(classifyBenefit({ category: 'points', kind: 'account' }), 'active');
  assert.equal(classifyBenefit({ category: 'points', end: 'invalid-date' }), 'unknown');
});

test('時期別の4タブは終了間近を開催中に含め、日時不明と終了を混同しない', () => {
  for (const state of ['active', 'soon', 'upcoming', 'ended', 'unknown']) {
    assert.equal(matchesFilter(state, 'all'), true, state);
    assert.equal(matchesFilter(state, 'active'), ['active', 'soon'].includes(state), state);
    assert.equal(matchesFilter(state, 'upcoming'), state === 'upcoming', state);
    assert.equal(matchesFilter(state, 'ended'), state === 'ended', state);
  }
});

test('同じ状態の定期確認はDOMを書き換えず、開始・終了時刻では表示を更新する', () => {
  const vm = require('node:vm');
  let now = Date.parse('2026-09-01T00:00:00Z'), writes = 0, timer, focused;
  function node() {
    const value = { dataset: {}, handlers: {}, attributes: {},
      setAttribute(key, text) { writes++; this.attributes[key] = text; },
      addEventListener(key, callback) { this.handlers[key] = callback; },
      focus() { focused = this; }, append(child) { writes++; child.parentElement = this; } };
    for (const key of ['hidden', 'textContent', 'tabIndex']) {
      let stored;
      Object.defineProperty(value, key, { get: () => stored, set: next => { writes++; stored = next; } });
    }
    return value;
  }
  const tabs = ['all', 'active', 'upcoming', 'ended'].map(filter => { const tab = node(); tab.dataset.filter = filter; return tab; });
  const grid = node(), count = node(), badge = node(), message = node(), empty = node();
  empty.querySelector = () => message;
  const card = node(); card.dataset = { category: 'points', kind: 'dated', start: '2026-09-02T00:00:00Z', end: '2026-09-15T00:00:00Z' };
  card.querySelector = () => badge; card.parentElement = grid;
  // 後から追加された広告などを、タブ操作のたびに末尾へ押し出さない。
  grid.children = [node(), card];
  const nodes = { '#benefit-panel .benefit-grid': grid, '#benefit-panel': node(),
    '.benefit-count': count, '.benefit-empty': empty, '[data-filter-note]': node(), '[role="tablist"]': node() };
  const board = { querySelector: key => nodes[key], querySelectorAll: key => key === '[role="tab"]' ? tabs : [card] };
  let currentUrl, currentState, historyWrites = 0, browserWindow;
  const boot = (search, state = { existing: true }, hash = '') => {
    currentUrl = new URL('https://playpoint-sim.com/latest/' + search + hash);
    currentState = state;
    browserWindow = { URL, location: currentUrl, history: { state, pushState() { throw Error("unexpected pushState"); }, replaceState(next, title, href) {
      if (this.state?.existing) assert.equal(next.existing, true);
      assert.equal(href, undefined, '選択操作はURLを変更しない');
      historyWrites++; currentState = next; this.state = next;
    } }, addEventListener() {}, setTimeout(callback) { timer = callback; return 1; }, clearTimeout() {} };
    const context = vm.createContext({ URL, Date: { now: () => now, parse: Date.parse }, window: browserWindow,
      document: { referrer: '', hidden: false, querySelector: () => board, addEventListener() {}, getElementById() { return null; } } });
    vm.runInContext(fs.readFileSync(path.join(root, 'js/ad-url-privacy.js'), 'utf8'), context);
    vm.runInContext(fs.readFileSync(path.join(root, 'latest/hub.js'), 'utf8'), context);
  };
  boot('?filter=upcoming&utm_source=example', { existing: true }, '#benefits');
  assert.equal(tabs[2].attributes['aria-selected'], 'true', '以前の開始予定リンクで開始予定のタブを開く');
  assert.equal(card.hidden, false, '直接リンクの初回描画で開始前の企画を表示する');
  assert.equal(badge.textContent, '開始予定');
  writes = 0; timer(); timer(); assert.equal(writes, 0, '変化のない確認で読み上げ領域を更新しない');
  now = Date.parse(card.dataset.start); timer(); assert.equal(card.hidden, true);
  tabs[1].handlers.click(); assert.equal(card.hidden, false); assert.equal(badge.textContent, '開催中');
  now = Date.parse('2026-09-10T00:00:00Z'); timer(); assert.equal(badge.textContent, 'まもなく終了');
  assert.equal(card.hidden, false, '終了間近も開催中に含む');
  tabs[0].handlers.keydown({ key: 'Home', preventDefault() {} }); assert.equal(focused, tabs[0]);
  tabs[1].handlers.click();
  now = Date.parse(card.dataset.end); timer(); assert.equal(card.hidden, true);
  assert.equal(count.textContent, '0件の情報'); assert.equal(badge.textContent, '終了');
  tabs[3].handlers.click(); assert.equal(card.hidden, false); assert.equal(count.textContent, '1件の情報');
  assert.equal(currentState.playpointBenefitTab, 'ended');
  assert.equal(currentUrl.searchParams.get('filter'), 'upcoming', '共有URL自体は変更しない');
  assert.equal(currentUrl.searchParams.get('utm_source'), 'example');
  assert.equal(currentUrl.hash, '#benefits');
  const writesAfterTab = historyWrites;
  tabs[3].handlers.click(); timer();
  assert.equal(historyWrites, writesAfterTab, '同じタブや定期処理で履歴を書き換えない');
  boot(currentUrl.search, currentState, currentUrl.hash);
  assert.equal(tabs[3].attributes['aria-selected'], 'true', '再読込後も選択タブを復元');
  tabs[0].handlers.click(); assert.equal(card.hidden, false, 'すべてには終了済みも残す');
  for (const [legacy, expected] of [['points',0], ['gift',0], ['other',0], ['soon',1], ['ended',3]]) {
    boot('?filter=' + legacy);
    assert.equal(tabs[expected].attributes['aria-selected'], 'true', legacy + ' のリンクを引き継ぐ');
  }
  boot('');
  assert.equal(browserWindow.PlayPointAdPrivacy.getState().paused, false);
  tabs[3].handlers.click();
  assert.equal(browserWindow.PlayPointAdPrivacy.getState().paused, false, 'クリーンURLからタブを選んでも広告保留にしない');
  assert.equal(currentUrl.search, '');
  assert.equal(currentState.playpointBenefitTab, 'ended');
  boot('', currentState);
  assert.equal(tabs[3].attributes['aria-selected'], 'true');
  assert.equal(browserWindow.PlayPointAdPrivacy.getState().paused, false);
  boot('', null);
  tabs[3].handlers.click();
  assert.equal(currentState.playpointBenefitTab, 'ended', '通常の初回訪問でhistory.stateがnullでも復元情報を保存');
  for (const incompatible of [1, 'external state', ['external state']]) {
    boot('', incompatible);
    tabs[3].handlers.click();
    assert.equal(tabs[3].attributes['aria-selected'], 'true');
    assert.equal(currentState, incompatible, '他の形式の履歴状態を上書きしない');
  }
});

// 2026年11月の実カードは、状態ラベルだけでなく本文・操作先も期限に合わせる。
test('秋から12月の特典は終了後の申込を促さず、応募済みの人へ配信予定を示す', () => {
  const card = id => latestHtml.match(new RegExp(`<article[^>]+data-benefit-id="${id}"[\\s\\S]*?<\\/article>`))?.[0] || '';
  const family = card('family-posa-2026');
  const rakuten = card('rakuten-gift-coupon-202611');
  const previousRakuten = card('rakuten-gift-coupon-20261119');
  const nextRakuten = card('rakuten-gift-coupon-20261204');
  const lawson = card('lawson-gift-code-2026-autumn');
  const digital = card('google-play-digital-gift-202611');
  assert.ok(family && rakuten && previousRakuten && nextRakuten && lawson && digital);
  assert.match(digital, /応募は12月1日に終了し、特典メールの配信予定日は12月22日まででした/);
  assert.match(digital, /未着のお問い合わせは2027年1月8日まで、受け取ったコードのチャージは1月15日まで/);
  assert.doesNotMatch(digital, /benefit-featured|対象と応募方法を見る|応募すると最大/);
  assert.doesNotMatch(latestHtml, /対象デジタルギフトの(?:購入|応募)締切|楽天認定店の7％OFFクーポン利用開始/);
  assert.match(family, /購入・応募は終了/);
  assert.match(family, /11月26日/);
  assert.match(family, /class="benefit-action" href="https:\/\/vdpro\.jp\/fm\.posacards13\/"/);
  assert.doesNotMatch(family, /購入済みの方の応募方法を見る|応募は11\/3まで/);
  assert.match(rakuten, /<h3>【終了】/);
  assert.match(rakuten, /11月11日1:59に取得・利用とも終了/);
  assert.match(rakuten, /先着15,000回/);
  assert.match(rakuten, /現在の購入には利用できません/);
  assert.match(previousRakuten, /取得・利用は終了しました/);
  assert.match(previousRakuten, /先着10,000回/);
  assert.match(nextRakuten, /data-benefit-status>終了</);
  assert.match(nextRakuten, /12月11日1:59に取得・利用ともに終了/);
  assert.doesNotMatch(nextRakuten, /公式で取得・利用条件を見る|7%OFFの適用を確認してください/);
  assert.match(nextRakuten, /1,500円以上で7%OFF/);
  assert.match(previousRakuten, /取得11\/9 10:00[〜～]11\/25 1:59・利用11\/19 20:00[〜～]11\/25 1:59/);
  assert.match(nextRakuten, /取得11\/25 10:00[〜～]12\/11 1:59・利用12\/4 20:00[〜～]12\/11 1:59/);
  assert.match(nextRakuten, /先着30,000回/);
  const stateAt = (html, now) => classifyBenefit({
    category: 'gift', kind: 'dated',
    start: html.match(/data-start="([^"]+)"/)?.[1],
    end: html.match(/data-end="([^"]+)"/)?.[1]
  }, Date.parse(now));
  assert.equal(stateAt(rakuten, '2026-11-13T12:00:00+09:00'), 'ended');
  assert.equal(stateAt(previousRakuten, '2026-11-13T12:00:00+09:00'), 'upcoming');
  assert.equal(stateAt(previousRakuten, '2026-11-19T20:00:00+09:00'), 'soon');
  assert.equal(stateAt(previousRakuten, '2026-11-25T02:00:00+09:00'), 'ended');
  assert.equal(stateAt(nextRakuten, '2026-11-26T12:00:00+09:00'), 'upcoming');
  assert.equal(stateAt(nextRakuten, '2026-12-04T20:00:00+09:00'), 'soon');
  assert.equal(stateAt(nextRakuten, '2026-12-11T02:00:00+09:00'), 'ended');
  assert.match(lawson, /特典取得も11月2日23:59で終了/);
  assert.match(lawson, /取得済み.*12月1日23:59/);
  assert.doesNotMatch(lawson, /Google Playへ登録できます/);
  assert.match(lawson, /class="benefit-action" href="https:\/\/www\.lawson\.co\.jp\/lab\/campaign\/googlemileage2609\/"/);
  assert.doesNotMatch(lawson, /11月2日23:59までに特典を取得できます/);
});


test('実際の年越し後の締切は開いたタブでも1分待たず切り替わり、非表示からの復帰で予約を重複させない', () => {
  function openCard(id, at) {
    const raw = latestHtml.match(new RegExp('<article[^>]*data-benefit-id="' + id + '"[^>]*>'))[0];
    const data = key => raw.match(new RegExp('data-' + key + '="([^"]+)"'))?.[1];
    const handlers = {}, tab = { dataset: { filter: 'active' }, setAttribute() {}, addEventListener() {} };
    const badge = {}, grid = {}, current = {
      dataset: { kind: data('kind'), category: data('category'), start: data('start'), eventStart: data('event-start'), end: data('end') },
      querySelector: () => badge, parentElement: grid
    };
    grid.children = [current];
    const values = { '#benefit-panel .benefit-grid': grid, '#benefit-panel': { setAttribute() {} }, '.benefit-count': {},
      '.benefit-empty': { querySelector: () => ({}) }, '[data-filter-note]': {}, '[role="tablist"]': {} };
    const doc = { hidden: false, addEventListener(key, callback) { handlers[key] = callback; },
      querySelector: () => ({ querySelector: key => values[key], querySelectorAll: key => key === '[role="tab"]' ? [tab] : [current] }) };
    const timers = new Map();
    let now = Date.parse(at), idSequence = 0;
    function schedule(callback, ms, repeat) {
      const timerId = ++idSequence;
      timers.set(timerId, { callback, start: now + ms, repeat: repeat ? ms : null });
      return timerId;
    }
    const testWindow = { location: { search: '' }, addEventListener(key, callback) { handlers[key] = callback; },
      setTimeout: (callback, ms) => schedule(callback, ms, false), clearTimeout: timerId => timers.delete(timerId),
      setInterval: (callback, ms) => schedule(callback, ms, true) };
    vm.runInNewContext(fs.readFileSync(path.join(root, 'latest/hub.js'), 'utf8'), {
      Date: { now: () => now, parse: Date.parse }, window: testWindow, document: doc
    });
    function advance(iso) {
      now = Date.parse(iso);
      for (const [timerId, timer] of [...timers]) if (timer.start <= now) {
        if (timer.repeat === null) timers.delete(timerId); else timer.start += timer.repeat;
        timer.callback();
      }
    }
    function setHidden(hidden) { doc.hidden = hidden; handlers.visibilitychange(); }
    return { current, badge, timers, advance, setHidden, jump: iso => { now = Date.parse(iso); }, resume: () => handlers.pageshow?.() };
  }
  const store = openCard('lawson-gift-card-2026-winter', '2027-01-07T23:59:58.766+09:00');
  assert.equal(store.badge.textContent, 'まもなく終了');
  assert.equal(store.current.hidden, false);
  store.advance('2027-01-07T23:59:59.999+09:00');
  assert.equal(store.current.hidden, false);
  store.advance('2027-01-08T00:00:00.000+09:00');
  assert.equal(store.badge.textContent, '終了');
  assert.equal(store.current.hidden, true);
  assert.equal(store.timers.size, 1);

  const campaign = openCard('diamond-valley-2026', '2027-01-11T08:59:58.766+09:00');
  assert.equal(campaign.badge.textContent, 'まもなく終了');
  campaign.setHidden(true);
  assert.equal(campaign.timers.size, 0);
  campaign.advance('2027-01-11T09:00:00.000+09:00');
  assert.equal(campaign.badge.textContent, 'まもなく終了', '非表示中は画面を更新しない');
  campaign.setHidden(false);
  assert.equal(campaign.badge.textContent, '終了', '再度見た瞬間に期限を反映');
  campaign.resume();
  campaign.setHidden(false);
  assert.equal(campaign.timers.size, 1, 'visibilitychange と pageshow の両方を受けても予約は1つ');

  const restored = openCard('diamond-valley-2026', '2027-01-11T08:59:58.766+09:00');
  restored.jump('2027-01-11T09:15:00.000+09:00');
  restored.resume();
  assert.equal(restored.badge.textContent, '終了', 'タイマーが停止した履歴復元でも、再表示した時点で判定');
  assert.equal(restored.timers.size, 1);
});

test('特典の移動は編集リンクだけを対象とし、時刻更新・同意拒否・外部URLを集計に混ぜない', () => {
  const { createAnalyticsRuntime, eventCalls } = require('./helpers/analytics-runtime.cjs');
  const origin = 'https://playpoint-sim.com';
  const { context } = createAnalyticsRuntime({
    consentStatus: 'granted', ready: true,
    location: { href: origin + '/latest/', origin, pathname: '/latest/', search: '' }
  });
  const node = () => ({
    dataset: {}, setAttribute() {}, focus() {}, querySelector: () => ({}),
    addEventListener(type, fn) { this[type] = fn; }
  });
  const tabs = ['active', 'upcoming', 'all', 'ended'].map(filter => ({ ...node(), dataset: { filter } }));
  const grid = node(), card = node(), rank = node(), pass = node();
  const links = ['/articles/news.html?q=private#notice', 'https://example.org/?id=private', '#more'].map((href, i) => ({
    ...node(), href: new URL(href, context.location.href).href,
    hasAttribute: key => key === 'data-benefit-reference' && i === 1
  }));
  grid.children = [card];
  card.dataset.benefitId = 'weekly-points';
  card.parentElement = grid;
  card.querySelectorAll = () => links;
  const nodes = { '#benefit-panel .benefit-grid': grid, '#benefit-rank': rank, '#benefit-pass': pass };
  context.document.querySelector = () => ({
    querySelector: key => nodes[key] || node(),
    querySelectorAll: key => key === '[role="tab"]' ? tabs : [card]
  });
  let tick;
  context.setTimeout = fn => { tick = fn; return 1; };
  context.clearTimeout = () => {};
  vm.runInContext(fs.readFileSync(path.join(root, 'latest/hub.js'), 'utf8'), context);
  const clicks = () => Array.from(eventCalls(context, 'lp_related_link_clicked'));
  tabs[0].click();
  tick();
  tabs[1].click();
  links[0].click({});
  assert.equal(clicks().length, 0);
  tabs[1].keydown({ key: 'ArrowRight', preventDefault() {} });
  rank.value = 'gold';
  rank.change();
  assert.deepEqual(Array.from(eventCalls(context, 'benefit_filter_changed')), [
    { benefit_tab: 'upcoming', results_count: 0 },
    { benefit_tab: 'all', results_count: 1 },
    { benefit_tab: 'all', results_count: 1, rank_filter: 'gold', pass_filter: 'all' }
  ]);
  for (const link of links) link.click({});
  assert.deepEqual(clicks(), [
    { source_path: '/latest/', target_path: '/articles/news.html', link_context: 'benefit/all/internal/action/weekly-points' },
    { source_path: '/latest/', link_context: 'benefit/all/external/source/weekly-points' },
    { source_path: '/latest/', link_context: 'benefit/all/section/action/weekly-points' }
  ]);
  links[0].click({ defaultPrevented: true });
  links[0].href = origin + '/changed/';
  links[0].click({});
  context.PlayPointConsent.getStatus = () => 'denied';
  links[1].click({});
  tabs[3].click();
  assert.equal(clicks().length, 3);
  assert.equal(eventCalls(context, 'benefit_filter_changed').length, 3);
});
