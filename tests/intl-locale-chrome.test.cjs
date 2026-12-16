'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function visibleText(fragment) {
  return String(fragment)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function anchorTextForHref(html, href) {
  const match = html.match(new RegExp(`<a\\b[^>]*\\bhref="${escapeRegExp(href)}"[^>]*>([\\s\\S]*?)<\\/a>`, 'i'));
  return match ? visibleText(match[1]) : null;
}

function anchorTextsForHref(html, href) {
  return [...html.matchAll(new RegExp(`<a\\b[^>]*\\bhref="${escapeRegExp(href)}"[^>]*>([\\s\\S]*?)<\\/a>`, 'gi'))]
    .map(match => visibleText(match[1]));
}

function anchorTextForHrefSuffix(html, suffix) {
  const match = html.match(new RegExp(`<a\\b[^>]*\\bhref="[^"]*${escapeRegExp(suffix)}"[^>]*>([\\s\\S]*?)<\\/a>`, 'i'));
  return match ? visibleText(match[1]) : null;
}

test('海外記事JSは日本語CTA・公式注記・日本語パンくずを差し込まない', () => {
  const source = read('blog/article.js');
  // This is an architecture/runtime ownership guard: article chrome is injected by
  // JavaScript, so the source boundary itself matters in addition to published HTML.
  assert.match(source, /Check this guide against your own numbers/);
  assert.match(source, /href: '\/en\/'/);
  assert.match(source, /listUrl: 'https:\/\/playpoint-sim\.com\/en\/articles\/'/);
  assert.match(source, /if \(getLocale\(\) !== 'ja'\) return;/);
  assert.ok(source.includes("list: 'Guides'"));
  assert.ok(source.includes("site: 'Google Play Points Calculator'"));
});

test('海外LPのGuidesは公開HTMLで各言語の記事一覧を指す', () => {
  const cases = [
    ['en/status/gold/index.html', '/en/articles/', 'Guides'],
    ['ko/status/gold/index.html', '/ko/articles/', '가이드'],
    ['tw/status/gold/index.html', '/tw/articles/', '指南']
  ];

  for (const [file, href, label] of cases) {
    const html = read(file);
    assert.equal(anchorTextForHref(html, href), label, `${file}: localized Guides link`);
    assert.notEqual(anchorTextForHref(html, '/blog/'), label, `${file}: must not fall back to Japanese blog`);
  }
});

test('フッターの法務リンクは公開HTMLで言語別の意味と適切な参照先を保つ', () => {
  const cases = [
    {
      file: 'status/gold/index.html',
      privacy: /プライバシ/,
      terms: /利用規約/,
      hrefPrefix: '/',
      marker: null
    },
    {
      file: 'en/status/gold/index.html',
      privacy: /Privacy/i,
      terms: /Terms/i,
      hrefPrefix: '/en/',
      marker: null
    },
    {
      file: 'ko/status/gold/index.html',
      privacy: /개인정보/,
      terms: /약관/,
      hrefPrefix: '/ko/',
      marker: null
    },
    {
      file: 'tw/status/gold/index.html',
      privacy: /隱私/,
      terms: /條款/,
      hrefPrefix: '/tw/',
      marker: null
    },
    {
      file: 'games/genshin/index.html',
      privacy: /プライバシ/,
      terms: /利用規約/,
      hrefPrefix: '/',
      marker: null
    },
    {
      file: 'en/games/genshin/index.html',
      privacy: /Privacy/i,
      terms: /Terms/i,
      hrefPrefix: '/en/',
      marker: null
    }
  ];

  for (const { file, privacy, terms, hrefPrefix, marker } of cases) {
    const html = read(file);
    const privacyText = anchorTextForHrefSuffix(html, `${hrefPrefix}privacy.html`);
    const termsText = anchorTextForHrefSuffix(html, `${hrefPrefix}terms.html`);
    assert.ok(privacyText, `${file}: privacy link`);
    assert.ok(termsText, `${file}: terms link`);
    assert.match(privacyText, privacy, `${file}: privacy semantics`);
    assert.match(termsText, terms, `${file}: terms semantics`);
    if (marker) {
      assert.match(privacyText, marker, `${file}: privacy Japanese-only marker`);
      assert.match(termsText, marker, `${file}: terms Japanese-only marker`);
    } else if (hrefPrefix !== '/') {
      assert.doesNotMatch(privacyText, /\(Japanese\)|\(일본어\)|\(日文\)/, `${file}: localized privacy should not carry Japanese marker`);
      assert.doesNotMatch(termsText, /\(Japanese\)|\(일본어\)|\(日文\)/, `${file}: localized terms should not carry Japanese marker`);
    }
  }
});

