'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const { auditSeoHeads, ORIGIN } = require('../scripts/seo-head-audit.cjs');

const ROOT = path.resolve(__dirname, '..');
const read = relativePath => fs.readFileSync(path.join(ROOT, relativePath), 'utf8');

test('full submitted SEO head, hreflang, OGP, JSON-LD, internal-link, and CLS image audit passes with zero errors and warnings', () => {
  const report = auditSeoHeads(ROOT);
  assert.ok(report.submittedUrlCount >= 450, `Expected at least 450 submitted URLs, got ${report.submittedUrlCount}`);
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.warnings, []);
});

test('international top pages declare exact x-default to /en/, localized lang, and og:locale:alternate sets', () => {
  for (const [file, expectedLang, expectedLocale] of [
    ['index.html', 'ja', 'ja_JP'],
    ['en/index.html', 'en', 'en_US'],
    ['ko/index.html', 'ko', 'ko_KR'],
    ['tw/index.html', 'zh-TW', 'zh_TW'],
    ['hk/index.html', 'zh-HK', 'zh_HK'],
    ['in/index.html', 'en-IN', 'en_IN']
  ]) {
    const html = read(file);
    assert.match(html, new RegExp(`<html\\b[^>]*lang="${expectedLang}"`, 'i'), file);
    assert.match(html, new RegExp(`<meta\\s+property="og:locale"\\s+content="${expectedLocale}"`, 'i'), file);
    assert.ok(html.includes(`<link rel="alternate" hreflang="x-default" href="${ORIGIN}/en/">`), `${file} x-default`);
    assert.ok(html.includes('<meta property="og:locale:alternate"'), `${file} og:locale:alternate`);
  }
});

test('Wave 5 game pages and attention.html contain zero Japanese metadata leaks and use zh-TW instead of zh-Hant', () => {
  const twEfootball = read('tw/games/efootball/index.html');
  assert.match(twEfootball, /^<!doctype html>\s*<html lang="zh-TW">/i);
  assert.ok(!/hreflang="zh-Hant"/i.test(twEfootball));
  assert.ok(!/"inLanguage":"zh-Hant"/i.test(twEfootball));
  assert.match(twEfootball, /<meta name="author" content="Katakata"\s*\/?>/i);
  assert.match(twEfootball, /<meta property="og:site_name" content="Google Play Points 計算器"\s*\/?>/i);
  assert.match(twEfootball, new RegExp(`<link rel="alternate" hreflang="x-default" href="${ORIGIN}/en/games/efootball/"\\s*/?>`));

  const attention = read('attention.html');
  assert.match(attention, /<html lang="en">/i);
  assert.ok(!/かたかた|利用上の注意点/.test(attention.split('</head>')[0]));
});

test('Gakuen Idolmaster Japanese and Taiwan articles maintain reciprocal hreflang alternates', () => {
  const ja = read('articles/2026-09-26-gakumas-webshop-google-play.html');
  const tw = read('tw/articles/gakuen-idolmaster-japan-google-play-vs-web-shop.html');
  const jaUrl = `${ORIGIN}/articles/2026-09-26-gakumas-webshop-google-play.html`;
  const twUrl = `${ORIGIN}/tw/articles/gakuen-idolmaster-japan-google-play-vs-web-shop.html`;

  assert.ok(ja.includes(`<link rel="alternate" hreflang="zh-TW" href="${twUrl}">`));
  assert.ok(tw.includes(`<link rel="alternate" hreflang="ja" href="${jaUrl}">`));
});

test('structural metadata, breadcrumbs, clean internal links, and sidebar image dimensions are present', () => {
  for (const file of [
    'points-cost/index.html',
    'blog/page/2/index.html',
    'latest/index.html',
    'author/katakata.html',
    'compare/earning-rates/index.html'
  ]) {
    const html = read(file);
    assert.ok(html.includes('max-image-preview:large'), `${file} robots`);
    assert.ok(html.includes('"@type":"BreadcrumbList"') || html.includes('"@type": "BreadcrumbList"'), `${file} BreadcrumbList`);
  }

  for (const file of ['blog/index.html', 'blog/page/2/index.html']) {
    const html = read(file);
    assert.ok(!/href="[^"]*index\.html"/i.test(html), `${file} contains index.html href`);
    assert.match(html, /class="sidebar-popular-thumb[^"]*"><img\b[^>]*\bwidth="\d+"\s+height="\d+"/i, `${file} sidebar img dimensions`);
  }
});

test('international article hubs expose synced descriptions, Blog JSON-LD, clean RSS/Atom feeds, and regional hub redirects', () => {
  for (const locale of ['en', 'ko', 'tw']) {
    const html = read(`${locale}/articles/index.html`);
    const desc = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] || '';
    const ogDesc = html.match(/<meta\s+property="og:description"\s+content="([^"]*)"/i)?.[1] || '';
    const twDesc = html.match(/<meta\s+name="twitter:description"\s+content="([^"]*)"/i)?.[1] || '';
    assert.ok(desc.length > 0, `${locale}: hub meta description missing`);
    assert.equal(ogDesc, desc, `${locale}: hub og:description must match description`);
    assert.equal(twDesc, desc, `${locale}: hub twitter:description must match description`);

    assert.match(html, /"@type"\s*:\s*\[\s*"CollectionPage"\s*,\s*"Blog"\s*\]/, `${locale}: hub JSON-LD must include CollectionPage and Blog`);
    assert.match(
      html,
      new RegExp(`<link\\b[^>]*type="application/rss\\+xml"[^>]*href="${ORIGIN}/${locale}/feed\\.xml"`, 'i'),
      `${locale}: hub missing RSS alternate link`
    );
    assert.match(
      html,
      new RegExp(`<link\\b[^>]*type="application/atom\\+xml"[^>]*href="${ORIGIN}/${locale}/atom\\.xml"`, 'i'),
      `${locale}: hub missing Atom alternate link`
    );

    const rss = read(`${locale}/feed.xml`);
    const atom = read(`${locale}/atom.xml`);
    assert.ok(rss.includes('<item>'), `${locale}/feed.xml has no items`);
    assert.ok(atom.includes('<entry>'), `${locale}/atom.xml has no entries`);
    assert.doesNotMatch(rss, /&amp;(?:amp|quot|#)/, `${locale}/feed.xml has double-escaped entities`);
    assert.doesNotMatch(atom, /&amp;(?:amp|quot|#)/, `${locale}/atom.xml has double-escaped entities`);
  }

  const htaccess = read('.htaccess');
  assert.ok(htaccess.includes('RewriteRule ^hk/articles/?$ /tw/articles/ [R=301,L,NE]'), '.htaccess missing /hk/articles/ 301 redirect');
  assert.ok(htaccess.includes('RewriteRule ^in/articles/?$ /en/articles/ [R=301,L,NE]'), '.htaccess missing /in/articles/ 301 redirect');

  assert.match(read('hk/google-play-points-guide.html'), /hreflang="x-default"/i, 'hk guide missing x-default');
  assert.match(read('in/google-play-points-guide.html'), /hreflang="x-default"/i, 'in guide missing x-default');
});
