'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { ARTICLE_JA_ALTERNATES, ARTICLE_JA_PARTIAL_ALTERNATES, INTL_LOCALES, SITE_ORIGIN, intlUrl } = require('../scripts/intl-article-hreflang-sync.cjs');
const { loadConfigs } = require('./helpers/playpoint-calculator-test-context.cjs');
const terminologyContract = require('../scripts/tw-terminology-contract.cjs');

const root = path.resolve(__dirname, '..');
function sitePathToFile(sitePath) {
  const relative = sitePath.replace(/^\//, '');
  return path.join(root, relative.endsWith('/') ? relative + 'index.html' : relative);
}
function walkHtml(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkHtml(file));
    else if (entry.name.endsWith('.html')) files.push(file);
  }
  return files;
}

test('Korean article hub keeps the missing/not-completing negation', () => {
  const source = fs.readFileSync(path.join(root, 'scripts', 'intl-manual-content-sync.cjs'), 'utf8');
  const hub = fs.readFileSync(path.join(root, 'ko', 'articles', 'index.html'), 'utf8');
  assert.ok(!source.includes('퀘스트가 표시되거나 완료되지 않을 때'));
  assert.ok(!hub.includes('퀘스트가 표시되거나 완료되지 않을 때'));
  assert.ok(source.includes('퀘스트가 표시되지 않거나 완료되지 않을 때'));
  assert.ok(hub.includes('퀘스트가 표시되지 않거나 완료되지 않을 때'));
});

