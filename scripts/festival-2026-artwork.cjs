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
  '2026-12-08-diamond-valley-2026-valley-pass': {
    title: '日本版Valley Passの全報酬', theme: '#27395d', paper: '#f4f6ff',
    alt: '全員向けとVIP向けの報酬が上下に並ぶValley Passと、Lv75のマスターキー',
    square: [photo('valley-pass-vip.webp', [1190, 403, 233, 337], [37, 4, 182, 248])],
    wide: [photo('valley-pass-vip.webp', [37, 159, 1626, 590], [8, 0, 1184, 428])]
  },
  '2026-12-08-diamond-valley-2026-free-guide': {
    title: '一般会員の無課金攻略', theme: '#23453c', paper: '#eaf7ed',
    alt: '一般枠で応募できるGalaxy S26 Ultra。緑枠の景品カードに3,000ダイヤと表示されている',
    square: [photo('prizes-s26.webp', [359, 286, 219, 291], [28, 5, 200, 246])],
    wide: [photo('prizes-s26.webp', [363, 288, 210, 286], [141, 18, 288, 391]), photo('valley-pass-vip.webp', [201, 162, 498, 230], [478, 69, 650, 290])]
  },
  '2026-12-08-diamond-valley-2026-gameplay-faq': {
    title: '街の移動・所持上限・青い鍵のQ&A', theme: '#283c48', paper: '#d6e2f9',
    alt: 'アイテム画面に表示される青いバックパックとエリアごとの所持数上限',
    square: [photo('bag-level-100.webp', [1025, 212, 265, 262], [14, 14, 228, 228])],
    wide: [photo('town-map-center.webp', [338, 102, 1017, 559], [162, 0, 876, 428])]
  },
  '2026-12-08-diamond-valley-2026-collab-goods': {
    title: '5作品の限定グッズとX応募', theme: '#493459', paper: '#f8f0fc',
    alt: 'ゲーム内の景品一覧に並ぶコラボ作品のぬいぐるみと、応募に必要なダイヤ数',
    square: [photo('prizes-collab-plush.webp', [605, 278, 219, 290], [29, 4, 198, 248])],
    wide: [photo('prizes-collab-plush.webp', [115, 278, 949, 290], [19, 20, 1162, 388])]
  },
  '2026-12-08-diamond-valley-2026-winner-notice': {
    title: '当選連絡と景品発送はいつ？', theme: '#334438', paper: '#f2dcb3',
    alt: 'ダイヤ形の封をした手紙、卓上カレンダー、ひもで結んだ小包を描いた挿絵',
    sourceDirectory: path.join(__dirname, 'ogp-templates'),
    square: [{ file: 'dv26-winner-notice-illustration.webp', crop: [426, 166, 822, 822] }],
    wide: [{ file: 'dv26-winner-notice-illustration.webp', crop: [72, 256, 1440, 561], box: [0, 0, 1200, 428] }]
  },
  '2026-12-08-diamond-valley-2026-winning-points-rank': {
    title: '当選ポイントと翌年のランク', theme: '#334166', paper: '#eaf3fc',
    alt: '5,000 Play ポイントの応募枠が一般・プラチナ以上・ダイヤモンドの3色で並ぶゲーム画面',
    square: [photo('prizes-points.webp', [391, 357, 152, 152])],
    wide: [photo('prizes-points.webp', [365, 304, 702, 282], [116, 13, 968, 402])]
  },
  '2026-12-08-diamond-valley-2026-prizes-list': {
    title: '景品別の必要ダイヤ早見表', theme: '#313e58', paper: '#f2f4fb',
    alt: 'Play ポイントとGalaxy Z Fold8 Ultraの景品が並び、応募に必要な1,000ダイヤと4,000ダイヤを比べられる画面',
    square: [photo('prizes-fold8.webp', [862, 305, 456, 278], [3, 30, 250, 196])],
    wide: [photo('prizes-fold8.webp', [366, 302, 1203, 280], [13, 22, 1174, 385])]
  },
  '2026-12-08-diamond-valley-2026-fishing-guide': {
    title: '巨大な湖の釣りとダイヤモンドシップ', theme: '#204955', paper: '#ccedf0',
    alt: '巨大な湖に停泊するダイヤモンドシップの甲板と、船首に向かって立つキャラクターたち',
    square: [photo('lake-diamond-ship.webp', [481, 194, 419, 419])],
    wide: [photo('lake-diamond-ship.webp', [151, 192, 1160, 414])]
  },
  '2026-12-08-diamond-valley-2026-mining-guide': {
    title: '謎の鉱山の落石とトロッコ', theme: '#4e3730', paper: '#e5dac6',
    alt: '謎の鉱山のトロッコと鉱石の山。足元に赤い落石予告が現れている',
    square: [photo('mine-cart-warning.webp', [756, 192, 499, 499])],
    wide: [photo('mine-cart-warning.webp', [756, 205, 821, 293])]
  },
  '2026-12-08-diamond-valley-2026-battle-guide': {
    title: '討伐でダメージを上げるには', theme: '#263e35', paper: '#d7e9d5',
    alt: '深淵の森で青いスライムや黄色いスライムと戦う戦闘画面',
    square: [photo('forest-slimes-26s.webp', [120, 280, 660, 660])],
    wide: [photo('status-skill-bonuses.webp', [308, 374, 1073, 282], [13, 8, 1174, 412])]
  },
  '2026-12-08-diamond-valley-2026-useful-tips': {
    title: '街とミニゲームの便利ワザ9選', theme: '#354a36', paper: '#e3ead0',
    alt: '中央広場の青い日よけの店。野菜売り場の前にいる交換師の頭上に丸い交換マークが浮かぶ',
    square: [photo('plaza-material-trader.webp', [827, 160, 304, 304])],
    wide: [photo('plaza-material-trader.webp', [373, 190, 855, 305])]
  },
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
    title: '無課金でレベル100攻略！', theme: '#243447', paper: '#dce7f3',
    alt: '空の遺跡でガーディアンを倒し、紙吹雪とともにLevel 100へ到達した画面',
    square: [
      photo('guardian-clear-lv100.webp', [22, 18, 550, 142], [8, 10, 240, 64]),
      photo('guardian-clear-lv100.webp', [375, 195, 520, 355], [8, 80, 240, 166])
    ],
    wide: [photo('guardian-clear-lv100.webp', [0, 12, 1280, 620])]
  },
  '2026-12-08-diamond-valley-2026-town-map': {
    title: '街マップで探す、湖・鉱山・神殿', theme: '#173c3a', paper: '#d7e8df',
    alt: 'ダイヤモンド・バレーの街マップ。中央の現在地から巨大な湖、謎の鉱山、謎多き神殿の位置が見える',
    square: [photo('town-map-center.webp', [520, 115, 550, 550])],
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
    title: '賢者の石・秘薬・宝箱は交換すべき？', theme: '#143e40', paper: '#cefbff',
    alt: 'Play ストアの交換所に並ぶ赤い賢者の石、紫のめざめの秘薬、青いダイヤが光る金色の宝箱',
    square: [
      photo('exchange-store.jpg', [72, 210, 228, 228], [10, 10, 112, 112]),
      photo('exchange-store.jpg', [405, 210, 228, 228], [134, 10, 112, 112]),
      photo('exchange-store.jpg', [738, 210, 228, 228], [68, 130, 120, 120])
    ],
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
    title: 'コラボクイズ全60問＋公式X5問の答え', theme: '#242e51', paper: '#eef2f5',
    alt: '原神のクイズ03の問題用紙。瓶・弓・リンゴの絵と、丸数字を組み合わせる手がかりが並ぶ',
    square: [{ file: quiz + 'genshin-03.webp', crop: [28, 14, 234, 234], box: [8, 8, 240, 240] }],
    wide: [{ file: quiz + 'genshin-03.webp', box: [73, 33, 1054, 362] }]
  },
  '2026-12-13-diamond-valley-2026-week2': {
    title: '2週目攻略｜12/14 9時〜特別部屋開放', theme: '#223a52', paper: '#eaf2fb',
    alt: '12月14日9時に一般開放される特別な部屋のモニュメントと1週目報酬画面',
    square: [{ file: '2026-12/diamond-valley-vip-quiz/vip-room.webp', crop: [270, 90, 660, 660] }],
    wide: [
      photo('week-one.webp', [176, 125, 1140, 490], [20, 14, 650, 400]),
      { file: '2026-12/diamond-valley-vip-quiz/vip-room.webp', crop: [120, 90, 960, 640], box: [690, 14, 490, 400] }
    ]
  },
  '2026-12-13-diamond-valley-2026-diamond-farming': {
    title: 'レベル100後のダイヤ効率的な集め方', theme: '#1f4247', paper: '#fce8c8',
    alt: '報酬が解除されました画面に表示された+13700ダイヤモンドと応募枠',
    square: [photo('lv100-prizes-13700.webp', [745, 220, 290, 240], [10, 26, 236, 204])],
    wide: [photo('lv100-prizes-13700.webp', [180, 95, 920, 505], [110, 0, 980, 428])]
  },
  '2026-12-13-diamond-valley-2026-four-campaigns-checklist': {
    title: '同時開催キャンペーン＆Samsungハウス総点検', theme: '#1e3358', paper: '#dce7f7',
    alt: '青いS看板が目印のSamsungハウスと謎解きクリア画面のXシェア案内',
    square: [photo('fgo-room-clear-share.webp', [310, 90, 1060, 690], [8, 28, 240, 200])],
    wide: [
      photo('samsung-entrance.webp', [660, 100, 560, 420], [24, 14, 564, 400]),
      photo('fgo-room-clear-share.webp', [310, 80, 1060, 700], [612, 14, 564, 400])
    ]
  },
  '2026-12-13-diamond-valley-2026-guerrilla-characters': {
    title: 'ゲリラキャラを探せ！12/14〜18 毎日30分限定', theme: '#1c4240', paper: '#d8efe9',
    alt: '神殿を抜け出して街に登場するゲリラキャラの探索舞台となる神殿周辺と広場',
    square: [photo('plaza-temple.webp', [960, 112, 370, 370])],
    wide: [photo('plaza-temple.webp', [680, 125, 980, 390])]
  },
  '2026-12-13-diamond-valley-2026-x-quiz': {
    title: '公式X謎解き全5問の答えと解き方', theme: '#2c365e', paper: '#f3f3f2',
    alt: 'Google Play JP公式Xで出題された5作品のお試し謎解き問題',
    square: [{ file: '2026-12/diamond-valley-x-quiz/genshin-x-quiz.webp', crop: [140, 145, 815, 470], box: [10, 44, 236, 168] }],
    wide: [
      { file: '2026-12/diamond-valley-x-quiz/umamusume-x-quiz.webp', crop: [0, 0, 1080, 810], box: [28, 12, 540, 404] },
      { file: '2026-12/diamond-valley-x-quiz/genshin-x-quiz.webp', crop: [0, 0, 1080, 810], box: [632, 12, 540, 404] }
    ]
  },
  '2026-12-21-diamond-valley-2026-week3': {
    title: '3週目攻略｜第3週の鍵は討伐＆変則日程', theme: '#4a2330', paper: '#fdf1f2',
    alt: '3週目報酬のカウントダウン画面と、深淵の森クリア時に鍵がドロップした画面',
    square: [photo('week3-chests-screen.webp', [78, 165, 378, 378])],
    wide: [
      photo('week3-chests-screen.webp', [60, 110, 1410, 560], [20, 14, 650, 400]),
      photo('week3-battle-key-drop.webp', [100, 30, 1336, 860], [690, 14, 490, 400])
    ]

  },
  '2026-12-29-diamond-valley-2026-week4': {
    title: '4週目攻略｜鍵は採掘で確認！', theme: '#594321', paper: '#fff7e5',
    alt: '第4週の黄色い宝箱2つ取得済みの画面と、謎の鉱山で黄色い鍵を獲得したクリア画面',
    square: [photo('week4-chests-screen.webp', [605, 320, 255, 255])],
    wide: [
      photo('week4-chests-screen.webp', [45, 205, 1735, 677], [20, 14, 650, 400]),
      photo('week4-mining-key-drop.webp', [335, 42, 1377, 863], [690, 14, 490, 400])
    ]
  }
};

async function renderFestivalArtwork(page, articlesDir, id) {
  const card = cards[id];
  const sourceDirectory = card.sourceDirectory || path.join(articlesDir, 'field-photos');
  const sources = {};
  for (const { file } of [...card.square, ...card.wide]) {
    if (sources[file]) continue;
    const data = fs.readFileSync(path.join(sourceDirectory, file));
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