test('ゲーム計算機のコピー完了表示は言語別設定を利用する', () => {
  const sim = read('games/game-sim.js');
  // The simulator is an IIFE without an exported locale helper. Keep a narrow
  // wiring guard instead of restructuring production solely for testability.
  assert.match(sim, /copiedAlert: '✅ Copied!'/);
  assert.match(sim, /cfg\.copiedAlert/);
  assert.ok(!sim.includes("btnCopyLink.innerHTML = '<span>✅ コピー完了！</span>'"));
});

test('海外points-costの計算機リンクは各言語トップを指す', () => {
  const cases = [
    ['en/points-cost/index.html', '/en/', 'Level-up calculator'],
    ['ko/points-cost/index.html', '/ko/', '등급 달성 계산기'],
    ['tw/points-cost/index.html', '/tw/', '升級金額計算機']
  ];

  for (const [file, href, label] of cases) {
    const html = read(file);
    assert.ok(anchorTextsForHref(html, href).includes(label), `${file}: localized calculator link`);
    assert.ok(!anchorTextsForHref(html, '/').includes(label), `${file}: must not fall back to Japanese root`);
  }
});

function usRuntimeLinkText(configSource, key) {
  const usBlock = configSource.split("'US':")[1];
  assert.ok(usBlock, 'js/config.js US block is missing');
  const match = usBlock.match(new RegExp(`${key}: \\{ text: "([^"]+)"`));
  assert.ok(match, `js/config.js US ${key} is missing`);
  return match[1];
}

test('記事・LPの計算機判定は共通analytics境界へ集約し6地域を扱う', () => {
  const analytics = read('js/analytics-core.js');
  const article = read('blog/article.js');
  const intent = read('js/intent-tracking.js');

  for (const calculatorPath of ['/', '/en/', '/ko/', '/tw/', '/hk/', '/in/']) {
    assert.ok(analytics.includes(`'${calculatorPath}'`), `analytics core missing: ${calculatorPath}`);
  }
  // Deliberately static: the contract is that both callers use the shared
  // architecture boundary rather than reimplementing destination logic locally.
  assert.match(article, /analytics\.isCalculatorDestination\(url\)/);
  assert.match(intent, /analytics\.isCalculatorDestination\(url\)/);
  assert.doesNotMatch(article, /function isCalculatorDestination/);
  assert.doesNotMatch(intent, /function isCalculatorDestination/);
});

test('英語トップの日本語ページ導線は日本語だと分かるランタイム表記と一致する', () => {
  const { createLocales } = require('../scripts/locale-config.cjs');
  const runtime = read('js/config.js');
  const homepage = read('en/index.html');
  const generated = createLocales().en.staticText;
  const markedKeys = ['linkQA', 'linkLatest'];

  for (const key of markedKeys) {
    const expected = usRuntimeLinkText(runtime, key);
    assert.match(expected, /\(Japanese\)/, `${key} runtime label must mark the Japanese-only page`);
    assert.equal(generated[key], expected, `locale-config.cjs en.${key} lags js/config.js`);
    assert.ok(
      homepage.includes(`data-lang-key="${key}">${expected}<`),
      `en/index.html baked ${key} lags js/config.js`
    );
  }
});

