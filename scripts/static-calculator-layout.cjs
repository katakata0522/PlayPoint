'use strict';

const { SIMPLIFIED_CALCULATOR_COPY } = require('../js/main-calculator-ui.js');
const { getRegionRule } = require('../js/region-rules.js');

const STATIC_LABELS = Object.freeze({
  baseRate: '100円あたりの獲得率（自動入力・編集可）',
  multiplier: 'キャンペーン特別獲得率（1〜15pt/100円、例：3）'
});

const ADVANCED_SETTINGS_ID = 'calculator-advanced-settings';
const ADVANCED_SETTINGS_BODY_ID = 'calculator-advanced-settings-body';
const ADVANCED_SETTINGS_STYLE_ID = 'playpoint-first-view-critical';
const ADVANCED_SETTINGS_STATE_SCRIPT_ID = 'playpoint-first-view-state';

const ADVANCED_SETTINGS_COPY = '獲得率・キャンペーンを調整（任意）';

const ADVANCED_SETTINGS_CRITICAL_STYLE = `<style id="${ADVANCED_SETTINGS_STYLE_ID}">
#main-calculator-inputs{display:flex;flex-direction:column}
.calculator-section-header{display:flex;align-items:center;justify-content:space-between;gap:6px 10px;flex-wrap:wrap;margin:0 0 12px;padding-bottom:8px;border-bottom:1px solid #e5e7eb}
.calculator-section-header>h2{margin:0;padding:0;border:0}
.calculator-last-value{display:inline-flex;align-items:center;gap:.4em;flex-wrap:wrap;margin:0;font-size:.82rem;line-height:1.4;color:var(--muted-text-color,#475569)}
.calculator-last-value[hidden]{display:none!important}
.calculator-last-value__reuse{display:inline-flex;align-items:center;min-height:36px;margin:0;padding:2px 10px;appearance:none;border:1px solid rgba(11,87,208,.24);border-radius:999px;background:#eef4ff;color:var(--link-color,#0b57d0);font:inherit;font-weight:700;text-align:center;text-decoration:none;cursor:pointer;box-shadow:none}
@media(max-width:480px){.calculator-section-header>h2{font-size:1.1rem}.calculator-last-value{font-size:.76rem;gap:.3em}.calculator-last-value__reuse{padding:2px 8px}}
.calculator-last-value__reuse:hover:not(:disabled){background:#dbeafe;color:#0842a0}
.calculator-last-value__reuse:active{transform:none}
.calculator-last-value__reuse:focus-visible{outline:3px solid var(--input-focus-border-color,#005fcc);outline-offset:2px}
#main-calculator-inputs>#calculateButton{order:1;margin-top:1em}
#main-calculator-inputs>#calculator-advanced-settings{order:2}
.calculator-advanced-settings{display:block;margin-top:.85em}
.calculator-advanced-settings__toggle{display:flex;align-items:center;justify-content:space-between;gap:.75em;width:100%;min-height:46px;margin:0;padding:.65em .8em;box-sizing:border-box;border:1px solid rgba(11,87,208,.22);border-radius:8px;background:rgba(11,87,208,.055);color:var(--text-color,#1f2937);box-shadow:none;font:inherit;font-weight:700;text-align:left;cursor:pointer}
@media(max-width:480px){.calculator-advanced-settings__toggle{padding:.55em .7em;gap:.45em;font-size:.875rem;line-height:1.35}}
.calculator-advanced-settings__toggle:hover:not(:disabled){background:rgba(11,87,208,.1);color:var(--text-color,#1f2937);box-shadow:none;transform:none}
.calculator-advanced-settings__toggle:focus-visible{outline:3px solid var(--input-focus-border-color,#005fcc);outline-offset:2px}
.calculator-advanced-settings__chevron{flex:0 0 auto;font-size:.9em;transition:transform .18s ease}
.calculator-advanced-settings.is-open .calculator-advanced-settings__chevron,html[data-playpoint-advanced-settings="open"] .calculator-advanced-settings__chevron{transform:rotate(180deg)}
.calculator-advanced-settings__body{display:block;margin-top:.7em}
.calculator-advanced-settings:not(.is-open) .calculator-advanced-settings__body{position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;clip-path:inset(50%)!important;white-space:nowrap!important}
html[data-playpoint-advanced-settings="open"] .calculator-advanced-settings:not(.is-open) .calculator-advanced-settings__body{position:static!important;width:auto!important;height:auto!important;margin-top:.7em!important;padding:initial!important;overflow:visible!important;clip:auto!important;clip-path:none!important;white-space:normal!important}
.region-switch [data-region-recommended="true"]{outline:2px solid var(--input-focus-border-color,#005fcc);outline-offset:2px;box-shadow:0 0 0 1px color-mix(in srgb,var(--section-bg-color,#fff) 80%,transparent)}
@media(prefers-reduced-motion:reduce){.calculator-advanced-settings__chevron{transition:none}}
</style>`;

