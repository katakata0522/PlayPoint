'use strict';

const strict = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { blockExternalRequests } = require('./article-css-smoke.cjs');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { INTERNATIONAL_LOCALES } = require('../../scripts/locale-ids.cjs');
const { measureTextContrast } = require('./accessibility-browser.cjs');
const { resolveBrowserConcurrency, runWithConcurrency } = require('./browser-concurrency.cjs');

const ROOT = path.resolve(__dirname, '../..');
const ARTIFACT_DIR = path.join(ROOT, 'browser-smoke-artifacts');
const CHROME_PATH = process.env.CHROME_PATH;
const REQUESTED_BASE_URL = (process.env.SMOKE_BASE_URL || '').trim();
const REPRESENTATIVE_CASES = [
  ...['seven-eleven-gift-card-lottery', 'familymart-gift-card-lottery', 'google-play-gift-card-comparison']
    .map(slug => ({ key: 'posa-' + slug, path: 'articles/2026-10-23-' + slug + '.html', allArticle: true, related: true, posa: true })),
  // 2026年10月の実測4記事はPC／390px／320pxを毎回検査する。
  ...[
    ['play-fest-2026', 'articles/2026-10-10-google-play-fest-2026.html'],
    ['play-pass-2x-6x', 'articles/2026-10-10-play-pass-double-points-6x.html'],
    ['super-weekly-real-results', 'articles/2026-10-10-super-weekly-reward-results.html'],
    ['diamond-play-pass-value', 'articles/2026-10-10-diamond-play-pass-value.html']
  ].map(([key, articlePath]) => ({ key, path: articlePath, allArticle: true, related: true })),
  ...['monst-in-app-packs-guide', 'pokemon-sleep-play-points-coupon', 'gakumas-webshop-google-play', 'bluearchive-monthly-packs-guide', 'nikke-monthly-card-midasbuy'].map(slug => ({ key: slug, path: 'articles/' + (slug.startsWith('monst') ? '2026-09-19-' : '2026-09-26-') + slug + '.html', allArticle: true, related: true })),
  { key: 'decision-normalized', path: 'articles/2025-12-25-best-use.html', noIntro: true, related: true },
  { key: 'saved-coupon-deletion', path: 'articles/2026-07-25-play-points-coupon-not-applied.html', allArticle: true, related: true },
  { key: 'troubleshooting-modern', path: 'articles/2026-03-10-play-points-reflection-timing.html', related: true },
  { key: 'retention-super-ticket', path: 'articles/2026-09-19-google-play-super-ticket.html', related: true },
  { key: 'retention-quests', path: 'articles/2026-07-31-google-play-quests.html', related: true },
  { key: 'game-decision-deep', path: 'games/fgo/pity-cost/index.html', allArticle: true, noIntro: true, related: true },
  { key: 'international-decision', path: 'en/articles/google-play-points-earn-free.html', related: true },
  { key: 'international-quest-reading', path: 'en/articles/google-play-quests.html', intro: true, related: true },
  { key: 'cash-opening-ja', path: 'articles/2026-07-24-play-points-cash-conversion.html', related: true, openingV2: true },
  { key: 'cash-opening-en', path: 'en/articles/google-play-points-cash-conversion.html', answerSelector: ':scope > .intro', intro: true, related: true, openingV2: true, compactScope: true, collapsedToc: true },
  { key: 'cash-opening-ko', path: 'ko/articles/google-play-points-cash-conversion.html', answerSelector: ':scope > .intro', intro: true, related: true, openingV2: true, compactScope: true, collapsedToc: true },
  { key: 'cash-opening-tw', path: 'tw/articles/google-play-points-cash-conversion.html', answerSelector: ':scope > .intro', intro: true, related: true, openingV2: true, compactScope: true, collapsedToc: true },
  { key: 'traditional-chinese-use', path: 'tw/articles/google-play-points-use-coupons.html', related: true }
];
// 全件確認は明示指定時だけ実行し、通常CIの代表ケースは維持する。
const CASES = process.env.ARTICLE_REVIEW_ALL === '1'
  ? [
      ...JSON.parse(fs.readFileSync(path.join(ROOT, 'blog/articles.json'), 'utf8'))
        .filter(article => article.listed !== false)
        .map(article => article.file.replace(/^\.\.\//, '')),
      ...INTERNATIONAL_LOCALES.flatMap(locale => fs.readdirSync(path.join(ROOT, locale, 'articles'))
        .filter(file => file.endsWith('.html') && file !== 'index.html')
        .map(file => locale + '/articles/' + file))
    ].map(file => ({ key: file.replace(/[/.]/g, '-'), path: file, allArticle: true }))
  : REPRESENTATIVE_CASES;
const VIEWPORTS = [
  { key: 'desktop', width: 1280, height: 900 },
  { key: 'mobile', width: 390, height: 844 },
  { key: 'narrow', width: 320, height: 800 }
];
const MIME = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

function assert(value, message) { if (!value) throw new Error(message); }
function normalizeBaseUrl(value) { const url = new URL(value); if (!url.pathname.endsWith('/')) url.pathname += '/'; url.search = ''; url.hash = ''; return url.href; }

function startLocalServer(readBaseBlob = null) {
  const server = http.createServer((request, response) => {
    let pathname = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const absolute = path.resolve(ROOT, '.' + pathname);
    if (!absolute.startsWith(ROOT + path.sep) || absolute.includes(path.sep + '.git' + path.sep)) return response.writeHead(403).end();
    const headers = { 'cache-control': 'no-store', 'content-type': MIME[path.extname(absolute).toLowerCase()] || 'application/octet-stream' };
    if (readBaseBlob) {
      const bytes = readBaseBlob(path.relative(ROOT, absolute).split(path.sep).join('/'));
      if (!bytes) return response.writeHead(404).end();
      return response.writeHead(200, headers).end(request.method === 'HEAD' ? undefined : bytes);
    }
    fs.stat(absolute, (error, stat) => {
      if (error || !stat.isFile()) return response.writeHead(404).end();
      response.writeHead(200, headers);
      if (request.method === 'HEAD') response.end(); else fs.createReadStream(absolute).pipe(response);
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ baseUrl: 'http://127.0.0.1:' + server.address().port + '/', close: () => new Promise((done, fail) => server.close(error => error ? fail(error) : done())) }));
  });
}

async function inspectArticle(browser, baseUrl, article) {
  const origin = new URL(baseUrl).origin;
  const context = await browser.newContext({ javaScriptEnabled: false, reducedMotion: 'reduce', viewport: { width: VIEWPORTS[0].width, height: VIEWPORTS[0].height } });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    if (route.request().resourceType() === 'stylesheet') return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    return route.fulfill({ status: 204, body: '' });
  });
  const page = await context.newPage();
  let currentViewport = VIEWPORTS[0];
  try {
    const response = await page.goto(new URL(article.path, baseUrl).href, { waitUntil: 'load', timeout: 45000 });
    assert(response && response.ok(), article.key + ': HTTP failure');
    await page.locator('.content').waitFor({ state: 'attached', timeout: 15000 });

    for (const viewport of VIEWPORTS) {
      currentViewport = viewport;
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.evaluate(() => {
        window.scrollTo(0, 0);
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
        document.querySelectorAll('details.inpage-toc[open]').forEach(d => d.removeAttribute('open'));
        void document.documentElement.offsetWidth;
      });
      if (article.posa) {
        const image = await page.locator('.article-eyecatch-wrap img').evaluate(img => ({ loaded: img.complete && img.naturalWidth === 1200 && img.naturalHeight === 630, width: img.getBoundingClientRect().width }));
        assert(image.loaded && image.width <= viewport.width, article.key + '/' + viewport.key + ': dedicated image missing or overflowing');
        const toc = page.locator('.inpage-toc a[href^="#"]').first();
        const tocDetails = page.locator('details.inpage-toc');
        if (await tocDetails.count() && await tocDetails.first().getAttribute('open') === null) await tocDetails.first().locator('summary').click();
        const anchor = await toc.getAttribute('href');
        await toc.click();
        assert(new URL(page.url()).hash === anchor, article.key + '/' + viewport.key + ': table of contents navigation failed');
        assert(await page.locator(anchor).count() === 1, article.key + ': missing table of contents target');
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      const result = await page.evaluate(answerSelector => {
        const content = document.querySelector('.content');
        const answer = content?.querySelector(answerSelector || ':scope > .answer-box, :scope > .editorial-answer');
        const intro = content?.querySelector(':scope > .intro');
        const summary = content?.querySelector(':scope > .summary-box');
        const heading = content?.querySelector(':scope > .section > h2');
        const marker = content?.querySelector(':scope > .intro > strong:first-child');
        const related = content?.querySelector('.related-links-section > ul, .contextual-guide-links > ul, .article-related-guides > ul');
        const shared = [...document.querySelectorAll('link[rel="stylesheet"]')].find(link => link.href.includes('article-shared.css'));
        const style = element => element ? getComputedStyle(element) : null;
        const rendered = element => Boolean(element && element.getClientRects().length && style(element).visibility !== 'hidden');
        const answerStyle = style(answer);
        return {
          popularCopyWidth: document.querySelector('.sidebar-popular-feature-copy')?.getBoundingClientRect().width || 0,
          sharedLoaded: Boolean(shared?.sheet),
          contentBackgroundColor: (() => {
            for (let element=content; element; element=element.parentElement) {
              const color=style(element).backgroundColor;
              if (!['transparent','rgba(0, 0, 0, 0)'].includes(color)) return color;
            }
            return 'rgb(255, 255, 255)';
          })(),
          fallbackTheme: document.documentElement.dataset.readingTheme,
          answerPresent: Boolean(answer),
          headingPresent: Boolean(heading),
          answer: rendered(answer) ? { borderLeftWidth: answerStyle.borderLeftWidth, borderLeftStyle:answerStyle.borderLeftStyle, borderLeftColor:answerStyle.borderLeftColor, backgroundImage:answerStyle.backgroundImage, backgroundColor:answerStyle.backgroundColor } : null,
          intro: rendered(intro),
          summary: rendered(summary),
          heading: rendered(heading),
          marker: rendered(marker),
          related: rendered(related),
          openingStylesheet: [...document.querySelectorAll('link[rel="stylesheet"]')].some(link => link.href.includes('article-opening-v2.css')),
          openingAnswerTextLength: answer?.textContent?.replace(/\\s+/g, ' ').trim().length || 0,
          compactScopeText: document.querySelector('.article-region-scope')?.textContent?.trim() || '',
          collapsedToc: Boolean(content?.querySelector(':scope > details.reader-toc--intl > nav.intl-article-toc')),
          tocToggle: (() => {
            const summary = content?.querySelector('details.intl-article-toc > summary');
            if (!summary) return null;
            const toggle = summary.getBoundingClientRect();
            const label = summary.querySelector('h2') || summary;
            const title = label.getBoundingClientRect();
            return { height: toggle.height, titleOffset: title.top - toggle.top, label:label.textContent.trim() };
          })(),
          horizontalOverflow: document.documentElement.scrollWidth - window.innerWidth
        };
      }, article.answerSelector);

      if (viewport.width > 860 && result.popularCopyWidth) assert(result.popularCopyWidth >= 80, article.key + ': 人気記事の本文幅が狭すぎる');
      assert(result.sharedLoaded, article.key + '/' + viewport.key + ': article-shared.css not attached');
      assert(result.fallbackTheme === 'light', article.key + '/' + viewport.key + ': readable static theme missing without JavaScript');
      if (!article.allArticle || result.answerPresent) {
        assert(result.answer, article.key + '/' + viewport.key + ': answer surface missing');
        const hasFill = result.answer.backgroundColor !== 'rgba(0, 0, 0, 0)' && result.answer.backgroundColor !== 'transparent' && result.answer.backgroundColor !== result.contentBackgroundColor;
        const hasBorder = parseFloat(result.answer.borderLeftWidth) > 0 && !['none','hidden'].includes(result.answer.borderLeftStyle) && !['transparent','rgba(0, 0, 0, 0)',result.contentBackgroundColor].includes(result.answer.borderLeftColor);
        assert(hasFill || hasBorder || result.answer.backgroundImage !== 'none', article.key + '/' + viewport.key + ': conclusion must remain distinct from the reading surface');
      }
      if (!article.allArticle || result.headingPresent) {
        assert(result.heading, article.key + '/' + viewport.key + ': section heading missing');
      }
      if (article.intro) {
        assert(result.intro, article.key + '/' + viewport.key + ': intro missing');
      }
      if (article.noIntro) assert(!result.intro, article.key + '/' + viewport.key + ': legacy intro must not return');
      if (article.summary) {
        assert(result.summary, article.key + '/' + viewport.key + ': summary missing');
      }
      if (article.marker) assert(result.marker, article.key + '/' + viewport.key + ': important emphasis missing');
      if (article.openingV2) {
        assert(result.openingStylesheet, article.key + '/' + viewport.key + ': opening v2 stylesheet missing');
        assert(result.openingAnswerTextLength > 0, article.key + '/' + viewport.key + ': first answer must contain the decision');
      }
      if (article.compactScope) assert(result.compactScopeText.length > 0 && result.compactScopeText.length <= 20, article.key + '/' + viewport.key + ': region scope is not compact');
      if (article.collapsedToc) assert(result.collapsedToc, article.key + '/' + viewport.key + ': long article navigation must be optional');
      if (result.tocToggle) assert(result.tocToggle.label && result.tocToggle.height >= 44 && result.tocToggle.height <= 56 && result.tocToggle.titleOffset <= 16, article.key + '/' + viewport.key + ': TOC marker and title must share a compact, tappable row');
      if (article.related) {
        assert(result.related, article.key + '/' + viewport.key + ': related navigation missing');
      }
      if (viewport.width <= 860) assert(result.horizontalOverflow <= 1, article.key + '/mobile: horizontal overflow ' + result.horizontalOverflow + 'px');
      const focusTarget = page.locator('.content a:visible').first();
      assert(await focusTarget.count() === 1, article.key + '/' + viewport.key + ': visible focus target missing');
      await page.keyboard.press('Tab');
      await focusTarget.focus();
      const focus = await focusTarget.evaluate(element => ({ visible: element.matches(':focus-visible'), width: parseFloat(getComputedStyle(element).outlineWidth), style: getComputedStyle(element).outlineStyle }));
      assert(focus.visible && focus.width >= 2 && focus.style !== 'none', article.key + '/' + viewport.key + ': keyboard focus indicator missing');
      const relatedTarget = page.locator('.content .related-links-section > ul > li > a, .content .contextual-guide-links > ul > li > a, .content .article-related-guides > ul > li > a').first();
      if (await relatedTarget.count()) {
        const visibility = await relatedTarget.evaluate(element => getComputedStyle(element.closest('.related-links-section, .contextual-guide-links, .article-related-guides')).contentVisibility);
        assert(visibility === 'visible', article.key + '/' + viewport.key + ': related navigation must have stable rendered geometry');
        await relatedTarget.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await page.evaluate(() => { void document.documentElement.offsetWidth; });
        await relatedTarget.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await relatedTarget.hover();
        await relatedTarget.click({ trial: true });
        const motion = await relatedTarget.evaluate(element => ({ transform: getComputedStyle(element).transform, transition: getComputedStyle(element).transitionDuration }));
        assert(motion.transform === 'none' && motion.transition.split(',').every(value => parseFloat(value) === 0), article.key + '/' + viewport.key + ': reduced motion not respected');
      }
      if (article.path.startsWith('articles/') || article.path.startsWith('games/')) {
        const sidebar = page.locator('.ja-article-sidebar');
        assert(await sidebar.count() === 1, article.key + ': 日本語サイドバーがありません');
        assert(await sidebar.locator('.sidebar-next-link').count() === 1, article.key + ': 次行動は1件');
        const nextRead = sidebar.locator('.reader-next-read .sidebar-related-link');
        assert(await nextRead.count() === 1, article.key + ': 次の関連記事を1件に絞る');
        const nextReadHref = new URL(await nextRead.getAttribute('href'), page.url());
        assert(nextReadHref.origin === origin && nextReadHref.pathname !== new URL(page.url()).pathname, article.key + ': 同じサイトの別記事へ案内する');
        assert(await nextRead.getAttribute('href') !== await sidebar.locator('.sidebar-next-link').getAttribute('href'), article.key + ': 次行動と同じリンクを重ねない');
        assert(await relatedTarget.count() > 0, article.key + ': 本文の関連記事を残す');
        const next = sidebar.locator('.sidebar-next-link');
        await next.focus();
        const outline = await next.evaluate(el => ({ width: parseFloat(getComputedStyle(el).outlineWidth), visible: el.matches(':focus-visible') }));
        assert(outline.visible && outline.width >= 2, article.key + ': サイドバーのフォーカス表示');
        await next.click({ trial: true });
        await nextRead.focus();
        const relatedOutline = await nextRead.evaluate(el => ({ width: parseFloat(getComputedStyle(el).outlineWidth), visible: el.matches(':focus-visible') }));
        assert(relatedOutline.visible && relatedOutline.width >= 2, article.key + ': 次の関連記事のフォーカス表示');
        await nextRead.click({ trial: true });
        const bounds = await sidebar.boundingBox();
        assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= viewport.width + 1, article.key + ': サイドバーの横はみ出し');
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
      const evidenceName = 'article-design-' + article.key + '-' + viewport.key;
      if (process.env.ARTICLE_FULL_SCREENSHOTS === '1') {
        await page.screenshot({ path: path.join(ARTIFACT_DIR, evidenceName + '.png'), fullPage: true });
      }
      fs.writeFileSync(path.join(ARTIFACT_DIR, evidenceName + '.json'), JSON.stringify({ article, viewport, result, focus }, null, 2));
      if (article.key === 'saved-coupon-deletion') {
        for (const id of ['saved-coupon-deletion', 'remove-checkout-offer', 'coupon-expiration']) {
          await page.locator('.answer-box a[href="#' + id + '"]').click();
          assert(new URL(page.url()).hash === '#' + id, article.key + '/' + viewport.key + ': answer link did not reach ' + id);
        }
      }
      if (article.key === 'retention-super-ticket') {
        for (const id of ['article-section-3', 'save-use-deadlines', 'article-section-5']) {
          const section = page.locator('.section').filter({ has: page.locator('#' + id) });
          await section.scrollIntoViewIfNeeded();
          if (process.env.ARTICLE_FULL_SCREENSHOTS === '1') {
            await section.screenshot({ path: path.join(ARTIFACT_DIR, evidenceName + '-' + id + '.png') });
          }
        }
      }
      console.log('[article-design-smoke] ' + article.key + '/' + viewport.key + ': OK');
    }
  } catch (error) {
    fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
    try { await page.screenshot({ path: path.join(ARTIFACT_DIR, 'article-design-' + article.key + '-' + currentViewport.key + '.png'), fullPage: true }); } catch {}
    throw error;
  } finally {
    await context.close();
  }
}

