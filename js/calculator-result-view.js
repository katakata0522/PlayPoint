'use strict';

// 表示用HTMLだけを生成する。計算・DOM更新・共有データ保存・計測は行わない。
export function renderCurrencyAmount(value, config) {
    const amountMarkup = `<span class="count-target result-amount__value" data-value="${value}">0</span>`;
    const unitMarkup = `<span class="result-amount__unit">${config.currencySymbol}</span>`;
    const isPrefix = config.currencyPosition === 'prefix';
    const spaced = !isPrefix && /^[A-Za-z]+$/.test(config.currencySymbol);
    const inner = isPrefix
        ? `${unitMarkup}${amountMarkup}`
        : `${amountMarkup}${spaced ? ' ' : ''}${unitMarkup}`;
    return `<span class="result-amount${spaced ? ' result-amount--spaced' : ''}">${inner}</span>`;
}

function renderPointsAmount(value, unit = 'pt') {
    return `<span class="result-amount"><span class="count-target result-amount__value" data-value="${value}">0</span><span class="result-amount__unit">${unit}</span></span>`;
}

// 単数・複数は言語ごとの標準規則で選ぶ。単数形の文言を持たない言語は従来の文言を使う。
function isSingularCount(count, config) {
    try {
        return new Intl.PluralRules(config.lang || 'en').select(count) === 'one';
    } catch {
        return count === 1;
    }
}

function pickCountText(count, config, otherKey, oneKey) {
    const texts = config.uiText;
    return isSingularCount(count, config) && texts[oneKey] ? texts[oneKey] : texts[otherKey];
}

function formatRemainingMonths(remainingMonths, config) {
    const unit = pickCountText(remainingMonths, config, 'resultLabelMonths', 'resultLabelMonth') || '';
    // 英字の単位だけ数字との間に空白を入れる（日本語・韓国語・中国語は詰める）。
    return `${remainingMonths}${/^[A-Za-z]/.test(unit) ? ' ' : ''}${unit}`;
}

function renderResultHero({ label, approxLabel = '', amountHtml, metaHtml = '', paceHtml = '' }) {
    const approxSpacer = approxLabel && /[A-Za-z.]$/.test(approxLabel) ? ' ' : '';
    return `
                <div class="result-hero">
                    <p class="result-hero__label">${label}</p>
                    <p class="result-hero__amount">${approxLabel ? `<span class="result-hero__approx">${approxLabel}</span>${approxSpacer}` : ''}${amountHtml}</p>
                    ${metaHtml}
                    ${paceHtml}
                </div>
            `;
}

