'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { replaceAssetVersion } = require('./html-replacements.cjs');

const ROOT_SERVICE_WORKER_ASSETS = [
  { versionKey: 'adPrivacyVersion', assetPath: './js/ad-url-privacy.js' },
  { versionKey: 'cssVersion', assetPath: './style.css' },
  { versionKey: 'blogCssVersion', assetPath: './blog/style.css' },
  { versionKey: 'homeScreenCssVersion', assetPath: './articles/home-screen.css' },
  { versionKey: 'regionSelectorCssVersion', assetPath: './region-selector.css' },
  { versionKey: 'visitorThanksCssVersion', assetPath: './visitor-thanks.css' },
  { versionKey: 'intlCopyOverridesVersion', assetPath: './js/intl-copy-overrides.js' },
  { versionKey: 'thirdPartyVersion', assetPath: './js/third-party.js' },
  { versionKey: 'consentVersion', assetPath: './js/consent.js' },
  { versionKey: 'weeklyRewardUiVersion', assetPath: './js/weekly-reward-ui.js' },
  { versionKey: 'homeExperienceVersion', assetPath: './js/home-experience.js' },
  { versionKey: 'analyticsCoreVersion', assetPath: './js/analytics-core.js' },
  { versionKey: 'mainCalculatorUiVersion', assetPath: './js/main-calculator-ui.js' },
  { versionKey: 'mainVersion', assetPath: './js/main.js' },
  { versionKey: 'appModuleRevision', assetPath: './js/app-modules' }
];

const APP_MODULE_FILES = [
  'js/ad-url-privacy.js',
  'js/analytics-core.js',
  'js/config.js',
  'js/region-navigation.js',
  'js/region-expansion-config.js',
  'js/result-navigation-config.js',
  'region-selector.css',
  'js/language-suggestion.js',
  'js/first-view.js',
  'js/calendar-reminder.js',
  'js/pwa-install.js',
  'js/home-screen-install.js',
  'js/widget-referral.js',
  'js/service-worker-registration.js',
  'js/calculator-funnel-analytics.js',
  'js/ui.js',
  'js/home-experience.js',
  'images/flags/jp.svg',
  'images/flags/us.svg',
  'images/flags/kr.svg',
  'images/flags/tw.svg',
  'images/flags/hk.svg',
  'images/flags/in.svg',
  'images/calculation-flow-compact.svg',
  'js/home-back-to-top.js',
  'js/diary.js',
  'js/storage-write-lock.js',
  'js/weekly-experience-copy.js',
  'js/calculator.js',
  'js/calculator-core.js',
  'js/calculator-result-view.js',
  'js/region-rules.js',
  'js/share.js',
  'js/main-calculator-ui.js'
];

function createRootServiceWorkerCacheRevision(versions, assets = ROOT_SERVICE_WORKER_ASSETS) {
  const fingerprint = assets
    .map(({ versionKey, assetPath }) => assetPath + ':' + (versions[versionKey] || 'unversioned'))
    .join('|');

  return crypto.createHash('sha256').update(fingerprint).digest('hex').slice(0, 8);
}

function readTextIfExists(filePath) {
  if (!fs.existsSync(filePath)) return '';
  return fs.readFileSync(filePath, 'utf8');
}

function createAppModuleRevision(rootDir, files = APP_MODULE_FILES) {
  const fingerprint = files
    .map(relativePath => relativePath + ':' + readTextIfExists(path.join(rootDir, relativePath)).replace(/\r\n/g, '\n'))
    .join('|');
  return crypto.createHash('sha256').update(fingerprint).digest('hex').slice(0, 8);
}

function createFileRevision(rootDir, relativePath) {
  const content = readTextIfExists(path.join(rootDir, relativePath)).replace(/\r\n/g, '\n');
  return content
    ? crypto.createHash('sha256').update(content).digest('hex').slice(0, 10)
    : '';
}

function extractVersion(content, pattern) {
  const match = content.match(pattern);
  return match ? match[1] : '';
}

function replaceOptionalAssetVersion(content, assetPath, version) {
  if (!version) return content;
  const escapedAssetPath = assetPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return content.replace(
    new RegExp(`${escapedAssetPath}(?:\\?v=[a-zA-Z0-9_-]+)?`, 'g'),
    `${assetPath}?v=${version}`
  );
}

function syncMainCalculatorUiImportVersion(rootDir, version) {
  const mainJsPath = path.join(rootDir, 'js/main.js');
  if (!fs.existsSync(mainJsPath) || !version) return;

  const currentContent = fs.readFileSync(mainJsPath, 'utf8');
  const updatedContent = replaceOptionalAssetVersion(currentContent, './main-calculator-ui.js', version);
  if (updatedContent === currentContent) return;

  fs.writeFileSync(mainJsPath, updatedContent, 'utf8');
  console.log(`Synchronized main calculator UI import to v=${version}`);
}

