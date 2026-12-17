'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { runWithConcurrency } = require('./browser-concurrency.cjs');

// 初期表示の既存6地域検査は変更しない。ここでは任意設定とヒントの実操作を独立に採点する。
const LOCALES = [
  { key: 'JP', path: '', locale: 'ja-JP', amount: '1000' },
  { key: 'US', path: 'en/', locale: 'en-US', amount: '10' }
];
const VIEWPORTS = [
  { width: 320, height: 700, touch: true },
  { width: 390, height: 844, touch: true },
  { width: 768, height: 1024, touch: true },
  { width: 1024, height: 768, touch: true },
  { width: 1180, height: 820, touch: true },
  { width: 1366, height: 900, touch: false }
];
const HINTS = [
  { key: 'base-rate', field: '#baseRate', label: '#baseRate-caption', button: '#baseRate-help', tip: '#tooltip-base-rate' },
  { key: 'promotion', field: '#multiplier', label: '#multiplier-caption', button: '#multiplier-help', tip: '#tooltip-multiplier' }
];
const TOGGLE = '.calculator-advanced-settings__toggle';

function snapshot({ selectors = [], buttonSelector, tooltipSelector }) {
  const body = document.getElementById('calculator-advanced-settings-body');
  const rect = r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
  const box = sel => {
    const node = document.querySelector(sel);
    return node && rect(node.getBoundingClientRect());
  };
  const tooltip = tooltipSelector && document.querySelector(tooltipSelector);
  const button = buttonSelector && document.querySelector(buttonSelector);
  const b = button && box(buttonSelector);
  const t = tooltip && box(tooltipSelector);
  const hit = b && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
  const text = [];
  if (tooltip && t.width > 0) {
    const walker = document.createTreeWalker(tooltip, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.width && r.height) {
        const topNode = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        text.push({ ...rect(r), unobscured: Boolean(topNode && tooltip.contains(topNode)) });
      }
    }
  }
  return {
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    expanded: Boolean(body?.parentElement.classList.contains('is-open')),
    inert: body?.inert,
    hidden: body?.getAttribute('aria-hidden'),
    clip: body && getComputedStyle(body).clipPath,
    boxes: Object.fromEntries(selectors.map(sel => [sel, box(sel)])),
    button: b,
    buttonHit: Boolean(hit && button?.contains(hit)),
    tooltip: t && {
      ...t,
      text,
      scrollHeight: tooltip.scrollHeight,
      clientHeight: tooltip.clientHeight,
      offsetParent: tooltip.offsetParent?.id || tooltip.offsetParent?.className || null,
      verticalGap: b ? Math.max(0, b.top - t.bottom, t.top - b.bottom) : null
    }
  };
}

function assertHorizontal(view) {
  assert(view.scrollWidth <= view.width + 1, '文書が横にはみ出す: ' + view.scrollWidth + '/' + view.width);
  for (const [selector, r] of Object.entries(view.boxes)) {
    assert(r && r.width > 0 && r.left >= -1 && r.right <= view.width + 1,
      '開いた要素が横にはみ出す: ' + selector + ' ' + JSON.stringify(r));
  }
}

function assertTooltip(view) {
  const fits = r => r.left >= -1 && r.right <= view.width + 1 && r.top >= -1 && r.bottom <= view.height + 1;
  assert(view.tooltip?.width > 0 && view.tooltip.text.length > 0, 'ヒント本文を取得できない');
  assert(fits(view.tooltip), 'ヒント枠が画面外に出る');
  assert(view.tooltip.text.every(fits), 'ヒント本文の一部が画面外に出る');
  assert(view.tooltip.text.every(r => r.unobscured), 'ヒント本文の行が別要素で覆われるかクリップされる');
  assert(view.tooltip.scrollHeight <= view.tooltip.clientHeight + 1, 'ヒント内の縦のはみ出し');
}

const message = error => String(error?.message ?? error);

