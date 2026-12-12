const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

function readArticle(fileName) {
  return fs.readFileSync(path.join(root, 'articles', fileName), 'utf8');
}

test('POSA3記事は保証額・締切・終了した楽天クーポンを区別する', () => {
  const seven = readArticle('2026-10-23-seven-eleven-gift-card-lottery.html');
  const family = readArticle('2026-10-23-familymart-gift-card-lottery.html');
  const comparison = readArticle('2026-10-23-google-play-gift-card-comparison.html');
  for (const html of [seven, family, comparison]) {
    assert.match(html, /専用の?[「]?10口抽選|専用の「10口抽選」/);
    assert.match(html, /support\.google\.com\/googleplay\/answer\/16585331/);
    assert.match(html, /ogp\/2026-10-23-[a-z-]+\.jpg/);
  }
  assert.match(seven, /1,000円につき1口/);
  assert.match(seven, /11月17日[\s\S]{0,40}23:59/);
  assert.match(seven, /1口ずつ10回引いても保証にはなりません/);
  assert.match(family, /11月2日23:59/);
  assert.match(family, /11月3日23:59/);
  assert.match(family, /累計30,000円/);
  assert.match(family, /1対象期間につき3,000円相当が上限/);
  assert.match(family, /予定当選本数に達した場合/);
  assert.match(family, /PayPayマネーライト/);
  assert.doesNotMatch(family, /対象期間はまだ始まっていません/);
  for (const html of [comparison, readArticle('2026-06-20-discount-gift-cards.html')]) {
    assert.match(html, /旧200円OFF(?:クーポン)?は10月27日9:59[^<。]{0,45}終了/);
    assert.match(html, /旧500円(?:OFF|引き)(?:クーポン)?は11月11日1:59に終了/);
    assert.match(html, /取得・利用ともに終了/);
    assert.doesNotMatch(html, /取得(?:可|期間中)・利用開始前|楽天の開始時刻を待ち|7%OFFクーポンは取得期間中|12月4日20:00から使えます/);
    assert.match(html, /1,500円[^<。]{0,45}7%OFF/);
    assert.match(html, /11月25日1:59に終了/);
    assert.match(html, /12\/4 20:00[〜～]12\/11 1:59/);
    assert.match(html, /取得11\/25 10:00[〜～]12\/11 1:59/);
    assert.match(html, /先着30,000回/);
    assert.doesNotMatch(html, /利用期間内（先着上限あり）|11月4日夜まで待て/);
    assert.match(html, /11\/4 20:00[〜～]11\/11 1:59/);
    assert.doesNotMatch(html, /楽天が向く人｜200円OFF|クーポン利用10\/24|まだ使えません。利用開始は10月24日/);
  }
});

test('ランク別週次・Super Ticket・Play Pass週次を現行仕様で区別する', () => {
  const html = readArticle('2025-12-25-weekly-reward.html');
  assert.match(html, /シルバー.*ウィークリーリワード/);
  assert.match(html, /ゴールド.*スーパーウィークリーリワード/);
  const ticketRow = html.match(/<tr>\s*<td><a[^>]*>Super Ticket<\/a>[\s\S]*?<\/tr>/)?.[0] || '';
  assert.match(ticketRow, /プラチナ・ダイヤモンド/);
  assert.match(ticketRow, /火曜日/);
  assert.match(ticketRow, /木曜日/);
  assert.match(html, /Play Pass/);
  assert.match(html, /木曜日/);
  assert.match(html, /金曜日/);
  assert.doesNotMatch(html, /通常のウィークリーリワードはシルバー以上/);
  assert.doesNotMatch(html, /利用者.*表示報告|例外的な表示報告/);
  assert.doesNotMatch(html, /最大\s*(?:3|10|200|500|1,000)\s*pt/);
  assert.doesNotMatch(html, /Play Pointsに登録していれば<strong>無料で毎週もらえます/);
});

