'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { SCHEDULES, nextDate, createCalendar } = require('../js/reader-calendar.js');

test('確認日は日本時間の日付を使い、曜日・月末・年末をまたいでも次の該当日になる', () => {
  const next = (id, date) => nextDate(SCHEDULES[id], new Date(date)).toISOString().slice(0, 10);
  assert.equal(next('weekly', '2026-10-08T15:00:00Z'), '2026-10-09');
  assert.equal(next('weekly', '2026-10-09T15:00:00Z'), '2026-10-16');
  assert.equal(next('ticket', '2026-10-05T12:00:00Z'), '2026-10-06');
  assert.equal(next('pass', '2026-12-31T15:00:00Z'), '2027-01-07');
  assert.equal(next('monthly', '2026-12-31T14:59:00Z'), '2027-01-01');
  assert.equal(next('monthly', '2026-12-31T15:00:00Z'), '2027-01-01');
  assert.equal(next('monthly', '2028-02-28T15:00:00Z'), '2028-03-01');
});
test('選択した確認日だけを有限回の終日予定として書き出し、未選択では作成しない', () => {
  assert.throws(() => createCalendar([]), /選んで/);
  assert.throws(() => createCalendar(['invalid']), /選んで/);
  const data = createCalendar(['weekly', 'monthly', 'weekly', 'invalid'], new Date('2026-10-05T00:00:00Z'));
  const unfolded = data.replace(/\r\n /g, '');
  assert.equal((data.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.match(unfolded, /DTSTART;VALUE=DATE:20261009\r\nDTEND;VALUE=DATE:20261010/);
  assert.match(unfolded, /FREQ=MONTHLY;BYMONTHDAY=1;COUNT=3/);
  assert.match(unfolded, /FREQ=WEEKLY;BYDAY=FR;COUNT=3/);
  assert.match(unfolded, /提供・終了日時は実際の表示で確認/);
  assert.doesNotMatch(data, /VALARM|ATTENDEE|ORGANIZER|FREQ=DAILY/);
  assert.ok(data.split('\r\n').every(line => Buffer.byteLength(line, 'utf8') <= 75));
  assert.equal(data.replaceAll('\r\n', '').includes('\n'), false);
});


test('weekly diary exports compliant calendar events while keeping existing schedules and text', () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
  const { PP_REGION_CONFIGS: CONFIGS, getNextFridayCalendarWindow } = require('./helpers/playpoint-calculator-test-context.cjs').loadCalculatorContext();
  const source = fs.readFileSync(path.join(__dirname, '../js/calendar-reminder.js'), 'utf8')
    .replace(/^import .*;\s*$/gm, '').replace(/^export\s+/gm, '');
  const dates = ['2026-12-24T23:59:00Z','2026-12-25T00:59:59Z','2026-12-25T01:00:00Z','2026-12-25T13:59:59Z','2026-12-25T14:00:00Z','2026-12-31T23:59:00Z','2027-01-01T00:00:00Z','2028-02-29T23:59:00Z'];
  const decode = value => value.replace(/\\([nN,;\\])/g, (_, c) => c === 'n' || c === 'N' ? '\n' : c);
  for (const region of ['JP','US','KR','TW']) for (const date of dates) {
    let raw, filename, clickCount = 0, event, type;
    const texts = CONFIGS[region].uiText, now = new Date(date);
    const FixedDate = class extends Date { constructor(...args) { super(...(args.length ? args : [now.getTime()])); } };
    const c = { CONFIGS, STATE: { currentRegion: region }, ANALYTICS: { track(name, fields) { event = [name, fields.region, fields.calendar_type]; } },
      getNextFridayCalendarWindow, Date: FixedDate, TextEncoder,
      Blob: class { constructor(parts, options) { raw = parts.join(''); type = options.type; } },
      URL: { createObjectURL() { return 'blob:synthetic'; }, revokeObjectURL() {} },
      document: { createElement() { return { click() { filename = this.download; clickCount++; } }; }, body: { appendChild(){}, removeChild(){} } } };
    vm.runInNewContext(source + '\ndownloadICS();', c);
    const window = getNextFridayCalendarWindow(region === 'US', now);
    const fields = Object.fromEntries(raw.replace(/\r\n[ \t]/g, '').split('\r\n').filter(line => line.includes(':')).map(line => [line.slice(0,line.indexOf(':')),line.slice(line.indexOf(':')+1)]));
    assert.equal(fields.UID, 'weekly-reward-' + region + '-' + window.start + '@playpoint-sim.com');
    assert.equal(fields.DTSTAMP, now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z'));
    assert.equal(fields.DTSTART, window.start);assert.equal(fields.DTEND, window.end);
    assert.equal(fields.RRULE,'FREQ=WEEKLY;BYDAY=FR');assert.equal(fields.STATUS,'CONFIRMED');
    assert.equal(decode(fields.SUMMARY), texts.calSubject);assert.equal(decode(fields.DESCRIPTION), texts.calDetails);
    assert.ok(raw.endsWith('\r\n'));assert.ok(raw.split('\r\n').every(line => Buffer.byteLength(line,'utf8') <= 75));
    assert.equal(filename, texts.icsFilename); assert.equal(type,'text/calendar;charset=utf-8');assert.equal(clickCount,1);
    assert.deepEqual(event,['calendar_reminder_added',region,'ical']);
  }
});

test('Google Calendar link follows the next Friday at interaction time across New Year without changing recurrence or analytics', () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
  const { loadCalculatorContext, loadConfigs } = require('./helpers/playpoint-calculator-test-context.cjs');
  const { getNextFridayCalendarWindow, getWeeklyGoogleCalendarUrl } = loadCalculatorContext();
  const CONFIGS = loadConfigs(true);
  const source = fs.readFileSync(path.join(__dirname, '../js/calendar-reminder.js'), 'utf8')
    .replace(/^import .*;\s*$/gm, '').replace(/^export\s+/gm, '');
  for (const region of ['JP','US','KR','TW','HK','IN']) {
    const hour = region === 'US' ? '14' : '01';
    let now = new Date('2026-12-24T23:59:00Z');
    const DateAtInteraction = class extends Date { constructor(...args) { super(...(args.length ? args : [now.getTime()])); } };
    const texts = CONFIGS[region].uiText, handlers = {}, tracked = [];
    const original = getNextFridayCalendarWindow(region === 'US', now);
    const button = {href: 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(texts.calSubject)
      + '&dates=' + original.start + '/' + original.end + '&recur=RRULE:FREQ=WEEKLY;BYDAY=FR&details=' + encodeURIComponent(texts.calDetails),
      addEventListener: (event, callback) => { handlers[event] = callback; }};
    assert.equal(getWeeklyGoogleCalendarUrl(region, texts, now),button.href);
    const context = { CONFIGS, STATE: {currentRegion: region, dom: {registerGoogleCalBtn:button}},
      ANALYTICS: {track: (name,payload)=>tracked.push([name,payload.region,payload.calendar_type])},
      getNextFridayCalendarWindow, getWeeklyGoogleCalendarUrl: (region, texts) => getWeeklyGoogleCalendarUrl(region, texts, now), Date: DateAtInteraction, encodeURIComponent };
    vm.runInNewContext(source + '\nbindCalendarReminderEvents();',context);
    const assertUrl = () => {
      const url = new URL(button.href), expected = getNextFridayCalendarWindow(region === 'US', now);
      assert.equal(url.origin,'https://calendar.google.com');
      assert.equal(url.pathname,'/calendar/render');
      assert.equal(url.searchParams.get('dates'),expected.start + '/' + expected.end);
      assert.equal(url.searchParams.get('text'),texts.calSubject);
      assert.equal(url.searchParams.get('details'),texts.calDetails);
      assert.equal(url.searchParams.get('recur'),'RRULE:FREQ=WEEKLY;BYDAY=FR');
    };
    now = new Date('2027-01-01T' + hour + ':00:00Z');
    handlers.click();
    assertUrl();
    assert.deepEqual(tracked,[['calendar_reminder_added',region,'google']]);
    now = new Date('2027-01-08T' + hour + ':00:00Z');
    handlers.focus();
    assertUrl();
    now = new Date('2027-01-15T' + hour + ':00:00Z');
    handlers.pointerdown();
    assertUrl();
    assert.deepEqual(tracked,[['calendar_reminder_added',region,'google']]);
  }
});
