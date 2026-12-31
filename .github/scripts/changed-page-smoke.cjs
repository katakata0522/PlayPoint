'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { startLocalServer, blockExternalRequests } = require('./article-css-smoke.cjs');
const fs = require('node:fs');
const path = require('node:path');

async function main() {
  const files = JSON.parse(process.env.PLAYPOINT_CHANGED_PAGES || '[]');
  assert.ok(
    Array.isArray(files) && files.length && files.every(file => typeof file === 'string' && file.endsWith('.html') && !file.includes('..') && !file.startsWith('/')),
    'Expected changed HTML pages'
  );
  const local = await startLocalServer();
  const origin = new URL(local.baseUrl).origin;
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
    const checkedLinks = new Set(), cases = [];
    const context = await browser.newContext({ viewport: { width: 320, height: 900 }, serviceWorkers: 'block' });
    await blockExternalRequests(context, origin);
    const page = await context.newPage();
    try {
      for (const file of files) {
        const errors = [];
        const onPageError = error => errors.push(error.message);
        const onResponse = response => {
          if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push(response.url());
        };
        page.on('pageerror', onPageError);
        page.on('response', onResponse);
        try {
          await page.setViewportSize({ width: 320, height: 900 });
          assert.equal((await page.goto(new URL(file, local.baseUrl).href)).status(), 200, file);
          const canonicalPath = file.replace(/(^|\/)index\.html$/, '$1');
          assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://playpoint-sim.com/' + canonicalPath);
          for (const width of [320, 390, 768, 1280]) {
            await page.setViewportSize({ width, height: 900 });
            assert.ok(await page.locator('h1').first().isVisible(), file + ' heading');
            const fits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
            assert.ok(fits, file + ' overflows at ' + width);
            cases.push({ file, width });
          }
          const links = await page.locator('a[href]').evaluateAll(anchors => [...new Set(anchors.map(a => new URL(a.href))
            .filter(url => [location.origin, 'https://playpoint-sim.com'].includes(url.origin) && url.pathname !== location.pathname
              && (url.pathname.endsWith('/') || url.pathname.endsWith('.html'))).map(url => url.pathname))]);
          assert.ok(links.length, file + ' internal navigation');
          for (const link of links) {
            if (checkedLinks.has(link)) continue;
            const response = await context.request.head(new URL(link, local.baseUrl).href);
            assert.equal(response.status(), 200, file + ' links to ' + link);
            checkedLinks.add(link);
          }
          assert.deepEqual(errors, [], file + ' browser errors');
        } finally {
          page.off('pageerror', onPageError);
          page.off('response', onResponse);
        }
      }
    } finally {
      await context.close();
    }
    const dir = path.resolve(__dirname, '../../browser-smoke-artifacts/changed-pages');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify({ cases, checkedLinks: checkedLinks.size }, null, 2));
    console.log('Verified ' + files.length + ' changed page(s) at four viewport widths and ' + checkedLinks.size + ' internal destinations');
  } finally {
    try { await browser?.close(); } finally { await local.close(); }
  }
}
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