test('入門記事は一次情報の範囲を超えて獲得対象を一般化しない', () => {
  const html = readArticle('2025-12-25-getting-started.html');
  assert.match(html, /アプリ|ゲーム/);
  assert.match(html, /書籍/);
  assert.match(html, /support\.google\.com\/googleplay\/answer\/(?:15776742|9077192)/);
  assert.doesNotMatch(html, /映画・書籍・音楽/);
  assert.doesNotMatch(html, /YouTube Premium、Google One/);
  assert.doesNotMatch(html, /ウィークリーリワードの上限アップ/);
  assert.match(html, /シルバー.*ウィークリーリワード/);
  assert.match(html, /ゴールド以上.*スーパーウィークリーリワード/);
});

test('週次特典を使う補足記事もランク別の現行名称を守る', () => {
  const expiration = readArticle('2025-12-25-expiration.html');
  const multipleAccounts = readArticle('2025-12-25-multiple-accounts.html');
  assert.match(expiration, /シルバー.*ウィークリーリワード/);
  assert.match(expiration, /ゴールド以上.*スーパーウィークリーリワード/);
  assert.doesNotMatch(expiration, /ウィークリーリワード<\/strong>を受け取る（毎週無料）/);
  assert.match(multipleAccounts, /アカウントごとの現在ステータス/);
  assert.match(multipleAccounts, /スーパーウィークリーリワード/);
  assert.match(multipleAccounts, /Play Pass向け/);
});

test('ゲーム以外の記事は終了・未確認サービスを獲得対象と断定しない', () => {
  const html = readArticle('2025-12-25-movies-books.html');
  assert.match(html, /対象コンテンツは国によって異なります|対象は国や時期、アカウントによって変わる/);
  assert.doesNotMatch(html, /購入・レンタルした映画/);
  assert.doesNotMatch(html, /購入した楽曲やアルバム/);
  assert.doesNotMatch(html, /映画・書籍・音楽・有料アプリ、<strong>すべて対象/);
});

test('サブスク記事は公式確認できる請求経路だけを対象例として扱う', () => {
  const html = readArticle('2025-12-25-subscription.html');
  assert.match(html, /Google Playを通じたアプリ内・ゲーム内の定期購入|Google Playの定期購入一覧/);
  assert.match(html, /support\.google\.com\/googleplay\/answer\/9077192/);
  assert.doesNotMatch(html, /YouTube Premium/);
  assert.doesNotMatch(html, /Spotify, Netflix/);
  assert.match(html, /Play Pointsの(?:ポイント)?履歴/);
});

test('ダイヤモンド記事は未公表の週次上限を事実扱いしない', () => {
  const html = readArticle('2025-12-25-diamond-vip.html');
  assert.doesNotMatch(html, /プラチナ最大500pt/);
  assert.doesNotMatch(html, /上限が高いのは事実/);
  assert.match(html, /平均値や当選分布は公表されていません/);
});

test('反映時間は公式案内にない時間幅を断定しない', () => {
  const html = readArticle('2025-12-25-check-balance.html');
  assert.doesNotMatch(html, /数時間〜数日/);
  assert.match(html, /コンテンツやデバイスによって時間がかかる場合/);
});

test('終了済みの2025年末から2026年正月予測には履歴記事の明示がある', () => {
  const html = readArticle('2025-12-25-new-year-campaign.html');
  assert.match(html, /過去の開始日や倍率は次回の確定情報ではない/);
  assert.match(html, /過去(?:の開始日や倍率|傾向|予測)/);
});

