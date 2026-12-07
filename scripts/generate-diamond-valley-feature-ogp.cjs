'use strict';

const fs = require('node:fs');
const path = require('node:path');

const source = 'campaign/diamond-valley-2026/index.html';
const image = 'articles/ogp/diamond-valley-2026-feature.jpg';
const subtitle = 'クイズ・宝箱・街の探索・景品応募';
const ids = [
  '2026-12-07-diamond-valley-2026-guide',
  '2026-12-08-diamond-valley-2026-weekly-chests',
  '2026-12-08-diamond-valley-2026-quiz',
  '2026-12-08-diamond-valley-2026-samsung-house'
];

function buildFeatureHtml(rootDir, info, escapeHtml) {
  const pictures = ids.map(id => {
    const file = path.join(rootDir, 'articles/thumbnails', id + '-scene-square-v1.webp');
    return '<img src="data:image/webp;base64,' + fs.readFileSync(file).toString('base64') + '" alt="">';
  });
  const event = info.title.startsWith('Google Play ') ? 'Google Play' : '';
  const lines = info.title.slice(event.length).trim().split(/\s+/).map(line => '<span>' + escapeHtml(line) + '</span>');
  return `<!doctype html><html lang="ja"><meta charset="utf-8">
<style>
* { box-sizing: border-box; }
body { margin: 0; width: 1200px; height: 630px; display: grid; grid-template-columns: 1fr 540px; align-items: center; gap: 16px; padding: 42px 46px; background: #153d35; color: #fff; font: 700 28px/1.3 "Yu Gothic", "Noto Sans CJK JP", sans-serif; }
header { position: relative; height: 540px; display: flex; flex-direction: column; justify-content: center; }
.brand { position: absolute; top: 10px; color: #c5eacf; font-size: 25px; letter-spacing: .02em; }
p, h1 { margin: 0; }
.event { margin-bottom: 10px; color: #d7efdb; font-size: 46px; }
h1 { font-size: 76px; line-height: 1.22; letter-spacing: -.045em; }
h1 span { display: block; }
.topics { position: absolute; bottom: 8px; border-top: 2px solid #72a291; padding-top: 17px; font-size: 24px; }
main { width: 540px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
img { display: block; width: 265px; height: 265px; }
</style><header><p class="brand">${escapeHtml(info.category)}</p><p class="event">${event}</p><h1>${lines.join('')}</h1><p class="topics">${escapeHtml(info.subtitle)}</p></header><main>${pictures.join('')}</main></html>`;
}

module.exports = { source, image, subtitle, buildFeatureHtml };

if (require.main === module) {
  const { generateAll } = require('./generate-site-ogp-cards.cjs');
  generateAll(path.resolve(__dirname, '..'), { onlySources: new Set([source]) }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
