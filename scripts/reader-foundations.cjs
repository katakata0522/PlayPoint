'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { nextFor } = require('./japanese-navigation-sidebar.cjs');
const { classifyArticleRole } = require('./article-role-registry.cjs');
const { RELATED_CHOICES } = require('./reader-related-choices.cjs');
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const { BLOG_HUB_TITLE: HUB_TITLE, BLOG_HUB_DESCRIPTION: HUB_DESCRIPTION, BLOG_HUB_ALTERNATE_NAMES } = require('./japanese-guide-brand.cjs');
// 個別に編集されたランク・ポイント記事の末尾導線とアンカーを守る。
const PRESERVED_FOLLOWTHROUGH = new Set([
  'articles/2026-07-24-play-points-100-value.html',
  'articles/2026-07-24-play-points-500-1000-value.html',
  'articles/2026-08-05-fastest-silver.html',
  'articles/2026-08-16-fastest-gold.html',
  'articles/2026-08-16-fastest-platinum.html'
]);
const QUESTIONS = [
  ['Google Play Passって何？', '定額サービスとポイント特典の関係', '/articles/2026-08-16-play-pass-worth-it.html#play-pass-basics'],
  ['ゴールドになると何が変わる？', '必要ポイントとランク別の特典', '/articles/2026-08-05-play-points-levels-guide.html'],
  ['ポイントとPlay残高はどう違う？', '交換に使うポイント・支払いに使う残高', '/articles/2025-12-25-check-balance.html']
];
const PURPOSE_SHORTCUTS = [
  ['/articles/2025-12-25-getting-started.html', 'はじめての方', 'compass', '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/>'],
  ['/guides/ranks/', 'ランク・維持', 'gold', '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/>'],
  ['/guides/using-points/', '使い道を選ぶ', 'accent', '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>'],
  ['/guides/troubleshooting/', '困ったとき', 'cobalt', '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>']
];
function replaceBlock(html, key, body, insert) {
  const block = `<!-- ${key}:start -->${body}<!-- ${key}:end -->`;
  const expression = new RegExp(`<!-- ${key}:start -->[\\s\\S]*?<!-- ${key}:end -->`);
  return expression.test(html) ? html.replace(expression, () => block) : insert(html, block);
}
// 見出しの長短は許容し、本文・検索・共有の約束を記事台帳から同期する。
function syncArticleMetadata(html, article) {
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escape(article.title)}</title>`)
    .replace(/(<h1\b[^>]*>)[\s\S]*?(<\/h1>)/, (_all, start, end) => start + escape(article.title) + end);
  const wanted = { description: article.description, 'og:title': article.title, 'twitter:title': article.title,
    'og:description': article.description, 'twitter:description': article.description };
  html = html.replace(/<meta\b[^>]*>/g, tag => {
    const name = tag.match(/(?:name|property)=["']([^"']+)["']/)?.[1];
    if (!Object.hasOwn(wanted, name)) return tag;
    return tag.replace(/content=["'][^"']*["']/, () => `content="${escape(wanted[name])}"`);
  });
  return html.replace(/(<script\b[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g, (_all, start, json, end) => {
    const data = JSON.parse(json);
    const update = node => {
      if (!node || typeof node !== 'object') return;
      const types = [].concat(node['@type'] || []);
      if (types.some(type => ['Article', 'BlogPosting', 'NewsArticle'].includes(type))) {
        node.headline = article.title; node.description = article.description;
      }
      if (Array.isArray(node)) node.forEach(update); else Object.values(node).forEach(update);
    };
    update(data); return start + JSON.stringify(data).replaceAll('<', '\\u003c') + end;
  });
}
function syncMetadata(root) {
  const registry = JSON.parse(fs.readFileSync(path.join(root, 'blog/articles.json'), 'utf8'));
  const calendar = registry.find(article => article.id === 'play-points-calendar-schedule-guide-2026');
  const bestUse = registry.find(article => article.id === 'best-use');
  bestUse.title = 'Google Play Pointsの交換先おすすめ｜使い道・クーポン・Playクレジットを比較';
  calendar.title = 'Play Pointsのお得カレンダー｜毎週・毎月の確認日';
  calendar.listTitle = calendar.title;
  calendar.description = 'Google Play Pointsの週次・月次確認カレンダー。火曜のSuper Ticket、木曜のPlay Pass特典、金曜の週次リワード、月初の増量案内を確認できます。';
  const pass = registry.find(article => article.id === 'play-pass-worth-it');
  pass.description = 'Google Play Passのカタログで遊ぶ楽しみと、木曜更新のポイント特典を紹介。家族共有・無料試用・PC利用の違いや、加入前に見たい料金と条件も確認できます。';
  const jsonFile = path.join(root, 'blog/articles.json');
  const output = JSON.stringify(registry, null, 2) + '\n';
  if (fs.readFileSync(jsonFile, 'utf8') !== output) fs.writeFileSync(jsonFile, output);
  let changed = 0;
  for (const article of registry.filter(a => a.listed !== false)) {
    const file = path.join(root, article.file.replace(/^\.\.\//, ''));
    const before = fs.readFileSync(file, 'utf8'), after = syncArticleMetadata(before, article);
    if (before !== after) { fs.writeFileSync(file, after); changed++; }
  }
  return { registry, changed };
}
function syncReaderFoundations(root, { hubOnly = false } = {}) {
  const { registry } = syncMetadata(root);
  const byId = new Map(registry.map(a => [a.id, a]));
  const catalog = registry.map(a => ({ ...a, path: a.file.replace(/^\.\.\//, ''), href: '/' + a.file.replace(/^\.\.\//, '').replace(/\/index\.html$/, '/') }));
  for (const article of registry.filter(a => !hubOnly && a.listed !== false)) {
    const file = path.join(root, article.file.replace(/^\.\.\//, ''));
    let html = fs.readFileSync(file, 'utf8');
    if (article.id === 'play-pass-worth-it') {
      const body = '<section class="section" aria-labelledby="play-pass-basics"><h2 id="play-pass-basics" tabindex="-1">Google Play Passとは？Play Pointsとの違い</h2><p>Google Play Passは、対象のゲーム・アプリを定額で利用するサービスです。対象タイトルを広告やアプリ内購入なしで使えますが、Google Playのすべてのゲームが対象になるわけではありません。</p><p>Google Play Pointsは、対象購入などでポイントを貯めて、クレジットやアイテムなどへ交換するプログラムです。Play Passの定額サービスと、Play Pointsのポイント・ランクは別の仕組みです。加入者向けのポイント特典には、地域や利用状況などの条件があります。</p><p class="reader-source"><a href="https://support.google.com/googleplay/answer/9473027?hl=ja">Google公式：Play Passの内容と対象条件（2026年10月5日確認）</a></p></section>';
      html = replaceBlock(html, 'pass-basics', body, (source, block) => source.replace(/(<section\b[^>]*class="[^"]*answer-box[^\"]*"[^>]*>[\s\S]*?<\/section>)/, '$1' + block));
      if (!html.includes('id="play-pass-basics"')) throw Error('Play Passの基本説明を配置できません');
    }
    const role = classifyArticleRole(article.file.replace(/^\.\.\//, ''));
    const related = (RELATED_CHOICES[article.id] || []).map(id => byId.get(id)).filter(Boolean).map(a => ({ href: '/' + a.file.replace(/^\.\.\//, '').replace(/\/index\.html$/, '/'), label: a.listTitle || a.title }));
    const [href, label] = nextFor(role, related, catalog.find(a => a.id === article.id));
    const actions = article.id === 'play-pass-worth-it'
      ? [['/articles/2026-09-19-play-points-calendar-schedule-guide.html#reader-calendar-title', '加入中なら、木曜の確認日を残す'], ['/articles/2025-12-25-weekly-reward.html', '金曜のリワードとの違いを読む']]
      : [[href, label]];
    // ゲーム記事の個別計算ボタンと同じ行き先を、末尾で繰り返さない。
    const primaryAction = [...html.matchAll(/<(section|aside)\b[^>]*class="[^"]*\b(?:game-guide-next-action|related-links-section|article-related-guides|contextual-guide-links)\b[^"]*"[^>]*>[\s\S]*?<\/\1>/g)].map(match => match[0]).join('\n');
    const primaryHrefs = [...primaryAction.matchAll(/href="([^"]+)"/g)].map(match => new URL(match[1], 'https://playpoint-sim.com/' + article.file.replace(/^\.\.\//, '')).pathname);
    const uniqueActions = actions.filter(([url]) => !primaryHrefs.includes(new URL(url, 'https://playpoint-sim.com/').pathname));
    const actionList = uniqueActions.length ? `<ul>${uniqueActions.map(([url, name]) => `<li><a href="${escape(url)}">${escape(name)} →</a></li>`).join('')}</ul>` : '';
    const preserveFollowthrough = PRESERVED_FOLLOWTHROUGH.has(article.file.replace(/^\.\.\//, ''));
    const existingFollowthrough = /<!-- reader-followthrough:start -->[\s\S]*?<!-- reader-followthrough:end -->/.exec(html)?.[0] || '';
    const keepEditorialFollowthrough = preserveFollowthrough && /\bdata-editorial-followthrough=["']true["']/.test(existingFollowthrough);
    const headingId = preserveFollowthrough && !existingFollowthrough && !/\bid=["']article-section-2["']/.test(html) ? ' id="article-section-2"' : '';
    const editorialMarker = preserveFollowthrough && !existingFollowthrough ? ' data-editorial-followthrough="true"' : '';
    const body = `<nav class="reader-followthrough"${editorialMarker} aria-label="読んだ後の確認先"><h2${headingId}>${uniqueActions.length ? 'このあと確認すること' : '別の疑問を調べる'}</h2>${actionList}<p><a href="/blog/">記事トップから別の疑問を探す</a></p></nav>`;
    // 個別のおすすめ欄がある記事では、同じ記事への追加導線を重ねない。
    if (!keepEditorialFollowthrough) {
      html = html.includes('data-editorial-next="true"') || (!uniqueActions.length && primaryHrefs.length)
        ? html.replace(/<!-- reader-followthrough:start -->[\s\S]*?<!-- reader-followthrough:end -->\s*/g, '')
        : replaceBlock(html, 'reader-followthrough', body, (source, block) => source.replace(/(<(?:div|section)\b[^>]*class="[^"]*author-profile-box[^\"]*"[^>]*>)/, block + '$1'));
    }
    // 古い相対リンクも、用途が分かる名称に統一する。
    html = html.replace(/(<a\b[^>]*href="(?:\.\.\/blog\/|\/blog\/)"[^>]*>)\s*(?:記事一覧(?:へ)?|攻略記事一覧)\s*(<\/a>)/g, '$1記事トップ$2');
    fs.writeFileSync(file, html);
  }
  const hub = path.join(root, 'blog/index.html'); let html = fs.readFileSync(hub, 'utf8');
  html = html.replace(/([\t ]*<script\b[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g, (_all, start, json, end) => {
    const data = JSON.parse(json);
    // 一覧の入口にはパンくずを表示しない。1項目だけの無効なBreadcrumbListを残さない。
    // 除去位置の前後を連結せず、HTMLのトークン境界を残す。
    if (data['@type'] === 'BreadcrumbList') return '\n';
    if (data['@type'] === 'Blog') {
      data.name = HUB_TITLE;
      data.alternateName = BLOG_HUB_ALTERNATE_NAMES;
      data.description = HUB_DESCRIPTION;
    }
    return start + JSON.stringify(data) + end;
  });
  const chevron = '<svg class="hub-purpose-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
  const entry = `<nav class="reader-hub-entry hub-purpose-strip" aria-label="目的から探す">${PURPOSE_SHORTCUTS.map(([href, label, tone, iconPaths]) => `<a class="hub-purpose-link" href="${href}"><span class="hub-purpose-left"><svg class="hub-purpose-icon hub-purpose-icon--${tone}" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths}</svg><span>${label}</span></span>${chevron}</a>`).join('')}</nav>`;
  const entryBlock = '<!-- reader-hub-entry:start -->' + entry + '<!-- reader-hub-entry:end -->';
  if (/<!-- reader-hub-entry:start -->[\s\S]*?<!-- reader-hub-entry:end -->/.test(html)) {
    html = html.replace(/<!-- reader-hub-entry:start -->[\s\S]*?<!-- reader-hub-entry:end -->/, entryBlock);
  } else {
    const mainMatch = html.match(/<main\b[^>]*class="[^"]*guide-hub-main[^"]*"[^>]*>/);
    if (!mainMatch) throw Error('記事ハブのmain領域がありません');
    const insertAt = mainMatch.index + mainMatch[0].length;
    html = html.slice(0, insertAt) + '\n' + entryBlock + html.slice(insertAt);
  }
  fs.writeFileSync(hub, html);
  for (const relative of ['latest/index.html', 'author/katakata.html']) {
    const file = path.join(root, relative); let body = fs.readFileSync(file, 'utf8');
    body = body.replace(/(<a\b[^>]*href="(?:\.\.\/blog\/|\/blog\/)"[^>]*>)\s*(?:記事一覧(?:へ)?|攻略記事一覧)\s*(<\/a>)/g, '$1記事トップ$2');
    fs.writeFileSync(file, body);
  }
}
module.exports = { HUB_TITLE, HUB_DESCRIPTION, QUESTIONS, PURPOSE_SHORTCUTS, syncArticleMetadata, syncMetadata, syncReaderFoundations };
