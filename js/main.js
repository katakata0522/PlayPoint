'use strict';

// 旧SWの無版configより先に、現行の計測保護を実行する。
import './analytics-core.js?v=df7758e9f5';
import { CONFIGS, STATE, CONSTANTS, ANALYTICS } from './config.js';
import { UI } from './ui.js';
import { SHARE, restoreRateInput } from './share.js';
import { CALC } from './calculator.js';
import { simplifyMainCalculatorLayout, updateSimplifiedCalculatorCopy } from './main-calculator-ui.js?v=dea20d91ee';
import { initWebVitalsMonitoring } from './web-vitals.js';
import {
    applyRegionFromPath,
    isEnglishPath,
    isKoreanPath,
    isTaiwanPath,
    switchRegion as navigateToRegion
} from './region-navigation.js';
import { bindLanguageSuggestionDismiss, checkLanguageSuggestion, formatLastCalculationText, getLastMainCalculationForRegion, sameCalculationContext, saveLastMainCalculationForRegion } from './language-suggestion.js';
import { bindCalendarReminderEvents, downloadICS } from './calendar-reminder.js';
import { initPwaInstallPrompt } from './pwa-install.js';
import { trackWidgetReferral } from './widget-referral.js';
import { registerServiceWorker } from './service-worker-registration.js';
import { createCalculatorFunnelAnalytics } from './calculator-funnel-analytics.js';


let diaryModulePromise = null;
const calculatorFunnel = createCalculatorFunnelAnalytics({
    analytics: ANALYTICS,
    getConsentStatus: () => window.PlayPointConsent?.getStatus?.(),
    getRegion: () => STATE.currentRegion,
    modeMain: CONSTANTS.MODE_MAIN,
    modeReverse: CONSTANTS.MODE_REVERSE,
    modeDiary: CONSTANTS.MODE_DIARY
});

function loadDiaryModule() {
    if (!diaryModulePromise) {
        diaryModulePromise = import('./diary.js').catch((error) => {
            diaryModulePromise = null;
            throw error;
        });
    }
    return diaryModulePromise;
}

function reportDiaryLoadError(error) {
    console.error('日記機能の読み込みに失敗しました:', error);
    const message = CONFIGS[STATE.currentRegion]?.uiText?.toastDiaryLoadError || '日記機能の読み込みに失敗しました。';
    UI.showToast(message, 'error');
}

function queueDiaryAction(action) {
    void loadDiaryModule()
        .then(({ DIARY }) => action(DIARY))
        .catch(reportDiaryLoadError);
}

let diaryTabRequest = 0;
function switchCalculatorMode(mode, { openCurrentWeek = false } = {}) {
    // 遅延ロード中に別のタブへ移った場合、古い要求で戻さない。
    const request = ++diaryTabRequest;
    // 選択中のタブを押しても、計算結果・共有条件は消さない。
    if (mode === UI.activeMode && !openCurrentWeek) return;
    if (mode !== CONSTANTS.MODE_DIARY) {
        UI.switchMode(mode);
        return;
    }
    // 記録DOMを確定させてから表示し、仮の年・集計値が見えるのを防ぐ。
    queueDiaryAction((DIARY) => {
        if (request !== diaryTabRequest) return;
        DIARY.renderDiary();
        UI.switchMode(CONSTANTS.MODE_DIARY);
        if (openCurrentWeek) DIARY.openCurrentWeek();
    });
}

// URL保護により広告要求を保留している場合は空広告枠の余白も残さない。
if (window.PlayPointAdPrivacy?.getState?.().paused === true) {
    document?.documentElement?.setAttribute?.('data-ad-requests-paused', 'true');
}

// 早い段階から観測し、送信は既存の同意管理と匿名区分に限定する。
initWebVitalsMonitoring();
initPwaInstallPrompt();

export { isEnglishPath, isKoreanPath, isTaiwanPath };

function bindEvent(element, eventName, listener, options) {
    if (element) element.addEventListener(eventName, listener, options);
}

function bindEnterAction(elements, action) {
    for (const element of elements) {
        bindEvent(element, 'keydown', (event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            action();
        });
    }
}

