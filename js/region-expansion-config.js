'use strict';

import { createRegionCalculationConfig } from './region-rules.js';

function cloneRegion(base, overrides) {
    return {
        ...base,
        ...overrides,
        statuses: { ...overrides.statuses },
        statusRates: { ...overrides.statusRates },
        thresholds: { ...overrides.thresholds },
        statusPointsMapping: { ...overrides.statusPointsMapping },
        tooltips: { ...base.tooltips, ...overrides.tooltips },
        uiText: { ...base.uiText, ...overrides.uiText }
    };
}

export function createExpansionConfigs(configs) {
    const baseTw = configs.TW;
    const baseUs = configs.US;

    if (!baseTw || !baseUs) {
        throw new Error('Base region configs must be initialized before expansion regions.');
    }

    const hk = cloneRegion(baseTw, {
        lang: 'zh-HK',
        ...createRegionCalculationConfig('HK'),
        currencySymbol: 'HK$',
        currencyPosition: 'prefix',
        rateUnit: 'HK$7',
        tooltips: {
            'tooltip-current-status': '<strong>如何確認目前的等級</strong><ol><li>開啟 Google Play 商店。</li><li>輕觸右上角的個人資料圖示。</li><li>選擇「Play Points」。</li></ol><hr><p>系統會依您的等級自動帶入基本獲點率。</p>',
            'tooltip-target-status': '<strong>香港 Play Points 等級條件</strong><ul><li><strong>銀級:</strong> 250 pt 或以上</li><li><strong>金級:</strong> 1,000 pt 或以上</li><li><strong>鉑金級:</strong> 4,000 pt 或以上</li><li><strong>鑽石級:</strong> 15,000 pt 或以上</li></ul><hr><p>等級與獲點率會因國家／地區而異；本頁使用香港的官方條件。</p>',
            'tooltip-needed-points': '<strong>如何確認尚欠積分</strong><ol><li>在 Google Play 商店開啟 Play Points。</li><li>輸入畫面顯示的下一等級尚欠積分。</li></ol><hr><p>月平均與每日金額是以今年 12 月 31 日前維持相同進度的估算。達到的新等級會維持到隔年年底，並可能在每年年初依前一年的累積積分重新判定。</p>',
            'tooltip-base-rate': '<strong>香港基本獲點率</strong><p>系統會依目前等級，自動帶入每 HK$7 的基本獲點率。只有 Google Play 活動畫面顯示其他特別獲點率時才需要修改。</p>',
            'tooltip-multiplier': '<strong>活動特別獲點率</strong><p>請輸入 Google Play 活動詳情顯示的最終獲點率，例如「每 HK$7 3 分」。系統會比較基本獲點率與特別獲點率並使用較高者，不會把兩者相乘。</p>',
            'tooltip-amount-yen': '<strong>計算獲得積分</strong><p>試算輸入金額可獲得的預估積分。</p>',
            'tooltip-reverse-base-rate': '<strong>香港基本獲點率</strong><p>系統會依目前等級，自動帶入每 HK$7 的基本獲點率。</p>',
            'tooltip-reverse-multiplier': '<strong>活動特別獲點率</strong><p>請輸入 Google Play 活動詳情顯示的最終獲點率，例如「每 HK$7 3 分」。</p>',
            'tooltip-reverse-status': '<strong>香港各等級基本獲點率</strong><ul><li><strong>銅級:</strong> 1.0 pt / HK$7</li><li><strong>銀級:</strong> 1.25 pt / HK$7</li><li><strong>金級:</strong> 1.5 pt / HK$7</li><li><strong>鉑金級:</strong> 1.75 pt / HK$7</li><li><strong>鑽石級:</strong> 2.0 pt / HK$7</li></ul>'
        },
        uiText: {
            title: 'Google Play Points 計算器（香港）｜香港等級與消費金額試算',
            mainTitle: 'Google Play Points 計算器（香港）',
            siteAlias: '香港版 / 非官方 Play Points 試算工具',
            siteDescription: '輸入目前等級與尚欠積分，試算香港升級所需的港元消費金額。',
            tabMain: '目標等級所需金額',
            tabReverse: '依消費算積分',
            tabDiary: '每週獎賞紀錄',
            firstStepNeeded: '距離目標尚欠的積分',
            labelNeededPoints: '距離目標尚欠積分',
            sectionTitleRate: '獲點設定',
            labelBaseRate: '每 HK$7 賺取積分（自動帶入，可修改）',
            labelMultiplier: '活動特別獲點率（例：每 HK$7 3 分）',
            labelMultiplierReverse: '活動特別獲點率（例：每 HK$7 3 分）',
            warningRate: '本頁使用香港的等級與基本獲點率。若 Google Play 顯示活動特別獲點率，系統會與基本獲點率比較並採用較高者；資格、上限及啟用條件請以 Google Play 為準。',
            sectionTitleReverse: '依消費算積分',
            labelAmountYen: '消費金額（HK$）',
            amountYenPlaceholder: '例如：350',
            reverseCalculateButton: '計算積分',
            errorNeededPoints: '請在距離目標尚欠積分中輸入有效數值',
            errorRate: '用於計算的獲點率必須大於 0',
            errorRateReverse: '用於計算的獲點率必須大於 0',
            errorPromotionRate: '活動特別獲點率請輸入每 HK$7 1 至 {max} 分之間的數值（以 0.1 為單位）。',
            errorTargetConsistency: '輸入的尚欠積分超過所選目標等級的上限。',
            errorTargetConsistencyDetail: '若目標為{target}，請輸入 0 至 {max} 分；想計算其他等級請先更改「目標等級」。',
            resultLabelNeededPoints: '距離目標尚欠積分',
            resultComparisonTitle: '與一般獲點率比較',
            resultComparisonBase: '一般獲點率',
            resultComparisonSelected: '目前獲點條件',
            resultLabelRate: '套用獲點率',
            eligibleAmountSummary: '指定合資格消費金額（選填）',
            eligibleAmountLabel: '合資格積分計算金額',
            eligibleAmountHelp: '香港並無消費稅；如有不計分項目（例如運費或促銷抵用金），可在此輸入合資格商品金額。',
            errorEligibleAmount: '合資格金額須介於 0 與付款金額之間。',
            resultBasisEligible: '以合資格商品金額計算',
            resultBasisEstimate: '以付款金額估算',
            purchasePointsCheck: '購買前請先確認 Google Play 顯示的預計積分。',
            pointsBasisNote: '香港並無消費稅，但促銷抵用金等部分金額不計分。輸入付款總額僅為估算，購買前請以 Google Play 顯示的預計積分作準。',
            roundingNoteWithoutPack: '本結果不套用逐宗積分四捨五入。實際獲得積分可能因購買拆分而不同。',
            roundingNoteReverse: '系統會將輸入金額視為單宗購買並四捨五入積分。若輸入的是多宗購買總額，實際積分可能不同。',
            resultLabelEarnedPoints: '預估獲得積分',
            resultRateSourceDirect: '使用基本獲點率',
            resultRateSourceMultiplier: '採用活動特別獲點率',
            resultRateSourceSame: '兩項輸入的獲點率相同',
            purchaseCheckLabel: '購買前先確認國家／地區規則',
            purchaseCheckNote: '確認帳號地區、貨幣及適用條件',
            descriptionSectionTitle: 'Google Play Points 計算器可以做甚麼？',
            articleDrawerTitle: '香港常見問題與攻略指南',
            calculationNote: '※本頁依香港 Play Points 條件估算。今年剩餘期間以相同進度計算；實際獲點率、適用購買項目與活動條件請以 Google Play 官方畫面為準。',
            sectionTitleDiary: '每週獎賞紀錄',
            yearlyChartDescription: '只在此裝置上比較每月記錄的積分。',
            pointsPlaceholder: '積分',
            prizeLabel: '獲得的獎賞',
            prizeOptions: ['無獎賞', 'Play 抵用金', '周邊／贈品', '其他'],
            guestNotice: '提醒：每週獎賞紀錄僅儲存在此瀏覽器的本機儲存空間。清除網站資料、結束無痕瀏覽或改用其他裝置與瀏覽器時不會自動轉移；如有需要請保留匯出資料。',
            reminderTitle: '週五獎賞提醒 (日曆)',
            reminderDesc: '若帳號顯示一般每週獎賞，可設定每週五檢查獎賞頁面的提醒。',
            linkLatest: { text: '🆕 最新資訊中心 (日文)', href: '../latest/' },
            linkArticles: { text: '繁體中文指南', href: '../tw/articles/' },
            linkGames: { text: '遊戲計算（台灣規則，非香港）', href: '../tw/games/' },
            linkPrivacy: { text: '私隱政策（台灣版）', href: '/tw/privacy.html' },
            linkTerms: { text: '服務條款（台灣版）', href: '/tw/terms.html' },
            linkQA: { text: '後記與更新資訊 (日文)', href: '../info.html' },
            linkAbout: { text: '甚麼是 Play Points？', href: 'google-play-points-guide.html' },
            linkWidget: { text: '免費小工具 (日文)', href: '../embed.html' },
            linkDiscount: { text: '💡 優惠儲值指南（繁中）', href: '../tw/articles/2026-06-20-discount-gift-cards.html' },
            linkAuthor: { text: '營運者與政策（台灣版）', href: '/tw/author/katakata.html' },
            linkAttention: { text: '各國規則比較', href: '../tw/articles/google-play-points-country-differences.html' },
            calSubject: '[Google Play] 領取每週獎賞的日子！',
            calDetails: '領取您的 Google Play Points 每週獎賞並記錄在紀錄中！\nhttps://playpoint-sim.com/hk/',
            icsFilename: 'play-point-reward-reminder-hk.ics',
            tweetHashtags: '#GooglePlay積分計算器\n#PlayPoints',
            copyResultTemplate: 'Play Points 計算結果\n目標等級：{status}\n預估消費金額：約 {symbol}{yen}\n\n計算來源：Google Play Points 計算器（香港）( {url} )',
            tweetTextMain: '【Google Play 積分計算器】\n距離我的目標「{status}」還需要 {symbol}{yen}！💰',
            tweetTextReverse: '【Google Play 積分計算器】\n消費 {symbol}{yen} 大約可以獲得 {points} 分！✨'
        }
    });

    const india = cloneRegion(baseUs, {
        lang: 'en-IN',
        ...createRegionCalculationConfig('IN'),
        currencySymbol: '₹',
        currencyPosition: 'prefix',
        rateUnit: '₹5',
        tooltips: {
            'tooltip-target-status': '<strong>India Play Points level requirements:</strong><ul><li><strong>Silver:</strong> 250+ pts</li><li><strong>Gold:</strong> 1,000+ pts</li><li><strong>Platinum:</strong> 4,000+ pts</li></ul><hr><p>Google currently lists Platinum as the highest Play Points level for India. Levels and earn rates vary by country.</p>',
            'tooltip-base-rate': '<strong>India base earn rate:</strong><p>The calculator fills your level rate per ₹5 automatically. Change it only when Google Play shows a different special earn rate for an eligible promotion.</p>',
            'tooltip-multiplier': '<strong>Promotion special earn rate:</strong><p>Enter the final rate shown in Google Play, such as “3 points per ₹5.” The calculator uses the higher of the base and special rates; it does not multiply them.</p>',
            'tooltip-reverse-base-rate': '<strong>India base earn rate:</strong><p>The calculator fills your level rate per ₹5 automatically.</p>',
            'tooltip-reverse-multiplier': '<strong>Promotion special earn rate:</strong><p>Enter the final rate shown in Google Play, such as “3 points per ₹5.”</p>',
            'tooltip-reverse-status': '<strong>India base earn rate by level:</strong><ul><li><strong>Bronze:</strong> 1.0 pt / ₹5</li><li><strong>Silver:</strong> 1.1 pts / ₹5</li><li><strong>Gold:</strong> 1.2 pts / ₹5</li><li><strong>Platinum:</strong> 1.4 pts / ₹5</li></ul>'
        },
        uiText: {
            title: 'Google Play Points Calculator for India | INR level-up estimate',
            mainTitle: 'Google Play Points Calculator — India',
            siteAlias: 'India edition / unofficial Play Points calculator',
            siteDescription: 'Select your current and target levels and enter the points needed to estimate spending in Indian rupees.',
            labelBaseRate: 'Points per ₹5 (auto-filled, editable)',
            labelMultiplier: 'Promotion special earn rate (e.g. 3 pt / ₹5)',
            labelMultiplierReverse: 'Promotion special earn rate (e.g. 3 pt / ₹5)',
            warningRate: 'This page uses India-specific Play Points levels and base earn rates. If Google Play shows a special promotion rate, the calculator compares it with your base rate and uses the higher one. Check eligibility, caps, and activation in Google Play.',
            labelAmountYen: 'Amount spent (INR)',
            amountYenPlaceholder: 'e.g. 500',
            errorPromotionRate: 'Enter a special earn rate between 1 and {max} points per ₹5 (in 0.1 steps).',
            eligibleAmountSummary: 'Set eligible price before GST (optional)',
            eligibleAmountLabel: 'Eligible price before GST (excluding 18% GST)',
            eligibleAmountHelp: 'Indian Play Store prices include GST. Enter the pre-GST item price from your receipt if known, or leave blank for a rough estimate from the total above.',
            resultBasisEligible: 'Using eligible price before GST',
            pointsBasisNote: 'Google Play India prices include GST, while Play Points are calculated on the eligible item price excluding GST. Entering the total paid gives an estimate—check the points shown in Google Play before checkout.',
            purchaseCheckLabel: 'Check India & country rules before buying',
            purchaseCheckNote: 'Confirm Play country and eligibility first',
            prizeOptions: ['No prize', 'Play Points only', 'Coupon / Play credit', 'Other'],
            calculationNote: 'This estimate uses India Play Points conditions and the remaining period through December 31. Check Google Play for the latest eligible purchases, promotion terms, and earn rates.',
            // 米国版の単数形注記を引き継がず、インドの条件を書いた注記を1か月でも使う。
            calculationNoteOne: 'This estimate uses India Play Points conditions and the remaining period through December 31. Check Google Play for the latest eligible purchases, promotion terms, and earn rates.',
            linkLatest: { text: '🆕 Latest Hub (Japanese)', href: '../latest/' },
            linkArticles: { text: 'U.S. English guides', href: '../en/articles/' },
            linkGames: { text: 'Game calculators (U.S. rules, not India)', href: '../en/games/' },
            linkPrivacy: { text: 'Privacy Policy (English)', href: '/en/privacy.html' },
            linkTerms: { text: 'Terms of Service (English)', href: '/en/terms.html' },
            linkQA: { text: 'Afterword & Updates (Japanese)', href: '../info.html' },
            linkAbout: { text: 'What are Play Points?', href: 'google-play-points-guide.html' },
            articleDrawerTitle: 'Popular India Play Points Guides',
            linkWidget: { text: 'Free widget (Japanese)', href: '../embed.html' },
            linkDiscount: { text: '💡 Gift Card & Discount Guide (English)', href: '../en/articles/google-play-points-gift-cards.html' },
            linkAuthor: { text: 'Operator & Policy (English)', href: '/en/author/katakata.html' },
            linkAttention: { text: 'Country rules', href: '../en/articles/google-play-points-country-differences.html' },
            calDetails: 'Claim your Google Play Points Weekly Prize and log it!\nhttps://playpoint-sim.com/in/',
            icsFilename: 'google-play-reward-reminder-in.ics',
            copyResultTemplate: 'Google Play Points Calculator Estimate\nTarget Level: {status}\nEstimated Spending: Approx. {symbol}{yen}\n\nCalculated at {url}',
            tweetTextMain: '[Google Play Points Calculator]\nI need approx. {symbol}{yen} to reach my goal “{status}”! 💰',
            tweetTextReverse: '[Google Play Points Calculator]\nIf I spend {symbol}{yen}, I can earn approx. {points} points! ✨'
        }
    });

    return { HK: hk, IN: india };
}
