'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { collectFallbackPages, extractPageInfo } = require('./generate-site-ogp-cards.cjs');
const { articleImages, cardTitle } = require('./intl-article-images.cjs');
const { metadata: gameMetadata } = require('./intl-game-article-discovery.cjs');
const { getCategoryLabels, getIntlGuideCategory } = require('./intl-guide-taxonomy.cjs');

const ROOT = path.resolve(__dirname, '..');
const LEDGER_RELATIVE_PATH = 'scripts/ogp-baked-copy-hashes.json';

function sha256Json(parts) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

function computeSiteCardCopyHash(info) {
  return sha256Json([info.title, info.subtitle, info.category]);
}

function computeIntlArticleCopyHash(title, category = '') {
  return sha256Json([title, category]);
}

function resolveIntlArticleCategoryLabel(article) {
  const gameId = gameMetadata('/' + article.file)?.id
    || (article.slug === 'bluearchive-recruitment-stack-update-2026' ? 'bluearchive' : (article.slug.startsWith('gakuen-idolmaster-') ? 'gakumas' : (article.slug === 'cod-mobile-cp-web-store-vs-google-play' ? 'cod-mobile' : (article.slug === 'genshin-top-up-center-vs-google-play' ? 'genshin' : ''))));
  const catKey = gameId ? 'game' : getIntlGuideCategory('/' + article.file);
  return gameId
    ? ({ en: 'GAME PURCHASE GUIDE', ko: '게임 결제 가이드', tw: '遊戲消費指南' }[article.locale])
    : (getCategoryLabels(article.locale)[catKey]);
}

function collectExpectedOgpCopyEntries(rootDir = ROOT) {
  const entries = new Map();

  for (const rel of collectFallbackPages(rootDir)) {
    const info = extractPageInfo(rootDir, rel);
    entries.set(rel, {
      source: rel,
      image: info.outRel,
      generator: 'site-ogp-cards',
      copyHash: computeSiteCardCopyHash(info)
    });
  }

  for (const article of articleImages(rootDir)) {
    const html = fs.readFileSync(path.join(rootDir, article.file), 'utf8');
    const title = cardTitle(html);
    const category = resolveIntlArticleCategoryLabel(article);
    entries.set(article.file, {
      source: article.file,
      image: article.image,
      generator: 'intl-article-ogp',
      copyHash: computeIntlArticleCopyHash(title, category)
    });
  }

  return [...entries.values()].sort((a, b) => a.source.localeCompare(b.source));
}

function readOgpBakedCopyLedger(rootDir = ROOT) {
  const ledgerPath = path.join(rootDir, LEDGER_RELATIVE_PATH);
  if (!fs.existsSync(ledgerPath)) return [];
  const parsed = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
  return Array.isArray(parsed.entries) ? parsed.entries : [];
}

function writeOgpBakedCopyLedger(rootDir = ROOT, { onlySources = null } = {}) {
  const expected = collectExpectedOgpCopyEntries(rootDir);
  let nextEntries = expected;

  if (onlySources && onlySources.size > 0) {
    const existingBySource = new Map(readOgpBakedCopyLedger(rootDir).map(entry => [entry.source, entry]));
    const expectedBySource = new Map(expected.map(entry => [entry.source, entry]));
    for (const source of onlySources) {
      if (expectedBySource.has(source)) existingBySource.set(source, expectedBySource.get(source));
      else existingBySource.delete(source);
    }
    nextEntries = [...existingBySource.values()].sort((a, b) => a.source.localeCompare(b.source));
  }

  const ledgerPath = path.join(rootDir, LEDGER_RELATIVE_PATH);
  const payload = { entries: nextEntries };
  fs.writeFileSync(ledgerPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  return nextEntries;
}

function verifyOgpBakedCopyLedger(rootDir = ROOT) {
  const expected = collectExpectedOgpCopyEntries(rootDir);
  const recorded = readOgpBakedCopyLedger(rootDir);
  const expectedBySource = new Map(expected.map(entry => [entry.source, entry]));
  const recordedBySource = new Map(recorded.map(entry => [entry.source, entry]));

  const missing = [];
  const extra = [];
  const mismatched = [];

  for (const entry of expected) {
    const current = recordedBySource.get(entry.source);
    if (!current) {
      missing.push(entry);
    } else if (current.copyHash !== entry.copyHash || current.image !== entry.image || current.generator !== entry.generator) {
      mismatched.push({ expected: entry, recorded: current });
    }
  }

  for (const entry of recorded) {
    if (!expectedBySource.has(entry.source)) extra.push(entry);
  }

  return {
    ok: missing.length === 0 && extra.length === 0 && mismatched.length === 0,
    totalExpected: expected.length,
    totalRecorded: recorded.length,
    missing,
    extra,
    mismatched
  };
}

if (require.main === module) {
  if (process.argv.includes('--write')) {
    const written = writeOgpBakedCopyLedger(ROOT);
    console.log(`Updated ${LEDGER_RELATIVE_PATH} (${written.length} entries).`);
  } else {
    const result = verifyOgpBakedCopyLedger(ROOT);
    if (!result.ok) {
      console.error('OGP baked copy ledger mismatch:', JSON.stringify(result, null, 2));
      process.exit(1);
    }
    console.log(`OGP baked copy ledger verified (${result.totalExpected} entries).`);
  }
}

module.exports = {
  LEDGER_RELATIVE_PATH,
  collectExpectedOgpCopyEntries,
  computeIntlArticleCopyHash,
  computeSiteCardCopyHash,
  readOgpBakedCopyLedger,
  verifyOgpBakedCopyLedger,
  writeOgpBakedCopyLedger
};
