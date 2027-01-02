'use strict';

// Phase 1 regression guard: trust pages must stay aligned with shipped behavior.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {
  getIntlAmountHumanSitemapLabels
} = require('../scripts/intl-seo-pages.cjs');
const {
  syncHumanSitemapRegionalAmountLabels
} = require('../scripts/sitemap-sync.cjs');

const ROOT = path.resolve(__dirname, '..');
const read = relativePath => fs.readFileSync(path.join(ROOT, relativePath), 'utf8');

test('privacy pages describe the advertising services that are actually shipped and omit removed Rakuten Affiliate', () => {
  for (const [file, forbidden] of [
    ['privacy.html', ['楽天アフィリエイト', 'アフィリエイトリンク', '各種アフィリエイトプログラム', '各携帯電話会社等']],
    ['en/privacy.html', ['Rakuten Affiliate', 'Rakuten Ichiba']],
    ['ko/privacy.html', ['라쿠텐 제휴', 'Rakuten Affiliate']],
    ['tw/privacy.html', ['Rakuten Affiliate', '日本樂天']]
  ]) {
    const html = read(file);
    assert.ok(html.includes('Google AdSense'), `${file} must describe Google AdSense`);
    for (const phrase of forbidden) {
      assert.ok(!html.includes(phrase), `${file} must not include removed phrase: ${phrase}`);
    }
  }
});

test('terms and privacy pages avoid unlawful blanket disclaimers across all 4 locales', () => {
  for (const [file, required, forbidden] of [
    ['terms.html', ['故意または重過失', '公式決済画面', 'Google、各ゲーム運営会社、各種オンラインストア等'], ['一切責任を負いません', '一切の責任を負いません']],
    ['privacy.html', ['故意または重過失', '公式決済画面', 'Google、各ゲーム運営会社、各種オンラインストア等'], ['一切の責任を負いかねます', '一切の責任を負いません']],
    ['en/terms.html', ['willful misconduct or gross negligence', 'always take precedence', 'Google, game publishers, online retailers, etc.'], ['shall not be liable for any damages', 'assumes no responsibility for transactions']],
    ['en/privacy.html', ['willful misconduct or gross negligence', 'always take precedence', 'Google, game publishers, online retailers, etc.'], ['assumes no responsibility for damages']],
    ['ko/terms.html', ['고의 또는 중대한 과실', '항상 Google Play 결제 화면', 'Google, 각 게임 운영사, 각종 온라인 스토어 등'], ['손해에 대해 책임을 지지 않습니다']],
    ['ko/privacy.html', ['고의 또는 중대한 과실', '항상 Google Play 결제 화면', 'Google, 각 게임 운영사, 각종 온라인 스토어 등'], ['손해에 대해 운영자는 책임을 지지 않습니다']],
    ['tw/terms.html', ['故意或重大過失', '一律以 Google Play 結帳畫面', 'Google、各遊戲營運商、各類線上商店等'], ['不負任何責任']],
    ['tw/privacy.html', ['故意或重大過失', '一律以 Google Play 結帳頁面', 'Google、各遊戲營運商、各類線上商店等'], ['一切損害，營運者不負賠償責任']]
  ]) {
    const html = read(file);
    for (const phrase of required) {
      assert.ok(html.includes(phrase), `${file} missing required compliance phrase: ${phrase}`);
    }
    for (const phrase of forbidden) {
      assert.ok(!html.includes(phrase), `${file} still contains blanket disclaimer: ${phrase}`);
    }
  }
});

test('terms page does not assume user registration or stored account contact details', () => {
  const html = read('terms.html');
  assert.ok(html.includes('当サイトは、利用登録をせずにご利用いただけます。'));
  assert.ok(!html.includes('登録された情報への通知'));
  assert.ok(!html.includes('連絡先の変更を届け出ない限り'));
  assert.ok(html.includes('お問い合わせ時に提供された連絡先'));
});

test('human sitemap exposes regional calculator hubs instead of duplicating every amount shortcut', () => {
  const html = read('sitemap.html');
  const labels = getIntlAmountHumanSitemapLabels();
  for (const [locale, label] of Object.entries(labels)) {
    assert.ok(
      html.includes(`<a href="${locale}/">`),
      `${locale} calculator hub must remain discoverable; generated amount label remains ${label}`
    );
  }
  assert.ok(!html.includes('English: 10,000 yen points estimate'));
  assert.ok(!html.includes('한국어: 10,000엔 포인트 계산'));
  assert.ok(!html.includes('繁體中文: 10,000 日圓點數'));
});

test('human sitemap regional amount sync is deterministic', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'playpoint-trust-'));
  try {
    fs.writeFileSync(path.join(dir, 'sitemap.html'), [
      '<ul>',
      '  <li><a href="en/amount/10000/">stale</a></li>',
      '  <li><a href="ko/amount/10000/">stale</a></li>',
      '  <li><a href="tw/amount/10000/">stale</a></li>',
      '</ul>',
      ''
    ].join('\n'));

    assert.equal(syncHumanSitemapRegionalAmountLabels(dir), 3);
    assert.equal(syncHumanSitemapRegionalAmountLabels(dir), 0);

    const html = fs.readFileSync(path.join(dir, 'sitemap.html'), 'utf8');
    for (const [locale, label] of Object.entries(getIntlAmountHumanSitemapLabels())) {
      assert.ok(html.includes(`<a href="${locale}/amount/10000/">${label}</a>`));
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
