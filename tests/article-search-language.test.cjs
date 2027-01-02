'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const search = require('../js/article-search.js');
const manifest = require('../blog/articles.json').filter(article => article.listed !== false);
const index = require('../blog/article-search-index.json').articles;
// 一覧が実際に使う、台帳と本文索引を結合したレコードで検証する。
const articles = manifest.map(article => ({ ...article, sections: index.find(entry => entry.path === new URL(article.file, 'https://playpoint-sim.com/blog/').pathname)?.sections || [] }));
function hits(query) { return articles.filter(article => search.matches(article, query, 'ja')).sort((a,b) => search.score(b, query, 'ja') - search.score(a, query, 'ja')); }

test('4言語の抜粋は表示だけを短くし、全文一致・順位・本文への到達先を保つ', () => {
  for (const [locale, limit, sentence] of [
    ['ja', 80, '特典の条件と受け取り方法を確認できます。'],
    ['en', 160, 'Compare the available rewards and check the eligibility rules. '],
    ['ko', 100, '보상을 비교하고 계정별 이용 조건을 확인하세요. '],
    ['tw', 80, '比較獎勵內容，並確認帳號與領取期限。']
  ]) {
    const article = { title: 'Rewards', description: sentence.repeat(12), sections: [{id:'conditions', heading:'Details', text:sentence.repeat(12) + ' uniquecondition'}] };
    const before = JSON.stringify(article), rank = search.score(article, 'uniquecondition', locale);
    for (const query of ['', 'Rewards', 'unknown', 'uniquecondition']) {
      const snippet = search.excerpt(article, query, locale);
      assert.ok(Array.from(snippet.text).length <= limit + 2, `${locale}: ${query}`);
      assert.ok(snippet.text.endsWith('…') || snippet.text.endsWith('uniquecondition'));
      if (query === 'uniquecondition') {
        assert.equal(snippet.id, 'conditions');
        assert.equal(snippet.heading, 'Details');
        assert.ok(snippet.text.includes('uniquecondition'));
      }
    }
    assert.equal(search.matches(article, 'uniquecondition', locale), true);
    assert.equal(search.score(article, 'uniquecondition', locale), rank);
    assert.equal(JSON.stringify(article), before, '本文・索引を短縮しない');
  }
});

test('抜粋は英単語・韓国語の語節・絵文字を壊さず、短い説明はそのまま表示する', () => {
  for (const locale of ['en', 'ko']) {
    const words = locale === 'en' ? 'eligible purchases subscription conditions ' : '구매 조건과 구독 갱신 혜택을 확인하세요 ';
    const snippet = search.excerpt({description:words.repeat(12)}, '', locale).text;
    assert.ok(words.split(' ').includes(snippet.replace(/…$/, '').split(' ').at(-1)));
  }
  assert.equal(search.excerpt({description:'短い説明です。'}, '', 'ja').text, '短い説明です。');
  assert.equal(search.excerpt({}, '', 'tw').text, '');
  const emoji = search.excerpt({description:'🎁'.repeat(100)}, '', 'tw').text;
  assert.equal(emoji, '🎁'.repeat(80) + '…');
  const article = {sections:[{id:'tickets', heading:'Rewards', text:'Super Weekly Prize ' + '條件。'.repeat(20) + 'Super Ticket 的領取條件。' + '後續說明。'.repeat(20)}]};
  assert.ok(search.excerpt(article, 'Super Ticket', 'tw').text.includes('Super Ticket'), '複合キーワードは語句全体の近くを抜粋し、手前の文末で切らない');
  article.description = 'Super Ticket 的領取期限與重抽條件。';
  article.sections[0].text = '台灣等級官方說明已列出現行規則。'.repeat(20);
  article.sections[0].heading = 'Super Ticket';
  assert.deepEqual(search.excerpt(article, 'Super Ticket', 'tw'), {text:article.description,id:'tickets',heading:'Super Ticket'}, '本文の見出しだけに一致するときは内容を伝える説明文を使い、到達先を残す');
});

test('英語のquestとquestsは同じ記事へ進み、requestsには誤一致しない', () => {
  const localized = require('../en/articles/article-search-index.json').articles;
  const ranked = query => localized.filter(a => search.matches(a, query, 'en')).sort((a,b) => search.score(b, query, 'en') - search.score(a, query, 'en')).map(a => a.path);
  assert.deepEqual(ranked('quests'), ranked('quest'));
  assert.equal(ranked('quests')[0], '/en/articles/google-play-quests.html');
  assert.equal(search.matches({title:'Payment requests'}, 'quests', 'en'), false);
});