// 旧 jp-guide-batch-20260805 から、計算・参加条件の誤案内防止に直結する要点だけ残す
test('日本語ランク総合記事は5段階としきい値の違いを説明する', () => {
  const html = readArticle('2026-08-05-play-points-levels-guide.html');
  for (const term of ['ブロンズ', 'シルバー', 'ゴールド', 'プラチナ', 'ダイヤモンド']) {
    assert.match(html, new RegExp(term));
  }
  for (const threshold of ['250', '1,000', '4,000', '15,000']) {
    assert.match(html, new RegExp(threshold));
  }
  assert.match(html, /使えるポイント残高|年間のレベル進捗/);
  assert.match(html, /ゴールドのスーパーウィークリーリワード/);
  assert.match(html, /プラチナのスーパーウィークリーリワード/);
  assert.match(html, /ダイヤモンドのスーパーウィークリーリワード/);
  assert.match(html, /毎週Super Ticket 1枚/);
});

test('倍率記事は直接レートと倍率入力を足し合わせない', () => {
  const html = readArticle('2026-08-05-play-points-multiplier-stacking.html');
  assert.match(html, /高い方|いずれか高い|max|最大/);
  assert.doesNotMatch(html, /レートに倍率を掛けてさらに加算|加算して合算/);
});

test('参加できない記事は条件を順番に切り分け、国変更を万能策にしない', () => {
  const html = readArticle('2026-08-05-play-points-cannot-join.html');
  assert.match(html, /管理されていないGoogleアカウント|有効な支払い方法|請求先住所|Google Playの国/);
  assert.doesNotMatch(html, /国を変更すれば必ず/);
});

test('Playポイントデー記事は最大7倍を全員共通と書かない', () => {
  const html = readArticle('2026-08-16-play-points-day.html');
  assert.match(html, /最大7倍/);
  assert.match(html, /貯める/);
  assert.match(html, /ステータスによって変わる/);
  assert.match(html, /2026年10月1日/);
  assert.match(html, /5倍.*3倍|3倍.*5倍/);
  assert.doesNotMatch(html, /ダイヤ(?:モンド)?は5倍|プラチナは3倍|全員が7倍/);
});

test('YouTube Premium記事は未確認の定期購入を公式獲得対象と断定しない', () => {
  const html = readArticle('2026-08-16-youtube-premium-play-points.html');
  assert.match(html, /YouTube Premiumというサービス名は載っていません/);
  assert.match(html, /support\.google\.com\/googleplay\/answer\/(?:15776742|9077192)/);
  assert.doesNotMatch(html, /Android(?:アプリ)?から契約すれば必ず貯まる/);
  assert.doesNotMatch(html, /公式の獲得対象です[^か]/);
});

test('Pixel割引記事は常設特典表に無いことを明記する', () => {
  const html = readArticle('2026-08-16-pixel-discount-coupon.html');
  assert.match(html, /Pixel割引は載っていません/);
  assert.match(html, /特典/);
  assert.doesNotMatch(html, /必ずクーポン|常設特典としてPixel|最大3万円/);
});

test('ウィークリーリワード非表示記事はランク別週次と曜日を守り上限を断定しない', () => {
  const html = readArticle('2026-08-16-weekly-reward-not-showing.html');
  assert.match(html, /シルバー.*ウィークリーリワード/);
  assert.match(html, /ゴールド.*スーパーウィークリーリワード/);
  assert.match(html, /金曜日/);
  assert.match(html, /火曜|火曜日/);
  assert.doesNotMatch(html, /最大\s*(?:100|200|500|1,000)\s*(?:pt|ポイント)/);
});

test('1月1日再判定記事は残高リセットと到達年の即日降格を書かない', () => {
  const html = readArticle('2026-08-16-january-rank-reset.html');
  assert.match(html, /翌年の年末まで維持/);
  assert.match(html, /前年の獲得ポイント/);
  assert.doesNotMatch(html, /1月1日にポイント(?:残高)?(?:も)?(?:が)?消える/);
  assert.doesNotMatch(html, /到達した翌年1月1日に必ず下がる/);
});

