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

// 同じ絵柄から共有カードと正方形の一覧画像を作り、通貨・金額・地域を揃える。
function guideArt({ slug, locale }) {
  const currency = { en: '$', ko: '₩', tw: 'NT$', hk: 'HK$', in: '₹' }[locale];
  const badge = (text, x, y, radius = 40) => `
    <circle cx="${x}" cy="${y + 5}" r="${radius}" fill="#bb6810"/>
    <circle cx="${x}" cy="${y}" r="${radius}" fill="url(#coin)" stroke="#fff2b1" stroke-width="4"/>
    <circle cx="${x}" cy="${y}" r="${radius - 7}" fill="none" stroke="#ed9f32" stroke-width="2"/>
    <text x="${x}" y="${y}" dy=".35em" text-anchor="middle" fill="#72360b" font-size="${text.length > 2 ? 28 : 47}" font-weight="900">${text}</text>`;
  const star = '<path d="M0-40 12-14 40-11 20 10 25 38 0 24-25 38-20 10-40-11-12-14Z" fill="url(#coin)" stroke="#fff1b6" stroke-width="4" stroke-linejoin="round"/>';
  let drawing;
  let region = REGION[locale];
  let category;
  let colour;
  switch (slug) {
    case 'google-play-points-uk-levels':
    case 'google-play-points-australia-levels': {
      const uk = slug.includes('-uk-');
      region = uk ? 'UNITED KINGDOM · EN' : 'AUSTRALIA · EN';
      colour = uk ? '#6245b9' : '#086e83';
      drawing = `
        <path d="M43 188V142H99V188M157 188V116H213V188" fill="#74dfd1"/>
        <rect x="92" y="100" width="72" height="88" rx="5" fill="#f5fffc"/>
        <path d="M34 191H222" stroke="#e1fffa" stroke-width="7" stroke-linecap="round"/>
        <g transform="translate(128 68) scale(.8)">${star}</g>
        <text x="128" y="159" font-size="${uk ? 46 : 36}" font-weight="900" text-anchor="middle" fill="${colour}">${uk ? '£' : 'A$'}</text>`;
      break;
    }
    case 'google-play-super-tickets-uk':
      region = 'UNITED KINGDOM · EN';
      colour = '#80409a';
      drawing = `
        <g transform="rotate(-16 128 128)">
          <rect x="49" y="50" width="168" height="112" rx="13" fill="#dda6ff" transform="rotate(23 120 128)"/>
          <path d="M35 87Q35 76 46 76H210Q221 76 221 87V115A18 18 0 0 0 221 151V179Q221 190 210 190H46Q35 190 35 179V151A18 18 0 0 0 35 115Z" fill="#fff8e3" stroke="#ffd681" stroke-width="4"/>
          <path d="M170 80V186" stroke="#9b5c89" stroke-width="5" stroke-dasharray="9 7"/>
          <g transform="translate(108 131)">${star}</g>
        </g>`;
      break;
    case 'diamond-valley-uk-2026-prize-results':
      region = 'UNITED KINGDOM · EN';
      colour = '#3546a5';
      drawing = `
        <rect x="41" y="88" width="174" height="118" rx="12" fill="#bcdaff"/>
        <path d="M43 97 128 160 213 97" fill="#516ba8"/>
        <path d="M66 76 94 43H162L190 76 128 147Z" fill="#7ffff3" stroke="#e6fff6" stroke-linejoin="round" stroke-width="5"/>
        <path d="M66 76H190L128 147Z" fill="#45bff1"/>
        <path d="M100 76 128 44 156 76 128 147Z" fill="#b2fff4"/>
        <path d="M43 100 128 164 213 100V193Q213 204 201 204H55Q43 204 43 193Z" fill="#fbfeff"/>
        <path d="M46 199 103 148M210 199 153 148" stroke="#bddaf0" stroke-width="6"/>
        <g transform="translate(128 166) scale(.5)">${star}</g>`;
      break;
    case 'google-play-points-negative-balance':
      category = locale === 'hk' ? '退款與積分' : 'Refunds & points';
      colour = locale === 'hk' ? '#a33a68' : '#a14229';
      drawing = `
        <path d="M76 38H193V194L177 185 161 194 145 185 129 194 113 185 97 194 76 184Z" fill="#fffbf3"/>
        <path d="M97 65H173M97 87H154" stroke="#b6c5cd" stroke-width="8" stroke-linecap="round"/>
        <rect x="95" y="108" width="122" height="60" rx="14" fill="#ffdfda" stroke="#fff9f2" stroke-width="4"/>
        <text x="156" y="153" text-anchor="middle" font-weight="900" font-size="44" fill="#a12237">${locale === 'hk' ? '−40' : '−80'}</text>
        <path d="M115 211A65 65 0 0 1 55 110L56 140M55 110 31 124" fill="none" stroke="#ffdc74" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`;
      break;
    case 'google-play-balance-uses':
      category = locale === 'hk' ? 'Google Play 餘額' : 'Google Play balance';
      colour = locale === 'hk' ? '#285a9f' : '#0b7965';
      drawing = `
        <rect x="34" y="71" width="166" height="126" rx="18" fill="#0a2538"/>
        <g transform="rotate(-16 130 80)"><rect x="64" y="50" width="137" height="76" rx="6" fill="#73e9bd" stroke="#cdffdd" stroke-width="6"/><circle cx="133" cy="88" r="24" fill="#31b198"/></g>
        <rect x="34" y="94" width="176" height="112" rx="17" fill="#eefaff"/>
        <path d="M54 113H119M55 188H103" stroke="#afcbd9" stroke-width="5" stroke-dasharray="6 5"/>
        <rect x="142" y="128" width="76" height="46" rx="13" fill="#54cbc2"/><circle cx="163" cy="151" r="8" fill="#113b56"/>
        ${badge(currency, 82, 147)}`;
      break;
    case 'google-play-carrier-billing-points':
    case 'google-play-payment-methods-points':
    case 'octopus-alipay-google-play-points':
    case 'upi-google-play-points':
      if (locale === 'in') category = 'UPI payments';
      if (locale === 'hk') category = '電子錢包';
      colour = { tw: '#1963aa', ko: '#206456', hk: '#9a4e2d', in: '#4a469d' }[locale];
      drawing = `
        <g transform="rotate(-9 103 125)">
          <rect x="47" y="30" width="119" height="193" rx="22" fill="#122b40" stroke="#abf3ef" stroke-width="5"/>
          <rect x="56" y="44" width="101" height="164" rx="14" fill="#f0fff9"/>
          <path d="M92 49H122" stroke="#14334a" stroke-width="8" stroke-linecap="round"/>
          <circle cx="107" cy="118" r="33" fill="#0f997f"/>
          <path d="M90 118 103 131 126 103" stroke="white" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M83 175H130" stroke="#bbd7d6" stroke-width="8" stroke-linecap="round"/>
        </g>
        <path d="M177 65Q198 73 197 95M187 44Q218 57 219 88" stroke="#c9fff3" stroke-width="8" fill="none" stroke-linecap="round"/>
        ${badge(locale === 'in' ? 'UPI' : currency, 175, 164, 46)}`;
      break;
    case 'google-play-points-at-checkout':
      colour = { en: '#066756', tw: '#865186', ko: '#315bb2' }[locale];
      drawing = `
        <g transform="rotate(-22 115 135)">
          <path d="M35 82Q35 69 48 69H150L209 129 150 189H48Q35 189 35 176Z" fill="#eefffa" stroke="#b4ecd9" stroke-width="4" stroke-linejoin="round"/>
          <circle cx="169" cy="129" r="11" fill="${colour}"/>
          <text x="95" y="157" text-anchor="middle" font-size="83" font-weight="900" fill="${colour}">%</text>
        </g>
        ${badge(currency, 173, 171, 44)}`;
      break;
    default:
      return null;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256" font-family="Segoe UI, Arial, sans-serif">
    <defs>
      <linearGradient id="back" x2=".8" y2="1"><stop stop-color="${colour}"/><stop offset="1" stop-color="#10243c"/></linearGradient>
      <linearGradient id="coin" x2=".3" y2="1"><stop stop-color="#fff2ab"/><stop offset="1" stop-color="#ffb633"/></linearGradient>
    </defs>
    <rect width="256" height="256" fill="url(#back)"/>
    <circle cx="128" cy="128" r="107" fill="#fff" opacity=".06"/>
    <path d="M191 26 195 38 207 42 195 46 191 58 187 46 175 42 187 38ZM29 155 32 164 41 167 32 170 29 179 26 170 17 167 26 164Z" fill="#ffec9d"/>
    ${drawing}
  </svg>`;
  return { region, category, svg };
}

async function writeGuideThumbnail(page, article, svg) {
  const webp = await page.evaluate(async artwork => {
    const image = new Image();
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(artwork);
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', .95);
  }, svg);
  if (!webp.startsWith('data:image/webp;base64,')) throw Error('WebP変換失敗: ' + article.file);
  const file = path.join(root, 'articles/thumbnails', article.locale + '-' + article.slug + '-square-v1.webp');
  fs.writeFileSync(file, Buffer.from(webp.split(',')[1], 'base64'));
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
      const gameId = gameMetadata('/' + article.file)?.id || (article.slug === 'bluearchive-recruitment-stack-update-2026' ? 'bluearchive' : (article.slug.startsWith('gakuen-idolmaster-') ? 'gakumas' : (article.slug === 'cod-mobile-cp-web-store-vs-google-play' ? 'cod-mobile' : (article.slug === 'genshin-top-up-center-vs-google-play' ? 'genshin' : ''))));
      const icon = gameId && path.join(root, 'images/game-icons', gameId + '-2x.webp');
      const catKey = gameId ? 'game' : getIntlGuideCategory('/' + article.file);
      const artwork = guideArt(article);
      const visual = artwork?.svg || (icon && fs.existsSync(icon)
        ? `<img src="data:image/webp;base64,${fs.readFileSync(icon).toString('base64')}" alt="">`
        : categorySvgIcon(catKey));
      const category = artwork?.category || (gameId ? ({ en: 'GAME PURCHASE GUIDE', ko: '게임 결제 가이드', tw: '遊戲消費指南' }[article.locale]) : ({ hk: '付款疑難', in: 'Payment help' }[article.locale] || getCategoryLabels(article.locale)[catKey]));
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
      await page.setContent(`<!doctype html><html lang="${{ tw: 'zh-TW', hk: 'zh-HK', in: 'en-IN' }[article.locale] || article.locale}"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6faf8;background-image:radial-gradient(circle at 92% 16%,rgba(18,100,88,.11) 0%,transparent 42%),radial-gradient(circle at 86% 86%,rgba(20,132,116,.08) 0%,transparent 38%);color:#172e36;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic","Microsoft JhengHei UI","Microsoft JhengHei",sans-serif;padding:46px 64px;position:relative;overflow:hidden}.bar{position:absolute;top:0;left:0;right:0;height:10px;background:linear-gradient(90deg,#0f5c54 0%,#1d8376 100%)}.brand{display:inline-flex;align-items:center;font-size:30px;font-weight:850;letter-spacing:-0.8px;color:#142d33}.dots{display:inline-flex;align-items:center;gap:5px;margin-left:12px}.dots i{display:block;width:7px;height:7px;border-radius:50%;background:#126458}.dots i:nth-child(2){width:10px;height:10px}.dots i:nth-child(3){width:13px;height:13px}.region{position:absolute;right:64px;top:46px;padding:7px 16px;border-radius:999px;background:#e6f1ee;border:1px solid #bfd7d1;font-size:18px;font-weight:750;letter-spacing:0.03em;color:#126458}.category{font-size:21px;color:#126458;letter-spacing:0.06em;text-transform:uppercase;margin:58px 0 14px;font-weight:800}h1{font-size:54px;line-height:1.25;letter-spacing:-0.02em;margin:0;max-width:832px;color:#142d33;text-wrap:balance;overflow-wrap:anywhere}h1 .sub-line{display:block;font-size:0.76em;font-weight:700;color:#1f645b;margin-top:10px}html:lang(ko) h1,html:lang(zh-TW) h1{word-break:keep-all}.visual{position:absolute;right:64px;top:202px;width:196px;height:196px;display:grid;place-items:center;background:linear-gradient(145deg,#0f3d3e 0%,#175c5b 100%);border:2px solid #2b7f78;border-radius:32px;box-shadow:0 14px 28px rgba(15,61,62,.16)}.visual svg[width="256"]{width:100%;height:100%;border-radius:30px}.visual img{width:144px;height:144px;border-radius:26px;object-fit:cover;box-shadow:0 6px 16px rgba(0,0,0,.28)}footer{position:absolute;bottom:44px;left:64px;right:64px;display:flex;justify-content:space-between;align-items:center;border-top:2px solid #c5dbd5;padding-top:20px;font-size:21px;font-weight:650;color:#3d6660}</style><div class="bar"></div><header class="brand">Play Points<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></header><span class="region">${escape(artwork?.region || REGION[article.locale])}</span><p class="category">${escape(category)}</p><h1>${formattedHeading}</h1><div class="visual">${visual}</div><footer><span>playpoint-sim.com</span><span>${escape(category)}</span></footer></html>`);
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
      if (artwork) await writeGuideThumbnail(page, article, artwork.svg);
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
