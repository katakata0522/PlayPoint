'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright-core');
const { withNavigationRetry } = require('./browser-navigation-retry.cjs');
const { retryableBlogImages, RetryableBlogImagesError, verifyBlogWithOneImageRetry } = require('./blog-image-retry.cjs');
const { writeJson } = require('./ci-evidence.cjs');
const navigationAttempts = [];
const { hasExplicitTargetMarker } = require('../../scripts/navigation-source-map.cjs');
const { createRevisionSession } = require('./browser-revision-evidence.cjs');
const { resolveBrowserConcurrency, runWithConcurrency } = require('./browser-concurrency.cjs');
const { verifyReadingUi } = require('./browser-reading-ui.cjs');
const { verifyStaticPresentation, verifyResultPresentation } = require('./calculator-presentation-contract.cjs');

const ROOT = path.resolve(__dirname, '../..');
const RELEASE = process.argv.includes('--release');
const BLOG_ONLY = process.argv.includes('--blog-only');
const KEEP_ARTIFACTS = RELEASE || process.argv.includes('--keep-artifacts');
const ARTIFACT_DIR = path.join(ROOT, 'browser-smoke-artifacts');
const CHROME_PATH = process.env.CHROME_PATH;
const REQUESTED_BASE_URL = (process.env.SMOKE_BASE_URL || '').trim();
const EXPECTED_REVISION = (process.env.SMOKE_EXPECT_REVISION || '').trim();
const MAIN_CONTROLS = '#mainMode select, #mainMode input[type="number"]';
const LOCALES = [
  { key: 'JP', path: '', locale: 'ja-JP', title: 'Google Play Points 計算機', button: '必要額を計算する', rewardPath: '/', rewardText: 'ウィークリーリワード' },
  { key: 'US', path: 'en/', locale: 'en-US', title: 'Google Play Points Calculator', button: 'Calculate amount', rewardPath: '/en/', rewardText: 'Weekly Prize' },
  { key: 'KR', path: 'ko/', locale: 'ko-KR', title: 'Google Play Points 계산기', button: '결제 금액 계산', rewardPath: '/ko/', rewardText: '주간 혜택' },
  { key: 'TW', path: 'tw/', locale: 'zh-TW', title: 'Google Play Points 計算機', button: '計算消費金額', rewardPath: '/tw/', rewardText: '每週獎勵', shareRestore: { status: '1.25', target: 'gold', expected: '黃金級' } },
  { key: 'HK', path: 'hk/', locale: 'zh-HK', title: 'Google Play Points 計算器（香港）', button: '計算消費金額', rewardPath: '/hk/', rewardText: '每週獎賞', statusCount: 5, staticReverseLabel: '每 HK$7 賺取積分（自動帶入，可修改）', gamePath: '/tw/games/', tooltipContains: 'HK$7', tooltipExcludes: 'NT$30', currencyPrefix: 'HK$', calendarPath: '/hk/', shareRestore: { status: '1.25', target: 'gold', expected: '金級' } },
  { key: 'IN', path: 'in/', locale: 'en-IN', title: 'Google Play Points Calculator — India', button: 'Calculate Amount', rewardPath: '/in/', rewardText: 'Weekly Prize', statusCount: 4, staticReverseLabel: 'Points per ₹5 (auto-filled, editable)', gamePath: '/en/games/', tooltipContains: '₹5', tooltipExcludes: '$1', currencyPrefix: '₹', calendarPath: '/in/', shareRestore: { status: '1.1', target: 'gold', expected: 'Gold' } }
];
const AUTHOR_LOCALES = { JP: '', US: 'en/', KR: 'ko/', TW: 'tw/', HK: 'tw/', IN: 'en/' };
function expectedAuthorPath(locale) { return `/${AUTHOR_LOCALES[locale.key]}author/katakata.html`; }

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8'
};

function assert(value, message) {
  if (!value) throw new Error(message);
}

