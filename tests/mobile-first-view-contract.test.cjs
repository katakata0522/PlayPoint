'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { APP_MODULE_FILES } = require('../scripts/asset-sync.cjs');
const { runEsmProbe, ORIGIN } = require('./helpers/runtime-esm.cjs');
const { createRuntime: createServiceWorkerRuntime } = require('./helpers/service-worker-runtime.cjs');
const { loadConfigs } = require('./helpers/playpoint-calculator-test-context.cjs');

const root = path.resolve(__dirname, '..');
const read = relativePath => fs.readFileSync(path.join(root, relativePath), 'utf8');

function createClassList(initial = []) {
  const values = new Set(initial);
  return {
    add(...names) { names.forEach(name => values.add(name)); },
    remove(...names) { names.forEach(name => values.delete(name)); },
    contains(name) { return values.has(name); },
    toggle(name) {
      if (values.has(name)) {
        values.delete(name);
        return false;
      }
      values.add(name);
      return true;
    }
  };
}

function loadFirstView({ search = '', language = 'en-US', region = 'JP' } = {}) {
  const elements = new Map();
  const queryMap = new Map();
  const listeners = new Map();
  const mediaListeners = new Map();
  const document = {
    documentElement: { lang: 'en', dataset: {} },
    getElementById(id) { return elements.get(id) || null; },
    addEventListener(type, handler) { listeners.set(type, handler); },
    querySelector(selector) { return queryMap.get(selector) || null; },
    querySelectorAll(selector) {
      if (selector === '.region-switch [data-region-recommended="true"]') {
        return [...queryMap.values()].filter(element => element?.dataset?.regionRecommended === 'true');
      }
      return [];
    }
  };
  const window = {
    location: { search },
    matchMedia() {
      return {
        matches: true,
        addEventListener(type, handler) { mediaListeners.set(type, handler); }
      };
    }
  };
  const sessionValues = new Map();
  const localValues = new Map();
  const sessionStorage = {
    getItem(key) { return sessionValues.get(key) ?? null; },
    setItem(key, value) { sessionValues.set(key, String(value)); }
  };
  const localStorage = {
    getItem(key) { return localValues.get(key) ?? null; },
    setItem(key, value) { localValues.set(key, String(value)); }
  };
  const STATE = {
    currentRegion: region,
    dom: {
      languageSuggestionBanner: { classList: createClassList() },
      closeLangBannerBtn: null
    }
  };
  const CONSTANTS = {
    CLASS_HIDDEN: 'hidden',
    STORAGE_REGION_KEY: 'playpointRegion'
  };
  const context = {
    REGION_RULES: require('../js/region-rules.js').REGION_RULES,
    document,
    window,
    sessionStorage,
    localStorage,
    navigator: { language, userLanguage: '' },
    STATE,
    CONSTANTS,
    URLSearchParams,
    console: { error() {} }
  };
  const source = read('js/first-view.js')
    .replace(/^import\s+.*$/gm, '')
    .replace(/^export\s+/gm, '')
    .concat('\n;globalThis.__firstView = { shouldAutoOpenAdvancedSettings, enhanceCalculatorAdvancedSettings, getSuggestedRegionForBrowserLanguage, checkLanguageSuggestion, getLastMainCalculationForRegion, saveLastMainCalculationForRegion, sameCalculationContext, formatLastCalculationText };');
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'first-view.js' });

  return {
    api: context.__firstView,
    document,
    window,
    elements,
    queryMap,
    listeners,
    mediaListeners,
    STATE,
    sessionStorage,
    localStorage,
    navigator: context.navigator
  };
}

function installAdvancedSettings(fixture) {
  const toggleListeners = [];
  const toggle = {
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = String(value); },
    addEventListener(type, handler) { if (type === 'click') toggleListeners.push(handler); }
  };
  const body = {
    inert: false,
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = String(value); }
  };
  const container = {
    dataset: {},
    classList: createClassList(),
    querySelector(selector) {
      return selector === '.calculator-advanced-settings__toggle' ? toggle : null;
    }
  };
  fixture.elements.set('calculator-advanced-settings', container);
  fixture.elements.set('calculator-advanced-settings-body', body);
  return { container, body, toggle, toggleListeners };
}