function syncServiceWorkerRegistration(rootDir) {
  const candidatePaths = [
    'js/service-worker-registration.js',
    'js/main.js'
  ];
  const targetRelativePath = candidatePaths.find((candidate) => {
    const candidatePath = path.join(rootDir, candidate);
    return fs.existsSync(candidatePath)
      && fs.readFileSync(candidatePath, 'utf8').includes('navigator.serviceWorker.register');
  });
  if (!targetRelativePath) return;

  const targetPath = path.join(rootDir, targetRelativePath);
  const currentContent = fs.readFileSync(targetPath, 'utf8');
  if (currentContent.includes("updateViaCache: 'none'")) return;

  const oldRegistration = `navigator.serviceWorker.register(swPath)\n                    .then(reg => console.log('ServiceWorker registered successfully:', reg.scope))`;
  const newRegistration = `navigator.serviceWorker.register(swPath, { updateViaCache: 'none' })\n                    .then((reg) => {\n                        console.log('ServiceWorker registered successfully:', reg.scope);\n                        void reg.update().catch(err => console.warn('ServiceWorker update check failed:', err));\n                    })`;
  const updatedContent = currentContent.replace(oldRegistration, newRegistration);

  if (updatedContent === currentContent) {
    throw new Error(`Service Worker登録処理を更新できませんでした: ${targetRelativePath}`);
  }

  fs.writeFileSync(targetPath, updatedContent, 'utf8');
  console.log(`Enabled immediate Service Worker update checks in ${targetRelativePath}.`);
}

function collectAssetVersions(rootDir) {
  const adPrivacyVersion = createFileRevision(rootDir, 'js/ad-url-privacy.js');
  const cssVersion = createFileRevision(rootDir, 'style.css');
  const regionSelectorCssVersion = createFileRevision(rootDir, 'region-selector.css');
  const analyticsCoreVersion = createFileRevision(rootDir, 'js/analytics-core.js');
  const consentVersion = createFileRevision(rootDir, 'js/consent.js');
  const mainCalculatorUiVersion = createFileRevision(rootDir, 'js/main-calculator-ui.js');
  const mainVersion = createFileRevision(rootDir, 'js/main.js');
  const thirdPartyVersion = createFileRevision(rootDir, 'js/third-party.js');
  const homeExperienceVersion = createFileRevision(rootDir, 'js/home-experience.js');
  const intentTrackingVersion = createFileRevision(rootDir, 'js/intent-tracking.js');
  const weeklyRewardUiVersion = createFileRevision(rootDir, 'js/weekly-reward-ui.js');
  const weeklyRewardUiCssVersion = createFileRevision(rootDir, 'weekly-reward-ui.css');
  const blogCssVersion = createFileRevision(rootDir, 'blog/style.css');
  const blogScriptVersion = createFileRevision(rootDir, 'blog/script.js');
  const blogComponentsVersion = createFileRevision(rootDir, 'blog/components.js');
  const blogCommonComponentsCssVersion = createFileRevision(rootDir, 'blog/common-components.css');
  const articleSharedCssVersion = createFileRevision(rootDir, 'articles/article-shared.css');
  const articleScriptVersion = createFileRevision(rootDir, 'blog/article.js');

  return {
    adPrivacyVersion,
    analyticsCoreVersion,
    articleScriptVersion,
    articleSharedCssVersion,
    blogComponentsVersion,
    blogCommonComponentsCssVersion,
    blogCssVersion,
    blogScriptVersion,
    consentVersion,
    cssVersion,
    homeExperienceVersion,
    homeScreenCssVersion: createFileRevision(rootDir, 'articles/home-screen.css'),
    intlCopyOverridesVersion: createFileRevision(rootDir, 'js/intl-copy-overrides.js'),
    intentTrackingVersion,
    mainCalculatorUiVersion,
    mainVersion,
    regionSelectorCssVersion,
    thirdPartyVersion,
    visitorThanksCssVersion: createFileRevision(rootDir, 'visitor-thanks.css'),
    weeklyRewardUiCssVersion,
    weeklyRewardUiVersion,
    appModuleRevision: createAppModuleRevision(rootDir)
  };
}

function syncServiceWorkerAssetVersions(swContent, versions, assets = ROOT_SERVICE_WORKER_ASSETS) {
  let content = swContent;

  for (const { versionKey, assetPath } of assets) {
    content = replaceOptionalAssetVersion(content, assetPath, versions[versionKey]);
  }

  return content;
}