// multiplier付き共有URLはbodyを描画する前に初期状態を決め、JS到着後の展開によるCLSを防ぐ。
const ADVANCED_SETTINGS_STATE_SCRIPT = `<script id="${ADVANCED_SETTINGS_STATE_SCRIPT_ID}">(function(){try{var p=new URLSearchParams(location.search);if(p.get('mode')==='main'&&(Number(p.get('multiplier'))>1||Number(p.get('baseRate'))>0)){document.documentElement.dataset.playpointAdvancedSettings='open';}}catch(e){}})();</script>`;

function findBalancedElementRange(content, openingIndex, tagName) {
  if (openingIndex < 0) return null;
  const tagPattern = new RegExp(`<\\/?${tagName}\\b[^>]*>`, 'gi');
  tagPattern.lastIndex = openingIndex;
  let depth = 0;
  let first = true;

  for (let match = tagPattern.exec(content); match; match = tagPattern.exec(content)) {
    if (first && match.index !== openingIndex) return null;
    first = false;
    const isClosingTag = /^<\//.test(match[0]);
    const isSelfClosingTag = /\/>$/.test(match[0]);
    if (isClosingTag) depth -= 1;
    else if (!isSelfClosingTag) depth += 1;
    if (depth === 0) return { start: openingIndex, end: tagPattern.lastIndex };
  }
  return null;
}

function findLabelRange(content, inputId) {
  const labelPattern = new RegExp(`<label\\b[^>]*\\bfor=["']${inputId}["'][^>]*>`, 'i');
  const match = labelPattern.exec(content);
  return match ? findBalancedElementRange(content, match.index, 'label') : null;
}

function findInputRange(content, inputId) {
  const inputPattern = new RegExp(`<input\\b[^>]*\\bid=["']${inputId}["'][^>]*>`, 'i');
  const match = inputPattern.exec(content);
  return match ? { start: match.index, end: match.index + match[0].length } : null;
}