async function inspectGameReading(browser, baseUrl) {
  const origin = new URL(baseUrl).origin;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.fulfill({ status: 204, body: '' }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    const articlePath = '/games/fgo/pity-cost/';
    let response = await page.goto(new URL(articlePath, baseUrl).href, { waitUntil: 'load' });
    assert(response?.ok(), 'ゲーム記事の正規URLを開けません');
    const button = page.locator('[data-reading-tools] button');
    await button.waitFor({ state: 'visible' });
    assert(await button.isEnabled(), 'ゲーム記事の保存ボタンが無効です');
    await button.click();
    await button.and(page.locator('[aria-pressed="true"]')).waitFor({ state: 'visible' });
    assert(await button.getAttribute('aria-pressed') === 'true', 'ゲーム記事を保存できません');
    response = await page.goto(new URL(articlePath + 'index.html', baseUrl).href, { waitUntil: 'load' });
    assert(response?.ok(), 'ゲーム記事の別名URLを開けません');
    assert(await button.getAttribute('aria-pressed') === 'true', '別名URLで保存状態が失われました');
    const state = await page.evaluate(() => window.PlayPointReading.makeStore(localStorage).read());
    assert(state.saved.length === 1 && state.saved[0].path === articlePath, '保存先が正規URLに統一されていません');
    assert(state.recent.length === 1 && state.recent[0].path === articlePath, '閲覧履歴が重複しました');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'article-game-reading-mobile.png'), fullPage: true });
    response = await page.goto(new URL('/blog/#reading-library', baseUrl).href, { waitUntil: 'load' });
    assert(response?.ok(), '記事一覧を開けません');
    const links = page.locator('#reading-library a').filter({ hasText: 'FGO' });
    assert(await links.count() >= 1, '保存一覧からゲーム記事へ戻れません');
    assert(errors.length === 0, 'ゲーム記事の実行時エラー: ' + errors.join('; '));
    console.log('[article-design-smoke] game reading save/alias/history/hub: OK');
  } finally { await context.close(); }
}

