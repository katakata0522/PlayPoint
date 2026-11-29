'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { getJapaneseArticleRepoPaths } = require('./game-guide-article-catalog.cjs');

const GUIDE_BRAND = 'Google Play Points 完全攻略ガイド';
const GUIDE_H1 = 'Google Play Points 記事ガイド';
const GUIDE_PAGE_TITLE = GUIDE_H1 + ' | PlayPoint';
const GUIDE_DESCRIPTION = 'Google Play PointsとPlay Passの違い、ランクの特典、ポイントの使い道を、知りたいことから探せる記事ガイドです。必要額の計算や週次リワードの記録にも進めます。';
const GUIDE_HERO_TEXT = 'ランク・使い方・キャンペーン・トラブル・ゲーム別課金を、公式情報と計算例から探せます。';

const BLOG_HUB_TITLE = 'Play Points まとめニュース';
const BLOG_HUB_PAGE_TITLE = 'Play Points まとめニュース｜Google Play Points（プレイポイント）攻略・最新情報';
const BLOG_HUB_DESCRIPTION = 'Google Play Points（プレイポイント）の最新ニュース、ランク維持、クレジット改定、お得な貯め方や使い道、ゲーム別課金比較をわかりやすくまとめる記事サイトです。必要額の計算や週次リワードの記録にも進めます。';
const BLOG_HUB_ALTERNATE_NAMES = Object.freeze([
  'プレイポイントまとめニュース',
  'PlayPoint まとめニュース',
  'Google Play Points まとめニュース'
]);

function renderGuideBrand(isBlog = false) {
  if (isBlog) {
    return `<span class="guide-brand-news"><span class="guide-brand-en">Play Points</span><span class="guide-brand-jp">まとめニュース</span></span>`;
  }
  return `<span class="guide-brand-full"><span class="guide-wordmark">PlayPoint<span class="guide-brand-points" aria-hidden="true"><i></i><i></i><i></i></span></span><span class="guide-brand-caption">${GUIDE_BRAND}</span></span><span class="guide-brand-short">PlayPoint<span>記事ガイド</span></span>`;
}

const LEGACY_BLOG_TITLES = Object.freeze([
  'Google Play Points 記事一覧 | PlayPoint',
  `${GUIDE_BRAND} | Playポイント計算機`,
  'Google Play Points攻略・使い方ブログ | Playポイント計算機',
  'Google Play Points 攻略・使い方記事 | Playポイント計算機'
]);

const LEGACY_BLOG_NAMES = Object.freeze([
  'Google Play Points攻略・使い方ブログ',
  'Google Play Points 攻略・使い方記事',
  'Playポイント攻略'
]);

const LEGACY_BLOG_DESCRIPTIONS = Object.freeze([
  'Play Pointsの反映タイミング、使い道、ランク維持、キャンペーン確認、トラブル対処をまとめたPlayポイント計算機の攻略ブログです。'
]);

const LEGACY_HERO_TEXTS = Object.freeze([
  'ランク攻略・ポイントの使い方・キャンペーン・トラブル解決・ゲーム別課金まで。Google Play Pointsを使いこなすための攻略情報を、公式情報と計算例でまとめています。',
  '反映されない時の確認、100ポイントの目安、ランク維持、キャンペーン条件を、公式情報と計算例をもとに整理しています。'
]);

