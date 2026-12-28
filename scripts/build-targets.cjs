'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { getIntlContentExpansionFiles } = require('./intl-content-expansion.cjs');
const { getIntlSeoFiles } = require('./intl-seo-pages.cjs');
const { EDITORIAL_TARGETS } = require('./article-editorial-structure.cjs');
const { getGamePageHtmlFiles } = require('./game-page-targets.cjs');
const { INTERNATIONAL_LOCALES } = require('./locale-ids.cjs');
const {
  CONTENT_DATE_OVERRIDES,
  isGeneratedGamePagePath
} = require('./content-dates.cjs');

const rootDir = path.resolve(__dirname, '..');
const excludedPublicDirectories = new Set(['.git', '.github', 'docs', 'node_modules', 'scripts', 'tests']);
const localeKeys = INTERNATIONAL_LOCALES;
const internationalArticleDirectories = localeKeys.map(locale => `${locale}/articles`);

function getPublicHtmlFiles(currentDir = rootDir) {
  return fs.readdirSync(currentDir, { withFileTypes: true }).flatMap(entry => {
    if (entry.isDirectory() && excludedPublicDirectories.has(entry.name)) return [];
    const absolutePath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) return getPublicHtmlFiles(absolutePath);
    if (!entry.isFile() || !entry.name.endsWith('.html')) return [];
    return [path.relative(rootDir, absolutePath).replaceAll('\\', '/')];
  });
}

const publicHtmlFiles = getPublicHtmlFiles();
const articleHtmlFiles = ['articles', ...internationalArticleDirectories]
  .flatMap(directory => {
    const absoluteDirectory = path.join(rootDir, directory);
    if (!fs.existsSync(absoluteDirectory)) return [];
    return fs.readdirSync(absoluteDirectory)
      .filter(file => file.endsWith('.html'))
      .map(file => `${directory}/${file}`);
  });

const generatedLocaleFiles = localeKeys
  .map(locale => `${locale}/index.html`);

function getStaticSyncedHtmlFiles() {
  return Object.keys(CONTENT_DATE_OVERRIDES)
    .filter(file => !isGeneratedGamePagePath(file));
}

const staticSyncedHtmlFiles = getStaticSyncedHtmlFiles();

function getSyncedHtmlFiles(currentRootDir = rootDir) {
  return [
    ...staticSyncedHtmlFiles,
    ...getGamePageHtmlFiles(currentRootDir)
  ];
}

const syncedHtmlFiles = getSyncedHtmlFiles();

const generatedFiles = [
  ...require('./reader-topic-guides.cjs').guideFiles(),
  ...require('./blog-static-pages.cjs').staticPageFiles(rootDir),
  'index.html',
  ...generatedLocaleFiles,
  ...getIntlSeoFiles(),
  ...getIntlContentExpansionFiles(),
  'articles/intl-article.css',
  'feed.xml',
  'atom.xml',
  ...INTERNATIONAL_LOCALES.flatMap(locale => [`${locale}/feed.xml`, `${locale}/atom.xml`]),
  'sw.js',
  'js/third-party.js',
  'js/main.js',
  'js/intl-copy-overrides.js',
  'blog/articles.json',
  'blog/article-search-index.json',
  'blog/article-search-meta.json',
  'blog/game-calculators.json',
  ...INTERNATIONAL_LOCALES.map(locale => `${locale}/articles/article-search-index.json`),
  ...INTERNATIONAL_LOCALES.map(locale => `${locale}/articles/article-search-meta.json`),
  ...articleHtmlFiles,
  ...Object.keys(EDITORIAL_TARGETS),
  ...syncedHtmlFiles,
  ...require('./image-sitemap-sync.cjs').submittedSitemapFiles(rootDir)
];

const uniqueGeneratedFiles = [...new Set([...generatedFiles, ...publicHtmlFiles])];

module.exports = {
  articleHtmlFiles,
  generatedFiles: uniqueGeneratedFiles,
  generatedLocaleFiles,
  internationalArticleDirectories,
  getStaticSyncedHtmlFiles,
  getSyncedHtmlFiles,
  syncedHtmlFiles
};