test('first-view runtimeは既存の計算入力DOMを再生成せず詳細設定だけを拡張する', () => {
  const fixture = loadFirstView({ search: '?mode=main&multiplier=3' });
  const existingInputs = new Map([
    ['currentStatus', { id: 'currentStatus' }],
    ['targetStatus', { id: 'targetStatus' }],
    ['neededPoints', { id: 'neededPoints' }],
    ['baseRate', { id: 'baseRate' }],
    ['multiplier', { id: 'multiplier' }]
  ]);
  for (const [id, element] of existingInputs) fixture.elements.set(id, element);
  installAdvancedSettings(fixture);

  fixture.api.enhanceCalculatorAdvancedSettings();

  for (const [id, element] of existingInputs) {
    assert.strictEqual(fixture.document.getElementById(id), element, `${id}: first-view runtime replaced the existing input node`);
  }
});

test('キャンペーン条件付きURLは詳細設定を実際に開き、モバイル折りたたみ状態を同期する', () => {
  const fixture = loadFirstView({ search: '?mode=main&multiplier=3' });
  const { container, body, toggle, toggleListeners } = installAdvancedSettings(fixture);

  const result = fixture.api.enhanceCalculatorAdvancedSettings();

  assert.equal(result, container);
  assert.equal(container.classList.contains('is-open'), true);
  assert.equal(container.dataset.playpointBound, 'true');
  assert.equal(toggle.attributes['aria-expanded'], 'true');
  assert.equal(body.attributes['aria-hidden'], 'false');
  assert.equal(body.inert, false);
  assert.equal(toggleListeners.length, 1);

  toggleListeners[0]();
  assert.equal(container.classList.contains('is-open'), false);
  assert.equal(toggle.attributes['aria-expanded'], 'false');
  assert.equal(body.attributes['aria-hidden'], 'true');
  assert.equal(body.inert, true);

  fixture.api.enhanceCalculatorAdvancedSettings();
  assert.equal(toggleListeners.length, 1, 'binding must stay idempotent');
});

test('詳細設定の自動展開判定はmainかつ倍率1超だけを許可する', () => {
  const { api } = loadFirstView();
  assert.equal(api.shouldAutoOpenAdvancedSettings('?mode=main&multiplier=2'), true);
  assert.equal(api.shouldAutoOpenAdvancedSettings('?mode=main&multiplier=1'), false);
  assert.equal(api.shouldAutoOpenAdvancedSettings('?mode=reverse&multiplier=3'), false);
  assert.equal(api.shouldAutoOpenAdvancedSettings('?mode=main&multiplier=bad'), false);
});

test('地域提案は国まで明示されたブラウザlocaleだけを既存ボタンへ反映する', () => {
  const fixture = loadFirstView({ language: 'en-US', region: 'JP' });
  const usButton = {
    dataset: {},
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; }
  };
  fixture.queryMap.set('.region-switch > button[data-region="US"]', usButton);

  fixture.api.checkLanguageSuggestion();

  assert.equal(fixture.STATE.dom.languageSuggestionBanner.classList.contains('hidden'), true);
  assert.equal(usButton.dataset.regionRecommended, 'true');
  assert.ok(usButton.attributes['aria-description']);

  const mappings = {
    'en-US': 'US',
    'en-IN': 'IN',
    'ko-KR': 'KR',
    'zh-TW': 'TW',
    'zh-HK': 'HK'
  };
  for (const [locale, expected] of Object.entries(mappings)) {
    assert.equal(fixture.api.getSuggestedRegionForBrowserLanguage(locale), expected);
  }
  for (const ambiguous of ['en', 'ko', 'zh', 'fr-FR']) {
    assert.equal(fixture.api.getSuggestedRegionForBrowserLanguage(ambiguous), null);
  }
});


