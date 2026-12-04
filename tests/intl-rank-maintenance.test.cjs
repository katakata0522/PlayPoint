'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { extractArticleStructuredData } = require('../scripts/article-date-contract.cjs');

const root = path.resolve(__dirname, '..');
const pages = [
  {
    key: 'ja',
    lang: 'ja',
    file: 'articles/2025-12-25-playpoints-rank-maintenance.html',
    phrases: ['翌年末まで', 'ポイント残高', '今年のレベル進捗']
  },
  {
    key: 'en',
    lang: 'en',
    file: 'en/articles/google-play-points-level-maintenance-reset.html',
    phrases: ['next calendar year', 'annual level progress', 'return or cancel']
  },
  {
    key: 'ko',
    lang: 'ko',
    file: 'ko/articles/google-play-points-level-maintenance-reset.html',
    phrases: ['다음 해 말까지', '등급 진행 상황', '환불하거나 취소']
  },
  {
    key: 'tw',
    lang: 'zh-TW',
    file: 'tw/articles/google-play-points-level-maintenance-reset.html',
    phrases: ['下一個日曆年度', '等級進度', '退回或取消']
  }
];
const urls = Object.fromEntries(pages.map(page => [
  page.lang,
  `https://playpoint-sim.com/${page.file}`
]));

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}
const { schemas: schemas } = require('./helpers/intl-check.cjs');
function modifiedDate(html, label) {
  const match = html.match(/<meta name="last-modified" content="(\d{4}-\d{2}-\d{2})"/);
  assert.ok(match, `${label}: last-modified`);
  return match[1];
}

test('ランク維持記事は4言語で相互接続され公式条件とSEO要件を満たす', () => {
  for (const page of pages) {
    const html = read(page.file);
    const parsed = schemas(html);

    assert.ok(html.includes(`<html lang="${page.lang}"`), page.file);
    assert.ok(html.includes(`<link rel="canonical" href="${urls[page.lang]}"`), page.file);
    assert.strictEqual((html.match(/<h1\b/g) || []).length, 1, page.file);
    assert.ok(html.includes('support.google.com/googleplay/answer/9080348'), page.file);
    assert.ok(html.includes('support.google.com/googleplay/answer/9077192'), page.file);
    const image = page.key === 'ja' ? 'playpoints-rank-maintenance.png' : `${page.key}-google-play-points-level-maintenance-reset.png`;
    assert.ok(html.includes('articles/ogp/' + image), page.file);
    assert.ok(html.includes('/author/katakata.html'), page.file);
    assert.ok(parsed.some(schema => schema['@type'] === 'Article'), page.file);
    assert.ok(parsed.some(schema => schema['@type'] === 'FAQPage'), page.file);
    assert.match(modifiedDate(html, page.file), /^\d{4}-\d{2}-\d{2}$/);

    for (const alternate of pages) {
      assert.ok(
        html.includes(`hreflang="${alternate.lang}" href="${urls[alternate.lang]}"`),
        `${page.file}: ${alternate.lang}`
      );
    }
    assert.ok(html.includes(`hreflang="x-default" href="${urls.en}"`), page.file);

    for (const phrase of page.phrases) {
      assert.ok(html.includes(phrase), `${page.file}: ${phrase}`);
    }

    if (page.key !== 'ja') {
      assert.ok(html.includes('article:published_time'), page.file);
      assert.ok(html.includes('article:modified_time'), page.file);
      assert.ok(html.includes('class="cta-btn"'), page.file);
      assert.ok(!html.includes('utm_medium=internal'), page.file);
    }
  }
});

test('日本語の既存記事と記事データは同じ更新日を持つ', () => {
  const html = read(pages[0].file);
  const articles = JSON.parse(read('blog/articles.json'));
  const article = articles.find(item => item.id === 'playpoints-rank-maintenance');
  const date = modifiedDate(html, pages[0].file);

  assert.ok(article);
  assert.strictEqual(article.modified, date);
  assert.strictEqual(extractArticleStructuredData(html)?.dateModified?.slice(0, 10), date);
});

test('専用サイトマップは4言語URLを持ちrobots.txtから発見できHTML側でhreflangが揃う', () => {
  const sitemap = read('sitemap-intl-rank-maintenance.xml');
  const robots = read('robots.txt');

  assert.ok(robots.includes('Sitemap: https://playpoint-sim.com/sitemap-intl-rank-maintenance.xml'));
  assert.doesNotMatch(sitemap, /xhtml:link|xmlns:xhtml/);
  assert.strictEqual((sitemap.match(/<url>/g) || []).length, 4);

  for (const page of pages) {
    assert.ok(sitemap.includes(`<loc>${urls[page.lang]}</loc>`));
    const html = read(page.file);
    for (const alternate of pages) {
      assert.ok(html.includes(`hreflang="${alternate.lang}" href="${urls[alternate.lang]}"`), `${page.file}: html hreflang ${alternate.lang}`);
    }
  }
});

test('言語別一覧から新しい記事へ移動でき、人向けサイト案内は各言語ハブへ導く', () => {
  const human = read('sitemap.html');
  for (const page of pages.filter(page => page.key !== 'ja')) {
    const hub = read(`${page.key}/articles/index.html`);
    const href = `/${page.file}`;
    assert.ok(hub.includes(href), `${page.key} hub`);
    assert.ok(human.includes(`href="${page.key}/articles/"`), `human sitemap locale hub: ${page.key}`);
  }
});

test('新しい多言語記事のサイト内リンク先は存在する', () => {
  for (const page of pages.filter(page => page.key !== 'ja')) {
    const html = read(page.file);
    const hrefs = [...html.matchAll(/<a\b[^>]*href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)]
      .map(match => match[1]);
    for (const href of hrefs) {
      let target = href.replace(/^\//, '');
      if (!target || target.endsWith('/')) target += 'index.html';
      assert.ok(fs.existsSync(path.join(root, target)), `${page.file}: ${href}`);
    }
  }
});
