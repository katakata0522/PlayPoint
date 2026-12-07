'use strict';

const fs = require('node:fs');
const path = require('node:path');

const images = '2026-12-diamond-valley/';
const quiz = '2026-12/diamond-valley-quiz/';
// Source rectangles are measured on the uncropped game captures. Destination
// rectangles are fitting boxes: keep lettering, characters and items proportional.
function photo(file, crop, box) {
  return { file: images + file, crop, box };
}

const cards = {
  '2026-12-07-diamond-valley-2026-guide': {
    title: 'ダイヤモンド・バレーの歩き方', theme: '#153a32', paper: '#c8e9cc',
    alt: 'Google Playの旗を掲げた噴水と、花や果物の露店に住民が集まるダイヤモンド・バレーの中央広場',
    square: [photo('plaza-temple.webp', [82, 207, 414, 414])],
    wide: [photo('plaza-temple.webp', [108, 194, 980, 410])]
  },
  '2026-12-08-diamond-valley-2026-samsung-house': {
    title: '忘れがちなSamsungハウスでダイヤ獲得', theme: '#172f50', paper: '#d5e7ee',
    alt: '青いS看板の隣にあるSamsungハウスの入口と、星模様のじゅうたんのまわりに住民が集まる室内',
    square: [photo('samsung-entrance.webp', [682, 120, 398, 398])],
    wide: [
      photo('samsung-entrance.webp', [683, 120, 444, 341], [29, 15, 558, 398]),
      photo('samsung-interior.webp', [408, 193, 506, 397], [613, 15, 558, 398])
    ]
  },
  '2026-12-08-diamond-valley-2026-level100': {
    title: '無課金でレベル100へ', theme: '#3b3029', paper: '#decdaf',
    alt: '謎の鉱山で鉱石とトロッコの間に立つ主人公。無課金でレベル100に届いた育成記録',
    square: [photo('mine.webp', [724, 314, 257, 257])],
    wide: [photo('mine.webp', [270, 216, 1050, 375])]
  },
  '2026-12-08-diamond-valley-2026-town-map': {
    title: '街マップで探す、湖・鉱山・神殿', theme: '#173c3a', paper: '#d7e8df',
    alt: 'ダイヤモンド・バレーの街マップ。中央の現在地から巨大な湖、謎の鉱山、謎多き神殿の位置が見える',
    square: [photo('plaza-temple.webp', [647, 200, 280, 280])],
    wide: [photo('town-map-center.webp', [333, 102, 1014, 561], [175, 14, 850, 401])]
  },
  '2026-12-08-diamond-valley-2026-weekly-chests': {
    title: '初週の宝箱とVIP限定マスターキー', theme: '#362c52', paper: '#e5dff3',
    alt: '週間報酬の青い宝箱と紫のマスター宝箱。開いたふたの下に青いダイヤモンドが入っている',
    square: [photo('purple-chest.webp', [299, 221, 327, 327])],
    wide: [
      photo('blue-chest.webp', [246, 171, 430, 431], [195, 25, 378, 378]),
      photo('purple-chest.webp', [246, 171, 430, 431], [627, 25, 378, 378])
    ]
  },
  '2026-12-08-diamond-valley-2026-items': {
    title: '賢者の石・秘薬・宝箱は交換すべき？', theme: '#143e40', paper: '#c1fcff',
    alt: 'Play ストアの交換所に並ぶ赤い賢者の石、紫のめざめの秘薬、青いダイヤが光る金色の宝箱',
    square: [photo('exchange-store.jpg', [716, 208, 277, 277])],
    wide: [
      photo('exchange-store.jpg', [49, 208, 272, 272], [125, 57, 314, 314]),
      photo('exchange-store.jpg', [383, 208, 272, 272], [443, 57, 314, 314]),
      photo('exchange-store.jpg', [716, 208, 272, 272], [761, 57, 314, 314])
    ]
  },
  '2026-12-08-diamond-valley-2026-prize-entries': {
    title: '4,000ダイヤで、どの景品に応募する？', theme: '#233847', paper: '#edf3f4',
    alt: '景品一覧でPlay ポイントの応募に500ダイヤ、Galaxyの応募に4,000ダイヤと表示された2枚の景品カード',
    square: [photo('prizes-fold8.webp', [1112, 304, 199, 277], [24, 6, 208, 244])],
    wide: [
      photo('prizes-points.webp', [368, 306, 198, 276], [244, 25, 290, 378]),
      photo('prizes-fold8.webp', [1112, 304, 199, 277], [666, 25, 290, 378])
    ]
  },
  '2026-12-08-diamond-valley-2026-quiz': {
    title: 'コラボクイズ全60問の答えと解き方', theme: '#242e51', paper: '#dfe9f3',
    alt: '原神のクイズ03の問題用紙。瓶・弓・リンゴの絵と、丸数字を組み合わせる手がかりが並ぶ',
    square: [{ file: quiz + 'genshin-03.webp', crop: [13, 3, 252, 252] }],
    wide: [{ file: quiz + 'genshin-03.webp', box: [73, 33, 1054, 362] }]
  }
};