test('現地名・正式名・略称から海外の同じゲーム記事へ進み、追加条件は捨てない', () => {
  for (const [locale,queries,slug] of [
    ['en',['Puzzle & Dragons','Puzzle and Dragons','P&D'],'puzzle-and-dragons-pass'],
    ['ko',['페이트/그랜드 오더','페그오','FGO'],'fgo-guaranteed-summon-play-points'],
    ['ko',['퍼즐앤드래곤','퍼드패스'],'puzzle-and-dragons-pass'],
    ['ko',['포켓몬고','Pokemon GO'],'pokemon-go-google-play-vs-web-store'],
    ['tw',['龍族拼圖','Puzzle & Dragons'],'puzzle-and-dragons-pass'],
    ['tw',['寶可夢GO','Pokemon GO'],'pokemon-go-google-play-vs-web-store']
  ]) {
    const localized = require(`../${locale}/articles/article-search-index.json`).articles;
    for (const query of queries) {
      const matches = localized.filter(a=>search.matches(a,query,locale)).sort((a,b)=>search.score(b,query,locale)-search.score(a,query,locale));
      assert.equal(matches[0]?.path,`/${locale}/articles/${slug}.html`,query);
      assert.equal(localized.filter(a=>search.matches(a,query+' zzzzunknown9988',locale)).length,0,query+'のAND条件');
    }
  }
});

test('海外でもPokemon Sleepと現地名から同じパス記事を探せる', () => {
  for (const [locale, queries] of [
    ['en', ['Pokémon Sleep', 'Pokemon Sleep']],
    ['ko', ['포켓몬 슬립', 'Pokémon Sleep', 'Pokemon Sleep']],
    ['tw', ['Pokémon Sleep', 'Pokemon Sleep', '寶可夢睡眠']]
  ]) {
    const localized = require(`../${locale}/articles/article-search-index.json`).articles;
    const expected = localized.filter(article => search.matches(article, queries[0], locale)).map(article => article.path).sort();
    assert.ok(expected.some(value => value.endsWith('/pokemon-sleep-premium-pass-plans.html')), locale);
    for (const query of queries) {
      assert.deepEqual(localized.filter(article => search.matches(article, query, locale)).map(article => article.path).sort(), expected, locale + ': ' + query);
    }
  }
});

test('台湾の公式商品名から該当記事へ進み、別ゲームのパスを同一視しない', () => {
  const localized = require('../tw/articles/article-search-index.json').articles;
  for (const [query, slug, other] of [
    ['特級護照', 'pokemon-tcg-pocket-premium-pass', 'pokemon-sleep-premium-pass-plans'],
    ['進階票證', 'pokemon-sleep-premium-pass-plans', 'pokemon-tcg-pocket-premium-pass'],
    ['進階兌換處', 'pokemon-sleep-premium-pass-plans', 'pokemon-tcg-pocket-premium-pass'],
    ['開包力', 'pokemon-tcg-pocket-premium-pass', 'pokemon-sleep-premium-pass-plans']
  ]) {
    const matched = localized.filter(article => search.matches(article, query, 'tw'))
      .sort((a, b) => search.score(b, query, 'tw') - search.score(a, query, 'tw'));
    assert.equal(matched[0]?.path, `/tw/articles/${slug}.html`, query);
    assert.equal(matched.some(article => article.path === `/tw/articles/${other}.html`), false, query);
    assert.equal(localized.some(article => search.matches(article, query + ' 未掲載xyz9988', 'tw')), false);
  }
  for (const [query, slug] of [
    ['超級票券', 'google-play-points-super-weekly-reward'],
    ['Super Ticket', 'google-play-points-super-weekly-reward'],
    ['集章卡', 'google-play-points-stamp-cards'],
    ['集點卡', 'google-play-points-stamp-cards']
  ]) {
    const matched = localized.filter(article => search.matches(article, query, 'tw'))
      .sort((a, b) => search.score(b, query, 'tw') - search.score(a, query, 'tw'));
    assert.equal(matched[0]?.path, `/tw/articles/${slug}.html`, query);
  }
});