function normalizeText(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function sameCopy(actual, expected) {
  return normalizeText(actual).toLocaleLowerCase('en-US') === normalizeText(expected).toLocaleLowerCase('en-US');
}

function sameNumber(actual, expected) {
  const left = Number(actual);
  const right = Number(expected);
  return Number.isFinite(left) && Number.isFinite(right) && Math.abs(left - right) < 1e-9;
}

function normalizeBaseUrl(value) {
  const url = new URL(value);
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  url.search = '';
  url.hash = '';
  return url.href;
}

function startLocalServer(serviceWorkerOverride) {
  const server = http.createServer((request, response) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname);
    } catch {
      response.writeHead(400).end();
      return;
    }

    const legacyWorker = pathname === '/sw.js' ? serviceWorkerOverride?.() : null;
    if (legacyWorker !== null && legacyWorker !== undefined) {
      response.writeHead(200, {
        'cache-control': 'no-store',
        'content-type': MIME_TYPES['.js'],
        'service-worker-allowed': '/'
      });
      response.end(request.method === 'HEAD' ? undefined : legacyWorker);
      return;
    }
    if (pathname.endsWith('/')) pathname += 'index.html';
    const absolutePath = path.resolve(ROOT, `.${pathname}`);
    if (!absolutePath.startsWith(`${ROOT}${path.sep}`) || absolutePath.includes(`${path.sep}.git${path.sep}`)) {
      response.writeHead(403).end();
      return;
    }

    fs.stat(absolutePath, (error, stats) => {
      if (error || !stats.isFile()) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, {
        'cache-control': 'no-store',
        'content-type': MIME_TYPES[path.extname(absolutePath).toLowerCase()] || 'application/octet-stream',
        ...(path.basename(absolutePath) === 'sw.js' ? { 'service-worker-allowed': '/' } : {})
      });
      if (request.method === 'HEAD') response.end();
      else fs.createReadStream(absolutePath).pipe(response);
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${address.port}/`,
        close: () => new Promise((done, fail) => server.close(error => error ? fail(error) : done()))
      });
    });
  });
}

async function blockExternalRequests(context, origin) {
  await context.route('**/*', async route => {
    const request = route.request();
    let url;
    try {
      url = new URL(request.url());
    } catch {
      await route.continue();
      return;
    }
    if (url.origin === origin) {
      await route.continue();
      return;
    }
    if (request.resourceType() === 'script') {
      await route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* external script blocked by smoke test */' });
      return;
    }
    if (request.resourceType() === 'stylesheet') {
      await route.fulfill({ status: 200, contentType: 'text/css', body: '/* external stylesheet blocked by smoke test */' });
      return;
    }
    await route.fulfill({ status: 204, body: '' });
  });
}

// waitForFunction treats a returned Promise as truthy before its resolved value is known.
// Poll the resolved browser-side result explicitly, with a bounded deadline.
async function waitForResolvedBrowserCondition(page, predicate, argument, description, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  do {
    if (await page.evaluate(predicate, argument) === true) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  } while (Date.now() < deadline);
  throw new Error(`Timed out waiting for ${description}`);
}

async function verifySavedDiaryAfterWorkerUpdate(browser) {
  const previousWorker = execFileSync('git', ['show', 'HEAD^1:sw.js'], { cwd: ROOT, encoding: 'utf8' });
  const candidateWorker = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const cacheName = source => /^const CACHE_NAME = '([^']+)';/m.exec(source)?.[1];
  const previousCache = cacheName(previousWorker);
  const candidateCache = cacheName(candidateWorker);
  assert(previousCache && candidateCache, 'Could not identify both worker cache generations');
  if (previousWorker === candidateWorker) return { checked: false, reason: 'No worker change in this PR' };
  assert(previousCache !== candidateCache, 'Worker changed without a distinct cache version');

  let usePreviousWorker = true;
  const server = await startLocalServer(() => usePreviousWorker ? previousWorker : null);
  let context;
  try {
    context = await browser.newContext({
      locale: 'ja-JP', timezoneId: 'Asia/Tokyo',
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true
    });
    await blockExternalRequests(context, new URL(server.baseUrl).origin);
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const origin = new URL(server.baseUrl).origin;
    const errors = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('requestfailed', req => {
      try {
        const parsed = new URL(req.url());
        if (parsed.origin === origin) {
          errors.push(`requestfailed: ${req.failure()?.errorText || 'unknown'} ${parsed.pathname}${parsed.search}`);
        }
      } catch {}
    });
    try {
      await page.clock.setFixedTime(new Date('2026-10-02T12:00:00+09:00'));
      await openPage(page, server.baseUrl);
      await waitForResolvedBrowserCondition(page, async old => {
        const reg = await navigator.serviceWorker.getRegistration();
        return Boolean(reg?.active?.state === 'activated'
          && reg.active === navigator.serviceWorker.controller
          && !reg.installing && !reg.waiting
          && (await caches.keys()).includes(old));
      }, previousCache, 'the previous worker to activate and control the page');
      await page.locator('#tab-diary').click();
      const current = page.locator('#weekInputs .is-weekly-current');
      await current.locator('input[type="number"]').fill('42');
      await current.locator('.diary-save-btn').click();
      await page.waitForFunction(() => (
        JSON.parse(localStorage.getItem('hokuhokuDiaryData'))?.[2026]?.[10]?.[1]?.points === '42'
      ));
      const stored = await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData'));

      usePreviousWorker = false;
      const previousController = await page.evaluateHandle(() => navigator.serviceWorker.controller);
      await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        await registration.update();
      });
      await page.waitForFunction(old => navigator.serviceWorker.controller !== old, previousController);
      await previousController.dispose();
      await waitForResolvedBrowserCondition(page, async ({ previousCache, candidateCache }) => {
        const keys = await caches.keys();
        const reg = await navigator.serviceWorker.getRegistration();
        return keys.includes(candidateCache)
          && !keys.includes(previousCache)
          && Boolean(reg && !reg.installing && !reg.waiting && reg.active?.state === 'activated'
            && reg.active === navigator.serviceWorker.controller);
      }, { previousCache, candidateCache }, 'the candidate worker to activate, control the page and retire the previous cache');
      await context.setOffline(true);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => (
        document.documentElement.dataset.playpointReady === 'true' &&
        document.querySelector('#currentStatus')?.options.length >= 2
      ));
      await page.locator('#tab-diary').click();
      await current.locator('input[type="number"]').waitFor({ state: 'visible' });
      assert(await current.locator('input[type="number"]').inputValue() === '42', 'Updated offline diary did not restore the saved 42 points');
      assert(await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')) === stored, 'Worker update changed the saved diary payload');
      // 未訪問の海外記事は、その言語の保存済みホームを正しいURLで起動する。
      await page.goto(new URL('ko/articles/2026-06-20-discount-gift-cards.html', server.baseUrl).href, { waitUntil: 'domcontentloaded' });
      assert(new URL(page.url()).pathname === '/ko/', 'Offline article fallback must navigate to the Korean home URL');
      await page.waitForFunction(() => document.documentElement.lang === 'ko'
        && document.documentElement.dataset.playpointReady === 'true'
        && document.querySelector('#currentStatus')?.options.length >= 2);
      assert(await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')) === stored, 'Regional offline fallback changed the diary payload');
      await page.goto(new URL('ko/index.html?mode=reverse&amount=1000&status=1&utm_source=smoke', server.baseUrl).href, { waitUntil: 'domcontentloaded' });
      const alias = new URL(page.url());
      assert(alias.pathname === '/ko/' && alias.searchParams.get('mode') === 'reverse'
        && alias.searchParams.get('amount') === '1000' && alias.searchParams.get('status') === '1'
        && !alias.searchParams.has('utm_source'), 'Offline home alias must keep calculator state only');
      await page.waitForFunction(() => document.querySelector('#reverseResult')?.dataset.earnedPoints === '1');
      return { checked: true, previousCache, candidateCache, savedPoints: 42, restoredOffline: true, regionalOfflineFallback: 'ko/', aliasRestored: true };
    } catch (error) {
      const snapshot = await page.evaluate(async () => ({
        ready: document.documentElement.dataset.playpointReady || null,
        swState: navigator.serviceWorker?.controller?.state || null,
        cacheKeys: await caches.keys().catch(() => [])
      })).catch(() => null);
      error.message = `${error.message} | diagnostics=${JSON.stringify({ errors, snapshot })}`;
      throw error;
    }
  } finally {
    try { if (context) await context.close(); } finally { await server.close(); }
  }
}

function observeBrowser(page, origin) {
  const errors = [];
  const failedImageRequests = [];
  const failedImageConsolePaths = [];
  page.on('console', message => {
    if (message.type() !== 'error') return;
    errors.push(`console: ${message.text()}`);
    if (message.text() !== 'Failed to load resource: net::ERR_FAILED') return;
    try {
      const url = new URL(message.location().url);
      if (url.origin === origin && !url.search && !url.hash) failedImageConsolePaths.push(url.pathname);
    } catch {}
  });
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
  page.on('response', response => {
    try {
      const url = new URL(response.url());
      if (url.origin === origin && response.status() >= 400) errors.push(`response: ${response.status()} ${url.pathname}`);
    } catch {}
  });
  page.on('requestfailed', request => {
    const failure = request.failure();
    if (!failure) return;
    const reason = failure.errorText.toLowerCase();
    if (reason.includes('err_aborted') || reason === 'csp') return;
    try {
      const url = new URL(request.url());
      if (url.origin === origin) {
        errors.push(`request: ${failure.errorText} ${url.pathname}`);
        if (request.method() === 'GET' && request.resourceType() === 'image' && failure.errorText === 'net::ERR_FAILED' && !url.search && !url.hash) {
          failedImageRequests.push(url.pathname);
        }
      }
    } catch {}
  });
  return {
    values: errors,
    failedImageRequests,
    failedImageConsolePaths,
    verify(label) {
      assert(errors.length === 0, `${label}: ${errors.join(' | ')}`);
    }
  };
}

async function openPage(page, url) {
  return withNavigationRetry({
    url,
    operation: async () => {
      const response = await page.goto(url, { waitUntil: 'commit', timeout: 45_000 });
      if (response && !response.ok()) throw new Error(`HTTP ${response.status()}`);
      await page.locator('#calculateButton').waitFor({ state: 'attached', timeout: 30_000 });
    },
    delay: ms => page.waitForTimeout(ms),
    onAttempt: attempt => {
      navigationAttempts.push(attempt);
      writeJson(path.join(ARTIFACT_DIR, 'navigation-attempts.json'), navigationAttempts);
      if (attempt.classification === 'FLAKY_RECOVERED') console.warn(`FLAKY_RECOVERED: ${attempt.url}, attempt ${attempt.attempt}`);
    }
  });
}

async function waitForStage(page, label, callback, argument) {
  try {
    await page.waitForFunction(callback, argument, { timeout: 30_000 });
  } catch (error) {
    throw new Error(`${label}: ${error.message}`);
  }
}

async function saveScreenshot(page, filename) {
  try {
    await page.screenshot({ path: path.join(ARTIFACT_DIR, filename), fullPage: true });
  } catch {}
}

async function verifyStaticPage(browser, baseUrl, locale) {
  const origin = new URL(baseUrl).origin;
  const context = await browser.newContext({
    javaScriptEnabled: false,
    locale: locale.locale,
    viewport: { width: 390, height: 844 }
  });
  await blockExternalRequests(context, origin);
  const page = await context.newPage();
  const browserState = observeBrowser(page, origin);

  try {
    await openPage(page, new URL(locale.path, baseUrl).href);
    const values = await page.evaluate(selector => ({
      title: document.querySelector('#main-title')?.textContent || '',
      button: document.querySelector('#calculateButton')?.textContent || '',
      controls: document.querySelectorAll(selector).length,
      packFields: document.querySelectorAll('#pack-amount').length,
      baseRate: document.querySelector('#baseRate')?.value || '',
      multiplier: document.querySelector('#multiplier')?.value || '',
      reverseBaseLabel: document.querySelector('label[for="reverseBaseRate"] [data-lang-key="labelBaseRate"]')?.textContent || '',
      widgetPath: document.querySelector('[data-lang-key="linkWidget"]')?.pathname || '',
      widgetLabel: document.querySelector('[data-lang-key="linkWidget"]')?.textContent || '',
      authorPath: document.querySelector('[data-lang-key="linkAuthor"]')?.pathname || '',
      authorLabel: document.querySelector('[data-lang-key="linkAuthor"]')?.textContent || '',
      gamePath: document.querySelector('[data-lang-key="linkGames"]')?.pathname || ''
    }), MAIN_CONTROLS);

    assert(normalizeText(values.title) === locale.title, `${locale.key} static title: ${normalizeText(values.title)}`);
    assert(sameCopy(values.button, locale.button), `${locale.key} static button: ${normalizeText(values.button)}`);
    assert(values.controls === 5, `${locale.key} static controls: ${values.controls}`);
    assert(values.packFields === 0, `${locale.key} static average-pack field returned`);
    assert(sameNumber(values.baseRate, 1) && sameNumber(values.multiplier, 1), `${locale.key} static default values changed`);
    if (locale.staticReverseLabel) assert(sameCopy(values.reverseBaseLabel, locale.staticReverseLabel), `${locale.key} static reverse-rate label: ${values.reverseBaseLabel}`);
    if (locale.gamePath) assert(values.gamePath === locale.gamePath, `${locale.key} static game path: ${values.gamePath}`);
    assert(values.authorPath === expectedAuthorPath(locale), `${locale.key} static author path: ${values.authorPath}`);
    if (locale.key === 'JP') {
      assert(values.widgetPath === '/embed.html', `${locale.key} static widget path`);
    } else {
      assert(values.widgetPath === '', `${locale.key} static widget link should be excluded`);
    }
    const presentation = await verifyStaticPresentation(page, locale.key);
    browserState.verify(`${locale.key} static browser errors`);
    return { ...values, presentation, errors: browserState.values };
  } catch (error) {
    await saveScreenshot(page, `${locale.key.toLowerCase()}-static.png`);
    throw error;
  } finally {
    await context.close();
  }
}

async function verifyHydratedPage(browser, baseUrl, locale) {
  const origin = new URL(baseUrl).origin;
  const context = await browser.newContext({
    locale: locale.locale,
    timezoneId: 'Asia/Tokyo',
    viewport: { width: 390, height: 844 }
  });
  await blockExternalRequests(context, origin);
  const page = await context.newPage();
  const browserState = observeBrowser(page, origin);
  const firstPartyRequests = [];
  page.on('request', request => {
    try {
      const url = new URL(request.url());
      if (url.origin === origin) firstPartyRequests.push(url.pathname);
    } catch {}
  });

  try {
    await openPage(page, new URL(locale.path, baseUrl).href);
    await waitForStage(page, `${locale.key} app initialization`, () => (
      (document.documentElement.dataset.playpointReady === 'true' || Boolean(document.querySelector('#tooltip-reverse-status')?.textContent?.trim())) &&
      document.querySelector('#currentStatus')?.options.length >= 2 &&
      document.querySelector('#targetStatus')?.options.length >= 1 &&
      document.querySelector('#reverseStatus')?.options.length >= 2
    ));

    assert(!firstPartyRequests.includes('/js/home-experience.js'), `${locale.key} page eagerly requested the interaction-only home module`);

    const header = await page.evaluate(selector => ({
      title: document.querySelector('#main-title')?.textContent || '',
      button: document.querySelector('#calculateButton')?.textContent || '',
      visibleControls: [...document.querySelectorAll(selector)].filter(element => {
        const style = getComputedStyle(element);
        return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length > 0;
      }).length,
      packFields: document.querySelectorAll('#pack-amount').length,
      statusCount: document.querySelector('#currentStatus')?.options.length || 0,
      reverseTooltip: document.querySelector('#tooltip-reverse-status')?.textContent || '',
      widgetPath: document.querySelector('[data-lang-key="linkWidget"]')?.pathname || '',
      widgetLabel: document.querySelector('[data-lang-key="linkWidget"]')?.textContent || '',
      authorPath: document.querySelector('[data-lang-key="linkAuthor"]')?.pathname || '',
      authorLabel: document.querySelector('[data-lang-key="linkAuthor"]')?.textContent || '',
      gamePath: document.querySelector('[data-lang-key="linkGames"]')?.pathname || '',
      calendarHref: document.querySelector('#register-google-cal-btn')?.href || ''
    }), MAIN_CONTROLS);

    assert(normalizeText(header.title) === locale.title, `${locale.key} hydrated title: ${normalizeText(header.title)}`);
    assert(sameCopy(header.button, locale.button), `${locale.key} hydrated button: ${normalizeText(header.button)}`);
    assert(header.visibleControls === 5, `${locale.key} hydrated controls: ${header.visibleControls}`);
    assert(header.packFields === 0, `${locale.key} hydrated average-pack field returned`);
    if (locale.statusCount) assert(header.statusCount === locale.statusCount, `${locale.key} status count: ${header.statusCount}`);
    if (locale.tooltipContains) assert(header.reverseTooltip.includes(locale.tooltipContains), `${locale.key} reverse tooltip missing ${locale.tooltipContains}`);
    if (locale.tooltipExcludes) assert(!header.reverseTooltip.includes(locale.tooltipExcludes), `${locale.key} reverse tooltip contains stale ${locale.tooltipExcludes}`);
    if (locale.gamePath) assert(header.gamePath === locale.gamePath, `${locale.key} hydrated game path: ${header.gamePath}`);
    if (locale.calendarPath) assert(decodeURIComponent(header.calendarHref).includes(locale.calendarPath), `${locale.key} calendar link does not point back to ${locale.calendarPath}`);

    if (locale.key === 'JP') {
      assert(header.widgetPath === '/embed.html', `${locale.key} runtime widget path`);
    } else {
      assert(header.widgetPath === '', `${locale.key} runtime widget link should be excluded`);
    }
    assert(header.authorPath === expectedAuthorPath(locale), `${locale.key} runtime author path: ${header.authorPath}`);
    if (locale.key === 'HK') assert(hasExplicitTargetMarker(header.authorLabel, 'tw'), 'HK author fallback language must be visible');
    if (locale.key === 'IN') assert(header.authorLabel.includes('English'), 'IN author fallback language must be visible');

    const rewardShare = await page.evaluate(async () => {
      const { SHARE } = await import('/js/share.js');
      return SHARE.buildRewardShareUrl(123, '');
    });
    const rewardIntent = new URL(rewardShare);
    const rewardSiteUrl = new URL(rewardIntent.searchParams.get('url'));
    assert(rewardSiteUrl.pathname === locale.rewardPath, `${locale.key} reward share path: ${rewardSiteUrl.pathname}`);
    assert((rewardIntent.searchParams.get('text') || '').includes(locale.rewardText), `${locale.key} reward share text language mismatch`);

    await page.locator('#currentStatus').selectOption({ index: 1 });
    const selectedRate = await page.locator('#currentStatus').inputValue();
    await waitForStage(page, `${locale.key} automatic earn-rate update`, rate => (
      Math.abs(Number(document.querySelector('#baseRate')?.value) - Number(rate)) < 1e-9
    ), selectedRate);
    assert(sameNumber(await page.locator('#baseRate').inputValue(), selectedRate), `${locale.key} automatic earn-rate mismatch`);

    if (locale.key === 'JP') {
      const maxPoints = Number(await page.locator('#neededPoints').getAttribute('max'));
      const targetLabel = await page.locator('#targetStatus option:checked').getAttribute('data-status-label');
      await page.locator('#neededPoints').fill(String(maxPoints + 1));
      await page.locator('#calculateButton').click();
      const correction = await page.locator('#result .error-text').innerText();
      assert(correction.includes(targetLabel) && correction.includes(maxPoints.toLocaleString('ja-JP')) && correction.includes('目標ステータス'), 'Invalid points must explain the selected target, limit, and how to correct it');
      assert(await page.locator('#neededPoints').inputValue() === String(maxPoints + 1), 'Validation must preserve the entered value');
      await saveScreenshot(page, 'jp-points-correction.png');
    }

    const minimumPoints = Number(await page.locator('#neededPoints').getAttribute('min')) || 1;
    await page.locator('#neededPoints').fill(String(Math.max(125, minimumPoints)));
    await page.locator('#calculateButton').click();
    await waitForStage(page, `${locale.key} main calculation`, () => Boolean(document.querySelector('#result')?.dataset.requiredYen));
    const mainResult = await page.evaluate(() => {
      const result = document.querySelector('#result');
      return {
        requiredAmount: Number(result?.dataset.requiredYen),
        targetStatus: result?.dataset.targetStatusLabel || '',
        hasHero: Boolean(result?.querySelector('.result-hero')),
        countTargets: result?.querySelectorAll('.count-target').length || 0,
        relatedLinks: result?.querySelectorAll('[data-result-related-link]').length || 0,
        html: result?.innerHTML || ''
      };
    });
    assert(Number.isFinite(mainResult.requiredAmount) && mainResult.requiredAmount > 0, `${locale.key} main amount is invalid`);
    assert(mainResult.targetStatus && mainResult.hasHero && mainResult.countTargets >= 2, `${locale.key} main result is incomplete`);
    assert(mainResult.relatedLinks <= 4, `${locale.key} too many related links: ${mainResult.relatedLinks}`);
    if (locale.currencyPrefix) {
      assert(
        mainResult.html.includes(`>${locale.currencyPrefix}</span><span class="count-target`),
        `${locale.key} currency is not prefix-formatted`
      );
    }

    const mainShare = await page.locator('#result').getAttribute('data-share-url');
    await page.locator('#tab-main').click();
    assert(await page.locator('#result .result-hero').isVisible(), '選択中のタブを押しても必要額の結果を保持する');
    assert(await page.locator('#result').getAttribute('data-share-url') === mainShare, '選択中のタブで必要額の共有条件を保持する');

    mainResult.presentation = await verifyResultPresentation(page, locale.key);

    if (locale.key === 'US') {
      await page.locator('#currentStatus').selectOption({ index: 0 });
      await waitForStage(page, 'US Bronze earn-rate update', () => (
        Math.abs(Number(document.querySelector('#baseRate')?.value) - 1) < 1e-9
      ));
      await page.locator('#neededPoints').fill('100');
      await page.locator('#calculateButton').click();
      await waitForStage(page, 'US 100 USD calculation', () => (
        document.querySelector('#result')?.dataset.requiredYen === '100'
      ));
      const heroAmountText = normalizeText(await page.locator('#result .result-hero__amount').innerText());
      assert(heroAmountText.includes('Approx. 100 USD'), `US result must show Approx. 100 USD: ${heroAmountText}`);
    }

    await page.locator('#tab-reverse').click();
    await page.locator('#amountYen').fill('1000');
    await page.locator('#reverseCalculateButton').click();
    await waitForStage(page, `${locale.key} reverse calculation`, () => Boolean(document.querySelector('#reverseResult')?.dataset.earnedPoints));
    const reverseResult = await page.evaluate(() => {
      const result = document.querySelector('#reverseResult');
      return {
        earnedPoints: Number(result?.dataset.earnedPoints),
        earnedPointsRaw: Number(result?.dataset.earnedPointsRaw),
        amount: Number(result?.dataset.amountYen)
      };
    });
    assert(Number.isFinite(reverseResult.earnedPoints) && reverseResult.earnedPoints > 0, `${locale.key} reverse points are invalid`);
    const reverseShare = await page.locator('#reverseResult').getAttribute('data-share-url');
    await page.locator('#tab-reverse').press('Enter');
    assert(await page.locator('#reverseResult .result-hero').isVisible(), '選択中のタブをEnterで操作しても獲得ポイントの結果を保持する');
    assert(await page.locator('#reverseResult').getAttribute('data-share-url') === reverseShare, '選択中のタブで獲得ポイントの共有条件を保持する');
    assert(reverseResult.amount === 1000, `${locale.key} reverse amount changed`);
    assert(!(await page.locator('#reverse-basis-settings').evaluate(el => el.open)), '税抜対象額は任意の折りたたみ');
    assert(!(await page.locator('#reverseResult .result-basis-details').evaluate(el => el.open)), '詳しい計算説明は折りたたみ');
    await page.locator('#reverse-basis-settings summary').click();
    await page.locator('#reverseEligibleAmount').fill('909');
    await page.locator('#reverseEligibleAmount').press('Enter');
    await page.waitForFunction(() => document.querySelector('#reverseResult')?.dataset.eligibleAmount === '909');
    const eligibleResult = await page.locator('#reverseResult').evaluate(el => ({
      amount: el.dataset.amountYen, eligible: el.dataset.eligibleAmount, points: Number(el.dataset.earnedPoints), pointsRaw: Number(el.dataset.earnedPointsRaw), share: el.dataset.shareUrl
    }));
    // 小額の地域では四捨五入後のポイントが同じでも、計算対象は税抜額になる。
    assert(eligibleResult.amount === '1000' && eligibleResult.pointsRaw < reverseResult.earnedPointsRaw
      && eligibleResult.points === Math.round(reverseResult.earnedPointsRaw * 909 / 1000), '支払額を保持して税抜対象額から計算');
    assert(new URL(eligibleResult.share).searchParams.get('eligible') === '909', '共有URLに対象額を保存');
    await page.goto(eligibleResult.share, {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => document.querySelector('#reverseResult')?.dataset.eligibleAmount === '909');
    assert(await page.locator('#reverseEligibleAmount').inputValue() === '909', '共有URLから対象額を復元');
    assert(Number(await page.locator('#reverseResult').getAttribute('data-earned-points')) === eligibleResult.points, '共有後も同じポイント');
    assert(await page.locator('#reverse-basis-settings').evaluate(el => el.open), '復元した対象額は見える状態にする');
    await page.locator('#reverseEligibleAmount').fill('1001');
    await page.locator('#reverseCalculateButton').click();
    assert(await page.locator('#reverseResult .error-text').isVisible(), '支払額を超える対象額はエラー');
    await page.locator('#reverseEligibleAmount').fill('');
    await page.locator('#reverseCalculateButton').click();
    await page.waitForFunction(() => document.querySelector('#reverseResult')?.dataset.eligibleAmount === '');
    assert(Number(await page.locator('#reverseResult').getAttribute('data-earned-points')) === reverseResult.earnedPoints, '対象額を消すと元の概算へ戻る');
    reverseResult.eligible = eligibleResult;

    if (locale.shareRestore) {
      const shared = new URL(locale.path, baseUrl);
      shared.searchParams.set('mode', 'main');
      shared.searchParams.set('status', locale.shareRestore.status);
      shared.searchParams.set('target', locale.shareRestore.target);
      shared.searchParams.set('points', '125');
      shared.searchParams.set('multiplier', '1');
      await openPage(page, shared.href);
      await waitForStage(page, `${locale.key} share URL restore`, expected => (
        document.querySelector('#targetStatus option:checked')?.dataset.statusLabel === expected
      ), locale.shareRestore.expected);
    }

    let serviceWorker = { checked: false };
    let lazyDiary = { checked: false };
    if (locale.key === 'JP') {
      const diaryModules = ['/js/diary.js', '/js/weekly-experience-copy.js', '/js/storage-write-lock.js'];
      const offlineAssets = [
        ...diaryModules,
        '/js/third-party.js', '/js/home-experience.js',
        '/js/consent.js', '/js/weekly-reward-ui.js', '/js/home-back-to-top.js',
        '/images/calculation-flow-compact.svg',
        ...['jp', 'us', 'kr', 'tw', 'hk', 'in'].map(country => `/images/flags/${country}.svg`)
      ];
      const ready = await page.evaluate(() => Promise.race([
        navigator.serviceWorker?.ready.then(() => true).catch(() => false),
        new Promise(resolve => setTimeout(() => resolve(false), 12_000))
      ]));
      assert(ready, 'Service Worker did not become ready');
      await page.reload({ waitUntil: 'commit', timeout: 45_000 });
      await page.locator('#calculateButton').waitFor({ state: 'attached', timeout: 30_000 });
      await waitForStage(page, 'JP app initialization after Service Worker reload', () => (
        (document.documentElement.dataset.playpointReady === 'true' || Boolean(document.querySelector('#tooltip-reverse-status')?.textContent?.trim())) &&
        document.querySelector('#currentStatus')?.options.length >= 2
      ));
      const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
      assert(controlled, 'Service Worker did not control the reloaded page');
      const missingOfflineAssets = await page.evaluate(async required => {
        const cachesForApp = (await caches.keys()).filter(name => name.startsWith('playpoint-calc-v'));
        let missing = required;
        for (const cacheName of cachesForApp) {
          const cache = await caches.open(cacheName);
          const paths = new Set((await cache.keys()).map(request => new URL(request.url).pathname));
          const absent = required.filter(path => !paths.has(path));
          if (absent.length < missing.length) missing = absent;
        }
        return missing;
      }, offlineAssets);
      assert(!missingOfflineAssets.length, `Service Worker lacks offline shell assets: ${missingOfflineAssets.join(', ')}`);
      assert(!firstPartyRequests.some(path => diaryModules.includes(path)), 'Page loaded a diary module before the diary tab was used');

      await context.setOffline(true);
      await page.reload({ waitUntil: 'commit', timeout: 45_000 });
      await page.locator('#calculateButton').waitFor({ state: 'attached', timeout: 30_000 });
      await waitForStage(page, 'JP offline core initialization', () => (
        (document.documentElement.dataset.playpointReady === 'true' || Boolean(document.querySelector('#tooltip-reverse-status')?.textContent?.trim())) &&
        document.querySelector('#currentStatus')?.options.length >= 2
      ));
      assert(!firstPartyRequests.some(path => diaryModules.includes(path)), 'Offline reload loaded a diary module before the diary tab was used');
      await page.locator('#tab-diary').click();
      await waitForStage(page, 'JP offline diary before any online use', () => Boolean(document.querySelector('#weekInputs .week-row')));
      assert(diaryModules.every(path => firstPartyRequests.includes(path)), 'Page did not load all diary modules on first use');
      await context.setOffline(false);

      serviceWorker = { checked: true, ready, controlled, offlineCore: true };
      lazyDiary = { checked: true, deferredUntilUse: true, offlineOnFirstUse: true };
    }

    // 計算・オフライン検証後に実際のリンクを押し、著者ページ到達まで確認する。
    const authorPath = expectedAuthorPath(locale);
    await Promise.all([
      page.waitForURL(url => url.pathname === authorPath, { waitUntil: 'domcontentloaded', timeout: 30_000 }),
      page.locator('[data-lang-key="linkAuthor"]').click()
    ]);
    await page.locator('h1').first().waitFor({ state: 'visible', timeout: 30_000 });
    const authorLang = await page.locator('html').getAttribute('lang');
    const expectedLang = { JP: 'ja', US: 'en', KR: 'ko', TW: 'zh-TW', HK: 'zh-TW', IN: 'en' }[locale.key];
    assert(authorLang === expectedLang, `${locale.key} author destination language: ${authorLang}`);
    await saveScreenshot(page, `${locale.key.toLowerCase()}-author.png`);
    await openPage(page, new URL(locale.path, baseUrl).href);
    let widgetLang = null;
    let widgetExamples = null;
    if (locale.key === 'JP') {
      await page.locator('[data-lang-key="linkWidget"]').click();
      await page.waitForURL(url => url.pathname === '/embed.html', { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await page.locator('h1').first().waitFor({ state: 'visible' });
      widgetLang = await page.locator('html').getAttribute('lang');
      assert(widgetLang === 'ja', `${locale.key} widget destination language`);
      // 設置例で選んだ国・計算方向が、発行コードとプレビューの両方に届くことを確認する。
      await page.locator('#select-theme').selectOption('dark');
      const examples = [];
      for (const [mode, lang] of [['main', 'ja'], ['reverse', 'ja'], ['main', 'ko'], ['main', 'zh']]) {
        await page.locator(`[data-widget-example][data-mode="${mode}"][data-lang="${lang}"]`).click();
        await page.waitForFunction(({ mode, lang }) => {
          const preview = document.querySelector('#widget-preview-wrapper playpoint-widget');
          return preview?.getAttribute('mode') === mode && preview?.getAttribute('lang') === lang;
        }, { mode, lang });
        const code = await page.locator('#code-output').textContent();
        assert(code.includes(`data-mode="${mode}"`) && code.includes(`data-lang="${lang}"`), `Widget example code: ${mode}/${lang}`);
        assert(code.includes('data-theme="dark"'), 'Widget examples preserve the chosen theme');
        assert(await page.locator('#select-mode').inputValue() === mode, 'Widget example selected mode');
        assert(await page.locator('#select-lang').inputValue() === lang, 'Widget example selected language');
        examples.push({ mode, lang });
      }
      widgetExamples = { examples, preservedTheme: 'dark' };
    }
    let diamondReference = null;
    if (locale.key === 'US') {
      const response = await page.goto(new URL('en/status/diamond/', baseUrl).href, { waitUntil: 'domcontentloaded' });
      assert(response?.ok(), 'English Diamond page is reachable');
      const link = page.locator('a[href="/articles/2025-12-25-diamond-worth-it.html"]');
      assert(await link.count() === 1, 'Keep exactly one Diamond value reference');
      const label = await link.textContent();
      assert(/Japan, Japanese/.test(label), 'Diamond reference must show both region and language');
      await link.click();
      await page.waitForURL(url => url.pathname === '/articles/2025-12-25-diamond-worth-it.html', { waitUntil: 'domcontentloaded' });
      await page.locator('h1').first().waitFor({ state: 'visible' });
      const lang = await page.locator('html').getAttribute('lang');
      assert(lang === 'ja', 'Diamond reference destination must be Japanese');
      diamondReference = { path: new URL(page.url()).pathname, lang, label };
    }
    browserState.verify(`${locale.key} hydrated browser errors`);
    return { ...header, selectedRate, mainResult, reverseResult, serviceWorker, lazyDiary,
      authorVisit: { path: authorPath, lang: authorLang }, widgetVisit: locale.key === 'JP' ? { path: '/embed.html', lang: widgetLang, examples: widgetExamples } : null,
      diamondReference, errors: browserState.values };
  } catch (error) {
    await saveScreenshot(page, `${locale.key.toLowerCase()}-hydrated.png`);
    throw error;
  } finally {
    await context.close();
  }
}

async function verifyBlogPage(browser, baseUrl, recheckPaths = [], canRetry = false) {
  const origin = new URL(baseUrl).origin;
  const context = await browser.newContext({
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    viewport: { width: 390, height: 844 }
  });
  await blockExternalRequests(context, origin);
  const page = await context.newPage();
  const browserState = observeBrowser(page, origin);

  try {
    const response = await page.goto(new URL('blog/', baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    if (response && !response.ok()) throw new Error(`HTTP ${response.status()}`);
    await page.locator('.article-card').first().waitFor({ state: 'visible', timeout: 30_000 });
    await page.waitForFunction(() => /\d+件/.test(document.querySelector('#article-result-status')?.textContent || ''));

    const initial = await page.evaluate(() => ({
      cards: document.querySelectorAll('.article-card').length,
      resultStatus: document.querySelector('#article-result-status')?.textContent || '',
      pagination: document.querySelector('.pagination-status')?.textContent || '',
      activeTopic: document.querySelector('#browse-category-filter')?.value ?? null,
      navigationLinks: document.querySelectorAll('.ja-global-nav .nav-item').length,
      thumbnailImages: document.querySelectorAll('.article-card .card-thumb img').length,
      appIconThumbnails: document.querySelectorAll('.article-card .card-thumb--app-icon img').length,
      eventVisualThumbnails: document.querySelectorAll('.article-card .card-thumb--event-visual img').length,
      genericThumbnailImages: document.querySelectorAll('.article-card .card-thumb--generic img').length,
      oversizedAppIcons: [...document.querySelectorAll('.article-card .card-thumb--app-icon img')]
        .filter(image => image.naturalWidth > 128 || image.naturalHeight > 128).length
    }));
    assert(initial.cards > 0, 'Blog initial article cards were not rendered');
    assert(/件/.test(initial.resultStatus), `Blog result status missing: ${initial.resultStatus}`);
    assert(initial.activeTopic === '', `Blog initial topic mismatch: ${initial.activeTopic}`);
    assert(initial.navigationLinks === 7, 'Blog separates earning and spending destinations');
    assert(initial.genericThumbnailImages > 0, '通常記事のサムネイルがスマホでも表示される');
    assert(initial.thumbnailImages === initial.appIconThumbnails + initial.eventVisualThumbnails + initial.genericThumbnailImages,
      `Blog mobile cards loaded an unclassified thumbnail: ${initial.thumbnailImages}`);
    assert(initial.oversizedAppIcons === 0, `Blog mobile app icons exceed the 128px list-image budget: ${initial.oversizedAppIcons}`);
    assert(initial.thumbnailImages === initial.cards,
      `Blog compact article presentation mismatch: images=${initial.thumbnailImages}, cards=${initial.cards}`);

    const nextButton = page.getByRole('button', { name: '次へ →' });
    if (await nextButton.count()) {
      await nextButton.click();
      await page.waitForFunction(() => new URL(location.href).searchParams.get('page') === '2');
      assert((await page.locator('.pagination-status').textContent())?.trim().startsWith('2 /'), 'Blog pagination did not advance');
      const jumpState = await page.evaluate(() => {
        const wrap = document.querySelector('.pagination-input-wrap');
        const input = wrap?.querySelector('.pagination-page-input');
        const total = wrap?.querySelector('.pagination-page-total');
        return {
          wrapPresent: Boolean(wrap),
          value: input?.value || '',
          total: total?.textContent || ''
        };
      });
      assert(jumpState.wrapPresent, 'Blog page jump box (.pagination-input-wrap) is missing');
      assert(jumpState.value === '2', `Blog page input did not show 2: ${jumpState.value}`);
      assert(/^\d+$/.test(jumpState.total) && Number(jumpState.total) >= 2, `Blog page total missing: ${jumpState.total}`);
    }

    await page.locator('#search-input').fill('__playpoint_no_result__');
    await page.waitForFunction(() => (document.querySelector('#article-result-status')?.textContent || '').includes('0件'));
    await page.getByRole('button', { name: '検索とカテゴリーをリセット' }).click();
    await page.locator('.article-card').first().waitFor({ state: 'visible', timeout: 30_000 });
    await page.waitForFunction(() => {
      const url = new URL(location.href);
      return !url.searchParams.has('q') && !url.searchParams.has('category') && !url.searchParams.has('topic') && !url.searchParams.has('page');
    });
    const resetState = await page.evaluate(() => ({
      activeTopic: document.querySelector('#browse-category-filter')?.value ?? null,
      query: document.querySelector('#search-input')?.value || ''
    }));
    assert(resetState.activeTopic === '' && resetState.query === '', 'Blog reset state is inconsistent');

    const categorySelect = page.locator('#browse-category-filter');
    const topic = 'ランク・ステータス';
    await categorySelect.selectOption(topic);
    await page.waitForFunction(expected => new URL(location.href).searchParams.get('topic') === expected, topic);
    assert(await categorySelect.inputValue() === topic, '選択中のカテゴリーを表示する');
    assert(await page.locator('#game-title-filter').isHidden(), 'ゲーム以外のカテゴリーではゲーム欄を表示しない');

    // スマホはメニューから、PCは常時表示ナビから同じ行き先へ移動できる。
    if (await page.locator('[aria-controls="guide-menu"]:visible').count()) await page.locator('[aria-controls="guide-menu"]').click();
    const latestLink = page.locator('.ja-global-nav a[href="/latest/"]');
    await latestLink.focus();
    await page.keyboard.press('Enter');
    await page.waitForURL('**/latest/');
    assert(await page.locator('.ja-global-nav a[aria-current="page"]').getAttribute('href') === '/latest/', 'Latest navigation current-page state mismatch');
    // 特典はスマホの初期画面から読め、分類・対象条件・展開先を実操作できる。
    const latestViewport = page.viewportSize();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.benefit-tabs:not([hidden])').waitFor();
    const latestSummary = await page.locator('.latest-summary-box').boundingBox();
    assert(latestSummary && latestSummary.y < 500, '最新情報の注目日程ボックスがスマホ初期画面に現れない');
    const firstBenefit = await page.locator('#benefit-panel [data-benefit-id]:not([hidden])').first().boundingBox();
    assert(firstBenefit && firstBenefit.height > 0, '最新情報の特典カードが表示されない');
    assert(await page.getByRole('tab', { name: '開催中', exact: true }).getAttribute('aria-selected') === 'true', '初期表示は開催中タブを開く');
    const allBenefits = await page.locator('#benefit-panel [data-benefit-id]').count();
    await page.getByRole('tab', { name: '開催中', exact: true }).click();
    assert(await page.locator('#benefit-panel [data-benefit-id]:not([hidden])').count() > 0, '開催中の特典を表示する');
    assert(await page.locator('[data-benefit-id="pixel"]').isHidden(), '期限不明の配布報告を開催中と断定しない');
    await page.getByRole('tab', { name: '開始予定', exact: true }).click();
    const upcomingBenefits = await page.locator('#benefit-panel [data-benefit-id]:not([hidden])').count();
    if (!upcomingBenefits) assert(await page.locator('.benefit-empty').isVisible(), '開始予定がないときは空状態を案内する');
    await page.getByRole('tab', { name: '開催中', exact: true }).click();
    await page.locator('.benefit-audience > summary').click();
    await page.locator('#benefit-rank').selectOption('bronze');
    assert(await page.locator('#benefit-panel [data-benefit-id]:not([hidden])').evaluateAll(cards => cards.every(card => !card.dataset.minRank)), 'ブロンズで上位ランク専用の特典が残る');
    await page.getByRole('button', { name: '条件を解除', exact: true }).click();
    await page.getByRole('tab', { name: 'すべて', exact: true }).click();
    assert(await page.locator('#benefit-panel [data-benefit-id]:not([hidden])').count() === allBenefits, '条件解除で一覧へ戻れない');
    await page.locator('.benefit-audience > summary').click();
    await page.getByRole('tab', { name: 'すべて', exact: true }).press('End');
    assert(await page.getByRole('tab', { name: '終了', exact: true }).getAttribute('aria-selected') === 'true', 'キーボードで末尾のタブへ移れない');
    for (const width of [390, 768, 1366]) {
      await page.setViewportSize({ width, height: 844 });
      const beforeUrl = page.url();
      const paused = await page.evaluate(() => window.PlayPointAdPrivacy?.getState().paused);
      await page.getByRole('tab', { name: 'すべて', exact: true }).click();
      await page.getByRole('tab', { name: '終了', exact: true }).click();
      assert(page.url() === beforeUrl, `最新情報タブ操作でURLが変わった ${width}`);
      assert(await page.evaluate(() => history.state?.playpointBenefitTab) === 'ended', `最新情報タブ履歴状態未保存 ${width}`);
      assert(paused !== false || await page.evaluate(() => window.PlayPointAdPrivacy?.getState().paused) === false, `最新情報タブ操作で広告保留が発生 ${width}`);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('.benefit-tabs:not([hidden])').waitFor();
      assert(await page.getByRole('tab', { name: '終了', exact: true }).getAttribute('aria-selected') === 'true', `再読込でタブを復元できない ${width}`);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `最新情報タブ再読込で横スクロール ${width}`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    // 開始前・終了後の配信データを模し、同じカードの表示先と詳細導線を確認する。
    const originalPeriod = await page.locator('[data-benefit-id="play-fest-2026"]').evaluate(card => {
      const original = { start:card.dataset.start, end:card.dataset.end };
      card.dataset.start = new Date(Date.now() + 86400000).toISOString();
      card.dataset.end = new Date(Date.now() + 172800000).toISOString();
      return original;
    });
    await page.getByRole('tab', { name: '開始予定', exact: true }).click();
    assert(await page.locator('[data-benefit-id="play-fest-2026"] .benefit-action').isVisible(), '開始予定の詳細へ進める');
    await page.locator('[data-benefit-id="play-fest-2026"]').evaluate(card => {
      card.dataset.start = new Date(Date.now() - 172800000).toISOString();
      card.dataset.end = new Date(Date.now() - 86400000).toISOString();
    });
    await page.getByRole('tab', { name: '開催中', exact: true }).click();
    assert(await page.locator('[data-benefit-id="play-fest-2026"]').isHidden(), '終了したフェスを開催中へ残さない');
    await page.getByRole('tab', { name: '終了', exact: true }).click();
    assert(await page.locator('[data-benefit-id="play-fest-2026"] .benefit-action').isVisible(), '終了した企画の詳細へ進める');
    await page.getByRole('tab', { name: 'すべて', exact: true }).click();
    assert(await page.locator('#benefit-panel [data-benefit-id]:not([hidden])').count() === allBenefits, 'すべてに終了した企画も含める');
    assert(await page.locator('#benefit-panel [data-benefit-id]:not([hidden])').evaluateAll(cards => {
      let ended = false;
      return cards.every(card => {
        if (card.dataset.end && Date.parse(card.dataset.end) <= Date.now()) { ended = true; return true; }
        return !ended;
      });
    }), 'すべてでは終了済みを最後に置く');
    await page.locator('[data-benefit-id="play-fest-2026"]').evaluate((card, original) => Object.assign(card.dataset,original), originalPeriod);
    await page.getByRole('tab', { name: '開催中', exact: true }).click();
    await page.locator('[data-benefit-id="personal-promotion"] a[href="#personal-offer-check"]').click();
    await page.waitForFunction(() => document.querySelector('.personal-offer-check').open);
    assert(await page.locator('.personal-offer-check').getAttribute('open') !== null, '手順へのアンカーで折りたたみが開かない');
    await page.locator('.latest-archive-drawer > summary').click();
    await page.locator('#current-notes .latest-note > summary').first().click();
    assert(await page.locator('#current-notes .latest-note[open] a').count() > 0, '条件メモから出典を読めない');
    await page.setViewportSize(latestViewport);
    await page.locator('.guide-header a[href="/blog/"]').first().click();
    await page.locator('.article-card').first().waitFor();
    // 通常サムネイルは実画像を読み込み、1px placeholderを合格にしない。
    const visualImage = page.locator('.card-thumb--generic img').first();
    await visualImage.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const image = document.querySelector('.card-thumb--generic img');
      return image && !image.dataset.src && image.complete && image.naturalWidth > 1;
    });
    assert(!(await visualImage.getAttribute('src')).includes('article-placeholder'), '通常サムネイルの原本を読み込む');
    assert(await page.locator('.article-card--visual .card-thumb :is(.card-category, .badge-new)').count() === 0, 'サムネイル上に一覧ラベルを重ねない');

    // モバイル(<=760px: clamp(64px, 20vw, 88px))とPC(>=1024px: 120px)は1列横型、タブレット(761-1023px)は2列縦型カード。正方形スロットとobjectFitを維持する。
    for (const width of [320, 390, 760, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const isTabletGrid = width > 760 && width < 1024;
      const expectedThumbWidth = width <= 760 ? Math.min(88, Math.max(64, width * 0.2)) : width >= 1024 ? 120 : null;
      await page.waitForFunction(({ expectedWidth, isTabletGrid, expectedThumbWidth }) => {
        if (innerWidth !== expectedWidth) return false;
        const cards = [...document.querySelectorAll('.article-card')];
        if (cards.length < 2) return false;
        const thumbnails = cards.map(card => card.querySelector('.card-thumb'));
        return thumbnails.every(thumb => {
          const bounds = thumb?.getBoundingClientRect();
          const image = thumb?.querySelector('img');
          const appIcon = thumb?.classList.contains('card-thumb--app-icon');
          return bounds && bounds.height > 0
            && Math.abs(bounds.width - bounds.height) <= (isTabletGrid ? 2 : 1)
            && (expectedThumbWidth === null || Math.abs(bounds.width - expectedThumbWidth) <= 1)
            && getComputedStyle(image).objectFit === (appIcon ? 'contain' : 'cover');
        });
      }, { expectedWidth: width, isTabletGrid, expectedThumbWidth }, { polling: 'raf', timeout: 5_000 });

      const summary = await page.evaluate(({ isTabletGrid }) => {
        const cards = [...document.querySelectorAll('.article-card')];
        const boxes = cards.map(card => {
          const thumb = card.querySelector('.card-thumb');
          const frame = thumb?.getBoundingClientRect();
          const content = (card.querySelector('.card-main') || card.querySelector('.card-content')).getBoundingClientRect();
          const appIcon = thumb?.classList.contains('card-thumb--app-icon');
          return {
            fits: Boolean(frame) && (isTabletGrid ? frame.bottom <= content.top + 2 : frame.right <= content.left + 1),
            ratio: frame ? frame.width / frame.height : null,
            width: frame?.width || 0,
            fit: getComputedStyle(thumb.querySelector('img')).objectFit,
            expectedFit: appIcon ? 'contain' : 'cover'
          };
        });
        const first = cards[0].getBoundingClientRect();
        const second = cards[1].getBoundingClientRect();
        return {
          boxes,
          twoCol: isTabletGrid ? (Math.abs(first.top - second.top) <= 2 && first.right <= second.left + 1) : true,
          overflow: document.documentElement.scrollWidth - innerWidth
        };
      }, { isTabletGrid });
      assert(summary.twoCol, 'Blog grid should be 2-column on tablet at ' + width);
      assert(summary.overflow <= 1 && summary.boxes.every(box => box.fits), 'Blog card image overlaps its text or viewport at ' + width);
      assert(summary.boxes.every(box => Math.abs(box.ratio - 1) < 0.03 && (expectedThumbWidth === null || Math.abs(box.width - expectedThumbWidth) <= 1) && box.fit === box.expectedFit), '記事一覧サムネイルを固定正方形で表示する: ' + width);
      if ([390, 768, 1280].includes(width)) await saveScreenshot(page, `blog-thumbnails-${width}.png`);
    }

    // 記事トップで疑問を選べる。記事一覧へ進んだ後は見出し・説明と画像を読む。
    await page.setViewportSize({ width:390, height:844 });
    await page.evaluate(() => scrollTo(0, 0));
    const requiredEntryHrefs = [
      '/articles/2025-12-25-getting-started.html',
      '/guides/ranks/',
      '/guides/using-points/',
      '/guides/troubleshooting/'
    ];
    const entryHrefs = await page.locator('.reader-hub-entry a').evaluateAll(items => items.map(item => item.getAttribute('href')));
    for (const href of requiredEntryHrefs) assert(entryHrefs.includes(href), `目的から探す に ${href} が見つかりません`);
    await page.locator('.hub-skip-link').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => {
      const card = document.querySelector('.article-card');
      if (!card) return false;
      const rect = card.getBoundingClientRect();
      const readable = [...card.querySelectorAll('h3,.card-desc')];
      const visibleHeight = Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0);
      return rect.top < 540 && visibleHeight >= Math.min(rect.height, 160) && readable.length === 2 && readable.every(element => {
        const text = element.getBoundingClientRect();
        return element.checkVisibility() && element.textContent.trim() && text.height > 0 && text.top >= 0 && text.bottom <= innerHeight;
      });
    }, null, { polling:'raf', timeout:5_000 });
    await page.screenshot({ path:path.join(ARTIFACT_DIR,'blog-first-view-390.png'), fullPage:false });

    const readingUi = await verifyReadingUi(browser, baseUrl, blockExternalRequests, ARTIFACT_DIR, { syntheticFixtures: !RELEASE });
    if (recheckPaths.length) {
      await page.evaluate(async paths => {
        for (const pathname of paths) {
          const response = await fetch(pathname, {
            mode: 'same-origin', credentials: 'same-origin', redirect: 'error',
            cache: 'no-store', signal: AbortSignal.timeout(4_000)
          });
          if (!response.ok || !/^image\/webp(?:;|$)/i.test(response.headers.get('content-type') || '')) {
            throw new Error('Blog image recheck failed: ' + pathname);
          }
          const image = await createImageBitmap(await response.blob());
          try {
            if (image.width < 1 || image.height < 1) throw new Error('Blog image could not be decoded: ' + pathname);
          } finally {
            image.close();
          }
        }
      }, recheckPaths);
    }
    if (canRetry) {
      const paths = retryableBlogImages(browserState.values, browserState.failedImageRequests, browserState.failedImageConsolePaths);
      if (paths.length) {
        throw new RetryableBlogImagesError(paths, 'Blog browser errors: ' + browserState.values.join(' | '));
      }
    }
    browserState.verify('Blog browser errors');
    return { initial, resetState, topic, readingUi, errors: browserState.values };
  } catch (error) {
    await saveScreenshot(page, recheckPaths.length ? 'blog-image-recheck-failed.png' : 'blog.png');
    throw error;
  } finally {
    await context.close();
  }
}

async function main() {
  if (!KEEP_ARTIFACTS) fs.rmSync(ARTIFACT_DIR, { recursive: true, force: true });
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  navigationAttempts.length = 0;
  let localServer;
  let browser;
  let stage = 'environment';
  const revisionSession = createRevisionSession({ expectedRevision: EXPECTED_REVISION, required: Boolean(REQUESTED_BASE_URL) });
  const report = {
    checkedAt: new Date().toISOString(),
    mode: REQUESTED_BASE_URL ? 'production' : 'local',
    baseUrl: null,
    revision: revisionSession.evidence,
    locales: [],
    blog: { passed: false },
    passed: false
  };
  try {
    assert(CHROME_PATH, 'CHROME_PATH is required');
    const baseUrl = REQUESTED_BASE_URL
      ? normalizeBaseUrl(REQUESTED_BASE_URL)
      : (localServer = await startLocalServer()).baseUrl;
    report.baseUrl = baseUrl;
    stage = 'revision-before';
    await revisionSession.check(baseUrl, 'before-browser');
    stage = 'environment';
    browser = await chromium.launch({
      headless: true,
      executablePath: CHROME_PATH,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
    });
    stage = 'verification';
    report.locales = new Array(LOCALES.length);
    const runBlog = () => RELEASE && REQUESTED_BASE_URL && EXPECTED_REVISION
      ? verifyBlogWithOneImageRetry(
        (paths, canRetry) => verifyBlogPage(browser, baseUrl, paths, canRetry),
        (paths, message) => {
          writeJson(path.join(ARTIFACT_DIR, 'blog-image-recheck.json'), { paths, message });
          console.warn('Blog image load failed; rerunning Blog in a separate browser context once');
        })
      : verifyBlogPage(browser, baseUrl);
    const verificationTasks = BLOG_ONLY
      ? [
          async () => {
            try {
              report.blog = { passed: true, details: await runBlog() };
              console.log('ok - Blog initial render, search, reset, pagination, category and sidebar');
            } catch (error) {
              report.blog = { passed: false, error: error.message };
              console.error(`not ok - Blog: ${error.message}`);
            }
          }
        ]
      : [
          async () => {
            try {
              const { verifyGameCalculators } = require('./game-calculator-browser.cjs');
              report.games = await verifyGameCalculators(browser, baseUrl, blockExternalRequests, ARTIFACT_DIR);
              console.log('ok - Game calculator responsive layout, input boundaries and progress names');
            } catch (error) {
              report.games = { passed: false, error: error.message };
              console.error('not ok - Game calculators:', error.message);
            }
          },
          async () => {
            try {
              const { verifyUiContracts } = require('./ui-contract-browser.cjs');
              report.uiContracts = await verifyUiContracts(browser, baseUrl, LOCALES, blockExternalRequests, ARTIFACT_DIR);
              console.log('ok - UI keyboard, calendar outputs, comparison article, print and clipboard');
            } catch (error) {
              report.uiContracts = { passed: false, error: error.message };
              console.error('not ok - UI contracts:', error.message);
            }
          },
          async () => {
            try {
              report.blog = { passed: true, details: await runBlog() };
              console.log('ok - Blog initial render, search, reset, pagination, category and sidebar');
            } catch (error) {
              report.blog = { passed: false, error: error.message };
              console.error(`not ok - Blog: ${error.message}`);
            }
          },
          async () => {
            try {
              const { verifyDiaryBoundaries } = require('./diary-browser.cjs');
              report.diary = await verifyDiaryBoundaries(browser, baseUrl, LOCALES, blockExternalRequests, ARTIFACT_DIR);
              console.log('ok - Diary month/year boundaries, save, edit, reload and other months');
            } catch (error) {
              report.diary = { passed: false, error: error.message };
              console.error('not ok - Diary:', error.message);
            }
          },
          async () => {
            try {
              const { verifyCommonAccessibility } = require('./accessibility-browser.cjs');
              report.accessibility = await verifyCommonAccessibility(browser, baseUrl, blockExternalRequests, ARTIFACT_DIR);
              console.log('ok - Common keyboard scrolling, link identification, contrast states and share opener');
            } catch (error) {
              report.accessibility = { passed: false, error: error.message };
              console.error('not ok - Common accessibility:', error.message);
            }
          },
          ...LOCALES.map((locale, index) => async () => {
            const result = { locale: locale.key, passed: false };
            try {
              result.static = await verifyStaticPage(browser, baseUrl, locale);
              result.hydrated = await verifyHydratedPage(browser, baseUrl, locale);
              result.passed = true;
              console.log(`ok - ${locale.key} static, main, reverse, Service Worker and browser errors`);
            } catch (error) {
              result.error = error.message;
              console.error(`not ok - ${locale.key}: ${error.message}`);
            }
            report.locales[index] = result;
          }),
        ];
    await runWithConcurrency(verificationTasks, BLOG_ONLY ? 1 : resolveBrowserConcurrency(Boolean(REQUESTED_BASE_URL)), task => task());
    if (!REQUESTED_BASE_URL && !BLOG_ONLY && process.env.GITHUB_EVENT_NAME === 'pull_request') {
      stage = 'saved-diary-worker-update';
      report.diaryWorkerUpdate = await verifySavedDiaryAfterWorkerUpdate(browser);
      if (report.diaryWorkerUpdate.checked) console.log('ok - Existing diary survives a real Service Worker update and reloads offline');
    }
    if (!BLOG_ONLY) {
      stage = 'storage-lock-fallback';
      const { verifyStorageLockFallback } = require('./storage-lock-browser.cjs');
      report.storageLockFallback = await verifyStorageLockFallback(browser, baseUrl, blockExternalRequests);
      assert(report.storageLockFallback.passed, 'IndexedDB storage lock fallback failed');
      console.log('ok - IndexedDB fallback serializes actual two-tab storage writes');
    }
    stage = 'revision-after';
    await revisionSession.check(baseUrl, 'after-browser');
    report.passed = BLOG_ONLY
      ? Boolean(report.blog?.passed)
      : report.locales.every(result => result.passed) && report.blog.passed && report.games.passed && report.diary.passed && report.accessibility.passed && report.uiContracts.passed && report.storageLockFallback.passed;
  } catch (error) {
    report.error = error.message;
    report.failedStage = stage;
    report.passed = false;
  } finally {
    // 起動やclose自体が失敗しても、失敗証跡と他方のcleanupを失わない。
    report.cleanupErrors = [];
    try { if (browser) await browser.close(); } catch (error) { report.cleanupErrors.push(error.message); }
    try { if (localServer) await localServer.close(); } catch (error) { report.cleanupErrors.push(error.message); }
    if (report.cleanupErrors.length) report.passed = false;
    report.navigationAttempts = navigationAttempts;
    report.classification = report.passed ? (navigationAttempts.some(item => item.classification === 'FLAKY_RECOVERED') ? 'FLAKY_RECOVERED' : 'PASS') : report.failedStage === 'environment' ? 'ENVIRONMENT_FAIL' : 'CHECK_FAIL';
    fs.writeFileSync(path.join(ARTIFACT_DIR, 'report.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  }

  assert(report.passed, 'Browser smoke test failed. See browser-smoke-artifacts/report.json.');
  console.log(`Browser smoke test passed (${report.mode}, ${LOCALES.length} locales + blog).`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
