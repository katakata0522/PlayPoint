'use strict';

// mainより先に評価される地域別入口でも旧configに計測保護を任せない。
import './analytics-core.js?v=8c30c353a7';
import { CONFIGS } from './config.js';

// 静的生成の正本と、実行時に data-lang-key へ再適用される文言を同じ表現にそろえる。
if (CONFIGS.US?.uiText) {
    CONFIGS.US.uiText.tabDiary = 'Weekly Prizes Log';
    CONFIGS.US.uiText.sectionTitleDiary = 'Weekly Prizes Log';
}

if (CONFIGS.KR?.uiText) {
    CONFIGS.KR.uiText.title = 'Google Play Points 계산기 | 다음 등급까지 얼마가 필요할까?';
    CONFIGS.KR.uiText.tabMain = '목표 등급까지 금액';
    CONFIGS.KR.uiText.tabReverse = '결제액으로 포인트';
    CONFIGS.KR.uiText.tabDiary = '주간 혜택 기록';
    CONFIGS.KR.uiText.sectionTitleReverse = '결제액으로 포인트 계산';
    CONFIGS.KR.uiText.sectionTitleDiary = '주간 혜택 기록';
}

if (CONFIGS.TW?.uiText) {
    CONFIGS.TW.uiText.tabMain = '目標等級所需金額';
    CONFIGS.TW.uiText.tabReverse = '依消費算點數';
    CONFIGS.TW.uiText.tabDiary = '每週獎勵紀錄';
    CONFIGS.TW.uiText.sectionTitleReverse = '依消費算點數';
    CONFIGS.TW.uiText.sectionTitleDiary = '每週獎勵紀錄';
}

if (CONFIGS.HK?.uiText) {
    CONFIGS.HK.uiText.tabMain = '目標等級所需金額';
    CONFIGS.HK.uiText.tabReverse = '依消費算積分';
    CONFIGS.HK.uiText.tabDiary = '每週獎賞紀錄';
    CONFIGS.HK.uiText.sectionTitleReverse = '依消費算積分';
    CONFIGS.HK.uiText.sectionTitleDiary = '每週獎賞紀錄';
}

if (CONFIGS.IN?.uiText) {
    CONFIGS.IN.uiText.tabDiary = 'Weekly Prizes Log';
    CONFIGS.IN.uiText.sectionTitleDiary = 'Weekly Prizes Log';
}