test('6地域計算機トップの法務リンクは各国の法務ページを指し静的・ランタイム表記が一致する', () => {
  const { loadConfigs } = require('./helpers/playpoint-calculator-test-context.cjs');
  const { createLocales } = require('../scripts/locale-config.cjs');
  const { hasExplicitTargetMarker } = require('../scripts/navigation-source-map.cjs');
  const runtimeConfigs = loadConfigs(true);
  const locales = createLocales();
  const cases = [
    { region: 'JP', file: 'index.html', localeKey: null, privacy: '/privacy.html', terms: '/terms.html' },
    { region: 'US', file: 'en/index.html', localeKey: 'en', privacy: '/en/privacy.html', terms: '/en/terms.html' },
    { region: 'KR', file: 'ko/index.html', localeKey: 'ko', privacy: '/ko/privacy.html', terms: '/ko/terms.html' },
    { region: 'TW', file: 'tw/index.html', localeKey: 'tw', privacy: '/tw/privacy.html', terms: '/tw/terms.html' },
    { region: 'HK', file: 'hk/index.html', localeKey: null, privacy: '/tw/privacy.html', terms: '/tw/terms.html', fallbackMarker: 'tw' },
    { region: 'IN', file: 'in/index.html', localeKey: null, privacy: '/en/privacy.html', terms: '/en/terms.html', fallbackMarker: 'en' }
  ];

  for (const { region, file, localeKey, privacy, terms, fallbackMarker } of cases) {
    const html = read(file);
    const uiText = runtimeConfigs[region].uiText;
    for (const [key, expectedPath] of [['linkPrivacy', privacy], ['linkTerms', terms]]) {
      const runtimeLink = uiText[key];
      const resolvedRuntimePath = new URL(runtimeLink.href, 'https://playpoint-sim.com/' + (file === 'index.html' ? '' : file)).pathname;
      assert.equal(resolvedRuntimePath, expectedPath, `${region} runtime ${key} path`);
      if (localeKey) {
        assert.equal(locales[localeKey].staticText[key], runtimeLink.text, `${region} staticText ${key}`);
      }
      const match = html.match(new RegExp(`<a\\b[^>]*href="([^"]+)"[^>]*data-lang-key="${key}"[^>]*>([^<]+)<\\/a>`));
      assert.ok(match, `${region} static ${key} missing`);
      const resolvedStaticPath = new URL(match[1], 'https://playpoint-sim.com/' + (file === 'index.html' ? '' : file)).pathname;
      assert.equal(resolvedStaticPath, expectedPath, `${region} static ${key} path`);
      assert.equal(match[2], runtimeLink.text, `${region} baked ${key} text`);
      if (fallbackMarker) {
        assert.ok(hasExplicitTargetMarker(runtimeLink.text, fallbackMarker), `${region} ${key} must mark fallback language`);
      } else {
        assert.doesNotMatch(runtimeLink.text, /\(Japanese\)|\(일본어\)|\(日文\)/, `${region} ${key} must not carry Japanese marker`);
      }
    }
  }
});

test('日本語ブログ一覧と祭記事フッターは英語のPrivacy/Termsを使わない', () => {
  for (const file of [
    'blog/index.html',
    'articles/2026-08-17-tgs-google-play-vip.html',
    'articles/2026-08-17-diamond-valley-festival-guide.html'
  ]) {
    const html = read(file);
    assert.ok(!html.includes('>Privacy</a>'), `${file}: English Privacy remains`);
    assert.ok(!html.includes('>Terms</a>'), `${file}: English Terms remains`);
    assert.ok(html.includes('>プライバシーポリシー</a>'), `${file}: Japanese privacy label missing`);
    assert.ok(html.includes('>利用規約</a>'), `${file}: Japanese terms label missing`);
  }
});
