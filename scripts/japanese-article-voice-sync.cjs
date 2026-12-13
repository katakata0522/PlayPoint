'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { getJapaneseArticleRepoPaths } = require('./game-guide-article-catalog.cjs');

const CLOSING_THANKS_TEXT = '最後までお読みいただきありがとうございました！<br>また別の記事でお会いしましょう！👐';
const RELATED_CONTAINER_PATTERN = /<(section|aside|nav)\b([^>]*class=["'][^"']*\b(?:related-links-section|contextual-guide-links|article-related-guides)\b[^"']*["'][^>]*)>([\s\S]*?)<\/\1>/gi;
const AUTHOR_PROFILE_BOX_PATTERN = /(<div\b[^>]*class=["'][^"']*\bauthor-profile-box\b[^"']*["'][^>]*>[\s\S]*?<div\b[^>]*class=["'][^"']*\bauthor-info\b[^"']*["'][^>]*>[\s\S]*?<p\b[^>]*class=["'][^"']*\bauthor-profile-title\b[^"']*["'][^>]*>[\s\S]*?<\/p>)(\s*)<p\b[^>]*>[\s\S]*?<\/p>(\s*<\/div>\s*<\/div>)/gi;
const AUTHOR_BOX_PATTERN = /(<div\b[^>]*class=["'][^"']*\bauthor-box\b[^"']*["'][^>]*>[\s\S]*?<div\b[^>]*class=["'][^"']*\bauthor-info\b[^"']*["'][^>]*>[\s\S]*?<h3\b[^>]*>[\s\S]*?<\/h3>)(\s*)<p\b[^>]*>[\s\S]*?<\/p>(\s*<\/div>\s*<\/div>)/gi;
const VOID_HTML_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

function buildWarmAuthorParagraph(authorHref = '/author/katakata.html') {
  const safeHref = String(authorHref || '/author/katakata.html').replace(/"/g, '&quot;');
  return (
    `2026年9月、ついにGoogle Play Pointsのダイヤモンドに到達しました。いちばんびっくりしたのは私です。` +
    `<a href="https://katakatalab.com/" target="_blank" rel="noopener noreferrer">KatakataLab（カタカタラボ）</a>` +
    `や<a href="https://katakatalab.com/higedanfan/" target="_blank" rel="noopener noreferrer">Official髭男dismのファンサイト</a>など、「作りたい！」と思ったサイトを楽しく作っています。` +
    `<a href="${safeHref}" rel="author">プロフィールはこちら</a>`
  );
}

function buildClosingThanksBlock() {
  return `<div class="article-closing-thanks google-anno-skip" role="note" aria-label="読了メッセージ"><p>${CLOSING_THANKS_TEXT}</p></div>`;
}

function addClassToOpeningTag(fragment, className) {
  return String(fragment || '').replace(/^(<[a-zA-Z][a-zA-Z0-9:-]*\b[^>]*>)/, openTag => {
    const classMatch = openTag.match(/\bclass=(["'])([^"']*)\1/i);
    if (classMatch) {
      const classes = classMatch[2].split(/\s+/).filter(Boolean);
      if (classes.includes(className)) return openTag;
      const nextClasses = [...classes, className].join(' ');
      return openTag.replace(/\bclass=(["'])([^"']*)\1/i, `class=${classMatch[1]}${nextClasses}${classMatch[1]}`);
    }
    return openTag.replace(/>$/, ` class="${className}">`);
  });
}

function ensureAttrOnOpeningTag(fragment, attrName, attrValue) {
  const escapedAttr = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const attrPattern = new RegExp(`\\b${escapedAttr}=(["'])[^"']*\\1`, 'i');
  return String(fragment || '').replace(/^(<[a-zA-Z][a-zA-Z0-9:-]*\b[^>]*>)/, openTag => {
    if (attrPattern.test(openTag)) {
      return openTag.replace(attrPattern, `${attrName}="${attrValue}"`);
    }
    return openTag.replace(/>$/, ` ${attrName}="${attrValue}">`);
  });
}

function protectRelatedBlockFromAds(block) {
  let next = String(block || '');
  next = next.replace(/<div\b[^>]*class=["'][^"']*\b(?:article-ad-container|game-ad-container)\b[^"']*["'][^>]*>[\s\S]*?<\/div>\s*/gi, '');
  next = addClassToOpeningTag(next, 'google-anno-skip');
  next = ensureAttrOnOpeningTag(next, 'data-ad-exclude', 'related-links');
  next = next.replace(/<ul\b[^>]*>/gi, ulTag => addClassToOpeningTag(ulTag, 'google-anno-skip'));
  return next;
}

function readTagEnd(source, startIndex) {
  let quote = '';
  for (let i = startIndex; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '>') return i;
  }
  return -1;
}

function scanTopLevelElements(innerHtml) {
  const elements = [];
  let depth = 0;
  let rootStart = -1;
  let rootTag = '';
  let rootAttrs = '';
  let i = 0;

  while (i < innerHtml.length) {
    const lt = innerHtml.indexOf('<', i);
    if (lt === -1) break;

    if (innerHtml.startsWith('<!--', lt)) {
      const commentEnd = innerHtml.indexOf('-->', lt + 4);
      i = commentEnd === -1 ? innerHtml.length : commentEnd + 3;
      continue;
    }

    const gt = readTagEnd(innerHtml, lt + 1);
    if (gt === -1) break;

    const rawTag = innerHtml.slice(lt, gt + 1);
    const nameMatch = rawTag.match(/^<\/?\s*([a-zA-Z][a-zA-Z0-9:-]*)\b([\s\S]*?)\s*\/?>$/);
    if (!nameMatch) {
      i = gt + 1;
      continue;
    }

    const isClose = rawTag.startsWith('</');
    const tag = nameMatch[1].toLowerCase();
    const attrs = nameMatch[2] || '';
    const selfClose = /\/\s*>$/.test(rawTag) || VOID_HTML_TAGS.has(tag);

    if (!isClose) {
      if (tag === 'script' || tag === 'style') {
        const closeRe = new RegExp(`</${tag}\\s*>`, 'i');
        const rest = innerHtml.slice(gt + 1);
        const closeMatch = closeRe.exec(rest);
        const blockEnd = closeMatch ? gt + 1 + closeMatch.index + closeMatch[0].length : gt + 1;
        if (depth === 0) {
          elements.push({ tag, attrs, start: lt, end: blockEnd });
        }
        i = blockEnd;
        continue;
      }

      if (depth === 0) {
        rootStart = lt;
        rootTag = tag;
        rootAttrs = attrs;
        if (selfClose) {
          elements.push({ tag, attrs, start: lt, end: gt + 1 });
          rootStart = -1;
          i = gt + 1;
          continue;
        }
      }
      if (!selfClose) depth += 1;
    } else if (depth > 0) {
      depth -= 1;
      if (depth === 0 && rootStart >= 0) {
        elements.push({ tag: rootTag, attrs: rootAttrs, start: rootStart, end: gt + 1 });
        rootStart = -1;
      }
    }

    i = gt + 1;
  }

  return elements;
}

function getClassList(attrs) {
  const match = String(attrs || '').match(/\bclass=(["'])([^"']*)\1/i);
  return match ? match[2].split(/\s+/).filter(Boolean) : [];
}

function classifyEndingElement(el) {
  const classes = getClassList(el.attrs);
  const has = name => classes.includes(name);

  if (has('article-closing-thanks')) return 'closing';
  if (/^(section|aside|nav)$/.test(el.tag) && (has('related-links-section') || has('article-related-guides'))) {
    return 'related';
  }
  if (/^(div|aside)$/.test(el.tag) && (has('author-box') || has('author-profile-box'))) {
    return 'author';
  }
  if (/^(aside|section|div|details)$/.test(el.tag) && (has('official-source-note') || has('source-list-toggle') || has('source-list') || has('field-sources'))) {
    return 'source';
  }
  if (/^(section|aside|nav)$/.test(el.tag) && has('article-language-links')) {
    return 'languageLinks';
  }
  if (el.tag === 'nav' && has('article-nav')) {
    return 'articleNav';
  }
  if (el.tag === 'div' && (has('article-ad-container') || has('game-ad-container'))) {
    return 'ad';
  }
  return null;
}

function trimAttachedLeadingComment(chunk, kind) {
  if (kind === 'author') {
    return chunk.replace(/\s*<!--\s*著者プロフィール\s*-->\s*$/, '');
  }
  if (kind === 'ad') {
    return chunk.replace(/\s*<!--\s*記事下\s*広告枠[^-]*-->\s*$/, '');
  }
  return chunk;
}

function normalizeJapaneseArticleEnding(html) {
  const articleMatch = String(html || '').match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  if (!articleMatch) return html;

  const fullArticle = articleMatch[0];
  const openTagEnd = fullArticle.indexOf('>') + 1;
  const openTag = fullArticle.slice(0, openTagEnd);
  const closeTagStart = fullArticle.toLowerCase().lastIndexOf('</article>');
  const innerHtml = fullArticle.slice(openTagEnd, closeTagStart);

  const elements = scanTopLevelElements(innerHtml);
  const buckets = {
    closing: [],
    related: [],
    author: [],
    source: [],
    languageLinks: [],
    articleNav: [],
    ad: []
  };
  const extractedSpans = [];

  for (const el of elements) {
    const kind = classifyEndingElement(el);
    if (!kind) continue;
    buckets[kind].push(innerHtml.slice(el.start, el.end).trim());
    extractedSpans.push({ start: el.start, end: el.end, kind });
  }

  if (buckets.related.length === 0 || buckets.author.length === 0) {
    return html;
  }

  const bodyParts = [];
  let cursor = 0;
  for (const span of extractedSpans) {
    const rawChunk = innerHtml.slice(cursor, span.start);
    bodyParts.push(trimAttachedLeadingComment(rawChunk, span.kind));
    cursor = span.end;
  }
  bodyParts.push(innerHtml.slice(cursor));

  const body = bodyParts
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();

  const relatedBlocks = buckets.related.map(protectRelatedBlockFromAds);
  const authorBlocks = buckets.author.map(block => addClassToOpeningTag(block, 'google-anno-skip'));

  const tailSections = [
    buildClosingThanksBlock(),
    ...relatedBlocks,
    ...authorBlocks,
    ...buckets.source,
    ...buckets.languageLinks,
    ...buckets.articleNav,
    ...buckets.ad
  ];

  const nextInner = `${body}\n${tailSections.join('\n')}\n`;
  const nextArticle = `${openTag}${nextInner}</article>`;
  return html.slice(0, articleMatch.index) + nextArticle + html.slice(articleMatch.index + fullArticle.length);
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
  next = normalizeJapaneseArticleEnding(next);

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
  CLOSING_THANKS_TEXT,
  buildClosingThanksBlock,
  buildWarmAuthorParagraph,
  normalizeJapaneseArticleEnding,
  normalizeJapaneseArticleVoice,
  protectRelatedBlockFromAds,
  syncJapaneseArticleVoice
};