test('キャンペーン初期状態bootstrapはbody前で実行され、mainかつ倍率1超だけを開く', () => {
  const scenarios = [
    ['?mode=main&multiplier=3', 'open'],
    ['?mode=main&multiplier=1', undefined],
    ['?mode=reverse&multiplier=3', undefined],
    ['?mode=main&multiplier=bad', undefined]
  ];

  for (const indexPath of ['index.html', 'en/index.html', 'ko/index.html', 'tw/index.html', 'hk/index.html', 'in/index.html']) {
    const html = read(indexPath);
    const match = html.match(/<script id="playpoint-first-view-state">([\s\S]*?)<\/script>/);
    const body = html.indexOf('<body');
    assert.ok(match, `${indexPath}: first-view state script missing`);
    assert.ok(match.index < body, `${indexPath}: first-view state must run before body`);

    for (const [search, expected] of scenarios) {
      const context = {
        URLSearchParams,
        location: { search },
        document: { documentElement: { dataset: {} } }
      };
      vm.createContext(context);
      vm.runInContext(match[1], context, { filename: `${indexPath}:first-view-state` });
      assert.equal(context.document.documentElement.dataset.playpointAdvancedSettings, expected, `${indexPath}: ${search}`);
    }
  }
});


test('first-viewは実ESM依存・cache改訂・Service Worker先読みに含まれる', async () => {
  const graph = runEsmProbe({ kind: 'graph' });
  const firstViewUrl = `${ORIGIN}/js/first-view.js`;
  assert.ok(graph.some(item => item.url === firstViewUrl), 'first-view.js is not reachable from the active ESM graph');
  assert.ok(APP_MODULE_FILES.includes('js/first-view.js'), 'first-view.js is missing from app module revision inputs');

  const worker = createServiceWorkerRuntime();
  await worker.fireInstall();
  const precache = new Set(worker.addAllCalls.flat().map(item => new URL(item.url, `${ORIGIN}/`).href));
  assert.ok(precache.has(firstViewUrl), 'first-view.js is missing from the actual Service Worker install precache');
  const homeExperienceUrl = read('js/ui.js').match(/import\('(\/js\/home-experience\.js\?v=[a-z0-9]+)'/)?.[1];
  assert.ok(homeExperienceUrl, 'home-experienceは引き続き操作時に動的importする');
  assert.ok(!graph.some(item => new URL(item.url).pathname === '/js/home-experience.js'), 'home-experienceを初期の実行グラフに加えない');
  assert.ok(precache.has(new URL(homeExperienceUrl, ORIGIN).href), '初回圏外でもタブ操作に使えるよう、workerだけが同じ版を保存する');
});

test('前回の通常計算は地域別に端末内へ1件だけ保持し、別地域を上書きしない', () => {
  const fixture = loadFirstView({ region: 'JP' });
  const jp = { region: 'JP', currentStatus: '1.5', currentStatusLabel: 'ゴールド', targetStatus: '4000', targetStatusLabel: 'プラチナ', neededPoints: '1728' };
  const us = { region: 'US', currentStatus: '1.2', currentStatusLabel: 'Gold', targetStatus: '4000', targetStatusLabel: 'Platinum', neededPoints: '900' };

  assert.equal(fixture.api.saveLastMainCalculationForRegion('JP', jp, fixture.localStorage), true);
  assert.equal(fixture.api.saveLastMainCalculationForRegion('US', us, fixture.localStorage), true);
  assert.equal(fixture.api.getLastMainCalculationForRegion('JP', fixture.localStorage).neededPoints, '1728');
  assert.equal(fixture.api.getLastMainCalculationForRegion('US', fixture.localStorage).neededPoints, '900');
  assert.equal(fixture.api.getLastMainCalculationForRegion('JP', fixture.localStorage).baseRate, undefined);
  const custom = { ...jp, baseRate: '2.5', multiplier: '15' };
  fixture.api.saveLastMainCalculationForRegion('JP', custom, fixture.localStorage);
  const restored = fixture.api.getLastMainCalculationForRegion('JP', fixture.localStorage);
  assert.equal(restored.baseRate, '2.5');
  assert.equal(restored.multiplier, '15');
  fixture.api.saveLastMainCalculationForRegion('US', { ...us, multiplier: '15' }, fixture.localStorage);
  assert.equal(fixture.api.getLastMainCalculationForRegion('US', fixture.localStorage).multiplier, undefined);
});

test('同じランク条件の再計算だけ前回との差を表示する', () => {
  const fixture = loadFirstView({ region: 'JP' });
  const previous = { region: 'JP', currentStatus: '1.5', currentStatusLabel: 'ゴールド', targetStatus: '4000', targetStatusLabel: 'プラチナ', neededPoints: '1728' };
  const current = { ...previous, neededPoints: '1200' };
  const changedTarget = { ...current, targetStatus: '15000', targetStatusLabel: 'ダイヤモンド' };

  assert.equal(fixture.api.sameCalculationContext(previous, current), true);
  assert.match(fixture.api.formatLastCalculationText('JP', current, previous), /528pt減/);
  assert.match(fixture.api.formatLastCalculationText('JP', changedTarget, previous), /前回：1,200pt/);
});

test('公開トップのタブ名は実行時の地域設定と一致し、前回値表示は入力を邪魔しない', () => {
  const configs = loadConfigs(true);
  const expected = {
    'index.html': 'JP', 'en/index.html': 'US', 'ko/index.html': 'KR',
    'tw/index.html': 'TW', 'hk/index.html': 'HK', 'in/index.html': 'IN'
  };

  for (const [indexPath, region] of Object.entries(expected)) {
    const html = read(indexPath);
    for (const key of ['tabMain', 'tabReverse', 'tabDiary']) {
      const label = html.match(new RegExp(`data-lang-key="${key}">([^<]+)</button>`))?.[1];
      assert.equal(label, configs[region].uiText[key], indexPath + ': static/runtime tab label mismatch');
    }
    assert.ok(html.includes('id="calculator-last-value"'), indexPath + ': memory UI missing');
    const needed = html.indexOf('id="neededPoints"');
    const calculate = html.indexOf('id="calculateButton"');
    const advanced = html.indexOf('id="calculator-advanced-settings"');
    assert.ok(needed >= 0 && needed < calculate && calculate < advanced, indexPath + ': mobile primary action order');
  }

  const firstView = read('js/first-view.js');
  assert.doesNotMatch(firstView, /ANALYTICS|gtag|dataLayer/, 'raw previous values must not enter analytics code');
  assert.match(read('privacy.html'), /直近の通常計算で入力した現在・目標ステータスと必要ポイント/);
});


test("計算フローはGoogleコア4色を段階と接続へ使う", () => {
  const svg=read('images/calculation-flow-compact.svg');
  for(const hex of ['#4285F4','#EA4335','#FBBC04','#34A853'])assert.ok(svg.toLowerCase().includes(hex.toLowerCase()),hex);
});

test('海外の計算例は地域ルールと実際の計算関数から通貨・対象額を生成する', () => {
  const { renderRegionFlow, REGIONS } = require('../scripts/region-calculation-flow.cjs');
  const { getRegionRule } = require('../js/region-rules.js');
  const { CALC_PURE } = require('../js/calculator-core.js');
  for (const [locale, [region, symbol]] of Object.entries(REGIONS)) {
    const svg = read(`images/calculation-flow-${locale}.svg`);
    const unit = getRegionRule(region).spendUnit;
    const expected = CALC_PURE.computeMainResult({ neededPoints:1728, finalRate:2, spendUnit:unit }).totalAmountNeeded;
    assert.equal(svg, renderRegionFlow(read('images/calculation-flow-compact.svg'), locale));
    assert.ok(svg.includes(`/ ${symbol}${unit.toLocaleString('en-US')}`));
    assert.ok(svg.includes(`${symbol}${expected.toLocaleString('en-US')}`));
    assert.doesNotMatch(svg, /¥|× 2/);
    assert.ok(read(`${locale}/index.html`).includes(`images/calculation-flow-${locale}.svg`));
  }
});

test('トップ下部は機能説明とおすすめ利用場面を分け、目的別の4つのリンクとFAQを残す', () => {
  const html = read('index.html');
  const css = read('style.css');
  const experience = read('js/home-experience.js');
  const compactFlow = read('images/calculation-flow-compact.svg');
  const description = html.match(/<!-- DESCRIPTION_SECTION_START -->([\s\S]*?)<!-- DESCRIPTION_SECTION_END -->/)?.[1] || '';
  const articles = html.match(/<!-- ARTICLE_DRAWER_START -->([\s\S]*?)<!-- ARTICLE_DRAWER_END -->/)?.[1] || '';
  const faq = html.match(/<!-- FAQ_SECTION_START -->([\s\S]*?)<!-- FAQ_SECTION_END -->/)?.[1] || '';

  assert.ok(description.includes('class="home-description-lead"'));
  assert.match(description, /class="home-description-lead"[^>]*>\s*[^<\s]/, '機能説明の導入文が空でないこと');
  assert.match(description, /必要[^<。]*課金額/, '目標までの必要額を計算する説明を保持する');
  assert.match(description, /課金額[^<。]*ポイント/, '課金額から獲得ポイントを求める説明を保持する');
  assert.match(description, /ウィークリーリワード[^<。]*記録/, '週次リワードを記録する説明を保持する');
  assert.doesNotMatch(description, /<br>/);
  assert.match(description, /<strong>こんな人におすすめ<\/strong>/);
  assert.doesNotMatch(description, /<strong>目標ステータス|<strong>5,000円|<strong>毎週のウィークリー|ランクアップ<\/strong>|あと1,000pt。<\/strong>|1年分まとめて振り返りたい<\/strong>/);
  assert.ok(description.includes('class="home-use-cases"'));
  assert.equal((description.match(/<li>/g) || []).length, 4);
  assert.match(description, /ダイヤモンドへの[\s\S]*ランクアップ/);
  assert.match(description, /あと1,000pt/);
  assert.match(description, /5,000円課金したら何ポイント/);
  assert.match(description, /1年分まとめて振り返りたい/);
  assert.doesNotMatch(description, /を、/);
  assert.match(description, /images\/calculation-flow-compact\.svg/);
  assert.match(compactFlow, /1,728 pt/);
  assert.match(compactFlow, /2\.0 pt/);
  assert.match(compactFlow, /¥86,400/);
  assert.doesNotMatch(compactFlow, /POINTS|RATE|ESTIMATE|GOAL GAP|REWARD CONDITION|SPENDING GUIDE/);

  assert.equal((articles.match(/home-rank-card--/g) || []).length, 4);
  for (const rank of ['silver', 'gold', 'platinum', 'diamond']) {
    assert.ok(articles.includes(`home-rank-card--${rank}`), `missing rank card style: ${rank}`);
  }
  assert.equal((articles.match(/class="home-rank-hint"/g) || []).length, 4);
  assert.ok(articles.includes('class="home-guide-shortcuts"'));
  const articleHrefs = [...articles.matchAll(/class="article-link-card[^"]*" href="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(articleHrefs, [
    "articles/2025-12-25-diamond-worth-it.html",
    "articles/2026-07-31-google-play-quests.html",
    "articles/2025-12-25-best-use.html",
    "/campaign/diamond-valley-2026/"
]);
  for (const href of articleHrefs) {
    const file = href.endsWith('/') ? path.join(href, 'index.html') : href;
    assert.ok(read(file).includes('<html'), href);
  }
  assert.match(articles, /目的から選ぶおすすめ記事/);

  assert.equal((faq.match(/<details class="faq-item">/g) || []).length, 3);
  assert.match(faq, /このサイトはGoogle公式のサービスですか？/);
  assert.match(faq, /個人運営の非公式サイト/);
  assert.match(faq, /Google Playアプリ/);
  assert.match(faq, /Google公式ヘルプ/);
  assert.match(faq, /たびたび出てくる「1,728」って何ですか？/);
  assert.match(faq, /info\.html#about-section/);
  assert.match(faq, /入力した内容やウィークリー記録はどこに保存されますか/);
  assert.match(faq, /今使っている端末のブラウザ内に保存/);
  assert.match(faq, /運営者のサーバーやGoogleアカウントには自動保存されません/);
  assert.match(faq, /「書き出し」でバックアップ/);
  assert.doesNotMatch(faq, /計算結果どおりのポイントが必ず付与されますか/);
  assert.ok(faq.indexOf('このサイトはGoogle公式') < faq.indexOf('たびたび出てくる「1,728」って何ですか？'));

  assert.match(css, /\.home-secondary-section\s*\{/);
  assert.match(css, /\.home-rank-links\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(experience, /\.home-use-cases\{/);
  assert.match(experience, /\.home-rank-card--silver\{/);
  assert.match(experience, /\.home-rank-card--gold\{/);
  assert.match(experience, /\.home-rank-card--platinum\{/);
  assert.match(experience, /\.home-rank-card--diamond\{/);
});
