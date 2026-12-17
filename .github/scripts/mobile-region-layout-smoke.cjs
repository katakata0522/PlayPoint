'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { measureTextContrast } = require('./accessibility-browser.cjs');
const { resolveBrowserConcurrency, runWithConcurrency } = require('./browser-concurrency.cjs');
const { runCalculatorHintDiagnostics } = require('./calculator-hints-diagnostics.cjs');

const ROOT = path.resolve(__dirname, '../..');
const ARTIFACT_DIR = path.join(ROOT, 'browser-smoke-artifacts');
const CHROME_PATH = process.env.CHROME_PATH;
const REQUESTED_BASE_URL = (process.env.SMOKE_BASE_URL || '').trim();
const VIEWPORT_WIDTHS = [320, 360, 390, 412];
// Tablet/desktop checks validate rendered geometry and decoded local flag resources, not CSS implementation details.
const TABLET_VIEWPORT_WIDTH = 768;
const DESKTOP_VIEWPORT_WIDTH = 1024;
const VIEWPORT_HEIGHT = 844;
const PRIMARY_DESKTOP_LABELS = ['JP', 'US', 'KR', 'TW'];
const LOCALES = [
  { key: 'JP', path: '', toggleLabel: '🌐', activeRegion: 'JP' },
  { key: 'US', path: 'en/', toggleLabel: '🌐', activeRegion: 'US' },
  { key: 'KR', path: 'ko/', toggleLabel: '🌐', activeRegion: 'KR' },
  { key: 'TW', path: 'tw/', toggleLabel: '🌐', activeRegion: 'TW' },
  { key: 'HK', path: 'hk/', toggleLabel: 'HK', activeRegion: 'HK' },
  { key: 'IN', path: 'in/', toggleLabel: 'IN', activeRegion: 'IN' }
];
const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8'
};

function assert(value, message) {
  if (!value) throw new Error(message);
}

function normalizeBaseUrl(value) {
  const url = new URL(value);
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  url.search = '';
  url.hash = '';
  return url.href;
}

function startLocalServer() {
  const server = http.createServer((request, response) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname);
    } catch {
      response.writeHead(400).end();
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

async function saveScreenshot(page, localeKey, width) {
  try {
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, `mobile-region-${localeKey.toLowerCase()}-${width}.png`),
      fullPage: true
    });
  } catch {}
}

async function inspectLayout(page) {
  return page.evaluate(() => {
    const switcher = document.querySelector('.region-switch');
    const more = switcher?.querySelector('.region-more');
    const toggle = switcher?.querySelector('.region-more-toggle');
    if (!switcher || !more || !toggle) return null;

    const primaryButtons = [...switcher.children].filter(element => element.matches('button[data-region]'));
    if (primaryButtons.length !== 4) return null;

    const switchStyle = getComputedStyle(switcher);
    const switchRect = switcher.getBoundingClientRect();
    const moreRect = more.getBoundingClientRect();
    const toggleRect = toggle.getBoundingClientRect();
    const toggleStyle = getComputedStyle(toggle);
    const firstButtonRect = primaryButtons[0].getBoundingClientRect();
    const directItemRects = [...primaryButtons, more].map(element => {
      const rect = element.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, width: rect.width };
    });
    const root = document.documentElement;
    const viewportWidth = root.clientWidth;
    const overflowers = [...document.body.querySelectorAll('*')]
      .filter(element => {
        const style = getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden' || element.getClientRects().length === 0) return false;
        const rect = element.getBoundingClientRect();
        return rect.left < -1 || rect.right > viewportWidth + 1;
      })
      .slice(0, 8)
      .map(element => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          id: element.id || '',
          className: typeof element.className === 'string' ? element.className : '',
          left: Math.round(rect.left * 10) / 10,
          right: Math.round(rect.right * 10) / 10,
          width: Math.round(rect.width * 10) / 10
        };
      });

    const labels = primaryButtons.map(button => {
      const mobile = button.querySelector('.region-label-mobile');
      const desktop = button.querySelector('.region-label-desktop');
      const flagStyle = desktop ? getComputedStyle(desktop, '::before') : null;
      return {
        region: button.dataset.region,
        mobileText: mobile?.textContent?.trim() || '',
        desktopText: desktop?.textContent?.trim() || '',
        mobileDisplay: mobile ? getComputedStyle(mobile).display : '',
        desktopDisplay: desktop ? getComputedStyle(desktop).display : '',
        flagBackground: flagStyle?.backgroundImage || ''
      };
    });

    const primaryActiveRegions = primaryButtons
      .filter(button => button.classList.contains('active'))
      .map(button => button.dataset.region);
    const toggleRegionActive = toggle.dataset.regionActive === 'true';
    const selectedElement = toggleRegionActive
      ? toggle
      : primaryButtons.find(button => button.classList.contains('active'));
    const selectedBackground = selectedElement ? getComputedStyle(selectedElement).backgroundColor : '';
    const actionBackground = document.querySelector('#calculateButton')
      ? getComputedStyle(document.querySelector('#calculateButton')).backgroundColor
      : '';
    const rowTopSpread = Math.max(...directItemRects.map(item => item.top)) - Math.min(...directItemRects.map(item => item.top));
    const wrapperRect = document.querySelector('.calculator-wrapper')?.getBoundingClientRect();
    const topBarRect = document.querySelector('.top-bar')?.getBoundingClientRect();

    return {
      display: switchStyle.display,
      columnCount: switchStyle.gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length,
      viewportWidth,
      documentScrollWidth: root.scrollWidth,
      switchRect: {
        left: switchRect.left,
        right: switchRect.right,
        width: switchRect.width
      },
      primaryWidth: firstButtonRect.width,
      moreWidth: moreRect.width,
      toggleWidth: toggleRect.width,
      rowTopSpread,
      labels,
      toggleText: toggle.textContent.trim(),
      toggleRegionActive,
      toggleAriaCurrent: toggle.getAttribute('aria-current'),
      primaryActiveRegions,
      visualActiveCount: primaryActiveRegions.length + (toggleRegionActive ? 1 : 0),
      selectedBackground,
      actionBackground,
      initialRegionStyleLoaded: Boolean(document.head.querySelector('link[data-region-selector-style]')?.sheet),
      temporaryRegionStylePresent: Boolean(document.getElementById('region-selector-critical-style')),
      wrapperWidth: wrapperRect?.width || 0,
      topBarWidth: topBarRect?.width || 0,
      toggleBorderTopRightRadius: parseFloat(toggleStyle.borderTopRightRadius) || 0,
      toggleBorderBottomRightRadius: parseFloat(toggleStyle.borderBottomRightRadius) || 0,
      toggleBorderLeftWidth: parseFloat(toggleStyle.borderLeftWidth) || 0,
      overflowers
    };
  });
}

