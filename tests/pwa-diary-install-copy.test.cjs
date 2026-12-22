'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/pwa-install.js'), 'utf8')
    .replace(/^import .*;\r?\n/gm, '')
    .replace(/export function initPwaInstallPrompt/, 'function initPwaInstallPrompt');
const expected = {
    "JP": {
        "title": "次の金曜も、リワードを記録しよう",
        "body": "計算機をアプリにすると、次はホーム画面の電卓アイコンから開けます。",
        "button": "計算機をアプリにする"
    },
    "US": {
        "title": "Open your diary faster next time",
        "body": "Add this tool to your device for quicker weekly entries.",
        "button": "Install app"
    },
    "KR": {
        "title": "다음 일지를 더 빠르게 열 수 있어요",
        "body": "이 도구를 기기에 추가하면 매주 기록을 빠르게 시작할 수 있습니다.",
        "button": "앱 설치"
    },
    "TW": {
        "title": "下次更快開啟日記",
        "body": "將此工具加到裝置，即可更快開始每週記錄。",
        "button": "安裝應用程式"
    },
    "HK": {
        "title": "下次更快開啟日記",
        "body": "將此工具加到裝置，即可更快開始每週記錄。",
        "button": "安裝應用程式"
    },
    "IN": {
        "title": "Open your diary faster next time",
        "body": "Add this tool to your device for quicker weekly entries.",
        "button": "Install app"
    }
};

function createElement(tag) {
    return {
        tag, children: [], textContent: '', handlers: {}, removed: false,
        append(...nodes) { this.children.push(...nodes); },
        appendChild(node) { this.children.push(node); },
        addEventListener(name, handler) { this.handlers[name] = handler; },
        remove() { this.removed = true; }
    };
}

async function scenario(region, available, outcome) {
    const parent = createElement('diary');
    const events = [];
    const document = {
        handlers: {},
        createElement,
        getElementById(id) {
            return parent.children.find(node => node.id === id && !node.removed);
        },
        addEventListener(name, handler) { this.handlers[name] = handler; }
    };
    vm.runInNewContext(source + '\ninitPwaInstallPrompt();', {
        STATE: { currentRegion: region, dom: { diaryMode: parent } },
        ANALYTICS: { track(name, params) { events.push({name, ...params}); } },
        canPromptInstall: () => available,
        promptCurrentInstall: async () => outcome,
        document
    });
    document.handlers['playpoint:diary-saved']();
    document.handlers['playpoint:diary-saved']();
    assert.equal(parent.children.length, Number(available));
    if (!available) {
        assert.equal(events.length, 0);
        return;
    }
    const card = parent.children[0];
    const [text, button] = card.children;
    assert.equal(card.id, 'pwa-install-card');
    assert.equal(card.className, 'pwa-install-card');
    assert.equal(button.type, 'button');
    assert.deepEqual({
        title: text.children[0].textContent,
        body: text.children[1].textContent,
        button: button.textContent
    }, expected[region] || expected.JP);
    await button.handlers.click();
    assert.equal(card.removed, true);
    if (outcome === 'accepted') {
        assert.equal(events.length, 1);
        assert.equal(events[0].name, 'pwa_install_accepted');
        assert.equal(events[0].region, region);
        assert.equal(events[0].install_surface, 'after_diary_save');
        assert.deepEqual(Object.keys(events[0]).sort(), ['install_surface','name','region']);
    } else assert.equal(events.length, 0);
}

for (const region of Object.keys(expected)) {
    for (const [available, outcome] of [[true,'accepted'], [true,'dismissed'], [true,'unavailable'], [false,'accepted']]) {
        test(`PWA diary install copy ${region} ${available ? outcome : 'no offer'}`, () => scenario(region, available, outcome));
    }
}
test('PWA unsupported region retains Japanese fallback', () => scenario('UNKNOWN', true, 'dismissed'));
