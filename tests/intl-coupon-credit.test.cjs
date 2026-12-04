'use strict';
const { openingTags } = require('./helpers/markup-contract.cjs');

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { GUIDE_BRAND } = require('../scripts/japanese-guide-brand.cjs');

const root = path.resolve(__dirname, '..');
const locales = [
  { key: 'ja', lang: 'ja', siteName: GUIDE_BRAND, prefix: '' },
  { key: 'en', lang: 'en', siteName: 'Google Play Points Calculator', prefix: 'en/articles/' },
  { key: 'ko', lang: 'ko', siteName: 'Google Play Points 계산기', prefix: 'ko/articles/' },
  { key: 'tw', lang: 'zh-TW', siteName: 'Google Play Points 計算器', prefix: 'tw/articles/' }
];
const topics = [
  {
    slug: 'google-play-points-coupon-not-applied.html',
    jaFile: 'articles/2026-07-25-play-points-coupon-not-applied.html',
    officialIds: ['15776916', '9077247', '15698521'],
    phrases: {
      ja: ['クーポン額以上', '1つです', 'アカウントが同じか'],
      en: ['equal to or greater than', 'one credit or promotion', 'same account'],
      ko: ['쿠폰 금액 이상', '하나의 크레딧이나 프로모션', '같은 계정'],
      tw: ['不低於優惠券金額', '一項抵用金或促銷活動', '同一個帳號']
    },
    peer: 'google-play-points-play-credit-not-working.html'
  },
  {
    slug: 'google-play-points-play-credit-not-working.html',
    jaFile: 'articles/2026-07-25-play-credit-not-working.html',
    officialIds: ['15776916', '6080850', '7431675', '16104278'],
    phrases: {
      ja: [/交換(?:後|から)1年/, /同じ通貨|通貨が同じ/, '国を変更'],
      en: ['expires after one year', 'same currency', 'changed your Play country'],
      ko: ['1년 후 만료', '같은 통화', 'Play 국가를 변경'],
      tw: ['一年後到期', '相同幣別', '變更 Play 國家/地區']
    },
    peer: 'google-play-points-coupon-not-applied.html'
  }
];

function fileFor(topic, locale) {
  return locale.key === 'ja' ? topic.jaFile : `${locale.prefix}${topic.slug}`;
}
function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}
const { schemas: schemas } = require('./helpers/intl-check.cjs');
function hasOgSiteName(html, siteName) {
  return html.includes(`<meta property="og:site_name" content="${siteName}">`)
    || html.includes(`<meta property="og:site_name" content="${siteName}" />`);
}