function assertSelectionState(layout, locale, widthLabel) {
  const expanded = locale.activeRegion === 'HK' || locale.activeRegion === 'IN';
  assert(layout.visualActiveCount === 1,
    `${locale.key} ${widthLabel}: expected exactly one visual active region, got ${layout.visualActiveCount}`);
  assert(layout.toggleRegionActive === expanded,
    `${locale.key} ${widthLabel}: expanded toggle active state is ${layout.toggleRegionActive}, expected ${expanded}`);
  assert(layout.toggleAriaCurrent === (expanded ? 'true' : null),
    `${locale.key} ${widthLabel}: unexpected aria-current ${layout.toggleAriaCurrent}`);
  if (expanded) {
    assert(layout.primaryActiveRegions.length === 0,
      `${locale.key} ${widthLabel}: stale primary active region(s): ${layout.primaryActiveRegions.join(', ')}`);
  } else {
    assert(layout.primaryActiveRegions.length === 1 && layout.primaryActiveRegions[0] === locale.activeRegion,
      `${locale.key} ${widthLabel}: expected primary active ${locale.activeRegion}, got ${layout.primaryActiveRegions.join(', ')}`);
  }
  assert(layout.selectedBackground && layout.actionBackground && layout.selectedBackground !== layout.actionBackground,
    `${locale.key} ${widthLabel}: region state color must differ from primary action color (${layout.selectedBackground})`);
}

// CSSの切替はmatchMediaのchange処理（メニューからナビを戻す）より先に見える。
// 広い画面ではDOMの移動完了を待ち、直後の過渡的なダイアログ幅を測らない。
// 幅・はみ出し・国旗・選択状態の合格条件は従来どおり保持する。
async function waitForWideNavigation(page) {
  await page.waitForFunction(() => {
    const topBar = document.querySelector('.calculator-wrapper > .top-bar');
    const menu = document.getElementById('guide-menu');
    return Boolean(topBar && (!menu || !menu.open));
  }, null, { timeout: 10_000 });
}