test('Taiwan pages and Taiwan-owned source assets use the official terminology contract', () => {
  const files = walkHtml(path.join(root, 'tw'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    assert.ok(!/(?<![白黃])金級/.test(html), path.relative(root, file) + ': bare Taiwan Gold tier');
    assert.ok(!html.includes('累積率'), path.relative(root, file) + ': old earning-rate term');
    assert.ok(!html.includes('累積條件'), path.relative(root, file) + ': old earning-condition term');
  }

  const summary = terminologyContract.assertTaiwanTerminology(root);
  assert.equal(summary.violations, 0);
  assert.equal(summary.htmlFilesChecked, files.length);
  assert.equal(summary.sourceFilesChecked, terminologyContract.TAIWAN_SOURCE_FILES.length);

  const taiwan = loadConfigs().TW;
  assert.equal(taiwan.statuses['黃金級'], 1.5);
  assert.equal(Object.hasOwn(taiwan.statuses, '金級'), false);
  assert.equal(taiwan.thresholds['黃金級'], 1000);
});

test('Hong Kong keeps its own official tier names', () => {
  const hk = fs.readFileSync(path.join(root, 'hk', 'index.html'), 'utf8');
  assert.ok(hk.includes('金級'));
  assert.ok(hk.includes('鉑金級'));
  assert.ok(!hk.includes('黃金級'));
  assert.ok(!hk.includes('白金級'));
  const share = fs.readFileSync(path.join(root, 'js', 'share.js'), 'utf8');
  const context = { CONFIGS:loadConfigs(true), STATE:{currentRegion:'HK'} };
  const api = require('node:vm').runInNewContext(share.replace(/^import.*$/gm,'').replace(/^export /gm,'') + '\nSHARE', context);
  assert.equal(api.normalizeTarget('金級'), 'gold');
  assert.equal(api.normalizeTarget('鉑金級'), 'platinum');
  assert.equal(api.normalizeTarget('黃金級'), '', '別地域の名称を部分一致で受理しない');
  context.STATE.currentRegion = 'TW';
  assert.equal(api.normalizeTarget('黃金級'), 'gold');
  assert.equal(api.normalizeTarget('白金級'), 'platinum');
  assert.equal(api.normalizeTarget('金級'), '');
});

test('Taiwan terminology contract covers the embeddable widget and fails instead of silently rewriting', t => {
  assert.ok(terminologyContract.TAIWAN_SOURCE_FILES.includes('embed/playpoint-widget.js'));

  const widget = fs.readFileSync(path.join(root, 'embed', 'playpoint-widget.js'), 'utf8');
  const zhStart = widget.indexOf('        zh: {');
  const zhEnd = widget.indexOf('    };', zhStart);
  assert.ok(zhStart >= 0 && zhEnd > zhStart, 'Taiwan widget dictionary block not found');
  const zh = widget.slice(zhStart, zhEnd);
  assert.ok(zh.includes("'1.5': '黃金級'"));
  assert.ok(zh.includes("label: '黃金級', val: 1000"));
  assert.doesNotMatch(zh, /(?<![白黃])金級/);

  assert.equal(terminologyContract.findTaiwanTerminologyViolations('<p>金級</p>').length, 1);
  assert.equal(terminologyContract.findTaiwanTerminologyViolations('<p>累積率</p>').length, 1);
  assert.equal(terminologyContract.findTaiwanTerminologyViolations('<p>累積條件</p>').length, 1);
  assert.equal(terminologyContract.findTaiwanTerminologyViolations('<span data-foreign-terminology>香港では金級</span>').length, 0);

  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'playpoint-tw-terminology-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  fs.mkdirSync(path.join(fixture, 'tw'), { recursive: true });
  fs.writeFileSync(path.join(fixture, 'tw', 'index.html'), '<p>黃金級</p>');
  for (const relativePath of terminologyContract.TAIWAN_SOURCE_FILES) {
    const target = path.join(fixture, relativePath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, relativePath === 'embed/playpoint-widget.js' ? '<p>金級</p>' : '<p>黃金級</p>');
  }
  const target = path.join(fixture, 'embed', 'playpoint-widget.js');
  const before = fs.readFileSync(target, 'utf8');
  assert.throws(() => terminologyContract.assertTaiwanTerminology(fixture), /bare-gold-tier/);
  assert.equal(fs.readFileSync(target, 'utf8'), before, 'terminology audit must fail without rewriting source');
});

test('Hong Kong tier localization preserves explicitly marked foreign-region terminology', () => {
  const source = '<p>黃金級 / 白金級</p><span data-foreign-terminology>台灣：黃金級 / 白金級</span>';
  const localized = terminologyContract.mapOutsideForeignTerminology(source, chunk => chunk
    .replace(/黃金級/g, '金級')
    .replace(/白金級/g, '鉑金級'));
  assert.ok(localized.includes('<p>金級 / 鉑金級</p>'));
  assert.ok(localized.includes('<span data-foreign-terminology>台灣：黃金級 / 白金級</span>'));
});

test('verified Japanese counterparts have reciprocal hreflang sets', () => {
  for (const [slug, jaPath] of Object.entries(ARTICLE_JA_ALTERNATES)) {
    const jaFile = sitePathToFile(jaPath);
    assert.ok(fs.existsSync(jaFile), 'missing Japanese target: ' + jaPath);
    const jaHtml = fs.readFileSync(jaFile, 'utf8');
    // A reciprocal language cluster must include the Japanese page itself exactly once.
    const jaSelf = 'hreflang="ja" href="' + SITE_ORIGIN + jaPath + '"';
    assert.equal(jaHtml.split(jaSelf).length - 1, 1, 'Japanese counterpart must expose exactly one self-referential ja hreflang: ' + jaPath);
    for (const [locale, hreflang] of INTL_LOCALES) {
      const intlFile = path.join(root, locale, 'articles', slug);
      const intlHtml = fs.readFileSync(intlFile, 'utf8');
      assert.ok(intlHtml.includes('hreflang="ja" href="' + SITE_ORIGIN + jaPath + '"'));
      assert.ok(jaHtml.includes('hreflang="' + hreflang + '" href="' + intlUrl(locale, slug) + '"'));
    }
    assert.ok(jaHtml.includes('hreflang="x-default" href="' + intlUrl('en', slug) + '"'));
  }
});

test('international expansion sitemap delegates hreflang to HTML and adds ja only for verified equivalents', () => {
  const xml = fs.readFileSync(path.join(root, 'sitemap-intl-content-expansion.xml'), 'utf8');
  assert.doesNotMatch(xml, /xhtml:link|xmlns:xhtml/);
  for (const [slug, jaPath] of Object.entries(ARTICLE_JA_ALTERNATES)) {
    if (slug === 'index.html' || !xml.includes('/en/articles/' + slug)) continue;
    const html = fs.readFileSync(path.join(root, 'en', 'articles', slug), 'utf8');
    assert.ok(html.includes('hreflang="ja" href="https://playpoint-sim.com' + jaPath + '"'), slug + ': HTML ja hreflang');
  }
  const slug = 'google-play-points-rounding-tax.html';
  const html = fs.readFileSync(path.join(root, 'en', 'articles', slug), 'utf8');
  assert.ok(!html.includes('hreflang="ja"'));
});

test('partial translations link only the languages that have real counterparts', () => {
  for (const [slug, config] of Object.entries(ARTICLE_JA_PARTIAL_ALTERNATES)) {
    const jaHtml = fs.readFileSync(sitePathToFile(config.jaPath), 'utf8');
    for (const [locale, lang] of INTL_LOCALES) {
      const tag = 'hreflang="' + lang + '" href="' + intlUrl(locale, slug) + '"';
      if (!config.locales.includes(locale)) {
        assert.ok(!jaHtml.includes(tag), 'must not advertise an untranslated article: ' + locale + '/' + slug);
        continue;
      }
      const intlHtml = fs.readFileSync(path.join(root, locale, 'articles', slug), 'utf8');
      assert.ok(jaHtml.includes(tag), slug + ': Japanese return link');
      assert.ok(intlHtml.includes('hreflang="ja" href="' + SITE_ORIGIN + config.jaPath + '"'), slug + ': international return link');
      if (!config.locales.includes('en')) {
        const expectedDefault = 'hreflang="x-default" href="' + SITE_ORIGIN + config.jaPath + '"';
        assert.ok(jaHtml.includes(expectedDefault), slug + ': Japanese x-default when English counterpart is absent');
        assert.ok(intlHtml.includes(expectedDefault), slug + ': international x-default matches Japanese canonical');
      }
    }
  }
});

test('international article titles, headings, and hubs follow locale punctuation and clean-title rules', () => {
  const { parseAttributes, normalizeText } = require('../scripts/seo-head-audit.cjs');
  const metaValue = (html, key) => {
    for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
      const attrs = parseAttributes(m[0]);
      if ((attrs.property || attrs.name || '').toLowerCase() === key) return normalizeText(attrs.content);
    }
    return '';
  };

  for (const locale of ['en', 'ko', 'tw']) {
    const dir = path.join(root, locale, 'articles');
    const files = fs.readdirSync(dir).filter(file => file.endsWith('.html'));
    assert.ok(files.length > 0, locale + ': articles directory must contain HTML files');
    for (const file of files) {
      const html = fs.readFileSync(path.join(dir, file), 'utf8');
      const title = normalizeText(html.match(/<title>([^<]*)<\/title>/i)?.[1] || '');
      const h1 = normalizeText(html.match(/<h1\b[^>]*>([^<]*)<\/h1>/i)?.[1] || '');
      const checks = [
        ['<title>', title],
        ['<h1>', h1],
        ['og:title', metaValue(html, 'og:title')],
        ['twitter:title', metaValue(html, 'twitter:title')],
        ['og:image:alt', metaValue(html, 'og:image:alt')],
        ['twitter:image:alt', metaValue(html, 'twitter:image:alt')]
      ];
      for (const [label, text] of checks) {
        assert.ok(!/・/.test(text), `${locale}/articles/${file}: Japanese middle dot in ${label}: ${text}`);
        if (locale !== 'tw') {
          assert.ok(!/｜/.test(text), `${locale}/articles/${file}: Japanese fullwidth pipe in ${label}: ${text}`);
        }
      }
      if (file !== 'index.html') {
        assert.doesNotMatch(
          title,
          /\|\s*Google Play Points\s*(?:Calculator|계산기|計算器)/i,
          `${locale}/articles/${file}: redundant calculator site suffix in <title>: ${title}`
        );
      }
    }

    const hubHtml = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    assert.ok(!/・/.test(hubHtml), `${locale}/articles/index.html must not contain Japanese middle dot`);
    if (locale !== 'tw') {
      assert.ok(!/｜/.test(hubHtml), `${locale}/articles/index.html must not contain Japanese fullwidth pipe`);
    }
  }
});