// 既存suiteで海外記事の検索・保存・小画面・テーマを一続きに確認する。
const INTL_READING_CASES = [
  { locale: 'en', width: 1280, query: 'quests' },
  { locale: 'en', width: 320, query: 'quests' },
  { locale: 'ko', width: 390, query: '퀘스트' },
  { locale: 'tw', width: 320, query: '任務' }
];
async function inspectIntlReadingCase(browser, baseUrl, item) {
  const origin = new URL(baseUrl).origin;
  {
    const context = await browser.newContext({ viewport: { width: item.width, height: 900 }, reducedMotion: 'reduce' });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.fulfill({ status: 204, body: '' }));
    const page = await context.newPage();
    const errors = [];
    const searchRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (/article-search(?:-index)?\.(?:js|json)/.test(request.url())) searchRequests.push(request.url()); });
    try {
      await page.goto(new URL('/' + item.locale + '/articles/google-play-quests.html', baseUrl).href, { waitUntil: 'load' });
      assert(searchRequests.length === 0, item.locale + ': 記事の初期表示では検索索引を取得しない');
      const searchTrigger = page.locator('[aria-controls="guide-search"]');
      const header = await page.locator('.site-header-inner').evaluate(el => ({width:el.clientWidth, scroll:el.scrollWidth, height:el.getBoundingClientRect().height}));
      assert(header.scroll <= header.width + 1 && header.height <= 76, item.locale + ': 検索追加後もヘッダーを一段に収める');
      await searchTrigger.click();
      const dialog = page.locator('#guide-search');
      const articleSearch = dialog.locator('input');
      await articleSearch.fill(item.query);
      await dialog.locator('.guide-search-result').first().waitFor({state:'visible'});
      // 軽量メタ描画後に本索引の読込完了で再描画が走るため、本索引の反映完了を待ってからDOM検証へ進む。
      await page.waitForFunction(
        hub => Boolean(window.__playpointSearchIndexCache && window.__playpointSearchIndexCache[hub]),
        '/' + item.locale + '/articles/'
      );
      const excerpts = await dialog.locator('.guide-search-result > span').allTextContents();
      assert(excerpts.length && excerpts.every(text => Array.from(text).length <= ({en:162,ko:102,tw:82})[item.locale]), item.locale + ': スマホの抜粋を短く比較できる');
      const targets = await dialog.locator('.guide-search-result').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
      assert(targets.length && targets.every(href => href.startsWith('/' + item.locale + '/articles/')), item.locale + ': 検索結果は現在の地域の記事へ進む');
      const nativeQuery = {en:'Puzzle and Dragons',ko:'퍼즐앤드래곤',tw:'龍族拼圖'}[item.locale];
      const nativeTarget = '/' + item.locale + '/articles/puzzle-and-dragons-pass.html';
      await articleSearch.fill(nativeQuery);
      assert(await dialog.locator('.guide-search-result').first().getAttribute('href') === nativeTarget, item.locale + ': 現地名・正式名で記事内検索から対象へ進む');
      const broadQuery = {en:'points',ko:'포인트',tw:'點數'}[item.locale];
      await articleSearch.fill(broadQuery);
      assert(await dialog.locator('.guide-search-result').count() === 20, item.locale + ': 多数の検索結果は20件のプレビューを表示する');
      const allResults = dialog.locator('.guide-search-all');
      assert(await allResults.getAttribute('href') === '/' + item.locale + '/articles/?pp_q=' + encodeURIComponent(broadQuery), item.locale + ': 全件リンクに検索語を引き継ぐ');
      const allBounds = await allResults.boundingBox();
      const firstResultBounds = await dialog.locator('.guide-search-result').first().boundingBox();
      assert(allBounds && firstResultBounds && allBounds.y + allBounds.height <= firstResultBounds.y + 1 && allBounds.y + allBounds.height < 900, item.locale + ': 全件リンクをプレビューの上で操作できる');
      await articleSearch.fill('zzzznomatch999999');
      assert(await dialog.locator('.guide-search-result').count() === 0, item.locale + ': 一致しない語句の古い結果を消す');
      assert((await dialog.locator('.guide-search-status').innerText()).trim(), item.locale + ': ゼロ件の案内を残す');
      await articleSearch.press('Escape');
      assert(!await dialog.evaluate(el => el.open), item.locale + ': Escapeで検索を閉じる');
      assert(await searchTrigger.evaluate(el => document.activeElement === el), item.locale + ': 検索ボタンへフォーカスを戻す');
      if (item.width <= 760) {
        const headingLink = page.locator('.intl-article-toc a[href^="#"]').last();
        const toc = page.locator('details.intl-article-toc, details.reader-toc--intl').first();
        await toc.locator(':scope > summary').click();
        const targetId = (await headingLink.getAttribute('href')).slice(1);
        await headingLink.click();
        await page.waitForFunction(id => {
          const header = document.querySelector('.intl-article-site-header').getBoundingClientRect();
          const target = document.getElementById(id).getBoundingClientRect();
          return scrollY > 100 && header.top >= -1 && header.bottom <= 80 && target.top >= header.bottom;
        }, targetId);
        assert(await page.locator('.author-box:visible').count() === 1 && await page.locator('.sidebar-widget--author:visible').count() === 0, item.locale + ': スマホの著者表示は本文の署名一度だけ');
        await searchTrigger.click();
        await articleSearch.press('Escape');
      }
      const save = page.locator('.reading-tools button');
      await save.waitFor({ state: 'visible' });
      assert(await page.locator('.hero').evaluate(el => {
        const tools = el.querySelector('.reading-tools');
        const metadata = el.querySelector('.reading-metadata');
        return tools && metadata && !!(metadata.compareDocumentPosition(tools) & Node.DOCUMENT_POSITION_FOLLOWING);
      }), item.locale + ': reading controls must follow article metadata inside the hero');
      const title = await page.locator('h1').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      const body = await page.locator('.content').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      assert(title >= body * 1.5, item.locale + ': article title must be visually distinct from body copy');
      const headingFrame = await page.locator('.content h2:not(.intl-article-toc h2)').first().evaluate(el => {
        const css = getComputedStyle(el);
        return { border: parseFloat(css.borderLeftWidth), padding: parseFloat(css.paddingLeft), radius: parseFloat(css.borderRadius), size: parseFloat(css.fontSize), weight: Number(css.fontWeight), inAnswer: Boolean(el.closest('.answer-box,.editorial-answer')) };
      });
      assert(headingFrame.size >= body && headingFrame.weight >= 600, item.locale + ': section heading must be distinct from body copy');
      if (headingFrame.inAnswer) assert(headingFrame.border === 0 && headingFrame.padding === 0 && headingFrame.radius === 0, item.locale + ': answer heading must not add a second frame');
      await save.click();
      await save.and(page.locator('[aria-pressed="true"]')).waitFor({ state: 'visible' });
      assert(await save.getAttribute('aria-pressed') === 'true', item.locale + ': saving failed');
      const headerSavedCount = page.locator('.header-saved-badge');
      await page.waitForFunction(() => document.querySelector('.header-saved-badge')?.textContent.trim() === '1');
      assert(await headerSavedCount.isVisible(), item.locale + ': saved badge should become visible');
      if (item.width <= 760) {
        const menu = page.locator('.intl-mobile-menu');
        await menu.locator(':scope > summary').click();
        await menu.locator('[data-reading-library-menu]').click();
        assert(!await menu.evaluate(el => el.open), item.locale + ': 履歴へ移動した後はメニューを閉じる');
      } else await page.locator('.header-library-btn').click();
      const libraryDialog = page.locator('#intl-library-dialog');
      await libraryDialog.waitFor({ state: 'visible' });
      assert(await libraryDialog.evaluate(el => el.open), item.locale + ': reading library should open in an in-page dialog');
      const library = page.locator('#reading-library');
      await library.waitFor({ state: 'visible' });
      const savedArticle = library.locator('a[href="/' + item.locale + '/articles/google-play-quests.html"]');
      await savedArticle.first().waitFor({ state: 'visible', timeout: 15000 });
      assert(await savedArticle.count() >= 1, item.locale + ': saved article missing from library');
      await page.keyboard.press('Escape');
      assert(!await libraryDialog.evaluate(el => el.open), item.locale + ': Escape should close reading library dialog');
      await page.goto(new URL('/' + item.locale + '/articles/', baseUrl).href, { waitUntil: 'load' });
      const search = page.locator('[data-guide-search]');
      const categorySelect = page.locator('[data-guide-category]');
      const sortSelect = page.locator('[data-guide-sort]');
      await search.waitFor({ state: 'visible' });
      await categorySelect.waitFor({ state: 'visible' });
      await sortSelect.waitFor({ state: 'visible' });
      assert(await page.locator('[data-guide-start]').count() === 0, item.locale + ': Featured guides wall must be removed');
      if (item.width <= 760) {
        const menu = page.locator('.intl-mobile-menu');
        await menu.locator(':scope > summary').click();
        assert(await menu.locator('nav a:visible').count() === 10, item.locale + ': mobile menu links including popular guides must be visible');
        const menuBounds = await menu.locator('nav').boundingBox();
        assert(menuBounds && menuBounds.x >= 0 && menuBounds.x + menuBounds.width <= item.width, item.locale + ': mobile menu must fit the screen');
        await menu.locator('[data-reader-popular]').click();
        assert(!await menu.evaluate(el => el.open), item.locale + ': 人気記事へ移動した後はメニューを閉じる');
        const rankingHeading = page.locator('#reader-popular h2');
        await rankingHeading.waitFor({ state: 'visible' });
        assert(await rankingHeading.evaluate(el => el === document.activeElement), item.locale + ': 人気記事の見出しへフォーカスを移す');
        await menu.locator(':scope > summary').click();
        await menu.locator('a[href="/' + item.locale + '/articles/#intl-hub-earn"]').click();
        await page.waitForFunction(() => document.querySelector('[data-guide-category]')?.value === 'earn');
        assert(!await menu.evaluate(el => el.open), item.locale + ': 分類へ移動した後はメニューを閉じる');
        assert(await page.locator('[data-guide-grid] [data-guide-card]:visible').evaluateAll(cards => cards.length > 0 && cards.every(card => card.dataset.category === 'earn')), item.locale + ': メニューから選んだ分類を表示する');
        await categorySelect.selectOption('all');
        const regions = page.locator('.site-region-switcher');
        await regions.locator(':scope > summary').click();
        assert(await regions.locator('.site-region-menu a:visible').count() === 5, item.locale + ': region destinations must be visible');
        const regionBounds = await regions.locator('.site-region-menu').boundingBox();
        assert(regionBounds && regionBounds.x >= 0 && regionBounds.x + regionBounds.width <= item.width, item.locale + ': region menu must fit the screen');
        await regions.locator(':scope > summary').click();
      }
      const bounds = await search.boundingBox();
      assert(bounds && bounds.y + bounds.height < 900, item.locale + ': guide search must be reachable in the first viewport');
      if (item.width > 760) {
        const firstCardBox = await page.locator('[data-guide-grid] [data-guide-card]:visible').first().boundingBox();
        assert(firstCardBox && firstCardBox.y < 900, item.locale + ': first article card must start in the first viewport without Featured guides wall');
      }
      const more = page.locator('[data-guide-more]');
      const defaultFilters = await more.locator(':scope > summary').innerText();
      await more.locator(':scope > summary').click();
      const game = page.locator('[data-guide-game]');
      await game.selectOption('genshin');
      const selectedGame = await game.locator('option:checked').innerText();
      await more.locator(':scope > summary').click();
      assert(await more.locator(':scope > summary').innerText() === selectedGame, item.locale + ': 閉じたフィルターでも選んだゲームが分かる');
      await page.reload({waitUntil:'load'});
      assert(await game.inputValue() === 'genshin' && await more.locator(':scope > summary').innerText() === selectedGame, item.locale + ': URLから選択表示を復元する');
      await game.selectOption('all');
      assert(await more.locator(':scope > summary').innerText() === defaultFilters, item.locale + ': 選択解除で通常の見出しへ戻る');
      await more.locator(':scope > summary').click();
      await search.fill(nativeQuery);
      await page.waitForFunction(target => document.querySelector('[data-guide-grid] [data-guide-card]:not([hidden])')?.getAttribute('href') === target, nativeTarget);
      assert(await page.locator('[data-guide-grid] [data-guide-card]:visible').count() === 1, item.locale + ': 一覧も同じ現地名で同じ記事を表示する');
      await search.fill(item.query);
      await page.waitForFunction(() => document.querySelectorAll('[data-guide-grid] [data-guide-card]:not([hidden])').length > 0);
      await page.waitForFunction(() => document.querySelector('[data-guide-result]')?.getAttribute('aria-busy') === 'false');
      const polluted = await page.locator('[data-guide-grid] [data-guide-card]:visible').evaluateAll(cards => cards.some(card => {
        const excerpt = card.querySelector('.intl-guide-card__excerpt')?.textContent.trim() || '';
        return excerpt && excerpt.endsWith(card.dataset.search.trim());
      }));
      assert(!polluted, item.locale + ': search-only aliases leaked into the visible excerpt');
      await search.fill('zzzznomatch999999');
      await page.locator('[data-guide-empty]').waitFor({ state: 'visible' });
      assert(await page.locator('.search-recovery button').count() >= 1, item.locale + ': empty search has no recovery');
      await search.fill('');
      await page.locator('[data-guide-grid] [data-guide-card]:visible').first().waitFor({ state: 'visible' });
      await categorySelect.selectOption('levels');
      assert(await categorySelect.inputValue() === 'levels', item.locale + ': selected category state missing');
      const categories = await page.locator('[data-guide-grid] [data-guide-card]:visible').evaluateAll(cards => cards.map(card => card.dataset.category));
      assert(categories.length && categories.every(category => category === 'levels'), item.locale + ': category filter returned unrelated guides');
      await sortSelect.selectOption('oldest');
      assert(await sortSelect.inputValue() === 'oldest', item.locale + ': sort selection failed');
      await sortSelect.selectOption('newest');
      await categorySelect.selectOption('all');
      for (const theme of ['light', 'dark']) {
        if (theme === 'dark') await page.locator('.reading-theme-toggle').click();
        const state = await page.evaluate(() => ({ theme: document.documentElement.dataset.readingTheme, overflow: document.documentElement.scrollWidth - innerWidth }));
        assert(state.theme === theme && state.overflow <= 1, item.locale + '/' + theme + ': theme or reflow failed');
        await search.focus();
        const focus = await search.evaluate(el => ({ visible: el.matches(':focus-visible'), width: parseFloat(getComputedStyle(el).outlineWidth) }));
        assert(focus.visible && focus.width >= 2, item.locale + '/' + theme + ': search keyboard focus missing');
        await page.screenshot({ path: path.join(ARTIFACT_DIR, 'intl-guide-' + item.locale + '-' + item.width + '-' + theme + '.png'), fullPage: true });
      }
      assert(errors.length === 0, item.locale + ': runtime errors: ' + errors.join('; '));
      console.log('[article-design-smoke] ' + item.locale + ': save, library, first-view search, results, zero results, categories, light/dark, reflow: OK');
    } catch (error) {
      // 保存欄の初期HTMLと読み込み後を区別できるよう、失敗画面も保管する。
      try {
        await page.screenshot({ path: path.join(ARTIFACT_DIR, 'intl-reading-' + item.locale + '-failed.png'), fullPage: true });
        const state = await page.evaluate(() => ({ ready: document.readyState, libraryText: document.querySelector('#reading-library')?.innerText, linkCount: document.querySelectorAll('#reading-library a').length }));
        fs.writeFileSync(path.join(ARTIFACT_DIR, 'intl-reading-' + item.locale + '-failed.json'), JSON.stringify({ error: error.message, url: page.url(), ...state }, null, 2));
      } catch {}
      throw error;
    } finally { await context.close(); }
  }
}

