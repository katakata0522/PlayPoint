(function (root) {
  'use strict';
  // 地域ごとの同義語をまとめ、ローカルの見出し・本文インデックスを検索する。
  const groups = {
    ja: [['playpoints', 'googleplaypoints', 'google playpoints', 'googleplay points', 'google play points', 'play points', 'プレイポイント', 'プレイ ポイント', 'playポイント', 'play ポイント', 'google play ポイント', 'googleplayポイント', 'グーグルプレイポイント', 'グーグル プレイ ポイント'], ['期限', '有効期限', '期限切れ', '失効'], ['反映', '反映されない', '反映されません', '付与されない', '付かない', 'つかない', '未付与'], ['残高', '残りポイント'], ['ウィークリー', 'ウイークリー', '週次'], ['クーポン', 'coupon'], ['ポケスリ', 'ポケモンスリープ', 'Pokémon Sleep', 'Pokemon Sleep'], ['学マス', '学園アイドルマスター'], ['ブルアカ', 'ブルーアーカイブ', 'Blue Archive'], ['NIKKE', 'ニケ', '勝利の女神：NIKKE'], ['鳴潮', 'Wuthering Waves', 'wutheringwaves'], ['メメントモリ', 'Memento Mori', 'mementomori'], ['リバース1999', 'リバース：1999', 'Reverse: 1999', 'reverse1999'], ['シャドバWB', 'Shadowverse: Worlds Beyond', 'シャドウバース ワールズビヨンド', 'shadowversewb']],
    en: [['playpoints', 'googleplaypoints', 'google playpoints', 'googleplay points', 'google play points', 'play points'], ['expiry', 'expiration', 'expire', 'expired'], ['missing', 'not received', 'not showing'], ['weekly', 'weekly prize', 'weekly reward']],
    ko: [['playpoints', 'googleplaypoints', 'google playpoints', 'googleplay points', 'google play points', 'play points', '플레이 포인트', '플레이포인트', '구글플레이 포인트', '구글 플레이 포인트', '구글 플레이포인트'], ['만료', '유효기간', '유효 기간', '소멸'], ['미지급', '적립 안됨', '적립 안 됨'], ['주간', '위클리']],
    tw: [['playpoints', 'googleplaypoints', 'google playpoints', 'googleplay points', 'google play points', 'play points', 'play 點數', 'play點數', 'google play 點數', 'google play點數', 'googleplay點數'], ['到期', '有效期限', '過期', '失效'], ['未入帳', '沒有入帳', '沒收到', '未收到'], ['每週', '每周', '週獎勵']]
  };
  function normalize(value) { return String(value || '').normalize('NFKC').replace(/[’‘]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim(); }
  // 海外版でもアクセントの有無や現地のゲーム名から同じ記事へ辿れる。
  groups.en.push(['quest', 'quests']);
  groups.ko.push(['포켓몬 슬립', 'Pokémon Sleep', 'Pokemon Sleep']);
  groups.tw.push(['Pokémon Sleep', 'Pokemon Sleep', '寶可夢睡眠']);
  groups.en.push(['Puzzle & Dragons', 'Puzzle and Dragons', 'P&D']);
  groups.ko.push(['FGO', 'Fate/Grand Order', '페이트/그랜드 오더', '페이트 그랜드 오더', '페그오']);
  groups.ko.push(['퍼즐앤드래곤', '퍼즐 앤 드래곤', '퍼드패스', '퍼드', 'Puzzle & Dragons', 'Puzzle and Dragons']);
  groups.ko.push(['Pokémon GO', 'Pokemon GO', '포켓몬고', '포켓몬 GO']);
  groups.ko.push(['Super Weekly Prize', 'Super Weekly', '슈퍼 위클리', '슈퍼위클리']);
  groups.tw.push(['Puzzle & Dragons', 'Puzzle and Dragons', '龍族拼圖', 'P&D']);
  groups.tw.push(['Pokémon GO', 'Pokemon GO', '寶可夢GO', '寶可夢 GO']);
  groups.tw.push(['禮物卡', '禮品卡', '儲值卡', '點數卡']);
  groups.tw.push(['折價券', '優惠券', '優待券', '抵用券']);
  groups.tw.push(['計算機', '計算器']);
  groups.tw.push(['無法使用', '不能用', '不能使用']);
  groups.tw.push(['儲值', '課金', '購買']);
  groups.en.push(['gift card', 'giftcard', 'redeem code']);
  groups.en.push(['promo', 'discount', 'coupon']);
  groups.en[2].push('did not appear');
  groups.ko.push(['기프트카드', '기프트 카드', '상품권']);
  groups.ko.push(['할인', '쿠폰', '프로모션']);
  groups.ko[2].push('안 들어옴');
  // ひらがな入力・アクセント記号省略でも同じ記事を探せる。表示用の文字列は変換しない。
  function foldLatin(value) {
    return String(value || '').replace(/[a-z\u00c0-\u024f]+/gi, word => word.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  }
  function fold(value, locale) {
    const text = foldLatin(normalize(value));
    return locale === 'ja' ? text.replace(/[ぁ-ゖ]/g, char => String.fromCharCode(char.charCodeAt(0) + 0x60)) : text;
  }
  groups.ja[0].push('ポイント', 'ぷれいぽいんと');
  // Google/グーグル、Play/プレイの混在と単語間の空白位置をまとめて扱う。
  for (const prefix of ['', 'google', 'グーグル']) for (const play of ['play', 'プレイ'])
    for (const points of ['points', 'ポイント']) for (const firstSpace of ['', ' ']) for (const secondSpace of ['', ' '])
      groups.ja[0].push((prefix + (prefix ? firstSpace : '') + play + secondSpace + points).trim());
  groups.ja[2].push('付与', 'いつ付く', 'いつつく', 'いつ反映', '反映されてない', '反映されていない', 'ついてない', 'ついていない', '付いてない', '付いていない', 'もらえない', 'ついてこない', '付いてこない');
  groups.ja[1].push('期限が切れた', '期限切れになった');
  groups.ja[4].push('毎週');
  groups.ja.push(
    ['Google Play Pass', 'Play Pass', 'Googleプレイパス', 'グーグルプレイパス', 'プレイパス', 'プレイ パス'],
    ['Pokémon GO', 'Pokemon GO', 'PokémonGO', 'PokemonGO', 'ポケモンGO', 'ポケモン GO', 'ポケモンゴー'],
    ['消えた', '消える', '消えました', '消えてしまった', 'なくなった', 'なくなりました', '無くなった', '消失'],
    ['月パス', '月額パス', 'マンスリー', '30日補給', '空月の祝福', '列車補給標章', 'インターノット会員'],
    ['原神', 'げんしん', 'Genshin Impact', 'genshin'],
    ['モンスト', 'モンスターストライク', 'Monster Strike'],
    ['スタレ', '崩壊スターレイル', '崩壊：スターレイル', 'Honkai Star Rail'],
    ['ゼンゼロ', 'ゼンレスゾーンゼロ', 'Zenless Zone Zero'],
    ['パズドラ', 'パズル＆ドラゴンズ', 'パズル&ドラゴンズ', 'Puzzle and Dragons'],
    ['FGO', 'Fate/Grand Order', 'フェイトグランドオーダー'],
    ['ウマ娘', 'ウマムスメ'], ['プロセカ', 'プロジェクトセカイ'],
    ['ポケポケ', 'ポケモントレーディングカードゲームポケット', 'Pokemon TCG Pocket'],
    ['アークナイツ', 'Arknights'], ['ドッカン', 'ドッカンバトル'],
    ['ヘブバン', 'ヘブンバーンズレッド', 'Heaven Burns Red'],
    ['ファンパレ', 'ファントムパレード'], ['プロスピA', 'プロ野球スピリッツA'],
    ['スーパーチケット', 'Super Ticket', 'superticket'],
    ['Playクレジット', 'Play クレジット', 'プレイクレジット', 'プレイ クレジット', 'google play credit'],
    ['初心者', '初めて', 'はじめて', '始め方', 'はじめ方', '登録方法'],
    ['使い方', '使い道', '使う', '使いたい', '交換先'],
    ['機種変更', 'スマホ変更', 'スマホを変えた', '機種を変えた'],
    ['見つからない', '見当たらない', '表示されない', '出てこない', '出ない'],
    ['届かない', '受け取れない', '受け取れません'],
    ['キャンペーン', '増量キャンペーン'], ['クエスト', 'quest'],
    ['使えない', '使えません', '利用できない', 'できない', '出来ない', 'できません'],
    ['ランク', 'ステータス'], ['必要額', 'いくら必要', '必要金額', 'あといくらで', 'あといくら', '何円で'],
    ['貯まらない', 'たまらない', '増えない', '貯められない', 'ためられない'],
    ['維持', '維持費', '維持金額', 'ランク維持'],
    ['現金', '現金化', '現金にしたい', '現金にする'],
    ['ギフトカード', 'ギフトコード', 'プリペイド', 'プリペイドカード'],
    ['無料', '無課金', '課金しないで', '課金せずに', '課金なしで'],
    ['貯める', '貯めたい', 'ためる', 'ためたい', '貯め方'],
    ['お得', '一番お得', 'おすすめ'],
    ['何がもらえる', '何が貰える', '何が当たる', '何が出る'],
    ['今週', '現在', '今の'], ['予定', '開催予定', 'スケジュール'],
    ['クレカ', 'クレジットカード', 'カード決済'],
    ['改悪', '改定', 'レート改定', 'レート変更', '交換レート改定'],
    ['楽天', '楽天市場', '認定店']
  );
  const escapePattern = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // 同義語は固定なので、記事・比較回数ごとに正規化と並べ替えを繰り返さない。
  const replacementsByLocale = Object.fromEntries(Object.entries(groups).map(([locale, aliases]) => [locale,
    aliases.flatMap((group, index) => group.map(word => [fold(word, locale), 'zzalias' + index + 'zz'])).sort((a, b) => b[0].length - a[0].length)
  ]));
  const dictionaries = Object.fromEntries(Object.entries(replacementsByLocale).map(([locale, words]) => [locale, {
    words, map: new Map(words), pattern: new RegExp(words.map(([word]) => locale === 'en' && /^quests?$/.test(word) ? '\\b' + escapePattern(word) + '\\b' : escapePattern(word)).join('|'), 'g')
  }]));
  // 記事の回答範囲が質問と一致する場合だけ優先する。辞書の並び番号に依存しない。
  const purposeOwners = new Map([
    [['初心者'], '2025-12-25-getting-started.html'], [['使い方'], '2025-12-25-best-use.html'],
    [['交換'], '2025-12-25-best-use.html'], [['消えた'], '2026-08-16-points-disappeared.html'],
    [['失効'], '2025-12-25-expiration.html'], [['反映'], '2026-03-10-play-points-reflection-timing.html'],
    [['現金'], '2026-07-24-play-points-cash-conversion.html'],
    [['ギフトカード'], '2025-12-25-gift-card.html'],
    [['Play Pass'], '2026-08-16-play-pass-worth-it.html'],
    [['Pixel'], '2026-08-16-pixel-discount-coupon.html'],
    [['ゴールド', 'ランク'], '2026-08-16-fastest-gold.html'],
    [['無料', '貯める'], '2026-07-24-earn-play-points-free.html'],
    [['お得', '使い方'], '2025-12-25-best-use.html'],
    [['お得', '交換'], '2025-12-25-best-use.html'],
    [['ウィークリー'], '2025-12-25-weekly-reward.html'],
    [['ウィークリー', '何がもらえる'], '2025-12-25-weekly-reward.html'],
    [['今週', '特典'], 'latest/'], [['キャンペーン'], 'latest/'], [['キャンペーン', '予定'], 'latest/'],
    [['必要額', 'ゴールド'], 'guides/ranks/'], [['必要額', 'プラチナ'], 'guides/ranks/'],
    [['必要額', 'ダイヤモンド'], 'guides/ranks/'], [['必要額', 'シルバー'], 'guides/ranks/'],
    [['維持', 'プラチナ'], '2025-12-25-playpoints-rank-maintenance.html'],
    [['維持', 'ゴールド'], '2025-12-25-playpoints-rank-maintenance.html'],
    [['維持', 'ダイヤモンド'], '2025-12-25-playpoints-rank-maintenance.html'],
    [['ランク'], 'guides/ranks/'], [['トラブル'], 'guides/troubleshooting/'],
    [['1', '何円'], '2026-07-24-play-points-1-value.html'],
    [['100', '何円'], '2026-07-24-play-points-100-value.html'],
    [['500', '何円'], '2026-07-24-play-points-500-1000-value.html'],
    [['1000', '何円'], '2026-07-24-play-points-500-1000-value.html'],
    [['クーポン','見つからない'], '2026-07-25-play-points-coupon-not-applied.html'],
    [['クーポン','使えない'], '2026-07-25-play-points-coupon-not-applied.html'],
    [['ウィークリー','見つからない'], '2026-08-16-weekly-reward-not-showing.html'],
    [['ウィークリー','受け取れない'], '2026-08-16-weekly-reward-not-showing.html'],
    [['ウィークリー','反映'], '2026-08-16-weekly-reward-not-showing.html'],
    [['キャンペーン','見つからない'], '2026-09-19-play-points-promotion-not-showing.html'],
    [['登録','見つからない'], '2026-08-05-play-points-cannot-join.html'],
    [['登録','使えない'], '2026-08-05-play-points-cannot-join.html'],
    [['アイテム','届かない'], '2026-08-19-redeemed-item-not-received.html']
  ].map(([words, owner]) => [words.map(word => dictionaries.ja.map.get(fold(word, 'ja')) || fold(word, 'ja')).sort().join(' '), owner]));
  function canonical(value, locale = 'ja') {
    const dictionary = dictionaries[locale] || dictionaries.en;
    let input = fold(value, locale).replace(/(^|[^0-9,])(\d{1,3}(?:,\d{3})+)(?![0-9,])/g, (_, prefix, number) => prefix + number.replace(/,/g, ''));
    if (locale === 'ja') input = input.replace(/(^|[^a-z0-9])(\d+)\s*pt(?![a-z0-9])/g, '$1$2ポイント');
    return input.replace(dictionary.pattern, word => dictionary.map.get(word));
  }
  // 長い既知の名前に限り1文字の挿入・削除・置換・隣接入れ替えを補正する。
  // 短い語や同距離の別候補は推測せず、未知の条件も検索から捨てない。
  function oneEdit(left, right) {
    if (Math.abs(left.length - right.length) > 1) return false;
    let i = 0; while (i < Math.min(left.length, right.length) && left[i] === right[i]) i++;
    if (i === Math.min(left.length, right.length)) return true;
    if (left.length === right.length) return left.slice(i + 1) === right.slice(i + 1) ||
      (left[i] === right[i + 1] && left[i + 1] === right[i] && left.slice(i + 2) === right.slice(i + 2));
    return left.length > right.length ? left.slice(i + 1) === right.slice(i) : left.slice(i) === right.slice(i + 1);
  }
  function correct(token, locale) {
    if (locale !== 'ja' || /\d/.test(token) || token.length < 4 || token.length > 48) return token;
    if (dictionaries.ja.map.has(token)) return token;
    const variants = [token, token.replace(/(?:ガ|ハ|ヲ|ノ|ニ|デ|ト){1,2}$/, '')];
    const candidates = new Set(dictionaries.ja.words.filter(([word]) => word.length >= 4 && word[0] === token[0] && variants.some(value => value.length >= 4 && oneEdit(value, word))).map(([, id]) => id));
    return candidates.size === 1 ? [...candidates][0] : token;
  }
  const domainWords = ['インストール', 'アイテム', 'ゲーム', '課金', '購入', '交換', '登録', '残高', '確認', '期限', '更新', '解約', '返金', '払い戻し', 'ボタン', '天井', 'ゴールド', 'プラチナ', 'シルバー', 'ダイヤモンド', 'ブラックダイヤモンド', '必要額', '特典', '何円'];
  const domainPattern = new RegExp('zzalias\\d+zz|' + domainWords.map(word => fold(word, 'ja')).sort((a,b) => b.length-a.length).join('|'), 'g');
  const queryCache = new Map();
  function tokens(query, locale = 'ja') {
    const input = String(query || '');
    if (input.length > 256) return ['zzquerytoolongzz'];
    const key = locale + ':' + input;
    if (queryCache.has(key)) return queryCache.get(key).slice();
    let value = canonical(fold(input, locale).replace(/[?!。]+/g, ' ').split(/\s+/).map(token => correct(token, locale)).join(' '), locale);
    if (locale === 'ja') {
      value = value.replace(/(?:教エテ(?:クダサイ)?|知リタイ|調ベタイ|探シタイ|ニツイテ|ドウヤッテ|ドウシタラ|ドウスレバ|ナゼ|ドウシテ|ニナルニハ)/g, ' ')
        .replace(domainPattern, ' $& ').replace(/[、。？！!?「」『』（）()：:・]/g, ' ')
        .replace(/(?:^|\s)(?:(?:ガ|ハ|ヲ|ノ|ニ|デ|ト|モ|ヘ|カ){1,3}|デス|デスカ|マス|マスカ|スル|シタイ|シテ|シタ|サレル|ナ|コト|方法|理由|原因|ンダケド|ンデスガ|(?:ハ|ガ|ヲ|ノ)?(?:イクラ|イツ|ドコ|ドレ|ナニ|何)(?:デスカ|カ)?)(?=\s|$)/g, ' ');
    }
    const terms = [...new Set(value.split(/\s+/).filter(Boolean).map(token => correct(token, locale)))];
    const result = terms.length > (locale === 'ja' ? 12 : 24) ? ['zzquerytoolongzz'] : terms;
    if (queryCache.size >= 64) queryCache.delete(queryCache.keys().next().value);
    queryCache.set(key, result);
    return result.slice();
  }
  // 一般的な目的だけを案内記事へ寄せる。ゲーム名などの追加条件がある質問には適用しない。
  function intentOwner(query, locale) {
    if (locale !== 'ja') return '';
    const purpose = tokens(query, locale).filter(term => term !== 'zzalias0zz');
    if (!purpose.length && tokens(query, locale).includes('zzalias0zz')) return '2025-12-25-getting-started.html';
    return purposeOwners.get(purpose.slice().sort().join(' ')) || '';
  }
  function isIntentOwner(article, query, locale) {
    const owner = intentOwner(query, locale);
    return !!owner && (article.path || article.file || '').endsWith('/' + owner);
  }
  // 計測には自由入力を渡さず、回答先が確定する質問だけ固定の目的名にする。
  function intentId(query, locale = 'ja') {
    const owner = intentOwner(query, locale);
    if (/earn-play-points-free/.test(owner)) return 'earn_free';
    if (/best-use/.test(owner)) return 'use_points';
    if (owner === 'latest/') return 'current_benefits';
    if (owner === 'guides/ranks/') return 'rank_cost';
    if (/weekly-reward\.html$/.test(owner)) return 'weekly_rewards';
    if (/play-points-(?:1|100|500-1000)-value/.test(owner)) return 'point_value';
    if (/reflection|not-|disappeared|cannot-join|troubleshooting/.test(owner)) return 'troubleshooting';
    return 'other';
  }
  function contains(text, token) {
    // 1を100や1000の部分一致として採点しない。
    if (!/^\d+$/.test(token)) return text.includes(token);
    // 同義語の内部番号は金額・ポイント数ではない。
    for (const match of text.matchAll(/zzalias\d+zz|\d+/g)) if (match[0] === token) return true;
    return false;
  }
  function sections(article) { return Array.isArray(article.sections) ? article.sections : []; }
  const jpArticleAliases = Object.freeze({
    '2026-12-20-monst-orbs-100-cost.html': '値段',
    '2026-12-20-pokemon-go-web-store-order-history.html': 'ウェブストア 購入履歴'
  });
  function searchAliases(article, locale) {
    const file = (article.path || article.file || '').split('/').pop();
    return locale === 'ja' && Object.hasOwn(jpArticleAliases, file) ? jpArticleAliases[file] : '';
  }

  function searchable(article) { return [article.title, article.description, article.category, ...(article.tags || []), ...sections(article).map(s => s.heading + ' ' + s.text)].join(' '); }
  const articleCache = new WeakMap();
  function indexed(article, locale) {
    const previous = articleCache.get(article);
    if (previous && previous.locale === locale && previous.path === (article.path || article.file) && previous.sections === article.sections && previous.title === article.title && previous.description === article.description && previous.tags === article.tags && previous.category === article.category) return previous;
    const index = { locale, path: article.path || article.file, sections: article.sections, title: article.title, description: article.description, tags: article.tags, category: article.category,
      text: canonical(searchable(article), locale), aliasText: canonical(searchAliases(article, locale), locale), titleText: canonical(article.title, locale),
      headings: canonical(sections(article).map(s => s.heading).join(' '), locale) };
    articleCache.set(article, index); return index;
  }
  // 数量だけの問い合わせでは「100円で1ポイント」を100ptと扱わない。
  // 自然文のAND検索・目的別の案内には、この厳密一致を適用しない。
  function amountKey(number, unit) {
    const [integer, fraction = ''] = number.replace(/,/g, '').split('.');
    const decimal = fraction.replace(/0+$/, '');
    return integer.replace(/^0+(?=\d)/, '') + (decimal ? '.' + decimal : '') + (unit === '円' ? '円' : 'pt');
  }
  function explicitAmount(query, locale) {
    if (locale !== 'ja' || typeof query !== 'string' || query.length > 256 || !/[0-9０-９]/.test(query)) return '';
    const match = /^(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(pt|ポイント|円)[?!。]*$/.exec(fold(query, locale));
    return match ? amountKey(match[1] + (match[2] || ''), match[3]) : '';
  }
  function amountKeys(value) {
    const text = fold(value, 'ja'), keys = new Set();
    for (const m of text.matchAll(/(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(pt(?![a-z])|ポイント|円)/g)) {
      if (!/[\d.,]/.test(text[m.index - 1] || '')) keys.add(amountKey(m[1] + (m[2] || ''), m[3]));
    }
    return keys;
  }
  function matches(article, query, locale = 'ja') {
    const amount = explicitAmount(query, locale);
    if (amount) {
      const index = indexed(article, locale);
      index.amounts ||= amountKeys([article.title, article.description, article.category, ...(article.tags || []), ...sections(article).flatMap(s => [s.heading, s.text])].join('\u0000'));
      return index.amounts.has(amount);
    }
    if (isIntentOwner(article, query, locale)) return true;
    const terms = tokens(query, locale);
    if (normalize(query) && !terms.length) return false;
    const index = indexed(article, locale); return terms.every(token => contains(index.text, token) || contains(index.aliasText, token));
  }
  function score(article, query, locale = 'ja') {
    const amount = explicitAmount(query, locale);
    if (amount) {
      const index = indexed(article, locale);
      index.titleAmounts ||= amountKeys(article.title);
      index.headingAmounts ||= amountKeys(sections(article).map(section => section.heading).join('\u0000'));
      return (index.titleAmounts.has(amount) ? 10 : 0) + (index.headingAmounts.has(amount) ? 2 : 0);
    }
    const terms = tokens(query, locale);
    const { titleText: title, headings } = indexed(article, locale);
    const generalMissing = locale === 'ja' && terms.includes('zzalias2zz') && terms.every(term => ['zzalias0zz', 'zzalias2zz', 'ポイント'].includes(term));
    const mainAnswer = generalMissing && /reflection-timing\.html$/.test(article.path || article.file || '');
    return (isIntentOwner(article, query, locale) ? 100 : 0) + (mainAnswer ? 30 : 0) + terms.reduce((sum, token) => sum + (contains(title, token) ? 10 : 0) + (contains(headings, token) ? 2 : 0), 0);
  }
  // 検索対象の全文は保ち、表示する抜粋だけを文末・単語の区切りで短くする。
  function shortExcerpt(value, locale, start = 0, matchEnd = 0) {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    const limit = locale === 'en' ? 160 : locale === 'ko' ? 100 : 80;
    if (start && /[\uDC00-\uDFFF]/.test(text[start])) start--;
    if (start && (locale === 'en' || locale === 'ko' || /[a-z0-9]/i.test(text[start - 1]) && /[a-z0-9]/i.test(text[start]))) {
      const boundary = text.lastIndexOf(' ', start);
      if (boundary >= start - 24) start = boundary + 1;
    }
    let clip = Array.from(text.slice(start)).slice(0, limit).join('');
    if (start + clip.length < text.length) {
      const endings = [...clip.matchAll(/[。！？!?]|\.(?=\s|$)/g)];
      const end = endings.at(-1)?.index;
      if (end >= Math.max(clip.length / 3, matchEnd - start - 1)) clip = clip.slice(0, end + 1);
      else if ((locale === 'en' || locale === 'ko' || /[a-z0-9]$/i.test(clip) && /[a-z0-9]/i.test(text[start + clip.length])) && text[start + clip.length] !== ' ') {
        const boundary = clip.lastIndexOf(' ');
        if (boundary >= Math.max(clip.length / 2, matchEnd - start)) clip = clip.slice(0, boundary);
      }
    }
    return (start ? '…' : '') + clip.trim() + (start + clip.length < text.length ? '…' : '');
  }
  function excerpt(article, query, locale = 'ja') {
    if (!normalize(query)) return { text: shortExcerpt(article.description, locale), id: '', heading: '' };
    const terms = tokens(query, locale), amount = explicitAmount(query, locale);
    const title = canonical(article.title, locale);
    if ((amount ? amountKeys(article.title).has(amount) : terms.every(term => contains(title, term))) && article.description) {
      return { text: shortExcerpt(article.description, locale), id: '', heading: '' };
    }
    let best = null, bestScore = 0;
    for (const section of sections(article)) {
      const text = canonical(section.heading + ' ' + section.text, locale);
      const count = amount ? Number(amountKeys(section.heading + ' ' + section.text).has(amount)) : terms.filter(t => contains(text, t)).length;
      if (count > bestScore) { best = section; bestScore = count; }
    }
    if (!best) return { text: shortExcerpt(article.description, locale), id: '', heading: '' };
    if (!amount && !terms.every(term => contains(canonical(best.text, locale), term)) && article.description && terms.every(term => contains(canonical(article.description, locale), term))) {
      return { text: shortExcerpt(article.description, locale), id: best.id || '', heading: best.heading || '' };
    }
    const text = String(best.text || best.heading).replace(/\s+/g, ' ').trim();
    const foldedText = text.replace(/[\u00c0-\u024f]/g, ch => ch.normalize('NFD')[0]).toLowerCase();
    const phrase = foldLatin(normalize(query));
    const literal = [phrase, ...phrase.split(' ')].filter(Boolean).map(term => ({ index: foldedText.indexOf(term), length: term.length })).filter(hit => hit.index >= 0);
    const hit = literal[0];
    const start = Math.max(0, (hit?.index || 0) - 30);
    return { text: shortExcerpt(text, locale, start, hit ? hit.index + hit.length : 0), id: best.id || '', heading: best.heading || '' };
  }
  function suggest(articles, query, locale = 'ja') {
    const terms = tokens(query, locale).filter(term => locale !== 'ja' || term !== 'zzalias0zz');
    if (!terms.length) return [];
    const known = terms.filter(term => /^zzalias\d+zz$/.test(term) || domainWords.some(word => fold(word, locale) === term));
    const owner = locale === 'ja' ? purposeOwners.get(known.slice().sort().join(' ')) : '';
    const answer = owner && articles.find(article => (article.path || article.file || '').endsWith('/' + owner));
    if (answer) return [answer];
    return articles.map(article => {
      const haystack = indexed(article, locale).text;
      const relatedTerms = terms.filter(t => contains(haystack, t));
      // ゼロ件時の参考候補だけを、一致する語の関連度で並べる。通常のAND検索は緩めない。
      return { article, count: relatedTerms.length, relevance: score(article, relatedTerms.join(' '), locale) };
    })
      .filter(item => item.count > 0).sort((a, b) => b.count - a.count || b.relevance - a.relevance).slice(0, 3).map(item => item.article);
  }
  // 一覧と検索ダイアログで同じ条件を使い、見出しのみの仮索引を全文とは扱わない。
  function readIndex(index, locale, expectedPaths, meta = false) {
    const rows = index?.articles;
    if (index?.version !== 1 || index.locale !== locale || !Array.isArray(rows) || !rows.length ||
        rows.length !== index.articleCount) throw Error('Incomplete search index');
    const records = new Map();
    for (const row of rows) {
      const path = row?.path;
      const allowed = typeof path === 'string' && (locale === 'ja'
        ? /^\/(?:articles\/[a-z0-9-]+\.html|games\/[a-z0-9-]+\/[a-z0-9-]+\/index\.html)$/.test(path)
        : path.startsWith('/' + locale + '/articles/') && /^\/[a-z]+\/articles\/[a-z0-9-]+\.html$/.test(path));
      if (!allowed || records.has(path) || typeof row.title !== 'string' || !row.title.trim() ||
          (row.tags != null && (!Array.isArray(row.tags) || row.tags.some(tag => typeof tag !== 'string'))) ||
          !Array.isArray(row.sections) || !row.sections.length ||
          row.sections.some(section => !section || typeof section.heading !== 'string' ||
            typeof section.text !== 'string' || (!meta && (typeof section.id !== 'string' || !section.text.trim())))) throw Error('Invalid search article');
      // 生成処理はIDなしの節を許容するが、同じアンカーの重複は確定索引にしない。
      const ids = meta ? [] : row.sections.map(section => section.id).filter(Boolean);
      if (new Set(ids).size !== ids.length) throw Error('Duplicate search section');
      records.set(path, row);
    }
    if (expectedPaths && (expectedPaths.size !== records.size ||
        [...expectedPaths].some(path => !records.has(path)))) throw Error('Search catalog mismatch');
    return records;
  }
  const api = { normalize, canonical, tokens, matches, score, excerpt, suggest, intentId, readIndex };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PlayPointSearch = api;
})(typeof globalThis === 'object' ? globalThis : this);
