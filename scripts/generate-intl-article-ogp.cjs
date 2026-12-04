'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { articleImages, cardTitle } = require('./intl-article-images.cjs');
const { metadata: gameMetadata } = require('./intl-game-article-discovery.cjs');
const { getCategoryLabels, getIntlGuideCategory } = require('./intl-guide-taxonomy.cjs');
const { REGIONAL_ARTICLE_DATES } = require('./content-dates.cjs');
const root = path.resolve(__dirname, '..');
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const REGION = { en: 'UNITED STATES · EN', ko: '대한민국 · 한국어', tw: '台灣 · 繁體中文', hk: '香港 · 繁體中文', in: 'INDIA · EN' };

function categorySvgIcon(catKey) {
  switch (catKey) {
    case 'levels':
      return '<svg width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="#99f6e4" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5l2.85 5.78 6.38.93-4.61 4.5 1.09 6.35L12 17.05l-5.71 3.01 1.09-6.35-4.61-4.5 6.38-.93z" fill="rgba(252,211,77,0.18)" stroke="#fcd34d"/></svg>';
    case 'earn':
      return '<svg width="92" height="92" viewBox="0 0 24 24" fill="none" stroke="#99f6e4" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" fill="rgba(153,246,228,0.14)"/><circle cx="7.5" cy="7.5" r="1.25" fill="#fcd34d" stroke="none"/></svg>';
    case 'troubleshooting':
      return '<svg width="94" height="94" viewBox="0 0 24 24" fill="none" stroke="#99f6e4" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="rgba(153,246,228,0.14)"/><path d="m9 12 2 2 4-4" stroke="#fcd34d" stroke-width="2"/></svg>';
    case 'account':
      return '<svg width="94" height="94" viewBox="0 0 24 24" fill="none" stroke="#99f6e4" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5" fill="rgba(153,246,228,0.14)"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="rgba(252,211,77,0.22)" stroke="#fcd34d"/></svg>';
    default:
      return '<svg width="92" height="92" viewBox="0 0 24 24" fill="none" stroke="#99f6e4" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3" fill="rgba(153,246,228,0.2)"/><circle cx="18" cy="6" r="2.2" fill="#fcd34d" stroke="none"/></svg>';
  }
}

