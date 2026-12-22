'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { GAME_EVIDENCE } = require('./intl-game-evidence.cjs');
const { regionFlowExample, syncRegionFlows } = require('./region-calculation-flow.cjs');
const COPY = {
  ja: { search: 'ゲーム名で探す', placeholder: '例：ポケポケ、原神、FGO', result: '件のゲーム', clear: '検索をクリア', edition: '日本版の参考ページ', sources: '出典と確認情報', browse: '記事を探す・人気記事', rank: '0ptからの参考ランクを見る' },
  en: { search: 'Find your game', placeholder: 'e.g. Pocket, Genshin, FGO', result: 'games shown', clear: 'Clear search', edition: 'Japan-edition reference', sources: 'Sources and verification', browse: 'Browse and popular guides', rank: 'View level progress from zero points' },
  ko: { search: '게임 이름으로 찾기', placeholder: '예: Pocket, 원신, FGO', result: '개 게임 표시', clear: '검색 지우기', edition: '일본판 참고 페이지', sources: '출처와 확인 정보', browse: '가이드 찾기·인기 글', rank: '0포인트 기준 참고 등급 보기' },
  tw: { search: '依遊戲名稱尋找', placeholder: '例如 Pocket、原神、FGO', result: '款遊戲', clear: '清除搜尋', edition: '日版參考頁面', sources: '出處與確認資訊', browse: '尋找指南與熱門文章', rank: '查看從零點數開始的參考等級' }
};
const DIRECTORY_COPY = Object.freeze({
  "ja": {
    "intro": "遊んでいるゲームを選び、購入予定額から貯まるPlayポイントを試算できます。",
    "guides": "購入前に役立つ記事"
  },
  "en": {
    "intro": "Choose a game to estimate the Play Points from your planned purchase.",
    "guides": "Guides before purchasing"
  },
  "ko": {
    "intro": "게임을 선택하고 결제 예정 금액으로 적립될 Play Points를 계산해 보세요.",
    "guides": "구매 전 참고할 글"
  },
  "tw": {
    "intro": "選擇遊戲，依預計購買金額試算可獲得的 Play Points。",
    "guides": "購買前參考指南"
  }
});
function polishJapaneseGiftCardCta(html) {
  html = html.replace(
    '<div class="game-giftcard-cta-title">💳 課金前にチェック！さらにお得にする裏技</div>',
    '<p class="game-directory-ad-label">広告・アフィリエイト</p>\n                  <div class="game-giftcard-cta-title">ギフトコードの購入条件も確認</div>'
  );
  html = html.replace(/(<a class="game-giftcard-cta-btn rakuten-primary-btn"[^>]*>)[\s\S]*?(<\/a>)/,
    '$1楽天市場の認定店を確認する →$2');
  html = html.replace(/(<a class="game-giftcard-cta-sublink"[^>]*>)[\s\S]*?(<\/a>)/,
    '$1ギフトコードの購入ガイド →$2');
  return html;
}
function polishGameDirectory(html, locale) {
  const copy = DIRECTORY_COPY[locale] || DIRECTORY_COPY.ja;
  // 計算機個別ページには適用しない、一覧専用の表示契約。
  html = html.replace('class="game-page-container"', 'class="game-page-container game-directory-layout"');
  html = html.replace(/<span class="site-logo-icon">[^<]*<\/span>\s*/, '');
  html = html.replace(/<span class="game-badge">[^<]*<\/span>\s*/, '');
  html = html.replace(/<div class="game-card-icon">[^<]*<\/div>\s*/g, '');
  if (!html.includes('class="game-directory-intro"')) {
    html = html.replace(/(<h1 class="game-title">[\s\S]*?<\/h1>)/,
      `$1\n              <p class="game-directory-intro">${copy.intro}</p>`);
  }
  if (!html.includes('games/directory.css')) {
    html = html.replace(/(<link rel="stylesheet" href="[^"]*games\/games\.css(?:\?v=[^"]*)?"\s*\/>)/,
      '$1\n  <link rel="stylesheet" href="/games/directory.css" />');
  }
  if (locale === 'ja') {
    html = polishJapaneseGiftCardCta(html);
  }
  // 短いサイドバーを廃止し、参考記事は一覧の末尾に折りたたんで残す。
  const sidebar = html.match(/\s*<!-- サイドバー -->\s*<aside class="sidebar-column">([\s\S]*?)<\/aside>/);
  if (sidebar) {
    const links = sidebar[1].match(/<ul class="sidebar-article-list">([\s\S]*?)<\/ul>/);
    if (links && !html.includes('class="game-directory-guides"')) {
      html = html.replace('</main>',
        `<details class="game-directory-guides"><summary>${copy.guides}</summary><ul>${links[1]}</ul></details>\n      </main>`);
    }
    html = html.replace(sidebar[0], '');
  }
  return html;
}
const AD_LABEL_BY_LOCALE = Object.freeze({
  ja: 'スポンサーリンク',
  en: 'Sponsored',
  ko: '광고',
  tw: '廣告'
});
function syncArticleAdSlot(html, file, locale) {
  if (!/^(?:(?:en|ko|tw)\/)?articles\/[^/]+\.html$/.test(file) || path.basename(file) === 'index.html') {
    return html;
  }
  // 同意・URL境界を通らず即時実行する旧インライン広告枠を除去する。
  html = html.replace(/\s*<div class="article-ad-slot">[\s\S]*?<\/div>\s*/g, '\n');
  const isNoindex = /<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*noindex/i.test(html);
  if (isNoindex) {
    return html.replace(/\s*<!-- 記事下 広告枠（レスポンシブ） -->\s*/g, '\n')
      .replace(/\s*<div class="article-ad-container"[^>]*>[\s\S]*?<\/div>\s*/g, '\n');
  }
  if (!/\bclass=["'][^"']*\barticle-ad-container\b/i.test(html) && html.includes('</article>')) {
    const adLabel = AD_LABEL_BY_LOCALE[locale] || AD_LABEL_BY_LOCALE.ja;
    const container = `<div class="article-ad-container">\n  <span class="article-ad-label">${adLabel}</span>\n  <ins class="adsbygoogle"\n       style="display:block"\n       data-ad-client="ca-pub-3845885843809455"\n       data-ad-slot="8250492620"\n       data-ad-format="auto"\n       data-full-width-responsive="true"></ins>\n</div>`;
    html = html.replace('</article>', `\n${container}\n</article>`);
  }
  return html;
}
function stripHtmlTags(value) {
  let text = String(value || '');
  let previous;
  do {
    previous = text;
    text = text.replace(/<[^>]*>/g, '');
  } while (text !== previous);
  return text.replaceAll('<', '').replaceAll('>', '');
}
function contentEnd(html, index) {
  const tokens = /<\/?article\b[^>]*>/gi;
  tokens.lastIndex = index;
  let depth = 0;
  for (let token; (token = tokens.exec(html));) {
    depth += /^<\/article/i.test(token[0]) ? -1 : 1;
    if (depth === 0) return tokens.lastIndex;
  }
  throw new Error('記事の閉じタグがありません');
}
function polishPage(html, file) {
  const locale = file.startsWith('en/') ? 'en' : file.startsWith('ko/') ? 'ko' : file.startsWith('tw/') ? 'tw' : 'ja';
  const copy = COPY[locale];
  if (locale === 'ja') html = html.replace(/<nav class="article-toc"([^>]*)><h2([^>]*)>([\s\S]*?)<\/h2>([\s\S]*?)<\/nav>/g,
    '<details class="inpage-toc reader-toc"><summary class="inpage-toc-title"$2>$3</summary><nav class="article-toc"$1>$4</nav></details>');
  if (locale !== 'ja' && /\/articles\/[^/]+\.html$/.test(file)) {
    // 題名に含まれる主題の繰り返しだけを省く。固有の開催時期などは残す。
    const normalize = value => stripHtmlTags(value).toLowerCase()
      .replace(/google\s*play|구글\s*플레이/g, 'googleplay').replace(/\bquests\b/g, 'quest')
      .replace(/[\s\p{P}\p{S}]/gu, '');
    const title = normalize(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] || '');
    html = html.replace(/<span class="hero-badge">([^<]+)<\/span>/g, (tag, label) =>
      label.split(/\s*·\s*/).every(part => normalize(part) && title.includes(normalize(part))) ? '' : tag);
  }
  if (locale !== 'ja' && /\/articles\/[^/]+\.html$/.test(file)) html = compactIntlToc(addPracticalToc(html, file, locale));
  const article = html.match(/<article\b[^>]*class="[^"]*\bcontent\b[^"]*"[^>]*>/i);
  if (article && !/<main\b|\brole="main"/i.test(html)) {
    const end = contentEnd(html, article.index);
    const inner = html.slice(article.index, end).replace(/class="content main-content-column"/, 'class="content"');
    html = html.slice(0, article.index) + '<main id="main-content" class="main-content-column">' + inner + '</main>' + html.slice(end);
    if (!/class="[^"]*skip-link/.test(html)) html = html.replace(/(<body\b[^>]*>)/, '$1\n<a class="skip-link" href="#main-content">本文へ移動</a>');
  }
  if (!html.includes('source-list-toggle')) html = html.replace(/(<section\b[^>]*class="[^"]*\bsource-list\b[^"]*"[^>]*>[\s\S]*?<\/section>)/, `<details class="source-list-toggle"><summary>${copy.sources}</summary>$1</details>`);
  let tools = false;
  if (html.includes('intl-article-sidebar') && !html.includes('sidebar-discovery')) {
    const blocks = [];
    const marker = '<!-- SIDEBAR_DISCOVERY_SLOT -->';
    let slotInserted = false;
    html = html.replace(/<section\b[^>]*class="sidebar-widget sidebar-widget--(?:search|browse|popular)"[^>]*>[\s\S]*?<\/section>/g, block => {
      blocks.push(block);
      if (!slotInserted) { slotInserted = true; return marker; }
      return '';
    });
    if (blocks.length) {
      const discovery = `<details class="sidebar-discovery" open data-mobile-discovery><summary>${copy.browse}</summary>${blocks.join('\n')}</details>`;
      html = html.includes(marker)
        ? html.replace(marker, () => discovery)
        : html.replace(/(<aside\b[^>]*class="[^"]*intl-article-sidebar[^"]*"[^>]*>[\s\S]*?)(<\/aside>)/, '$1' + discovery + '$2');
    }
    tools = true;
  }
  if (/^(?:en\/|ko\/|tw\/)?games\/index\.html$/.test(file)) {
    if (!html.includes('class="game-directory-notes"')) html = html.replace(/(<p class="game-portal-lead">[\s\S]*?<\/p>)/, '<details class="game-directory-notes"><summary>' + ({ja:'この計算機について',en:'About these calculators',ko:'계산기 이용 안내',tw:'關於這些計算機'})[locale] + '</summary>$1</details>');
    if (!html.includes('data-game-directory-search')) {
      html = html.replace(/(<div class="games-grid">)/, `<div class="game-search" data-game-directory-search><label for="game-search">${copy.search}</label><input id="game-search" type="search" placeholder="${copy.placeholder}" autocomplete="off"><p class="game-search-count" aria-live="polite"></p><button type="button" data-game-search-clear hidden>${copy.clear}</button></div>$1`);
    }
    if (locale !== 'ja') html = html.replace(/(<a class="game-portal-card" href="\/games\/[^"#?]+\/">)(?!<span class="game-edition-badge")/g, '$1<span class="game-edition-badge">' + copy.edition + '</span>');
    html = html.replace(/<a class="game-portal-card" href="([^"]+)"[^>]*>[\s\S]*?<\/a>/g, (card, href) => {
      const id = href.split('/').filter(Boolean).at(-1);
      if (locale !== 'ja' && href.startsWith('/games/')) card = card.replace(/(<div class="game-card-action">)[\s\S]*?(<\/div>)/, '$1' + ({en:'Japan calculator ➔',ko:'일본판 계산기 ➔',tw:'日版計算機 ➔'})[locale] + '$2');
      return card.replace(/(<p class="game-card-desc">)([\s\S]*?)(<\/p>)/, (_match, before, description, after) => {
        let brief = description;
        if (locale === 'ja') brief = id === 'umamusume'
          ? 'ウマ娘の購入プランで貯まるPlayポイントを計算できます。'
          : description.split('。')[0] + '。';
        else {
          const names = (GAME_EVIDENCE[id]?.offers?.[locale] || []).map(offer => offer.names[locale]).filter(Boolean).join(' / ');
          const reference = href.startsWith('/games/');
          if (reference) return before + description + after;
          brief = {
            en: names ? `Compare ${names}` : '',
            ko: names ? `${names} 비교` : '',
            tw: names ? `比較${names}` : ''
          }[locale].replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        }
        return brief ? before + brief + after : '';
      });
    });
    html = polishGameDirectory(html, locale);
    tools = true;
  }
  if (/^games\/[^/]+\/index\.html$/.test(file)) html = polishJapaneseGiftCardCta(html);
  if (/^(?:en\/|ko\/|tw\/)?games\//.test(file)) html = html.replace(/<span class="site-logo-text">[\s\S]*?<\/span>/, '<span class="site-logo-text">PlayPoint</span>');
  if (html.includes('res-earned-points')) tools = true;
  if (tools && !html.includes('data-site-reader-tools')) html = html.replace('</body>', '<script src="/js/site-reader-tools.js" defer data-site-reader-tools></script>\n</body>');
  if (/^(?:en\/|ko\/|tw\/|hk\/|in\/)?index\.html$/.test(file)) {
    const region = file.split('/')[0];
    if (region !== 'index.html') html = html.replace(/<img\b[^>]*src="[^"<>]*images\/calculation-flow(?:-[a-z]+)?\.svg"[^>]*>/, image => image
      .replace(/images\/calculation-flow(?:-[a-z]+)?\.svg/, `images/calculation-flow-${region}.svg`)
      .replace(/alt="[^"]*"/, `alt="${regionFlowExample(region).description}"`));
    // Google公式が案内する通常アンカーの下部限定設定を、操作のある主計算機へ適用する。
    if (!html.includes('name="playpoint:anchor-ads"')) html = html.replace('</head>', '<meta name="playpoint:anchor-ads" content="collapsed-bottom">\n</head>');
  }
  html = syncArticleAdSlot(html, file, locale);
  return html.replace(/^[\t ]+(?=\r?$)/gm, '');
}
function syncSiteReaderPolish(root) {
  syncRegionFlows(root);
  const files = ['index.html', 'en/index.html', 'ko/index.html', 'tw/index.html', 'hk/index.html', 'in/index.html'];
  const walk = dir => { if (!fs.existsSync(dir)) return; for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const file = path.join(dir, entry.name); if (entry.isDirectory()) walk(file); else if (entry.name.endsWith('.html')) files.push(path.relative(root, file).replaceAll('\\', '/')); } };
  for (const dir of ['articles', 'games', 'en/articles', 'ko/articles', 'tw/articles', 'en/games', 'ko/games', 'tw/games']) walk(path.join(root, dir));
  let changed = 0;
  for (const file of files) { const absolute = path.join(root, file), before = fs.readFileSync(absolute, 'utf8'), after = polishPage(before, file); if (before !== after) { fs.writeFileSync(absolute, after); changed++; } }
  return { checked: files.length, changed };
}
// 長い実用記事だけに補う。短い開催ニュースの導入は押し下げない。
const PRACTICAL_TOC_SLUGS = new Set([
  'google-play-points-earn-free', 'google-play-points-install-offer-not-received',
  '2026-06-20-discount-gift-cards', 'google-play-points-balance-history-progress',
  'google-play-points-500-1000-cost', 'google-play-points-discounts-promo-codes',
  'google-play-balance-combine-payment', 'google-play-games-vs-play-points',
  'google-play-points-apps-books-purchases', 'google-play-points-device-change'
]);
function addPracticalToc(html, file, locale) {
  if (!PRACTICAL_TOC_SLUGS.has(path.basename(file, '.html'))) return html;
  const original = html;
  const generatedToc = /<details class="intl-article-toc reader-toc">[\s\S]*?<\/details>/;
  const previousToc = html.match(generatedToc);
  html = previousToc ? html.slice(0, previousToc.index) + html.slice(previousToc.index + previousToc[0].length).replace(/^\r?\n/, '') : html;
  if (/\b(?:reader-toc|intl-article-toc)\b/.test(html)) return html;
  const match = html.match(/<article\b[^>]*class="[^"]*\bcontent\b[^"]*"[^>]*>/);
  if (!match) return html;
  const end = contentEnd(html, match.index), body = html.slice(match.index, end);
  const headings = [...body.matchAll(/<h2\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)]
    .filter(h => !/^(?:related|author|reading|article-next|intl-hub)/.test(h[1]));
  if (headings.length < 5) return html;
  const label = {en:'On this page',ko:'이 글의 목차',tw:'本頁目錄'}[locale];
  const toc = `<details class="intl-article-toc reader-toc"><summary>${label}</summary><nav aria-label="${label}"><ol>${headings.map(h => `<li><a href="#${h[1]}">${stripHtmlTags(h[2])}</a></li>`).join('')}</ol></nav></details>`;
  const ansMatch = body.match(/^\s*<article\b[^>]*>\s*(<section\b[^>]*class="[^"]*\banswer-box\b[^"]*"[^>]*>[\s\S]*?<\/section>)/);
  if (ansMatch && /<h2\b/.test(body.slice(ansMatch[0].length))) {
    const afterAns = match.index + ansMatch[0].length;
    if (previousToc && previousToc.index >= afterAns && /^\s*$/.test(original.slice(afterAns, previousToc.index))) {
      return original.replace(previousToc[0], toc);
    }
    return html.slice(0, afterAns) + '\n' + toc + html.slice(afterAns);
  }
  if (previousToc) return original.replace(previousToc[0], toc);
  const headingStart = body.indexOf(headings[0][0]), prefix = body.slice(0, headingStart);
  const section = prefix.lastIndexOf('<section');
  const first = section > prefix.lastIndexOf('</section>') ? section : headingStart;
  // 最初の本文見出しの直前に置き、冒頭の短い回答を先に読めるようにする。
  return html.slice(0, match.index + first) + toc + '\n' + html.slice(match.index + first);
}
function compactIntlToc(html) {
  // 既に折りたたまれた目次には、開閉をもう一段重ねない。
  const wrapped = /(<details\b[^>]*class="[^"]*\breader-toc--intl\b[^"]*"[^>]*>\s*<summary\b[^>]*>[\s\S]*?<\/summary>\s*)<(nav|details)\b([^>]*class="[^"]*\bintl-article-toc\b[^"]*"[^>]*>)([\s\S]*?)<\/\2>(\s*<\/details>)/;
  if (wrapped.test(html)) return html.replace(wrapped, (whole, outer, tag, attributes, body, end) => {
    if (tag === 'nav') return whole;
    return outer + '<nav' + attributes + body.replace(/<summary>(<h2\b[^>]*>[\s\S]*?<\/h2>)<\/summary>/, '$1') + '</nav>' + end;
  });
  const toc = html.match(/<nav\b[^>]*class="[^"]*\bintl-article-toc\b[^"]*"[^>]*>[\s\S]*?<\/nav>/);
  if (!toc) return html;
  const compact = toc[0].replace(/^<nav/, '<details').replace(/<\/nav>$/, '</details>')
    .replace(/(<h2\b[^>]*>[\s\S]*?<\/h2>)/, '<summary>$1</summary>');
  const before = html.slice(0, toc.index);
  // 長い早見表を通らずに、既存の目次から必要な項目へ進める。
  const answer = before.match(/<(?:section|div)\b[^>]*class="[^"]*\banswer-box\b[^"]*"[^>]*>/);
  if (answer && /<table\b/.test(before.slice(answer.index))) {
    const intro = before.match(/<(?:div|p)\b[^>]*class="[^"]*\bintro\b[^"]*"[^>]*>/);
    const anchor = intro ? intro.index : answer.index;
    return html.slice(0, anchor) + '\n' + compact + html.slice(anchor, toc.index) + html.slice(toc.index + toc[0].length);
  }
  return html.replace(toc[0], compact);
}
module.exports = { COPY, addPracticalToc, compactIntlToc, polishPage, syncSiteReaderPolish };
