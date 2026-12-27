'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { getLocalizedGameGuideLinks, ALL_GUIDES } = require('./intl-game-guide-expansion.cjs');

const HUB_CONTENT = {
  en: {
    modifiedAt: '2026-10-12',
    description: 'Explore Google Play Points guides for the US, UK, Australia and India. Compare local levels, game purchases and rewards, or find help with a payment.',
    links: [
      ["/en/articles/cod-mobile-cp-web-store-vs-google-play.html", "COD Mobile CP: Official Web Store vs Google Play"],
      ["/en/articles/genshin-top-up-center-vs-google-play.html", "Genshin Top-Up Center vs Google Play: Does the 300 Primogem Bonus Apply to You?"],
      ["/en/articles/genshin-free-blazing-lionfang.html", "Genshin Impact 7.3: How to get the free Blazing Lionfang claymore"],
      ["/en/articles/pokemon-unite-library.html", "Pokémon UNITE is shutting down: download your Library before you switch phones"],
      ["/en/articles/colorful-stage-december-2026-premium-mission-pass.html", "COLORFUL STAGE December Premium Mission Pass: Stop at 9,800 for Crystals?"],
      ["/en/articles/fgo-na-christmas-2026-santa-abigail-advent-deadlines.html", "FGO NA Christmas 2026: Can you recruit Santa Abigail if you’ve only cleared Fuyuki?"],
      ["/en/articles/hsr-4-7-nameless-honor-deadline.html", "Honkai: Star Rail 4.7 battle pass: Web sales end before in-game sales"],
      ["/en/articles/hsr-4-8-fleeting-glow-shards-and-bangboo-jade.html", "HSR 4.8 store guide: Save your Shards for Fleeting Glow and your Jade for Bangboo"],
      ["/en/articles/hsr-free-astra-yao.html", "Free Astra Yao in Honkai: Star Rail: When and how to claim her"],
      ["/en/articles/zzz-3-4-filmgoer-6480-7000-ticket-stubs.html", "ZZZ Filmgoer Thank-You Gift: 6,480 Monochrome leaves you 520 stubs short"],
      ["/en/articles/pokemon-go-december-pass-web-store.html", "Pokémon GO December GO Pass: When the $14.99 Ultra Box Is Worth It"],
      ["/en/articles/pokemon-go-winter-holiday-pass-2026.html", "Pokémon GO Winter Holiday Pass: Keep It Free for Eggs, Pay for Raid Days?"],
      ["/en/articles/pokemon-go-chingling-hatch-day-ticket-2026.html", "Chingling Hatch Day: Is the $1.99 Ticket Worth It?"],
      ["/en/articles/pokemon-go-armored-mewtwo-clone-raid-day-2026.html", "Armored Mewtwo Raid Day: Save 2–5 P.M. for Mewtwo, Not the Clones"],
      ["/en/articles/pokemon-go-lucky-trades-new-year-2027.html", "Pokémon GO Lucky Trades in 2027: Wait Before Trading Your 2021 Pokémon"],
      ["/en/articles/pokemon-sleep-holiday-2026-candy-boost.html", "Pokémon Sleep Holiday 2026: When to Turn Candy Boost Off"],
      ["/en/articles/pokemon-masters-ex-new-year-masters-fest-free-rewards.html", "Pokémon Masters EX New Year’s Masters Fest: Claim the First 500 Gems Before They Rotate Out"],
      ["/en/articles/pokemon-tcg-pocket-silver-ocean-rental-decks.html", "Pokémon TCG Pocket Silver Ocean: Try Lugia ex Before You Spend Hourglasses"],
      ["/en/articles/pokemon-go-choose-your-path-daydream.html", "Pokémon GO Choose Your Path: Which time zone controls your deadline?"],
      ["/en/articles/black-desert-calpheon-codes.html", "Black Desert Mobile Calpheon Ball codes: which Fever tickets expire first?"],
      ["/en/articles/black-desert-calpheon-step-up.html", "Black Desert Mobile Calpheon Step-Up: Step III says $99.99. What's the actual total?"],
      ["/en/articles/clash-blizzard-axe.html", "Clash of Clans Blizzard Axe: get it free or buy the Craft Pass?"],
      ["/en/articles/codmobile-holiday.html", "COD Mobile Double CP vs. Fallout packs: what $4.99 or £4.99 gets you"],
      ["/en/articles/dispatch-android.html", "Is Dispatch free on Android? Four free episodes and the Google Play price"],
      ["/en/articles/fortnite-crew.html", "Fortnite Crew December 2026: should you resubscribe before New Year?"],
      ["/en/articles/kotor-google-play-sale.html", "KOTOR 1 and 2 on Google Play: both for $10, or start with Play Pass"],
      ["/en/articles/replaced-android.html", "REPLACED on Android and Windows: one Google Play purchase, two places to play"],
      ["/en/articles/warframe-tennobaum-free.html", "Warframe Tennobaum 2026: free rewards in January, plus a code to use now"],
      ['/en/articles/google-play-points-super-weekly-reward.html', 'Super Weekly Prize eligibility, prize stock and Super Tickets'],
      ['/en/articles/google-play-quests.html', 'Google Play quest not working? Check progress and purchase rules']
    ]
  },
  ko: {
    modifiedAt: '2026-10-12',
    description: '대한민국 공식 조건을 확인한 Google Play Points 등급표, 적립·사용법, 프로모션, 계정 문제 해결과 게임별 결제 비교 가이드 모음입니다.',
    links: [
      ["/ko/articles/seven-deadly-sins-origin-hana.html", "일곱 개의 대죄: Origin 최대 2만원 캐시백, Google Play에서 결제해도 받을까?"],
      ["/ko/articles/temppal-8x-boost.html", "템빨 구글 플레이 포인트 8배: 12월 22일까지 시작, 적립은 시작일부터 7일"],
      ["/ko/articles/temppal-pc-75.html", "템빨 PC 75% 할인: 차원 여행자 STEP3까지 사면 얼마일까?"],
      ['/ko/articles/google-play-points-super-weekly-reward.html', 'Super Weekly Prize 대상·재고·슈퍼 티켓'],
      ['/ko/articles/google-play-quests.html', 'Google Play 퀘스트가 표시되지 않거나 완료되지 않을 때']
    ]
  },
  tw: {
    modifiedAt: '2026-10-12',
    description: '依台灣官方條件核對的 Google Play Points 等級表、積點與兌換方式、活動加碼、帳號疑難排解與手遊課金比較指南總覽。',
    links: [
      ["/tw/articles/taiwan-carrier-december.html", "Google Play 年末電信代扣：台灣大哥大折 NT$50，中華電信抽 Hami Point"],
      ["/tw/articles/mabinogi-paladin-packs-tw.html", "《瑪奇 Mobile》聖騎士紀念套組：同樣 NT$1,000，套組 I 買兩次和套組 II 差在哪？"],
      ["/tw/articles/wuthering-waves-mycard-2026-12.html", "《鳴潮》MyCard 愛彌斯抽獎：儲值完還有一步，NT$1,690 與 NT$3,290 抽什麼？"],
      ['/tw/articles/google-play-points-super-weekly-reward.html', '超級每週獎勵資格、庫存與超級票券'],
      ['/tw/articles/google-play-quests.html', 'Google Play 任務沒有顯示或無法完成']
    ]
  }
};

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function syncArticleHub(rootDir, locale, config) {
  const file = path.join(rootDir, locale, 'articles', 'index.html');
  let html = fs.readFileSync(file, 'utf8');
  // 生成された一覧が持つ実際の更新日を、手動リンク台帳の古い日付で戻さない。
  const modifiedAt = [config.modifiedAt, html.match(/<meta name="last-modified" content="(\d{4}-\d{2}-\d{2})">/)?.[1]]
    .filter(Boolean).sort().at(-1);

  html = html.replace(/<meta name="description" content="[^"]+">/, `<meta name="description" content="${config.description}">`);
  html = html.replace(/<meta name="last-modified" content="\d{4}-\d{2}-\d{2}">/, `<meta name="last-modified" content="${modifiedAt}">`);
  html = html.replace(/<meta property="og:description" content="[^"]+">/, `<meta property="og:description" content="${config.description}">`);
  html = html.replace(/<meta name="twitter:description" content="[^"]+">/, `<meta name="twitter:description" content="${config.description}">`);
  html = html.replace(/("description":\s*)"[^"]+"/, `$1${JSON.stringify(config.description)}`);
  html = html.replace(/(<p class="hero-meta">[^<]*?)\d{4}-\d{2}-\d{2}(<\/p>)/, `$1${modifiedAt}$2`);

  for (const [href] of config.links) {
    const duplicate = new RegExp(`\\s*<li><a href="${escapeRegExp(href)}">[\\s\\S]*?<\\/a><\\/li>`, 'g');
    html = html.replace(duplicate, '');
  }

  const listItems = config.links
    .map(([href, label]) => `                <li><a href="${href}">${label}</a></li>`)
    .join('\n');
  const insertionPoint = /(<section class="section related-links-section"[^>]*>[\s\S]*?<ul>)/;
  if (!insertionPoint.test(html)) {
    throw new Error(`Could not locate the article list in ${path.relative(rootDir, file)}`);
  }
  // 価格の $1.99 等を置換パターンとして扱わず、一覧文字列をそのまま入れる。
  html = html.replace(insertionPoint, match => `${match}\n${listItems}`);
  fs.writeFileSync(file, html);
}

function syncIntlManualContent(rootDir) {
  for (const [locale, config] of Object.entries(HUB_CONTENT)) {
    const gameGuideLinks = getLocalizedGameGuideLinks(locale);
    syncArticleHub(rootDir, locale, {
      ...config,
      modifiedAt: ALL_GUIDES.reduce((latest, guide) => {
        const date = guide.modifiedAt?.[locale];
        return date && date > latest ? date : latest;
      }, config.modifiedAt),
      links: [...gameGuideLinks, ...config.links]
    });
  }
}

module.exports = {
  HUB_CONTENT,
  syncIntlManualContent
};
