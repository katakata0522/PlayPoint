'use strict';
const { INTERNATIONAL_LOCALES } = require('./locale-ids.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { classifyArticleRole } = require('./article-role-registry.cjs');
const { createRevision } = require('./article-asset-versioning.cjs');
const { COPY: readingCopy } = require('../js/reading-library.js');
const { metadata: gameMetadata } = require('./intl-game-article-discovery.cjs');
const { applyEditorialCues } = require('./intl-editorial-cues.cjs');
function text(html) {
  return String(html).replace(/<script\b[^>]*>[\s\S]*?<\/script[^>]*>/gi, ' ').replace(/<style\b[^>]*>[\s\S]*?<\/style[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/&(?:amp|quot|apos|lt|gt|nbsp);|&#(?:x[\da-f]+|\d+);/gi, entity => {
      const named = { '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' };
      if (named[entity]) return named[entity];
      const code = entity.startsWith('&#x') ? parseInt(entity.slice(3), 16) : parseInt(entity.slice(2), 10);
      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
    }).replace(/\s+/g, ' ').trim();
}
function articleEntries(root) {
  const jp = JSON.parse(fs.readFileSync(path.join(root, 'blog/articles.json'), 'utf8')).filter(a => a.listed !== false)
    .map(a => ({ ...a, path: a.file.replace(/^\.\.\//, ''), locale: 'ja' }));
  const intl = INTERNATIONAL_LOCALES.flatMap(locale => fs.readdirSync(path.join(root, locale, 'articles')).filter(f => f.endsWith('.html') && f !== 'index.html')
    .map(f => ({ path: `${locale}/articles/${f}`, locale })));
  return [...jp, ...intl];
}
function extractSections(html) {
  const article = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] || '';
  const body = article.split(/<div\b[^>]*class=["'][^"']*\bauthor-(?:profile-)?box\b/i)[0].replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, ' ').replace(/<details class="reading-metadata">[\s\S]*?<\/details>/g, ' ')
    .replace(/<details\b[^>]*class=["'][^"']*\b(?:reader-toc(?:--intl)?|inpage-toc|intl-article-toc)\b[^"']*["'][^>]*>[\s\S]*?<\/details>/gi, ' ')
    .replace(/<!-- reading-tools:start -->[\s\S]*?<!-- reading-tools:end -->/g, ' ')
    .replace(/<!-- discovery-diary:start -->[\s\S]*?<!-- discovery-diary:end -->/g, '')
    .replace(/<details\b[^>]*class=["'][^"']*\breader-toc--intl\b[^"']*["'][^>]*>[\s\S]*?<\/details>/gi, ' ')
    .replace(/<div\b[^>]*class=["'][^"']*\barticle-ad-(?:container|slot)\b[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, '')
    .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, '').replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, '');
  const headings = [...body.matchAll(/<h([23])\b([^>]*)>([\s\S]*?)<\/h\1>/gi)];
  const sections = headings.map((m, i) => ({ id: m[2].match(/\bid=["']([^"']+)/)?.[1] || '', heading: text(m[3]),
    text: text(body.slice(m.index + m[0].length, headings[i + 1]?.index ?? body.length)).slice(0, 12000) }))
    .filter(s => s.text && !/関連記事|次に読む|次に確認|あわせて読みたい|こちらの記事もおすすめ|こちらの攻略記事もおすすめ|著者|公式参照|確認に使用|確認した.*(?:情報|公式)|Related|Sources|About the author|관련 글|참고 자료|相關文章|參考資料/i.test(s.heading));
  const intro = text(body.slice(0, headings[0]?.index ?? body.length));
  if (intro) sections.unshift({ id: html.match(/<h1\b[^>]*\bid=["']([^"']+)/i)?.[1] || 'article-title', heading: text(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || ''), text: intro });
  return sections;
}
const scopeCopy = {
  en: 'US reference. Offers depend on your Google Play country and account.',
  ko: '대한민국 기준. 혜택은 Google Play 국가와 계정에 따라 달라집니다.',
  tw: '台灣條件。優惠依 Google Play 國家／地區與帳號而定。'
};
// 表示言語と商品の販売地域が異なる記事は、地域条件を明示したまま同期する。
const articleScopeCopy = {
  ...Object.fromEntries([...require('./intl-market-guides.json'), ...require('./intl-purchase-guides.json')]
    .filter(article => article.scope)
    .map(article => [article.file, article.scope])),
  'tw/articles/gakuen-idolmaster-japan-google-play-vs-web-shop.html': '日本版商品／日圓（JPY）。Play Points 條件依實際 Google Play 國家／地區與帳號而定。'
};
const compactScopeCopy = {
  en: ['United States', 'United States reference. Offers depend on your Google Play country and account.'],
  ko: ['대한민국', '대한민국 기준입니다. 혜택은 Google Play 국가와 계정에 따라 달라집니다.'],
  tw: ['台灣', '台灣條件。優惠依 Google Play 國家／地區與帳號而定。']
};
const diaryCopy = {
  ja: ['受け取った結果を今週の日記に残す', '受取後のポイントや賞品を記録できます。記録はこの端末に保存され、Google Playとは連携しません。', '今週の日記を開く'],
  en: ['Keep a record of this week’s reward', 'After claiming in Google Play, record the points or prize here. Your diary stays on this device and does not connect to your Google account.', 'Open this week’s diary'],
  ko: ['이번 주에 받은 혜택을 기록해 두세요', 'Google Play에서 받은 포인트나 경품을 기록할 수 있습니다. 기록은 이 기기에 저장되며 Google 계정과 연결되지 않습니다.', '이번 주 기록 열기'],
  tw: ['記下這週領到的獎勵', '在 Google Play 領取後，可以在這裡記錄點數或獎品。紀錄只儲存在此裝置，不會連結 Google 帳戶。', '開啟本週紀錄']
};
function withoutReadingMount(html) {
  return html.replace(/\s*<!-- reading-tools:start -->[\s\S]*?<!-- reading-tools:end -->[ \t]*(?:\r?\n)?/g, '')
    .replace(/<div class="article-header-meta">\s*(<details class="reading-metadata">[\s\S]*?<\/details>)\s*<\/div>/g, '$1');
}
function readingMount(html, locale, isHub) {
  const copy = readingCopy[locale], hub = locale === 'ja' ? '/blog/' : '/' + locale + '/articles/';
  html = withoutReadingMount(html);
  const bookmarkIcon = '<svg class="reading-bookmark-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/></svg>';
  const inner = isHub
    ? '<details id="reading-library" class="reading-library"><summary>' + copy[2] + '</summary><p>' + copy[8] + '</p></details>'
    : '<div class="reading-tools" data-reading-tools><button type="button" disabled aria-pressed="false">' + bookmarkIcon + '<span class="reading-bookmark-label">' + copy[0] + '</span></button><a data-reading-library-link href="' + hub + '#reading-library">' + copy[2] + '</a><span role="status"></span></div>';
  const block = '\n<!-- reading-tools:start -->' + inner + '<!-- reading-tools:end -->\n';
  if (isHub && locale === 'ja') return html.includes('<!-- hub-library-mount -->') ? html.replace('<!-- hub-library-mount -->', '<!-- hub-library-mount -->' + block) : html.replace(/(<div\b[^>]*id="pagination"[^>]*>[\s\S]*?<\/div>)/i, '$1' + block);
  // 初期HTMLにも読書UIがあるため、JSだけでなく静的生成時に配置を揃える。
  if (isHub && html.includes('data-intl-reading-library-slot')) {
    return html.replace(/(<div\b[^>]*data-intl-reading-library-slot[^>]*>)/i, '$1' + block);
  }
  if (isHub) return html.replace(/[ \t]*(<div\b[^>]*(?:data-intl-guide-controls|id="article-grid")[^>]*>)/i, (_, tag) => block + tag);
  if (locale !== 'ja') {
    const hero = html.match(/(<div\b[^>]*class="[^"]*\bhero\b[^"]*"[^>]*>[\s\S]*?)(<\/div>\s*<article\b)/i);
    if (hero) {
      const metadata = /<details class="reading-metadata">[\s\S]*?<\/details>/;
      const opening = metadata.test(hero[1])
        ? hero[1].replace(metadata, details => '<div class="article-header-meta">' + details + block + '</div>')
        : hero[1].trimEnd() + block;
      return html.replace(hero[0], opening + hero[2]);
    }
  }
  const header = [...html.matchAll(/<header\b[^>]*>[\s\S]*?<\/header>/gi)].find(match => /<h1\b/i.test(match[0]));
  if (header) {
    if (header[0].includes('<details class="reading-metadata">')) {
      return html.replace(header[0], tag => tag.replace(/<details class="reading-metadata">[\s\S]*?<\/details>/,
        metadata => '<div class="article-header-meta">' + metadata + block + '</div>'));
    }
    return html.replace(header[0], tag => tag + block);
  }
  return html.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, tag => tag + block);
}
// 本文変換と検索レコードを同じHTMLから作る。ファイルI/Oは呼び出し側だけで行う。
// 既存の単一ブロックはその場で更新する。除去後の末尾改行を再挿入で増やさない。
function replaceExistingMarkedBlock(html, name, block) {
  const pattern = new RegExp('<!-- ' + name + ':start -->[\\s\\S]*?<!-- ' + name + ':end -->', 'g');
  if ([...html.matchAll(pattern)].length !== 1) return null;
  return html.replace(pattern, () => block.trim());
}

// 日付の値と正本のtime要素を保持し、最初に見える日付だけを要約する。
function compactReadingMetadata(html, locale) {
  html = html.replace(/<details class="reading-metadata"><summary>[\s\S]*?<\/summary>([\s\S]*?)<\/details>/g, '$1');
  const copy = { ja: ['公開', '更新', '日付の詳細'], en: ['Published', 'Updated', 'Date details'], ko: ['공개', '수정', '날짜 정보'], tw: ['發佈', '更新', '日期詳情'] }[locale];
  return html.replace(/<(p|div)\b([^>]*\bclass="[^"]*(?:hero-meta|article-post-meta|article-meta)[^"]*"[^>]*)>([\s\S]*?)<\/\1>/g, (whole, tag, attrs, inner) => {
    const published = inner.match(/data-article-date="published" datetime="(\d{4}-\d{2}-\d{2})"/)?.[1];
    const modified = inner.match(/data-article-date="modified" datetime="(\d{4}-\d{2}-\d{2})"/)?.[1];
    if (!published) return whole;
    const updated = modified && modified > published;
    return `<details class="reading-metadata"><summary>${copy[updated ? 1 : 0]} ${updated ? modified : published} <span>${copy[2]}</span></summary>${whole}</details>`;
  });
}

function prepareDiscoveryArticle(html, entry) {
  html = html.replace(/<!-- reader-toc:start -->[\s\S]*?<!-- reader-toc:end -->\s*/g, '');
  const role = classifyArticleRole(entry.path);
  // 本文の解析を待たせず、計測コア→依存コードの実行順は維持する。
  // 初回配色を決めるreading-themeとナビ配置の同期処理は対象外。
  html = html.replace(/<script\b[^>]*\bsrc=["'][^"']*(?:js\/(?:analytics-core|intent-tracking|third-party)|blog\/article)\.js(?:\?[^"']*)?["'][^>]*>/gi,
    tag => /\b(?:defer|async|type)\s*(?:=|\s|>)/i.test(tag) ? tag : tag.replace('<script', '<script defer'));
  html = withoutReadingMount(html);
  if (entry.locale === 'ja') {
    // タイトル前の定型バッジを省き、確認日と根拠は既存の詳細・出典に残す。
    html = html.replace(/\s*<span\b[^>]*class="[^"]*\bhero-badge\b[^"]*"[^>]*>[\s\S]*?<\/span>/g,
      badge => /終了|期限|未確定|開催中|非公開/.test(text(badge)) ? badge : '');
  }
  html = html.replace(/\s*<p\b[^>]*class="[^"]*\barticle-region-scope\b[^"]*"[^>]*>[\s\S]*?<\/p>/g, '');
  if (entry.locale !== 'ja') {
    const compactScope = /\/articles\/google-play-points-cash-conversion\.html$/.test(entry.path) ? compactScopeCopy[entry.locale] : null;
    const scope = compactScope
      ? '<p class="article-region-scope" aria-label="' + compactScope[1] + '">' + compactScope[0] + '</p>'
      : '<p class="article-region-scope">' + (articleScopeCopy[entry.path] || scopeCopy[entry.locale]) + '</p>';
    html = html.replace(/(<h1\b[^>]*>[\s\S]*?<\/h1>)/i, '$1\n' + scope);
  }
  html = html.replace(/<h1\b([^>]*)>/i, (tag, attrs) => /\bid\s*=/.test(attrs) ? tag : '<h1' + attrs + ' id="article-title">');
  // 既存アンカーを維持し、見出しへ安定した直リンク先を補う。
  let index = 0;
  html = html.replace(/(<article\b[^>]*>)([\s\S]*?)(<\/article>)/i, (_, start, body, end) => {
    const used = new Set([...body.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]));
    return start + body.replace(/<h([23])\b([^>]*)>/gi, (tag, level, attrs) => {
      if (/\bid\s*=/.test(attrs)) return tag;
      do { index++; } while (used.has('article-section-' + index));
      used.add('article-section-' + index);
      return `<h${level}${attrs} id="article-section-${index}">`;
    }) + end;
  });
  if (entry.locale === 'ja' && /data-game-guide-article="true"/.test(html)) {
    const articleBody = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] || '';
    const headings = [...articleBody.matchAll(/<h2\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)]
      .map(match => ({ id: match[1], label: text(match[2]) }))
      .filter(heading => ((["games/efootball/google-play-points-vs-efootball-points/index.html", "games/fgo/pity-cost/index.html", "games/starrail/supply-pass-value/index.html", "games/zzz/membership-value/index.html", "games/pad/pad-pass-value/index.html", "games/arknights/monthly-pass-limited-scout/index.html", "games/pokepoke/premium-pass-guide/index.html", "games/dokkan/google-play-vs-webstore/index.html", "games/hbr/google-play-vs-webshop/index.html", "games/honkai3rd/google-play-vs-charge-center/index.html", "games/phantomparade/google-play-vs-webshop/index.html", "games/prospi-a/google-play-vs-konami-store/index.html", "games/pokemon-go/google-play-vs-webstore/index.html"].includes(entry.path) && heading.id === "article-section-7" || entry.path === "games/genshin/welkin-value/index.html" && heading.id === "article-section-8" || entry.path === "games/monst/google-play-vs-webshop/index.html" && heading.id === "article-section-6" || entry.path === "games/proseka/google-play-vs-webstore/index.html" && heading.id === "article-section-8") && heading.label === "よくある質問") || !/公式ソース|出典|次にやること|別の疑問|あわせて|こちらの記事|こちらの攻略記事|よくある質問|関連|運営者|この記事の著者/.test(heading.label));
    if (headings.length > 1) {
      const toc = '<!-- reader-toc:start --><details class="inpage-toc reader-toc"><summary class="inpage-toc-title">目次を開く</summary><nav aria-label="この記事の目次"><ol>' + headings.map(heading => `<li><a href="#${heading.id}">${heading.label}</a></li>`).join('') + '</ol></nav></details><!-- reader-toc:end -->';
      html = html.replace(/(<section\b[^>]*class="[^"]*answer-box[^"]*"[^>]*>[\s\S]*?<\/section>)/, '$1\n' + toc);
    }
  }
  const existingDiary = entry.locale === 'ja' && html.match(/<section\b[^>]*aria-labelledby="diary-cta"[^>]*>[\s\S]*?<\/section>/);
  if (existingDiary) {
    // 本文の日記案内を活かし、同じ案内を末尾へ重ねない。
    html = html.replace(existingDiary[0], existingDiary[0].replace(/href="\.\.\/"/, 'href="/?mode=diary&amp;week=current" data-diary-entry')
      .replace('受け取ったポイントを週ごとに残して、自分だけの年間記録を作れます。', '受け取ったポイントを週ごとに記録できます。記録はこの端末に保存され、Google Playとは連携しません。'))
      .replace(/\s*<!-- discovery-diary:start -->[\s\S]*?<!-- discovery-diary:end -->/g, '');
  } else if (role === 'retention' && /weekly-reward/.test(entry.path)) {
    const copy = diaryCopy[entry.locale], home = entry.locale === 'ja' ? '/' : `/${entry.locale}/`;
    const block = `\n<!-- discovery-diary:start --><aside class="article-diary-link"><h2>${copy[0]}</h2><p>${copy[1]}</p><a href="${home}?mode=diary&amp;week=current" data-diary-entry>${copy[2]}</a></aside><!-- discovery-diary:end -->\n`;
    html = replaceExistingMarkedBlock(html, 'discovery-diary', block) ??
      html.replace(/\s*<!-- discovery-diary:start -->[\s\S]*?<!-- discovery-diary:end -->/g, '').replace('</article>', block + '</article>');
  } else {
  html = html.replace(/\s*<!-- discovery-diary:start -->[\s\S]*?<!-- discovery-diary:end -->/g, '');
  }
  html = readingMount(compactReadingMetadata(html, entry.locale), entry.locale, false);
  html = applyEditorialCues(html, entry.path);
  const record = { path: '/' + entry.path, title: text(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || entry.title || ''),
      description: entry.description || text(html.match(/<meta name="description" content="([^"]*)"/)?.[1] || ''),
      category: entry.category || '', tags: [...new Set([...(entry.tags || []), ...[gameMetadata('/' + entry.path)?.name].filter(Boolean)])], role, sections: extractSections(html) };
  return { html, record };
}

function buildDiscoveryAssets(root) {
  const versions = new Map();
  const version = asset => {
    if (!versions.has(asset)) versions.set(asset, createRevision(path.join(root, asset)));
    return versions.get(asset);
  };
  const READING_THEME_BOOTSTRAP = `<script>(function(){var d=document.documentElement,t='';d.dataset.guideJs='1';try{var s=JSON.parse(localStorage.getItem('katakata_blog_settings')||'{}');if(s&&typeof s==='object'&&!Array.isArray(s)&&!(s.version>1)&&(s.theme==='light'||s.theme==='dark'))t=s.theme;}catch(e){}d.dataset.readingTheme=t||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');})()</script>`;
  const block = assets => {
    const scripts = assets.map(asset => `<script defer src="/${asset}?v=${version(asset)}"></script>`).join('\n');
    return `\n<!-- discovery-assets:start -->\n${READING_THEME_BOOTSTRAP}\n<script defer src="/js/reading-theme.js?v=${version('js/reading-theme.js')}"></script>\n<link rel="stylesheet" href="/articles/article-discovery.css?v=${version('articles/article-discovery.css')}">\n<link rel="stylesheet" href="/articles/reading-theme.css?v=${version('articles/reading-theme.css')}">\n${scripts}\n<!-- discovery-assets:end -->\n`;
  };
  // 検索は一覧、表の拡張は本文だけ。保存とテーマは両方で使う。
  return {
    article: block(['js/reading-library.js', 'js/reading-experience.js']),
    hub: block(['js/article-search.js', 'js/reading-library.js']),
    searchModule: '/js/article-search.js?v=' + version('js/article-search.js')
  };
}

function applyDiscoveryAssets(html, assets, { article = false, searchModule = '' } = {}) {
  if (article && searchModule) html = html.replace(/<script\b[^>]*\bsrc="[^"]*\/js\/guide-navigation\.js(?:\?[^"]*)?"[^>]*>/g, tag => tag.replace(/\sdata-search-module="[^"]*"/g, '').replace(/>$/, ` data-search-module="${searchModule}">`));
  // 本文を覆う大型アンカーを避ける。新しい記事にも適用し、既存の明示設定は優先する。
  // 広告ローダーの共有契約を使い、第三者の広告DOMをCSSで隠さない。
  if ((article || (/<html\b[^>]*\blang="(?:en|ko|zh-TW)"/i.test(html) && /intl-layout-container/.test(html)))
    && !/<meta\b[^>]*\bname="playpoint:anchor-ads"/i.test(html)) {
    html = html.replace(/<\/head>/i, '<meta name="playpoint:anchor-ads" content="collapsed-bottom">\n</head>');
  }
  // JSが遮断されても共通の読みやすいlight配色を使う。通常時は同期theme scriptが保存/OS設定を優先する。
  html = html.replace(/<html\b([^>]*)>/i, (_tag, attributes) =>
    '<html' + attributes.replace(/\sdata-reading-theme=(?:"[^"]*"|'[^']*')/gi, '') + ' data-reading-theme="light">');
  // 共通テーマを各ページの既存CSSより後で適用する。二重挿入せず再生成も安定させる。
  return html.replace(/\s*<!-- discovery-assets:start -->[\s\S]*?<!-- discovery-assets:end -->\s*/g, '\n')
    .replace(/\s*<\/head>/, assets + '</head>');
}

function syncArticleDiscovery(root) {
  // 最終生成済みのゲーム一覧を使い、後続の拡張で追加されたタイトルも検索へ含める。
  const portal = fs.readFileSync(path.join(root, 'games/index.html'), 'utf8');
  const calculators = [...portal.matchAll(/<a\b[^>]*class="game-portal-card"[^>]*href="\.\/([a-z0-9-]+)\/"[^>]*>[\s\S]*?<h2 class="game-card-title">([\s\S]*?)<\/h2>[\s\S]*?<\/a>/g)]
    .map(match => ({ id: match[1], title: text(match[2]), href: '/games/' + match[1] + '/' }));
  if (!calculators.length) throw new Error('ゲーム一覧から検索候補を生成できません');
  const calculatorFile = path.join(root, 'blog/game-calculators.json');
  const calculatorOutput = JSON.stringify(calculators, null, 2) + '\n';
  if (!fs.existsSync(calculatorFile) || fs.readFileSync(calculatorFile, 'utf8') !== calculatorOutput) {
    fs.writeFileSync(calculatorFile, calculatorOutput);
  }
  const entries = articleEntries(root), indexes = { ja: [], en: [], ko: [], tw: [] };
  const hubs = ['blog/index.html', ...INTERNATIONAL_LOCALES.map(l => `${l}/articles/index.html`)];
  const assets = buildDiscoveryAssets(root);
  for (const entry of entries) {
    const file = path.join(root, entry.path);
    const before = fs.readFileSync(file, 'utf8');
    const prepared = prepareDiscoveryArticle(before, entry);
    const html = applyDiscoveryAssets(prepared.html, assets.article, { article: true, searchModule:assets.searchModule });
    // 本文とアセットを別々に読み書きせず、記事単位で最終結果だけ保存する。
    if (html !== before) fs.writeFileSync(file, html);
    indexes[entry.locale].push(prepared.record);
  }
  for (const [locale, articles] of Object.entries(indexes)) {
    const target = locale === 'ja' ? 'blog/article-search-index.json' : `${locale}/articles/article-search-index.json`;
    const file = path.join(root, target), output = JSON.stringify({ version: 1, locale, articleCount: articles.length, articles });
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== output) fs.writeFileSync(file, output);

    const metaTarget = locale === 'ja' ? 'blog/article-search-meta.json' : `${locale}/articles/article-search-meta.json`;
    const metaArticles = articles.map(article => ({
      ...article,
      sections: Array.isArray(article.sections)
        ? article.sections.map(section => ({ heading: section.heading || '', text: '' }))
        : []
    }));
    const metaFile = path.join(root, metaTarget);
    const metaOutput = JSON.stringify({ version: 1, locale, articleCount: articles.length, articles: metaArticles });
    if (!fs.existsSync(metaFile) || fs.readFileSync(metaFile, 'utf8') !== metaOutput) fs.writeFileSync(metaFile, metaOutput);
  }
  for (const relative of hubs) {
    const file = path.join(root, relative);
    const before = fs.readFileSync(file, 'utf8');
    const locale = relative.startsWith('blog/') ? 'ja' : relative.split('/')[0];
    const html = readingMount(applyDiscoveryAssets(before, assets.hub), locale, true);
    if (html !== before) fs.writeFileSync(file, html);
  }
  return entries.length;
}
module.exports = { text, articleEntries, extractSections, prepareDiscoveryArticle, compactReadingMetadata, applyDiscoveryAssets, syncArticleDiscovery };
if (require.main === module) console.log('Article discovery:', syncArticleDiscovery(path.resolve(__dirname, '..')));
