'use strict';

const fs = require('node:fs');
const path = require('node:path');

const lpFiles = [
  'status/silver/index.html',
  'status/gold/index.html',
  'status/platinum/index.html',
  'status/diamond/index.html',
  'maintenance/platinum/index.html',
  'maintenance/diamond/index.html',
  'amount/10000/index.html',
  'campaign/2x/index.html',
  'campaign/3x/index.html',
  'campaign/wait/index.html',
  'compare/earning-rates/index.html',
  'compare/redemption-value/index.html',
  'points-cost/index.html',
  'latest/index.html'
];

const affiliateSection = `    <section class="section lp-ad-section">
        <!-- 広告ユニット（レスポンシブ） -->
        <div class="lp-ad-container">
            <span class="lp-ad-label">スポンサーリンク</span>
            <ins class="adsbygoogle"
                 style="display:block"
                 data-ad-client="ca-pub-3845885843809455"
                 data-ad-slot="8250492620"
                 data-ad-format="auto"
                 data-full-width-responsive="true"></ins>
        </div>
    </section>`;

// Consume the surrounding whitespace together with an old/new managed section.
// Otherwise each rebuild can leave an indented blank line behind and add another one.
const existingSectionPattern = /(?:\r?\n[ \t]*)*<section class="section(?:\s+lp-ad-section)?">\s*(?:<h2>(?:課金前にやっておくべき実質割引テクニック|課金前に確認したいギフトコード購入条件)<\/h2>|<!-- 広告ユニット（レスポンシブ） -->)[\s\S]*?<\/section>[ \t]*(?:\r?\n)?/g;

function insertBeforeClosingTag(content, tagPattern, closingTag) {
  if (!tagPattern.test(content)) return null;
  tagPattern.lastIndex = 0;
  return content.replace(tagPattern, `\n${affiliateSection}\n    ${closingTag}`);
}

function normalizeLpContent(content) {
  const withoutExisting = content.replace(existingSectionPattern, '\n');

  const beforeMain = insertBeforeClosingTag(
    withoutExisting,
    /(?:\r?\n[ \t]*)*<\/main>/,
    '</main>'
  );
  if (beforeMain !== null) return beforeMain;

  const beforeFooter = insertBeforeClosingTag(
    withoutExisting,
    /(?:\r?\n[ \t]*)*<footer/,
    '<footer'
  );
  return beforeFooter === null ? withoutExisting : beforeFooter;
}

function applyLpMonetization(rootDir = path.resolve(__dirname, '..')) {
  let updated = 0;
  for (const file of lpFiles) {
    const fullPath = path.join(rootDir, file);
    if (!fs.existsSync(fullPath)) continue;
    const original = fs.readFileSync(fullPath, 'utf8');
    const next = normalizeLpContent(original);
    if (next === original) continue;
    fs.writeFileSync(fullPath, next, 'utf8');
    updated += 1;
  }
  console.log(`[lp-monetization] synchronized: ${updated}`);
  return updated;
}

if (require.main === module) applyLpMonetization();

module.exports = {
  affiliateSection,
  applyLpMonetization,
  existingSectionPattern,
  lpFiles,
  normalizeLpContent
};
