'use strict';

import { STATE, ANALYTICS } from './config.js';

import { canPromptInstall, promptCurrentInstall } from './home-screen-install.js';

function getInstallCopy() {
    const copy = {
        JP: {
            title: '次の金曜も、リワードを記録しよう',
            body: '計算機をアプリにすると、次はホーム画面の電卓アイコンから開けます。',
            button: '計算機をアプリにする'
        },
        US: {
            title: 'Open your diary faster next time',
            body: 'Add this tool to your device for quicker weekly entries.',
            button: 'Install app'
        },
        KR: {
            title: '다음 일지를 더 빠르게 열 수 있어요',
            body: '이 도구를 기기에 추가하면 매주 기록을 빠르게 시작할 수 있습니다.',
            button: '앱 설치'
        },
        TW: {
            title: '下次更快開啟日記',
            body: '將此工具加到裝置，即可更快開始每週記錄。',
            button: '安裝應用程式'
        }
    };
    const region = STATE.currentRegion === 'HK' ? 'TW'
        : STATE.currentRegion === 'IN' ? 'US'
            : STATE.currentRegion;
    return copy[region] || copy.JP;
}

function showInstallPromptAfterDiarySave() {
    if (!canPromptInstall() || !STATE.dom.diaryMode) return;
    if (document.getElementById('pwa-install-card')) return;

    const copy = getInstallCopy();
    const card = document.createElement('aside');
    card.id = 'pwa-install-card';
    card.className = 'pwa-install-card';

    const text = document.createElement('div');
    const title = document.createElement('strong');
    const body = document.createElement('p');
    const button = document.createElement('button');
    title.textContent = copy.title;
    body.textContent = copy.body;
    button.type = 'button';
    button.textContent = copy.button;
    text.append(title, body);
    card.append(text, button);
    STATE.dom.diaryMode.appendChild(card);

    button.addEventListener('click', async () => {
        card.remove();
        if (await promptCurrentInstall() === 'accepted') {
            ANALYTICS.track('pwa_install_accepted', {
                region: STATE.currentRegion,
                install_surface: 'after_diary_save'
            });
        }
    }, { once: true });
}

export function initPwaInstallPrompt() {
    document.addEventListener('playpoint:diary-saved', showInstallPromptAfterDiarySave);
}