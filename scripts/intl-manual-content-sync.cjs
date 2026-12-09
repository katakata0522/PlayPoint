'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { getLocalizedGameGuideLinks, ALL_GUIDES } = require('./intl-game-guide-expansion.cjs');

const HUB_CONTENT = {
  en: {
    modifiedAt: '2026-10-12',
    description: 'Explore Google Play Points guides for the US, UK, Australia and India. Compare local levels, game purchases and rewards, or find help with a payment.',
    links: [
      ['/en/articles/google-play-points-super-weekly-reward.html', 'Super Weekly Prize eligibility, prize stock and Super Tickets'],
      ['/en/articles/google-play-quests.html', 'Google Play quest not working? Check progress and purchase rules']
    ]
  },
  ko: {
    modifiedAt: '2026-10-12',
    description: '대한민국 공식 조건을 확인한 Google Play Points 등급표, 적립·사용법, 프로모션, 계정 문제 해결과 게임별 결제 비교 가이드 모음입니다.',
    links: [
      ['/ko/articles/google-play-points-super-weekly-reward.html', 'Super Weekly Prize 대상·재고·슈퍼 티켓'],
      ['/ko/articles/google-play-quests.html', 'Google Play 퀘스트가 표시되지 않거나 완료되지 않을 때']
    ]
  },
  tw: {
    modifiedAt: '2026-10-12',
    description: '依台灣官方條件核對的 Google Play Points 等級表、積點與兌換方式、活動加碼、帳號疑難排解與手遊課金比較指南總覽。',
    links: [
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
  html = html.replace(insertionPoint, `$1\n${listItems}`);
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