function getValidationErrorType(mode) {
    const target = mode === CONSTANTS.MODE_REVERSE ? STATE.dom.reverseResult : STATE.dom.result;
    const message = target?.querySelector('.error-text')?.textContent || '';
    if (!message) return null;

    const texts = CONFIGS[STATE.currentRegion]?.uiText || {};
    const candidates = mode === CONSTANTS.MODE_REVERSE
        ? [
            ['errorInputReverse', 'amount_or_rate_input'],
            ['errorRateReverse', 'rate'],
            ['errorEligibleAmount', 'eligible_amount']
        ]
        : [
            ['errorNeededPoints', 'needed_points'],
            ['errorTargetStatus', 'target_status'],
            ['errorRate', 'rate'],
            ['errorTargetConsistency', 'target_consistency'],
            ['errorInput', 'invalid_input']
        ];

    // 目標と上限の補足を付けても、計測へ送るのは固定のエラー種別だけにする。
    const matched = candidates.find(([key]) => texts[key] && (texts[key] === message
        || (key === 'errorTargetConsistency' && message.startsWith(texts[key]))));
    return matched ? matched[1] : 'unknown';
}

function getMainCalculationSnapshot() {
    const points = Number(STATE.dom.neededPoints?.value);
    if (!Number.isSafeInteger(points) || points < 0) return null;
    return {
        region: STATE.currentRegion,
        currentStatus: String(STATE.dom.currentStatus?.value || ''),
        targetStatus: String(STATE.dom.targetStatus?.value || ''),
        neededPoints: String(points),
        baseRate: STATE.dom.baseRate.value,
        multiplier: STATE.dom.multiplier.value
    };
}

function renderLastMainCalculation(snapshot, previous = null) {
    if (!STATE.dom.calculatorLastValue || !STATE.dom.calculatorLastValueText || !snapshot) return;
    STATE.dom.calculatorLastValueText.textContent = formatLastCalculationText(STATE.currentRegion, snapshot, previous);
    STATE.dom.calculatorLastValue.hidden = false;
}

function renderSavedLastMainCalculation() {
    const saved = getLastMainCalculationForRegion(STATE.currentRegion);
    if (saved) renderLastMainCalculation(saved);
    else if (STATE.dom.calculatorLastValue) STATE.dom.calculatorLastValue.hidden = true;
}

function restoreLastMainCalculation({ focus = true, silent = false } = {}) {
    const saved = getLastMainCalculationForRegion(STATE.currentRegion);
    if (!saved) return;
    const setSelect = (select, value, onSync) => {
        if (!select || !Array.from(select.options || []).some(option => String(option.value) === value)) return;
        select.value = value;
        if (silent) onSync();
        else select.dispatchEvent(new Event('change', { bubbles: true }));
    };
    setSelect(STATE.dom.currentStatus, saved.currentStatus, () => CALC.updateBaseRateAndTarget());
    setSelect(STATE.dom.targetStatus, saved.targetStatus, () => CALC.updateNeededPointsConstraint());
    restoreRateInput(STATE.dom.baseRate, saved.baseRate, 0.1, 100);
    restoreRateInput(STATE.dom.multiplier, saved.multiplier ?? 1, 1, CONFIGS[STATE.currentRegion].maxPromotionRate);
    if (Number(saved.multiplier) > 1) {
        const adv = document.getElementById('calculator-advanced-settings');
        const toggle = adv?.querySelector('.calculator-advanced-settings__toggle');
        if (adv && !adv.classList.contains('is-open')) toggle?.click();
    }
    if (STATE.dom.neededPoints) {
        STATE.dom.neededPoints.value = saved.neededPoints;
        if (!silent) STATE.dom.neededPoints.dispatchEvent(new Event('input', { bubbles: true }));
        if (focus) STATE.dom.neededPoints.focus();
    }
}

function rememberLastMainCalculation() {
    const current = getMainCalculationSnapshot();
    if (!current) return;
    const previous = getLastMainCalculationForRegion(STATE.currentRegion);
    if (!saveLastMainCalculationForRegion(STATE.currentRegion, current)) return;
    if (previous && sameCalculationContext(previous, current)) renderLastMainCalculation(current, previous);
    else if (STATE.dom.calculatorLastValue) STATE.dom.calculatorLastValue.hidden = true;
}

function runTrackedCalculation(mode) {
    const target = mode === CONSTANTS.MODE_REVERSE ? STATE.dom.reverseResult : STATE.dom.result;
    calculatorFunnel.trackFormStarted(mode, 'submit');

    if (mode === CONSTANTS.MODE_REVERSE) {
        CALC.reverseCalculate();
    } else {
        CALC.calculate();
    }

    const errorType = getValidationErrorType(mode);
    if (errorType) {
        calculatorFunnel.trackValidationError(mode, errorType);
        return;
    }

    if (!target?.classList.contains(CONSTANTS.CLASS_HAS_RESULT)) return;
    calculatorFunnel.trackCompleted(mode);
    if (mode === CONSTANTS.MODE_MAIN) rememberLastMainCalculation();
}