test('Play Pass記事は日本の木曜週次と加入時Gold特典を別制度として扱う', () => {
  const html = readArticle('2026-08-16-play-pass-worth-it.html');
  assert.match(html, /日本も対象地域に含まれていて、利用にはPlay Pointsへの参加が必要/);
  assert.match(html, /木曜日/);
  assert.match(html, /金曜更新の通常のウィークリーリワードとは、別に楽しめる/);
  assert.match(html, /Play Pass加入者向けの追加Super Ticket.*ゴールド・プラチナ・ダイヤモンドの加入者に木曜1枚/);
  assert.match(html, /answer\/16507543/);
  assert.match(html, /answer\/14673382/);
  assert.match(html, /日本は含まれていません/);
  assert.doesNotMatch(html, /日本でPlay Passに入るとゴールドになります[^か]/);
});

test('PC版Play Games記事はプレイ時間獲得とスマホへのPCブースト適用を書かない', () => {
  const html = readArticle('2026-08-16-pc-play-games-points.html');
  assert.match(html, /パソコンで購入したアイテムにのみ適用/);
  assert.match(html, /クエストとスタンプカードはスマートフォンでのみ/);
  assert.doesNotMatch(html, /遊ぶだけで(?:ポイントは)?貯まる[^か]/);
});

test('ゴールド到達記事は1,000ポイントと1.25概算を守り非公式倍率を書かない', () => {
  const html = readArticle('2026-08-16-fastest-gold.html');
  assert.match(html, /1,000ポイント/);
  assert.match(html, /約60,000円/);
  assert.doesNotMatch(html, /ダイヤ(?:モンド)?は5倍|プラチナは3倍/);
});

test('プラチナ到達記事は4,000ポイントと税抜約20万円を守り非公式倍率を書かない', () => {
  const html = readArticle('2026-08-16-fastest-platinum.html');
  assert.match(html, /4,000ポイント/);
  assert.match(html, /約20万円/);
  assert.match(html, /プレミアムサポートはプラチナとダイヤモンド/);
  assert.doesNotMatch(html, /ダイヤ(?:モンド)?は5倍|プラチナは3倍/);
});

test('プレミアムサポート記事はプラチナ以上と待ち時間非保証を明記する', () => {
  const html = readArticle('2026-08-16-premium-support.html');
  assert.match(html, /プラチナとダイヤモンド/);
  assert.match(html, /待ち時間の短縮は保証されない/);
  assert.doesNotMatch(html, /待ち時間は必ず短くなります[^か]/);
});

test('支払い方法記事はチャージ非対象を守りキャリア還元をPlayポイントと足さない', () => {
  const html = readArticle('2026-08-16-payment-methods-points.html');
  assert.match(html, /ギフトカードの購入やアカウントへのチャージではポイントが貯まらない/);
  assert.match(html, /キャリア独自のポイント還元はPlayポイントではありません/);
  assert.doesNotMatch(html, /クレジットカード払いなら必ず貯まります[^か]/);
});

test('ポイント消失記事は1年期限とランクリセットを分けて残高消去を断定しない', () => {
  const html = readArticle('2026-08-16-points-disappeared.html');
  assert.match(html, /最後(?:に)?(?:ポイントを)?獲得(?:または|・|したか、)使用|最後の獲得または使用/);
  assert.doesNotMatch(html, /受取後1週間|1年間未使用で失効/);
  assert.match(html, /ランクの年次リセットと、ポイント残高の失効は別/);
  assert.doesNotMatch(html, /1月1日にポイント残高が消える/);
});

test('Family Link記事は管理アカウントを対象外とし回避策を書かない', () => {
  const html = readArticle('2026-08-16-family-link-play-points.html');
  assert.match(html, /参加対象外/);
  assert.match(html, /Family Linkなどで管理されている間は参加対象外/);
  assert.match(html, /管理状態が変わった場合も、年齢や国、支払い方法など、本人のアカウントの参加条件を確認/);
  assert.doesNotMatch(html, /Family Linkを外す手順/);
  assert.doesNotMatch(html, /(?:管理を解除|年齢を偽れ)ば参加できます/);
});

