'use strict';

import { CONFIGS, STATE, CONSTANTS } from './config.js';
import { CALC, CALC_PURE } from './calculator.js';
import { UI } from './ui.js';

// 復元値にも、通常入力と同じ範囲・刻み幅の検証を通す。
export function restoreRateInput(input, raw, min, max, exposeInvalid = false) {
    if (raw == null) return true;
    if (!input) return false;
    const previous = input.value;
    const number = CALC_PURE.parseDecimalInput(raw);
    input.value = number === null ? '' : String(number);
    if (number !== null && input.value !== '' && CALC.getValidNumberInput(input, min, max) !== null) return true;
    if (!exposeInvalid) input.value = previous;
    return false;
}

export const SHARE = {
    getNumber(params, name, min, max) {
        if (!params.get(name)?.trim()) return null;
        const value = CALC_PURE.parseDecimalInput(params.get(name));
        return Number.isFinite(value) && value >= min && value <= max ? value : null;
    },

    isAllowedStatusValue(select, value) {
        if (!select || value === null) return false;
        return Array.from(select.options).some(option => Number(option.value) === value);
    },

    buildBaseUrl() {
        const url = new URL(window.location.href);
        url.search = '';
        url.hash = '';
        return url;
    },

    buildCalculatorUrl(mode, status, baseRateInput, multiplier) {
        const url = this.buildBaseUrl();
        url.searchParams.set('mode', mode);
        url.searchParams.set('status', status.value);
        url.searchParams.set('multiplier', String(multiplier));
        const baseRate = CALC.getValidNumberInput(baseRateInput, 0.1, 100);
        // 選択肢の値はランクの通常獲得率。手入力で上書きした場合だけURLに含める。
        if (baseRate !== null && baseRate !== Number(status.value)) {
            url.searchParams.set('baseRate', String(baseRate));
        }
        return url;
    },

    buildMainShareUrl() {
        const dom = STATE.dom;
        const neededPoints = String(dom.neededPoints?.value ?? '').trim() ? CALC.getValidNumberInput(dom.neededPoints, 0) : null;
        const multiplier = CALC.getValidNumberInput(dom.multiplier, 1);
        if (neededPoints === null || multiplier === null || !dom.currentStatus) return '';

        const url = this.buildCalculatorUrl('main', dom.currentStatus, dom.baseRate, multiplier);
        const selectedTarget = dom.targetStatus && dom.targetStatus.options[dom.targetStatus.selectedIndex];
        if (selectedTarget && selectedTarget.dataset.statusLabel) {
            url.searchParams.set('target', this.normalizeTarget(selectedTarget.dataset.statusLabel));
        }
        url.searchParams.set('points', String(neededPoints));
        return url.toString();
    },

    normalizeTarget(value) {
        const label = String(value || '').trim();
        const key = label.toLowerCase();
        const ranks = ['silver', 'gold', 'platinum', 'diamond'];
        if (ranks.includes(key)) return key;
        const localKey = CONFIGS[STATE.currentRegion]?.tierIdsByLabel?.[label];
        return ranks.includes(localKey) ? localKey : '';
    },

    setTargetFromParam(select, target) {
        const normalized = this.normalizeTarget(target);
        if (target == null) return true;
        if (!select || !normalized) return false;
        const optionIndex = Array.from(select.options).findIndex(option => {
            return this.normalizeTarget(option.dataset.statusLabel) === normalized;
        });
        if (optionIndex < 0) return false;
        select.selectedIndex = optionIndex;
        return true;
    },

    buildReverseShareUrl() {
        const dom = STATE.dom;
        const amount = CALC.getValidMoneyInput(dom.amountYen, 0.01);
        const multiplier = CALC.getValidNumberInput(dom.reverseMultiplier, 1);
        if (amount === null || multiplier === null || !dom.reverseStatus) return '';

        const url = this.buildCalculatorUrl('reverse', dom.reverseStatus, dom.reverseBaseRate, multiplier);
        url.searchParams.set('amount', String(amount));
        const eligibleInput = dom.reverseEligibleAmount;
        if (eligibleInput && (String(eligibleInput.value ?? '').trim() || eligibleInput.validity?.badInput || eligibleInput.validity?.customError)) {
            const eligible = CALC.getValidMoneyInput(eligibleInput, 0);
            if (eligible === null || eligible > amount) return '';
            url.searchParams.set('eligible', String(eligible));
        }
        return url.toString();
    },

    consumePendingPreset() {
        try {
            const raw = window.sessionStorage?.getItem('playpointPendingCalculatorPreset');
            if (!raw) return null;
            window.sessionStorage.removeItem('playpointPendingCalculatorPreset');
            const parsed = JSON.parse(raw);
            const recordedAt = Number(parsed?.recorded_at);
            if (!parsed || typeof parsed !== 'object'
                || parsed.pathname !== window.location.pathname
                || typeof parsed.search !== 'string'
                || !Number.isFinite(recordedAt)
                || recordedAt > Date.now() + 60 * 1000
                || Date.now() - recordedAt > 2 * 60 * 1000) {
                return null;
            }
            return new URLSearchParams(parsed.search);
        } catch {
            try { window.sessionStorage?.removeItem('playpointPendingCalculatorPreset'); } catch {}
            return null;
        }
    },

    applyFromUrl() {
        const urlParams = new URLSearchParams(window.location.search);
        const hasUrlMode = Boolean(urlParams.get('mode'));
        const params = hasUrlMode ? urlParams : (this.consumePendingPreset() || urlParams);
        const mode = params.get('mode');
        const status = this.getNumber(params, 'status', 1, 2);
        const target = params.get('target');
        const { maxPromotionRate, uiText: texts } = CONFIGS[STATE.currentRegion];
        const multiplier = this.getNumber(params, 'multiplier', 1, maxPromotionRate);
        const dom = STATE.dom;

        const reverse = mode === 'reverse';
        if (!reverse && mode !== 'main') return;
        const primary = reverse ? dom.amountYen : dom.neededPoints;
        const primaryKey = reverse ? 'amount' : 'points';
        const wantsResult = params.getAll(primaryKey).some(value => value.trim());
        // 同じ値の重複は許容し、解釈が分かれるものは先頭値で勝手に計算しない。
        const keys = ['mode', 'status', 'multiplier', 'baseRate', primaryKey, reverse ? 'eligible' : 'target'];
        if (keys.some(name => CALC_PURE.hasConflictingValues(params.getAll(name),
            name === 'mode' ? value => value : name === 'target' ? value => this.normalizeTarget(value) || value : undefined))) {
            UI.switchMode(reverse ? CONSTANTS.MODE_REVERSE : CONSTANTS.MODE_MAIN);
            if (primary) primary.value = '';
            if (wantsResult) UI.displayResult(reverse ? dom.reverseResult : dom.result, reverse ? texts.errorInputReverse : texts.errorInput, true);
            return;
        }
        // 明示された条件を復元できないときは、既定値による別条件の自動計算をしない。
        const restoreStatus = select => {
            if (!params.has('status')) return true;
            if (!this.isAllowedStatusValue(select, status)) {
                if (wantsResult && select) select.value = '';
                return false;
            }
            select.value = String(status);
            return true;
        };
        const restoreRates = (base, promotion) => {
            const baseValid = restoreRateInput(base, params.get('baseRate'), 0.1, 100, wantsResult);
            const promotionValid = restoreRateInput(promotion, params.get('multiplier'), 1, maxPromotionRate, wantsResult);
            if (!promotionValid) return texts.errorPromotionRate.replace('{max}', maxPromotionRate);
            if (!baseValid) return mode === 'reverse' ? texts.errorInputReverse : texts.errorInput;
            return null;
        };

        if (mode === 'reverse') {
            // 通常入力・共有URL生成と同じ下限を使用。HTMLにない独自の上限を設けない。
            const amount = this.getNumber(params, 'amount', 0.01, Infinity);
            const statusValid = restoreStatus(dom.reverseStatus);
            CALC.updateReverseBaseRate();
            const rateError = restoreRates(dom.reverseBaseRate, dom.reverseMultiplier);
            if (dom.amountYen && wantsResult) dom.amountYen.value = amount === null ? '' : String(amount);
            const explicitEligible = Boolean(params.get('eligible')?.trim());
            let invalidEligible = false;
            if (dom.reverseEligibleAmount) {
                const eligible = this.getNumber(params, 'eligible', -Infinity, Infinity);
                dom.reverseEligibleAmount.value = amount !== null && explicitEligible && eligible !== null ? String(eligible) : '';
                invalidEligible = explicitEligible && amount !== null
                    && (eligible === null || eligible > amount || CALC.getValidNumberInput(dom.reverseEligibleAmount, 0) === null);
                // 不正な任意項目が空欄化した際は「対象額を省略」と誤認しない。
                const field = dom.reverseEligibleAmount;
                field.setCustomValidity?.('');
                if (invalidEligible && field.value === '' && field.setCustomValidity) {
                    field.setCustomValidity(texts.errorEligibleAmount);
                    field.addEventListener('input', () => field.setCustomValidity(''), { once: true });
                }
                const settings = dom.reverseEligibleAmount.closest?.('details');
                if (settings) settings.open = explicitEligible;
            }
            UI.switchMode(CONSTANTS.MODE_REVERSE);

            // 入力例を持つ共有URLだけを自動計算し、タブだけのリンクでは入力を待つ。
            if (params.get('amount')?.trim()) {
                if (!statusValid || rateError || amount === null) {
                    UI.displayResult(dom.reverseResult, rateError || texts.errorInputReverse, true);
                } else if (invalidEligible && CALC.getValidMoneyInput(dom.amountYen, 0.01) !== null) {
                    UI.displayResult(dom.reverseResult, CONFIGS[STATE.currentRegion].uiText.errorEligibleAmount, true);
                } else {
                    CALC.reverseCalculate();
                }
            }
            return;
        }

        if (mode !== 'main') return;
        const statusValid = restoreStatus(dom.currentStatus);
        CALC.updateBaseRateAndTarget();
        const rateError = restoreRates(dom.baseRate, dom.multiplier);
        const targetValid = this.setTargetFromParam(dom.targetStatus, target);
        if (!targetValid && wantsResult && dom.targetStatus) dom.targetStatus.selectedIndex = -1;
        CALC.updateNeededPointsConstraint();
        const points = this.getNumber(params, 'points', 0, 1000000);
        const maxPoints = dom.neededPoints?.max ? Number(dom.neededPoints.max) : Infinity;
        const pointsValid = Number.isSafeInteger(points) && points <= maxPoints;
        if (wantsResult && dom.neededPoints) dom.neededPoints.value = pointsValid ? String(points) : '';
        if ((multiplier > 1 || this.getNumber(params, 'baseRate', 0.1, 100) > 0) && typeof document !== 'undefined') {
            const advancedWrapper = document.getElementById?.('calculator-advanced-settings');
            const advancedToggle = advancedWrapper?.querySelector?.('.calculator-advanced-settings__toggle');
            const advancedBody = document.getElementById?.('calculator-advanced-settings-body');
            advancedWrapper?.classList?.add('is-open');
            advancedToggle?.setAttribute?.('aria-expanded', 'true');
            // 一時プリセットでは、初期表示で折りたたまれた本文も同時に開く。
            advancedBody?.setAttribute('aria-hidden', 'false');
            if (advancedBody && 'inert' in advancedBody) advancedBody.inert = false;
        }
        UI.switchMode(CONSTANTS.MODE_MAIN);

        // 0ptも有効な共有条件。未入力のタブ切り替えでは計算しない。
        if (params.get('points')?.trim()) {
            if (!statusValid || !targetValid || rateError || !pointsValid) {
                const error = rateError || (!statusValid || !targetValid ? texts.errorInput : texts.errorNeededPoints);
                UI.displayResult(dom.result, error, true);
            } else {
                CALC.calculate();
            }
        }
    },

    buildRewardShareUrl(points, prize) {
        const region = STATE.currentRegion || 'JP';
        const numPoints = Number.parseInt(points, 10);
        const validPoints = Number.isFinite(numPoints) && numPoints >= 0 ? numPoints : 0;
        const regionPaths = { JP: '', US: 'en/', KR: 'ko/', TW: 'tw/', HK: 'hk/', IN: 'in/' };
        const siteUrl = new URL(regionPaths[region] || '', 'https://playpoint-sim.com/').toString();

        let tweetText = '';
        if (region === 'US' || region === 'IN') {
            tweetText = `Got ${validPoints} Play Points from this week's Google Play Weekly Prize! 🎉 #GooglePlay #PlayPoints #PlayPointCalc`;
        } else if (region === 'KR') {
            tweetText = `이번 주 Google Play 주간 혜택으로 ${validPoints}pt를 받았습니다! 🎉 #구글플레이 #플레이포인트 #PlayPoint계산기`;
        } else if (region === 'TW') {
            tweetText = `這週的 Google Play 每週獎勵抽到了 ${validPoints} 點！🎉 #GooglePlay #PlayPoints #PlayPoint計算機`;
        } else if (region === 'HK') {
            tweetText = `這週的 Google Play 每週獎賞抽到了 ${validPoints} 分！🎉 #GooglePlay #PlayPoints #PlayPoint計算器`;
        } else {
            tweetText = `今週のGoogle Playウィークリーリワードは【${validPoints}pt】でした！🎉 #Playポイント #GooglePlay #Playポイント計算機`;
        }

        const shareUrl = new URL('https://twitter.com/intent/tweet');
        shareUrl.searchParams.set('text', tweetText);
        shareUrl.searchParams.set('url', siteUrl);
        return shareUrl.toString();
    },

    shareRewardToX(points, prize) {
        const url = this.buildRewardShareUrl(points, prize);
        window.open(url, '_blank', 'noopener,noreferrer');
    }
};

if (typeof window !== 'undefined' && window.__TEST_ENV__) {
    window.PP_APP = window.PP_APP || {};
    window.PP_APP.SHARE = SHARE;
}
