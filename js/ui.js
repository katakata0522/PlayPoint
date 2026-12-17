'use strict';

import { CONFIGS, STATE, CONSTANTS, getNextFridayCalendarWindow } from './config.js';

const HTML_TEXT_KEYS = new Set(['siteDescription', 'warningRate', 'guestNotice']);
const LOCALIZED_PAGE_PREFIXES = ['/en/', '/ko/', '/tw/', '/hk/', '/in/'];
const TAB_NAVIGATION_KEYS = new Set(['ArrowRight', 'ArrowLeft', 'Home', 'End']);
const HOME_EXPERIENCE_SCROLL_THRESHOLD = 320;
let homeExperiencePromise = null;
let homeExperienceScrollBound = false;

function loadHomeExperience() {
    if (!homeExperiencePromise) {
        homeExperiencePromise = import('/js/home-experience.js?v=e612b103ca').catch((error) => {
            homeExperiencePromise = null;
            throw error;
        });
    }
    return homeExperiencePromise;
}

// モバイルはラベル基準。広い画面では計算欄基準のヒントが画面から外れる場合だけ補正する。
let stopRateHintTracking = null;
function trackRateHint(btn, tooltip) {
    if (tooltip.id !== 'tooltip-base-rate' && tooltip.id !== 'tooltip-multiplier') return;
    const place = () => {
        tooltip.style.top = '';
        if (window.matchMedia('(max-width: 760px)').matches) return;
        const parent = tooltip.offsetParent;
        if (!parent) return;
        // 表示中のアニメーションの transform に影響されない寸法を使う。
        const origin = parent.getBoundingClientRect().top + parent.clientTop - parent.scrollTop;
        const top = origin + tooltip.offsetTop;
        const height = tooltip.offsetHeight;
        const viewport = document.documentElement.clientHeight;
        if (top >= 0 && top + height <= viewport) return;
        const button = btn.getBoundingClientRect();
        const below = button.bottom + 4;
        const above = button.top - 4 - height;
        const target = below + height <= viewport - 4 ? below : Math.max(4, Math.min(above, viewport - 4 - height));
        tooltip.style.top = `${target - origin}px`;
    };
    place();
    window.addEventListener('resize', place);
    stopRateHintTracking = () => {
        window.removeEventListener('resize', place);
        tooltip.style.top = '';
    };
}

function resetMainDescription() {
    const description = document.getElementById('site-description');
    const value = CONFIGS[STATE.currentRegion]?.uiText?.siteDescription;
    if (!description || !value) return;
    description.innerHTML = value;
}

function syncHomeExperience(mode) {
    if (mode === CONSTANTS.MODE_MAIN && !homeExperiencePromise) {
        resetMainDescription();
        return;
    }
    void loadHomeExperience()
        .then((module) => module.renderHomeExperience(mode, STATE.currentRegion))
        .catch((error) => console.warn('Home experience enhancement failed:', error));
}

function bindLazyHomeExperience() {
    if (homeExperienceScrollBound || typeof window.addEventListener !== 'function') return;
    homeExperienceScrollBound = true;
    const loadAfterScroll = () => {
        if (window.scrollY < HOME_EXPERIENCE_SCROLL_THRESHOLD) return;
        window.removeEventListener('scroll', loadAfterScroll);
        void loadHomeExperience()
            .then((module) => module.renderHomeExperience(UI.activeMode || CONSTANTS.MODE_MAIN, STATE.currentRegion))
            .catch((error) => console.warn('Home experience enhancement failed:', error));
    };
    window.addEventListener('scroll', loadAfterScroll, { passive: true });
    loadAfterScroll();
}
const UNEXPECTED_ERROR_MESSAGES = Object.freeze({
    ja: '予期せぬエラーが発生しました。ページをリロードしてみてください。',
    en: 'An unexpected error occurred. Please try reloading the page.',
    ko: '예기치 않은 오류가 발생했습니다. 페이지를 새로고침해 주세요.',
    'zh-tw': '發生未預期的錯誤。請嘗試重新載入頁面。'
});