async function inspectMarkerThemes(browser, baseUrl) {
  const context=await browser.newContext({viewport:{width:320,height:800},reducedMotion:'reduce'});
  const origin=new URL(baseUrl).origin;
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.fulfill({status:204,body:''}));
  const page=await context.newPage();
  try {
    for(const file of ['articles/2026-08-05-play-points-multiplier-stacking.html',...['en','ko','tw'].map(l=>l+'/articles/google-play-points-100-value.html')]) {
      await page.goto(new URL('/'+file,baseUrl).href,{waitUntil:'load'});
      for(const theme of ['light','dark']) {
        if(await page.evaluate(()=>document.documentElement.dataset.readingTheme)!==theme){
          const toggle=page.locator('#theme-toggle');
          if(!await toggle.isVisible()) {
            if(file.startsWith('articles/')) {
              await page.locator('[aria-controls="guide-menu"]').click();
              const settings=page.locator('#guide-menu details').filter({has:toggle});
              if(await settings.count() && !await settings.evaluate(el=>el.open)) await settings.locator(':scope > summary').click();
            }
            else await page.locator('.intl-mobile-menu > summary').click();
          }
          await toggle.click();
          if(file.startsWith('articles/')) {if(await page.locator('#guide-menu').evaluate(el=>el.open)) await page.locator('#guide-menu .guide-close').click();}
          else {const menu=page.locator('.intl-mobile-menu');if(await menu.evaluate(el=>el.open)) await menu.locator(':scope > summary').click();}
        }
        const values=await page.evaluate(measureTextContrast,'.content .marker-yellow');
        assert(values.length>0,file+': 既存の重要箇所マーカーが表示される');
        assert(values.every(v=>!v.unknown.length&&v.ratio>=4.5),file+'/'+theme+': マーカーと文字のコントラストが不足 '+JSON.stringify(values));
      }
    }
    console.log('[article-design-smoke] editorial markers: JA/EN/KO/TW, 320px light/dark contrast: OK');
  } finally {await context.close();}
}