test('読者の目的を表す自然文を回答に結び、数字の桁を取り違えない', () => {
  for (const [query, id] of [
    ['毎週何がもらえる', 'weekly-reward'], ['課金しないで貯めたい', 'earn-play-points-free'],
    ['ポイントを一番お得に使いたい', 'best-use'], ['ウィークリー', 'weekly-reward'],
    ['1ポイントは何円', 'points-value-1'], ['100ポイントは何円', 'points-value-100']
  ]) assert.equal(hits(query)[0]?.id, id, query);
  assert.equal(search.matches({ title: '100ポイント' }, '1ポイント', 'ja'), false);
  assert.equal(search.matches({ title: '1ポイント' }, '1ポイント', 'ja'), true);
  assert.equal(hits('課金しないで貯めたい 未掲載xyz').length, 0);
});

test('必要額と開催情報は記事以外の回答へも案内する', () => {
  const destinations = require('../blog/article-search-index.json').destinations;
  assert.equal(destinations.length, 4);
  const cases = [['あといくらでゴールド', 'guides/ranks/', 'rank_cost'], ['今週の特典', 'latest/', 'current_benefits'], ['キャンペーンいつ', 'latest/', 'current_benefits']];
  for (const [query, owner, intent] of cases) {
    const matches = destinations.filter(a => search.matches(a, query, 'ja')).sort((a,b) => search.score(b, query, 'ja') - search.score(a, query, 'ja'));
    assert.equal(matches[0]?.path, '/' + owner, query);
    assert.equal(search.intentId(query), intent, query);
  }
  assert.equal(search.intentId('連絡先 personal@example.com'), 'other');
});

test('ポケモンGOの日本語と公式表記から同じ比較記事にたどり着く', () => {
  const expected = hits('Pokémon GO');
  assert.match(expected[0]?.id || '', /pokemon-go/);
  for (const query of ['ポケモンGO', 'Pokemon GO', 'PokémonGO', 'ポケモン GO']) {
    assert.deepEqual(hits(query).map(article => article.id), expected.map(article => article.id), query);
  }
});

test('普段の質問から対象と症状を分け、一般的な回答を先頭にする', () => {
  const cases = [
    ['ポイントが消えた', 'points-disappeared'], ['ポイントがなくなったんだけど', 'points-disappeared'],
    ['ポイントが消えました', 'points-disappeared'], ['失効', 'expiration'], ['ポイントの有効期限はいつ', 'expiration'],
    ['ポイントの期限が切れた', 'expiration'], ['ポイントがいつ付くのか知りたい', 'play-points-reflection-timing'],
    ['ポイントが反映されないのはなぜ', 'play-points-reflection-timing'], ['ぷれいぽいんとがつかない', 'play-points-reflection-timing'],
    ['ポイントが反映されてない', 'play-points-reflection-timing'], ['ポイントがついてない', 'play-points-reflection-timing'],
    ['ポイントがもらえない', 'play-points-reflection-timing'], ['ウィークリーがもらえない', 'weekly-reward-not-showing'],
    ['プレイポイントに登録できない', 'play-points-cannot-join'], ['クーポンが見つからない', 'play-points-coupon-not-applied'],
    ['クーポンが使えません', 'play-points-coupon-not-applied'], ['キャンペーンが出てこない', 'play-points-promotion-not-showing'],
    ['ウィークリーが受け取れない', 'weekly-reward-not-showing'], ['交換したアイテムが届かない', 'redeemed-item-not-received']
  ];
  for (const [query, id] of cases) assert.equal(hits(query)[0]?.id, id, query);
});

test('サービス表記・ゲームの正式名・略称・ひらがな・全角を同じ対象として探す', () => {
  for (const query of ['プレイポイント', 'ぷれいぽいんと', 'Ｐｌａｙ Ｐｏｉｎｔｓ', 'GooglePlayPoints', 'グーグル プレイ ポイント', 'Googleプレイポイント', 'GooglePlay ポイント', 'グーグルプレイ ポイント', 'Google プレイポイント', 'google playポイント', 'グーグル プレイポイント']) {
    assert.equal(hits(query)[0]?.id, 'getting-started', query);
    assert.equal(hits(query).length, articles.length, query);
  }
  const cases = [['ニケの月パスについて教えて', 'nikke-monthly-card-midasbuy-2026'],
    ['にけ 月パス', 'nikke-monthly-card-midasbuy-2026'], ['原神の月パスはいくらですか', 'genshin-welkin-value-2026'],
    ['げんしん 月パス', 'genshin-welkin-value-2026'], ['Honkai Star Rail 月パス', 'starrail-supply-pass-value-2026']];
  for (const [query,id] of cases) assert.equal(hits(query)[0]?.id,id,query);
  // Play Passの横断比較記事もモンストの課金に言及するが、一般的な課金検索では専用記事を最優先する。
  assert.match(hits('モンスターストライク 課金')[0]?.id || '', /monst/);
  assert.ok(hits('モンスターストライク 課金').some(article => article.id === 'diamond-play-pass-break-even-2026'));
  assert.deepEqual(hits('プレイ クレジットが使えない').map(a=>a.id),hits('プレイクレジットが使えない').map(a=>a.id));
  assert.ok(hits('プレイ クレジットが使えない').some(a=>a.id==='play-credit-not-working'));
});

