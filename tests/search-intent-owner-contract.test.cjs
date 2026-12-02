'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = relativePath => fs.readFileSync(path.join(root, relativePath), 'utf8');

test('high-impression JP articles expose the observed search intent without keyword stuffing', () => {
  const superWeekly = read('articles/2026-07-31-super-weekly-reward.html');
  assert.match(
    superWeekly,
    /<title>スーパーウィークリーリワードで何が当たる？Google Play Pointsの賞品と対象ランク<\/title>/
  );
  assert.match(
    superWeekly,
    /<h1[^>]*>スーパーウィークリーリワードで何が当たる？Google Play Pointsの賞品と対象ランク<\/h1>/
  );
  assert.match(superWeekly, /スーパーウィークリーリワードとは？何が当たるの？/);

  const quests = read('articles/2026-07-31-google-play-quests.html');
  assert.match(
    quests,
    /<title>Google Playのクエストとは？始め方・達成条件・反映されない時の確認<\/title>/
  );
  assert.match(
    quests,
    /<h1[^>]*>Google Playのクエストとは？始め方・達成条件・反映されない時の確認<\/h1>/
  );
  assert.match(quests, /「購入」に数えられる取引/);

  const reflection = read('articles/2026-03-10-play-points-reflection-timing.html');
  assert.match(
    reflection,
    /<title>Google Play Pointsが反映されない・遅い時は？いつ付くかと確認する順番<\/title>/
  );
  assert.match(
    reflection,
    /<h1[^>]*>Google Play Pointsが反映されない・遅い時は？いつ付くかと確認する順番<\/h1>/
  );
});

test('Super Ticket intent has a dedicated owner and Super Weekly hands off to it', () => {
  const ticket = read('articles/2026-09-19-google-play-super-ticket.html');
  assert.match(
    ticket,
    /<title>Google PlayのSuper Ticket（スーパーチケット）とは？配布日・保存期限・使い方<\/title>/
  );
  assert.match(ticket, /Super Ticketは「スーパーウィークリーの引き直し券」/);
  assert.match(ticket, /pc\.asobu\.co\.jp\/google-play-pass-super-ticket\//);

  const superWeekly = read('articles/2026-07-31-super-weekly-reward.html');
  assert.match(
    superWeekly,
    /href="\.\/2026-09-19-google-play-super-ticket\.html"/
  );
  assert.doesNotMatch(
    superWeekly,
    /<title>[^<]*Super Ticket[^<]*<\/title>/
  );
});

test('JP promotion-not-showing intent has one troubleshooting owner and contextual hand-offs', () => {
  const owner = read('articles/2026-09-19-play-points-promotion-not-showing.html');
  assert.match(owner, /増量キャンペーンが表示されない理由/);
  assert.match(owner, /Google Playでのカスタマイズ/);
  assert.match(owner, /href="\.\/2026-08-16-play-pass-worth-it\.html"/);
  assert.match(owner, /href="\.\/2026-03-10-play-points-reflection-timing\.html"/);

  const campaign = read('articles/2025-12-25-campaign.html');
  assert.match(campaign, /href="\.\/2026-09-19-play-points-promotion-not-showing\.html"/);

  const latest = read('latest/index.html');
  assert.match(latest, /href="\.\.\/articles\/2026-09-19-play-points-promotion-not-showing\.html"/);
});

test('Korean balance-check intent has one clear owner and descriptive internal anchors', () => {
  const balance = read('ko/articles/google-play-points-balance-history-progress.html');
  assert.match(
    balance,
    /<title>Google Play Points 잔액·내역·등급 진행도 확인 방법<\/title>/
  );
  assert.match(
    balance,
    /<h1[^>]*>Google Play Points 잔액·내역·등급 진행도 확인 방법<\/h1>/
  );
  assert.match(
    balance,
    /Google Play Points 사용법: 쿠폰·Play 크레딧 교환 방법/
  );

  const useCoupons = read('ko/articles/google-play-points-use-coupons.html');
  assert.match(
    useCoupons,
    /href="\/ko\/articles\/google-play-points-balance-history-progress\.html">(?:Google Play Points|포인트) 잔액·내역·등급 진행도 확인 방법<\/a>/
  );
  assert.ok(
    useCoupons.indexOf('href="/ko/articles/google-play-points-balance-history-progress.html"')
      < useCoupons.indexOf('<details class="intl-article-toc"'),
    '残高確認を探す読者は交換手順の目次より前で担当記事へ進める'
  );

  const sitemap = read('sitemap-intl-content-expansion.xml');
  assert.match(
    sitemap,
    /<loc>https:\/\/playpoint-sim\.com\/ko\/articles\/google-play-points-balance-history-progress\.html<\/loc>\s*<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/
  );

  const hub = read('ko/articles/index.html');
  assert.match(hub, />Google Play Points 잔액·내역·등급 진행도 확인 방법<\/span>/);

  const generator = read('scripts/intl-content-expansion.cjs');
  assert.match(generator, /ko: "Google Play Points 잔액·내역·등급 진행도 확인 방법"/);
});

test('exchange comparison and cash-out pages state their different jobs with reciprocal links', () => {
  const cash = read('articles/2026-07-24-play-points-cash-conversion.html');
  assert.match(
    cash,
    /href="\.\/2025-12-25-best-use\.html">交換先おすすめ・使い道の比較ガイド<\/a>/
  );
  assert.match(cash, /「現金化できるか」ではなく、<strong>交換先や使い道を比べたい<\/strong>/);

  const bestUse = read('articles/2025-12-25-best-use.html');
  assert.match(
    bestUse,
    /href="\.\/2026-07-24-play-points-cash-conversion\.html">交換できるもの・できないものを見る<\/a>/
  );
  assert.match(bestUse, /<strong>現金・PayPayへ替えたい<\/strong>Play Pointsは換金できません。/);
});

test('central article surfaces stay in sync with updated JP titles', () => {
  const expected = [
    'スーパーウィークリーリワードで何が当たる？Google Play Pointsの賞品と対象ランク',
    'Google PlayのSuper Ticket（スーパーチケット）とは？配布日・保存期限・使い方',
    'Google Playのクエストとは？始め方・達成条件・反映されない時の確認',
    'Google Play Pointsが反映されない・遅い時は？いつ付くかと確認する順番'
  ];

  for (const file of ['blog/articles.json', 'blog/index.html', 'feed.xml', 'atom.xml']) {
    const source = read(file);
    for (const title of expected) {
      assert.ok(source.includes(title), `${file} missing updated title: ${title}`);
    }
  }
});