test('クーポン・Playクレジット問題解決記事は4言語でSEO公開要件を満たす', () => {
  for (const topic of topics) {
    for (const locale of locales) {
      const relativePath = fileFor(topic, locale);
      assert.ok(fs.existsSync(path.join(root, relativePath)), relativePath);
      const html = read(relativePath);
      const title = html.match(/<title>([^<]+)<\/title>/)?.[1] || '';
      const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1] || '';
      const jsonLd = schemas(html);
      const canonical = `https://playpoint-sim.com/${relativePath}`;

      assert.strictEqual(openingTags(html).find(node => node.tag === 'html')?.attrs.lang, locale.lang);
      assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`));
      assert.ok(title.trim(), `${relativePath}: title is required`);
      assert.ok(description.trim(), `${relativePath}: description is required`);
      assert.strictEqual((html.match(/<h1\b/g) || []).length, 1);
      assert.ok((html.match(/<h2\b/g) || []).length >= 1, `${relativePath}: explanatory section is required`);
      assert.ok(hasOgSiteName(html, locale.siteName), `${relativePath}: og:site_name=${locale.siteName}`);
      assert.match(html, /<meta name="last-modified" content="\d{4}-\d{2}-\d{2}">/, `${relativePath}: last-modified`);
      assert.ok(jsonLd.some(schema => schema['@type'] === 'Article'));
      assert.ok(jsonLd.some(schema => schema['@type'] === 'FAQPage'));
      assert.ok(!html.includes('utm_medium=internal'));
      assert.ok(html.includes('/author/katakata.html'));
      const peerTopic = topics.find(candidate => candidate.slug === topic.peer);
      const peerPath = fileFor(peerTopic, locale);
      assert.ok(html.includes(path.basename(peerPath)), `${relativePath}: peer ${peerPath}`);

      for (const hreflang of ['ja', 'en', 'ko', 'zh-TW', 'x-default']) {
        assert.ok(html.includes(`hreflang="${hreflang}"`), `${relativePath}: ${hreflang}`);
      }
      for (const id of topic.officialIds) {
        assert.ok(html.includes(`support.google.com/googleplay/answer/${id}`), `${relativePath}: ${id}`);
      }
      for (const phrase of topic.phrases[locale.key]) {
        if (phrase instanceof RegExp) assert.match(html, phrase, `${relativePath}: ${phrase}`);
        else assert.ok(html.includes(phrase), `${relativePath}: ${phrase}`);
      }
    }
  }
});

test('専用サイトマップは設定済み記事を公開しrobots.txtから発見できHTML側でhreflangが揃う', () => {
  const sitemap = read('sitemap-intl-coupon-credit.xml');
  const robots = read('robots.txt');
  assert.ok(robots.includes('Sitemap: https://playpoint-sim.com/sitemap-intl-coupon-credit.xml'));
  assert.doesNotMatch(sitemap, /xhtml:link|xmlns:xhtml/);
  assert.strictEqual((sitemap.match(/<url>/g) || []).length, topics.length * locales.length);
  for (const topic of topics) {
    for (const locale of locales) {
      const relativePath = fileFor(topic, locale);
      const url = `https://playpoint-sim.com/${relativePath}`;
      assert.ok(sitemap.includes(`<loc>${url}</loc>`), url);
      const html = read(relativePath);
      for (const alternate of locales) {
        const altUrl = `https://playpoint-sim.com/${fileFor(topic, alternate)}`;
        assert.ok(html.includes(`hreflang="${alternate.lang}" href="${altUrl}"`), `${relativePath}: html hreflang ${alternate.lang}`);
      }
    }
  }
});

test('言語別一覧・人向け言語ハブ・日本語ブログから記事を発見できる', () => {
  const humanSitemap = read('sitemap.html');
  const blog = read('blog/index.html');
  for (const locale of locales.filter(locale => locale.key !== 'ja')) {
    const hub = read(`${locale.key}/articles/index.html`);
    for (const topic of topics) {
      assert.ok(hub.includes(`/${fileFor(topic, locale)}`), `${locale.key} hub: ${topic.slug}`);
      assert.ok(humanSitemap.includes(`href="${locale.key}/articles/"`), `human sitemap locale hub: ${locale.key}`);
    }
    for (const older of [
      'google-play-points-weekly-reward.html',
      'google-play-points-multiple-accounts.html',
      'google-play-points-use-coupons.html',
      'google-play-points-join-eligibility.html'
    ]) {
      assert.ok(hub.includes(older), `${locale.key} hub missing older standalone article: ${older}`);
    }
  }
  for (const topic of topics) {
    assert.ok(humanSitemap.includes('href="blog/"'), 'human sitemap must expose the Japanese guide hub');
    assert.ok(blog.includes(`../${topic.jaFile}`), topic.jaFile);
  }
});

test('新規記事のサイト内リンク先はすべて存在する', () => {
  for (const topic of topics) {
    for (const locale of locales) {
      const relativePath = fileFor(topic, locale);
      const html = read(relativePath);
      const hrefs = [...html.matchAll(/<a\b[^>]*href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)].map(match => match[1]);
      for (const href of hrefs) {
        let target = href.replace(/^\//, '');
        if (!target || target.endsWith('/')) target += 'index.html';
        assert.ok(fs.existsSync(path.join(root, target)), `${relativePath}: ${href}`);
      }
    }
  }
});
