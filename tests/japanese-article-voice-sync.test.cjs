'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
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
  assert.match(onceProfile, /KatakataLab（カタカタラボ）/);
  assert.match(onceProfile, /Official髭男dism/);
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

test('all registered Japanese articles are synchronized with warm author bio and recommended related headings', () => {
  const summary = syncJapaneseArticleVoice(ROOT, { checkOnly: true });
  assert.equal(summary.changed, 0, 'Run build-html or prepare-pr to sync: ' + summary.changedFiles.join(', '));

  const files = getJapaneseArticleRepoPaths(ROOT);
  assert.ok(files.length >= 159);
  for (const relativePath of files) {
    const html = fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
    assert.match(html, /KatakataLab（カタカタラボ）/, relativePath);
    assert.match(html, /Official髭男dism/, relativePath);
    const relatedBlocks = html.match(/<(section|aside|nav)\b[^>]*class=["'][^"']*\b(?:related-links-section|contextual-guide-links|article-related-guides)\b[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi) || [];
    for (const block of relatedBlocks) {
      assert.doesNotMatch(block, />あわせて読みたい(?:攻略記事)?</, relativePath);
    }
  }
});
