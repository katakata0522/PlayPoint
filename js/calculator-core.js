'use strict';

// 入力の十進表記を整数比に直し、切り上げ・四捨五入の境界まで浮動小数点を使わない。
function decimalRatio(value) {
    const [mantissa, exponent = '0'] = String(value).toLowerCase().split('e');
    const [whole, fraction = ''] = mantissa.split('.');
    const scale = fraction.length - Number(exponent);
    const digits = BigInt(whole + fraction);
    return scale < 0
        ? [digits * 10n ** BigInt(-scale), 1n]
        : [digits, 10n ** BigInt(scale)];
}

// 検証済みの非負の入力について、value × multiplier ÷ divisor を一度だけ丸める。
function roundedRatio(value, multiplier, divisor, mode) {
    const [v, vd] = decimalRatio(value);
    const [m, md] = decimalRatio(multiplier);
    const [d, dd] = decimalRatio(divisor);
    const numerator = v * m * dd;
    const denominator = vd * md * d;
    const remainder = numerator % denominator;
    const increment = mode === 'ceil' ? remainder > 0n : remainder * 2n >= denominator;
    return Number(numerator / denominator + (increment ? 1n : 0n));
}

/**
 * CALC_PURE: DOM非依存の純粋計算関数群
 * - ブラウザ環境なしでUnit Testが書ける
 * - 通常計算・逆算の数値計算を担当し、表示や保存は呼び出し側が担当する
 */
// フォームが扱う最小単位（0.01）に正確に戻せる十進表記だけを受ける。
// 指数表記は維持し、巨大な指数をそのまま累乗・展開しない。
function minorUnitDigits(raw) {
    const m = /^(-?)(\d*)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(raw);
    if (!m || (!m[2] && !m[3])) return null;
    const fraction = m[3] || '';
    const digits = (m[2] + fraction).replace(/^0+/, '');
    if (!digits) return '0';
    const significant = digits.replace(/0+$/, '');
    const zeros = Number(m[4] || 0) - fraction.length + 2 + digits.length - significant.length;
    if (zeros < 0 || significant.length + zeros > 16) return null;
    const minor = m[1] + significant + '0'.repeat(zeros);
    return Number.isSafeInteger(Number(minor)) ? minor : null;
}

export const CALC_PURE = {
    parseDecimalInput(value) {
        const raw = String(value ?? '').trim();
        const number = Number(raw);
        if (!raw || !Number.isFinite(number)) return null;
        const minor = minorUnitDigits(raw);
        return minor !== null && minor === minorUnitDigits(String(number)) ? number : null;
    },

    hasConflictingValues(values, normalize = value => this.parseDecimalInput(value) ?? value.trim()) {
        return values.length > 1 && new Set(values.map(normalize)).size > 1;
    },

    // 購入ごとのポイントは購入金額全体に還元率を掛けてから丸める。
    getPointsForPurchase(amount, finalRate, spendUnit = 100) {
        return roundedRatio(amount, finalRate, spendUnit, 'nearest');
    },

    // 小数通貨の金額に浮動小数点誤差を表示・共有しない。
    roundCurrencyAmount(amount) {
        return Math.round((amount + Number.EPSILON) * 100) / 100;
    },

    /**
     * 年末までの残り月数を算出（カレンダー基準）
     * @param {Date} baseDate
     * @returns {number} 残り月数（1〜12）
     */
    getRemainingMonths(baseDate = new Date()) {
        const month = baseDate.getMonth();
        const day = baseDate.getDate();
        if (month === 11 && day === 31) return 0;
        return 12 - month;
    },

    /**
     * 年末までの残り日数を算出（暦日基準）。
     * local date componentだけをUTC上の日付へ写し、DSTやtimezone offsetで
     * 「1日」が23/25時間になる影響を受けないようにする。
     * @param {Date} baseDate
     * @returns {number} 次年1月1日までの残り暦日数
     */
    getRemainingCalendarDays(baseDate = new Date()) {
        const year = baseDate.getFullYear();
        const month = baseDate.getMonth();
        const day = baseDate.getDate();
        const todayUtc = Date.UTC(year, month, day);
        const nextYearUtc = Date.UTC(year + 1, 0, 1);
        return Math.max(0, (nextYearUtc - todayUtc) / 86400000);
    },

    /**
     * 課金シミュレーション計算（純粋関数）
     * @param {object} params - 計算に必要なパラメータ
     * @param {number} params.neededPoints - 必要ポイント数
     * @param {number} params.finalRate - 最終還元率
     * @param {number} params.spendUnit - 計算単位（例: 100円）
     * @param {Date}   params.baseDate - 基準日（デフォルト: 今日）
     * @returns {{ totalAmountNeeded: number, remainingMonths: number }}
     */
    computeMainResult({ neededPoints, finalRate, spendUnit = 100, baseDate = new Date() }) {
        const remainingMonths = this.getRemainingMonths(baseDate);
        if (neededPoints <= 0) {
            return { totalAmountNeeded: 0, remainingMonths };
        }

        return {
            totalAmountNeeded: roundedRatio(neededPoints, spendUnit, finalRate, 'ceil'),
            remainingMonths
        };
    },

    /**
     * 通常還元と選択中の還元条件を比較する。
     * 表示用の比較であり、既存の計算結果そのものは変更しない。
     */
    computeRateComparison({ neededPoints, selectedRate, baseRate, spendUnit = 100 }) {
        const values = [neededPoints, selectedRate, baseRate, spendUnit];
        if (!values.every(Number.isFinite) || neededPoints <= 0 || selectedRate <= 0 || baseRate <= 0 || spendUnit <= 0) {
            return null;
        }

        const baseResult = this.computeMainResult({
            neededPoints,
            finalRate: baseRate,
            spendUnit
        });
        const selectedResult = this.computeMainResult({
            neededPoints,
            finalRate: selectedRate,
            spendUnit
        });

        return {
            baseAmount: baseResult.totalAmountNeeded,
            selectedAmount: selectedResult.totalAmountNeeded,
            savedAmount: this.roundCurrencyAmount(Math.max(0, baseResult.totalAmountNeeded - selectedResult.totalAmountNeeded))
        };
    },

    /**
     * 逆算シミュレーション計算（純粋関数）
     * @param {object} params
     * @param {number} params.amountYen - 課金額
     * @param {number} params.finalRate - 最終還元率
     * @param {number} params.spendUnit - 計算単位
     * @returns {{ earnedPoints: number, earnedPointsRaw: number }}
     */
    computeReverseResult({ amountYen, finalRate, spendUnit = 100 }) {
        const earnedPointsRaw = (amountYen / spendUnit) * finalRate;
        const earnedPoints = CALC_PURE.getPointsForPurchase(amountYen, finalRate, spendUnit);
        return { earnedPoints, earnedPointsRaw };
    }
};