function bindCalculatorFunnelStart(element, mode, startField, eventName = 'input') {
    bindEvent(element, eventName, () => calculatorFunnel.trackFormStarted(mode, startField));
}

function getResultLinkDestinationType(targetUrl) {
    if (targetUrl.origin === window.location.origin) return 'internal';
    if (
        targetUrl.protocol === 'https:'
        && targetUrl.hostname === 'support.google.com'
        && targetUrl.pathname.startsWith('/googleplay/')
    ) {
        return 'official_google_support';
    }
    return 'external';
}

function getResultLinkAnalyticsParams(link) {
    const targetUrl = new URL(link.href, window.location.href);
    const destinationType = getResultLinkDestinationType(targetUrl);
    const isReverseResult = Boolean(STATE.dom.reverseResult?.contains(link));
    return {
        source_path: window.location.pathname,
        target_path: destinationType === 'internal' ? targetUrl.pathname : undefined,
        destination_type: destinationType,
        target_status: isReverseResult ? undefined : STATE.dom.result?.dataset?.targetStatusLabel || '',
        calculation_mode: isReverseResult ? 'spend_to_points' : 'rank_up',
        link_position: link.dataset.linkPosition
    };
}

function trackResultLinkClicks(event) {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;

    const relatedLink = target.closest('[data-result-related-link]');
    if (relatedLink) {
        ANALYTICS.track('result_related_article_clicked', getResultLinkAnalyticsParams(relatedLink));
    }

    const decisionLink = target.closest('[data-result-decision-link]');
    if (decisionLink) {
        ANALYTICS.track('result_decision_link_clicked', getResultLinkAnalyticsParams(decisionLink));
    }
}

// 言語テキスト更新後に、記事一覧の実件数をテンプレートへ反映する
function updateArticleCount() {
    const countEl = document.querySelector('.article-count');
    const listEl = document.querySelector('.article-link-list');
    if (!countEl || !listEl) return;

    const count = listEl.querySelectorAll('li').length;
    const config = CONFIGS[STATE.currentRegion];
    const template = config.uiText.articleCount || '{count}記事';
    countEl.textContent = template.replace('{count}', count);
}

export function updateUIForRegion({ clearResults = true } = {}) {
    UI.updateUIText();
    updateSimplifiedCalculatorCopy(STATE.currentRegion);
    CALC.populateStatusSelects();
    CALC.updateBaseRateAndTarget();
    CALC.updateReverseBaseRate();
    if (clearResults) {
        if (STATE.dom.result) UI.clearResult(STATE.dom.result);
        if (STATE.dom.reverseResult) UI.clearResult(STATE.dom.reverseResult);
    }
    if (STATE.dom.diaryMode && !STATE.dom.diaryMode.classList.contains(CONSTANTS.CLASS_HIDDEN)) {
        queueDiaryAction((DIARY) => DIARY.renderDiary());
    }
}

export function switchRegion(newRegion) {
    return navigateToRegion(newRegion, updateUIForRegion);
}