// PR Gate: compare the actual merge base and candidate only when these articles or their tool changed.
const GIFT_CLOSURE_FILES = [
  'articles/2026-12-13-google-play-digital-gift-20percent-2026.html',
  'articles/2026-12-13-dpay-digital-egift-10000-lottery.html',
  'articles/2026-12-13-google-play-digital-gift-not-delivered.html',
  'articles/2026-12-15-lawson-google-play-gift-card-2026.html',
];

// Follow the reader-facing fragment before checking actual painted text in lazy article sections.
async function readGiftFragment(page, fragment, selector) {
  const url = new URL(page.url());
  url.hash = fragment;
  await page.goto(url.href);
  await page.waitForFunction(id => document.querySelector(':target')?.id === id, fragment);
  const element = page.locator(selector);
  await element.scrollIntoViewIfNeeded();
  await page.waitForFunction(sel => {
    const node = document.querySelector(sel);
    if (!node?.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })) return false;
    const box = node.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight &&
      box.right > 0 && box.left < innerWidth && Boolean(node.innerText.trim());
  }, selector, { timeout: 10000 });
  return element;
}

async function inspectGiftArticle(browser, base, file, width, version, output) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, locale: 'ja-JP', reducedMotion: 'reduce', serviceWorkers: 'block' });
  try {
    const origin = new URL(base).origin;
    await blockExternalRequests(context, origin);
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', r => { if (new URL(r.url()).origin === origin && r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    strict.equal((await page.goto(new URL(file, base).href, { waitUntil: 'load' })).status(), 200);
    await page.evaluate(() => document.fonts.ready);
    const heading = page.locator('h1');
    strict.equal(await heading.count(), 1);
    strict.ok(await heading.isVisible());
    const h1 = await heading.innerText(), after = version === 'after';
    if (after && [GIFT_CLOSURE_FILES[0], GIFT_CLOSURE_FILES[1]].includes(file)) strict.match(h1, /終了/);
    const fits = async () => strict.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), file + ' overflows at ' + width);
    await fits();
    await page.screenshot({ path: path.join(output, path.basename(file, '.html') + '-' + width + '-' + version + '.jpg'), quality: 70 });
    const structure = await page.locator('.content h2[id],.content h3[id],.related-links-section a[href], [data-dg-preset]').evaluateAll(nodes =>
      nodes.map(n => [n.tagName, n.id, n.getAttribute('href'), n.getAttribute('data-dg-preset')]));
    if (file !== GIFT_CLOSURE_FILES[3]) {
      const faq = await readGiftFragment(page, 'faq-q1', '#faq-q1 + p');
      strict.ok(await faq.isVisible());
      if (after && file === GIFT_CLOSURE_FILES[0]) strict.match(await faq.innerText(), /新たに応募することはできません/);
      if (after && file === GIFT_CLOSURE_FILES[1]) strict.match(await faq.innerText(), /応募受付を終了/);
    }
    if (file === GIFT_CLOSURE_FILES[0]) {
      await page.locator('[data-dg-preset="14000"]').click();
      strict.equal(await page.locator('#dg-split-amount').inputValue(), '14000');
      strict.equal(await page.locator('#dg-split-output .dg-split-summary strong').innerText(), '2,800円分');
      strict.equal(await page.locator('.dg-split-diff').innerText(), '+800円分');
      if (after) {
        strict.match(await page.locator('.dg-split-note').innerText(), /応募は終了/);
        strict.ok(await page.locator('a[href="https://vdpro.jp/google_gifting02/inq.html"]').first().isVisible());
      }
      await page.locator('#dg-split-amount').fill('499');
      strict.ok(await page.locator('#dg-split-output .dg-split-empty').isVisible());
      await fits();
    } else {
      const next = await readGiftFragment(page, 'related-guides', '.related-links-section a[href="/' + GIFT_CLOSURE_FILES[0] + '"]');
      if (after) strict.match(await next.innerText(), /受付終了/);
      await Promise.all([page.waitForURL(new URL(GIFT_CLOSURE_FILES[0], base).href), next.click()]);
      strict.equal(new URL(page.url()).pathname, '/' + GIFT_CLOSURE_FILES[0]);
      strict.ok(await page.locator('h1').isVisible());
      if (after) strict.match(await page.locator('h1').innerText(), /受付終了/);
    }
    strict.deepEqual(errors, []);
    return { h1, structure };
  } finally { await context.close(); }
}

