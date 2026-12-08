'use strict';

// 日記とホーム画面追加の案内で、1回だけ使えるイベントを共有する。
let deferredPrompt = null;
let prompting = false;
let installed = false;
const panel = document.getElementById('install-app');
const button = panel?.querySelector('[data-install-current]');
const status = panel?.querySelector('[data-install-status]');
const help = panel?.querySelector('[data-install-help]');

export function canPromptInstall() {
    return !installed && !prompting && Boolean(deferredPrompt || (panel && typeof navigator.install === 'function'));
}

function updateButton() {
    if (!button) return;
    const offer = canPromptInstall();
    if (button.hidden && offer && !help.contains(document.activeElement)) help.open = false;
    if (!offer && !prompting && !installed) help.open = true;
    button.hidden = !prompting && !offer;
    button.disabled = prompting;
}

export async function promptCurrentInstall() {
    if (!canPromptInstall()) return 'unavailable';
    const event = deferredPrompt;
    deferredPrompt = null;
    prompting = true;
    updateButton();
    try {
        if (panel && typeof navigator.install === 'function') {
            await navigator.install();
        } else {
            await event.prompt();
            const { outcome } = await event.userChoice;
            if (outcome !== 'accepted') return 'dismissed';
        }
        installed = true;
        return 'accepted';
    } catch (error) {
        return error.name === 'AbortError' ? 'dismissed' : 'unavailable';
    } finally {
        prompting = false;
        updateButton();
    }
}

window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    updateButton();
});

window.addEventListener('appinstalled', () => {
    installed = true;
    deferredPrompt = null;
    updateButton();
    document.getElementById('pwa-install-card')?.remove();
    if (status) {
        status.textContent = '次からは、アプリのアイコンで開けます。';
        help.hidden = true;
    }
});

if (panel) {
    const openFromLink = () => {
        if (location.hash !== '#install-app') return;
        document.querySelector('#guide-menu[open]')?.close();
        panel.dataset.open = '';
        // Safariが現在のURLを保存しても、次回は案内を閉じたトップから開く。
        history.replaceState(history.state, '', location.pathname + location.search);
        panel.focus({ preventScroll: true });
        panel.scrollIntoView({ block: 'center' });
    };
    openFromLink();
    window.addEventListener('hashchange', openFromLink);
    window.addEventListener('pagehide', () => { delete panel.dataset.open; });

    updateButton();
    button.addEventListener('click', async () => {
        const result = await promptCurrentInstall();
        if (result === 'accepted') {
            status.textContent = '次からは、アプリのアイコンで開けます。';
            help.hidden = true;
        } else if (result === 'dismissed') {
            status.textContent = 'また好きなときにアプリにできます。';
        } else {
            status.textContent = 'お使いのブラウザの手順を下でご覧ください。';
            help.open = true;
        }
        status.focus({ preventScroll: true });
    });
}