async function phase(row, key, action) {
  const item = { status: 'pass' };
  row.phases[key] = item;
  try { await action(item); }
  catch (err) {
    const transport = /target page, context or browser has been closed|browser disconnected|net::ERR_(?:CONNECTION|ABORTED)/i.test(message(err));
    const readiness = err?.name === 'TimeoutError';
    item.status = key === 'setup' || transport || readiness ? 'blocked' : 'fail';
    item.reason = transport ? 'browser-transport' : readiness ? 'browser-timeout' : key === 'setup' ? 'fixture-readiness' : 'assertion';
    item.error = message(err);
  }
  return item.status;
}

function grade(row) {
  const checks = Object.values(row.phases);
  if (checks.some(check => check.status === 'fail')) return 'fail';
  if (checks.some(check => check.status === 'blocked')) return 'blocked';
  return checks.length === 5 && checks.every(check => check.status === 'pass') ? 'pass' : 'blocked';
}

async function diagnoseOne(browser, baseUrl, blockExternalRequests, artifactDir, locale, viewport) {
  const { touch, ...size } = viewport;
  const id = locale.key.toLowerCase() + '-' + size.width + 'x' + size.height;
  const row = { id, locale: locale.key, ...size, touchEmulated: touch, phases: {}, captures: [] };
  let context;
  let page;
  const measure = async (args = {}) => page.evaluate(snapshot, args);
  const press = async locator => touch ? locator.tap() : locator.click();
  const shot = async suffix => {
    if (!artifactDir || !page) return;
    const file = 'calculator-hints-' + id + '-' + suffix + '.png';
    try {
      await page.screenshot({ path: path.join(artifactDir, file), animations: 'disabled', timeout: 5000 });
      row.captures.push(file);
    } catch (err) { (row.captureErrors ||= []).push({ file, error: message(err) }); }
  };
  const wide = touch && size.width > size.height;
  try {
    const setup = await phase(row, 'setup', async item => {
      context = await browser.newContext({ locale: locale.locale, viewport: size, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' });
      await blockExternalRequests(context, new URL(baseUrl).origin);
      page = await context.newPage();
      page.setDefaultTimeout(7000);
      const response = await page.goto(new URL(locale.path, baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 15000 });
      assert(response?.ok(), 'ローカルHTMLを取得できない');
      await page.waitForFunction(() => document.documentElement.dataset.playpointReady === 'true'
        && !!document.querySelector('link[data-region-selector-style]')?.sheet
        && document.fonts.status === 'loaded', null, { timeout: 12000 });
      item.viewport = await measure();
      // 横はみ出しによるCDPの自動拡大は、viewport指定の失敗ではなく後続の実表示診断に残す。
      assert.equal(page.viewportSize()?.width, size.width, '要求したviewport幅を設定できない');
      assert.equal(page.viewportSize()?.height, size.height, '要求したviewport高を設定できない');
    });
    if (setup !== 'pass') {
      await shot('setup-blocked');
      return row;
    }
    const toggle = page.locator(TOGGLE);
    const expanded = await phase(row, 'expand', async item => {
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false', '初期状態で詳細が開いている');
      await press(toggle);
      await page.waitForFunction(selector => document.querySelector(selector)?.getAttribute('aria-expanded') === 'true', TOGGLE);
      item.view = await measure({ selectors: [TOGGLE, '#calculateButton', '#needed-points-hint',
        ...HINTS.flatMap(({ field, label, button }) => [field, label, button])] });
      assert(item.view.expanded && !item.view.inert && item.view.hidden === 'false', '開いた本文を操作できない');
      assertHorizontal(item.view);
    });
    // 横にはみ出した場合でも実際に展開されていれば、両方のヒントと計算を継続採点する。
    const panelOpen = row.phases.expand.view?.expanded || expanded === 'pass';
    if (!panelOpen) {
      for (const key of ['base-rate', 'promotion', 'close-and-calculate']) row.phases[key] = { status: 'blocked', error: '任意設定を開けなかったため未測定' };
      await shot('expand-failure');
      return row;
    }
    for (const hint of HINTS) {
      const status = await phase(row, hint.key, async item => {
        const help = page.locator(hint.button);
        const tip = page.locator(hint.tip);
        // スクロール位置由来の偶発差を避け、押す位置を縦中央に寄せる。
        await help.evaluate(node => node.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
        const args = { selectors: [hint.label, hint.button, hint.field], buttonSelector: hint.button };
        item.before = await measure(args);
        assert(item.before.buttonHit, 'ヒントボタンが見切れるか別要素で覆われている');
        await press(help);
        await tip.waitFor({ state: 'visible' });
        await page.waitForFunction(selector => {
          const node = document.querySelector(selector);
          return !!node && !node.hidden && node.getAnimations().every(animation => animation.playState !== 'running' && !animation.pending);
        }, hint.tip);
        item.shown = await measure({ ...args, tooltipSelector: hint.tip });
        if (wide) await shot(hint.key);
        assert.equal(await help.getAttribute('aria-expanded'), 'true');
        assertHorizontal(item.shown);
        assertTooltip(item.shown);
        await page.keyboard.press('Escape');
        await tip.waitFor({ state: 'hidden' });
        assert.equal(await help.getAttribute('aria-expanded'), 'false', 'Escでヒントを閉じられない');
      });
      if (status !== 'pass') await shot(hint.key + '-failure');
      // 片方のヒントが失敗しても、残りの幅・ヒント・計算を独立して診断する。
      await page.keyboard.press('Escape').catch(() => {});
    }
    const status = await phase(row, 'close-and-calculate', async item => {
      await page.locator('#currentStatus').selectOption('1');
      await page.locator('#multiplier').fill('3');
      await press(toggle);
      await page.waitForFunction(selector => document.querySelector(selector)?.getAttribute('aria-expanded') === 'false', TOGGLE);
      item.closed = await measure({ selectors: [TOGGLE, '#calculateButton'] });
      assert(!item.closed.expanded && item.closed.inert && item.closed.hidden === 'true' && item.closed.clip !== 'none',
        '閉じた本文が見えるか操作できる');
      assertHorizontal(item.closed);
      await page.locator('#neededPoints').fill('30');
      await press(page.locator('#calculateButton'));
      await page.waitForFunction(() => document.querySelector('#result')?.classList.contains('has-result') ||
        !!document.querySelector('#result .error-text'));
      item.amount = await page.locator('#result').getAttribute('data-required-yen');
      assert.equal(item.amount, locale.amount, '詳細を閉じたときに特別獲得率3の条件を保持していない');
      item.result = await measure({ selectors: ['#result .result-hero', '#calculateButton'] });
      assertHorizontal(item.result);
    });
    if (wide || status !== 'pass') await shot(status === 'pass' ? 'result' : 'calculation-failure');
    return row;
  } finally {
    if (context) await context.close().catch(err => { row.cleanupError = message(err); });
    row.status = grade(row);
  }
}

async function runCalculatorHintDiagnostics({ browser, baseUrl, blockExternalRequests, artifactDir, concurrency = 2 }) {
  const hostname = new URL(baseUrl).hostname;
  assert(['127.0.0.1', 'localhost', '[::1]'].includes(hostname), '検査は非公開のループバックに限定する');
  if (artifactDir) fs.mkdirSync(artifactDir, { recursive: true });
  const matrix = LOCALES.flatMap(locale => VIEWPORTS.map(viewport => ({ locale, viewport })));
  const rows = new Array(matrix.length);
  await runWithConcurrency(matrix, Math.min(2, Math.max(1, concurrency)), async ({ locale, viewport }, index) => {
    rows[index] = await diagnoseOne(browser, baseUrl, blockExternalRequests, artifactDir, locale, viewport);
  });
  const counts = { pass: 0, fail: 0, blocked: 0 };
  rows.forEach(row => counts[row.status]++);
  return { checkedAt: new Date().toISOString(), diagnosticOnly: true, counts, rows };
}

module.exports = { runCalculatorHintDiagnostics, grade };