function findWarningRange(content) {
  const warningPattern = /<div\b[^>]*\bdata-lang-key=["']warningRate["'][^>]*>/i;
  const match = warningPattern.exec(content);
  return match ? findBalancedElementRange(content, match.index, 'div') : null;
}

function findContainingSectionRange(content, childIndex) {
  const sectionOpening = '<div class="section">';
  const openingIndex = content.lastIndexOf(sectionOpening, childIndex);
  return findBalancedElementRange(content, openingIndex, 'div');
}

function decorateStaticLabels(content) {
  return content
    .replace(
      /<span\b[^>]*(?:\bdata-lang-key=["']labelBaseRate["']|\bdata-simplified-calculator-copy=["']baseRateLabel["'])[^>]*>[\s\S]*?<\/span>/i,
      `<span id="baseRate-caption" data-simplified-calculator-copy="baseRateLabel">${STATIC_LABELS.baseRate}</span>`
    )
    .replace(
      /<span\b[^>]*(?:\bdata-lang-key=["']labelMultiplier["']|\bdata-simplified-calculator-copy=["']multiplierLabel["'])[^>]*>[\s\S]*?<\/span>/i,
      `<span id="multiplier-caption" data-simplified-calculator-copy="multiplierLabel">${STATIC_LABELS.multiplier}</span>`
    );
}

function escapeOptionText(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function populateStaticStatusSelects(content, region = 'JP', { statusUp = '昇格', lang = 'ja' } = {}) {
  const rule = getRegionRule(region);
  const statusOptions = rule.tiers
    .map((tier, index) => `<option value="${tier.rate}"${index === 0 ? ' selected' : ''}>${escapeOptionText(tier.label)}</option>`)
    .join('');
  const targetOptions = rule.tiers
    .slice(1)
    .map((tier, index) => {
      const label = `${tier.label} (${statusUp}) (${tier.threshold.toLocaleString(lang)}pt)`;
      return `<option value="${tier.threshold}" data-status-label="${escapeOptionText(tier.label)}" data-rank-key="${escapeOptionText(tier.id)}" data-target-kind="upgrade"${index === 0 ? ' selected' : ''}>${escapeOptionText(label)}</option>`;
    })
    .join('');

  return content
    .replace(/<input\b[^>]*\bid="(?:multiplier|reverseMultiplier)"[^>]*>/g,
      input => input.replace(/\bmax="[^"]*"/, `max="${rule.maxPromotionRate}"`))
    .replace(/(<select\b[^>]*\bid="currentStatus"[^>]*>)[\s\S]*?(<\/select>)/i, `$1${statusOptions}$2`)
    .replace(/(<select\b[^>]*\bid="reverseStatus"[^>]*>)[\s\S]*?(<\/select>)/i, `$1${statusOptions}$2`)
    .replace(/(<select\b[^>]*\bid="targetStatus"[^>]*>)[\s\S]*?(<\/select>)/i, `$1${targetOptions}$2`);
}

function markStaticLayout(content) {
  return content.replace(
    /<div id="mainMode"([^>]*)>/,
    (match, attributes) => attributes.includes('data-visible-base-rate-layout=')
      ? match
      : `<div id="mainMode"${attributes} data-visible-base-rate-layout="true">`
  );
}

function ensureStaticNeededPointsHint(content) {
  const hintId = 'needed-points-hint';
  const hint = `<p id="${hintId}" class="rounding-assumption-note" data-simplified-calculator-copy="neededPointsHint">${SIMPLIFIED_CALCULATOR_COPY.JP.neededPointsHint}</p>`;
  const existingHint = /<p\b[^>]*\bid=["']needed-points-hint["'][^>]*>[\s\S]*?<\/p>/i;
  const hasHint = existingHint.test(content);
  if (hasHint) content = content.replace(existingHint, () => hint);

  // 初回描画から説明文の高さと読み上げの関連付けを確保する。
  return content.replace(/<input\b[^>]*\bid=["']neededPoints["'][^>]*>/i, input => {
    const describedBy = /\baria-describedby=(["'])(.*?)\1/i;
    const existing = describedBy.exec(input);
    const ids = new Set((existing?.[2] || '').split(/\s+/).filter(Boolean));
    ids.add(hintId);
    const attribute = `aria-describedby="${[...ids].join(' ')}"`;
    const updated = existing ? input.replace(describedBy, attribute) : input.replace(/\s*\/?>$/, ` ${attribute}>`);
    return hasHint ? updated : `${updated}\n            ${hint}`;
  });
}

function buildAdvancedSettingsToggle() {
  return `<button type="button" class="calculator-advanced-settings__toggle" aria-controls="${ADVANCED_SETTINGS_BODY_ID}" aria-expanded="false"><span data-simplified-calculator-copy="advancedSettingsLabel">${ADVANCED_SETTINGS_COPY}</span><span class="calculator-advanced-settings__chevron" aria-hidden="true">⌄</span></button>`;
}

function normalizeAdvancedSettingsToggle(content) {
  const openingPattern = /<button\b[^>]*\bclass=["'][^"']*calculator-advanced-settings__toggle[^"']*["'][^>]*>/i;
  const match = openingPattern.exec(content);
  if (!match) return content;
  const range = findBalancedElementRange(content, match.index, 'button');
  if (!range) throw new Error('詳細設定トグルの範囲を取得できません。');
  return `${content.slice(0, range.start)}${buildAdvancedSettingsToggle()}${content.slice(range.end)}`;
}

function replaceElementById(content, tagName, id, replacement) {
  const opening = `<${tagName} id="${id}">`;
  const start = content.indexOf(opening);
  if (start < 0) return { content, replaced: false };
  const closing = `</${tagName}>`;
  const end = content.indexOf(closing, start + opening.length);
  if (end < 0) throw new Error(`${id} の終了タグを取得できません。`);
  return {
    content: `${content.slice(0, start)}${replacement}${content.slice(end + closing.length)}`,
    replaced: true
  };
}

function ensureCriticalFirstViewAssets(content) {
  if (!content.includes('</head>')) return content;
  const additions = [];

  const styleResult = replaceElementById(
    content,
    'style',
    ADVANCED_SETTINGS_STYLE_ID,
    ADVANCED_SETTINGS_CRITICAL_STYLE
  );
  content = styleResult.content;
  if (!styleResult.replaced) additions.push(ADVANCED_SETTINGS_CRITICAL_STYLE);

  const stateResult = replaceElementById(
    content,
    'script',
    ADVANCED_SETTINGS_STATE_SCRIPT_ID,
    ADVANCED_SETTINGS_STATE_SCRIPT
  );
  content = stateResult.content;
  if (!stateResult.replaced) additions.push(ADVANCED_SETTINGS_STATE_SCRIPT);

  if (!additions.length) return content;
  return content.replace('</head>', `${additions.map(item => `    ${item}`).join('\n    ')}\n</head>`);
}

function ensureStaticAdvancedSettings(content) {
  if (content.includes(`id="${ADVANCED_SETTINGS_ID}"`)) {
    content = normalizeAdvancedSettingsToggle(content);
    return ensureCriticalFirstViewAssets(content);
  }

  const baseRateLabelRange = findLabelRange(content, 'baseRate');
  const warningRange = findWarningRange(content);
  if (!baseRateLabelRange || !warningRange || warningRange.end <= baseRateLabelRange.start) {
    throw new Error('詳細設定の静的化に必要な範囲を取得できません。');
  }

  const fields = content.slice(baseRateLabelRange.start, warningRange.end);
  const wrapper = [
    `<div id="${ADVANCED_SETTINGS_ID}" class="calculator-advanced-settings">`,
    `    ${buildAdvancedSettingsToggle()}`,
    `    <div id="${ADVANCED_SETTINGS_BODY_ID}" class="calculator-advanced-settings__body" role="group">`,
    fields,
    '    </div>',
    '</div>'
  ].join('\n');

  content = `${content.slice(0, baseRateLabelRange.start)}${wrapper}${content.slice(warningRange.end)}`;
  return ensureCriticalFirstViewAssets(content);
}

function convertLegacyCalculatorLayout(content) {
  const neededPointsRange = findInputRange(content, 'neededPoints');
  const baseRateLabelRange = findLabelRange(content, 'baseRate');
  const baseRateInputRange = findInputRange(content, 'baseRate');
  const multiplierLabelRange = findLabelRange(content, 'multiplier');
  const multiplierInputRange = findInputRange(content, 'multiplier');
  const warningRange = findWarningRange(content);
  const requiredRanges = {
    neededPointsRange,
    baseRateLabelRange,
    baseRateInputRange,
    multiplierLabelRange,
    multiplierInputRange,
    warningRange
  };
  for (const [name, range] of Object.entries(requiredRanges)) {
    if (!range) throw new Error(`通常計算の静的化に必要な範囲を取得できません: ${name}`);
  }

  const rateSectionRange = findContainingSectionRange(content, baseRateLabelRange.start);
  if (!rateSectionRange) throw new Error('還元設定セクションを取得できません。');

  const packInputRange = findInputRange(content, 'pack-amount');
  let packSettingsRange = null;
  if (packInputRange) {
    const packSettingsOpening = content.lastIndexOf('<div class="option-settings">', packInputRange.start);
    packSettingsRange = findBalancedElementRange(content, packSettingsOpening, 'div');
    if (!packSettingsRange) throw new Error('平均パック額の設定範囲を取得できません。');
  }

  const insertedFields = [
    decorateStaticLabels(content.slice(baseRateLabelRange.start, baseRateLabelRange.end)),
    content.slice(baseRateInputRange.start, baseRateInputRange.end),
    decorateStaticLabels(content.slice(multiplierLabelRange.start, multiplierLabelRange.end)),
    content.slice(multiplierInputRange.start, multiplierInputRange.end),
    content.slice(warningRange.start, warningRange.end)
  ].join('\n\n');

  for (const range of [rateSectionRange, packSettingsRange].filter(Boolean).sort((a, b) => b.start - a.start)) {
    content = `${content.slice(0, range.start)}${content.slice(range.end)}`;
  }
  content = content.replace(/^[ \t]*<!-- オプション設定（平均パック額） -->[ \t]*\r?\n?/gm, '');

  const refreshedNeededPointsRange = findInputRange(content, 'neededPoints');
  if (!refreshedNeededPointsRange) throw new Error('必要ポイント入力欄を再取得できません。');
  return `${content.slice(0, refreshedNeededPointsRange.end)}\n\n${insertedFields}${content.slice(refreshedNeededPointsRange.end)}`;
}

function ensurePrimaryActionSourceOrder(content) {
  const advancedToken = `<div id="${ADVANCED_SETTINGS_ID}"`;
  let advancedIndex = content.indexOf(advancedToken);
  const buttonPattern = /<button\b[^>]*\bid=["']calculateButton["'][^>]*>/i;
  const buttonMatch = buttonPattern.exec(content);
  if (!buttonMatch || advancedIndex < 0 || buttonMatch.index < advancedIndex) return content;

  const buttonRange = findBalancedElementRange(content, buttonMatch.index, 'button');
  if (!buttonRange) throw new Error('計算ボタンの範囲を取得できません。');
  const button = content.slice(buttonRange.start, buttonRange.end);
  content = content.slice(0, buttonRange.start) + content.slice(buttonRange.end);
  advancedIndex = content.indexOf(advancedToken);
  if (advancedIndex < 0) throw new Error('詳細設定の挿入位置を再取得できません。');
  return content.slice(0, advancedIndex) + button + '\n            ' + content.slice(advancedIndex);
}

function validateStaticLayout(content) {
  const requiredTokens = [
    'data-visible-base-rate-layout="true"',
    'id="currentStatus"',
    'id="targetStatus"',
    'id="neededPoints"',
    'id="baseRate"',
    'id="multiplier"',
    'data-simplified-calculator-copy="baseRateLabel"',
    'data-simplified-calculator-copy="multiplierLabel"',
    `id="${ADVANCED_SETTINGS_ID}"`,
    `id="${ADVANCED_SETTINGS_BODY_ID}"`,
    'calculator-advanced-settings__toggle'
  ];
  if (content.includes('</head>')) {
    requiredTokens.push(`id="${ADVANCED_SETTINGS_STYLE_ID}"`, `id="${ADVANCED_SETTINGS_STATE_SCRIPT_ID}"`);
  }

  for (const token of requiredTokens) {
    if (!content.includes(token)) throw new Error(`通常計算の静的レイアウトに必要な要素がありません: ${token}`);
  }
  if (content.includes('id="pack-amount"')) throw new Error('通常計算に平均パック額の入力欄が残っています。');

  // DOM順はスマホの主要Jobを優先する。デスクトップではCSS orderで
  // 詳細設定を計算ボタンより先に見せるため、静的HTMLは
  // 必要ポイント → 計算 → 任意設定 の順を正本とする。
  const positions = [
    'id="currentStatus"',
    'id="targetStatus"',
    'id="neededPoints"',
    'id="calculateButton"',
    `id="${ADVANCED_SETTINGS_ID}"`,
    'id="baseRate"',
    'id="multiplier"'
  ].map(token => content.indexOf(token));
  if (positions.some(position => position < 0)
      || positions.some((position, index) => index > 0 && position <= positions[index - 1])) {
    throw new Error('通常計算の入力順序が想定どおりではありません。');
  }
}

function ensureStaticCalculatorLayout(indexHtml) {
  let content = markStaticLayout(indexHtml);
  if (!indexHtml.includes('data-visible-base-rate-layout="true"')) {
    content = convertLegacyCalculatorLayout(content);
  }
  if (content.includes('</head>') && !content.includes('data-region-selector-style')) content = content.replace('</head>', '<link rel="stylesheet" href="/region-selector.css" data-region-selector-style="true">\n</head>');
  content = decorateStaticLabels(content);
  content = populateStaticStatusSelects(content, 'JP', { statusUp: '昇格', lang: 'ja' });
  content = ensureStaticNeededPointsHint(content);
  content = ensureStaticAdvancedSettings(content);
  content = ensurePrimaryActionSourceOrder(content);
  content = content.replace(/(<div\b[^>]*id="mainMode"[^>]*>\s*<div) class="section"/, '$1 id="main-calculator-inputs" class="section"');
  content = content.replace(/[ \t]+(?=\r?$)/gm, '');
  validateStaticLayout(content);
  return content;
}

module.exports = {
  ADVANCED_SETTINGS_BODY_ID,
  ADVANCED_SETTINGS_ID,
  ADVANCED_SETTINGS_STYLE_ID,
  STATIC_LABELS,
  decorateStaticLabels,
  ensureStaticAdvancedSettings,
  ensureStaticCalculatorLayout,
  findBalancedElementRange,
  populateStaticStatusSelects,
  validateStaticLayout
};
