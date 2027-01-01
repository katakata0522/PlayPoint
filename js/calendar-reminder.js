'use strict';

import { CONFIGS, STATE, ANALYTICS, getNextFridayCalendarWindow, getWeeklyGoogleCalendarUrl } from './config.js';

export function bindCalendarReminderEvents() {
    if (STATE.dom.downloadIcalBtn) {
        STATE.dom.downloadIcalBtn.addEventListener('click', () => downloadICS());
    }
    if (STATE.dom.registerGoogleCalBtn) {
        const button = STATE.dom.registerGoogleCalBtn;
        // 長時間開いた画面でも、操作時点からの次回予定を既存の同じルールで生成する。
        const refreshLink = () => { button.href = getWeeklyGoogleCalendarUrl(STATE.currentRegion, CONFIGS[STATE.currentRegion].uiText); };
        button.addEventListener('focus', refreshLink);
        button.addEventListener('pointerdown', refreshLink);
        button.addEventListener('click', () => {
            refreshLink();
            ANALYTICS.track('calendar_reminder_added', {
                region: STATE.currentRegion,
                calendar_type: 'google'
            });
        });
    }
}

function escapeCalendarText(value) {
    return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function foldCalendarLine(line) {
    const encoder = new TextEncoder();
    let output = '', part = '', bytes = 0;
    for (const char of line) {
        const size = encoder.encode(char).length;
        if (bytes + size > 75) {
            output += part + '\r\n';
            part = ' ';
            bytes = 1;
        }
        part += char;
        bytes += size;
    }
    return output + part;
}

// ICSファイルのダウンロードロジック
export function downloadICS() {
    const config = CONFIGS[STATE.currentRegion];
    const texts = config.uiText;
    const summary = escapeCalendarText(texts.calSubject);
    const description = escapeCalendarText(texts.calDetails);

    const now = new Date();
    const calendarWindow = getNextFridayCalendarWindow(STATE.currentRegion === 'US', now);
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

    const icsLines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//PlayPoint//NONSGML Calendar//EN',
        'BEGIN:VEVENT',
        `UID:weekly-reward-${STATE.currentRegion}-${calendarWindow.start}@playpoint-sim.com`,
        `DTSTAMP:${stamp}`,
        `SUMMARY:${summary}`,
        `DESCRIPTION:${description}`,
        `DTSTART:${calendarWindow.start}`,
        `DTEND:${calendarWindow.end}`,
        'RRULE:FREQ=WEEKLY;BYDAY=FR',
        'SEQUENCE:0',
        'STATUS:CONFIRMED',
        'TRANSP:TRANSPARENT',
        'END:VEVENT',
        'END:VCALENDAR'
    ];
    const icsString = icsLines.map(foldCalendarLine).join('\r\n') + '\r\n';
    const blob = new Blob([icsString], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = texts.icsFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    ANALYTICS.track('calendar_reminder_added', {
        region: STATE.currentRegion,
        calendar_type: 'ical'
    });
}