function startRevisionServer(git, base) {
  // Read only requested, tracked regular blobs. Never use candidate files as fallback for the old site.
  const baseBlobs = new Map(), bytes = new Map();
  for (const entry of git('ls-tree', '-rz', base).split('\0')) {
    const match = /^100(?:644|755) blob ([0-9a-f]+)\t([\s\S]+)$/.exec(entry);
    if (match) baseBlobs.set(match[2], match[1]);
  }
  return startLocalServer(file => {
    const id = baseBlobs.get(file);
    if (!id) return null;
    if (!bytes.has(id)) bytes.set(id, execFileSync('git', ['cat-file', 'blob', id], { cwd: ROOT, maxBuffer: 16 * 1024 * 1024 }));
    return bytes.get(id);
  });
}

const POINT_PRESETS = {
  ko: { label: '계산기 열기', result: '₩100,000' },
  tw: { label: '開啟計算機', result: 'NT$3,000' },
};

async function comparePointPresetTransition(browser, candidateUrl) {
  const pages = JSON.parse(process.env.PLAYPOINT_CHANGED_PAGES || '[]');
  const candidates = Object.keys(POINT_PRESETS).map(locale => ({
    locale, file: locale + '/articles/google-play-points-100-value.html'
  })).filter(item => pages.includes(item.file));
  if (!candidates.length) return;
  const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
  const base = git('rev-parse', 'HEAD^1'), head = git('rev-parse', 'HEAD');
  // 一回の修正遷移だけ。将来の記事更新で過去のバグ状態を再要求しない。
  const affected = candidates.filter(({ locale, file }) => {
    const lines = git('diff', '--unified=0', base, head, '--', file).split('\n');
    return lines.some(line => line[0] === '-' && line.includes('href="/' + locale + '/?points=100"')) &&
      lines.some(line => line[0] === '+' && line.includes('href="/' + locale + '/points-cost/?points=100"'));
  });
  if (!affected.length) return;
  const baseline = await startRevisionServer(git, base), cases = [];
  try {
    const output = path.join(ARTIFACT_DIR, 'point-cta');
    fs.mkdirSync(output, { recursive: true });
    for (const { locale, file } of affected) for (const width of [320, 390, 768, 1280]) {
      for (const [version, source] of [['before', baseline.baseUrl], ['after', candidateUrl]]) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, locale: locale === 'ko' ? 'ko-KR' : 'zh-TW', serviceWorkers: 'block', reducedMotion: 'reduce' });
        try {
          const origin = new URL(source).origin, page = await context.newPage(), errors = [];
          await blockExternalRequests(context, origin);
          page.on('pageerror', e => errors.push(e.message));
          page.on('response', r => { if (new URL(r.url()).origin === origin && r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
          const href = '/' + locale + '/' + (version === 'before' ? '' : 'points-cost/') + '?points=100';
          const articleUrl = new URL(file, source).href, target = new URL(href, source);
          strict.equal((await page.goto(articleUrl, { waitUntil: 'load' })).status(), 200);
          const cta = page.locator('a.cta-btn[href="' + href + '"]');
          strict.equal(await cta.count(), 1);
          await cta.scrollIntoViewIfNeeded();
          strict.equal(await cta.textContent(), POINT_PRESETS[locale].label);
          await Promise.all([page.waitForURL(url => url.origin === origin && url.pathname === target.pathname), cta.click()]);
          let result = null;
          if (version === 'before') {
            strict.ok(await page.locator('#neededPoints').isVisible());
            strict.notEqual(await page.locator('#neededPoints').inputValue(), '100');
            strict.equal(await page.locator('#points-cost-result').count(), 0);
          } else {
            await page.locator('.points-cost-result-value').waitFor({ state: 'visible' });
            strict.equal(await page.locator('#points-target').inputValue(), '100');
            result = await page.locator('.points-cost-result-value').innerText();
            strict.equal(result, POINT_PRESETS[locale].result);
          }
          strict.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
          await page.screenshot({ path: path.join(output, locale + '-' + width + '-' + version + '.jpg'), quality: 70 });
          await page.goBack();
          strict.equal(page.url(), articleUrl);
          strict.deepEqual(errors, []);
          cases.push({ locale, width, version, href, result });
        } finally { await context.close(); }
      }
    }
    fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({ base, head, cases }, null, 2));
    console.log('[point-cta] verified changed 100-point links in ' + cases.length + ' before/after browser runs');
  } finally { await baseline.close(); }
}

