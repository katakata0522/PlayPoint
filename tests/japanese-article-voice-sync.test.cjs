'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  CLOSING_THANKS_TEXT,
  buildWarmAuthorParagraph,
  normalizeJapaneseArticleVoice,
  syncJapaneseArticleVoice
} = require('../scripts/japanese-article-voice-sync.cjs');
const { getJapaneseArticleRepoPaths } = require('../scripts/game-guide-article-catalog.cjs');

const ROOT = path.resolve(__dirname, '..');

test('normalizeJapaneseArticleVoice normalizes author-profile-box and author-box idempotently', () => {
  const profileHtml = [
    '<div class="author-profile-box">',
    '  <div class="author-avatar">✍️</div>',
    '  <div class="author-info">',
    '    <p class="author-profile-title">この記事の著者：<a href="../author/katakata.html" rel="author">かたかた</a></p>',
    '    <p>Google Play Points 計算機 運営・編集。<a href="../author/katakata.html" rel="author">詳しい検証方針を見る</a></p>',
    '  </div>',
    '</div>'
  ].join('\n');

  const onceProfile = normalizeJapaneseArticleVoice(profileHtml);
  assert.match(onceProfile, /class="author-profile-title">この記事の著者：/);
  assert.match(onceProfile, /2026年9月、ついにGoogle Play Pointsのダイヤモンドに到達しました。いちばんびっくりしたのは私です。/);
  assert.match(onceProfile, /KatakataLab（カタカタラボ）/);
  assert.match(onceProfile, /<a href="https:\/\/katakatalab\.com\/higedanfan\/" target="_blank" rel="noopener noreferrer">Official髭男dismのファンサイト<\/a>/);
  assert.doesNotMatch(onceProfile, /115万キロのファンノート/);
  assert.match(onceProfile, /href="\.\.\/author\/katakata\.html" rel="author">プロフィールはこちら/);
  assert.equal(normalizeJapaneseArticleVoice(onceProfile), onceProfile);

  const boxHtml =
    '<div class="author-box"><div class="author-avatar">✍️</div><div class="author-info">' +
    '<h3 id="author-name">この記事の著者：かたかた</h3>' +
    '<p>Google Play Points 計算機 運営・編集。<a href="/author/katakata.html" rel="author">プロフィールと検証方針</a></p>' +
    '</div></div>';

  const onceBox = normalizeJapaneseArticleVoice(boxHtml);
  assert.match(onceBox, /<h3 id="author-name">この記事の著者：かたかた<\/h3>/);
  assert.equal(onceBox.includes(buildWarmAuthorParagraph('/author/katakata.html')), true);
  assert.equal(normalizeJapaneseArticleVoice(onceBox), onceBox);
});

test('normalizeJapaneseArticleVoice updates related headings without altering body prose or custom titles', () => {
  const html = [
    '<article>',
    '<p>本文ではあわせて読みたいという表現は変更しません。</p>',
    '<section class="section related-links-section"><h2 id="rel">あわせて読みたい</h2><ul><li>a</li></ul></section>',
    '<section class="section related-links-section"><h2 id="guide">関連ガイド</h2><ul><li>b</li></ul></section>',
    '<section class="section related-links-section"><h2 id="next">次に確認したい関連記事</h2><ul><li>c</li></ul></section>',
    '<section class="section related-links-section"><h2 id="keep">このあと読みたい記事</h2><ul><li>d</li></ul></section>',
    '</article>'
  ].join('\n');

  const next = normalizeJapaneseArticleVoice(html);
  assert.match(next, /本文ではあわせて読みたいという表現は変更しません/);
  assert.equal((next.match(/>こちらの記事もおすすめ<\/h2>/g) || []).length, 3);
  assert.match(next, /<h2 id="keep">このあと読みたい記事<\/h2>/);
  assert.equal(normalizeJapaneseArticleVoice(next), next);
});