test('既知の長い名前の一文字誤入力を拾い、短い語や未知の条件を推測しない', () => {
  for (const query of ['プレイポインツ', 'プレイポイト', 'プレイポイイント', 'プライポイント', 'プレイポンイト', 'グーグルプレィポイント'])
    assert.equal(hits(query)[0]?.id, 'getting-started', query);
  assert.equal(hits('プレイポインツが消えた')[0]?.id, 'points-disappeared');
  assert.match(hits('モンスターストラィク 課金')[0]?.id || '', /monst/);
  assert.ok(hits('モンスターストラィク 課金').length > 0);
  assert.equal(search.matches({ title:'ニケ' }, 'ニキ', 'ja'), false);
  assert.equal(hits('原神 存在しない条件xyz').length, 0);
  assert.equal(hits('ポイントがない').some(article => article.id === 'getting-started'), false);
});

test('個別条件を一般案内で上書きせず、絞り込みとAND条件を維持する', () => {
  assert.equal(hits('機種変更でポイントが消えた')[0]?.id, 'device-change');
  assert.equal(hits('インストール ポイントが付かない')[0]?.id, 'install-offer-points-not-received');
  assert.match(hits('スーパーチケット 失効')[0]?.id || '', /super-ticket/);
  assert.equal(hits('モンスト 初心者').some(article => article.id === 'getting-started'), false);
  assert.equal(hits('パズドラ ドッカン').length, 0);
  assert.notDeepEqual(search.tokens('ポイントが貯まらない'),search.tokens('ポイントが反映されない'), '獲得条件と反映遅延を一律に同一視しない');
  const utils = require('../blog/utils.js');
  const filtered = utils.filterListedArticles(articles, { search:'ニケ 月パス', gameTitle:'原神' });
  assert.equal(filtered.length, 0);
});

test('ゼロ件時の候補は回答の関連度で並べ、通常検索の追加条件を消さない', () => {
  for (const [query, id] of [['プラチナ 維持費', 'playpoints-rank-maintenance'], ['ポイントがついてこない', 'play-points-reflection-timing'], ['ポイントを現金にしたい', 'play-points-cash-conversion'], ['プリペイド', 'gift-card']]) assert.equal(hits(query)[0]?.id, id, query);
  const cashQuery = 'ポイントを現金にしたい 未掲載xyz';
  assert.equal(hits(cashQuery).length, 0);
  assert.deepEqual(search.suggest(articles, cashQuery, 'ja').map(article => article.id), ['play-points-cash-conversion']);
  const query = 'ポイントが反映されてない 未掲載の条件xyz';
  assert.equal(hits(query).length,0);
  assert.equal(search.suggest(articles,query,'ja')[0]?.id,'play-points-reflection-timing');
  const specific = 'インストール ポイントが反映されてない 未掲載の条件xyz';
  assert.equal(hits(specific).length,0);
  assert.equal(search.suggest(articles,specific,'ja')[0]?.id,'install-offer-points-not-received');
  const gameQuery = 'にけ 月パス 未掲載の条件xyz';
  assert.equal(hits(gameQuery).length,0);
  assert.equal(search.suggest(articles,gameQuery,'ja')[0]?.id,'nikke-monthly-card-midasbuy-2026');
});

test('本文索引の遅延読み込み後にも検索キャッシュを更新し、節へのリンクを返す', () => {
  const article = { title:'Guide', description:'Summary', sections:[] };
  assert.equal(search.matches(article,'げんしん 月パス','ja'),false);
  article.sections = [{ id:'answer', heading:'原神の空月の祝福', text:'毎日受け取る条件を確認します。' }];
  assert.equal(search.matches(article,'げんしん 月パス','ja'),true);
  assert.equal(search.excerpt(article,'げんしん 月パス','ja').id,'answer');
  article.title = 'ニケの30日補給'; article.sections = [];
  assert.equal(search.matches(article,'原神 月パス','ja'),false);
  assert.equal(search.matches(article,'にけ 月パス','ja'),true);
  const terms = search.tokens('ニケ 月パス'); terms.push('不要な変更');
  assert.equal(search.tokens('ニケ 月パス').includes('不要な変更'),false);
});

