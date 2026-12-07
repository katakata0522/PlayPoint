'use strict';

// 商品の内容・提供版とGoogle Playの決済価格は別々の証拠として扱う。
// iOSやPCの商品掲載は名称の出典であり、Android価格の出典ではない。
const REVIEWED_AT = '2026-10-07';
const locales = ['en', 'ko', 'tw'];
const text = (en, ko, tw) => ({ en, ko, tw });
const source = (url, scope, kind = 'publisher-help') => ({ url, scope, kind });
const offer = (names, details, evidence, subscription = false) => ({ names, details, evidence, subscription });
const common = (entry) => Object.fromEntries(locales.map(locale => [locale, [entry]]));
const S = {
  welkin: source('https://support.hoyoverse.com/hc/en-us/articles/52089442214809-What-happens-to-my-Blessing-of-the-Welkin-Moon-Primogems-if-I-don-t-log-in', 'global'),
  supply: source('https://store.epicgames.com/p/honkai-star-rail-express-supply-pass-b72410', 'global', 'publisher-store-content'),
  interknot: source('https://store.playstation.com/en-nz/product/EP7711-PPSA20599_00-NAPPS5VIPUSD0499', 'global', 'publisher-store-content'),
  lunite: source('https://store.playstation.com/en-us/product/EB1238-PPSA24686_00-0039297268247085/', 'global', 'publisher-store-content'),
  blue: source('https://forum.nexon.com/bluearchive-en/board_view?board=3223&thread=3302505', 'global', 'publisher-notice'),
  pocket: source('https://support.pokemon.com/hc/en-us/articles/30331739144596-Pok%C3%A9mon-TCG-Pocket-Purchase-and-Premium-Pass-FAQ', 'global'),
  umaUS: source('https://apps.apple.com/us/app/umamusume-pretty-derby/id6480433538?platform=ipad', 'US', 'publisher-ios-listing'),
  umaKR: source('https://kakaogames.oqupie.com/portals/1576/articles/85236', 'KR'),
  umaTW: source('https://apps.apple.com/tw/app/%E8%B3%BD%E9%A6%AC%E5%A8%98pretty-derby/id1575861620', 'TW', 'publisher-ios-listing'),
  fgoUS: source('https://fate-go.us/9th_anniversary/campaign/', 'US', 'publisher-notice'),
  monpass: source('https://www.monster-strike.com.tw/news/20250509_km.html', 'TW', 'publisher-notice'),
  monpassPremium: source('https://www.monster-strike.com.tw/news/20250807_kk.html', 'TW', 'publisher-notice'),
  padUS: source('https://www.puzzleanddragons.us/single-post/2020/06/25/pd-pass-frequently-asked-questions', 'US'),
  padKR: source('https://pad.neocyon.com/W/Notice/View.aspx?id=2260', 'KR', 'publisher-notice'),
  hbrUS: source('https://apps.apple.com/us/app/heaven-burns-red/id6630372362', 'US', 'publisher-ios-listing'),
  hbrKR: source('https://apps.apple.com/kr/app/%ED%97%A4%EB%B8%90-%EB%B2%88%EC%A6%88-%EB%A0%88%EB%93%9C/id1576831351', 'KR', 'publisher-ios-listing'),
  hbrTW: source('https://apps.apple.com/tw/app/%E7%B7%8B%E6%9F%93%E5%A4%A9%E7%A9%BA-heaven-burns-red/id1576831351', 'TW', 'publisher-ios-listing'),
  colorUS: source('https://sega.helpshift.com/hc/en/12-hatsune-miku-colorful-stage/faq/704-how-many-crystals-do-i-get-from-subscribing-to-colorful/', 'US'),
  sekaiUS: source('https://www.colorfulstage.com/news/detail/000985.html', 'US', 'publisher-notice'),
  sekaiKR: source('https://apps.apple.com/kr/app/%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8-%EC%84%B8%EC%B9%B4%EC%9D%B4-%EC%BB%AC%EB%9F%AC%ED%92%80-%EC%8A%A4%ED%85%8C%EC%9D%B4%EC%A7%80-feat-%ED%95%98%EC%B8%A0%EB%84%A4-%EB%AF%B8%EC%BF%A0/id1598881852?ct=Tap235158', 'KR', 'publisher-ios-listing'),
  sekaiTW: source('https://apps.apple.com/tw/app/%E4%B8%96%E7%95%8C%E8%A8%88%E7%95%AB-%E7%B9%BD%E7%B4%9B%E8%88%9E%E5%8F%B0-feat-%E5%88%9D%E9%9F%B3%E6%9C%AA%E4%BE%86/id1557595935?platform=ipad', 'TW', 'publisher-ios-listing'),
  boost: source('https://mementomori.zendesk.com/hc/en-us/articles/44102448913049-About-Monthly-Boost', 'global'),
  phantom: source('https://apps.apple.com/us/app/jujutsu-kaisen-phantom-parade/id6475925341?platform=watch', 'US', 'publisher-ios-listing'),
  reverseUS: source('https://apps.apple.com/us/app/reverse-1999/id1672933190?at=11l9ub', 'US', 'publisher-ios-listing'),
  reverseTW: source('https://re1999.movergames.com/page/new_52629.html', 'TW', 'publisher-notice'),
  sv: source('https://store.steampowered.com/news/app/2584990/view/1850460852984808', 'global', 'publisher-notice'),
  go: source('https://pokemongo.com/news/go-pass-october-2026?hl=en', 'global', 'publisher-notice'),
  efootball: source('https://www.konami.com/efootball/en-us/page/v5/versioninfo_v5-00', 'global', 'publisher-notice')
};
const empty = () => ({ en: [], ko: [], tw: [] });
const GAME_EVIDENCE = {
  genshin: {
    editions: text('https://genshin.hoyoverse.com/en/', 'https://genshin.hoyoverse.com/ko/', 'https://genshin.hoyoverse.com/zh-tw/'),
    offers: common(offer(text('Blessing of the Welkin Moon', '공월 축복 (Blessing of the Welkin Moon)', '空月祝福'), text('Log in to collect 90 Primogems each day. Missed days are not refunded, so choose this for daily play rather than an immediate top-up.', '매일 로그인해 원석 90개를 받습니다. 놓친 날은 보충되지 않으니 바로 쓸 원석보다 매일 플레이할 때 비교해 보세요.', '每天登入領取90原石，漏領不補發。適合每天遊玩；今天急需的原石要另外算。'), S.welkin))
  },
  starrail: {
    editions: text('https://hsr.hoyoverse.com/en-us/', 'https://hsr.hoyoverse.com/ko-kr/', 'https://hsr.hoyoverse.com/zh-tw/'),
    offers: common(offer(text('Express Supply Pass', '열차 보급 허가증', '列車補給憑證'), text('300 Oneiric Shards arrive on purchase, then 90 Stellar Jades per login day for 30 days. Missed daily rewards are not refunded.', '구매 즉시 오래된 꿈 300개, 30일 동안 로그인한 날마다 성옥 90개를 받습니다. 놓친 날의 성옥은 보충되지 않습니다.', '購買時獲得300古老夢華，30天內每天登入領取90星瓊。未登入當日的星瓊不補發。'), S.supply))
  },
  zzz: {
    editions: text('https://zenless.hoyoverse.com/en-us/', 'https://zenless.hoyoverse.com/ko-kr/', 'https://zenless.hoyoverse.com/zh-tw/'),
    offers: common(offer(text('Inter-Knot Membership', '로프넷 회원', '繩網會員'), text('Includes 300 Monochromes at purchase and 90 Polychromes per daily login during a 30-day membership. Separate the immediate reward from the daily rewards.', '구매 시 모노크롬 300개와 30일간 매일 로그인 보상 폴리크롬 90개를 받습니다. 즉시 받는 보상과 일일 보상을 나눠 생각하세요.', '購買時獲得300菲林底片，30天會員期間每天登入領取90菲林。立即獲得的部分與每日獎勵要分開考慮。'), S.interknot))
  },
  wutheringwaves: {
    editions: text('https://wutheringwaves.kurogames.com/en/', 'https://wutheringwaves.kurogames.com/kr/', 'https://wutheringwaves.kurogames.com/zh-tw/'),
    regionalSources: {
      ko: [source('https://store.playstation.com/ko-kr/product/EB1238-PPSA24686_00-0039297268247085/', 'KR', 'publisher-store-content')],
      tw: [source('https://store.playstation.com/zh-hant-tw/product/EB1238-PPSA24686_00-0039297268247085/', 'TW', 'publisher-store-content')]
    },
    offers: common(offer(text('Lunite Subscription', '달빛 관측 카드', '月相觀測卡'), text('The publisher lists 300 Lunites at purchase and 90 Astrites on daily login for 30 days. A console listing confirms the contents, not the Google Play price.', '공식 상품은 구매 시 달빛 300개와 30일간 매일 로그인 시 별의 소리 90개를 안내합니다. 콘솔 상품 설명은 내용의 출처이며 Google Play 가격이 아닙니다.', '官方商品說明為購買時300月相、30天每天登入90星聲。主機商品頁用來核對內容，Google Play售價另看結帳畫面。'), S.lunite))
  },
  bluearchive: {
    editions: text('https://bluearchive.nexon.com/', 'https://apps.apple.com/kr/app/%EB%B8%94%EB%A3%A8-%EC%95%84%EC%B9%B4%EC%9D%B4%EB%B8%8C/id1571873795', 'https://apps.apple.com/tw/app/%E8%94%9A%E8%97%8D%E6%AA%94%E6%A1%88/id1571873795'),
    reviewedAt: { ko: '2026-10-13' },
    descriptions: { ko: '블루 아카이브 천장·10연차 비용을 검토할 때 확인할 현행 200모집 포인트와 11월 10일 개편 예고를 정리합니다. 한국 Google Play의 실제 원화 결제액으로 Play Points를 계산하세요.' },
    regionalSources: { ko: [
      source('https://forum.nexon.com/bluearchive/board_view?allBoard=1&board=1071&thread=2719463', 'KR', 'publisher-help'),
      source('https://forum.nexon.com/bluearchive/board_view?board=1018&thread=3560305', 'KR', 'publisher-notice')
    ], tw: [source('https://forum.nexon.com/bluearchiveTW/board_view?board=3355&thread=3309516', 'TW', 'publisher-notice')] },
    editorial: { ko: [
      { heading: '천장·10연차 가격을 확인할 때', paragraphs: [
        '한국 서비스의 모집 기준으로 설명합니다. 현재는 해당 모집에서 포인트 200개를 모아 대상 학생을 선택 영입하는 방식입니다. 손에 있는 청휘석과 모집 티켓을 먼저 확인한 뒤 부족한 재화를 얼마나 살지 정해 보세요.',
        '“천장 가격”을 원화 한 금액으로 정하기는 어렵습니다. 보유 재화, 사용할 티켓, 보너스 상품과 구매 가능한 횟수가 사람마다 다르기 때문입니다. 아래 계산기에는 청휘석 수나 모집 횟수가 아니라 실제 Google Play 결제 화면의 원화 금액을 넣으면 됩니다. 10연차 비용을 알아볼 때도 먼저 현재 상품의 가격과 필요한 청휘석을 비교해 보세요.',
        '게임의 모집 포인트와 Google Play Points는 서로 다른 값입니다. 이미 가진 청휘석이나 무료 모집 티켓을 사용하는 것만으로 새로운 Google Play 구매가 생기지는 않습니다.'
      ] },
      { heading: '11월 10일 개편 예고 (2026년 10월 13일 기준)', paragraphs: [
        '2026년 10월 13일 확인한 공식 사전 안내에 따르면 11월 10일 점검 후 모집 스택 방식으로 바뀔 예정입니다. 100스택에서는 ★3 학생이 확정으로 등장하며 픽업 대상일 확률은 50%, 200스택에서는 픽업 대상 학생이 확정입니다. 모집 중 픽업 대상 학생을 얻으면 스택이 초기화됩니다.',
        '일반 모집 스택과 특별·페스 모집의 특별 스택은 공유되지 않으며, 각각 다음 해당 모집으로 이월될 예정입니다. 모집 마일리지는 별도로, 같은 기간의 모집 사이에서는 공유되지만 다음 기간으로 이월되지 않습니다. 아카이브 포인트 제도는 유지됩니다.',
        '지금의 200포인트 선택 영입과 개편 이후의 확정 획득 기준을 나눠 보세요. 상세 내용은 추가 공지와 공식 생방송에서 안내될 예정이므로, 구매할 때는 해당 모집에 적용된 조건을 기준으로 판단하면 됩니다.'
      ] }
    ] },
    additionalFaq: { ko: [
      ['블루아카 천장 가격은 얼마인가요?', '현재의 200모집 포인트는 모집 횟수에 관한 기준이며 고정된 원화 가격이 아닙니다. 보유 청휘석, 모집 티켓과 구매할 상품을 먼저 확인하고 실제 Google Play 결제액으로 포인트를 계산하세요. 2026년 11월 10일 점검 후 모집 스택으로의 개편이 예고되어 있으므로 적용 시점도 확인해야 합니다.'],
      ['이 계산기로 청휘석이나 10연차 가격도 계산할 수 있나요?', '이 계산기는 한국 Google Play 거래의 원화 결제액으로 적립될 Play Points를 예상합니다. 청휘석 수량이나 모집 횟수를 원화로 바꾸는 기능은 제공하지 않습니다. 구매하려는 상품의 Google Play 가격을 확인해 입력하세요.']
    ] },
    offers: common(offer(text('Monthly / Half Monthly Pyroxene Packs', '월간 / 하프 월간 청휘석 패키지', '每月青輝石組合包／半月青輝石組合包'), text('Check the full and half packs separately. Nexon also lists Lite products and a Battle Pass; their duration and rewards differ from the standard packs.', '일반형과 하프형을 따로 비교하세요. Nexon 안내에는 Lite 상품과 배틀 패스도 있으며 기간과 보상이 일반 상품과 다릅니다.', '每月與半月版本要分開比較。Nexon另有Lite商品與戰鬥通行證，期間及獎勵不能直接套用一般組合包。'), S.blue))
  },
  pokepoke: {
    extraSources: [source('https://play.google.com/store/apps/editorial?hl=en_US&id=mc_games_editorialmd_pokemon_trading_card_game_pocket_launch_fcp', 'global', 'google-play-product-introduction')],
    editions: text('https://tcgpocket.pokemon.com/en-us/', 'https://pokemonkorea.co.kr/game_support/pokemon_tcg_pocket_FAQ/view/2434', 'https://www.pokemontcgpocket.com/tc/'),
    regionalSources: {
      ko: [source('https://pokemonkorea.co.kr/game_support/pokemon_tcg_pocket_FAQ/view/2434', 'KR')],
      tw: [source('https://app-ptcgp.pokemon-support.com/hc/zh-tw/articles/39082740268569', 'TW'), source('https://app-ptcgp.pokemon-support.com/hc/zh-tw/articles/39085452917785', 'TW'), source('https://www.pokemontcgpocket.com/tc/howtoplay/card/', 'TW', 'publisher-site')]
    },
    offers: common(offer(text('Premium Pass', '프리미엄 패스', '特級護照'), text('A monthly subscription for additional pack stamina and premium missions. It is tied to the store account used to subscribe; deleting the app does not cancel it.', '추가 팩 파워와 프리미엄 미션을 제공하는 월간 구독입니다. 구독한 스토어 계정에 연결되며 앱을 삭제해도 구독은 취소되지 않습니다.', '月費訂閱提供額外開包力及特級任務。權益連結訂閱時的商店帳號；刪除App不會取消訂閱。'), S.pocket, true))
  },
  umamusume: {
    editions: text('https://cygames.com/en/games/umamusume_en/', 'https://umamusume.kakaogames.com/mejiro/index.html', 'https://apps.apple.com/tw/app/%E8%B3%BD%E9%A6%AC%E5%A8%98pretty-derby/id1575861620'),
    offers: {
      en: [offer(text('Daily Carat Pack'), text('Daily Carat Pack is the product to look for in the English version. Its rewards and price belong to that version; Japanese Umasuku and Umaplan have separate benefits.'), S.umaUS)],
      ko: [offer(text(null, '먼슬리 우마'), text(null, '구매·갱신 시 유료 쥬얼 500개, 매일 무료 쥬얼 50개와 데일리 레이스 티켓 추가 보충 등을 제공합니다. 못 받은 일일 무료 쥬얼은 다음 로그인에 모아서 지급됩니다.'), S.umaKR, true)],
      tw: [offer(text(null, null, '賽馬娘訂閱'), text(null, null, '取代 2025 年 12 月停售的舊版「每日寶石包」，改為自動續訂方案，購買後立即獲得 500 付費寶石並於期間內每日領取 50 免費寶石。與日本版 Umasuku／Uma Plan 為不同地區服務。'), S.umaTW, true)]
    }
  },
  fgo: {
    editions: text('https://fate-go.us/', 'https://fgo.netmarble.com/', 'https://www.fate-go.com.tw/'),
    offers: {
      en: [offer(text('Paid Saint Quartz summons — event dependent'), text('The NA 9th Anniversary Destiny Order used 30 paid Saint Quartz and ended July 14, 2026. It is not an ongoing pass. Check the next banner’s paid-only requirements before buying.'), S.fgoUS)],
      ko: [], tw: []
    },
    focus: text('Keep paid Saint Quartz separate from free bonus Quartz when checking a paid-only summon.', '유료 전용 소환을 확인할 때 유료 성정석과 무료 보너스 성정석을 구분하세요.', '付費限定召喚的條件要分開核對付費聖晶石與免費贈送的聖晶石。')
  },
  monst: {
    editions: text('https://www.monster-strike.com/', 'https://www.monster-strike.com/', 'https://www.monster-strike.com.tw/'),
    referenceLocales: ['en', 'ko'],
    offers: { en: [], ko: [], tw: [
      offer(text(null, null, '怪彈會員'), text(null, null, '官方公告月費為NT$140，提供會員便利功能。請核對Google Play現行月費；這裡不把香港售價換算成台灣價格。'), S.monpass, true),
      offer(text(null, null, '怪彈會員豪華版'), text(null, null, '官方公告月費為NT$440，與一般怪彈會員不同。會員限定禮包另行付費，不包含在月費中；APK版不能購買會員。'), S.monpassPremium, true)
    ] }
  },
  gakumas: {
    editions: text('https://gakuen.idolmaster-official.jp/', 'https://gakuen.idolmaster-official.jp/', 'https://gakuen.idolmaster-official.jp/'),
    referenceLocales: locales, offers: empty()
  },
  nikke: {
    editions: text('https://nikke-en.com/indexm.html', 'https://nikke-kr.com/', 'https://nikke.hotcool.tw/'),
    offers: { en: [offer(text('30-Day Supply / 30-Day Upgrade Supply'), text('The publisher lists these as two different products. Compare each product’s current Android contents and price before choosing which one fits your play.'), source('https://apps.apple.com/us/app/goddess-of-victory-nikke/id1585915174?platform=ipad', 'US', 'publisher-ios-listing'))], ko: [], tw: [offer(text(null, null, 'MISSION PASS'), text(null, null, '台灣營運方的更新公告列有MISSION PASS。先查看本期內容與剩餘時間，再決定把預算放在通行證或珠寶上。'), source('https://nikke.hotcool.tw/m/News_detail-203', 'TW', 'publisher-notice'))] }
  },
  dokkan: {
    editions: text('https://bnfaq.channel.or.jp/title/1624', 'https://apps.apple.com/kr/app/dragon-ball-z-%ED%8F%AD%EB%A0%AC%EA%B2%A9%EC%A0%84/id951627425', 'https://apps.apple.com/tw/app/dragon-ball-z-%E4%B8%83%E9%BE%8D%E7%8F%A0%E7%88%86%E8%A3%82%E6%BF%80%E6%88%B0/id951627425'), offers: empty(),
    focus: text('Compare the Dragon Stone offer in the app with the official Web Store separately. A web purchase is not a Google Play transaction.', '앱의 용석 상품과 공식 Web Store 상품을 따로 비교하세요. 웹 구매는 Google Play 거래가 아닙니다.', 'App內龍石商品與官方Web Store要分開比較。Web付款不是Google Play交易。')
  },
  arknights: {
    editions: text('https://www.arknights.global/', 'https://www.arknights.kr/', 'https://apps.apple.com/tw/app/%E6%98%8E%E6%97%A5%E6%96%B9%E8%88%9F/id1490985322?platform=ipad'),
    offers: { en: [offer(text('Monthly Card'), text('A Monthly Card spreads rewards across your daily play. Compare what you can collect before your next banner with an immediate Originite Prime pack, using the price shown at Android checkout.'), source('https://www.arknights.global/news/337', 'US', 'publisher-notice'))], ko: [], tw: [offer(text(null, null, '月卡'), text(null, null, '月卡的每日獎勵適合慢慢存資源。先看目標尋訪前能領到多少，再用 Android 結帳金額與立即取得源石的方案比較。'), source('https://apps.apple.com/tw/app/%E6%98%8E%E6%97%A5%E6%96%B9%E8%88%9F/id1490985322?platform=ipad', 'TW', 'publisher-ios-listing'))] }
  },
  pad: {
    editions: text('https://www.puzzleanddragons.us/', 'https://pad.neocyon.com/', 'https://pad.gungho.jp/hktw/pad/'),
    offers: { en: [offer(text('P&D Pass'), text('A monthly, automatically renewing subscription with scheduled exclusive dungeons and other benefits. It is a different purchase from individual Magic Stone packs.'), S.padUS, true)], ko: [offer(text(null, '퍼드패스'), text(null, '전용 던전 등이 제공되는 월정액 서비스입니다. 한국 운영사의 2026년 안내를 기준으로 확인했으며 일본 파즈도라 패스 가격을 원화로 환산하지 않습니다.'), S.padKR, true)], tw: [] }
  },
  mementomori: {
    editions: text('https://mememori-game.com/en/', 'https://mememori-game.com/kr/', 'https://mememori-game.com/tw/'),
    regionalSources: {
      ko: [source('https://mementomori.zendesk.com/hc/ko/articles/44102448913049', 'KR')],
      tw: [source('https://mementomori.zendesk.com/hc/zh-tw/articles/44102448913049', 'TW')]
    },
    offers: common(offer(text('Monthly Boost', '월간 부스트', '每月強化組合包'), text('Lasts 30 days including purchase day. Includes immediate and daily rewards; the previous day’s unclaimed rewards are sent to Presents.', '구매일을 포함해 30일간 적용됩니다. 즉시·일일 보상이 있으며 전날 받지 않은 보상은 선물함으로 지급됩니다.', '包含購買日在內有效30天，有立即與每日獎勵。前一天未領取的獎勵會寄到禮物箱。'), S.boost))
  },
  proseka: {
    editions: text('https://www.colorfulstage.com/', 'https://www.kr-pjsekai.com/', 'https://www.tw-pjsekai.com/'),
    offers: {
      en: [offer(text('Colorful+ Basic / Standard / Deluxe'), text('Each tier has paid and free Crystals, items and a 14-day login bonus. First-month discounts change the Crystal quantities; compare tiers before choosing.'), S.colorUS, true), offer(text('World Pass / MYSEKAI Mission Pass'), text('The English version’s 5.0 update introduced these MYSEKAI-related products. They are distinct from Colorful+ and its Crystal subscription.'), S.sekaiUS)],
      ko: [offer(text(null, '컬러풀 패스 / 프리미엄 미션 패스'), text(null, '한국판 업데이트에는 컬러풀 패스 연속 구매와 프리미엄 미션 패스가 안내되어 있습니다. 영어판 Colorful+의 보상 수량을 한국판에 그대로 적용하지 않습니다.'), S.sekaiKR)],
      tw: [offer(text(null, null, '七彩通行證／高階任務通行證／世界通行證'), text(null, null, '繁體中文版依用途區分為「七彩通行證（BASIC／PRECIOUS）」、「高階任務通行證」，以及「世界通行證／我的『世界』任務通行證」。計算水晶或家具收益前請先分開核對。'), S.sekaiTW)]
    }
  },
  hbr: {
    editions: text('https://heavenburnsred.yo-star.com/', 'https://kr.heaven-burns-red.com/', 'https://tw.heaven-burns-red.com/'),
    offers: {
      en: [offer(text('Monthly Light Pass / Monthly Premium Pass'), text('Yostar’s English listing includes Light and Premium passes as separate products, plus three-month bundles. Choose the product actually shown in your app before entering its price.'), S.hbrUS)],
      ko: [offer(text(null, '월정액 라이트 패스 / 월정액 프리미엄 패스'), text(null, 'WFS 한국판 상품 목록에는 라이트와 프리미엄 패스가 각각 있습니다. 글로벌 Yostar판 달러 가격 대신 한국 Google Play 결제액으로 계산하세요.'), S.hbrKR)],
      tw: [offer(text(null, null, '輕型月費方案／尊爵月費方案'), text(null, null, 'WFS繁體中文版有輕型與尊爵兩種月費方案。與Yostar英語版分開核對，再輸入台灣Google Play結帳金額。'), S.hbrTW)]
    }
  },
  phantomparade: {
    editions: text('https://jujutsuphanpara.biligames.com/1stanniversary/special/timeline/?language=en', 'https://play.google.com/store/apps/details?hl=ko&id=com.bilibilihk.jujutsuphanparagp', 'https://play.google.com/store/apps/details?hl=zh-TW&id=com.bilibilihk.jujutsuphanparagp'),
    names: text('Jujutsu Kaisen Phantom Parade', '주술회전 팬텀 퍼레이드', '咒術迴戰 幻影夜行'),
    offers: { en: [offer(text('Monthly Pass / Weekly Pass'), text('The global publisher listing names Monthly Pass and Weekly Pass separately. They are not Japanese paid-Cube bundles; use your Android purchase screen to compare the two.'), S.phantom)], ko: [], tw: [] }
  },
  reverse1999: {
    editions: text('https://re1999.bluepoch.com/en/home/', 'https://apps.apple.com/kr/app/%EB%A6%AC%EB%B2%84%EC%8A%A4-1999/id6449023119', 'https://re1999.movergames.com/'),
    offers: { en: [offer(text('Roaring Month'), text('Bluepoch’s English product list includes Roaring Month. It is distinct from the version’s one-off sale packs; compare the offer in your Android shop before topping up.'), S.reverseUS)], ko: [], tw: [offer(text(null, null, '咆哮的一月'), text(null, null, '台灣營運方將訂閱商品「咆哮的一月」與活動「咆哮驚喜月」分開說明。活動贈送的獎勵不是你本次付費的金額。'), S.reverseTW)] }
  },
  honkai3rd: {
    editions: text('https://honkaiimpact3.hoyoverse.com/global/en-us/', 'https://apps.apple.com/kr/app/%EB%B6%95%EA%B4%B43rd/id1286705196', 'https://apps.apple.com/tw/app/%E5%B4%A9%E5%A3%9E3rd/id1233055283'), offers: empty()
  },
  shadowversewb: {
    reviewedAt: { en: '2026-12-07', ko: '2026-12-07', tw: '2026-12-07' },
    editions: text('https://shadowverse-wb.com/en/', 'https://shadowverse-wb.com/ko/', 'https://shadowverse-wb.com/cht/'),
    names: text('Shadowverse: Worlds Beyond', '섀도우버스: 월즈 비욘드', '闇影詩章：凌越世界'),
    regionalSources: {
      ko: [source('https://shadowverse-wb.com/ko/news/', 'KR', 'publisher-notice')],
      tw: [source('https://shadowverse-wb.com/cht/news/', 'TW', 'publisher-notice')]
    },
    offers: common(offer(text('Premium Pass', '프리미엄 패스', '高級通行證'), text('Check the current rewards and end date on the in-game Battle Pass screen or in the official news. Unlocking the Premium Pass with Crystals you already own earns no additional Play Points. Only a new eligible purchase through Google Play earns points.', '이번 시즌의 보상과 종료 일정은 게임 내 배틀 패스 화면이나 공식 공지에서 확인하세요. 보유한 크리스탈로 프리미엄 패스를 구매해도 Play Points는 추가로 적립되지 않습니다. Google Play에서 적립 대상 상품을 새로 결제할 때만 포인트가 적립됩니다.', '本賽季的獎勵和截止時間可在遊戲內的通行證頁面或官方公告查詢。使用已有的水晶解鎖高級通行證不會再獲得 Play Points。只有透過 Google Play 購買符合資格的商品才會累積點數。'), S.sv))
  },
  'prospi-a': {
    editions: text('https://www.konami.com/games/prospi_a/', 'https://www.konami.com/games/prospi_a/', 'https://www.konami.com/games/prospi_a/'), referenceLocales: locales, offers: empty()
  },
  'pokemon-go': {
    editions: text('https://pokemongo.com/', 'https://pokemongo.com/?hl=ko', 'https://pokemongo.com/?hl=zh_Hant'),
    regionalSources: {
      ko: [source('https://pokemongo.com/news/go-pass-october-2026?hl=ko', 'KR', 'publisher-notice')],
      tw: [source('https://pokemongo.com/news/go-pass-october-2026?hl=zh_Hant', 'TW', 'publisher-notice')]
    },
    offers: common(offer(text('GO Pass Deluxe — October 2026', 'GO패스 디럭스 — 2026년 10월', 'GO Pass豪華版：2026年10月'), text('October’s paid upgrade is available October 6–November 3, local time. Deluxe and Deluxe + 10 Ranks differ; collect unlocked rewards before November 5. It is not a renewing monthly subscription.', '10월 유료 업그레이드 기간은 현지 시간 10월 6일~11월 3일입니다. 디럭스와 디럭스 + 10랭크는 다른 상품이며 보상은 11월 5일까지 수령해야 합니다. 자동 갱신 월정액이 아닙니다.', '10月付費升級於當地時間10月6日至11月3日提供。GO Pass豪華版與GO Pass豪華版＋10級不同，已解鎖獎勵須於11月5日前領取，不是自動續訂月費。'), S.go))
  },
  efootball: {
    editions: text('https://www.konami.com/efootball/en-us/', 'https://www.konami.com/efootball/ko/', 'https://www.konami.com/efootball/zh-tw/'), offers: empty(),
    focus: text('The old Match Pass was replaced by Campaign Hub. Check current packs in the app; eFootball Points are separate from Google Play Points.', '기존 매치 패스는 캠페인 허브로 변경됐습니다. 앱의 현재 상품을 확인하세요. eFootball 포인트는 Google Play Points와 다른 제도입니다.', '舊比賽通行證已改為活動中心。請看App內目前的商品；eFootball™點數與Google Play Points不同。'), extraSources: [S.efootball],
    regionalSources: {
      ko: [source('https://www.konami.com/wepes/efootball_point/ko/', 'KR', 'publisher-site')],
      tw: [source('https://www.konami.com/efootball/zh-tw/page/v5/versioninfo_v5-00', 'TW', 'publisher-notice'), source('https://www.konami.com/wepes/efootball_point/zh-tw/', 'TW', 'publisher-site'), source('https://www.konami.com/efootball/zh-tw/page/overview', 'TW', 'publisher-site')]
    }
  }
};

// 価格未確認は0円の商品ではなく、価格データが存在しない状態とする。
function isReference(locale, id) { return GAME_EVIDENCE[id]?.referenceLocales?.includes(locale) || false; }
function getReviewedAt(locale, id) { return GAME_EVIDENCE[id]?.reviewedAt?.[locale] || REVIEWED_AT; }
function referenceFiles() { return Object.keys(GAME_EVIDENCE).flatMap(id => locales.filter(locale => isReference(locale, id)).map(locale => `${locale}/games/${id}/index.html`)); }
module.exports = { REVIEWED_AT, GAME_EVIDENCE, S, locales, isReference, getReviewedAt, referenceFiles };