async function renderFestivalArtwork(page, articlesDir, id) {
  const card = cards[id];
  const sources = {};
  for (const { file } of [...card.square, ...card.wide]) {
    if (sources[file]) continue;
    const data = fs.readFileSync(path.join(articlesDir, 'field-photos', file));
    const mime = file.endsWith('.jpg') ? 'image/jpeg' : 'image/webp';
    sources[file] = 'data:' + mime + ';base64,' + data.toString('base64');
  }
  const rendered = await page.evaluate(async ({ card, sources }) => {
    const photos = {};
    for (const [name, src] of Object.entries(sources)) {
      const image = new Image();
      image.src = src;
      await image.decode();
      photos[name] = image;
    }
    function render(width, height, placements) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      const square = width === height;
      const artworkHeight = square ? height : 428;
      ctx.fillStyle = card.paper;
      ctx.fillRect(0, 0, width, height);
      for (const { file, crop, box } of placements) {
        const image = photos[file];
        const [sx, sy, sw, sh] = crop || [0, 0, image.width, image.height];
        if (sx < 0 || sy < 0 || sx + sw > image.width || sy + sh > image.height) {
          throw new Error('画像の外を指定しています: ' + file);
        }
        const [x, y, w, h] = box || [0, 0, width, artworkHeight];
        const scale = box ? Math.min(w / sw, h / sh) : Math.max(w / sw, h / sh);
        const dw = sw * scale, dh = sh * scale;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, sx, sy, sw, sh, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
        ctx.restore();
      }
      if (!square) {
        ctx.fillStyle = card.theme;
        ctx.fillRect(0, artworkHeight, width, height - artworkHeight);
        ctx.fillStyle = card.paper;
        ctx.font = 'bold 25px "Yu Gothic", "Noto Sans CJK JP", sans-serif';
        ctx.fillText('Google Play 大感謝祭 2026', 52, 486);
        ctx.textAlign = 'right';
        ctx.fillText('PlayPointSim', width - 52, 486);
        ctx.textAlign = 'left';
        let fontSize = 64;
        do {
          ctx.font = 'bold ' + fontSize-- + 'px "Yu Gothic", "Noto Sans CJK JP", sans-serif';
        } while (ctx.measureText(card.title).width > width - 104);
        ctx.fillStyle = '#fff';
        ctx.fillText(card.title, 49, 574);
      }
      return canvas.toDataURL(square ? 'image/webp' : 'image/jpeg', square ? 0.94 : 0.92).split(',')[1];
    }
    return { square: render(256, 256, card.square), wide: render(1200, 630, card.wide) };
  }, { card, sources });
  fs.writeFileSync(path.join(articlesDir, 'thumbnails', id + '-scene-square-v1.webp'), Buffer.from(rendered.square, 'base64'));
  fs.writeFileSync(path.join(articlesDir, 'ogp', id + '-scene.jpg'), Buffer.from(rendered.wide, 'base64'));
}

module.exports = { cards, renderFestivalArtwork };