async function verifyLocale(browser, baseUrl, locale) {
  const origin = new URL(baseUrl).origin;
  const context = await browser.newContext({
    locale: locale.key === 'JP' ? 'ja-JP' : 'en-US',
    viewport: { width: 390, height: VIEWPORT_HEIGHT }
  });
  await blockExternalRequests(context, origin);
  const page = await context.newPage();
  const results = [];

  try {
    const response = await page.goto(new URL(locale.path, baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    if (response && !response.ok()) throw new Error(`HTTP ${response.status()}`);
    await page.locator('#calculateButton').waitFor({ state: 'attached', timeout: 30_000 });
    await page.waitForFunction(() => {
      const link = document.querySelector('link[data-region-selector-style]');
      return Boolean(link?.sheet && document.querySelector('.region-switch .region-more-toggle'));
    }, null, { timeout: 30_000 });
    await page.waitForFunction(
      expected => document.querySelector('.region-more-toggle')?.textContent?.trim() === expected,
      locale.toggleLabel,
      { timeout: 10_000 }
    );

    for (const width of VIEWPORT_WIDTHS) {
      await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
      if (locale.key === 'JP') {
        assert(await page.locator('#guide-menu,.guide-calculator-header').count() === 0, 'JP calculator region selector is independent of the article menu');
        assert(await page.locator('.calculator-wrapper > .top-bar .region-switch').isVisible(), 'JP region selector is directly visible');
      }
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.region-switch')).display === 'grid', null, { timeout: 10_000 });
      const layout = await inspectLayout(page);
      if (width === 320) {
        if (locale.key !== 'JP') {
          const linkHeights = await page.locator('.top-bar .header-links a').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height));
          assert(linkHeights.length === 3 && linkHeights.every(height => height >= 43 && height <= 48), locale.key + ': 地域条件を残して各リンクを読みやすい一段に収める ' + linkHeights.join(','));
        }
        const advanced = page.locator('.calculator-advanced-settings__toggle');
        await advanced.click();
        assert(await advanced.getAttribute('aria-expanded') === 'true', locale.key + ': 任意設定を開ける');
        for (const state of ['hover', 'focus']) {
          if (state === 'hover') await advanced.hover();
          else { await page.mouse.move(0, 0); await advanced.focus(); }
          const colors = await page.evaluate(measureTextContrast, '.calculator-advanced-settings__toggle');
          assert(colors.length > 0 && colors.every(color => color.unknown.length === 0 && color.ratio >= 4.5), locale.key + ': 任意設定の' + state + '文字が読める ' + JSON.stringify(colors));
        }
        await advanced.click();
      }
      assert(layout, `${locale.key} ${width}px: region selector was not fully initialized`);

      const overflowDetails = layout.overflowers
        .map(item => `${item.tag}${item.id ? `#${item.id}` : ''}${item.className ? `.${item.className.split(/\s+/).filter(Boolean).join('.')}` : ''} [${item.left}, ${item.right}]`)
        .join(' | ');

      assert(layout.initialRegionStyleLoaded, `${locale.key} ${width}px: initial head stylesheet is missing or not loaded`);
      assert(!layout.temporaryRegionStylePresent, `${locale.key} ${width}px: temporary region style can override the initial stylesheet`);
      assert(layout.display === 'grid', `${locale.key} ${width}px: expected grid, got ${layout.display}`);
      assert(layout.columnCount === 5, `${locale.key} ${width}px: expected 5 columns, got ${layout.columnCount}`);
      assert(layout.rowTopSpread <= 1.5, `${locale.key} ${width}px: region controls are not on one row (top spread ${layout.rowTopSpread})`);
      assert(layout.switchRect.left >= -1 && layout.switchRect.right <= layout.viewportWidth + 1,
        `${locale.key} ${width}px: region selector escapes viewport (${layout.switchRect.left}..${layout.switchRect.right}/${layout.viewportWidth})`);
      assert(layout.documentScrollWidth <= layout.viewportWidth + 1,
        `${locale.key} ${width}px: page horizontally overflows (${layout.documentScrollWidth} > ${layout.viewportWidth})${overflowDetails ? `; offenders: ${overflowDetails}` : ''}`);
      assert(Math.abs(layout.moreWidth - layout.primaryWidth) <= 1.5,
        `${locale.key} ${width}px: more control is not one grid column (${layout.moreWidth} vs ${layout.primaryWidth})`);
      assert(Math.abs(layout.toggleWidth - layout.moreWidth) <= 1.5,
        `${locale.key} ${width}px: more toggle does not fill its grid cell (${layout.toggleWidth} vs ${layout.moreWidth})`);
      assert(layout.toggleText === locale.toggleLabel,
        `${locale.key} ${width}px: expected toggle label ${locale.toggleLabel}, got ${layout.toggleText}`);
      assertSelectionState(layout, locale, `${width}px`);

      layout.labels.forEach((label, index) => {
        assert(label.desktopText === PRIMARY_DESKTOP_LABELS[index],
          `${locale.key} ${width}px: unexpected mobile label for ${label.region}: ${label.desktopText}`);
        assert(label.desktopDisplay !== 'none', `${locale.key} ${width}px: desktop/unified label hidden on mobile for ${label.region}`);
        assert(!label.mobileDisplay || label.mobileDisplay === 'none', `${locale.key} ${width}px: legacy mobile emoji label visible for ${label.region}`);
        assert(label.flagBackground.includes(`/images/flags/${label.region.toLowerCase()}.svg`),
          `${locale.key} ${width}px: missing local SVG flag background on mobile for ${label.region}: ${label.flagBackground}`);
      });

      results.push({ width, ...layout });
      console.log(`ok - ${locale.key} compact mobile region layout at ${width}px`);
    }

    await page.setViewportSize({ width: TABLET_VIEWPORT_WIDTH, height: VIEWPORT_HEIGHT });
    await page.waitForFunction(() => Boolean(document.querySelector('link[data-region-selector-style]')?.sheet), null, { timeout: 10_000 });
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.region-switch')).display !== 'grid', null, { timeout: 10_000 });
    await waitForWideNavigation(page);
    const tabletLayout = await inspectLayout(page);
    assert(tabletLayout, `${locale.key} tablet: region selector was not fully initialized`);
    assert(tabletLayout.wrapperWidth >= 700, `${locale.key} tablet: calculator shell remained too narrow (${tabletLayout.wrapperWidth}px)`);
    assert(tabletLayout.topBarWidth >= 700, `${locale.key} tablet: top bar remained too narrow (${tabletLayout.topBarWidth}px)`);
    assert(tabletLayout.documentScrollWidth <= tabletLayout.viewportWidth + 1,
      `${locale.key} tablet: page horizontally overflows (${tabletLayout.documentScrollWidth} > ${tabletLayout.viewportWidth})`);
    tabletLayout.labels.forEach(label => {
      assert(label.flagBackground.includes(`/images/flags/${label.region.toLowerCase()}.svg`),
        `${locale.key} tablet: missing local flag background for ${label.region}: ${label.flagBackground}`);
    });
    await page.waitForFunction(() => ['jp','us','kr','tw'].every(code =>
      performance.getEntriesByType('resource').some(entry => entry.name.includes(`/images/flags/${code}.svg`))
    ), null, { timeout: 10_000 });
    results.push({ width: TABLET_VIEWPORT_WIDTH, ...tabletLayout });
    console.log(`ok - ${locale.key} tablet shell width and SVG flags`);

    await page.setViewportSize({ width: DESKTOP_VIEWPORT_WIDTH, height: VIEWPORT_HEIGHT });
    await page.waitForFunction(() => {
      const switcher = document.querySelector('.region-switch');
      if (!switcher || window.innerWidth < 521) return false;
      return getComputedStyle(switcher).display !== 'grid';
    }, null, { timeout: 10_000 });
    await waitForWideNavigation(page);
    const desktopLayout = await inspectLayout(page);
    assert(desktopLayout, `${locale.key} desktop: region selector was not fully initialized`);
    assert(desktopLayout.display === 'flex' || desktopLayout.display === 'inline-flex',
      `${locale.key} desktop: expected flex-based selector, got ${desktopLayout.display}`);
    assertSelectionState(desktopLayout, locale, 'desktop');
    assert(desktopLayout.switchRect.left >= -1 && desktopLayout.switchRect.right <= desktopLayout.viewportWidth + 1,
      `${locale.key} desktop: region selector escapes viewport (${desktopLayout.switchRect.left}..${desktopLayout.switchRect.right}/${desktopLayout.viewportWidth})`);
    assert(desktopLayout.documentScrollWidth <= desktopLayout.viewportWidth + 1,
      `${locale.key} desktop: page horizontally overflows (${desktopLayout.documentScrollWidth} > ${desktopLayout.viewportWidth})`);
    assert(desktopLayout.toggleBorderTopRightRadius >= 5.5 && desktopLayout.toggleBorderBottomRightRadius >= 5.5,
      `${locale.key} desktop: more toggle must remain individually rounded (${desktopLayout.toggleBorderTopRightRadius}/${desktopLayout.toggleBorderBottomRightRadius})`);
    assert(desktopLayout.toggleBorderLeftWidth >= 0.5,
      `${locale.key} desktop: separated more control lost its left border (${desktopLayout.toggleBorderLeftWidth}px)`);
    assert(desktopLayout.wrapperWidth >= 800,
      `${locale.key} desktop: calculator shell remained too narrow (${desktopLayout.wrapperWidth}px)`);
    assert(desktopLayout.topBarWidth >= 800,
      `${locale.key} desktop: top bar remained too narrow (${desktopLayout.topBarWidth}px)`);
    desktopLayout.labels.forEach((label, index) => {
      assert(label.desktopText === PRIMARY_DESKTOP_LABELS[index],
        `${locale.key} desktop: unexpected compact label for ${label.region}: ${label.desktopText}`);
      assert(label.desktopDisplay !== 'none',
        `${locale.key} desktop: compact desktop label hidden for ${label.region}`);
      assert(label.flagBackground.includes(`/images/flags/${label.region.toLowerCase()}.svg`),
        `${locale.key} desktop: missing local flag background for ${label.region}: ${label.flagBackground}`);
    });

    const articleLink = page.locator('.header-links a[data-lang-key="linkArticles"]').first();
    await articleLink.hover();
    await page.waitForTimeout(250);
    const hoverState = await articleLink.evaluate(element => {
      const style = getComputedStyle(element);
      return { color: style.color, backgroundColor: style.backgroundColor };
    });
    assert(hoverState.backgroundColor !== 'rgb(11, 87, 208)',
      `${locale.key} desktop: article link still uses the old saturated-blue hover`);
    assert(hoverState.color !== 'rgb(31, 41, 55)' && hoverState.color !== 'rgb(55, 65, 81)',
      `${locale.key} desktop: article link hover text stayed dark gray on blue: ${hoverState.color}`);

    results.push({ width: DESKTOP_VIEWPORT_WIDTH, ...desktopLayout, hoverState });
    console.log(`ok - ${locale.key} desktop region edge and active state`);

    return results;
  } catch (error) {
    const width = page.viewportSize()?.width || 390;
    await saveScreenshot(page, locale.key, width);
    throw error;
  } finally {
    await context.close();
  }
}

async function main() {
  assert(CHROME_PATH, 'CHROME_PATH is required');
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

  let localServer;
  const baseUrl = REQUESTED_BASE_URL
    ? normalizeBaseUrl(REQUESTED_BASE_URL)
    : (localServer = await startLocalServer()).baseUrl;
  const report = {
    checkedAt: new Date().toISOString(),
    mode: REQUESTED_BASE_URL ? 'production' : 'local',
    baseUrl,
    locales: [],
    passed: false
  };
  const browser = await chromium.launch({
    headless: true,
    executablePath: CHROME_PATH,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });

  try {
    report.locales = new Array(LOCALES.length);
    await runWithConcurrency(LOCALES, resolveBrowserConcurrency(Boolean(REQUESTED_BASE_URL)), async (locale, index) => {
      const result = { locale: locale.key, passed: false };
      try {
        result.layouts = await verifyLocale(browser, baseUrl, locale);
        result.passed = true;
      } catch (error) {
        result.error = error.message;
        console.error(`not ok - ${locale.key} mobile region layout: ${error.message}`);
      }
      report.locales[index] = result;
    });
    report.passed = report.locales.every(result => result.passed);
    // 既存の合否は変えず、ローカルのcoreジョブで追加診断を別の結果として残す。
    if (localServer) {
      let diagnostics;
      try {
        diagnostics = await runCalculatorHintDiagnostics({ browser, baseUrl, blockExternalRequests, artifactDir: ARTIFACT_DIR });
      } catch (error) {
        diagnostics = { diagnosticOnly: true, status: 'blocked', error: error.message };
      }
      const diagnosticsFile = path.join(ARTIFACT_DIR, 'calculator-hints-diagnostics-report.json');
      try {
        fs.writeFileSync(diagnosticsFile, JSON.stringify(diagnostics, null, 2) + '\n', 'utf8');
        console.log('Calculator hint diagnostics (not a gate): ' + JSON.stringify(diagnostics.counts || { blocked: diagnostics.error }));
      } catch (error) {
        console.warn('Calculator hint diagnostics report could not be saved: ' + error.message);
      }
    }
  } finally {
    await browser.close();
    if (localServer) await localServer.close();
    fs.writeFileSync(
      path.join(ARTIFACT_DIR, 'mobile-region-layout-report.json'),
      `${JSON.stringify(report, null, 2)}\n`,
      'utf8'
    );
  }

  assert(report.passed, 'Mobile region layout smoke test failed. See browser-smoke-artifacts/mobile-region-layout-report.json.');
  console.log(`Region layout smoke test passed (${report.mode}, ${LOCALES.length} locales × mobile ${VIEWPORT_WIDTHS.join('/')}px + tablet ${TABLET_VIEWPORT_WIDTH}px + desktop ${DESKTOP_VIEWPORT_WIDTH}px).`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