function syncRootServiceWorker(rootDir, assetVersion, versions) {
  const swPath = path.join(rootDir, 'sw.js');
  if (!fs.existsSync(swPath)) return;

  let swContent = fs.readFileSync(swPath, 'utf8');
  const cacheRevision = createRootServiceWorkerCacheRevision(versions);
  const newCacheName = `playpoint-calc-v${assetVersion}-${cacheRevision}`;
  swContent = swContent.replace(/const CACHE_NAME = '[^']+';/, `const CACHE_NAME = '${newCacheName}';`);
  swContent = replaceOptionalAssetVersion(
    swContent,
    './js/main-calculator-ui.js',
    versions.mainCalculatorUiVersion
  );
  swContent = syncServiceWorkerAssetVersions(swContent, versions);

  fs.writeFileSync(swPath, swContent, 'utf8');
  console.log(`Successfully synchronized sw.js cache. CACHE_NAME=${newCacheName}`);
}

function syncThirdPartyConsentVersion(rootDir, consentVersion) {
  const thirdPartyJsPath = path.join(rootDir, 'js/third-party.js');
  if (!fs.existsSync(thirdPartyJsPath) || !consentVersion) return;

  let content = fs.readFileSync(thirdPartyJsPath, 'utf8');
  content = content.replace(/js\/consent\.js\?v=[a-zA-Z0-9_-]+/g, `js/consent.js?v=${consentVersion}`);

  fs.writeFileSync(thirdPartyJsPath, content, 'utf8');
  console.log(`Successfully synchronized consent.js version in third-party.js to v=${consentVersion}`);
}

function syncSharedRuntimeAssetVersions(rootDir, versions) {
  const targets = [
    { file: 'js/third-party.js', replacements: [
      ['js/consent.js', versions.consentVersion],
      ['js/analytics-core.js', versions.analyticsCoreVersion],
      ['js/weekly-reward-ui.js', versions.weeklyRewardUiVersion]
    ] },
    { file: 'js/weekly-reward-ui.js', replacements: [
      ['weekly-reward-ui.css', versions.weeklyRewardUiCssVersion]
    ] },
    { file: 'js/config.js', replacements: [
      ['analytics-core.js', versions.analyticsCoreVersion]
    ] },
    { file: 'js/main.js', replacements: [
      ['analytics-core.js', versions.analyticsCoreVersion]
    ] },
    { file: 'js/intl-copy-overrides.js', replacements: [
      ['analytics-core.js', versions.analyticsCoreVersion]
    ] },
    { file: 'js/points-cost.js', replacements: [
      ['analytics-core.js', versions.analyticsCoreVersion]
    ] },
    { file: 'js/ui.js', replacements: [
      ['/js/home-experience.js', versions.homeExperienceVersion]
    ] },
    { file: 'blog/components.js', replacements: [
      ['js/consent.js', versions.consentVersion],
      ['js/analytics-core.js', versions.analyticsCoreVersion],
      ['blog/common-components.css', versions.blogCommonComponentsCssVersion]
    ] }
  ];

  for (const target of targets) {
    const targetPath = path.join(rootDir, target.file);
    if (!fs.existsSync(targetPath)) continue;
    let content = fs.readFileSync(targetPath, 'utf8');
    for (const [assetPath, version] of target.replacements) {
      content = replaceOptionalAssetVersion(content, assetPath, version);
    }
    fs.writeFileSync(targetPath, content, 'utf8');
  }
  console.log('Successfully synchronized shared analytics and component asset versions.');
}

function syncServiceWorkerAssets(rootDir, assetVersion) {
  const mainCalculatorUiVersion = createFileRevision(rootDir, 'js/main-calculator-ui.js');
  syncMainCalculatorUiImportVersion(rootDir, mainCalculatorUiVersion);
  syncServiceWorkerRegistration(rootDir);

  let versions = collectAssetVersions(rootDir);
  syncSharedRuntimeAssetVersions(rootDir, versions);
  versions = collectAssetVersions(rootDir);
  syncRootServiceWorker(rootDir, assetVersion, versions);
  return versions;
}

module.exports = {
  APP_MODULE_FILES,
  ROOT_SERVICE_WORKER_ASSETS,
  collectAssetVersions,
  createAppModuleRevision,
  createFileRevision,
  createRootServiceWorkerCacheRevision,
  extractVersion,
  replaceOptionalAssetVersion,
  syncMainCalculatorUiImportVersion,
  syncRootServiceWorker,
  syncServiceWorkerAssetVersions,
  syncServiceWorkerAssets,
  syncServiceWorkerRegistration,
  syncSharedRuntimeAssetVersions,
  syncThirdPartyConsentVersion
};