function replaceKnownValue(text, legacyValues, nextValue) {
  let output = text;
  for (const legacyValue of legacyValues) output = output.replaceAll(legacyValue, nextValue);
  return output;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function syncBlogIndexBrand(html) {
  let next = html;

  next = replaceKnownValue(next, [...LEGACY_BLOG_TITLES, GUIDE_PAGE_TITLE], BLOG_HUB_PAGE_TITLE);
  next = replaceKnownValue(next, [...LEGACY_BLOG_DESCRIPTIONS, GUIDE_DESCRIPTION], BLOG_HUB_DESCRIPTION);
  next = replaceKnownValue(next, LEGACY_BLOG_NAMES, BLOG_HUB_TITLE);
  next = replaceKnownValue(next, LEGACY_HERO_TEXTS, GUIDE_HERO_TEXT);
  next = next.replace(/(<meta\b[^>]*(?:name|property)="(?:description|og:description|twitter:description)"[^>]*content=")[^"]*(")/g, '$1' + BLOG_HUB_DESCRIPTION + '$2');
  next = next.replace(/(<meta\b[^>]*(?:property|name)="(?:og:title|twitter:title)"[^>]*content=")[^"]*(")/g, '$1' + BLOG_HUB_PAGE_TITLE + '$2');
  next = next.replace(/(<meta\b[^>]*(?:property|name)="(?:og:image|twitter:image)"[^>]*content=")[^"]*(")/g, '$1https://playpoint-sim.com/images/guides/article-guide.jpg$2')
    .replace(/(<meta\b[^>]*property="og:image:alt"[^>]*content=")[^"]*(")/, '$1Google Play Points 記事一覧：基本・ランク・使い道・トラブル・ゲーム別課金$2')
    .replace(/(<meta\b[^>]*property="og:image:type"[^>]*content=")[^"]*(")/, '$1image/jpeg$2');
  next = next.replace(/(<a\b[^>]*class="brand"[^>]*>)[\s\S]*?(<\/a>)/, `$1${renderGuideBrand(true)}$2`);

  next = next.replace(
    /(<meta\s+property=["']og:site_name["']\s+content=["'])(?:PlayPoint Lab\.|Playポイント計算機)(["'][^>]*>)/i,
    `$1${GUIDE_BRAND}$2`
  );
  next = next.replace(
    /(<link\s+rel=["']alternate["']\s+type=["']application\/rss\+xml["']\s+title=["'])[^"']*(["'])/i,
    `$1${GUIDE_BRAND} RSS$2`
  );
  next = next.replace(
    /(<link\s+rel=["']alternate["']\s+type=["']application\/atom\+xml["']\s+title=["'])[^"']*(["'])/i,
    `$1${GUIDE_BRAND} Atom$2`
  );

  if (!next.includes(`<title>${BLOG_HUB_PAGE_TITLE}</title>`)) {
    throw new Error('blog/index.html: Play Points まとめニュースのtitleを同期できませんでした');
  }
  if (!next.includes(`class="brand">${renderGuideBrand(true)}</a>`)) {
    throw new Error('blog/index.html: Play Points まとめニュースのヘッダーブランドを同期できませんでした');
  }
  if (!next.includes(`property="og:site_name" content="${GUIDE_BRAND}"`)) {
    throw new Error('blog/index.html: og:site_nameを同期できませんでした');
  }

  return next;
}

function syncArticleHeaderBrand(html, relativePath) {
  const logoPattern = /(<a\b(?=[^>]*\bclass=["'][^"']*\b(?:site-logo|logo)\b[^"']*["'])[^>]*>)[\s\S]*?(<\/a>)/i;
  if (!logoPattern.test(html)) {
    throw new Error(`${relativePath}: 記事ヘッダーのロゴリンクが見つかりません`);
  }
  return html.replace(logoPattern, `$1${renderGuideBrand()}$2`);
}

function syncArticleOgSiteName(html) {
  const existingPattern = /<meta\s+property=["']og:site_name["']\s+content=["'][^"']*["'][^>]*\/?\s*>/i;
  if (existingPattern.test(html)) {
    return html.replace(existingPattern, `<meta property="og:site_name" content="${GUIDE_BRAND}" />`);
  }

  const ogTypePattern = /(<meta\s+property=["']og:type["'][^>]*\/?\s*>)/i;
  if (ogTypePattern.test(html)) {
    return html.replace(ogTypePattern, `$1\n    <meta property="og:site_name" content="${GUIDE_BRAND}" />`);
  }

  const ogTitlePattern = /(<meta\s+property=["']og:title["'][^>]*\/?\s*>)/i;
  if (ogTitlePattern.test(html)) {
    return html.replace(ogTitlePattern, `$1\n    <meta property="og:site_name" content="${GUIDE_BRAND}" />`);
  }

  throw new Error('og:site_nameを挿入するOpen Graph基準タグが見つかりません');
}

function syncArticleBrand(html, relativePath) {
  let next = syncArticleHeaderBrand(html, relativePath);
  next = next.replaceAll('<span class="nav-sub">全攻略ガイド</span>', '<span class="nav-sub">完全攻略ガイド</span>');
  next = syncArticleOgSiteName(next);

  const guidePattern = new RegExp(`<a\\b(?=[^>]*\\bclass=["'][^"']*\\b(?:site-logo|logo)\\b[^"']*["'])[^>]*>${escapeRegExp(renderGuideBrand())}<\\/a>`, 'i');
  if (!guidePattern.test(next)) {
    throw new Error(`${relativePath}: 記事ヘッダーを「${GUIDE_BRAND}」へ同期できませんでした`);
  }
  if (!new RegExp(`property=["']og:site_name["']\\s+content=["']${escapeRegExp(GUIDE_BRAND)}["']`, 'i').test(next)) {
    throw new Error(`${relativePath}: og:site_nameを「${GUIDE_BRAND}」へ同期できませんでした`);
  }

  return next;
}

function japaneseArticleFiles(rootDir) {
  return getJapaneseArticleRepoPaths(rootDir);
}

function syncJapaneseGuideBrand(rootDir) {
  const changedFiles = [];
  const blogIndexPath = path.join(rootDir, 'blog', 'index.html');
  const blogOriginal = fs.readFileSync(blogIndexPath, 'utf8');
  const blogNext = syncBlogIndexBrand(blogOriginal);
  if (blogNext !== blogOriginal) {
    fs.writeFileSync(blogIndexPath, blogNext, 'utf8');
    changedFiles.push('blog/index.html');
  }

  const articleFiles = japaneseArticleFiles(rootDir);
  for (const relativePath of articleFiles) {
    const articlePath = path.join(rootDir, relativePath);
    if (!fs.existsSync(articlePath)) {
      throw new Error(`${relativePath}: 記事台帳にあるHTMLが見つかりません`);
    }
    const original = fs.readFileSync(articlePath, 'utf8');
    const next = syncArticleBrand(original, relativePath);
    if (next === original) continue;
    fs.writeFileSync(articlePath, next, 'utf8');
    changedFiles.push(relativePath);
  }

  return {
    articleCount: articleFiles.length,
    changedFiles
  };
}

if (require.main === module) {
  const result = syncJapaneseGuideBrand(path.join(__dirname, '..'));
  console.log(`[japanese-guide-brand] checked=${result.articleCount} changed=${result.changedFiles.length}`);
}

module.exports = {
  renderGuideBrand,
  GUIDE_BRAND,
  GUIDE_DESCRIPTION,
  GUIDE_HERO_TEXT,
  GUIDE_PAGE_TITLE,
  GUIDE_H1,
  BLOG_HUB_TITLE,
  BLOG_HUB_PAGE_TITLE,
  BLOG_HUB_DESCRIPTION,
  BLOG_HUB_ALTERNATE_NAMES,
  japaneseArticleFiles,
  syncArticleBrand,
  syncArticleHeaderBrand,
  syncArticleOgSiteName,
  syncBlogIndexBrand,
  syncJapaneseGuideBrand
};
