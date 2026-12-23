/**
 * PlayPoint Game Simulator Engine
 * Google Play Points calculator for popular mobile games.
 * Supports Japanese, English, Korean and Traditional Chinese pages.
 */
(function() {
    'use strict';

    const LOCALE_CONFIGS = {
        'ja': {
            lang: 'ja',
            unitSpend: 100,
            currencySymbol: '円',
            currencyPrefix: '',
            currencySuffix: ' 円',
            pointValuePrefix: '約 ',
            pointValueSuffix: ' 円分',
            maxRankAchievedText: '最高ランク（ダイヤモンド）達成！',
            nextRankText: (name, pts) => `${name}まであと ${pts.toLocaleString('ja-JP')} pt`,
            savingsText: () => '',
            redeemCheckText: 'Play Points「使う」で交換条件を確認',
            copiedAlert: 'コピー完了！',
            eligiblePackLabel: '1回あたりのポイント計算対象額（税を除く商品価格・任意）：',
            eligibleCustomLabel: 'ポイント計算対象額（税を除く商品価格・任意）：',
            eligiblePlaceholder: 'Google Playに表示された対象額が分かる場合のみ入力',
            basisEstimated: '対象額が未入力のため、支払額をポイント計算対象額として仮置きした概算です。',
            basisExact: '入力した税を除く商品価格をポイント計算対象額として使用しています。',
            perPurchaseBasis: (points, count) => `1回あたり ${points.toLocaleString('ja-JP')} pt × ${count.toLocaleString('ja-JP')}回で計算しています。`,
            officialRuleText: 'Google Play公式では、税金を除いた商品の価格に獲得率を掛け、購入ごとに最も近い整数へ丸めます。購入前はGoogle Play画面の獲得予定ポイントを最優先で確認してください。',
            presetDisclaimer: 'ボタンを押すと、その金額でポイントを試算できます。',
            verificationText: 'Play Points獲得率はGoogle公式情報を基準にしています。ゲーム内価格・天井/完凸の必要額は参考値です。',
            ranks: [
                { name: 'ブロンズ', points: 0, rate: 1.0 },
                { name: 'シルバー', points: 250, rate: 1.25 },
                { name: 'ゴールド', points: 1000, rate: 1.5 },
                { name: 'プラチナ', points: 4000, rate: 1.75 },
                { name: 'ダイヤモンド', points: 15000, rate: 2.0 }
            ]
        },
        'en': {
            lang: 'en',
            unitSpend: 1.0,
            currencySymbol: '$',
            currencyPrefix: '$',
            currencySuffix: '',
            pointValuePrefix: 'Approx. $',
            pointValueSuffix: ' value',
            maxRankAchievedText: 'Top level (Diamond) achieved!',
            nextRankText: (name, pts) => `${pts.toLocaleString('en-US')} pts needed for ${name}`,
            savingsText: () => '',
            redeemCheckText: 'See Play Points → Use',
            copiedAlert: 'Copied!',
            eligiblePackLabel: 'Play Points eligible item price per purchase (before tax, optional):',
            eligibleCustomLabel: 'Play Points eligible item price (before tax, optional):',
            eligiblePlaceholder: 'Enter only if the eligible item price is known',
            basisEstimated: 'Eligible item price is blank, so this is an estimate using the displayed spending amount as a placeholder.',
            basisExact: 'The entered pre-tax item price is being used as the Play Points eligible amount.',
            perPurchaseBasis: (points, count) => `${points.toLocaleString('en-US')} pts per purchase × ${count.toLocaleString('en-US')} purchases.`,
            officialRuleText: 'Google Play calculates points from the item price excluding taxes and rounds to the nearest whole point for each purchase. Check the points shown by Google Play before checkout.',
            presetDisclaimer: 'Pity/full-upgrade presets are spending examples only. They do not inspect your current pull count, owned currency, guarantee state, or game account.',
            verificationText: 'Play Points earn rates use Google official information. Game prices and pity/full-upgrade spending amounts are reference values.',
            ranks: [
                { name: 'Bronze', points: 0, rate: 1.0 },
                { name: 'Silver', points: 150, rate: 1.1 },
                { name: 'Gold', points: 600, rate: 1.2 },
                { name: 'Platinum', points: 3000, rate: 1.4 },
                { name: 'Diamond', points: 10000, rate: 1.6 }
            ]
        },
        'ko': {
            lang: 'ko',
            unitSpend: 1000,
            currencySymbol: '원',
            currencyPrefix: '₩',
            currencySuffix: '',
            pointValuePrefix: '약 ₩',
            pointValueSuffix: ' 상당',
            maxRankAchievedText: '최고 등급(다이아몬드) 달성!',
            nextRankText: (name, pts) => `${name}까지 남은 포인트: ${pts.toLocaleString('ko-KR')} pt`,
            savingsText: () => '',
            redeemCheckText: 'Play Points 사용 화면에서 교환 조건 확인',
            copiedAlert: '복사됨!',
            eligiblePackLabel: '1회당 Play Points 계산 대상 금액(세금 제외 상품 가격, 선택):',
            eligibleCustomLabel: 'Play Points 계산 대상 금액(세금 제외 상품 가격, 선택):',
            eligiblePlaceholder: 'Google Play에 표시된 대상 금액을 아는 경우에만 입력',
            basisEstimated: '계산 대상 금액을 입력하지 않아 결제 금액을 대상 금액으로 임시 적용한 추정치입니다.',
            basisExact: '입력한 세금 제외 상품 가격을 Play Points 계산 대상 금액으로 사용하고 있습니다.',
            perPurchaseBasis: (points, count) => `1회 ${points.toLocaleString('ko-KR')} pt × ${count.toLocaleString('ko-KR')}회로 계산합니다.`,
            officialRuleText: 'Google Play 공식 계산은 세금을 제외한 상품 가격에 적립률을 적용하고 구매 건별로 가장 가까운 정수 포인트로 반올림합니다. 결제 전 Google Play의 예상 적립 포인트를 확인하세요.',
            presetDisclaimer: '천장·완성 등의 프리셋은 현재 뽑기 횟수, 보유 재화, 확정 상태를 판정하는 가챠 시뮬레이터가 아니라 참고 결제 금액을 Play Points로 환산하는 바로가기입니다.',
            verificationText: 'Play Points 적립률은 Google 공식 정보를 기준으로 합니다. 게임 내 가격과 천장/완성 필요 금액은 참고값입니다.',
            ranks: [
                { name: '브론즈', points: 0, rate: 1.0 },
                { name: '실버', points: 150, rate: 1.1 },
                { name: '골드', points: 600, rate: 1.3 },
                { name: '플래티넘', points: 2400, rate: 1.6 },
                { name: '다이아몬드', points: 15000, rate: 2.0 }
            ]
        },
        'zh-TW': {
            lang: 'zh-TW',
            unitSpend: 30,
            currencySymbol: 'NT$',
            currencyPrefix: 'NT$',
            currencySuffix: '',
            pointValuePrefix: '約 NT$',
            pointValueSuffix: ' 等值',
            maxRankAchievedText: '已達成最高等級（鑽石級）！',
            nextRankText: (name, pts) => `距離${name}還差 ${pts.toLocaleString('zh-TW')} 點`,
            savingsText: () => '',
            redeemCheckText: '請在 Play Points「使用」頁面確認兌換條件',
            copiedAlert: '已複製！',
            eligiblePackLabel: '每次購買的 Play Points 計算金額（不含稅商品價格，選填）：',
            eligibleCustomLabel: 'Play Points 計算金額（不含稅商品價格，選填）：',
            eligiblePlaceholder: '僅在知道 Google Play 顯示的計算金額時輸入',
            basisEstimated: '未輸入計算金額，因此目前是以付款金額暫代計算金額的估算。',
            basisExact: '目前使用你輸入的不含稅商品價格作為 Play Points 計算金額。',
            perPurchaseBasis: (points, count) => `每次 ${points.toLocaleString('zh-TW')} 點 × ${count.toLocaleString('zh-TW')} 次購買。`,
            officialRuleText: 'Google Play 官方計算會以不含稅的商品價格乘上積點率，並針對每次購買四捨五入到最接近的整數點數。結帳前請以 Google Play 顯示的預計獲得點數為準。',
            presetDisclaimer: '保底、滿突破等預設只是參考消費金額的快捷選項，不會判斷目前抽數、持有資源或保底狀態。',
            verificationText: 'Play Points 積點率以 Google 官方資訊為基準；遊戲內價格與保底/滿突破所需金額為參考值。',
            ranks: [
                { name: '銅級', points: 0, rate: 1.0 },
                { name: '銀級', points: 250, rate: 1.25 },
                { name: '黃金級', points: 1000, rate: 1.5 },
                { name: '白金級', points: 4000, rate: 1.75 },
                { name: '鑽石級', points: 15000, rate: 2.0 }
            ]
        }
    };

    function getLocaleConfig() {
        const lang = (document.documentElement.lang || 'ja').toLowerCase();
        if (lang.startsWith('en')) return LOCALE_CONFIGS['en'];
        if (lang.startsWith('ko')) return LOCALE_CONFIGS['ko'];
        if (lang.startsWith('zh') || lang.includes('tw')) return LOCALE_CONFIGS['zh-TW'];
        return LOCALE_CONFIGS['ja'];
    }

    // 入力上限はこの計算機の安全域。Google Playの購入上限ではない。
    function getInputLimits(cfg) {
        return { amount: cfg.unitSpend * 1000000, count: 999, rate: 100 };
    }

    function numericValue(value) {
        if (typeof value === 'number') return value;
        if (typeof value !== 'string' || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) return NaN;
        return Number(value);
    }

    // 入力の十進表記を整数比に直し、四捨五入の境界まで浮動小数点を使わない。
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
    function roundGamePoints(value, multiplier, divisor) {
        const [v, vd] = decimalRatio(value);
        const [m, md] = decimalRatio(multiplier);
        const [d, dd] = decimalRatio(divisor);
        const numerator = v * m * dd;
        const denominator = vd * md * d;
        const remainder = numerator % denominator;
        const increment = remainder * 2n >= denominator;
        return Number(numerator / denominator + (increment ? 1n : 0n));
    }

    function calculateGamePoints(amount, multiplier, currentStatusRate, cfg, options = {}) {
        const limits = getInputLimits(cfg);
        const invalid = (field, max) => ({ valid: false, error: { field, max } });
        const validMoney = (value, max) => Number.isFinite(value) && value >= 0 && value <= max
            && Number.isSafeInteger(Math.round(value * 100));
        const validAmount = numericValue(amount);
        if (!validMoney(validAmount, limits.amount)) return invalid('amount', limits.amount);
        const purchaseCount = options.purchaseCount === undefined ? 1 : numericValue(options.purchaseCount);
        if (!Number.isInteger(purchaseCount) || purchaseCount < 1 || purchaseCount > limits.count) return invalid('count', limits.count);
        const validMult = numericValue(multiplier);
        const statusRate = numericValue(currentStatusRate);
        if (!Number.isFinite(validMult) || validMult < 1 || validMult > limits.rate) return invalid('rate', limits.rate);
        if (!Number.isFinite(statusRate) || statusRate <= 0 || statusRate > limits.rate) return invalid('status', limits.rate);
        const rate = Math.max(statusRate, validMult);
        const amountPerPurchase = options.amountPerPurchase === undefined
            ? validAmount / purchaseCount : numericValue(options.amountPerPurchase);
        if (!validMoney(amountPerPurchase, limits.amount)) return invalid('pack', limits.amount);
        const subtotal = amountPerPurchase * purchaseCount;
        if (!Number.isFinite(subtotal) || Math.abs(subtotal - validAmount) > Math.max(1, validAmount) * Number.EPSILON * 4) {
            return invalid('amount', limits.amount);
        }
        const rawEligible = options.eligibleAmountPerPurchase;
        const hasEligibleAmount = rawEligible !== undefined && rawEligible !== null
            && !(typeof rawEligible === 'string' && rawEligible.trim() === '');
        const eligibleAmountPerPurchase = hasEligibleAmount ? numericValue(rawEligible) : amountPerPurchase;
        if (!validMoney(eligibleAmountPerPurchase, amountPerPurchase)) return invalid('eligible', amountPerPurchase);
        const pointsPerPurchase = roundGamePoints(eligibleAmountPerPurchase, rate, cfg.unitSpend);
        const points = pointsPerPurchase * purchaseCount;
        if (!Number.isSafeInteger(pointsPerPurchase) || !Number.isSafeInteger(points)) return invalid('amount', limits.amount);

        return {
            valid: true,
            amount: validAmount,
            rate,
            points,
            purchaseCount,
            amountPerPurchase,
            eligibleAmountPerPurchase,
            pointsPerPurchase,
            usesEligibleAmount: hasEligibleAmount
        };
    }

    function inputErrorText(error, cfg) {
        const amount = `${cfg.currencyPrefix}${Number(error.max).toLocaleString(cfg.lang)}${cfg.currencySuffix}`;
        const messages = {
            ja: {
                amount: `0〜${amount}の金額を入力してください（この計算機の入力上限です）。`,
                pack: '一覧から課金パックを選び直してください。',
                count: `購入回数は1〜${error.max}の整数で入力してください。`,
                eligible: `対象商品価格は0〜${amount}で入力してください。不明な場合は空欄にしてください。`,
                rate: '一覧からキャンペーンの特別獲得率を選び直してください。',
                status: '一覧から現在の会員ランクを選び直してください。'
            },
            en: {
                amount: `Enter an amount from 0 to ${amount} (this calculator's input limit).`,
                pack: 'Choose a purchase pack from the list.',
                count: `Enter a whole number of purchases from 1 to ${error.max}.`,
                eligible: `Enter an eligible item price from 0 to ${amount}, or leave it blank if unknown.`,
                rate: 'Choose a promotion earn rate from the list.',
                status: 'Choose your current level from the list.'
            },
            ko: {
                amount: `0~${amount} 범위의 금액을 입력하세요(이 계산기의 입력 한도).`,
                pack: '목록에서 결제 패키지를 다시 선택하세요.',
                count: `구매 횟수는 1~${error.max}의 정수로 입력하세요.`,
                eligible: `대상 상품 가격은 0~${amount}로 입력하세요. 모르면 비워 두세요.`,
                rate: '목록에서 프로모션 특별 적립률을 다시 선택하세요.',
                status: '목록에서 현재 등급을 다시 선택하세요.'
            },
            'zh-TW': {
                amount: `請輸入 0～${amount} 的金額（本計算器的輸入上限）。`,
                pack: '請從清單重新選擇儲值方案。',
                count: `購買次數請輸入 1～${error.max} 的整數。`,
                eligible: `適用商品價格請輸入 0～${amount}，不清楚時請留空。`,
                rate: '請從清單重新選擇活動獲點率。',
                status: '請從清單重新選擇目前等級。'
            }
        };
        return (messages[cfg.lang] || messages.en)[error.field];
    }

    function getReachedRank(totalEarnedPoints, cfg) {
        const ranks = cfg.ranks;
        let reached = ranks[0];
        let nextRank = ranks[1];

        for (let i = ranks.length - 1; i >= 0; i--) {
            if (totalEarnedPoints >= ranks[i].points) {
                reached = ranks[i];
                nextRank = ranks[i + 1] || null;
                break;
            }
        }

        const denom = nextRank ? (nextRank.points - reached.points) : 0;
        const progressPercent = (nextRank && denom > 0)
            ? Math.min(100, Math.max(0, Math.round(((totalEarnedPoints - reached.points) / denom) * 100)))
            : 100;

        return {
            current: reached,
            next: nextRank,
            neededForNext: nextRank ? Math.max(0, nextRank.points - totalEarnedPoints) : 0,
            progressPercent
        };
    }

    function triggerUpdateAnimation(el) {
        if (!el) return;
        el.classList.remove('value-updated');
        void el.offsetWidth;
        el.classList.add('value-updated');
    }

    function createEligibleAmountField(cfg, customAmountInput) {
        if (!customAmountInput || document.getElementById('sim-eligible-amount')) return document.getElementById('sim-eligible-amount');
        const anchor = customAmountInput.closest ? customAmountInput.closest('.input-field') : null;
        if (!anchor || !anchor.parentNode) return null;

        const field = document.createElement('div');
        field.className = 'input-field';
        const label = document.createElement('label');
        label.htmlFor = 'sim-eligible-amount';
        label.id = 'sim-eligible-amount-label';
        label.textContent = cfg.eligiblePackLabel;
        const input = document.createElement('input');
        input.type = 'number';
        input.id = 'sim-eligible-amount';
        input.min = '0';
        input.step = 'any';
        input.inputMode = 'decimal';
        input.placeholder = cfg.eligiblePlaceholder;
        input.setAttribute('aria-describedby', 'game-calculation-basis');
        field.append(label, input);
        const advanced = document.querySelector('.game-rate-settings .input-grid');
        if (advanced) advanced.prepend(field);
        else anchor.insertAdjacentElement('afterend', field);
        return input;
    }

    function initGameSimulator() {
        const form = document.getElementById('game-sim-form');
        if (!form) return;

        const cfg = getLocaleConfig();
        const packSelect = document.getElementById('sim-pack-select');
        const countInput = document.getElementById('sim-pack-count');
        const customAmountInput = document.getElementById('sim-custom-amount');
        const multSelect = document.getElementById('sim-multiplier');
        const statusSelect = document.getElementById('sim-status');
        const eligibleAmountInput = createEligibleAmountField(cfg, customAmountInput);

        const totalAmountEl = document.getElementById('res-total-amount');
        const earnedPointsEl = document.getElementById('res-earned-points');
        const basisBadge = document.getElementById('res-calculation-basis');
        let calculationTimer;
        let started = false;
        let lastTracked = '';
        const reachedRankEl = document.getElementById('res-reached-rank');
        const nextRankProgressEl = document.getElementById('res-next-progress');
        const rankProgressBar = document.getElementById('res-rank-bar');
        const pointValueYenEl = document.getElementById('res-point-value-yen');
        const ctaSavingsEl = document.getElementById('cta-dynamic-savings');
        const resultContainer = document.querySelector('.game-result-container');
        const presetBtns = document.querySelectorAll('.preset-btn');

        function setPackCountVisibility(visible) {
            if (!countInput) return;
            const field = countInput.closest ? countInput.closest('.input-field') : null;
            if (field) field.hidden = !visible;
            countInput.style.display = visible ? 'inline-block' : 'none';
        }

        const limits = getInputLimits(cfg);
        const fields = { amount: customAmountInput, pack: packSelect, count: countInput,
            eligible: eligibleAmountInput, rate: multSelect, status: statusSelect };
        const errorNodes = new Map();
        const urlErrors = new Map();
        let hasUrlAmount = false;
        let subscriptionRateLocked = false;
        let normalPromotionRate;
        if (customAmountInput) customAmountInput.max = String(limits.amount);
        if (countInput) { countInput.max = String(limits.count); countInput.step = '1'; }
        for (const [key, input] of Object.entries(fields)) {
            if (!input) continue;
            const node = document.createElement('p');
            node.id = `${input.id}-error`;
            node.className = 'game-input-error';
            node.hidden = true;
            node.setAttribute('aria-live', 'polite');
            input.insertAdjacentElement('afterend', node);
            errorNodes.set(key, node);
            const ids = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
            ids.add(node.id);
            input.setAttribute('aria-describedby', [...ids].join(' '));
            // URLの不正値は、対応する欄を利用者が編集するまで正常値へ置き換えない。
            for (const event of ['input', 'change']) input.addEventListener(event, () => urlErrors.delete(key));
        }

        function showInputError(error) {
            for (const [key, node] of errorNodes) {
                const active = error && error.field === key;
                fields[key].setAttribute('aria-invalid', active ? 'true' : 'false');
                node.hidden = !active;
                node.textContent = active ? inputErrorText(error, cfg) : '';
            }
            if (resultContainer) resultContainer.hidden = Boolean(error);
        }


        const meta = document.querySelector('.game-meta');
        if (meta && cfg.verificationText && document.documentElement.lang !== 'ja' && !document.querySelector('.game-source-section time')) meta.textContent = cfg.verificationText;

        const presetHeading = document.querySelector('.preset-heading');
        if (presetHeading && cfg.presetDisclaimer && !document.getElementById('game-preset-disclaimer')) {
            const note = document.createElement('p');
            note.id = 'game-preset-disclaimer';
            note.className = 'game-calculation-note';
            note.textContent = cfg.presetDisclaimer;
            presetHeading.insertAdjacentElement('afterend', note);
        }

        const packTable = document.querySelector('.pack-table');
        if (packTable && !document.getElementById('pack-table-calculation-note')) {
            const tableNote = document.createElement('p');
            tableNote.id = 'pack-table-calculation-note';
            tableNote.className = 'game-calculation-note';
            tableNote.textContent = `${cfg.basisEstimated} ${cfg.officialRuleText}`;
            const tableWrap = packTable.closest ? packTable.closest('.pack-table-wrap') : null;
            if (tableWrap) tableWrap.insertAdjacentElement('beforebegin', tableNote);
        }

        let basisEl = document.getElementById('game-calculation-basis');
        if (!basisEl && resultContainer) {
            basisEl = document.createElement('p');
            basisEl.id = 'game-calculation-basis';
            basisEl.className = 'game-calculation-note';
            basisEl.setAttribute('aria-live', 'polite');
            const shareActions = resultContainer.querySelector('.game-share-actions');
            if (shareActions) shareActions.insertAdjacentElement('beforebegin', basisEl);
            else resultContainer.appendChild(basisEl);
        }

        const existingDisclaimer = resultContainer ? resultContainer.querySelector('p[style*="font-size:0.85rem"]') : null;
        if (existingDisclaimer && cfg.officialRuleText) existingDisclaimer.textContent = cfg.officialRuleText;

        function refreshEligibleField() {
            if (!eligibleAmountInput) return;
            const label = document.getElementById('sim-eligible-amount-label');
            const isPack = packSelect && packSelect.value !== 'custom';
            if (label) label.textContent = isPack ? cfg.eligiblePackLabel : cfg.eligibleCustomLabel;
            const perPurchaseAmount = isPack ? (parseFloat(packSelect.value) || 0) : (parseFloat(customAmountInput?.value) || 0);
            if (perPurchaseAmount > 0) eligibleAmountInput.max = String(perPurchaseAmount);
            else eligibleAmountInput.removeAttribute('max');
        }

        // 共有URLも手入力と同じ検証へ通す。parseFloatによる部分読み・切捨てはしない。
        try {
            const params = new URLSearchParams(window.location.search);
            const advanced = form.querySelector('.game-rate-settings');
            if (advanced && (params.has('eligible') || params.has('mult') && Number(params.get('mult')) !== 1)) advanced.open = true;
            hasUrlAmount = params.has('amount') || params.has('pack') || params.has('product');
            const readParam = (param, key, max) => {
                if (!params.has(param) || !fields[key]) return;
                const raw = params.get(param);
                if (!(key === 'eligible' && raw.trim() === '') && !Number.isFinite(numericValue(raw))) urlErrors.set(key, { field: key, max });
                fields[key].value = raw;
            };
            readParam('amount', 'amount', limits.amount);
            readParam('count', 'count', limits.count);
            readParam('eligible', 'eligible', limits.amount);
            for (const [param, key] of [['mult', 'rate'], ['status', 'status']]) {
                if (!params.has(param) || !fields[key]) continue;
                const value = numericValue(params.get(param));
                const option = [...fields[key].options].find(o => numericValue(o.value) === value);
                fields[key].value = option ? option.value : '';
            }
            if (packSelect && hasUrlAmount) {
                const pack = params.has('pack') ? numericValue(params.get('pack')) : numericValue(params.get('amount'));
                const product = params.get('product');
                const options = [...packSelect.options];
                const candidates = options.filter(o => numericValue(o.value) === pack);
                // 新しい共有URLは商品IDで復元。金額だけの旧URLは、同額商品を推測しない。
                const option = params.get('input') === 'amount' ? null : product
                    ? options.find(o => o.dataset.productId === product && (!params.has('pack') || numericValue(o.value) === pack))
                    : candidates.length === 1 ? candidates[0] : null;
                packSelect.selectedIndex = option ? options.indexOf(option) : options.findIndex(o => o.value === 'custom');
                if ((params.has('product') && !option) || (params.has('pack') && !candidates.length)) urlErrors.set('pack', { field: 'pack', max: limits.amount });
                if (!option && candidates.length > 1 && !params.has('product') && customAmountInput && !params.has('amount')) {
                    customAmountInput.value = String(pack * (params.has('count') ? numericValue(params.get('count')) : 1));
                }
                if (!option && params.has('pack') && params.has('count')) {
                    const count = numericValue(params.get('count'));
                    if (!Number.isInteger(count) || count < 1 || count > limits.count) urlErrors.set('amount', { field: 'amount', max: limits.amount });
                }
                if (countInput) setPackCountVisibility(Boolean(option));
            } else if (!packSelect && (params.has('pack') || params.has('product'))) {
                // 商品を持たないページへ旧商品指定が来たら、見える金額欄で訂正できるようにする。
                urlErrors.set('amount', { field: 'amount', max: limits.amount });
            }
        } catch (error) {
            console.error('Failed to parse URL query params', error);
        }
        // 共有条件を表示しているときは、初期予算ボタンを選択済みに見せない。
        if (hasUrlAmount) presetBtns.forEach(btn => {
            btn.classList.remove('active');
            btn.setAttribute('aria-pressed', 'false');
        });

        // 初期ロード時の双方向同期判定
        if (packSelect && !hasUrlAmount && form.dataset.initialInputKind === 'budget') {
            packSelect.value = 'custom';
            setPackCountVisibility(false);
        } else if (customAmountInput && packSelect && !hasUrlAmount) {
            const initVal = parseFloat(customAmountInput.value) || 0;
            const currentPackVal = parseFloat(packSelect.value);
            const currentCount = Math.max(1, parseInt(countInput?.value, 10) || 1);
            const currentPackTotal = Number.isFinite(currentPackVal) ? currentPackVal * currentCount : NaN;
            let matched = packSelect.value !== 'custom' && Math.abs(currentPackTotal - initVal) < 1e-9;
            if (!matched) {
                for (let i = 0; i < packSelect.options.length; i++) {
                    if (parseFloat(packSelect.options[i].value) === initVal) {
                        packSelect.selectedIndex = i;
                        if (countInput) countInput.value = '1';
                        matched = true;
                        break;
                    }
                }
            }
            if (!matched) {
                packSelect.value = 'custom';
                if (countInput) setPackCountVisibility(false);
            } else if (countInput) {
                setPackCountVisibility(true);
            }
        }
        refreshEligibleField();

        function packPurchaseLimit() {
            return packSelect?.options[packSelect.selectedIndex]?.dataset.maxPurchases === '1' ? 1 : limits.count;
        }

        function getCurrentCalculation() {
            const isPack = packSelect && countInput && packSelect.value !== 'custom';
            const maxPurchases = isPack ? packPurchaseLimit() : limits.count;
            if (countInput) countInput.max = String(maxPurchases);
            const purchaseCount = isPack ? numericValue(countInput.value) : 1;
            const isSubscription = cfg.lang === 'ja' && isPack
                && packSelect.options[packSelect.selectedIndex]?.dataset.billing === 'subscription';
            if (cfg.lang === 'ja' && multSelect) {
                if (isSubscription && !subscriptionRateLocked) normalPromotionRate = multSelect.value;
                else if (!isSubscription && subscriptionRateLocked) multSelect.value = normalPromotionRate;
                subscriptionRateLocked = Boolean(isSubscription);
                multSelect.disabled = isSubscription;
                if (isSubscription) multSelect.value = '1';
            }
            const effectiveMultiplier = isSubscription ? '1' : (multSelect ? multSelect.value : '1');
            const amountPerPurchase = isPack ? numericValue(packSelect.value) : numericValue(customAmountInput?.value);
            const amount = isPack ? amountPerPurchase * purchaseCount : amountPerPurchase;
            refreshEligibleField();
            // 非表示の購入回数は自由金額モードの計算条件に含めない。
            let error = [...urlErrors.values()].find(item => item.field !== 'count' || isPack);
            if ((error?.field === 'count') || (!error && isPack && (!Number.isInteger(purchaseCount) || purchaseCount < 1 || purchaseCount > maxPurchases))) {
                error = { field: 'count', max: maxPurchases };
            }
            if (!error && eligibleAmountInput?.validity?.badInput) error = { field: 'eligible', max: amountPerPurchase };
            const result = error ? { valid: false, error } : calculateGamePoints(amount,
                effectiveMultiplier, statusSelect ? statusSelect.value : 1, cfg, {
                    purchaseCount, amountPerPurchase,
                    eligibleAmountPerPurchase: eligibleAmountInput ? eligibleAmountInput.value : null
                });
            showInputError(result.valid ? null : result.error);
            if (result.valid && isPack && customAmountInput) customAmountInput.value = String(result.amount);
            return { result, isPack, effectiveMultiplier };
        }

        function buildShareUrl(calculation) {
            const params = new URLSearchParams();
            const res = calculation.result;
            params.set('amount', String(res.amount));
            params.set('mult', calculation.effectiveMultiplier);
            params.set('status', statusSelect ? statusSelect.value : '1.0');
            if (calculation.isPack && packSelect) {
                params.set('pack', String(res.amountPerPurchase));
                params.set('count', String(res.purchaseCount));
                const product = packSelect.options[packSelect.selectedIndex]?.dataset.productId;
                if (product) params.set('product', product);
            } else {
                params.set('input', 'amount');
            }
            if (res.usesEligibleAmount) params.set('eligible', String(res.eligibleAmountPerPurchase));
            return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
        }

        function update(isUserAction) {
            if (isUserAction) clearTimeout(calculationTimer);
            const calculation = getCurrentCalculation();
            const res = calculation.result;
            if (!res.valid) return;
            const rankInfo = getReachedRank(res.points, cfg);

            if (totalAmountEl) {
                const formattedAmount = res.amount.toLocaleString(undefined, { maximumFractionDigits: 2 });
                totalAmountEl.textContent = `${cfg.currencyPrefix}${formattedAmount}${cfg.currencySuffix}`;
                if (isUserAction) triggerUpdateAnimation(totalAmountEl);
            }
            if (earnedPointsEl) {
                earnedPointsEl.textContent = `${res.points.toLocaleString()} pt`;
                if (isUserAction) triggerUpdateAnimation(earnedPointsEl);
            }
            if (basisBadge) {
                basisBadge.textContent = ({ ja: ['支払額からの概算', '税抜対象額で計算'], en: ['Estimate from payment amount', 'Using eligible pre-tax price'], ko: ['결제액 기준 추정', '세전 대상 금액으로 계산'], 'zh-TW': ['付款金額估算', '依不含稅商品價格計算'] }[cfg.lang] || ['Estimated', 'Eligible price'])[res.usesEligibleAmount ? 1 : 0];
            }
            if (isUserAction) {
                const gameId = window.location.pathname.match(/\/games\/([a-z0-9-]+)\//)?.[1];
                const region = ({ ja: 'JP', en: 'US', ko: 'KR', 'zh-TW': 'TW' })[cfg.lang];
                if (!started) { started = true; window.PlayPointAnalytics?.track('game_form_started', { game_id: gameId, region }); }
                clearTimeout(calculationTimer);
                const key = JSON.stringify([res.amount, res.points, res.usesEligibleAmount]);
                calculationTimer = setTimeout(() => {
                    if (key === lastTracked) return;
                    lastTracked = key;
                    const units = res.amount / cfg.unitSpend;
                    window.PlayPointAnalytics?.track('game_calculation_completed', { game_id: gameId, region, amount_bucket: units < 10 ? 'under_10_units' : units < 100 ? '10_to_99_units' : units < 1000 ? '100_to_999_units' : '1000_units_or_more', calculation_basis: res.usesEligibleAmount ? 'eligible_price' : 'payment_estimate' });
                }, 400);
            }
            if (pointValueYenEl) pointValueYenEl.textContent = cfg.redeemCheckText || '';

            if (basisEl) {
                const basis = res.usesEligibleAmount ? cfg.basisExact : cfg.basisEstimated;
                const purchaseBreakdown = res.purchaseCount > 1 ? ` ${cfg.perPurchaseBasis(res.pointsPerPurchase, res.purchaseCount)}` : '';
                basisEl.textContent = `${basis}${purchaseBreakdown}`;
            }

            if (reachedRankEl) reachedRankEl.textContent = rankInfo.current.name;

            if (nextRankProgressEl && rankProgressBar) {
                if (rankInfo.next) {
                    nextRankProgressEl.textContent = cfg.nextRankText(rankInfo.next.name, rankInfo.neededForNext);
                    rankProgressBar.style.width = `${rankInfo.progressPercent}%`;
                    rankProgressBar.setAttribute('aria-valuenow', rankInfo.progressPercent.toString());
                } else {
                    nextRankProgressEl.textContent = cfg.maxRankAchievedText;
                    rankProgressBar.style.width = '100%';
                    rankProgressBar.setAttribute('aria-valuenow', '100');
                }
                rankProgressBar.setAttribute('aria-valuetext', nextRankProgressEl.textContent);
            }

            if (ctaSavingsEl && cfg.savingsText) {
                if (res.amount > 0) {
                    const minSave = Math.round(res.amount * 0.03);
                    const maxSave = Math.round(res.amount * 0.10);
                    const savingsStr = cfg.savingsText(minSave, maxSave);
                    if (savingsStr) {
                        ctaSavingsEl.textContent = savingsStr;
                        ctaSavingsEl.style.display = 'inline';
                    } else {
                        ctaSavingsEl.style.display = 'none';
                    }
                } else {
                    ctaSavingsEl.style.display = 'none';
                }
            }
        }

        // 𝕏 (Twitter) シェア機能
        const btnShareX = document.getElementById('btn-share-x');
        if (btnShareX) {
            btnShareX.addEventListener('click', () => {
                const calculation = getCurrentCalculation();
                const res = calculation.result;
                if (!res.valid) return;
                const amount = res.amount;
                const currentTitle = document.querySelector('h1.game-title') ? document.querySelector('h1.game-title').textContent : 'PlayPoint';
                const shareUrl = buildShareUrl(calculation);

                let shareText = '';
                if (cfg.lang === 'ja') {
                    shareText = `【${currentTitle}】${cfg.currencyPrefix}${amount.toLocaleString()}${cfg.currencySuffix}の支出で、Google Play Pointsは約${res.points.toLocaleString()}ptの試算。購入前はPlay画面の獲得予定ポイントを確認！\n#Playポイント計算機 #GooglePlayPoints\n`;
                } else if (cfg.lang === 'ko') {
                    shareText = `【${currentTitle}】 ${cfg.currencyPrefix}${amount.toLocaleString()}${cfg.currencySuffix} 결제 시 Google Play Points 약 ${res.points.toLocaleString()} pt 추정. 결제 전 Play 화면의 예상 적립 포인트를 확인하세요.\n#구글플레이포인트 #PlayPoints\n`;
                } else if (cfg.lang === 'zh-TW') {
                    shareText = `【${currentTitle}】消費 ${cfg.currencyPrefix}${amount.toLocaleString()}${cfg.currencySuffix}，Google Play Points 估算約 ${res.points.toLocaleString()} 點。結帳前請確認 Play 顯示的預計點數。\n#GooglePlayPoints #手遊課金\n`;
                } else {
                    shareText = `Google Play Points estimate for ${currentTitle}: ${cfg.currencyPrefix}${amount.toLocaleString()}${cfg.currencySuffix} → ~${res.points.toLocaleString()} pts. Check the points shown by Play before checkout.\n#GooglePlayPoints #Gaming\n`;
                }

                const twitterIntent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
                window.open(twitterIntent, '_blank', 'noopener,noreferrer');
            });
        }

        // 結果リンクコピー機能
        const btnCopyLink = document.getElementById('btn-copy-link');
        if (btnCopyLink) {
            btnCopyLink.addEventListener('click', () => {
                const calculation = getCurrentCalculation();
                if (!calculation.result.valid) return;
                const shareUrl = buildShareUrl(calculation);

                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(shareUrl).then(() => {
                        const origHtml = btnCopyLink.innerHTML;
                        btnCopyLink.classList.add('copied');
                        btnCopyLink.innerHTML = '<span>' + cfg.copiedAlert + '</span>';
                        setTimeout(() => {
                            btnCopyLink.classList.remove('copied');
                            btnCopyLink.innerHTML = origHtml;
                        }, 2500);
                    }).catch(() => {
                        prompt('URL:', shareUrl);
                    });
                } else {
                    prompt('URL:', shareUrl);
                }
            });
        }

        // プリセットボタンクリック
        if (presetBtns.length) {
            presetBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    presetBtns.forEach(b => {
                        b.classList.remove('active');
                        b.setAttribute('aria-pressed', 'false');
                    });
                    btn.classList.add('active');
                    btn.setAttribute('aria-pressed', 'true');

                    urlErrors.clear();
                    const targetAmount = numericValue(btn.getAttribute('data-amount'));
                    const targetMult = btn.getAttribute('data-mult');
                    if (customAmountInput) customAmountInput.value = targetAmount;
                    if (eligibleAmountInput) eligibleAmountInput.value = '';

                    if (packSelect) {
                        let matched = false;
                        // 同額の商品があっても、予算例は合計額の自由入力として扱う。
                        for (let i = 0; btn.getAttribute('data-input-kind') !== 'budget' && i < packSelect.options.length; i++) {
                            if (parseFloat(packSelect.options[i].value) === targetAmount) {
                                packSelect.selectedIndex = i;
                                matched = true;
                                break;
                            }
                        }
                        if (matched) {
                            if (countInput) {
                                countInput.value = '1';
                                setPackCountVisibility(true);
                            }
                        } else {
                            packSelect.value = 'custom';
                            if (countInput) {
                                countInput.value = '1';
                                setPackCountVisibility(false);
                            }
                        }
                    }

                    if (targetMult && multSelect && packSelect?.options[packSelect.selectedIndex]?.dataset.billing !== 'subscription') {
                        if (subscriptionRateLocked) normalPromotionRate = targetMult;
                        else multSelect.value = targetMult;
                    }
                    refreshEligibleField();
                    update(true);
                });
            });
        }

        // パックセレクト変更
        if (packSelect) {
            packSelect.addEventListener('change', () => {
                if (countInput && packPurchaseLimit() === 1) {
                    countInput.value = '1';
                    urlErrors.delete('count');
                }
                // パックを選び直した操作は、URL由来の旧合計額に優先する。
                urlErrors.delete('amount');
                presetBtns.forEach(b => {
                    b.classList.remove('active');
                    b.setAttribute('aria-pressed', 'false');
                });
                if (eligibleAmountInput) eligibleAmountInput.value = '';
                if (countInput) {
                    setPackCountVisibility(packSelect.value !== 'custom');

                }
                refreshEligibleField();
                update(true);
            });
        }

        // 特別商品の紹介から、価格ではなく商品IDで計算へ進む。
        document.querySelectorAll('[data-offer-product], [data-offer-input]').forEach(link => {
            link.addEventListener('click', event => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                const productId = link.dataset.offerProduct;
                const index = productId && packSelect ? Array.from(packSelect.options).findIndex(option => option.dataset.productId === productId) : -1;
                if (productId && index < 0) return;
                event.preventDefault();
                urlErrors.clear();
                if (countInput) countInput.value = '1';
                if (eligibleAmountInput) eligibleAmountInput.value = '';
                if (link.dataset.offerSubscription && index < 0 && multSelect) multSelect.value = '1';
                if (packSelect) {
                    if (index >= 0) packSelect.selectedIndex = index;
                    else packSelect.value = 'custom';
                    packSelect.dispatchEvent(new Event('change', { bubbles: true }));
                } else {
                    presetBtns.forEach(btn => { btn.classList.remove('active'); btn.setAttribute('aria-pressed', 'false'); });
                    refreshEligibleField();
                    update(true);
                }
                document.getElementById('game-calculator')?.scrollIntoView({ block: 'start' });
                (index >= 0 ? packSelect : customAmountInput)?.focus({ preventScroll: true });
            });
        });

        // カスタム金額手入力
        if (customAmountInput) {
            customAmountInput.addEventListener('input', () => {
                if (packSelect && packSelect.value !== 'custom') {
                    packSelect.value = 'custom';
                    if (countInput) setPackCountVisibility(false);
                    if (eligibleAmountInput) eligibleAmountInput.value = '';
                }
                presetBtns.forEach(b => {
                    b.classList.remove('active');
                    b.setAttribute('aria-pressed', 'false');
                });
                refreshEligibleField();
                update(true);
            });
        }

        if (eligibleAmountInput) eligibleAmountInput.addEventListener('input', () => update(true));

        // 回数・倍率・ステータス変更
        [countInput, multSelect, statusSelect].forEach(el => {
            if (el) {
                el.addEventListener('input', () => update(true));
                el.addEventListener('change', () => update(true));
            }
        });

        form.addEventListener('submit', event => {
            event.preventDefault();
            update(true);
            const invalid = form.querySelector('[aria-invalid="true"]');
            for (let details = invalid?.closest('details'); details; details = details.parentElement?.closest('details')) details.open = true;
            invalid?.focus();
        });
        form.querySelectorAll('input[type="number"]').forEach(input => {
            let suppressNextMouseUp = false;
            input.addEventListener('focus', () => {
                try { input.select(); suppressNextMouseUp = true; } catch {}
            });
            input.addEventListener('mouseup', event => {
                if (!suppressNextMouseUp) return;
                suppressNextMouseUp = false;
                event.preventDefault();
            });
            input.addEventListener('blur', () => { suppressNextMouseUp = false; });
        });

        update(false);
    }

    if (typeof window !== 'undefined' && window.__TEST_ENV__) {
        window.PP_GAME_SIM_TEST = { calculateGamePoints, getReachedRank, getInputLimits, localeConfigs: LOCALE_CONFIGS };
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGameSimulator);
    } else {
        initGameSimulator();
    }
})();
