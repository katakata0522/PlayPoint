'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

// 記事ごとに構図を確認した正方形の実機画像をそのまま使う。
const articles = path.resolve(__dirname, '../articles');
const ids = [
  '2026-12-07-diamond-valley-2026-guide',
  '2026-12-08-diamond-valley-2026-weekly-chests',
  '2026-12-08-diamond-valley-2026-quiz',
  '2026-12-08-diamond-valley-2026-samsung-house'
];

async function generate() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    const pictures = ids.map(id => {
      const source = path.join(articles, 'thumbnails', id + '-scene-square-v1.webp');
      return '<img src="data:image/webp;base64,' + fs.readFileSync(source).toString('base64') + '" alt="">';
    });
    await page.setContent(`<!doctype html><html lang="ja"><meta charset="utf-8">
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
</style><header><p class="brand">PlayPointSim</p><p class="event">Google Play</p><h1><span>大感謝祭2026</span><span>攻略特集</span></h1><p class="topics">クイズ・宝箱・街の探索・景品応募</p></header><main>${pictures.join('')}</main></html>`);
    await page.evaluate(() => Promise.all(Array.from(document.images, image => image.decode())));
    await page.screenshot({ path: path.join(articles, 'ogp/diamond-valley-2026-feature.jpg'), type: 'jpeg', quality: 93 });
  } finally {
    await browser.close();
  }
}

generate().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