async function compareGiftClosure(browser, candidateUrl) {
  const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
  const base = git('rev-parse', 'HEAD^1'), head = git('rev-parse', 'HEAD');
  // Only this transition, not future edits to articles which already say the campaign is closed.
  const diff = git('diff', '--unified=0', base, head, '--', GIFT_CLOSURE_FILES[0]);
  if (!/^-\s*<h1\b[^>]*>[^<]*第1ターム終了後の応募と20%の買い方<\/h1>/m.test(diff) ||
      !/^\+\s*<h1\b[^>]*>[^<]*最大20%分は受付終了[^<]*<\/h1>/m.test(diff)) return;
  const baseline = await startRevisionServer(git, base);
  try {
    const output = path.join(ARTIFACT_DIR, 'gift-closure');
    fs.mkdirSync(output, { recursive: true });
    const cases = [];
    for (const file of GIFT_CLOSURE_FILES) for (const width of [320, 390, 768, 1280]) {
      const before = await inspectGiftArticle(browser, baseline.baseUrl, file, width, 'before', output);
      const after = await inspectGiftArticle(browser, candidateUrl, file, width, 'after', output);
      strict.deepEqual(after.structure, before.structure, file + ': headings, related navigation or calculator controls changed');
      cases.push({ file, width, before: before.h1, after: after.h1, structureItems: after.structure.length });
      console.log('[gift-closure] ' + file + ' ' + width + 'px before/after OK');
    }
    fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({ base, head, cases }, null, 2) + '\n');
  } finally { await baseline.close(); }
}

