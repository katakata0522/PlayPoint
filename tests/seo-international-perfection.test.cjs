'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const {
  auditSeoHeads, ORIGIN, parseAttributes, normalizeText, sitemapFilesFromRobots, urlToLocalHtml
} = require('../scripts/seo-head-audit.cjs');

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

test('overseas pages keep synced titles, descriptions, JSON-LD descriptions, canonical site names, and fresh sitemap lastmod dates', () => {
  const metaMap = head => {
    const out = new Map();
    for (const match of head.matchAll(/<meta\b[^>]*>/gi)) {
      const attrs = parseAttributes(match[0]);
      const key = (attrs.property || attrs.name || '').toLowerCase();
      if (key && attrs.content !== undefined && !out.has(key)) out.set(key, normalizeText(attrs.content));
    }
    return out;
  };
  const expectedSiteName = rel => {
    if (rel === 'attention.html' || rel.startsWith('en/') || rel.startsWith('in/')) return 'Google Play Points Calculator';
    if (rel.startsWith('ko/')) return 'Google Play Points 계산기';
    if (rel.startsWith('tw/')) return 'Google Play Points 計算器';
    if (rel.startsWith('hk/')) return 'Google Play Points 計算器（香港）';
    throw new Error(`Unexpected path for canonical site name: ${rel}`);
  };
  const collectHtml = (dir, out = []) => {
    for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) collectHtml(rel, out);
      else if (entry.name.endsWith('.html')) out.push(rel);
    }
    return out;
  };

  const targetFiles = [
    ...collectHtml('en/articles'),
    ...collectHtml('ko/articles'),
    ...collectHtml('tw/articles'),
    ...collectHtml('en/author'),
    ...collectHtml('ko/author'),
    ...collectHtml('tw/author'),
    ...collectHtml('en/maintenance'),
    ...collectHtml('ko/maintenance'),
    ...collectHtml('tw/maintenance'),
    'hk/index.html',
    'hk/google-play-points-guide.html',
    'in/index.html',
    'in/google-play-points-guide.html',
    'attention.html'
  ].sort();

  for (const rel of targetFiles) {
    const html = read(rel);
    const head = html.split(/<\/head>/i)[0] || html;
    const metas = metaMap(head);
    if (/noindex/i.test(metas.get('robots') || '')) continue;

    const title = normalizeText(head.match(/<title>([^<]*)<\/title>/i)?.[1] || '');
    const desc = metas.get('description') || '';
    assert.ok(title.length > 0, `${rel}: missing <title>`);
    assert.ok(desc.length > 0, `${rel}: missing meta description`);
    assert.equal(metas.get('og:title'), title, `${rel}: og:title must match <title>`);
    assert.equal(metas.get('twitter:title'), title, `${rel}: twitter:title must match <title>`);
    assert.equal(metas.get('og:description'), desc, `${rel}: og:description must match description`);
    assert.equal(metas.get('twitter:description'), desc, `${rel}: twitter:description must match description`);
    assert.equal(metas.get('og:site_name'), expectedSiteName(rel), `${rel}: og:site_name must match canonical locale site name`);

    for (const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      const parsed = JSON.parse(m[1]);
      const items = parsed['@graph'] ? parsed['@graph'] : [parsed];
      for (const item of items) {
        const types = [].concat(item?.['@type'] || []);
        if (types.some(t => t === 'Article' || t === 'BlogPosting' || t === 'NewsArticle') && typeof item.description === 'string') {
          assert.equal(normalizeText(item.description), desc, `${rel}: JSON-LD description must match meta description`);
        }
      }
    }
  }

  const sitemaps = sitemapFilesFromRobots(ROOT);
  assert.ok(sitemaps.length >= 9, 'expected at least 9 sitemaps from robots.txt');
  for (const sm of sitemaps) {
    const xml = read(sm);
    for (const match of xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>)?/g)) {
      const url = match[1];
      const lastmod = match[2] || '';
      if (!lastmod) continue;
      const rel = urlToLocalHtml(url);
      if (!rel || !fs.existsSync(path.join(ROOT, rel))) continue;
      const html = read(rel);
      const dateModified = html.match(/"dateModified"\s*:\s*"(\d{4}-\d{2}-\d{2})/)?.[1] || '';
      if (dateModified) {
        assert.ok(lastmod >= dateModified, `${sm}: ${rel} lastmod (${lastmod}) is older than dateModified (${dateModified})`);
      }
    }
  }
});
