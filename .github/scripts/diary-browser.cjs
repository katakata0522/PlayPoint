'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { runWithConcurrency } = require('./browser-concurrency.cjs');

// 保存せずに年月を離れても下書きが同じ週へ戻り、保存領域には書き込まない。
async function roundTripDraft(page, year, month, field) {
  const before = await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData'));
  const draft = await field.evaluate(el => ({value:el.value, badInput:el.validity.badInput}));
  const picker = page.locator('.weekly-month-picker');
  const wasOpen = await picker.evaluate(el => el.open);
  if (!wasOpen) await picker.locator('summary').click();
  const monthButton = m => page.locator('#monthSelector button[data-month="' + m + '"]');
  const waitView = (y, m) => page.waitForFunction(({y,m}) =>
    Number.parseInt(document.querySelector('#currentYear')?.textContent, 10) === y &&
    document.querySelector('#monthSelector button.active')?.dataset.month === String(m), {y,m});
  const otherMonth = month === 12 ? 1 : month + 1;
  await monthButton(otherMonth).click();
  await waitView(year, otherMonth);
  await page.locator('#nextYearBtn').click();
  await waitView(year + 1, otherMonth);
  await page.locator('#prevYearBtn').click();
  await waitView(year, otherMonth);
  await monthButton(month).click();
  await waitView(year, month);
  if (!wasOpen) await picker.locator('summary').click();
  assert.deepEqual(await field.evaluate(el => ({value:el.value, badInput:el.validity.badInput})), draft);
  assert.equal(await field.isEnabled(), true, '未保存の編集モードを保持する');
  assert.equal(await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')), before, '月・年移動は保存操作ではない');
}

async function verifyInvalidFifthFridayImport(page) {
  const before = await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData'));
  const tools = page.locator('.weekly-tools-details');
  await tools.locator(':scope > summary').click();
  await page.locator('#importDiaryBtn').click();
  const field = page.locator('#diaryBackupData');
  const mixed = JSON.stringify({2027:{2:{1:{points:'20'},5:{points:'137'}}}});
  await field.fill(mixed);
  await page.locator('#confirmImportBtn').click();
  await page.locator('#toast.show.error').waitFor();
  assert.equal(await field.inputValue(), mixed, '失敗した貼付内容を保持する');
  assert.equal(await field.isVisible(), true);
  assert.equal(await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')), before, '正しい週も含めて部分復元しない');
  const toggle = page.locator('#importDiaryBtn');
  await toggle.click();
  await field.waitFor({ state: 'hidden' });
  await toggle.click();
  await field.waitFor({ state: 'visible' });
  assert.equal(await field.inputValue(), mixed, '閉じて開いても修正用の原文を保つ');
  assert.equal(await field.evaluate(el => el === document.activeElement), true);
  assert.equal(await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')), before);
  await tools.locator(':scope > summary').click();
}

// 既存のbrowser-smokeから実行し、日時・遅延読み込み・実際の保存操作をまとめて検証する。
async function verifyDiaryBoundaries(browser, baseUrl, locales, blockExternalRequests, artifactDir) {
  const scenarios = [
    ...locales.map(locale => ({ locale, date: '2026-10-01T12:00:00+09:00', year: 2026, month: 9, week: 4, width: 390 })),
    { locale: locales[0], date: '2026-01-01T12:00:00+09:00', year: 2025, month: 12, week: 4, width: 320 },
    { locale: locales[0], date: '2026-10-02T12:00:00+09:00', year: 2026, month: 10, week: 1, width: 390 },
    { locale: locales[0], date: '2026-10-01T12:00:00+09:00', year: 2026, month: 9, week: 4, width: 768 },
    { locale: locales[0], date: '2026-10-01T12:00:00+09:00', year: 2026, month: 9, week: 4, width: 1440 }
  ];
  const scenarioResults = new Array(scenarios.length);
  await runWithConcurrency(scenarios, process.env.SMOKE_BASE_URL ? 2 : 3, async (scenario, index) => {
    const { locale, date, year, month, week, width } = scenario;
    const context = await browser.newContext({
      locale: locale.locale, timezoneId: 'Asia/Tokyo',
      viewport: { width, height: 900 }, serviceWorkers: 'block'
    });
    try {
      await blockExternalRequests(context, new URL(baseUrl).origin);
      // 装飾が先に起動しても、日記の初回レンダリングで正しい年月を選ぶ。
      await context.route('**/js/diary.js*', async route => {
        await new Promise(resolve => setTimeout(resolve, 250));
        await route.continue();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(10_000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.clock.setFixedTime(new Date(date));
      await page.goto(new URL(locale.path, baseUrl).href, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => (
        (document.documentElement.dataset.playpointReady === 'true' || Boolean(document.querySelector('#tooltip-reverse-status')?.textContent?.trim())) &&
        document.querySelector('#currentStatus')?.options.length >= 2
      ));
      await page.waitForFunction(() => Boolean(document.querySelector('style[data-weekly-reward-ui]')));
      await page.locator('#tab-diary').click();
      await page.waitForFunction(() => Boolean(document.querySelector('#weekInputs .is-weekly-current')));
      assert.match(await page.locator('#currentYear').textContent(), new RegExp(String(year)));
      assert.equal(await page.locator('#monthSelector button.active').getAttribute('data-month'), String(month));
      assert.equal(await page.locator('#selectedMonth').isVisible(), false, '選択月の重複見出しを出さない');
      assert.equal(await page.locator('.weekly-month-section-title').isVisible(), false, '週記録の重複見出しを出さない');
      const current = page.locator('#weekInputs .is-weekly-current');
      const field = current.locator('input[type="number"]');
      assert.equal(await current.locator('.weekly-points-unit').isVisible(), true);
      assert.equal(await current.locator('.weekly-result-share').count(), 0, '記録前に結果共有を出さない');
      const initialStorage = await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData'));
      await field.fill('9999');
      assert.equal(await current.locator('.weekly-large-value-hint').isVisible(), false);
      await field.fill('10000');
      assert.equal(await current.locator('.weekly-large-value-hint').isVisible(), true);
      await field.blur();
      assert.equal(await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')), initialStorage, 'input/blurで勝手に保存しない');
      assert.equal(await current.locator('.diary-save-btn').getAttribute('data-week'), String(week));
      assert.equal(await current.locator('.diary-save-btn').isVisible(), true);
      await current.locator('input[type="number"]').fill('15');
      await current.locator('.diary-save-btn').click();
      await page.waitForFunction(({ year, month, week }) =>
        JSON.parse(localStorage.getItem('hokuhokuDiaryData'))?.[year]?.[month]?.[week]?.points === '15',
      { year, month, week });
      assert.equal(await current.locator('input[type="number"]').isDisabled(), true);
      assert.equal(await current.locator('select').isDisabled(), true);
      assert.equal(await current.locator('.weekly-record-status').isVisible(), true);
      assert.equal(await current.locator('.diary-save-btn').isVisible(), false);
      const share = current.locator('.weekly-result-share');
      assert.equal(await share.isVisible(), true);
      assert.ok(await share.getAttribute('aria-label'), '共有のaccessible name');
      if (locale.key !== 'JP') assert.doesNotMatch(await share.getAttribute('aria-label'), /この週|共有/);
      assert.equal(await current.locator('.weekly-next-reward a').getAttribute('href'), await page.locator('#register-google-cal-btn').getAttribute('href'));
      assert.equal(await current.locator('.weekly-mini-item').count(), 12);
      assert.equal(await current.locator('.weekly-mini-chart .is-current-week-segment').count(), 1);
      const chart = await current.locator('.weekly-mini-chart').getAttribute('aria-label');
      assert.ok(chart && chart.includes('15'), 'グラフの値と読み上げ');
      const saveBeforeEditing = await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData'));
      await current.locator('.weekly-record-edit').click();
      await current.locator('input[type="number"]').fill('20');
      assert.equal(await current.locator('.weekly-record-state').evaluate(el => el.classList.contains('is-dirty')), true);
      assert.equal(await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')), saveBeforeEditing);
      await roundTripDraft(page, year, month, field);
      await current.locator('.diary-save-btn').click();
      await page.waitForFunction(({ year, month, week }) =>
        JSON.parse(localStorage.getItem('hokuhokuDiaryData'))?.[year]?.[month]?.[week]?.points === '20',
      { year, month, week });
      assert.equal(await current.locator('.weekly-record-state').evaluate(el => el.classList.contains('is-dirty')), false);
      assert.equal(await current.locator('.weekly-achievement-milestone').isVisible(), true, '自己最高更新を表示');
      await current.locator('.weekly-record-edit').click();
      await field.fill('18');
      await field.press('Enter');
      await page.waitForFunction(({year,month,week}) => JSON.parse(localStorage.getItem('hokuhokuDiaryData'))?.[year]?.[month]?.[week]?.points === '18', {year,month,week});
      assert.equal(await current.locator('.weekly-achievement-milestone').count(), 0, '最高値未更新で祝わない');
      await current.locator('.weekly-record-edit').click();
      await field.fill('20');
      await current.locator('.diary-save-btn').click();
      await page.waitForFunction(({year,month,week}) => JSON.parse(localStorage.getItem('hokuhokuDiaryData'))?.[year]?.[month]?.[week]?.points === '20', {year,month,week});

      // 現在週を含まない月でも、展開した行に保存ボタンが見える。

      // Native number fields can expose value="" before invalid typing is finished.
      const storedBeforeInvalid = await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData'));
      await current.locator('.weekly-record-edit').click();
      for (const [value, viaEnter] of [['-', false], ['1e', true]]) {
        await page.locator('#toast.show.error').waitFor({ state: 'detached' });
        await field.fill('');
        await field.pressSequentially(value);
        assert.deepEqual(await field.evaluate(input => [input.value, input.validity.badInput]), ['', true]);
        if (width === 768 && value === '-') await roundTripDraft(page, year, month, field);
        if (viaEnter) await field.press('Enter');
        else await current.locator('.diary-save-btn').click();
        await page.locator('#toast.show.error').waitFor({ state: 'attached' });
        assert.equal(await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')), storedBeforeInvalid);
        assert.equal(await field.isEnabled(), true);
      }
      await field.fill('0');
      await field.press('Enter');
      await page.waitForFunction(({ year, month, week }) =>
        JSON.parse(localStorage.getItem('hokuhokuDiaryData'))?.[year]?.[month]?.[week]?.points === '0',
      { year, month, week });
      await current.locator('.weekly-record-edit').click();
      await field.fill('');
      assert.equal(await field.evaluate(input => input.validity.badInput), false);
      await current.locator('.diary-save-btn').click();
      await page.waitForFunction(({ year, month, week }) =>
        !JSON.parse(localStorage.getItem('hokuhokuDiaryData'))?.[year]?.[month]?.[week],
      { year, month, week });
      await field.fill('20');
      await current.locator('.diary-save-btn').click();
      await page.waitForFunction(({ year, month, week }) =>
        JSON.parse(localStorage.getItem('hokuhokuDiaryData'))?.[year]?.[month]?.[week]?.points === '20',
      { year, month, week });

      const otherMonth = month === 11 ? 10 : 11;
      await page.locator('.weekly-month-picker > summary').click();
      await page.locator('#monthSelector button[data-month="' + otherMonth + '"]').click();
      const other = page.locator('#weekInputs .week-row').first();
      await other.locator('.weekly-edit-toggle').waitFor({ state: 'visible' });
      assert.equal(await other.locator('input[type="number"]').isVisible(), false);
      await other.locator('.weekly-edit-toggle').click();
      assert.equal(await other.locator('.diary-save-btn').isVisible(), true);
      await other.locator('input[type="number"]').fill('10');
      await other.locator('.diary-save-btn').click();
      await page.waitForFunction(({ year, otherMonth }) =>
        JSON.parse(localStorage.getItem('hokuhokuDiaryData'))?.[year]?.[otherMonth]?.[1]?.points === '10',
      { year, otherMonth });
      assert.match(await other.locator('.weekly-compact-main').innerText(), /10\s*pt/i);
      assert.match(await page.locator('.weekly-recorded-count').innerText(), /^1\//);
      const saved = await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData'));
      // 負の入力を拒否しても保存済みデータを失わない。
      await other.locator('input[type="number"]').fill('-1');
      await other.locator('.diary-save-btn').click();
      assert.equal(await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')), saved);

      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.querySelector('#currentStatus')?.options.length >= 2);
      await page.locator('#tab-diary').click();
      await page.waitForFunction(() => Boolean(document.querySelector('#weekInputs .is-weekly-current')));
      assert.equal(await page.locator('#weekInputs .is-weekly-current input[type="number"]').inputValue(), '20');
      assert.equal(await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')), saved);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (locale.key === 'JP' && width === 768) {
        await verifyInvalidFifthFridayImport(page);
        const previous = page.locator('#week' + week + '_points');
        const draft = page.locator('#week1_points');
        await draft.locator('xpath=ancestor::div[contains(@class,"week-row")]').locator('.weekly-edit-toggle').click();
        await draft.fill('37');
        await page.clock.setFixedTime(new Date('2026-10-02T12:00:00+09:00'));
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        await page.waitForFunction(id => !document.getElementById(id).disabled, 'week' + week + '_points');
        assert.equal(await draft.inputValue(), '37');
        assert.equal(await draft.evaluate(el => el === document.activeElement), true, '別行で入力中のフォーカスを奪わない');
        assert.equal(await page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')), saved);
        await previous.fill('21');
        await page.locator('.diary-save-btn[data-week="' + week + '"]').click();
        await page.waitForFunction(({year,month,week}) =>
          JSON.parse(localStorage.getItem('hokuhokuDiaryData'))?.[year]?.[month]?.[week]?.points === '21', {year,month,week});
        assert.equal(await draft.inputValue(), '37');
      }
      assert.deepEqual(errors, []);
      if (artifactDir && locale.key === 'JP') {
        fs.mkdirSync(artifactDir, { recursive: true });
        await page.screenshot({ path: path.join(artifactDir, 'diary-' + date.slice(0, 10) + '-' + width + '.png'), fullPage: true });
      }
      scenarioResults[index] = { locale: locale.key, date, width, currentWeek: { year, month, week }, draftMonthYearRoundTrip: true, invalidFifthFridayVerified: locale.key === 'JP' && width === 768, saveEditReload: true, otherMonthSave: true, invalidInputPreserved: true, nativeBadInputPreserved: true };
    } catch (error) {
      error.message = locale.key + '/' + date + '/' + width + ': ' + error.message;
      if (artifactDir) {
        fs.mkdirSync(artifactDir, { recursive: true });
        const failed = context.pages()[0];
        if (failed) await failed.screenshot({ path: path.join(artifactDir, 'diary-failed-' + locale.key + '-' + width + '.png'), fullPage: true }).catch(() => {});
        fs.writeFileSync(path.join(artifactDir, 'diary-failure.json'), JSON.stringify({ scenario, message: error.message, stack: error.stack }, null, 2));
      }
      throw error;
    } finally {
      await context.close();
    }
  });
  const results = [...scenarioResults.filter(Boolean)];
  // 5週ある月で既存記録を実描画し、二つのグラフの積み上げと色を確認する。
  const chartContext = await browser.newContext({ locale: 'ja-JP', timezoneId: 'Asia/Tokyo', viewport: { width: 320, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  try {
    await blockExternalRequests(chartContext, new URL(baseUrl).origin);
    await chartContext.addInitScript(() => localStorage.setItem('hokuhokuDiaryData', JSON.stringify({2026:{10:{1:{points:'1',prize:''},2:{points:'2',prize:''},3:{points:'3',prize:''},4:{points:'4',prize:''}}}})));
    const page = await chartContext.newPage();
    await page.clock.setFixedTime(new Date('2026-10-30T12:00:00+09:00'));
    await page.goto(new URL('',baseUrl).href,{waitUntil:'load'});
    await page.waitForFunction(()=>document.querySelector('#currentStatus')?.options.length>1);
    // 他の日記ケースと同様に、遅延読み込みの装飾が起動してから操作する。
    await page.waitForFunction(()=>Boolean(document.querySelector('style[data-weekly-reward-ui]')));
    await page.locator('#tab-diary').click();
    const row=page.locator('#weekInputs .is-weekly-current');
    await row.locator('input[type="number"]').fill('50');
    await row.locator('.diary-save-btn').click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('hokuhokuDiaryData'))?.[2026]?.[10]?.[5]?.points==='50');
    await row.locator('.weekly-achievement-panel').waitFor({state:'visible'});
    const colors=['rgb(66, 133, 244)','rgb(234, 67, 53)','rgb(251, 188, 4)','rgb(52, 168, 83)','rgb(138, 180, 248)'];
    const mini=await row.locator('.weekly-mini-item.is-current-month .weekly-week-segment').evaluateAll(nodes=>nodes.map(el=>({color:getComputedStyle(el).backgroundColor,grow:Number(getComputedStyle(el).flexGrow),animation:getComputedStyle(el).animationName,visible:el.getBoundingClientRect().height>0})));
    assert.deepEqual(mini.map(s=>s.color),colors);
    assert.deepEqual(mini.map(s=>s.grow),[1,2,3,4,50]);
    assert.ok(mini.every(s=>s.animation==='none'&&s.visible),'reduced-motion下のグラフ');
    await page.locator('.diary-year-chart-section').evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});
    const annual=await page.locator('.diary-chart-stack .diary-week-segment').evaluateAll(nodes=>nodes.map(el=>({color:getComputedStyle(el).backgroundColor,grow:Number(getComputedStyle(el).flexGrow)})));
    assert.deepEqual(annual.map(s=>s.color),colors);
    assert.deepEqual(annual.map(s=>s.grow),[1,2,3,4,50]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    results.push({locale:'JP',date:'2026-10-30',width:320,miniAnnualFiveWeekStack:true,reducedMotion:true});
  } finally {await chartContext.close();}
  if (new URL(baseUrl).hostname === '127.0.0.1') {
    results.push(...await verifyDiaryTwoTabs(browser, baseUrl, blockExternalRequests));
    results.push(...await verifySimultaneousDiaryWrites(browser, baseUrl, blockExternalRequests));
  }
  return { passed: true, scenarios: results };
}


// 共有ストレージを持つ2タブでだけ起きる上書き・削除。公開先には実行しない。
async function verifyDiaryTwoTabs(browser, baseUrl, blockExternalRequests) {
  const scenarios = [
    { width:390, initial:'42', latest:'60', draft:'75', viaEnter:false },
    { width:320, initial:'42', latest:'60', draft:'', viaEnter:true },
    { width:1440, initial:null, latest:'42', draft:'75', viaEnter:false }
  ];
  const results = [];
  for (const { width, initial, latest, draft, viaEnter } of scenarios) {
    const context = await browser.newContext({ locale:'ja-JP', timezoneId:'Asia/Tokyo',
      viewport:{ width, height:900 }, serviceWorkers:'block' });
    try {
      await blockExternalRequests(context, new URL(baseUrl).origin);
      const open = async () => {
        const page = await context.newPage();
        page.setDefaultTimeout(10_000);
        await page.clock.setFixedTime(new Date('2026-10-02T12:00:00+09:00'));
        await page.goto(new URL('/', baseUrl).href, { waitUntil:'domcontentloaded' });
        await page.waitForFunction(() => document.querySelector('#currentStatus')?.options.length >= 2
          && Boolean(document.querySelector('style[data-weekly-reward-ui]')));
        await page.locator('#tab-diary').click();
        const row = page.locator('#weekInputs .is-weekly-current');
        await row.locator('.weekly-current-label').waitFor();
        const save = row.locator('.diary-save-btn');
        assert.equal(await save.getAttribute('data-week'), '1');
        return { page, row, field:row.locator('input[type="number"]'), save };
      };
      const load = ({ page }) => page.evaluate(() => localStorage.getItem('hokuhokuDiaryData'));
      const type = async (tab, points) => {
        if (await tab.field.isDisabled()) await tab.row.locator('.weekly-record-edit').click();
        await tab.field.fill(points);
      };
      const save = async tab => {
        await tab.page.locator('#toast.show').waitFor({ state:'hidden' });
        await tab.save.click();
        await tab.page.locator('#toast.show:not(.error)').waitFor();
      };

      const stale = await open();
      if (initial !== null) {
        await type(stale, initial);
        await save(stale);
      }
      const current = await open();
      await type(stale, draft);
      await type(current, latest);
      await save(current);
      const latestRaw = await load(current);
      assert.equal(JSON.parse(latestRaw)?.[2026]?.[10]?.[1]?.points, latest);
      assert.equal(await load(stale), latestRaw, '2タブで同じ保存域を使用する');
      // 月・年移動で、競合比較用の保存時点が最新記録にすり替わらない。
      await roundTripDraft(stale.page, 2026, 10, stale.field);
      await stale.page.locator('#toast.show').waitFor({ state:'hidden' });
      await stale.page.evaluate(() => {
        window.__diaryTestSaved = false;
        document.addEventListener('playpoint:diary-saved', () => { window.__diaryTestSaved = true; });
      });
      if (viaEnter) await stale.field.press('Enter');
      else await stale.save.click();
      await stale.page.locator('#toast.show').waitFor();
      assert.equal(await load(current), latestRaw, '古いタブから同じ週を上書き・削除しない');
      assert.equal(await stale.page.locator('#toast.show.error').isVisible(), true);
      assert.equal(await stale.field.inputValue(), draft, '入力途中の内容を保持する');
      assert.equal(await stale.field.isEnabled(), true);
      assert.equal(await stale.page.evaluate(() => window.__diaryTestSaved), false);
      results.push({ locale:'JP', width, staleSameWeekProtected:true, viaEnter, initiallyEmpty:initial===null });
    } catch (error) {
      error.message = 'JP two tabs / ' + width + 'px: ' + error.message;
      throw error;
    } finally {
      await context.close();
    }
  }
  return results;
}

// 2つの本物の保存操作を同じロックの待ち行列にそろえ、先着順と実際の保存先を確かめる。
// PlaywrightのwaitForFunctionにasync述語を渡さず、query()の解決した状態を待つ。
async function verifySimultaneousDiaryWrites(browser, baseUrl, blockExternalRequests) {
  const results = [];
  const lockName = 'playpoint-storage-write-v1:hokuhokuDiaryData';
  for (const sameWeek of [false, true]) {
    const context = await browser.newContext({locale:'ja-JP', timezoneId:'Asia/Tokyo', viewport:{width:390,height:844}, serviceWorkers:'block'});
    try {
      await blockExternalRequests(context, new URL(baseUrl).origin);
      const tabs = [];
      for (const [index, value] of ['11', '22'].entries()) {
        const page = await context.newPage();
        page.setDefaultTimeout(10_000);
        const date = !sameWeek && index === 1 ? '2026-10-09' : '2026-10-02';
        await page.clock.setFixedTime(new Date(date + 'T12:00:00+09:00'));
        await page.goto(baseUrl, {waitUntil:'domcontentloaded'});
        await page.waitForFunction(() => document.querySelector('#currentStatus')?.options.length >= 2
          && Boolean(document.querySelector('style[data-weekly-reward-ui]')));
        await page.locator('#tab-diary').click();
        const row = page.locator('#weekInputs .is-weekly-current');
        const field = row.locator('input[type="number"]');
        await field.fill(value);
        tabs.push({page, field, save:row.locator('.diary-save-btn')});
      }
      const [first, second] = tabs;
      await first.page.evaluate(name => new Promise(resolve => {
        window.__diaryTestLock = navigator.locks.request(name, () => new Promise(release => {
          window.__releaseDiaryTestLock = release;
          resolve();
        }));
      }), lockName);
      try {
        for (const [index, tab] of tabs.entries()) {
          await tab.save.click();
          const end = Date.now() + 5000;
          let pending = 0;
          do {
            pending = await tab.page.evaluate(async name =>
              (await navigator.locks.query()).pending.filter(entry => entry.name === name).length, lockName);
            if (pending === index + 1) break;
            await new Promise(resolve => setTimeout(resolve, 30));
          } while (Date.now() < end);
          assert.equal(pending,index+1,'保存要求は書き込み前に共通ロックで待機する');
        }
        assert.equal(await first.page.evaluate(() => localStorage.getItem('hokuhokuDiaryData')),null);
      } finally {
        await first.page.evaluate(() => { window.__releaseDiaryTestLock(); return window.__diaryTestLock; });
      }
      await first.page.locator('#toast.show:not(.error)').waitFor();
      await second.page.locator(sameWeek ? '#toast.show.error' : '#toast.show:not(.error)').waitFor();
      const month = await second.page.evaluate(() => JSON.parse(localStorage.getItem('hokuhokuDiaryData'))[2026][10]);
      assert.equal(month[1].points,'11');
      if (sameWeek) {
        assert.equal(await second.field.inputValue(),'22');
        assert.equal(await second.field.isEnabled(),true,'競合したタブは下書きの編集を続けられる');
      } else assert.equal(month[2].points,'22');
      results.push({locale:'JP',width:390,concurrentDiarySaves:true,sameWeek,storedWeeks:Object.keys(month).length});
    } finally { await context.close(); }
  }
  return results;
}

module.exports = { verifyDiaryBoundaries };