async function run() {
  // 新規記事の追加時は既存の確認済み画像を上書きしない。
  // 改稿時は --file=相対パス を指定し、見出しを変えた記事だけ再生成できる。
  const selectedFiles = new Set(process.argv.filter(arg => arg.startsWith('--file=')).map(arg => arg.slice('--file='.length)));
  const regionalArticles = Object.keys(REGIONAL_ARTICLE_DATES).map(file => {
    const locale = file.split('/')[0], slug = path.posix.basename(file, '.html');
    return { locale, slug, file, image: 'images/ogp/pages/' + locale + '-' + slug + '.jpg' };
  });
  const articles = articleImages(root).concat(regionalArticles);
  for (const file of selectedFiles) {
    if (!articles.some(article => article.file === file)) throw Error('海外記事が見つかりません: ' + file);
  }
  const targets = articles.filter(article => (!selectedFiles.size || selectedFiles.has(article.file))
    && (!process.argv.includes('--only-missing') || !fs.existsSync(path.join(root, article.image))));
  const browser = await chromium.launch(process.env.PLAYPOINT_CHROME_PATH ? { executablePath: process.env.PLAYPOINT_CHROME_PATH, headless: true } : { channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    for (const article of targets) {
      const html = fs.readFileSync(path.join(root, article.file), 'utf8');
      const title = cardTitle(html);
      if (!title) throw Error('記事タイトルがありません: ' + article.file);
      const gameId = gameMetadata('/' + article.file)?.id || (article.slug === 'bluearchive-recruitment-stack-update-2026' ? 'bluearchive' : (article.slug.startsWith('gakuen-idolmaster-') ? 'gakumas' : ''));
      const icon = gameId && path.join(root, 'images/game-icons', gameId + '-2x.webp');
      const catKey = gameId ? 'game' : getIntlGuideCategory('/' + article.file);
      const visual = icon && fs.existsSync(icon)
        ? `<img src="data:image/webp;base64,${fs.readFileSync(icon).toString('base64')}" alt="">`
        : categorySvgIcon(catKey);
      const category = gameId ? ({ en: 'GAME PURCHASE GUIDE', ko: '게임 결제 가이드', tw: '遊戲消費指南' }[article.locale]) : ({ hk: '付款疑難', in: 'Payment help' }[article.locale] || getCategoryLabels(article.locale)[catKey]);
      const formattedHeading = (() => {
        if (article.locale === 'ko' || article.locale === 'tw') {
          const sepMatch = title.match(/\s*(?:｜|\|)\s*|:\s+/);
          if (sepMatch && sepMatch.index >= 6) {
            const head = title.slice(0, sepMatch.index).trim();
            const rest = title.slice(sepMatch.index + sepMatch[0].length).trim();
            if (head && rest) {
              return `${escape(head)}<br><span class="sub-line">${escape(rest)}</span>`;
            }
          }
        }
        return escape(title);
      })();
      await page.setContent(`<!doctype html><html lang="${{ tw: 'zh-TW', hk: 'zh-HK', in: 'en-IN' }[article.locale] || article.locale}"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6faf8;background-image:radial-gradient(circle at 92% 16%,rgba(18,100,88,.11) 0%,transparent 42%),radial-gradient(circle at 86% 86%,rgba(20,132,116,.08) 0%,transparent 38%);color:#172e36;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic","Microsoft JhengHei UI","Microsoft JhengHei",sans-serif;padding:46px 64px;position:relative;overflow:hidden}.bar{position:absolute;top:0;left:0;right:0;height:10px;background:linear-gradient(90deg,#0f5c54 0%,#1d8376 100%)}.brand{display:inline-flex;align-items:center;font-size:30px;font-weight:850;letter-spacing:-0.8px;color:#142d33}.dots{display:inline-flex;align-items:center;gap:5px;margin-left:12px}.dots i{display:block;width:7px;height:7px;border-radius:50%;background:#126458}.dots i:nth-child(2){width:10px;height:10px}.dots i:nth-child(3){width:13px;height:13px}.region{position:absolute;right:64px;top:46px;padding:7px 16px;border-radius:999px;background:#e6f1ee;border:1px solid #bfd7d1;font-size:18px;font-weight:750;letter-spacing:0.03em;color:#126458}.category{font-size:21px;color:#126458;letter-spacing:0.06em;text-transform:uppercase;margin:58px 0 14px;font-weight:800}h1{font-size:54px;line-height:1.25;letter-spacing:-0.02em;margin:0;max-width:832px;color:#142d33;text-wrap:balance;overflow-wrap:anywhere}h1 .sub-line{display:block;font-size:0.76em;font-weight:700;color:#1f645b;margin-top:10px}html:lang(ko) h1,html:lang(zh-TW) h1{word-break:keep-all}.visual{position:absolute;right:64px;top:202px;width:196px;height:196px;display:grid;place-items:center;background:linear-gradient(145deg,#0f3d3e 0%,#175c5b 100%);border:2px solid #2b7f78;border-radius:32px;box-shadow:0 14px 28px rgba(15,61,62,.16)}.visual img{width:144px;height:144px;border-radius:26px;object-fit:cover;box-shadow:0 6px 16px rgba(0,0,0,.28)}footer{position:absolute;bottom:44px;left:64px;right:64px;display:flex;justify-content:space-between;align-items:center;border-top:2px solid #c5dbd5;padding-top:20px;font-size:21px;font-weight:650;color:#3d6660}</style><div class="bar"></div><header class="brand">Play Points<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></header><span class="region">${escape(REGION[article.locale])}</span><p class="category">${escape(category)}</p><h1>${formattedHeading}</h1><div class="visual">${visual}</div><footer><span>playpoint-sim.com</span><span>${escape(category)}</span></footer></html>`);
      // 文字を切らず、実際の描画範囲に合わせて縮小する。
      const fits = await page.evaluate(() => {
        const heading = document.querySelector('h1');
        for (let size = 54; size >= 30; size -= 2) {
          heading.style.fontSize = size + 'px';
          if (heading.getBoundingClientRect().bottom < 508) return true;
        }
        return false;
      });
      if (!fits) throw Error('共有画像のタイトルが収まりません: ' + article.file);
      await page.screenshot({ path: path.join(root, article.image), type: 'jpeg', quality: 90 });
    }
    console.log('海外記事専用OGP生成:', targets.length);
  } finally { await browser.close(); }

  const articleSet = new Set(articleImages(root).map(item => item.file));
  const updatedArticleSources = targets.map(item => item.file).filter(file => articleSet.has(file));
  if (updatedArticleSources.length > 0) {
    const { writeOgpBakedCopyLedger } = require('./ogp-baked-copy-audit.cjs');
    writeOgpBakedCopyLedger(root, { onlySources: new Set(updatedArticleSources) });
  }
}
if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { run };