// DOM要素のバインドとイベントリスナーの登録（初期化処理）
export function init() {
    applyRegionFromPath();
    simplifyMainCalculatorLayout(STATE.currentRegion);

    const ids = [
        'mainMode', 'reverseMode', 'currentStatus', 'baseRate', 'targetStatus',
        'neededPoints', 'multiplier', 'calculator-last-value', 'calculator-last-value-text', 'calculator-last-value-reuse',
        'calculateButton', 'result', 'result-actions', 'result-details', 'copyButton',
        'tweetButton', 'amountYen', 'reverseEligibleAmount', 'reverseStatus', 'reverseBaseRate',
        'reverseMultiplier', 'reverseCalculateButton', 'reverseResult', 'share-twitter-reverse',
        'copyright-year',
        'tab-diary', 'diaryMode', 'prevYearBtn', 'currentYear', 'nextYearBtn',
        'monthSelector', 'selectedMonth', 'weekInputs', 'monthlyTotal', 'monthlyAverage',
        'yearlyTotal', 'yearlyAverage', 'diary-year-chart', 'diary-guest-notice',
        'exportDiaryBtn', 'importDiaryBtn', 'backup-input-wrapper', 'diaryBackupData', 'confirmImportBtn',
        'language-suggestion-banner', 'switch-to-en-btn', 'close-lang-banner-btn',
        'register-google-cal-btn', 'download-ical-btn'
    ];

    ids.forEach(id => {
        const key = id.replace(/-([a-z])/g, g => g[1].toUpperCase());
        const element = document.getElementById(id);
        if (element) STATE.dom[key] = element;
    });

    // アクションボタンのイベントバインド
    bindEvent(STATE.dom.calculateButton, 'click', () => runTrackedCalculation(CONSTANTS.MODE_MAIN));
    bindEvent(STATE.dom.copyButton, 'click', () => CALC.copyResult());
    bindEvent(STATE.dom.tweetButton, 'click', () => CALC.handleTweet());
    bindEvent(STATE.dom.reverseCalculateButton, 'click', () => runTrackedCalculation(CONSTANTS.MODE_REVERSE));
    bindEvent(STATE.dom.shareTwitterReverse, 'click', () => CALC.handleTweetReverse());
    bindEvent(STATE.dom.currentStatus, 'change', () => {
        calculatorFunnel.trackFormStarted(CONSTANTS.MODE_MAIN, 'current_status');
        CALC.updateBaseRateAndTarget();
    });
    bindEvent(STATE.dom.targetStatus, 'change', () => {
        calculatorFunnel.trackFormStarted(CONSTANTS.MODE_MAIN, 'target_status');
        CALC.updateNeededPointsConstraint();
    });
    bindEvent(STATE.dom.reverseStatus, 'change', () => {
        calculatorFunnel.trackFormStarted(CONSTANTS.MODE_REVERSE, 'status');
        CALC.updateReverseBaseRate();
    });
    bindEvent(STATE.dom.exportDiaryBtn, 'click', () => queueDiaryAction((DIARY) => DIARY.exportDiary()));
    bindEvent(STATE.dom.importDiaryBtn, 'click', () => queueDiaryAction((DIARY) => DIARY.toggleImportArea()));
    bindEvent(STATE.dom.confirmImportBtn, 'click', () => queueDiaryAction((DIARY) => DIARY.executeImport()));
    bindLanguageSuggestionDismiss();
    bindCalendarReminderEvents();
    bindEvent(STATE.dom.calculatorLastValueReuse, 'click', () => restoreLastMainCalculation({ focus: true }));

    bindCalculatorFunnelStart(STATE.dom.neededPoints, CONSTANTS.MODE_MAIN, 'needed_points');
    bindCalculatorFunnelStart(STATE.dom.baseRate, CONSTANTS.MODE_MAIN, 'base_rate');
    bindCalculatorFunnelStart(STATE.dom.multiplier, CONSTANTS.MODE_MAIN, 'promotion_rate');
    bindCalculatorFunnelStart(STATE.dom.amountYen, CONSTANTS.MODE_REVERSE, 'amount');
    bindCalculatorFunnelStart(STATE.dom.reverseBaseRate, CONSTANTS.MODE_REVERSE, 'base_rate');
    bindCalculatorFunnelStart(STATE.dom.reverseMultiplier, CONSTANTS.MODE_REVERSE, 'promotion_rate');
    document.addEventListener('playpoint:consent-ready', calculatorFunnel.resetIfDenied);
    document.addEventListener('playpoint:consent-updated', calculatorFunnel.resetIfDenied);

    // 入力を変えた時点で、変更前の金額・詳細・共有ボタンを一緒に片付ける。
    for (const [panel, result] of [[STATE.dom.mainMode, STATE.dom.result], [STATE.dom.reverseMode, STATE.dom.reverseResult]]) {
        const invalidate = event => {
            if (event.target.matches('input, select') && result?.classList.contains(CONSTANTS.CLASS_HAS_RESULT)) {
                UI.clearResult(result);
            }
        };
        bindEvent(panel, 'input', invalidate);
        bindEvent(panel, 'change', invalidate);
    }

    // Enterキー押下での計算実行
    bindEnterAction([STATE.dom.neededPoints, STATE.dom.baseRate, STATE.dom.multiplier], () => runTrackedCalculation(CONSTANTS.MODE_MAIN));
    bindEnterAction([STATE.dom.amountYen, STATE.dom.reverseEligibleAmount, STATE.dom.reverseBaseRate, STATE.dom.reverseMultiplier], () => runTrackedCalculation(CONSTANTS.MODE_REVERSE));

    // タブ切り替え
    document.querySelectorAll(".tab-switch button").forEach(button => {
        button.addEventListener('click', () => {
            const mode = button.dataset.mode;
            calculatorFunnel.trackModeChange(mode);
            switchCalculatorMode(mode);
        });
    });

    // ヘルプツールチップ
    document.querySelectorAll(CONSTANTS.SELECTOR_INFO_BTN).forEach(button => {
        button.addEventListener('click', (e) => UI.toggleTooltip(e));
        button.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); UI.toggleTooltip(e); } });
    });

    // 言語切り替え
    document.querySelectorAll(".region-switch button").forEach(button => button.addEventListener('click', (e) => switchRegion(e.currentTarget.dataset.region)));

    document.addEventListener('click', trackResultLinkClicks);

    // ツールチップを閉じるグローバルリスナー
    document.addEventListener('click', (e) => { if (!e.target.closest(CONSTANTS.SELECTOR_INFO_BTN) && !e.target.closest(CONSTANTS.SELECTOR_TOOLTIP_BOX)) UI.closeAllTooltips(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') UI.closeAllTooltips(); });

    // アワード日記の年・週変更
    if (STATE.dom.prevYearBtn) STATE.dom.prevYearBtn.addEventListener('click', () => {
        if (STATE.diaryState.currentYear > 2023) {
            STATE.diaryState.currentYear--;
            queueDiaryAction((DIARY) => DIARY.renderDiary());
        }
    });
    if (STATE.dom.nextYearBtn) STATE.dom.nextYearBtn.addEventListener('click', () => {
        STATE.diaryState.currentYear++;
        queueDiaryAction((DIARY) => DIARY.renderDiary());
    });
    if (STATE.dom.weekInputs) STATE.dom.weekInputs.addEventListener('click', (e) => queueDiaryAction((DIARY) => DIARY.handleDiarySave(e)));

    if (STATE.dom.copyrightYear) STATE.dom.copyrightYear.textContent = new Date().getFullYear();

    document.querySelectorAll(".region-switch button").forEach(button => {
        button.classList.toggle(CONSTANTS.CLASS_ACTIVE, button.dataset.region === STATE.currentRegion);
    });

    UI.switchMode(CONSTANTS.MODE_MAIN);
    updateUIForRegion({ clearResults: false });
    updateArticleCount();
    const entryParams = new URLSearchParams(window.location.search);
    const hasCalculatorParam = ['mode', 'status', 'target', 'points', 'amount', 'eligible', 'multiplier', 'baseRate']
        .some(key => entryParams.has(key));
    SHARE.applyFromUrl();
    const hasPresetApplied = Boolean(
        STATE.dom.result?.classList?.contains(CONSTANTS.CLASS_HAS_RESULT)
        || STATE.dom.reverseResult?.classList?.contains(CONSTANTS.CLASS_HAS_RESULT)
        || STATE.dom.mainMode?.classList?.contains(CONSTANTS.CLASS_HIDDEN)
    );
    if (!hasCalculatorParam && !hasPresetApplied && getLastMainCalculationForRegion(STATE.currentRegion)) {
        restoreLastMainCalculation({ focus: false, silent: true });
    }
    renderSavedLastMainCalculation();
    if (entryParams.get('mode') === CONSTANTS.MODE_DIARY) {
        calculatorFunnel.trackModeChange(CONSTANTS.MODE_DIARY);
        switchCalculatorMode(CONSTANTS.MODE_DIARY, { openCurrentWeek: entryParams.get('week') === 'current' });
    }
    checkLanguageSuggestion();
    trackWidgetReferral();

    registerServiceWorker();
    if (document.documentElement?.dataset) {
        document.documentElement.dataset.playpointReady = 'true';
    }
}

// 初期ロード完了時の発火
if (document.readyState === 'interactive' || document.readyState === 'complete') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', () => {
        init();
    }, { once: true });
}

if (typeof window !== 'undefined' && window.__TEST_ENV__) {
    window.PP_APP = window.PP_APP || {};
    window.PP_APP.isEnglishPath = isEnglishPath;
    window.PP_APP.updateUIForRegion = updateUIForRegion;
    window.PP_APP.switchRegion = switchRegion;
    window.PP_APP.init = init;
    window.PP_APP.checkLanguageSuggestion = checkLanguageSuggestion;
    window.PP_APP.downloadICS = downloadICS;
}