async function main() {
  assert(CHROME_PATH, 'CHROME_PATH is required');
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const local = REQUESTED_BASE_URL ? null : await startLocalServer();
  const baseUrl = REQUESTED_BASE_URL ? normalizeBaseUrl(REQUESTED_BASE_URL) : local.baseUrl;
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
  try {
    const tasks = [
      ...INTL_READING_CASES.map(item => () => inspectIntlReadingCase(browser, baseUrl, item)),
      ...(!local || process.env.GITHUB_EVENT_NAME !== 'pull_request' ? [] : [
        () => compareGiftClosure(browser, baseUrl),
        () => comparePointPresetTransition(browser, baseUrl)
      ]),
      () => inspectGameReading(browser, baseUrl),
      () => inspectMarkerThemes(browser, baseUrl),
      ...CASES.map(article => () => inspectArticle(browser, baseUrl, article))
    ];
    await runWithConcurrency(tasks, resolveBrowserConcurrency(Boolean(REQUESTED_BASE_URL)), task => task());
  } finally {
    await browser.close();
    if (local) await local.close();
  }
  console.log('[article-design-smoke] verified ' + CASES.length + ' articles across ' + VIEWPORTS.length + ' viewports');
}
main().catch(error => { console.error(error.stack || error.message || error); process.exitCode = 1; });
