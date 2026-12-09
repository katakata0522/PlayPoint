'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { getJapaneseArticleRepoPaths } = require('./game-guide-article-catalog.cjs');

const RELATED_CONTAINER_PATTERN = /<(section|aside|nav)\b([^>]*class=["'][^"']*\b(?:related-links-section|contextual-guide-links|article-related-guides)\b[^"']*["'][^>]*)>([\s\S]*?)<\/\1>/gi;
const AUTHOR_PROFILE_BOX_PATTERN = /(<div\b[^>]*class=["'][^"']*\bauthor-profile-box\b[^"']*["'][^>]*>[\s\S]*?<div\b[^>]*class=["'][^"']*\bauthor-info\b[^"']*["'][^>]*>[\s\S]*?<p\b[^>]*class=["'][^"']*\bauthor-profile-title\b[^"']*["'][^>]*>[\s\S]*?<\/p>)(\s*)<p\b[^>]*>[\s\S]*?<\/p>(\s*<\/div>\s*<\/div>)/gi;
const AUTHOR_BOX_PATTERN = /(<div\b[^>]*class=["'][^"']*\bauthor-box\b[^"']*["'][^>]*>[\s\S]*?<div\b[^>]*class=["'][^"']*\bauthor-info\b[^"']*["'][^>]*>[\s\S]*?<h3\b[^>]*>[\s\S]*?<\/h3>)(\s*)<p\b[^>]*>[\s\S]*?<\/p>(\s*<\/div>\s*<\/div>)/gi;

function buildWarmAuthorParagraph(authorHref = '/author/katakata.html') {
  const safeHref = String(authorHref || '/author/katakata.html').replace(/"/g, '&quot;');
  return (
    `<a href="https://katakatalab.com/" target="_blank" rel="noopener noreferrer">KatakataLab（カタカタラボ）</a>` +
    `やOfficial髭男dismのファンサイトなど、「作りたい！」と思ったサイトを楽しく作っています。` +
    `Google Play Pointsも実際に試しながら発信中です。<a href="${safeHref}" rel="author">プロフィールはこちら</a>`
  );
}

function extractAuthorHref(fragment) {
  const match = String(fragment || '').match(/<a\b[^>]*href=["']([^"']*\/?author\/katakata\.html)["'][^>]*>/i);
  return match ? match[1] : '/author/katakata.html';
}

function normalizeRelatedHeadingsInBlock(block) {
  let next = block;
  next = next.replace(/>あわせて読みたい</g, '>こちらの記事もおすすめ<');
  next = next.replace(/>あわせて読みたい攻略記事</g, '>こちらの攻略記事もおすすめ<');
  next = next.replace(/>攻略関連記事</g, '>こちらの攻略記事もおすすめ<');
  next = next.replace(/(<h2\b[^>]*>)\s*(?:関連リンク|関連ガイド|次に確認したい関連記事)\s*(<\/h2>)/g, '$1こちらの記事もおすすめ$2');
  next = next.replace(/(<h2\b[^>]*>)\s*(?:公式出典・関連リンク|出典・関連リンク|関連リンク・公式情報)\s*(<\/h2>)/g, '$1公式情報・こちらの記事もおすすめ$2');
  return next;
}

function normalizeJapaneseArticleVoice(html) {
  let next = String(html || '');

  next = next.replace(AUTHOR_PROFILE_BOX_PATTERN, (full, head, gap, tail) => {
    const authorHref = extractAuthorHref(full);
    return `${head}${gap}<p>${buildWarmAuthorParagraph(authorHref)}</p>${tail}`;
  });

  next = next.replace(AUTHOR_BOX_PATTERN, (full, head, gap, tail) => {
    const authorHref = extractAuthorHref(full);
    return `${head}${gap}<p>${buildWarmAuthorParagraph(authorHref)}</p>${tail}`;
  });

  next = next.replace(RELATED_CONTAINER_PATTERN, full => normalizeRelatedHeadingsInBlock(full));

  return next;
}

function syncJapaneseArticleVoice(rootDir, { checkOnly = false } = {}) {
  const files = getJapaneseArticleRepoPaths(rootDir);
  const summary = { checked: files.length, changed: 0, changedFiles: [] };
  for (const relativePath of files) {
    const absolutePath = path.join(rootDir, relativePath);
    if (!fs.existsSync(absolutePath)) continue;
    const current = fs.readFileSync(absolutePath, 'utf8');
    const next = normalizeJapaneseArticleVoice(current);
    if (next === current) continue;
    summary.changed += 1;
    summary.changedFiles.push(relativePath);
    if (!checkOnly) fs.writeFileSync(absolutePath, next, 'utf8');
  }
  return summary;
}

module.exports = {
  buildWarmAuthorParagraph,
  normalizeJapaneseArticleVoice,
  syncJapaneseArticleVoice
};