test('空入力は全件、未知語・記号だけ・過長入力は誤って全件に一致しない', () => {
  assert.equal(hits('').length, articles.length);
  for (const query of ['？！？', 'あ'.repeat(257), '原神 ' + 'x'.repeat(300), '<script>alert(1)</script>', '😀😀😀😀'])
    assert.equal(hits(query).length,0,query.slice(0,40));
  assert.ok(hits('ない').length < articles.length, '否定だけの入力を空の検索として扱わない');
  const tooMany = Array.from({length:13},(_,i) => 'word'+i).join(' ');
  assert.equal(search.matches({ title:tooMany },tooMany,'ja'),false);
});

test('英語検索ではPokemonのようなアクセント省略入力でもPokémon記事に一致し、日本語・韓国語の文字結合は壊さない', () => {
  const localized = require('../en/articles/article-search-index.json').articles;
  const rank = query => localized.filter(article => search.matches(article, query, 'en')).sort((a, b) => search.score(b, query, 'en') - search.score(a, query, 'en')).map(article => article.path);
  const withAccent = rank('Pokémon');
  const asciiOnly = rank('Pokemon');
  assert.ok(withAccent.length >= 3, 'Pokémon articles must exist in EN index');
  assert.deepEqual(asciiOnly, withAccent);
  assert.ok(hits('ゲーム ポイント').length > 0, 'Japanese dakuten matching stays intact');
  const ko = require('../ko/articles/article-search-index.json').articles;
  assert.ok(ko.some(article => search.matches(article, '포켓몬', 'ko')), 'Korean Hangul matching stays intact');
});

test('article-specific alternative terms remain AND search only, without changing fallback suggestions', () => {
  for (const [query, slug] of [
    ['\u30e2\u30f3\u30b9\u30c8 \u30aa\u30fc\u30d6100\u500b \u5024\u6bb5', 'monst-orbs-100-cost'],
    ['\u30dd\u30b1\u30e2\u30f3GO \u30a6\u30a7\u30d6\u30b9\u30c8\u30a2 \u8cfc\u5165\u5c65\u6b74', 'pokemon-go-web-store-order-history'],
    ['\u30dd\u30b1\u30e2\u30f3GO \u30a6\u30a7\u30d6\u30b9\u30c8\u30a2 \u6ce8\u6587\u5c65\u6b74', 'pokemon-go-web-store-order-history']
  ]) {
    assert.ok(hits(query)[0]?.file.includes(slug), query);
    assert.equal(hits(query + ' zzzzunknown9988').length, 0);
  }
  assert.equal(hits('\u30dd\u30b1\u30e2\u30f3GO \u30a6\u30a7\u30d6\u30b9\u30c8\u30a2 \u9818\u53ce\u66f8').length, 0);
  const fixture = { title: 'Fixture', path: '/articles/2026-12-20-monst-orbs-100-cost.html' };
  assert.equal(search.matches(fixture, '\u5024\u6bb5', 'ja'), true);
  assert.deepEqual(search.suggest([fixture], '\u5024\u6bb5', 'ja'), []);
  assert.equal(search.matches(fixture, '\u5024\u6bb5', 'en'), false);
  fixture.path = '/articles/other.html';
  assert.equal(search.matches(fixture, '\u5024\u6bb5', 'ja'), false);
});
test('実索引の各言語の掲載タイトルをそのまま入力して記事へ戻れる', () => {
  for (const locale of ['ja', 'en', 'ko', 'tw']) {
    const rows = locale === 'ja' ? index : require(`../${locale}/articles/article-search-index.json`).articles;
    for (const row of rows) {
      for (const q of new Set([row.title, row.title.replace(/[’‘]/g, "'")])) {
        assert.ok(search.matches(row, q, locale), locale + ': ' + q);
      }
    }
    if (locale !== 'ja') {
      const overLimit = Array.from({length:25}, (_, n) => 'word'+n).join(' ');
      assert.equal(search.matches({title:overLimit}, overLimit, locale), false);
    }
  }
});