test('救出3記事はPlay Pointsを還元率パーセントやランク1.5倍として案内しない', () => {
  const files = [
    '2026-08-24-umamusume-half-anniversary-points.html',
    '2026-08-25-dokkan-battle-dragon-ball-play-points.html',
    '2026-08-25-pad-puzzle-and-dragons-play-points.html'
  ];
  for (const file of files) {
    const html = readArticle(file);
    assert.doesNotMatch(html, /1%〜2%/, `${file}: cashback percent remains`);
    assert.doesNotMatch(html, /ゴールドランク \(1\.5倍\)/, `${file}: rank treated as 1.5x multiplier`);
    assert.doesNotMatch(html, /課金した金額の1%/, `${file}: spend treated as 1% cashback`);
    assert.match(html, /特別獲得率/, `${file}: current special earn-rate wording is missing`);
    assert.match(html, /最も近い整数/, `${file}: nearest-integer rounding wording is missing`);
    assert.match(html, /100円あたり/, `${file}: 100-yen earn-rate wording is missing`);
  }
});

test('パズドラ救出記事は未確認の石単価とパス9ptを公式事実にしない', () => {
  const html = readArticle('2026-08-25-pad-puzzle-and-dragons-play-points.html');
  const context = html.match(/<section class="knowledge-boundary"[\s\S]*?<\/section>/);
  assert.ok(context, 'subscription conditions should be explained');
  assert.doesNotMatch(context[0], /魔法石の基本価格は1個160円|2,400円〜3,600円/);
  assert.match(context[0], /自動更新/);
  assert.match(context[0], /全特典を直ちに受け取れるという意味ではありません/);
  assert.doesNotMatch(html, /パズドラパス \(月額\)[\s\S]{0,120}9 pt/);
  assert.match(html, /パズドラパスは月額980円/);
  assert.match(html, /購入前にゲーム内とGoogle Playの表示を確認/);
});

test('ゴールド対プラチナ記事はPlay Pass Gold特典と日本の週次制度を混同しない', () => {
  const html = readArticle('2026-08-16-gold-platinum-worth-it.html');
  assert.match(html, /約(?:20万|200,000)円/);
  assert.match(html, /answer\/14673382/);
  assert.match(html, /日本は含まれていません/);
  assert.match(html, /日本の木曜週次特典とは分けて考えます/);
  assert.match(html, /Super Ticket/);
  assert.match(html, /毎週1枚/);
  assert.doesNotMatch(html, /ダイヤ(?:モンド)?は5倍|プラチナは3倍/);
});


test('Super Ticketは現行の対象条件と保存・使用期限を分け、FAQも一致する', () => {
  const html = readArticle('2026-09-19-google-play-super-ticket.html');
  const body = html.slice(html.indexOf('<body'));
  assert.match(body, /answer\/9080348\?co=GENIE.CountryCode%3DJP/);
  assert.match(body, /プラチナ・ダイヤモンド（Play Passなし）<\/td><td\b[^>]*>1枚<\/td><td\b[^>]*>対象外/);
  assert.match(body, /ゴールド＋Play Pass<\/td><td\b[^>]*>対象外<\/td><td\b[^>]*>1枚/);
  assert.match(body, /プラチナ・ダイヤモンド＋Play Pass<\/td><td\b[^>]*>1枚<\/td><td\b[^>]*>さらに1枚/);
  assert.match(body, /保存できる期間：48時間/);
  assert.match(body, /利用可能になってから8週間後の最初の木曜日/);
  assert.match(body, /引き直すと元の報酬は受け取れません/);
  assert.doesNotMatch(body, /現行配布周期を公開ヘルプで明記していない|期限まで読めるスクショをまだ残せていません/);
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(match => JSON.parse(match[1]));
  const faq = schemas.find(schema => schema['@type'] === 'FAQPage');
  assert.ok(faq.mainEntity.length >= 6);
  for (const question of faq.mainEntity) {
    assert.ok(body.includes(question.acceptedAnswer.text), `FAQ本文と構造化データが不一致: ${question.name}`);
  }
});