function getUnexpectedErrorMessage() {
    const lang = typeof document !== 'undefined'
        ? String(document.documentElement?.lang || '').toLowerCase()
        : '';
    if (lang.startsWith('zh')) return UNEXPECTED_ERROR_MESSAGES['zh-tw'];
    const primaryLang = lang.split('-')[0];
    return UNEXPECTED_ERROR_MESSAGES[primaryLang] || UNEXPECTED_ERROR_MESSAGES.ja;
}

function isLocalizedSubdirectory(pathname) {
    return LOCALIZED_PAGE_PREFIXES.some(prefix => pathname.includes(prefix));
}

function updateLocalizedLink(element, value, isSubDir) {
    element.textContent = value.text;
    if (!value.href) return;

    const rawHref = value.href;
    const isAbsolute = rawHref.startsWith('http') || rawHref.startsWith('/') || rawHref.startsWith('../');
    const isLocalizedFile = rawHref.startsWith('articles/') || rawHref === 'google-play-points-guide.html';
    const prefix = (isSubDir && !isLocalizedFile) ? '../' : './';
    element.href = isAbsolute ? rawHref : (prefix + rawHref.replace(/^\.\//, ''));
}

function setElementVisibility(element, isVisible) {
    if (!element) return;
    element.classList.toggle(CONSTANTS.CLASS_HIDDEN, !isVisible);
    element.hidden = !isVisible;
}

function setPanelVisibility(element, isVisible) {
    if (!element) return;
    setElementVisibility(element, isVisible);
    element.setAttribute('aria-hidden', isVisible ? 'false' : 'true');
}

function setResultActionsVisibility(targetElement, isVisible) {
    if (targetElement === STATE.dom.result) {
        setElementVisibility(STATE.dom.resultActions, isVisible);
        setElementVisibility(STATE.dom.tweetButton, isVisible);
        setElementVisibility(STATE.dom.copyButton, isVisible);
    } else if (targetElement === STATE.dom.reverseResult) {
        setElementVisibility(STATE.dom.shareTwitterReverse, isVisible);
    }
}

function handleTabListKeydown(event) {
    if (!TAB_NAVIGATION_KEYS.has(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;

    const currentTab = event.target.closest?.('.tab-switch [role="tab"]');
    if (!currentTab) return;

    const tabList = currentTab.closest('[role="tablist"]');
    if (!tabList) return;

    const tabs = Array.from(tabList.querySelectorAll('[role="tab"]'))
        .filter(tab => !tab.disabled && tab.getAttribute('aria-disabled') !== 'true');
    const currentIndex = tabs.indexOf(currentTab);
    if (currentIndex < 0 || tabs.length === 0) return;

    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = tabs.length - 1;

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    nextTab.focus();
    nextTab.click();
}

export const UI = {
    toastTimerId: null,
    activeMode: CONSTANTS.MODE_MAIN,

    // トースト通知を表示するメソッド
    showToast(message, type = 'normal') {
        const toast = document.getElementById('toast');
        if (!toast) return;

        toast.textContent = message;
        toast.className = 'toast show';
        if (type === 'error') {
            toast.classList.add('error');
        }

        if (this.toastTimerId) {
            clearTimeout(this.toastTimerId);
        }

        this.toastTimerId = setTimeout(() => {
            toast.className = 'toast';
            this.toastTimerId = null;
        }, 3000);
    },

    // 途中の数字を計算結果と誤認しないよう、確定値を最初から表示する。
    displayResultValue(element, value, formatLang = 'ja') {
        element.textContent = value.toLocaleString(formatLang);
    },

    // UIテキストを現在の言語設定でアップデートするメソッド
    updateUIText() {
        const config = CONFIGS[STATE.currentRegion];
        const texts = config.uiText;
        if (document.documentElement.lang !== config.lang) {
            document.documentElement.lang = config.lang;
        }
        if (document.title !== texts.title) {
            document.title = texts.title;
        }
        const isSubDir = isLocalizedSubdirectory(window.location.pathname);

        document.querySelectorAll('[data-lang-key]').forEach(el => {
            const key = el.dataset.langKey;
            if (!texts[key]) return;

            if (el.tagName === 'A' && typeof texts[key] === 'object' && texts[key].text) {
                updateLocalizedLink(el, texts[key], isSubDir);
                return;
            }

            if (HTML_TEXT_KEYS.has(key)) {
                el.innerHTML = texts[key];
            } else if (el.textContent !== texts[key]) {
                el.textContent = texts[key];
            }
        });

        document.querySelectorAll('[data-lang-aria]').forEach(el => {
            const key = el.dataset.langAria;
            if (texts[key] && (typeof el.getAttribute !== 'function' || el.getAttribute('aria-label') !== texts[key])) {
                el.setAttribute('aria-label', texts[key]);
            }
        });

        document.querySelectorAll('[data-lang-placeholder]').forEach(el => {
            const key = el.dataset.langPlaceholder;
            if (texts[key] && el.placeholder !== texts[key]) {
                el.placeholder = texts[key];
            }
        });

        document.querySelectorAll('.tooltip-box').forEach(box => {
            if (config.tooltips[box.id]) {
                box.innerHTML = config.tooltips[box.id];
            }
        });

        const gcalBtn = document.getElementById('register-google-cal-btn');
        if (gcalBtn) {
            const text = texts.calSubject;
            const details = texts.calDetails;
            const calendarWindow = getNextFridayCalendarWindow(STATE.currentRegion === 'US');
            const dates = `${calendarWindow.start}/${calendarWindow.end}`;
            const gcalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(text)}&dates=${dates}&recur=RRULE:FREQ=WEEKLY;BYDAY=FR&details=${encodeURIComponent(details)}`;
            gcalBtn.href = gcalUrl;
        }

        bindLazyHomeExperience();
        if (this.activeMode !== CONSTANTS.MODE_MAIN || homeExperiencePromise) {
            syncHomeExperience(this.activeMode || CONSTANTS.MODE_MAIN);
        }
    },

    // 結果要素に残った前回計算の共有用データを破棄
    clearResultData(targetElement) {
        if (!targetElement) return;
        for (const key of Object.keys(targetElement.dataset)) {
            delete targetElement.dataset[key];
        }
    },

    // 通常計算の補足情報を、共有ボタンより後ろの折りたたみ領域へ表示する
    displayResultDetails(content) {
        const targetElement = STATE.dom.resultDetails;
        if (!targetElement) return;

        targetElement.innerHTML = content || '';
        setElementVisibility(targetElement, Boolean(content));

        if (!content) return;
        const config = CONFIGS[STATE.currentRegion];
        targetElement.querySelectorAll('.count-target').forEach(element => {
            const endValue = parseFloat(element.dataset.value);
            if (!Number.isNaN(endValue)) {
                this.displayResultValue(element, endValue, config.lang);
            }
        });
    },

    clearResultDetails() {
        const targetElement = STATE.dom.resultDetails;
        if (!targetElement) return;
        targetElement.innerHTML = '';
        setElementVisibility(targetElement, false);
    },

    // 結果表示メソッド
    displayResult(targetElement, content, isError = false) {
        if (!targetElement) return;
        this.clearResultData(targetElement);
        if (isError) {
            // エラーは安全にDOM要素で生成（innerHTML 不使用）
            targetElement.innerHTML = '';
            const span = document.createElement('span');
            span.className = 'error-text';
            span.textContent = content;
            targetElement.appendChild(span);
            if (targetElement === STATE.dom.result) this.clearResultDetails();
        } else {
            targetElement.innerHTML = content;
        }
        targetElement.classList.add(CONSTANTS.CLASS_HAS_RESULT);

        // 数値は描画を待たずに揃え、ポイントと金額の途中値を見せない。
        if (!isError) {
            const targets = targetElement.querySelectorAll('.count-target');
            const config = CONFIGS[STATE.currentRegion];
            targets.forEach(el => {
                const endValue = parseFloat(el.dataset.value);
                if (!isNaN(endValue)) {
                    this.displayResultValue(el, endValue, config.lang);
                }
            });
        }

        setResultActionsVisibility(targetElement, !isError);
    },

    // 結果のクリアメソッド
    clearResult(targetElement) {
        if (!targetElement) return;
        this.clearResultData(targetElement);
        targetElement.innerHTML = "";
        targetElement.classList.remove(CONSTANTS.CLASS_HAS_RESULT);
        if (targetElement === STATE.dom.result) this.clearResultDetails();
        setResultActionsVisibility(targetElement, false);
    },

    // モード（タブ）の切替メソッド
    switchMode(mode) {
        this.activeMode = mode;
        setPanelVisibility(STATE.dom.mainMode, mode === CONSTANTS.MODE_MAIN);
        setPanelVisibility(STATE.dom.reverseMode, mode === CONSTANTS.MODE_REVERSE);
        setPanelVisibility(STATE.dom.diaryMode, mode === CONSTANTS.MODE_DIARY);
        document.querySelectorAll(".tab-switch button").forEach(button => {
            const isActive = button.dataset.mode === mode;
            button.classList.toggle(CONSTANTS.CLASS_ACTIVE, isActive);
            button.setAttribute('aria-selected', isActive ? 'true' : 'false');
            button.tabIndex = isActive ? 0 : -1;
        });
        if (STATE.dom.result) this.clearResult(STATE.dom.result);
        if (STATE.dom.reverseResult) this.clearResult(STATE.dom.reverseResult);
        if (mode === CONSTANTS.MODE_MAIN) resetMainDescription();
        syncHomeExperience(mode);
    },

    // ツールチップを閉じるメソッド
    closeAllTooltips() {
        stopRateHintTracking?.();
        stopRateHintTracking = null;
        document.querySelectorAll(`${CONSTANTS.SELECTOR_TOOLTIP_BOX}.${CONSTANTS.CLASS_VISIBLE}`).forEach(box => {
            box.classList.remove(CONSTANTS.CLASS_VISIBLE);
            box.hidden = true;
            const btn = box.parentElement.querySelector(CONSTANTS.SELECTOR_INFO_BTN);
            if (btn) btn.setAttribute('aria-expanded', 'false');
        });
    },

    // ツールチップのトグルメソッド
    toggleTooltip(event) {
        event.preventDefault();
        event.stopPropagation();
        const btn = event.currentTarget;
        const tooltip = btn.parentElement.querySelector(CONSTANTS.SELECTOR_TOOLTIP_BOX);
        if (!tooltip) return;
        const isVisible = tooltip.classList.contains(CONSTANTS.CLASS_VISIBLE);
        this.closeAllTooltips();
        if (!isVisible) {
            tooltip.hidden = false;
            tooltip.classList.add(CONSTANTS.CLASS_VISIBLE);
            btn.setAttribute('aria-expanded', 'true');
            trackRateHint(btn, tooltip);
        }
    }
};

function isNonAppScriptError(message, source, error) {
    const rawMessage = String(message || error?.message || '');
    const rawName = String(error?.name || '');
    const rawSource = String(source || '').trim();
    if (rawName === 'TagError' || /\bTagError\b|\badsbygoogle\b/i.test(rawMessage) || /^Script error\.?$/i.test(rawMessage)) {
        return true;
    }
    if (!rawSource) return false;
    if (/^(?:chrome|moz|safari|edge|about|blob)(?:-extension)?:/i.test(rawSource)
        || /\b(?:googlesyndication|googletagmanager|googleadservices|doubleclick|fundingchoices)\b/i.test(rawSource)) {
        return true;
    }
    const origin = typeof window !== 'undefined' ? window.location?.origin : '';
    if (origin && /^https?:\/\//i.test(rawSource) && typeof URL === 'function') {
        try {
            return new URL(rawSource, origin).origin !== origin;
        } catch {
            return false;
        }
    }
    return false;
}

// グローバルエラーハンドラ
window.onerror = function(message, source, lineno, colno, error) {
    if (isNonAppScriptError(message, source, error)) {
        (console.warn || console.log)?.('外部・広告スクリプトのエラーを検知しました:', { message, source, lineno, colno });
        return true;
    }
    console.error("予期せぬエラーが発生しました:", { message, source, lineno, colno, error });
    if (UI && typeof UI.showToast === 'function') {
        UI.showToast(getUnexpectedErrorMessage(), 'error');
    }
    return true;
};

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('keydown', handleTabListKeydown);
}

if (typeof window !== 'undefined' && window.__TEST_ENV__) {
    window.PP_APP = window.PP_APP || {};
    window.PP_APP.UI = UI;
}