test('normalizeJapaneseArticleVoice enforces closing thanks -> ad-free related -> author -> source -> ad order', () => {
  const sample = [
    '<article class="content">',
    '<p>本文の前半です。</p>',
    '<nav class="contextual-guide-links"><ul><li><a href="./mid.html">途中の導線</a></li></ul></nav>',
    '<p>本文の後半です。</p>',
    '<aside class="official-source-note"><h2>出題図と参照元</h2><p>公式参照</p></aside>',
    '<div class="author-box"><div class="author-avatar">✍️</div><div class="author-info"><h3 id="author-name">この記事の著者：かたかた</h3><p>old</p></div></div>',
    '<section class="section related-links-section"><h2 id="related-guides">あわせて読みたい</h2><div class="article-ad-container"><ins class="adsbygoogle"></ins></div><ul><li><a href="./next.html">次の記事</a></li></ul></section>',
    '<div class="article-ad-container"><span class="article-ad-label">スポンサーリンク</span><ins class="adsbygoogle"></ins></div>',
    '</article>'
  ].join('\n');

  const normalized = normalizeJapaneseArticleVoice(sample);
  assert.equal(normalized.includes(CLOSING_THANKS_TEXT), true);
  assert.equal(normalizeJapaneseArticleVoice(normalized), normalized);

  const midNav = normalized.indexOf('class="contextual-guide-links"');
  const closingIdx = normalized.indexOf('class="article-closing-thanks');
  const relIdx = normalized.indexOf('class="section related-links-section');
  const authIdx = normalized.indexOf('class="author-box');
  const srcIdx = normalized.indexOf('class="official-source-note');
  const adIdx = normalized.indexOf('class="article-ad-container');

  assert.ok(midNav > 0 && midNav < closingIdx, 'mid-body contextual nav stays inside body');
  assert.ok(closingIdx < relIdx && relIdx < authIdx && authIdx < srcIdx && srcIdx < adIdx);

  const relSection = normalized.slice(relIdx, authIdx);
  assert.match(relSection, /\bgoogle-anno-skip\b/);
  assert.match(relSection, /\bdata-ad-exclude="related-links"/);
  assert.doesNotMatch(relSection, /adsbygoogle|article-ad-container/);

  const nestedSample = [
    '<article class="content">',
    '<p>本文です。</p>',
    '<details class="source-list-toggle"><summary>出典</summary><section class="section source-list"><ul><li><a href="https://support.google.com/googleplay/">公式</a></li></ul></section></details>',
    '<section class="section related-links-section"><h2>こちらの記事もおすすめ</h2><ul><li><a href="./a.html">A</a></li></ul></section>',
    '<div class="author-profile-box"><div class="author-avatar">✍️</div><div class="author-info"><p class="author-profile-title">この記事の著者：かたかた</p><p>old</p></div></div>',
    '<div class="article-ad-container"><ins class="adsbygoogle"></ins></div>',
    '</article>'
  ].join('\n');

  const nestedOut = normalizeJapaneseArticleVoice(nestedSample);
  assert.ok(nestedOut.indexOf('author-profile-box') < nestedOut.indexOf('source-list-toggle'));
  assert.ok(nestedOut.indexOf('source-list-toggle') < nestedOut.indexOf('article-ad-container'));
  assert.match(nestedOut, /<details class="source-list-toggle"><summary>出典<\/summary><section class="section source-list">[\s\S]*<\/section><\/details>/);
  assert.equal(normalizeJapaneseArticleVoice(nestedOut), nestedOut);
});

test('all registered Japanese articles are synchronized with closing thanks, ad-free related links, author bio, and ending order', () => {
  const summary = syncJapaneseArticleVoice(ROOT, { checkOnly: true });
  assert.equal(summary.changed, 0, 'Run build-html or prepare-pr to sync: ' + summary.changedFiles.join(', '));

  const files = getJapaneseArticleRepoPaths(ROOT);
  assert.ok(files.length >= 159);
  for (const relativePath of files) {
    const html = fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
    assert.match(html, /2026年9月、ついにGoogle Play Pointsのダイヤモンドに到達しました。いちばんびっくりしたのは私です。/, relativePath);
    assert.match(html, /KatakataLab（カタカタラボ）/, relativePath);
    assert.match(html, /<a href="https:\/\/katakatalab\.com\/higedanfan\/" target="_blank" rel="noopener noreferrer">Official髭男dismのファンサイト<\/a>/, relativePath);
    assert.doesNotMatch(html, /115万キロのファンノート/, relativePath);
    assert.equal(html.includes(`<p>${CLOSING_THANKS_TEXT}</p>`), true, `${relativePath}: 2-line closing thanks missing`);

    const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
    assert.ok(articleMatch, `${relativePath}: <article> missing`);
    const articleBody = articleMatch[1];

    const closingIdx = articleBody.search(/<div\b[^>]*class=["'][^"']*\barticle-closing-thanks\b/i);
    const relIdx = articleBody.search(/<(?:section|aside|nav)\b[^>]*class=["'][^"']*\b(?:related-links-section|article-related-guides)\b/i);
    const authIdx = articleBody.search(/<(?:div|aside)\b[^>]*class=["'][^"']*\b(?:author-box|author-profile-box)\b/i);
    const srcIdx = articleBody.search(/<(?:aside|section|div|details)\b[^>]*class=["'][^"']*\b(?:official-source-note|source-list-toggle|source-list|field-sources)\b/i);
    const adIdx = articleBody.search(/<div\b[^>]*class=["'][^"']*\b(?:article-ad-container|game-ad-container)\b/i);

    assert.ok(closingIdx >= 0 && relIdx > closingIdx && authIdx > relIdx, `${relativePath}: expected closing -> related -> author`);
    if (srcIdx >= 0) assert.ok(srcIdx > authIdx, `${relativePath}: expected author -> source`);
    if (adIdx >= 0) {
      assert.ok(adIdx > authIdx, `${relativePath}: expected author -> ad`);
      if (srcIdx >= 0) assert.ok(adIdx > srcIdx, `${relativePath}: expected source -> ad`);
    }

    const relatedBlocks = articleBody.match(/<(section|aside|nav)\b[^>]*class=["'][^"']*\b(?:related-links-section|contextual-guide-links|article-related-guides)\b[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi) || [];
    for (const block of relatedBlocks) {
      assert.doesNotMatch(block, />あわせて読みたい(?:攻略記事)?</, relativePath);
      if (/\b(?:related-links-section|article-related-guides)\b/.test(block)) {
        assert.match(block, /\bgoogle-anno-skip\b/, `${relativePath}: related links missing google-anno-skip`);
        assert.match(block, /\bdata-ad-exclude="related-links"/, `${relativePath}: related links missing data-ad-exclude`);
        assert.doesNotMatch(block, /adsbygoogle|article-ad-container|game-ad-container/i, `${relativePath}: ad inside related links`);
      }
    }
  }
});