test('質問末尾の句読点は海外検索でも語の一部にせず、空の記号検索には一致しない', () => {
  for (const [locale, q] of [['en','gift card'],['ko','유효기간'],['tw','優惠券'],['ja','ギフトカード']]) {
    const rows = locale === 'ja' ? index : require(`../${locale}/articles/article-search-index.json`).articles;
    const paths = query => rows.filter(item => search.matches(item, query, locale)).map(item => item.path);
    const expected = paths(q);
    assert.ok(expected.length > 1);
    for (const mark of ['?', '？', '!', '！', '。', '??']) {
      assert.deepEqual(paths(q + mark), expected);
      assert.deepEqual(paths(mark), []);
    }
  }
});

test('数字・pt・桁区切りは同じ額だけを検索し、辞書の内部番号とは混同しない', () => {
  for (const locale of ['ja','en','ko','tw']) {
    const aliasOnly = {title:'Play Points',description:''};
    assert.equal(search.matches(aliasOnly,'0',locale),false);
    assert.equal(search.score(aliasOnly,'0',locale),0);
    assert.deepEqual(search.suggest([aliasOnly],'0',locale),[]);
    assert.equal(search.matches({title:'15,000'},'15000',locale),true);
    assert.equal(search.matches({title:'15000'},'１５，０００',locale),true);
    assert.equal(search.matches({title:'1,500'},'15000',locale),false);
  }
  for (const n of ['1','10','100','150','1000']) {
    for (const query of [n+'pt', n+' pt', n+'ポイント']) {
      assert.equal(search.matches({title:n+'ポイント'},query,'ja'),true,query);
      assert.equal(search.matches({title:'改定'},query,'ja'),false,query);
      for (const other of ['10','100','150','1000'].filter(x=>x!==n)) {
        assert.equal(search.matches({title:other+'pt'},query,'ja'),false,n+' vs '+other);
      }
    }
  }
});

test('明示数量だけなら値と単位の一致を要求し、別の節の数字や桁の末尾で誤採点しない', () => {
  for (const [query, falseTitle, trueTitle] of [
    ['100pt','100円で1ポイント付与','１００ポイント獲得'], ['10pt','10万円で150ポイント付与','10 pt獲得'],
    ['500円','1,500円還元','税込500円'], ['1.5pt','11.5ポイント付与','1.50 pt獲得'],
    ['1,000pt','1000円で10ポイント','1,000 ポイント獲得']
  ]) {
    assert.equal(search.matches({title:falseTitle},query),false);
    assert.equal(search.matches({title:trueTitle},query),true);
    const body = { title:falseTitle, sections: [{id:'other',heading:'別の例',text:falseTitle},{id:'target',heading:'目安',text:trueTitle}] };
    assert.equal(search.matches(body,query),true);
    assert.equal(search.score(body,query),0);
    assert.equal(search.excerpt(body,query).id,'target');
  }
  assert.equal(search.matches({title:'価格500',description:'円ではなくドル'},'500円'),false);
  assert.equal(search.matches({title:'500円相当を貯める方法'},'500 貯める'),true);
});
test('全文索引の件数・URL・本文とメタデータを区別する', () => {
  for (const [locale,p] of [['ja','blog'],['en','en/articles'],['ko','ko/articles'],['tw','tw/articles']]) {
    const full = require('../'+p+'/article-search-index.json'), meta = require('../'+p+'/article-search-meta.json');
    const byPath = search.readIndex(full,locale);
    const allPaths = new Set(byPath.keys());
    assert.deepEqual(new Set(search.readIndex(meta,locale,allPaths,true).keys()),allPaths);
    assert.throws(()=>search.readIndex(meta,locale));
    const [a,b] = full.articles;
    for (const index of [
      {...full, articles:[a]}, {...full,articleCount:2,articles:[a,a]},
      {...full,articleCount:1,articles:[{...a,sections:[null]}]}, {...full,articleCount:1,articles:[{...b,sections:[]}]},
      {...full,articleCount:1,articles:[{...a,sections:[a.sections[0],{...a.sections[0],id:'other',text:''}]}]},
      {...full,articleCount:1,articles:[{...a,sections:[a.sections[0],a.sections[0]]}]},
      {...full,articleCount:1,articles:[{...a,sections:[{...a.sections[0],id:null}]}]},
      {...full,articleCount:1,articles:[{...a,tags:1}]}, {...full,articleCount:1,articles:[{...a,path:'/'+locale+'/articles/index.html?query'}]}
    ]) assert.throws(()=>search.readIndex(index,locale));
    assert.throws(()=>search.readIndex({...full,articleCount:1,articles:[a]},locale,allPaths));
  }
});
