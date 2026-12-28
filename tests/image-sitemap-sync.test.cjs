'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { editorialImages, addImageEntries } = require('../scripts/image-sitemap-sync.cjs');

const base = 'https://playpoint-sim.com';
const page = base + '/articles/guide.html';
const photo = base + '/articles/field-photos/test.webp';
const canonical = '<link rel="canonical" href="' + page + '">';
const image = '<img src="/articles/field-photos/test.webp" alt="Screenshot of a relevant step">';
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>' + page + '</loc>\n    <lastmod>2026-12-28</lastmod>\n  </url>\n</urlset>\n';

test('selects editorial images once, with relative URL resolution and exact attributes', () => {
  assert.deepEqual(editorialImages(canonical + image + image +
    '<img alt="Other diagram" data-src="/articles/field-photos/ignore.webp" src="../images/guides/help.svg">' +
    '<img src="/articles/field-photos/ignore.webp" data-alt="not alt">', page),
    [photo, base + '/images/guides/help.svg']);
});

test('excludes empty/decorative, hidden, social, external, inert, query, and hashed URLs', () => {
  const ignored = [
    '<img src="/articles/field-photos/a.webp" alt="">',
    '<img src="/articles/field-photos/a.webp" alt=" ">',
    '<img src="/articles/field-photos/a.webp" alt="x" hidden>',
    '<img src="/articles/field-photos/a.webp" alt="x" aria-hidden="true">',
    '<img src="/articles/ogp/a.jpg" alt="social preview">',
    '<img src="/articles/thumbnails/a.webp" alt="card">',
    '<img src="https://example.org/articles/field-photos/a.webp" alt="external">',
    '<img src="/articles/field-photos/a.webp?query=1" alt="query">',
    '<img src="/articles/field-photos/a.webp#fragment" alt="fragment">',
    '<img src="/articles/field-photos/a.html" alt="not an image">',
    '<!--' + image + '-->', '<template>' + image + '</template>',
    '<script>const x = ' + JSON.stringify(image) + '</script>',
    '<noscript>' + image + '</noscript>'
  ];
  assert.deepEqual(editorialImages(canonical + ignored.join(''), page), []);
});

test('scans original HTML tokens without creating tags from removed text or quoted attributes', () => {
  const falseTags = [
    '<im<!-- split -->g src="/articles/field-photos/test.webp" alt="x">',
    "<div data-example='" + image + "'></div>",
    '<template><template>' + image + '</template>' + image + '</template>',
    '<textarea>' + image + '</textarea>',
    '<script data-example=">">' + image + '</script>',
    '<!-- unfinished ' + image
  ];
  assert.deepEqual(editorialImages(canonical + falseTags.join(''), page), []);
  assert.deepEqual(editorialImages(canonical + falseTags.slice(0, -1).join('') + image, page), [photo]);
});

test('rejects noncanonical and nonindexable pages rather than publishing misleading image links', () => {
  assert.throws(() => editorialImages(image, page), /canonical/);
  assert.throws(() => editorialImages(canonical + canonical + image, page), /canonical/);
  assert.throws(() => editorialImages(canonical + '<meta name="robots" content="index, noindex">' + image, page), /canonical/);
  assert.throws(() => editorialImages(canonical.replace('guide.html','other.html') + image, page), /canonical/);
});

test('adds valid namespace only when necessary, preserving the original page URL and date and removing stale images', () => {
  const first = addImageEntries(xml, () => [photo]);
  assert.equal(first.pages, 1);
  assert.equal(first.references, 1);
  assert.match(first.xml, /xmlns:image="http:\/\/www.google.com\/schemas\/sitemap-image\/1.1"/);
  assert.ok(first.xml.includes('<image:loc>' + photo + '</image:loc>'));
  assert.ok(first.xml.includes('<lastmod>2026-12-28</lastmod>'));
  assert.equal(addImageEntries(first.xml, () => [photo]).xml, first.xml);
  assert.equal(addImageEntries(first.xml, () => []).xml, xml);
  assert.equal(addImageEntries(xml, () => []).xml, xml);
  assert.throws(() => addImageEntries(xml, () => Array(1001).fill(photo)), /limit/);
});

test('committed submitted sitemaps are complete and deterministic; every referenced image exists', () => {
  const root = path.join(__dirname, '..');
  const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
  const sitemapPaths = [...robots.matchAll(/^Sitemap:\s*(\S+)\s*$/gmi)].map(m => new URL(m[1]).pathname.slice(1));
  const allPages = new Set();
  let refs = 0;
  for (const sitemap of sitemapPaths) {
    const xml = fs.readFileSync(path.join(root, sitemap), 'utf8');
    const result = addImageEntries(xml, u => {
      assert.ok(!allPages.has(u), 'Duplicate submitted page: ' + u);
      allPages.add(u);
      const pathname = new URL(u).pathname;
      const file = pathname.slice(1) + (pathname.endsWith('/') ? 'index.html' : '');
      return editorialImages(fs.readFileSync(path.join(root, file), 'utf8'), u).map(image => {
        assert.ok(fs.statSync(path.join(root, new URL(image).pathname.slice(1))).isFile());
        return image;
      });
    });
    assert.equal(result.xml, xml, sitemap);
    refs += result.references;
  }
  assert.ok(refs > 0, 'Editorial images must not disappear from the generated sitemap');
});