export function renderMainResult({ config, neededPoints, totalAmountNeeded, remainingMonths,
    remainingDays, finalRate, rateSourceLabel, comparison, guidanceContent = '', purchaseCheckContent = '', progressCheer = '' }) {
    const texts = config.uiText;
        const calculationNoteText = pickCountText(remainingMonths, config, 'calculationNote', 'calculationNoteOne')
            .replace('{months}', remainingMonths);
        let resultContent = '';
        let resultDetailsContent = '';

        if (neededPoints === 0) {
            resultContent = renderResultHero({
                label: texts.resultLabelTotalYen,
                approxLabel: texts.approxLabel,
                amountHtml: renderCurrencyAmount(0, config),
                metaHtml: `<p class="result-hero__meta">${texts.resultLabelNeededPoints} ${renderPointsAmount(0)}</p>`
            });
            // 追加支出が不要な状態では、購入導線や追加の支出判断リンクを出さない。
            resultDetailsContent = '';
        } else {
            const remainingMonthsLabel = formatRemainingMonths(remainingMonths, config);
            const monthlyResultContent = remainingMonths > 0
                ? `
                    <dt>${texts.resultLabelMonthlyYen} (${remainingMonthsLabel})</dt>
                    <dd><b>${texts.approxLabel} ${renderCurrencyAmount(Math.ceil(totalAmountNeeded / remainingMonths), config)}${texts.perMonth}</b></dd>
                `
                : '';
            const dailyResultContent = remainingDays > 0
                ? `
                    <dt>${texts.resultLabelDailyYen}</dt>
                    <dd><b>${texts.approxLabel} ${renderCurrencyAmount(Math.ceil(totalAmountNeeded / remainingDays), config)}${texts.perDay}</b></dd>
                `
                : '';
            const nextYearPaceContent = (remainingDays <= 31 && totalAmountNeeded > 0 && texts.resultLabelNextYearMonthly && texts.resultLabelNextYearDaily)
                ? `
                    <dt>${texts.resultLabelNextYearMonthly}</dt>
                    <dd><b>${texts.approxLabel} ${renderCurrencyAmount(Math.ceil(totalAmountNeeded / 12), config)}${texts.perMonth}</b></dd>
                    <dt>${texts.resultLabelNextYearDaily}</dt>
                    <dd><b>${texts.approxLabel} ${renderCurrencyAmount(Math.ceil(totalAmountNeeded / 365), config)}${texts.perDay}</b></dd>
                `
                : '';
            const comparisonContent = comparison
                ? `
                    <aside class="result-rate-comparison" aria-label="${texts.resultComparisonTitle}">
                        <strong>${texts.resultComparisonTitle}</strong>
                        <dl>
                            <dt>${texts.resultComparisonBase}</dt>
                            <dd>${texts.approxLabel} ${renderCurrencyAmount(comparison.baseAmount, config)}</dd>
                            <dt>${texts.resultComparisonSelected}</dt>
                            <dd>${texts.approxLabel} ${renderCurrencyAmount(comparison.selectedAmount, config)}</dd>
                            <dt>${texts.resultComparisonSaved}</dt>
                            <dd><b>${renderCurrencyAmount(comparison.savedAmount, config)}</b></dd>
                        </dl>
                        ${comparison.savedAmount === 0 ? `<p>${texts.resultComparisonSame}</p>` : ''}
                    </aside>
                `
                : '';
            const premiseContent = `
                <p class="rounding-assumption-note">
                    <strong>${texts.resultLabelRate}: ${finalRate.toFixed(2)} pt/${config.rateUnit}</strong>${rateSourceLabel ? ` · ${rateSourceLabel}` : ''}<br>
                    ${texts.roundingNoteWithoutPack}
                </p>
            `;

            const monthlyPace = remainingMonths > 0
                ? `<span>${texts.resultLabelMonthlyYen} (${remainingMonthsLabel}) <span class="result-pace-value">${texts.approxLabel} ${renderCurrencyAmount(Math.ceil(totalAmountNeeded / remainingMonths), config)}${texts.perMonth}</span></span>`
                : '';
            const dailyPace = remainingDays > 0
                ? `<span>${texts.resultLabelDailyYen} <span class="result-pace-value">${texts.approxLabel} ${renderCurrencyAmount(Math.ceil(totalAmountNeeded / remainingDays), config)}${texts.perDay}</span></span>`
                : '';
            const paceHtml = (monthlyPace || dailyPace)
                ? `<p class="result-hero__pace">${monthlyPace}${dailyPace}</p>`
                : '';
            resultContent = `
                ${renderResultHero({
                    label: texts.resultLabelTotalYen,
                    approxLabel: texts.approxLabel,
                    amountHtml: renderCurrencyAmount(totalAmountNeeded, config),
                    metaHtml: `<p class="result-hero__meta">${texts.resultLabelNeededPoints} ${renderPointsAmount(neededPoints)}</p>`,
                    paceHtml
                })}
                ${progressCheer ? `<p class="result-progress-cheer">${progressCheer}</p>` : ''}
                ${premiseContent}
            `;
            resultDetailsContent = `
                <details>
                    <summary>${texts.resultDetailsSummary}</summary>
                    <div class="result-details-content">
                        <dl class="result-detail-grid">
                            ${monthlyResultContent}
                            ${dailyResultContent}
                            ${nextYearPaceContent}
                        </dl>
                        ${comparisonContent}
                        <div class="calculation-note">${calculationNoteText}</div>
                        ${texts.pointsBasisNote ? `<p class="rounding-assumption-note result-details-basis-note">${texts.pointsBasisNote}</p>` : ''}
                    </div>
                </details>
                ${purchaseCheckContent}
                ${guidanceContent}
            `;
        }

    return { resultContent, resultDetailsContent };
}

export function renderReverseResult({ config, earnedPoints, finalRate, rateSourceLabel, hasEligibleAmount = false, purchaseCheckContent = '' }) {
    const texts = config.uiText;
    return `
            ${renderResultHero({
                label: texts.resultLabelEarnedPoints,
                approxLabel: texts.approxLabel,
                amountHtml: renderPointsAmount(earnedPoints)
            })}
            <span class="rate-info">(${texts.resultLabelRate}: ${finalRate.toFixed(2)} pt/${config.rateUnit}${rateSourceLabel ? ` · ${rateSourceLabel}` : ''})</span>
            <p class="result-basis-label">${hasEligibleAmount ? texts.resultBasisEligible : texts.resultBasisEstimate}</p>
            <details class="result-basis-details">
                <summary>${texts.resultDetailsSummary}</summary>
                <p class="rounding-assumption-note">${texts.purchasePointsCheck}<br>${texts.roundingNoteReverse}</p>
            </details>
            ${purchaseCheckContent}
        `;

}
