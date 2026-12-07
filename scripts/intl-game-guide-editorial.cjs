'use strict';

const { GAME_EVIDENCE, REVIEWED_AT } = require('./intl-game-evidence.cjs');

// 結論は本文の圧縮ではなく、読者の購入判断への回答として個別に書く。
// 商品内容の確認済みデータは地域別台帳を再利用し、iOS掲載価格を転用しない。
const t = (en, ko, tw) => ({ en, ko, tw });
const chapter = (headings, paragraphs) => ({ headings, paragraphs });
const EDITORIAL = {
  umamusume: {
    descriptions: t("Compare Umamusume’s Daily Carat Pack with one-off Carat packs before your next Scout, and estimate Google Play Points on eligible USD Google Play purchases.", "우마무스메 먼슬리 우마와 일반 쥬얼 충전을 가챠 일정에 맞춰 비교하고, 한국 Google Play 결제 시 예상 Play Points 적립액도 함께 살펴봅니다.", "《賽馬娘》「賽馬娘訂閱」（原每日寶石包改版）與單次儲值怎麼挑？先把立刻拿到的付費寶石、每日登入寶石和卡池截止前可得數量分開算，再估算 Google Play Points。"),
    titles: t('Umamusume Daily Carat Pack: plan ahead for your next Scout', '우마무스메 먼슬리 우마: 쥬얼 충전 전에 따져볼 혜택', '賽馬娘訂閱：把每日寶石與特典算進下一次抽卡計畫'),
    intros: t('Buying Carats for today’s banner and buying a daily pack solve two different problems. Start with the English version’s Daily Carat Pack, then decide how much you still need right now.', '오늘 가챠에 바로 쓸 쥬얼을 사는 일과 매달 육성 혜택을 챙기는 일은 성격이 다릅니다. 한국판에서는 먼저 먼슬리 우마의 구성을 살펴본 뒤, 당장 부족한 쥬얼만 따로 계산하는 편이 좋습니다.', '為了今天這期卡池補寶石，和啟用「賽馬娘訂閱」（原「每日寶石包」於 2025 年 12 月 26 日結束販售後改為自動續訂方案），對應的是兩種不同需求。先看清繁中版訂閱方案實際給什麼，再決定還要補多少立即可用的寶石。'),
    answers: t('Go with the Daily Carat Pack when you are steadily building a budget for upcoming banners. If your target Scout closes soon, base your decision on the Carats you can actually collect before it ends—future daily rewards cannot fill today’s shortfall. Putting the payout schedule next to the price of the one-off pack you would otherwise buy makes the better fit obvious.', '육성을 꾸준히 돌리고 데일리 레이스도 자주 이용한다면 먼슬리 우마부터 살펴보는 편이 유리합니다. 구매·갱신 시 받는 유료 쥬얼 500개에 육성 보상과 데일리 레이스 혜택까지 함께 붙기 때문입니다. 반대로 오늘 당장 가챠에 쓸 쥬얼이 더 필요하다면, 그 부족분만 별도 충전으로 계산하는 편이 훨씬 깔끔합니다.', '如果想替接下來的卡池穩定累積預算，並拿培育與每日競賽加成，可以先比較「賽馬娘訂閱」（購買立即獲得 500 個付費寶石，並於期間內每日登入領取 50 個免費寶石）；但如果目標卡池很快就要結束，預算只能算進截止前實際領得到的數量，畢竟之後的每日獎勵不能當成今天已經能用。'),
    chapters: [chapter(t('What actually changes a daily pack’s value', '쥬얼 수량만 보고 고르면 놓치는 부분', '賽馬娘訂閱該怎麼與一般儲值比較？'), t(
      ['Break the pack down into three parts: what lands in your balance on purchase day, what comes from daily logins, and any extra perks. Then set that total against the one-off pack you would normally buy. A big headline number only helps if you can actually claim it before your banner closes.', 'Say your target banner ends in six days—count the purchase-day Carats plus six days of login rewards, and treat everything after that as savings for the next banner. It also helps to keep paid and free Carats separate whenever a Scout requires paid currency; the pack screen shows which balance each reward enters.'],
      ['먼슬리 우마는 매일 로그인 시 무료 쥬얼 50개를 주고, 일부 육성 보상 2배와 데일리 레이스 티켓 매일 3장 추가 혜택을 함께 제공합니다. 다만 육성 보상 2배가 모든 항목에 적용되는 것은 아니며 친밀도나 팬 수 같은 요소는 제외됩니다.', '무엇보다 다른 게임 월정액과 헷갈리기 쉬운 부분이 미수령 보상 규정입니다. 카카오게임즈 FAQ에 따르면 놓친 로그인 무료 쥬얼은 사라지지 않고 다음 접속 시 한꺼번에 지급됩니다. “하루 빠지면 그대로 소멸된다”는 다른 게임의 규칙을 그대로 대입하면 실제 가치를 낮게 잡기 쉽습니다.'],
      ['先把「購買當下拿到的 500 個付費寶石」「之後每天登入領取的 50 個免費寶石」和「培育／每日競賽特典」分開列出來，再對照原本打算買的單次寶石包。若過去曾買過舊版「每日寶石包」且仍在效期內，僅會在原效期結束為止依原規則生效，新購請以目前「賽馬娘訂閱」頁面顯示為準。', '繁中版商店詳情會標明目前售價（NT$270 級距）與續訂條件；如果目標卡池只剩幾天，只把截止前領得到的寶石算進這次預算，其餘留給下一池。至於日本版的月費方案（Umasuku）和對應育成特典屬於不同地區的服務，不會併進繁中版的比較裡。']))]
  },
  pokepoke: {
    titles: t('Pokémon TCG Pocket Premium Pass: Perks, Trial & Cancel Guide', '포켓몬 카드 게임 Pocket 프리미엄 패스: 혜택·체험·해지 정리', 'Pokémon TCG Pocket 特級護照：獎勵、試用與取消方式'),
    intros: t('The Premium Pass is worth considering when you want extra pack openings and plan to finish its missions. Because it is a monthly subscription, the real test is how much of it you will actually collect this month.', '추가 팩 개봉과 프리미엄 미션을 꾸준히 챙기고 싶다면 프리미엄 패스를 먼저 살펴볼 만합니다. 월간 구독 상품인 만큼, 이번 한 달 동안 실제로 얼마나 혜택을 받아 갈지가 판단 기준이 됩니다.', '想增加每天開包的機會，而且平常也會解特級任務的話，可以先了解特級護照。因為它屬於月費訂閱，重點在於這個月實際會用到多少獎勵。'),
    answers: t('Give the pass a look when its extra pack stamina and premium missions match how you play. If you are mainly after one promo card or accessory, check the mission or ticket exchange requirements first, because subscribing alone does not grant those items. The 14-day trial gives you room to see whether a paid renewal fits your routine.', '추가 팩 파워와 프리미엄 미션을 꾸준히 활용한다면 패스를 비교해 볼 만합니다. 다만 특정 프로모 카드나 액세서리가 목적이라면 가입만으로 자동 지급되지는 않으므로 미션과 티켓 교환 조건을 먼저 보는 편이 좋습니다. 14일 무료 체험으로 직접 써 본 뒤 유료 결제를 이어 갈지 결정할 수 있습니다.', '平常會用到額外開包力並解完特級任務，就很適合比較特級護照；如果只為了某張特典卡或周邊飾品而考慮，記得先看清楚任務與券的兌換條件，因為訂閱本身並不會直接送出那些道具。善用 14 天免費試用期，再決定下個月要不要繼續付費續訂。'),
    chapters: [chapter(t('What you get, and what you still need to claim', '가입 후 직접 챙겨야 하는 보상', '哪些獎勵還需要自己完成或兌換？'), t(
      ['Beyond extra pack stamina, the pass unlocks premium missions. Promo cards and accessories are earned by clearing those missions or trading premium tickets in the Premium shop—subscribing alone does not drop them into your collection, so look over the live lineup before joining for a specific item.', 'Keep an eye on two different clocks: mission and shop rotations follow their own schedule rather than your personal billing date. Your subscription month does not lock the current shop items in place, so keep track of item deadlines alongside your renewal date.'],
      ['패스에 가입하면 추가 팩 파워와 함께 프리미엄 미션이 열립니다. 프로모 카드나 액세서리는 가입만으로 자동 지급되는 것이 아니라, 미션을 깨거나 상점에서 프리미엄 티켓으로 직접 교환해야 받을 수 있습니다. 특정 아이템 하나만 보고 가입한다면 현재 목록에 들어 있는지 먼저 보는 편이 안전합니다.', '또한 미션과 상점 교체 주기는 내 정기 결제일과 따로 움직입니다. 구독한 날짜부터 한 달 내내 같은 상품이 유지된다고 보기 어렵기 때문에, 원하는 품목의 종료일과 구독 만료일을 함께 챙겨 두어야 놓치지 않습니다.'],
      ['除了額外的開包力之外，特級護照也會開放特級任務。特典卡與周邊裝飾都要靠完成任務，或是在商店／兌換處（特級）用特級券兌換，並不是訂閱下去就會直接進包包；若是為了特定卡片訂閱，記得先打開當期清單看清楚。', '任務和商店的更新時間不會跟著你的續訂日走。別把「訂閱一個月」和「道具上架一個月」混為一談，兩個截止時間都要留意。'])), chapter(t('Use the trial, then decide whether to renew', '체험 후 자동 갱신을 유지할지 결정하기', '試用之後，再決定是否續訂'), t(
      ['The 14-day free trial is limited to once per Apple or Google account. Unless you cancel at least 24 hours before the trial wraps up, it rolls straight into a paid monthly renewal. Even if you cancel early, you keep your pass perks until the end of the current period.', 'To cancel on Android, open Google Play → your profile → Payments & subscriptions → Subscriptions → Pokémon TCG Pocket. Simply deleting the app will not stop billing, and if you switch phones later, make sure you still have access to the Google account that holds the subscription.'],
      ['무료 체험은 14일간 제공되며 Apple이나 Google 계정당 한 번만 쓸 수 있습니다. 체험 종료 최소 24시간 전에 자동 갱신을 해지하지 않으면 유료 구독으로 넘어가며, 미리 해지하더라도 남아 있는 이용 기간까지는 혜택을 그대로 누릴 수 있습니다.', 'Android에서는 Google Play의 프로필 → 결제 및 정기 결제 → 정기 결제 → Pokémon TCG Pocket 메뉴에서 해지합니다. 앱을 지우는 것만으로는 정기 결제가 끊기지 않으며, 기기를 바꿀 때도 처음 구독한 Google 계정을 그대로 유지해야 관리가 편합니다.'],
      ['免費試用期為 14 天，每個 Apple 或 Google 帳號僅限領取一次。如果試用結束後不打算續訂，務必至少提前 24 小時取消自動續訂；取消後，當期剩餘的天數依然可以繼續使用護照功能。', '在 Android 上取消訂閱的路徑為：Google Play 個人資料 → 付款與訂閱 → 訂閱 → Pokémon TCG Pocket。單純把 App 刪掉並不會停止扣款，換新手機時也請記得保留原本訂閱的 Google 帳號。']))]
  },
  pad: {
    descriptions: t("Compare P&D Pass daily dungeons and the US 7-day trial against Magic Stone packs, and estimate Google Play Points on eligible Android purchases.", "퍼드패스 전용 던전과 마법석 충전을 이번 달 플레이 일정에 맞춰 비교하고, 한국 Google Play 결제 기준의 포인트 적립도 함께 살펴봅니다.", "比較《龍族拼圖》P&D Pass（玩家常稱「月票」）與魔法石儲值的差異，先確認版本、專用關卡、領取時間與免費試用條件，再依 Google Play 結帳實付金額與積點率估算 Play Points 回饋。"),
    titles: t('P&D Pass: daily dungeons, the free trial, and when it is worth keeping', '퍼드패스: 전용 던전과 마법석 충전, 어떤 쪽이 맞을까?', '龍族拼圖（P&D Pass）：通行證與魔法石儲值怎麼比較？'),
    intros: t('P&D Pass buys a month of recurring perks, while a Magic Stone pack tops up your balance on the spot. The pass pulls ahead when you plan to clear its dungeons throughout the month.', '퍼드패스는 전용 던전 등 한 달의 혜택을 이용하는 상품이고, 마법석 충전은 지금 당장 필요한 재화를 채우는 선택입니다. 이번 달에 주로 무엇을 플레이할지부터 떠올려 보면 구분이 쉬워집니다.', '官方訂閱方案 P&D Pass（台灣社群常簡稱為「月票」）買的是一個月的遊玩特典，魔法石禮包則是補齊眼前需要的數量。先確認自己遊玩的版本與這個月會打的內容，再比較兩種方案會更有頭緒。'),
    answers: t('Consider P&D Pass if you expect to clear its scheduled dungeons and take advantage of the monthly perks. If you just need Magic Stones for a banner today, compare a direct pack first. Eligible US accounts can test the waters with the one-week free trial before deciding whether a paid monthly renewal makes sense.', '전용 던전을 꾸준히 도는 편이라면 퍼드패스부터 살펴보는 편이 좋습니다. 반대로 오늘 끝나는 가챠에 마법석이 당장 필요하다면, 즉시 받는 마법석만 기준으로 일반 충전을 비교하는 쪽이 현실적입니다. 북미판의 1주 체험이나 달러 가격을 한국판 조건에 그대로 대입하지 않는 것도 중요합니다.', '會固定打 P&D Pass（俗稱月票）專用關卡，就先把它和單次魔法石儲值放在一起比較；如果只是為了今天的卡池補石頭，就先算立即能拿到的數量。需要注意的是，香港／台灣服務的條件不能直接拿美版的一週試用或美元月費來套用。'),
    chapters: [chapter(t('Why a month of perks is different from a Stone pack', '전용 던전은 내가 챙길 수 있는 몫만 계산합니다', '先確認遊戲版本，再看是否有 P&D Pass（月票）方案'), t(
      ['Look at the current pass dungeon schedule and count only the rewards you will actually clear in time. Any reward unlocked after your target banner ends belongs in a later budget, not this one. Extra perks add real value only when you actively use them.', 'The US publisher FAQ lists US$8.99 per month—not a converted Japanese ¥980 figure. Treat that as a reference point and open Shop → P&D PASS inside your Android app to see the exact charge at checkout.'],
      ['한국 운영사는 2026년 공지에서 퍼드패스 전용 던전 구성을 안내하고 있습니다. 이번 달 던전 목록과 보상을 살펴보고, 내가 실제로 플레이할 기간 안에 얻을 수 있는 것만 추려 보는 편이 정확합니다. 나중에 들어오는 보상을 오늘 쓸 마법석에 미리 합산하면 부족분이 실제보다 적게 보이기 쉽습니다.', '결제 금액 역시 한국 Google Play의 퍼드패스 구매 화면에 표시된 원화 가격을 그대로 써야 합니다. 일본 월정액이나 미국 달러 가격을 단순 환산하는 방식으로는 실제 청구액을 알 수 없습니다.'],
      ['GungHo 的香港／台灣服務有自己的官方網站與營運規則，本頁尚未取得該地區目前完整的本地訂閱條款，因此不會把美版或韓版的 P&D Pass（月票）方案直接寫成台灣帳號的固定定價。', '如果遊戲內商店有顯示 P&D Pass，建議先把專用關卡、領取日期、月費與續訂方式記下來，再跟一般魔法石禮包比較。要是遊戲內沒有顯示這項商品，也不需要為了套用其他地區的方案而特地更改帳號地區。'])), chapter(t('Use the trial to test your play routine', '패스를 고른 뒤에도 가챠 예산은 따로 잡는 편이 좋습니다', '魔法石入帳的時間點會直接影響預算'), t(
      ['The US free trial runs for one week, once per Puzzle & Dragons account, and converts into a paid subscription unless canceled. Think of that week as a test run to see whether you really clear the daily dungeons, not a reason to stay subscribed by default.', 'If you decide not to renew, cancel directly through the app store that billed the pass. Keep in mind that your subscription expiry date and the in-game dungeon schedule do not always line up, so track both before counting on a specific reward.'],
      ['패스 혜택이 매력적이더라도 목표 가챠에 필요한 마법석 계산은 분리해서 보는 것이 깔끔합니다. 구매 당일 바로 손에 쥐는 마법석과 이후 일정에 따라 들어오는 보상을 나누어 두면, 추가로 충전해야 할 수량이 훨씬 선명해집니다.', '자동 갱신 상품인 만큼 다음 결제일도 함께 메모해 두는 편이 좋습니다. 이번 달에 유용했던 혜택이 다음 달 플레이 스타일에도 꼭 맞는지는 별개로 판단할 문제입니다.'],
      ['假設這期卡池只剩三天就要結束，三天後才拿得到的獎勵就無法補進這次抽卡的缺口裡。把通行證的累積總獎勵與本次立即可用的魔法石分開計算，比較不容易誤判手頭上的資源。', '比較出最適合的方案後，再把預計在 Google Play 結帳的 NT$ 金額帶進計算機試算點數。消耗帳號裡原有的魔法石，不會再產生一筆新的 Play Points 回饋。']))]
  },
  genshin: {
    descriptions: t("Compare Genshin Impact’s Blessing of the Welkin Moon against direct top-ups using your real login days, and estimate US Google Play Points at checkout.", "원신 공월 축복의 매일 원석 90개를 실제 로그인 일수에 맞춰 계산해 보고, 창세의 결정 충전 및 한국 Google Play Points 적립과 함께 비교합니다.", "《原神》空月祝福適合每天登入嗎？依實際領取天數比較每日原石與創世結晶立即儲值，並計算符合資格的消費可獲得多少 Google Play Points。"),
    answers: t('Welkin is built for steady logins and saving ahead for future banners. If you need Primogems right away, compare a direct top-up instead. Plan your budget around the 90 Primogems you will actually claim on each login day, keeping in mind that missed days are not refunded.', '공월 축복은 매일 꾸준히 접속하며 다음 가챠를 느긋하게 준비할 때 가장 먼저 비교해 볼 만한 상품입니다. 반대로 오늘 당장 원석이 급하다면 창세의 결정 즉시 충전을 따로 살펴보는 편이 맞습니다. 계산할 때는 로그인한 날에만 받는 원석 90개를 기준으로 삼고, 놓친 날은 보충되지 않는다는 점을 예산에 반영하면 됩니다.', '空月祝福最適合每天固定登入、想替未來卡池慢慢存原石的玩家；如果今天急需抽卡資源，還是要另外看創世結晶的立即儲值。每天登入可領取 90 原石，而且漏領不補發，用自己實際能上線的天數去估算，會比直接照滿額總量算更貼近真實收益。'),
    chapters: [chapter(t('Your real login days matter more than the 30-day headline', '이론 총합보다 실제 로그인 일수로 따져보기', '用實際會登入的天數來算'), t(
      ['Ten claimed days bring in 900 daily Primogems, and a full thirty days bring in 2,700. Those figures cover only the daily login portion, separate from the Genesis Crystals delivered on purchase day—so plug in your actual play schedule rather than assuming a perfect 30-for-30 streak.', 'If a banner closes in ten days, count only the daily Primogems you can pick up before that deadline. Whatever arrives afterward is still useful for a later wish, just not for the current banner.'],
      ['10일 동안 수령하면 일일 원석 900개, 30일을 모두 채우면 2,700개가 됩니다. 이 수치는 매일 로그인으로 들어오는 몫만 따진 것이므로 구매 즉시 받는 창세의 결정과는 분리해서 보아야 합니다. 빠짐없이 출석한다는 가정보다 내 실제 접속 일정을 대입하는 편이 훨씬 현실적입니다.', '예를 들어 목표 기원이 10일 뒤에 끝난다면 그때까지 손에 들어오는 보상만 이번 예산에 넣는 것이 맞습니다. 남은 기간에 들어올 원석은 다음 기원을 위한 저축으로 남겨 두면 계산이 겹치지 않습니다.'],
      ['登入領滿 10 天是 900 每日原石，領滿 30 天則是 2,700；這裡計算的只是每日領取部分，購買當下拿到的創世結晶要另外分開列。照自己平常的上線習慣估算天數，會比直接假設 30 天全勤更準確。', '如果目標卡池十天後就要結束，這次預算就只放進這十天內拿得到的原石，之後才領到的份則留給下一個想抽的角色池。']))]
  },
  starrail: {
    descriptions: t("Compare Honkai: Star Rail’s Express Supply Pass 30-day Stellar Jade against your banner deadline, and estimate US Google Play Points at checkout.", "붕괴: 스타레일 열차 보급 허가증과 즉시 충전을 비교하고, 한국 Google Play Points 적립 기준까지 한눈에 정리합니다.", "《崩壞：星穹鐵道》列車補給憑證與立即儲值怎麼比？依實際登入天數、300 古老夢華與卡池截止日估算星瓊收益，並試算 Google Play 付款可得的點數。"),
    answers: t('Start with the Express Supply Pass if you log in regularly and are building up Stellar Jade over time. It gives 300 Oneiric Shards on purchase day plus 90 Stellar Jades each day you log in for 30 days. When a banner is ending soon, count only rewards received before the deadline and cover any remaining gap with a separate top-up.', '꾸준히 로그인하며 성옥을 모아 두는 편이라면 열차 보급 허가증부터 살펴보는 것이 좋습니다. 구매할 때 오래된 꿈 300개를 받고, 30일 동안 로그인한 날마다 성옥 90개씩을 추가로 얻습니다. 곧 끝나는 워프가 목표라면 종료 전 받을 보상만 예산에 넣고, 모자라는 수량만 별도 충전으로 채우는 편이 정확합니다.', '如果平常會固定登入、慢慢存星瓊，可以先從列車補給憑證開始比較。購買當下會先拿到 300 古老夢華，接著 30 天內每天登入可領取 90 星瓊。要是想抽的卡池快結束了，只算截止前拿得到的部分，剩下的缺口再另看立即儲值就好。'),
    chapters: [chapter(t('Keep the purchase-day Shards separate from daily Jade', '즉시 받는 재화와 일일 성옥을 나누어 보기', '立即拿到的夢華與每日星瓊分開算'), t(
      ['Fifteen claimed days add up to 1,350 daily Stellar Jades, while all thirty reach 2,700—and missed days are not refunded. Keep the 300 Oneiric Shards on their own line rather than counting the whole pass as instant Jade delivered on day one.', 'A pass can be great long-term value without closing a gap you need to fill today. Only compare a direct top-up against the currency you will still be short on before your target banner wraps up.'],
      ['15일 로그인하면 일일 성옥이 1,350개, 30일을 모두 채우면 2,700개가 모이며, 접속하지 못한 날의 성옥은 나중에 보충되지 않습니다. 구매 즉시 들어오는 오래된 꿈 300개는 별도 항목으로 떼어 두고, 전체 수량이 첫날 한꺼번에 지급되는 것처럼 계산하지 않는 편이 좋습니다.', '장기적인 저축에는 효율이 뛰어난 상품이라도 당장 오늘 필요한 수량까지 다 메워 주지는 못할 수 있습니다. 목표 워프가 끝나기 전에 부족한 재화만 따로 추려 즉시 충전과 견주어 보면 판단이 훨씬 쉬워집니다.'],
      ['登入 15 天能領到 1,350 每日星瓊，領滿 30 天則是 2,700，漏領同樣不會補發。把購買當下入帳的 300 古老夢華單獨列出來，才不會誤以為全部星瓊都會在第一天一起到帳。', '補給憑證雖然很適合長期存石，卻不一定能補滿今天眼前的抽數需求。立即儲值只要用來對照目標卡池結束前「還差多少」就好，這樣兩邊比較才清楚。']))]
  },
  zzz: {
    descriptions: t("Compare ZZZ’s Inter-Knot Membership daily Polychromes against immediate top-ups, and track eligible Google Play Points on Android.", "젠레스 존 제로 로프넷 회원과 일반 충전을 변조 일정에 맞춰 비교하고, 한국 Google Play Points 적립 기준도 함께 살펴봅니다.", "《絕區零》繩網會員與立即儲值怎麼挑？按實際登入天數比較當下菲林底片與每日獎勵，並對照台灣 Google Play Points 的回饋條件。"),
    titles: t('ZZZ Inter-Knot Membership: daily Polychromes or an immediate top-up?', '젠레스 존 제로 로프넷 회원: 매일 받는 폴리크롬과 일반 충전 비교', '絕區零繩網會員：每日菲林與立即儲值怎麼選？'),
    intros: t('Inter-Knot Membership splits its payout between day-one resources and daily logins. Before making another top-up, get clear on whether you are saving for an upcoming Signal Search or finishing one today.', '로프넷 회원은 구매 즉시 받는 재화와 이후 매일 들어오는 보상이 나뉘어 있습니다. 추가 결제를 고민하기 전에, 다음 변조를 미리 준비하는지 오늘 부족한 수량을 메우려는지부터 정해 두면 선택이 훨씬 간결해집니다.', '繩網會員把獎勵分成購買當下的資源與之後的每日領取。再次儲值前，先想清楚這次是替接下來的卡池存資源，還是要補今天的缺口。'),
    answers: t('Look at Inter-Knot Membership first if you log in consistently and do not need the full payout today. You get 300 Monochromes on purchase plus 90 Polychromes for each daily login over 30 days. For a banner wrapping up soon, budget strictly with the currency available before its deadline.', '꾸준히 접속해 미리 재화를 모아 두는 흐름이라면 로프넷 회원부터 비교해 볼 만합니다. 구매 시 모노크롬 300개를 받고, 30일 동안 매일 로그인할 때마다 폴리크롬 90개를 추가로 얻습니다. 반대로 곧 종료되는 변조라면 마감 전 받을 수 있는 재화만 계산에 넣는 편이 정확합니다.', '平時有固定登入、打算提前存資源的話，可以先比較繩網會員。購買時可先拿到 300 菲林底片，30 天內每天登入還能領取 90 菲林。若是面對快結束的卡池，就只算截止前拿得到的內容，剩餘缺口再另外看立即儲值。'),
    chapters: [chapter(t('Match the payout timing to when you actually pull', '총량보다 내가 필요한 시점이 먼저입니다', '先看需要用到的時間，再看累積總量'), t(
      ['Because the rewards trickle in over a month, collecting 10 daily logins adds up to 900 Polychromes—not the 2,700 headline total from all 30 days. Only build your budget around the days you realistically expect to log in.', 'Also keep access and payment channels distinct. Linked accounts can use purchased items across platforms, yet Play Points depend on who processed the payment—only eligible Google Play checkouts count, while console or HoYoverse web receipts sit outside Play Points.'],
      ['일일 보상 10회를 수령하면 폴리크롬 900개가 됩니다. 30일 기준 총량인 2,700개를 오늘 당장 쓸 수 있는 것처럼 잡지 말고, 실제로 접속해 받을 수 있는 횟수만 예산에 넣는 것이 좋습니다.', '연동된 여러 플랫폼에서 재화를 함께 쓸 수 있더라도 결제 주체에 따라 포인트 여부는 달라집니다. 대상 Google Play 결제에만 Play Points를 계산하고, 콘솔이나 HoYoverse 웹 결제는 별도 경로로 떼어 놓아야 헷갈리지 않습니다.'],
      ['會員獎勵是分攤在整個月裡慢慢發放的。舉例來說，只領 10 次每日獎勵是 900 菲林，而不是領滿 30 天的 2,700 菲林；把真正領得到的次數寫進估算，才不會把一個月後的總量當成現在就能用的資源。', '另外，帳號連結後雖然能跨平台使用已購買的內容，但付款回饋仍是跟著結帳平台走。透過台灣 Google Play 完成的適用交易才會計入 Play Points，主機商店或 HoYoverse 官方網頁付款則要分開計算。']))]
  },
  proseka: {
    descriptions: t("Compare COLORFUL STAGE! Colorful+ tiers, World Pass, and MYSEKAI Mission Pass by Crystal or mission rewards, then calculate US Google Play Points.", "프로젝트 세카이 컬러풀 패스와 프리미엄 미션 패스의 유료·무료 크리스탈 및 보상을 비교하고, 한국 Google Play Points 적립 조건도 함께 살펴봅니다.", "《世界計畫》七彩通行證（BASIC／PRECIOUS）、高階任務通行證與我的「世界」任務通行證怎麼選？分清抽卡水晶與家具獎勵再比較，並試算 Google Play Points。"),
    titles: t('COLORFUL STAGE! passes: choose between Colorful+ and MYSEKAI', '프로젝트 세카이 컬러풀·미션 패스: 내 목표에 맞는 상품 고르기', '世界計畫通行證怎麼選？先分清七彩、高階與世界任務獎勵'),
    intros: t('COLORFUL STAGE! packs several different passes under similar names. A Crystal subscription, a mission pass, and a MYSEKAI pass each serve a different goal, so pick the reward type you actually want before comparing prices.', '프로젝트 세카이의 패스 상품들은 이름이 비슷해 보여도 주는 보상이 전혀 다릅니다. 크리스탈을 꾸준히 모으려는 건지, 이번 달 미션 보상을 챙기려는 건지 목적부터 정해 두면 고르기가 한결 수월합니다.', '《世界計畫》繁中版的通行證不只一種：想固定存水晶與領每日獎勵會看「七彩通行證（BASIC／PRECIOUS）」，每月 LIVE 任務會看「高階任務通行證」，而我的「世界」家具工具則是「世界通行證」與「我的『世界』任務通行證」。先釐清目標再比較會清楚許多。'),
    answers: t('Start from the rewards you actually care about: Colorful+ is the Crystal subscription, whereas World Pass and MYSEKAI Mission Pass target MYSEKAI goals. When comparing Colorful+ Basic, Standard, and Deluxe, weigh both the paid/free Crystal split and the login rewards you will collect—upgrading to the top tier only pays off if you will use those extras.', '원하는 보상 종류에 맞춰 컬러풀 패스와 프리미엄 미션 패스를 먼저 가려내는 편이 좋습니다. 유료·무료 크리스탈, 이번 달 진행도, 실제로 받을 보상을 한 줄씩 나누어 보면 내 플레이에 어떤 상품이 맞는지 금방 드러납니다. 이때 영어판 Colorful+의 수량이나 14일 로그인 보상을 한국판 조건으로 가져와 비교하지 않는 점도 중요합니다.', '先照自己的目的挑選商品：「七彩通行證（BASIC／PRECIOUS）」屬於每月訂閱制的水晶與每日登入福利，「高階任務通行證」解鎖當月 LIVE 任務額外服裝與水晶，而「世界通行證」與「我的『世界』任務通行證」則主打家具、工具等進度內容。不要拿英語版 Colorful+ 的 14 天登入規格直接套入繁中版比較。'),
    chapters: [chapter(t('Different passes solve different goals', '미션을 얼마나 완료할 수 있을까?', '先分清七彩通行證、高階任務通行證與世界通行證'), t(
      ['SEGA’s Colorful+ FAQ breaks down paid vs. free Crystals and a 14-day login bonus for every tier. Because first-month discounts change the Crystal amounts, compare first-month offers against first-month offers, and renewal months against renewal months.', 'World Pass and MYSEKAI Mission Pass arrived alongside the English 5.0 update. Keep their MYSEKAI rewards in their own lane instead of lumping all three products together as one generic “monthly pass.”'],
      ['미션 패스는 판매 기간과 내가 실제로 도달할 수 있는 진행도를 함께 따져 보아야 합니다. 보상 목록 끝부분까지 밀 계획이 없다면, 손에 닿지 않을 마지막 보상까지 구매 가치에 얹어 계산할 필요가 없습니다.', '한국판 상품 목록에서도 컬러풀 패스 연속 구매 혜택과 프리미엄 미션 패스를 엄연히 구분합니다. 재구매 보너스가 붙는 달과 처음 구매하는 달의 구성도 다르므로, 같은 조건인 것처럼 나란히 놓고 비교하지 않는 편이 정확합니다.'],
      ['想穩定累積水晶、每週七彩招募與更高自動 LIVE 次數時，先從七彩通行證（BASIC／PRECIOUS，兩者無法同時疊加）看起；若目標是每月 LIVE 任務限定服裝與階梯水晶，則是透過高階任務通行證（依當月累積 LIVE P 進度可追溯領取）來評估當期剩餘天數能拿到的總量。', '至於繁中版更新列出的「世界通行證」與「我的『世界』任務通行證」，則偏向我的「世界」玩法的製作與進度加成，不能只以抽卡水晶價值衡量，也不宜直接把英語版 Colorful+ 的 14 天登入獎勵套進繁中版比較。']))]
  },
  hbr: {
    descriptions: t("Compare Heaven Burns Red’s Light and Premium passes before buying Quartz, and estimate Google Play Points on eligible US checkouts.", "헤븐 번즈 레드 라이트·프리미엄 패스의 혜택을 픽업 전 쿼츠 구매와 비교하고, 한국 Google Play Points 적립 기준도 함께 살펴봅니다.", "《緋染天空》輕型與尊爵月費方案怎麼挑？比較特典、可領石英與官方 WEBSHOP 差異，同時對照台灣 Google Play Points 回饋條件。"),
    titles: t('Heaven Burns Red passes: choose between Light and Premium', '헤븐 번즈 레드 라이트·프리미엄 패스: 예산에 맞게 고르기', '緋染天空月費方案：輕型、尊爵與 WEBSHOP 優惠怎麼選？'),
    intros: t('Light and Premium passes offer two different ways to put a steady budget into Heaven Burns Red. Size up their contents before grabbing a Quartz pack, then calculate what is still missing for your next Recruit.', '라이트 패스와 프리미엄 패스는 헤븐 번즈 레드에 정기 예산을 쓰는 두 가지 선택지입니다. 일반 쿼츠를 사기 전에 두 패스의 구성을 먼저 따져 보고, 다음 픽업에 모자란 수량만 따로 계산해 두는 편이 좋습니다.', '輕型與尊爵月費方案，是固定課金預算的兩種常見選擇。在買一般石英包之前，先比對這兩個方案實際給的內容，再算下一池還差多少石英。'),
    answers: t('Look at the Monthly Light Pass and Monthly Premium Pass before reaching for a standard Quartz pack. Start with what the lower-priced Light Pass already covers, then ask whether you will genuinely use what Premium adds. For a Recruit banner ending soon, count only the Quartz you can collect before it closes—and keep in mind that a three-month bundle is a longer commitment, not an immediate Quartz pack.', '일반 쿼츠를 충전하기 전에 월정액 라이트 패스와 프리미엄 패스부터 견주어 볼 만합니다. 먼저 가격 부담이 적은 라이트 패스의 구성을 살펴본 뒤, 프리미엄에 추가되는 혜택까지 실제로 활용할지 따져 보면 답이 나옵니다. 곧 마감되는 픽업이라면 종료 전 받을 쿼츠만 예산에 넣고 계산하는 편이 안전합니다.', '在買一般石英包之前，可以先比較輕型與尊爵兩種月費方案。先看清楚門檻較低的輕型方案已經包含哪些資源，再判斷尊爵多出來的特典平常會不會用到；若是近期就要結束的招募池，只算截止前可拿到的石英就好，至於是否改走官方 WEBSHOP 結帳，留到選好商品之後再來比價。'),
    chapters: [chapter(t('Pick your pass first, then compare where to buy', '먼저 패스를 고른 뒤 결제 경로를 비교합니다', '先決定商品方案，再來比較 WEBSHOP 優惠'), t(
      ['Yostar’s English listing separates Light, Premium, and the three-month bundles. Look over the reward schedule on your Android offer screen before committing; App Store listings help confirm product names, but live Google Play pricing and renewal terms are what count at checkout.', 'Keep regional storefronts separate as well: the Taiwan WEBSHOP serves the Asian region and limits purchases to Taiwan, Hong Kong, and Macao, so it is not a checkout alternative for an English US account.'],
      ['WFS가 운영하는 한국판과 Yostar 영어판은 상품 구성과 통화 체계가 서로 다릅니다. 한국 Google Play 화면에서 라이트와 프리미엄 패스의 내용 및 원화 가격을 나란히 비교한 뒤, 실제로 구매할 상품의 결제액을 계산기에 넣어 보면 됩니다.', '대만 공식 WEBSHOP은 구매 가능 지역을 대만·홍콩·마카오로 명시적으로 제한합니다. 해당 상점의 할인율이나 자체 포인트 혜택을 한국판에서 쓸 수 있는 대안처럼 계산하지 않는 편이 정확합니다.'],
      ['先釐清自己要買一般石英包還是月費方案，兩邊的付款管道才比得公平。如果尊爵方案多出來的項目平時根本不會用到，就不必只為了比較高級的方案名稱而拉高預算。', '台灣、香港、澳門可用的官方 WEBSHOP 有獨立的商品清單與 WEB SHOP 點數機制。比較時建議直接以當期活動頁面的實付金額、石英數量與自家回饋為準；同時也要留意並非所有月費方案都能在網頁商店購買，不要把石英包的優惠直接套到所有商品上。']))]
  },
  phantomparade: {
    descriptions: t("Compare Jujutsu Kaisen Phantom Parade’s global Monthly and Weekly passes, and estimate US Google Play Points for your banner budget.", "주술회전 팬텀 퍼레이드 글로벌판 월간·주간 상품을 비교하고, 일본 웹샵과의 차이 및 Google Play Points 적립 기준을 정리합니다.", "《咒術迴戰 幻影夜行》全球繁中版儲值前，先分清即時可用資源、月卡與週卡累計獎勵以及日版商店差異，再依台灣 Google Play 實付金額試算可累積的點數。"),
    titles: t('Jujutsu Kaisen Phantom Parade passes: Monthly or Weekly?', '주술회전 팬텀 퍼레이드: 글로벌판 결제와 가챠 예산', '咒術迴戰幻影夜行全球版：儲值前先算抽卡需要的資源'),
    intros: t('The global release lists Monthly and Weekly passes right beside regular currency packs. Compare what each one delivers before another top-up, and keep the Japanese Web Shop out of the mix.', '팬텀 퍼레이드의 글로벌판 예산은 글로벌 전용 상품에서 출발하는 것이 맞습니다. 일본판 웹샵과 섞어 보지 않고 지금 당장 필요한 재화와 이후 보상을 나누면 선택이 한결 쉬워집니다.', '《幻影夜行》全球版的預算應該從全球版商品開始算。分清楚今天抽卡需要的資源與之後才拿得到的獎勵，再把日版網頁商店放進另一套比較裡，才不會算混。'),
    answers: t('Before picking up another currency pack, compare the global Monthly Pass and Weekly Pass right in your client. Judge each one by the rewards you will actually collect during the stretch you play—if a banner is nearly over, count only rewards available before it ends instead of the full future payout.', '현재 이용 중인 한국어 글로벌 클라이언트에서 바로 구매할 수 있는 상품부터 살펴보는 것이 출발점입니다. 오늘 가챠에 쓸 재화와 앞으로 들어올 보상을 나누어 보면 예산이 한결 잡기 쉬워집니다. 일본 공식 WEB SHOP의 패스나 마일은 별도 서비스이므로 글로벌판 구매 혜택으로 합치지 않습니다.', '比較時請以全球繁中版客戶端目前販售的商品為主，先把今天抽卡就能派上用場的資源，和之後才會陸續領取的獎勵分開算。至於日本官方 WEB SHOP 的通行證、迴珠與日版商店里程點數屬於不同服務體系，不當成全球版的付款優惠。'),
    chapters: [chapter(t('A Weekly Pass isn’t just a quarter of a Monthly Pass', '일본 상점보다 내가 쓰는 글로벌 버전이 기준입니다', '先認清自己玩的全球版，不拿日版商店來替代'), t(
      ['Bilibili’s global catalog lists the Monthly Pass and Weekly Pass as two distinct items. Open both on your Android screen to compare their duration, immediate payout, and follow-up claims—never assume four Weekly Passes add up to the same perks as a Monthly Pass.', 'Remember that the Japanese Web Shop runs as a completely separate service with its own accounts and yen pricing. Its bonuses and shop miles do not carry over into a global-version budget.'],
      ['글로벌판을 서비스하는 발행사·계정 체계와 일본판 공식 웹샵은 서로 완전히 분리된 조건으로 운영됩니다. 일본 상점에서 재화를 더 얹어 준다는 이야기가 있더라도, 결국 내 글로벌 계정에 실제로 지급되는 상품인지부터 따져 보아야 합니다.', '가장 확실한 방법은 글로벌 클라이언트 안에서 즉시 지급되는 재화, 기간 내 누적 보상, 실제 원화 결제 금액을 나란히 적어 보는 것입니다. 한국어 화면의 세부 구성을 기준으로 잡고 영어판 수량이나 일본판 가격을 섞지 않아야 이번 가챠 예산이 어긋나지 않습니다.'],
      ['全球版是由 Bilibili 發行營運，而日本版官方商店走的是另一套服務與帳號條件。就算看到日版網頁商店有加量或贈送日版商店里程點數的方案，也無法直接放到全球版帳號的儲值比較裡。', '比較務實的做法，是直接打開全球繁中版的商品明細，把立即拿到的資源、之後幾天領取的獎勵，以及實際結帳的 NT$ 金額分開記下。不同地區版本的通行證內容不一定相同，不借用英語版數量或日版定價，算出來的抽卡預算才準確。']))]
  },
  fgo: {
    descriptions: t("Plan an eligible US FGO 330-Summon guarantee using the Saint Quartz and tickets you already hold, plus Google Play Points earned on USD packs.", "FGO 확정 소환 조건에 보유 중인 성정석과 호부를 먼저 반영해 충전 예산을 세우고, 한국 Google Play Points 적립 기준도 함께 살펴봅니다.", "FGO 確定召喚前先算進手上已有的聖晶石、呼符與剩餘抽數，把美版規則與付費限定召喚分開看，再估算台灣 Google Play Points 回饋。"),
    answers: t('On an eligible US Limited Time Summon, plan around the next 330-Summon guarantee shown for that banner. Use your current count and Saint Quartz before buying more, and set aside a separate, smaller budget if you also want to roll a paid-only Guaranteed Summon.', '목표 소환을 준비할 때는 해당 공지에 안내된 확정 조건과 현재 남은 횟수부터 살펴보는 편이 좋습니다. 이미 가진 성정석·호부를 반영한 부족분만 충전하도록 예산을 잡으면 과소비를 줄일 수 있습니다. 북미판은 2026년 7월 4일부터 대상 소환에서 330회마다 보장이 발동하지만, 한국판 적용 여부는 넷마블 공식 공지를 기준으로 판단해야 합니다.', '準備抽卡前，先看好目標卡池的確定召喚規則與目前的累計次數，把已有聖晶石、呼符算進去，再補不足部分，就能避免多買。美版自 2026 年 7 月 4 日起於適用卡池改為每 330 次觸發保證，繁中版則仍以當期官方公告為準；至於福袋等付費聖晶石限定召喚，建議另外抓一筆小預算分開處理。'),
    chapters: [chapter(t('Treat the 330-Summon guarantee as a ceiling, not a spending goal', '확정 소환은 예산의 상한선이지 지출 목표가 아닙니다', '把確定召喚當成預算上限，而不是非花到滿不可的目標'), t(
      ['Count how many Summons remain to the guarantee, subtract the Saint Quartz and Summon Tickets you already hold, and decide whether that remaining cost fits your budget. Having a 330-Summon ceiling shows the worst-case path to the Servant—it does not mean going all the way to 330 is always a good buy.', 'For paid-only campaigns, track paid Saint Quartz separately from free bonus Quartz. Even though both features use the word “guaranteed,” a banner’s 330-Summon safety net and a seasonal paid-only GSSR work completely differently.'],
      ['확정까지 남은 횟수와 보유 재화를 먼저 따져 본 뒤, 그 부족분을 채우는 데 드는 금액이 내 예산 안에서 감당할 수준인지부터 판단해야 합니다. 확정 규칙이 있다고 해서 반드시 그 횟수까지 돈을 써야 할 이유가 생기는 것은 아닙니다.', '복주머니 같은 유료 성정석 전용 캠페인을 앞두고 있다면 유료 잔액과 무료 잔액을 분명히 나누어 두는 편이 좋습니다. 둘 다 “확정”이라는 말이 들어가더라도 일반 소환의 천장 규칙과 유료 전용 소환의 필요 수량은 서로 다른 계산입니다.'],
      ['先算清楚距離確定召喚還差幾抽，再扣掉目前手上的聖晶石與呼符。確定自己願意負擔剩下的補石預算再繼續抽；確定召喚機制的意義在於畫出最壞情況的上限，並不代表花到上限就一定划算。', '如果遇到需要付費聖晶石的限定活動，記得把帳號內的「付費」與「免費」餘額分開看。一般卡池的確定召喚與福袋等付費限定召喚雖然都帶有保證字眼，實際規則卻完全不同，不能混在一起計算。']))]
  },
  monst: {
    descriptions: t("Compare Japan-version Monster Strike Orbs between the app and official Web Shop, and see which account rules govern Google Play Points.", "일본판 몬스터 스트라이크의 인앱 결제와 웹샵 오브 수량을 비교하고, 결제 계정에 따른 Google Play Points 적립 기준을 정리합니다.", "《怪物彈珠》會員、豪華版與網路商店寶珠包怎麼挑？比較台灣會員本地特典、同預算實拿寶珠數量，並分清怪彈點數與 Google Play Points 積點規則。"),
    titles: t('Monster Strike JP Version: Orbs, Web Shop & Play Points', '몬스터 스트라이크 일본판: 오브 구매와 웹샵 비교', '怪物彈珠：先看會員，再比較 Google Play 與網路商店'),
    intros: t('If you play the Japanese edition of Monster Strike, the real question is how to get the most out of your Orb budget—without confusing Japan’s lineup with Taiwan’s active Web Shop.', '일본판 몬스터 스트라이크를 이용하는 플레이어를 위한 구매 가이드입니다. 원하는 오브나 특전을 먼저 정한 뒤, 대만 서비스의 상점 조건과 섞이지 않도록 일본판 기준으로만 비교해 봅니다.', '玩《怪物彈珠》不一定要急著買一般寶珠包。平時固定遊玩的話可以先看本地會員特典，臨時缺寶珠再來比較 App 內購與官方網路商店哪邊給得多。'),
    answers: t('This is a Japan-version reference, not a US Orb catalog. If you play the Japanese release, compare how many Orbs your budget buys in-app versus through its official Web Shop. Keep in mind that Google Play Points always follow the Play country of the paying Google account—reading an English guide will not make a purchase eligible for US terms.', '이 글은 한국 서비스 가격표가 아니라 일본판 구매 참고 자료입니다. 일본판을 플레이하고 있다면 같은 예산으로 인앱 결제와 공식 웹샵에서 각각 오브를 몇 개 받는지부터 견주어 보는 편이 좋습니다. 아울러 적립 규칙은 글의 언어가 아니라 실제로 결제하는 Google 계정의 Play 국가를 따라갑니다.', '常玩的話，可以先比較怪彈會員與怪彈會員豪華版的本地特典，選好想買的商品再看結帳管道；如果今天單純只缺寶珠，就用相同預算比較 App 內購與網路商店實拿的寶珠數，並記得怪彈點數與 Play Points 各自計算。'),
    chapters: [chapter(t('Pick the right product before comparing store perks', '오브 수량과 포인트를 따로 떼어 비교합니다', '會員、寶珠包與怪彈點數的用途各自不同'), t(
      ['An Orb pack fills today’s balance immediately, whereas membership perks only pay off if they match how often you play. Settle on which item you actually want before weighing store bonuses, so you do not end up comparing two completely different products by reward rate alone.', 'Also remember that Taiwan’s active Monster Strike Web Shop does not mean there is an equivalent US storefront or US Orb catalog. Stick to the official store built for the Japanese version you play, and keep external web-shop rewards in a separate column from Google Play Points.'],
      ['오늘 바로 쓸 오브가 필요하다면 즉시 지급 수량을 보고, 회원 특전을 원한다면 실제로 챙길 수 있는 혜택부터 따져 보아야 합니다. 먼저 살 상품의 종류를 정해 두어야 같은 상품을 두고 어느 결제 경로가 나은지 제대로 비교할 수 있습니다.', '대만 웹샵이 운영되고 있다고 해서 한국판 상품이나 가격표가 따로 존재하는 것은 아닙니다. 이용 중인 일본판 공식 구매 경로를 기준으로 삼고, 외부 상점 보너스와 Google Play 포인트는 서로 다른 항목으로 나누어 계산하는 편이 깔끔합니다.'],
      ['台灣官方把「怪彈會員」與「怪彈會員豪華版」分開公告，豪華版偶爾推出的限期優惠組合也要與月費本身分開看待。如果是為了某項特定特典才想加入，務必先對清楚它隸屬哪個方案與適用期間。', '網路商店的寶珠包則以當期實付金額、加量寶珠與怪彈點數來衡量。過去公告提過的「寶珠 35 個 NT$620」等金額屬於當時調整紀錄，實際結帳還是要看目前網路商店顯示的規格；另外需留意 APK 版並不支援購買會員。']))]
  },
  arknights: {
    descriptions: t("Compare Arknights Monthly Card daily rewards with an Originite Prime pack before a Limited Headhunting banner, plus US Google Play Points.", "명일방주 한정 헤드헌팅 전에 월정액의 일일 보상과 오리지늄 충전을 비교하고, 한국 Google Play Points 적립 기준까지 함께 살펴봅니다.", "《明日方舟》月卡的每日資源趕得上限定尋訪嗎？分開計算當下取得、截止前累積與立即儲值源石，同時估算 Google Play Points 積點。"),
    titles: t('Arknights Monthly Card: plan your pulls around the daily rewards', '명일방주 한정 헤드헌팅 준비: 즉시 재화와 일일 보상 나누기', '明日方舟月卡：限定尋訪前，先算領得到的資源'),
    intros: t('A Monthly Card drips resources into your account over a month—which makes it a very different tool from an Originite Prime pack when a limited banner is days away from closing.', '매일 조금씩 보상이 들어오는 월정액과 곧 마감되는 한정 모집용 오리지늄 충전은 역할 자체가 다릅니다. 내가 필요한 시점 안에 손에 들어오는 자원을 기준으로 나누어 보면 판단이 훨씬 쉬워집니다.', '月卡靠的是每天慢慢累積資源，和為了快結束的限定尋訪立即補源石，解決的是兩種不同的需求。先抓出自己需要用到資源的時間點，再來比較兩者會準得多。'),
    answers: t('Start with the Monthly Card if you log in every day and are building toward future pulls; look at an Originite Prime pack when you need currency right away. Either way, keep the banner’s own exchange and guarantee rules separate from the pack comparison so you only count resources that arrive in time.', '앞으로 꾸준히 들어오는 일일 보상과 오늘 당장 필요한 오리지늄은 따로 떼어 놓고 비교하는 편이 좋습니다. 기간 상품이 화면에 보인다면 실제로 수령할 수 있는 일수와 보상을 계산하고, 급한 모집은 즉시 지급 재화만으로 부족분을 따져 보아야 합니다. 한정 헤드헌팅의 교환·보장 규칙은 결제 상품과 별도로 살피는 것이 안전합니다.', '平常固定遊玩、打算替之後的尋訪慢慢存資源，可先比較月卡；若是今天馬上缺源石，還是要另看立即儲值。至於限定尋訪本身的契約兌換與保證機制，要和月卡內容分開看，不把期限不同的資源湊成今天可用的總量。'),
    chapters: [chapter(t('Your Monthly Card and your banner run on different clocks', '보상 지급일과 모집 종료일을 나란히 두고 봅니다', '把月卡領取進度與卡池截止日放在一起看'), t(
      ['A Monthly Card’s later payouts can give your next banner a great head start while arriving too late for the current one. Separate purchase-day Originite Prime from the daily login rewards, and count only what lands before your deadline.', 'Open the Monthly Card screen in your client to check its immediate reward, daily payout, and live Android price, then put those numbers beside the Originite Prime pack you would buy instead. Which one makes sense comes down entirely to when you need the pulls.'],
      ['월정액의 후반부 보상은 다음 모집에는 든든한 밑천이 되지만, 현재 진행 중인 모집이 끝난 뒤에 들어올 수 있습니다. 따라서 구매일 즉시 보상과 매일 들어오는 일일 보상을 구분하고, 목표 모집 마감 전에 받을 몫만 이번 예산에 넣는 것이 정확합니다.', '한국판 게임 내 상품 화면에서 구매 즉시 지급되는 재화와 일일 보상, 현재 원화 가격을 그대로 확인하는 편이 좋습니다. 다른 서버에 안내된 구성과 차이가 있을 수 있으므로, 내 계정에 표시된 지급 일정으로 한정 헤드헌팅까지 모일 양을 계산하면 됩니다.'],
      ['月卡後半段的每日獎勵也許能幫到下一期尋訪，對眼前的卡池卻可能來不及。建議把購買當下拿到的內容與之後每天領取的部分拆開，只將截止前領得到的資源算進這一次的抽卡預算。', '打開繁中版遊戲內的月卡說明，把當下入帳與每日發放的項目記下來，再跟原本想買的源石包擺在一起比較。無論數量還是價格，都以自己 Android 結帳畫面上顯示的最新資料為準，才能看出哪些資源趕得上這次目標尋訪。']))]
  },
  dokkan: {
    descriptions: t("Compare Dokkan Battle Dragon Stone packs across Google Play and the official Web Store, including US Google Play Points you will actually use.", "드래곤볼 Z 폭렬격전의 Google Play 결제와 공식 웹 스토어 간 용석 수량 및 Google Play Points 적립 가치를 나란히 비교합니다.", "《七龍珠Z 爆裂激戰》儲值比價：對照 Google Play 與官方 Web Store 的實拿龍石、當期加量以及 Google Play Points 回饋。"),
    answers: t('When you need Dragon Stones right now, compare the total Stones delivered by each supported store for the same spend. Sale bundles or daily packs can beat standard top-ups, just be sure to count only rewards delivered before your Summon deadline. Add Play Points only to the eligible Google Play side.', '지금 당장 용석이 필요하다면 같은 금액을 썼을 때 각 지원 상점에서 즉시 받는 총수량부터 비교하는 것이 가장 확실합니다. 일반 충전 전에 현재 세일 상품이나 기간제 상품을 살펴보는 것도 좋은 방법이지만, 소환 종료 전까지 실제로 들어오는 보상만 이번 예산에 넣어야 합니다. Play Points는 대상 Google Play 구매 쪽에만 따로 더해서 비교하면 됩니다.', '如果今天馬上需要龍石，就拿相同預算比較各個支援商店當下實拿的總數量。挑一般儲值包前不妨先看看當期優惠或期間商品，但記得只把召喚截止前領得到的獎勵算進預算；至於 Play Points，則只列在適用 Google Play 付款一側。'),
    chapters: [chapter(t('Compare identical timing before comparing store rewards', '세일·기간 상품과 일반 충전을 같은 선상에서 비교합니다', '同一預算下，把當下與之後的龍石分開比較'), t(
      ['Jot down the checkout price, instant Dragon Stones, and any delayed rewards for each option. Only include first-purchase or sale bonuses if your own account still has them available—and never count a reward whose delivery deadline you haven’t checked.', 'The official Web Store processes billing separately from Google Play. Sometimes its bonus Stones beat what Play Points add, and other times Google Play comes out ahead; compare the real Stone counts first, then decide how much future Play Points are actually worth to you.'],
      ['비교하려는 상품별로 실제 결제액, 즉시 들어오는 용석, 나중에 받는 보상을 따로 적어 보는 편이 좋습니다. 첫 구매 보너스나 세일 추가분 역시 내 계정에 실제로 남아 있을 때만 포함해야 하며, 지급 종료일을 알 수 없는 보상은 이번 소환 계획에 넣기 어렵습니다.', '공식 Web Store는 Google Play와 별도 결제로 처리됩니다. 상점에서 얹어 주는 추가 용석과 Google Play Points 중 어느 쪽이 더 유리한지는 현재 수량 차이와 내가 포인트를 실제로 쓸 곳이 있는지를 함께 놓고 판단하면 명확합니다.'],
      ['比較各個方案時，先把實付金額、立即入帳的龍石與後續領取的內容分開記下來。首購加倍或特惠加量只在自己帳號還有資格時才列入，並且一定要看清楚活動與領取期限。', '官方 Web Store 屬於另一條獨立的付款管道。拿商店給的加量龍石與 Google Play Points 比較時，先看重眼前實拿的龍石差額，再依自己平時會不會用到點數來估算價值，不要直接把全部點數等同於現金折扣。']))]
  },
  honkai3rd: {
    descriptions: t("Compare Honkai Impact 3rd Crystals across Google Play and the official Top-Up Center by server and reward timing, plus US Google Play Points.", "붕괴3rd 수정 충전과 월정액을 같은 서버 기준으로 비교하고, Google Play와 공식 충전 센터의 Play Points 적용 차이를 정리합니다.", "《崩壞3rd》水晶儲值與月卡怎麼比？先確認伺服器、帳號、月卡每日進度與立即水晶包需求，再分開比較官方儲值中心優惠與 Google Play Points 回饋。"),
    answers: t('Let your timeline drive the choice: a Monthly Card fits steady saving over weeks, while an immediate Crystal pack handles today’s shortfall. Before comparing the official Top-Up Center against Android checkout, make sure the account, server, and pack actually match—and remember that web checkout does not earn Google Play Points.', '수정이 필요한 시점에 따라 선택이 달라집니다. 기간 보상을 주는 월정액은 장기 예산에 어울리고, 즉시 충전은 오늘 부족한 수량을 채울 때 맞습니다. 계정·서버·상품 조건이 같은지부터 맞춘 뒤 공식 충전 센터와 Android 결제를 비교해야 하며, 웹 결제에는 Google Play 포인트를 넣지 않습니다.', '先看自己什麼時候需要用到水晶：每日累積的期間商品放進長期預算，立即儲值則拿來補今天的缺口。對齊帳號、伺服器與商品規格之後，再來比較官方儲值中心與 Android 結帳；另外要注意，網頁付款不列 Google Play 點數。'),
    chapters: [chapter(t('Line up the server and product before weighing bonuses', '보너스보다 서버와 상품 조건을 먼저 맞춥니다', '先對齊伺服器，再比較兩邊的優惠'), t(
      ['Make sure both checkouts deliver to the exact same server and receiving account—a generous bonus does you no good if it lands on a different region’s service. Also keep immediate Crystal packs in a separate bucket from time-distributed Monthly Cards.', 'Look up the Monthly Card payout schedule directly inside the global client you actually play. The linked Japanese HoYoLAB notice explains the Japanese service’s rules, so always rely on your own version’s numbers when comparing against an instant Crystal pack.'],
      ['양쪽 경로 모두 같은 서버와 동일한 수령 계정으로 들어가는 상품인지부터 맞추어야 합니다. 할인 폭이 커 보여도 다른 지역 서비스로 지급되는 재화라면 내 예산의 대안이 될 수 없습니다. 즉시 지급 수정 상품과 30일에 걸쳐 들어오는 월정액 역시 분리해서 비교해야 합니다.', '월정액의 기간과 보상 일정은 내가 플레이하는 한국판 게임 안에서 직접 살펴보는 편이 정확합니다. 연결된 일본 공지는 일본판 규칙을 설명한 자료이므로, 내 계정의 수정 수량과 비교할 때는 한국판 상품 명세를 기준으로 삼는 것이 안전합니다.'],
      ['比較兩邊方案前，得先確認送達的是同一個伺服器與同一個收件帳號；要是資源發到別區服務，就算折扣再高也不是你的選項。同時，立即領取的水晶包與每日慢慢領的月卡也要分開列。', '月卡的詳細天數與每日獎勵，請直接看繁中版客戶端內的當期說明。這篇附帶參考連結裡的日本公告是在介紹日版規則，比較自己帳號能拿到的水晶時，還是要以繁中版實際顯示的商品內容為準。']))]
  },
  'prospi-a': {
    descriptions: t("Compare Japan-version Prospi A Energy packs between the app and KONAMI Games Store, keeping store bonus Energy separate from Google Play Points.", "일본판 프로스피A 에너지 상품을 인앱 구매와 KONAMI Games Store에서 비교하고, 상점 추가 혜택과 Google Play Points를 구분해 정리합니다.", "玩日版 Prospi A 前，先比較 App 內購與 KONAMI Games Store 同預算的 Energy 數量，再把商店特典和 Google Play Points 分開來算。"),
    titles: t('Prospi A Japan-version guide: Energy packs and KONAMI Games Store', '프로스피A 일본판: 에너지 충전과 KONAMI Games Store', 'Prospi A 日版儲值：比較 Energy 數量與 KONAMI 商店回饋'),
    answers: t('If you play the Japanese edition of Prospi A, compare how much Energy the KONAMI Games Store delivers versus the in-app pack for the same budget. Keep store bonuses and Google Play Points separate—and keep in mind this is a Japan-version guide, not a US price list or a guide to KONAMI’s other baseball titles.', '일본판 프로스피A(プロ野球スピリッツA)를 플레이하고 있다면 같은 예산으로 KONAMI Games Store와 인앱 결제에서 각각 에너지(エナジー)를 얼마나 받는지부터 비교해 보는 것이 좋습니다. 상점 추가 혜택과 Google Play 포인트는 별개라는 점을 기억하고, 이 글을 한국판 가격표나 KONAMI의 다른 야구 게임 안내로 혼동하지 않도록 주의해야 합니다.', '如果你玩的是日版《プロ野球スピリッツA》（Prospi A），可以用相同預算比較 KONAMI Games Store 與 App 內購實拿的 Energy（エナジー）數量，並把商店回饋與 Play Points分開考量。這裡整理的是日版參考資訊，並不是台灣版價格表，也不是 KONAMI 其他棒球遊戲的商品說明。'),
    chapters: [chapter(t('Bonus Energy only counts if it fits your real budget', '추가 에너지가 내 예산에 맞는지 먼저 따져 봅니다', '加量 Energy 真的適合你的預算嗎？'), t(
      ['Break down total Energy into paid and bonus amounts, then compare packs around the quantity you actually planned to buy. A huge bundle may show a lower cost per unit, yet still cost you more overall if it nudges you past your original budget.', 'Stick to the Japanese store’s supported account and payment rules. An external KONAMI Games Store receipt is not a Google Play purchase; if you choose to pay in-app instead, Play Points depend on the Play country of the Google account that actually pays.'],
      ['유료 에너지와 보너스 에너지를 구분한 뒤, 애초에 구매하려던 수량과 예산을 중심으로 견주어 보는 편이 좋습니다. 큰 패키지가 개당 단가는 낮아 보이더라도 원래 예산을 넘겨 과소비하게 된다면 실질적인 절약이라고 보기 어렵습니다.', '결제 시에는 일본 상점이 지원하는 계정과 결제 조건을 따라야 합니다. KONAMI 외부 결제는 Google Play 거래에 해당하지 않으며, 인앱으로 결제하는 경우에는 실제로 결제하는 Google 계정의 Play 국가 기준으로 포인트가 계산됩니다.'],
      ['先分清楚付費與加量贈送的 Energy 數量，再照自己原本想買的額度挑包。大包單價看起來雖然比較低，但如果會讓你超過原本的預算，多花出去的錢也不能全部當成省下來。', '另外請留意日版商店支援的帳號與付款方式限制。透過 KONAMI 外部商店拿到的收據不屬於 Google Play 交易；如果改走 App 內結帳，點數則是看實際付款 Google 帳號所在的 Play 地區來計算。']))]
  },
  'pokemon-go': {
    descriptions: t("Compare Pokémon GO PokéCoins, bundles, Reward Road progress, and Google Play Points between the in-game shop and the official Web Store.", "Pokémon GO 인앱 상점과 Web Store의 포켓코인·번들을 비교하고, 리워드 로드와 Google Play Points 적립을 나누어 계산해 봅니다.", "《Pokémon GO》Google Play 與 Web Store 儲值怎麼選？以相同預算比較寶可幣、禮盒、獎勵之路進度以及 Google Play Points。"),
    answers: t('Compare how many PokéCoins each store gives you for the same spend, then weigh only the extra rewards you will genuinely use. Since eligible real-money purchases in both the app and Web Store advance Reward Road, Reward Road is not a Web-only advantage—while Google Play Points apply strictly to eligible Google Play purchases.', '같은 금액으로 실제 손에 들어오는 포켓코인 수량부터 비교한 뒤, 내가 실제로 쓸 만한 추가 보상을 더해 판단하는 편이 좋습니다. 앱 내 상점과 Web Store의 대상 현금 결제 모두 리워드 로드에 반영되므로, 리워드 로드를 웹 전용 장점으로 계산하지 않습니다. Google Play 포인트만 대상 Google Play 구매에 따로 붙습니다.', '先比較相同金額在兩個商店實拿的寶可幣數量，再看附帶的回饋會不會用到。無論是 App 內或 Web Store，符合資格的現金消費都能累積獎勵之路進度，因此獎勵之路不是網頁商店獨有的優勢；而 Google Play 點數則是只有透過 Google Play 適用結帳時才會計算。'),
    chapters: [chapter(t('Value a bundle by the items you actually want', '번들 구성과 GO 패스는 목적에 맞게 나누어 봅니다', '禮盒道具與 GO Pass 分開看用途'), t(
      ['For a straight PokéCoin pack, divide the checkout price by the total coins including any bonus. With item bundles, stop and ask whether you would actually buy the included gear—a big “headline value” padded with items you will not use can hide a better coin deal.', 'As for the October 2026 GO Pass Deluxe, treat it as an optional paid upgrade for a limited-time pass rather than a recurring monthly subscription. Weigh its rewards and deadline on their own merits instead of folding them into pure PokéCoin unit math.'],
      ['순수 포켓코인 상품은 보너스 포함 총수량으로 가격을 나누어 보면 단가 비교가 금방 됩니다. 반면 아이템 번들은 안에 들어 있는 도구를 내가 실제로 쓸지부터 따져 보아야 합니다. 별로 필요 없는 아이템의 표시 가치가 높다고 해서 나에게 더 유리한 상품이 되는 것은 아닙니다.', '2026년 10월 GO 패스 디럭스는 월마다 자동 갱신되는 정기 구독이 아니라 기간제 패스의 선택형 유료 업그레이드입니다. 따라서 보상 목록과 마감 기한은 패스 자체의 가치 판단에 두고, 포켓코인 단가 비교와는 별개로 보는 편이 깔끔합니다.'],
      ['純買寶可幣時，直接拿實付金額除以含加量的總顆數就能比出單價。但如果是買道具組合包，就要先問自己裡面的道具平常會不會用到；不需要的內容就算標價再高，也未必比純寶可幣包划算。', '至於 2026 年 10 月 GO Pass 豪華版，它是限期通行證的付費升級項目，並不是每月自動續訂的月費。把它的獎勵內容與領取期限放進通行證本身的評估裡，和純寶可幣的單價比較分開算才清楚。']))]
  },
  efootball: {
    descriptions: t("Keep Google Play Points, KONAMI eFootball Points, and eFootball Coins straight so you buy or redeem the right currency at checkout.", "eFootball™ 포인트·코인과 Google Play Points의 쓰임새를 구분하고, 필요한 잔액에 맞춰 구매와 교환을 선택해 봅니다.", "分清 eFootball™ 點數、金幣與 Google Play Points 的用途：先看想要的道具需要哪種餘額，再決定要兌換點數還是購買金幣包。"),
    answers: t('If you want eFootball Coins, compare coin packs and your Google Play earn rate; if you want items from KONAMI’s Point Program, use eFootball Points instead. Google Play Points cannot be converted directly into eFootball Points, and spending Coins you already hold does not create a new cash purchase.', '코인이 필요하다면 코인 상품 가격과 Google Play 적립률을 비교하고, eFootball™ 포인트로 아이템을 교환하려면 KONAMI 포인트 프로그램을 이용해야 합니다. Google Play 포인트를 직접 전환할 수 없으며, 이미 보유 중인 코인을 사용하는 것 역시 새로운 현금 결제로 보지 않습니다.', '如果想買 eFootball™ 金幣，可以比較各金幣包與 Google Play 積點率；若是想兌換 eFootball™ 點數商店的道具，則要走 eFootball™ 點數計劃。要特別分清楚 Google Play 點數不能直接轉成 eFootball™點數，而且花掉原本帳號裡的金幣也不算新的現金消費。'),
    chapters: [chapter(t('Keep all three balances in their own lanes', '세 가지 잔액을 나누어 보면 선택이 분명해집니다', '把三種餘額分開看，才知道自己該買什麼'), t(
      ['Think of them as three completely separate wallets: Coins are your in-game currency, eFootball Points are KONAMI program rewards, and Google Play Points come from eligible Google Play purchases. Seeing which balance your target item actually asks for saves you from buying Coins you do not need.', 'Keep expiry rules straight, too: KONAMI’s claimed eFootball Points expire at the end of the month six months after you claim them, which has nothing to do with Google Play Points rules. Also note that v5.0 replaced the old Match Pass with Campaign Hub, so older Match Pass buying guides no longer reflect current in-game packs.'],
      ['코인은 게임 내 재화, eFootball™ 포인트는 KONAMI 프로그램 보상, Google Play 포인트는 Google의 대상 활동 보상입니다. 얻고자 하는 품목이 어느 잔액을 요구하는지부터 파악하면 불필요하게 코인을 먼저 사는 실수를 막을 수 있습니다.', '만료 규칙 역시 서로 다릅니다. 수령한 KONAMI 포인트는 6개월이 지난 해당 월 말에 만료되므로, 기한 안에 교환하는 일과 Google Play 포인트를 쌓는 일은 별개로 관리해야 합니다. 덧붙여 v5.0 업데이트로 기존 매치 패스가 캠페인 허브로 개편되었으니 예전 매치 패스 기준의 구매 조언을 현재 상품으로 여기지 않는 것이 좋습니다.'],
      ['可以把它們想成三個完全互不相通的錢包：eFootball™ 金幣是遊戲內貨幣，eFootball™ 點數是 KONAMI 官方計劃回饋，Google Play 點數則來自 Google 適用消費。先看清楚目標道具收的是哪一種餘額，才不會白買不需要的金幣包。', '有效期限也各有各的規則：已經領取的 KONAMI 點數會在領取六個月後的該月底到期，這和 Google Play Points 的累積與到期沒有關聯。另外，v5.0 改版後活動中心已經取代了舊的比賽通行證，過去針對舊通行證寫的購買建議已不適用於當期商品。']))]
  },
  wutheringwaves: {
    descriptions: t("Compare Wuthering Waves Lunite Subscription 30-day Astrites against the Kuro Games Top-Up Center and US Google Play Points checkout.", "명조 달빛 관측 카드의 30일 별의 소리 수령량과 Kuro Games 공식 충전 센터, 한국 Google Play Points 적립 조건을 함께 비교합니다.", "比較《鳴潮》月相觀測卡 30 天星聲、庫洛官方儲值中心與台灣 Google Play Points 的回饋計算方式。"),
    titles: t('Wuthering Waves Lunite Subscription: Top-Up Center vs Google Play Points', '명조: 워더링 웨이브 달빛 관측 카드 vs 공식 충전 센터와 Play Points', '鳴潮月相觀測卡：官方儲值中心與 Google Play Points 比較'),
    intros: t('Before buying Lunites or renewing your Lunite Subscription in Wuthering Waves, separate what you get for daily logins from what earns Google Play Points. Official Kuro Games Top-Up Center checkouts sit outside Google Play billing.', '명조에서 달빛 관측 카드나 달빛을 충전할 때는 30일 누적 보상과 결제 경로별 포인트 혜택을 나누어 보는 것이 좋습니다. Kuro Games 공식 충전 센터는 편리한 브라우저 상점이지만 Google Play Points는 적립되지 않습니다.', '在《鳴潮》購買月相觀測卡或直接儲值月相前，先把 30 天慢慢領的星聲與不同通路的回饋分開來看。庫洛遊戲官方儲值中心雖然支援瀏覽器結帳，但不會計入 Google Play Points。'),
    answers: t('Pick the Lunite Subscription when you log in daily ahead of upcoming Resonator banners: it delivers 300 Lunites right away plus 90 Astrites each day for 30 days. Count only the Astrites collectible before your current banner ends, and use Android Google Play checkout whenever you want US Google Play Points or promotional multipliers.', '매일 꾸준히 접속해 다가오는 공명자 픽업을 준비한다면 달빛 관측 카드부터 확인하는 편이 유리합니다. 구매 시 달빛 300개에 30일 로그인 시 매일 별의 소리 90개를 받을 수 있습니다. 다만 이번 픽업 마감 전까지 실제로 받을 수량만 계산에 넣고, Google Play Points 적립이나 잔액 소진이 목적이라면 Android Google Play 결제를 선택해야 합니다.', '如果平常會固定登入、準備迎接接下來的共鳴者卡池，可以先比較月相觀測卡：購買立得 300 月相，之後 30 天每日登入可領取 90 星聲。如果目標卡池快結束了，就只算截止前領得到的數量；想吃台灣 Google Play Points 加倍活動或使用 Play 餘額折抵時，記得從 Android Google Play 結帳。'),
    chapters: [chapter(t('Daily Astrites vs. instant Lunite bundles', '일일 별의 소리와 즉시 달빛 수량의 계산 기준', '每日領取星聲與即時月相該怎麼分開算'), t(
      ['Ten daily logins yield 900 Astrites and all thirty logins reach 2,700, separate from the 300 Lunites received at purchase. Missed login days are not saved retroactively inside a 30-day cycle, so plan around days you actually play.', 'When choosing between the Kuro Games Top-Up Center and Google Play checkout, line up any current web-store extras against your live US Google Play earn rate and remaining gift card balance instead of guessing.'],
      ['10일 로그인 시 일일 별의 소리 900개, 30일을 모두 채우면 2,700개가 쌓이며 구매 시 즉시 받는 달빛 300개와는 별도로 구분해 봅니다. 미접속일 보상은 누적되지 않으므로 실제 플레이 일정에 맞춰 계산하세요.', 'Kuro Games 공식 충전 센터를 이용할지 한국 Google Play로 결제할지 고민될 때는, 현재 웹 상점 혜택과 내 Google 계정의 Play Points 적립률·할인 잔액을 나란히 두고 실부담을 비교하는 것이 정확합니다.'],
      ['實際登入 10 天能拿到 900 每日星聲，領滿 30 天則是 2,700，不包含購買當下先拿到的 300 月相。沒登入那天不會事後補領，照平常遊玩天數估算最接近實際狀況。', '在比較庫洛官方儲值中心與台灣 Google Play 時，建議先核對網頁商店當期方案，再與自己 Google 帳號目前的積點率、活動加倍或折抵優惠並列比較。']))]
  },
  shadowversewb: {
    descriptions: t("Compare Cygames WebStore and Google Play for Shadowverse: Worlds Beyond Crystals and Premium Battle Pass unlocks with US Play Points.", "섀도우버스: 월즈 비욘드 크리스탈 구매 시 Cygames WebStore와 한국 Google Play 결제를 비교하고 프리미엄 패스·Play Points 조건을 정리합니다.", "比較《闇影詩章：凌越世界》在 Cygames WebStore 與台灣 Google Play 購買水晶與高級通行證時的差異與點數規則。"),
    titles: t('Shadowverse: Worlds Beyond: Cygames WebStore vs Google Play Points', '섀도우버스: 월즈 비욘드 WebStore vs Google Play·프리미엄 패스', '闇影詩章：凌越世界 Cygames WebStore vs Google Play 與通行證'),
    intros: t('Choosing between Cygames WebStore and Google Play for Shadowverse: Worlds Beyond comes down to bonus Crystal bundles versus Google Play Points boosts and Play balance.', '섀도우버스: 월즈 비욘드에서 크리스탈이나 한정 세트를 살 때는 공식 Cygames WebStore의 추가 구성과 Google Play의 포인트·결제 혜택을 나누어 비교하는 편이 좋습니다.', '在《闇影詩章：凌越世界》補充水晶或挑限定組合時，主要取捨在於官方 Cygames WebStore 的額外數量與台灣 Google Play Points 積點或餘額折扣。'),
    answers: t('Check the Cygames WebStore first when your account is linked via Cygames ID and web-exclusive Crystal bonuses beat an unboosted app purchase. Switch to Google Play checkout during active Play Points multipliers, when spending discounted Play gift balance, and keep in mind unlocking the Premium Pass with Crystals you already own does not generate new points.', 'Cygames ID 연동이 되어 있고 WebStore 한정 번들이나 보너스 크리스탈 수량이 더 많다면 공식 Cygames WebStore부터 살펴보는 편이 유리합니다. 반대로 Google Play Points 배율 이벤트 기간이거나 할인 구매한 Play 잔액을 쓸 때는 Android Google Play 결제가 알뜰하며, 이미 보유한 크리스탈로 프리미엄 패스를 여는 것은 새 결제에 포함되지 않습니다.', '已經完成 Cygames ID 綁定且遇到 WebStore 限定禮包或額外水晶較多時，可以先比對 Cygames WebStore；若正逢 Google Play Points 倍率活動或手邊有折抵優惠，走台灣 Google Play 結帳會更順手。要注意的是，消耗既有的水晶解鎖高級通行證並不會額外累積點數。'),
    chapters: [chapter(t('Crystals bought vs. Crystals spent on the Premium Pass', '크리스탈 결제와 프리미엄 패스 해금의 구분', '購買水晶與花水晶開通高級通行證是兩件事'), t(
      ['Season Premium Passes are unlocked using Crystals already sitting in your balance. Only the cash transaction where you buy Crystals or bundles on Google Play earns Play Points—never the step where you spend them inside the Battle Pass menu.', 'Link your exact playing profile inside Cygames ID before checking out on the official WebStore so items reach the right account on the first try.'],
      ['시즌 프리미엄 패스는 게임 안에 있는 크리스탈을 소비해 해금하는 방식입니다. 따라서 패스를 여는 순간이 아니라 Google Play로 크리스탈을 새로 구매하는 결제에만 Play Points가 적용됩니다.', '공식 Cygames WebStore를 처음 쓸 때는 본 계정의 게임 ID와 올바른 Cygames ID가 연결되어 있는지 먼저 확인한 뒤 결제하세요.'],
      ['賽季高級通行證是在遊戲內使用既有水晶開通，所以真正會產生 Play Points 的時間點是你「透過 Google Play 刷卡買水晶或禮包」的那一刻，而不是花水晶解鎖通行證的當下。', '使用官方 Cygames WebStore 前，務必先在遊戲設定核對綁定的 Cygames ID 是否與主力帳號一致。']))]
  },
  mementomori: {
    descriptions: t("Compare MementoMori Monthly Boost vs auto-renewing Covenant Privilege and clarify why the official Web Store is Japan-only when estimating Play Points.", "메멘토 모리 월간 부스트와 정기 구독형 맹약 특권의 차이를 비교하고, 일본 전용 공식 Web 스토어와 한국 Google Play Points 기준을 정리합니다.", "比較《MementoMori》每月強化組合包與自動續訂的盟約特權差異，並說明日本限定官方 Web 商店與台灣 Google Play Points 規定。"),
    titles: t('MementoMori Monthly Boost vs Covenant Privilege & Play Points', '메멘토 모리 월간 부스트 vs 맹약 특권과 Google Play Points 비교', 'MementoMori 每月強化組合包 vs 盟約特權與 Play Points'),
    intros: t('Monthly Boost and Covenant Privilege look similar on a 30-day calendar, yet they follow completely different billing, world, and VIP rules—and Bank of Innovation’s Web Store is limited to Japan.', '메멘토 모리의 월간 부스트와 맹약 특권은 비슷한 혜택 상품처럼 보이지만 갱신 방식, 적용 월드, VIP 경험치 반영 여부가 다릅니다. 공식 Web 스토어 역시 일본 국내 전용입니다.', '《MementoMori》裡的「每月強化組合包」與「盟約特權」雖然都常被拿來當月卡比較，但續訂方式、適用伺服器世界與 VIP 經驗規定完全不同，官方 Web 商店也限日本國內提供。'),
    answers: t('Use Monthly Boost when you want a one-off 30-day diamond and auto-battle bonus pack tied to your selected world, and pick Covenant Privilege on Google Play only if you specifically want convenience perks and accept auto-renewal with no VIP EXP credit. Do not count Japan-only Web Store crystal offers on global accounts; estimate Play Points strictly on your local Android checkout.', '월드별로 적용되는 30일 단발성 다이아·방치 성장 보너스가 목적이라면 월간 부스트를, 일일 편의 기능 구독이 필요하다면 자동 갱신과 VIP 경험치 미반영 조건을 확인한 뒤 Android에서 맹약 특권을 선택하세요. 공식 Web 스토어는 일본 국내 전용이므로 한국 계정은 Google Play 인앱 결제 금액과 적립률을 기준으로 계산하는 편이 정확합니다.', '想要購買單次生效 30 天、附帶鑽石與放置經驗加成的玩家可先看「每月強化組合包」（依購買所在的世界獨立生效）；「盟約特權」則屬於會自動續訂且不計入 VIP 經驗值的商店訂閱方案。由於官方 Web 商店限日本地區使用，台灣玩家計算回饋時請直接以台灣 Google Play 結帳實付台幣為準。'),
    chapters: [chapter(t('World lock, unclaimed gifts, and Web Store geography', '월드 적용 범위·선물함 지급과 일본 Web 스토어 안내', '世界生效範圍、補領機制與日本 Web 商店地區限制'), t(
      ['Per MementoMori support, Monthly Boost activates only in the world where you purchase it, and the previous day’s unclaimed daily rewards are delivered to Presents. Covenant subscriptions auto-renew via Google Play until canceled at least 24 hours ahead.', 'Remember that webstore.mememori-game.com and the BOI edition are designated Japan-only services—if you play US or Global clients on Android, Google Play checkout is your direct route for both passes and Play Points.'],
      ['메멘토 모리 공식 고객지원 기준 월간 부스트는 구매한 월드에만 적용되며, 전날 미수령 일일 보상은 선물함으로 지급됩니다. 반면 맹약 특권은 전 월드 공통이나 만료 24시간 전까지 직접 해지하지 않으면 자동 갱신됩니다.', '공식 Web 스토어와 BOI 버전은 일본 국내 전용으로 안내되므로, 한국 Google Play 앱에서 결제할 때는 앱 내 원화 결제 금액을 그대로 계산기에 넣어 비교하세요.'],
      ['依《MementoMori》官方客服說明，每月強化組合包僅在購買當時的遊戲世界生效，前一天忘記領的獎勵會寄到禮物箱；盟約特權雖跨世界通用，但須於到期前 24 小時在 Google Play 訂閱管理手動取消才不會續扣。', '另外官方 Web 商店與 BOI 版本明確限定日本國內服務，台灣繁中帳號應以 Google Play 商店實付金額對照台灣帳號的活動積點率。']))]
  },
  reverse1999: {
    descriptions: t("Plan Reverse: 1999 Roaring Month daily Clear Drops vs banner deadlines and keep external Top-Up portals separate from Google Play Points.", "리버스: 1999 포효의 달과 순수의 빗방울 활용법을 픽업 일정에 맞춰 계산하고, 외부 웹 충전소와 한국 Google Play Points 기준을 분리합니다.", "試算《重返未來：1999》咆哮的一月每日純雨滴、粹雨滴用途與卡池截止日，並區分代理網頁儲值中心與台灣 Google Play Points。"),
    titles: t('Reverse: 1999 Roaring Month & Crystal Drops: Google Play Points Plan', '리버스: 1999 포효의 달·순수의 빗방울과 Google Play Points 전략', '重返未來：1999 咆哮的一月、粹雨滴與 Google Play Points 比較'),
    intros: t('Reverse: 1999 separates premium Crystal Drops from summoning Clear Drops while distributing Roaring Month over 30 days—and regional web top-ups do not earn Google Play Points.', '리버스: 1999는 유료 재화인 순수의 빗방울과 소환용 순결의 빗방울 용도가 나뉘어 있고 포효의 달 보상도 30일간 나뉘어 들어옵니다. 공식 웹 충전은 Play Points와 분리해 보아야 합니다.', '《重返未來：1999》把付費取得的粹雨滴與抽卡用純雨滴分開計算，而咆哮的一月也是分 30 天逐步發放；另外各地代理官方網頁儲值都不會計入 Google Play Points。'),
    answers: t('Start with Roaring Month when you log in daily for upcoming versions: you receive 300 Crystal Drops right away plus 90 Clear Drops per login day for 30 days. Count only drops arriving before a closing summon banner ends, hold Crystal Drops for outfits or level packs first, and check out through Android Google Play or Play Games PC whenever you want Google Play Points.', '다음 버전이나 픽업까지 날짜 여유가 있고 매일 접속한다면 포효의 달부터 챙기는 편이 효율적입니다. 구매 시 순수의 빗방울 300개에 더해 30일간 로그인 시 매일 순결의 빗방울 90개와 캔디를 받을 수 있습니다. 마감 직전 소환에는 종료 전까지 수령할 분량만 넣고, Google Play Points 적립이 필요하면 공식 웹 충전소가 아닌 Android 또는 PC Play Games 결제를 선택하세요.', '距離下次徵集還有時間且會固定登入時，可以先看「咆哮的一月」：立得 300 粹雨滴並於 30 天內每日贈送 90 純雨滴與苦目糖果。面對快結束的卡池時，只算截止前拿得到的份額，粹雨滴也建議保留給衣著或成長禮包；想累積台灣 Play Points 則要從 Android 或 PC 版 Google Play 遊戲結帳。'),
    chapters: [chapter(t('Banner deadline math & publisher portal rules', '픽업 종료일 역산과 서버별 공식 웹 충전 주의점', '抽卡截止日回推與各區代理網頁儲值規定'), t(
      ['If a target banner finishes in six days, Roaring Month supplies 300 Crystal Drops immediately plus 540 Clear Drops over those six days (840 total for that banner), leaving the later 24 days as savings for future banners. Also keep expiration dates in mind on daily stamina candy.', 'Regional versions operate under different portals (such as Bluepoch Global, Haoplay Korea, and Mover Games Taiwan). Compare live Android shop pricing for your exact server and do not count web Top-Up Center payments toward Google Play Points.'],
      ['예를 들어 목표 소환 종료가 6일 남았다면 이번 천장 계산에는 즉시 받는 300개와 6일 치 540개를 합친 840개만 반영하고 나머지 기간 분은 다음 픽업 저축으로 두는 편이 안전합니다. 함께 받는 캔디 아이템은 사용 기한 내 소모하세요.', '글로벌판(Bluepoch)·한국판(Haoplay)·대만판(Mover Games)은 운영사와 결제 포털이 각각 다릅니다. 반드시 본인이 이용 중인 한국판 Android 인앱 결제 금액과 Play Points 배율을 기준으로 비교하세요.'],
      ['假設目標池只剩六天結束，咆哮的一月當期可算進來的只有立即入帳的 300 粹雨滴加上六天份 540 純雨滴（合計 840），剩下天數要留給下一池。同時每日附贈的苦目糖果也有使用期限，記得適時領用。', '全球版、韓服與台灣 Mover Games 代理版的官方儲值入口各自獨立。估算點數時請以自己台灣帳號在 Google Play 結帳頁面看到的實際台幣價格與當期積點率為準。']))]
  }
};

// 開封数を購入判断へ結び付ける。価格はAndroidの現地表示を使う。
EDITORIAL.pokepoke.answers = t(
  'If you want an extra pack every day, starting with the 14-day Premium Pass trial is an easy way to test it. Based on the Google Play overview of one extra daily pack, 10 days of active play adds 10 extra openings and a full 30 days adds 30. Keep the subscription only if those openings and the current premium missions feel worth the monthly price to you.',
  '매일 팩을 한 번 더 열어 보고 싶다면 먼저 14일 프리미엄 패스 체험부터 시작해 볼 만합니다. Google Play 상품 소개 기준으로 하루에 1팩을 추가로 열 수 있어, 10일 이용하면 10팩, 30일을 채우면 30팩이 됩니다. 이번 달 미션과 실제 이용 일수를 월 요금에 견주어 보고, 계속 유지할지 결정하면 됩니다.',
  '如果想每天多開一包卡包，可以先從 14 天的特級護照免費試用開始體驗。依 Google Play 介紹的每日追加 1 包計算，實際使用 10 天能多開 10 包、用滿 30 天則是 30 包；把這期任務內容、實際開包天數與月費一起比較，就能決定到期後要不要續訂。');
EDITORIAL.pokepoke.descriptions = t(
  'Compare Pokémon TCG Pocket’s Premium Pass 14-day trial and monthly renewal, and estimate Google Play Points on eligible Android purchases.',
  '포켓몬 카드 게임 Pocket 프리미엄 패스의 14일 무료 체험과 추가 개봉·해지 조건을 정리하고, Google Play Points 적립 기준도 함께 살펴봅니다.',
  '比較 Pokémon TCG Pocket 特級護照的每日追加開包、14 天免費試用與取消方式，並計算適用 Google Play Points 的實際消費。');
EDITORIAL.pokepoke.chapters.unshift(chapter(t('How many extra packs will you actually open?', '이번 달에 추가 팩을 몇 개 열 수 있을까?', '這個月實際能多開幾包？'), t(
  ['Because the pass adds one extra pack per day, your real return depends on how consistently you open packs—10 active days means 10 extra openings, rather than a stack of packs handed out on day one. If you only care about pack pulls, divide the Android monthly price by the extra packs you expect to open, and treat any mission cosmetics or promo cards as a separate bonus.', 'That extra daily pack description comes from Google Play’s overview, while the in-game Premium Pass screen shows the exact perks live for your account. Look at that screen before planning your month, and remember to claim mission rewards before their individual timers run out.'],
  ['추가 개방 혜택은 가입하자마자 팩을 한꺼번에 몰아주는 방식이 아니라 하루에 1팩씩 열리는 구조입니다. 따라서 한 달 동안 실제로 얼마나 접속해 여느냐에 따라 체감 가치가 달라집니다. 순수하게 팩 개봉만 따진다면 Android에 표시된 월 요금을 예상 개봉 횟수로 나누어 보고, 프리미엄 미션 보상은 별도의 덤으로 계산하는 편이 정확합니다.', '하루 추가 1팩 안내는 Google Play 상품 소개에 바탕을 둔 내용입니다. 내 계정에 적용되는 세부 혜택은 게임 내 프리미엄 패스 화면을 기준으로 살피고, 미션 보상은 각각의 종료일이 지나기 전에 직접 수령하는 것이 좋습니다.'],
  ['每天追加 1 包的意思是依遊玩天數逐日提供，而不是訂閱當下一次發完。如果只想單純比較抽包效益，可以用 Android 顯示的月費除以預計多開的包數，再把特級任務送出的周邊或特典卡另外估算。', '每日追加開包的說明來自 Google Play 商品介紹，實際規劃時仍以遊戲內「特級護照」頁面的當期項目為準。別忘了特級任務都有各自的領取期限，解完後要記得手動領取。'])));

const FAQ = {
  umamusume: t(['Should I count all later pack rewards for a banner ending tomorrow?', 'No—only count what arrives before that banner closes. Later Carats are still great for your next target, but they cannot cover tomorrow’s shortfall.'], ['먼슬리 우마의 로그인 쥬얼을 하루 놓치면 바로 사라지나요?', '그렇지 않습니다. 카카오게임즈 FAQ에 따르면 미수령 무료 쥬얼은 다음 로그인 때 한꺼번에 지급됩니다.'], ['每日寶石包可以套用日本版月費方案（Umasuku）的特典嗎？', '不行，兩者屬於不同地區版本的商品，請以繁中版客戶端內的商品明細為準。']),
  pad: t(['Where do I find the current Android P&D Pass price?', 'Open Shop → P&D PASS inside the US Android app. The publisher FAQ cites US$8.99 as its published rate, while your checkout screen shows the exact local amount you will pay.'], ['북미판 무료 체험 조건을 한국판에도 적용할 수 있나요?', '그렇지 않습니다. 북미 FAQ의 1주 무료 체험은 북미판 전용 조건이므로, 한국 퍼드패스는 한국 구매 화면에 나오는 안내를 기준으로 삼아야 합니다.'], ['美版的試用條件能直接套用到香港／台灣版嗎？', '不行。目前尚未確認香港／台灣服務的本地通行證條款，不能直接拿美版條件來代替。']),
  proseka: t(['Are Colorful+ and MYSEKAI Mission Pass the same subscription?', 'No. Colorful+ centers on Crystals and tier perks, whereas the MYSEKAI passes focus on separate MYSEKAI items and progression goals.'], ['미션 패스를 사면 목록에 있는 보상을 전부 바로 받나요?', '그렇지 않습니다. 패스 구매 자체와 미션 진행도는 별개이므로, 이번 달 안에 실제로 달성해서 수령할 수 있는 보상을 기준으로 비교하는 편이 좋습니다.'], ['世界通行證可以只靠能拿到的水晶數量來衡量划算嗎？', '不太適合。建議先看自己會不會用到當中的家具、工具與任務獎勵，再與純水晶類商品分開比較。']),
  hbr: t(['Should I pick Premium just because it includes more?', 'Only if you will actually use those extra perks. Compare the live Light and Premium offers against your real play schedule and budget.'], ['혜택 수가 많으니 무조건 프리미엄 패스가 더 유리할까요?', '그렇지 않습니다. 추가되는 혜택을 실제로 써먹을 때 비로소 가치가 생기므로, 내 플레이 일정과 예산에 비추어 라이트 패스와 차분히 비교해 보는 편이 좋습니다.'], ['在 WEBSHOP 累積的點數會同時變成 Play Points 嗎？', '不會。官方 WEBSHOP 與 Google Play 分開結帳，各自走不同的回饋制度，點數不會同時累積。'])
};

const EXTRA_FAQ = {
  fgo: t(
    [
      ['Do Google Play Points apply when using free or paid Saint Quartz I already own?', 'No. Play Points are earned on eligible real-money Google Play purchases at checkout—spending Saint Quartz already in your account does not generate additional points.'],
      ['How should I estimate Play Points for FGO bundles?', 'Enter the pre-tax checkout price in US dollars and the live earn rate shown on your paying Google Account into the FGO Play Points calculator before buying.']
    ],
    [
      ['이미 보유한 성정석이나 호부를 사용할 때도 Play Points가 적립되나요?', '아니요. Play Points는 Google Play에서 실제로 적격 결제를 할 때만 적립되며, 게임 안에 이미 보유한 성정석이나 호부를 소모해도 추가 포인트는 쌓이지 않습니다.'],
      ['FGO 결제 전 적립 포인트는 어떻게 계산하는 게 좋나요?', '결제할 Google 계정의 한국 Play 적립률(기본 1,000원 기준)과 세전 원화 결제 금액을 기준으로 FGO 계산기에서 미리 확인해 보세요.']
    ],
    [
      ['花掉帳號裡原有的聖晶石或呼符時，還會累積 Play Points 嗎？', '不會。Play Points 只計算通過 Google Play 完成的適用現金消費，使用遊戲內既有的聖晶石或呼符不會額外產生點數。'],
      ['課金前該如何試算 FGO 可獲得的 Play Points？', '先確認結帳 Google 帳號的台灣 Play 積點率（基準為每 NT$30，不含稅）與當下實付金額，再放入 FGO 計算機試算最準確。']
    ]
  ),
  genshin: t(
    [
      ['Are missed Welkin Moon daily Primogems refunded on a later day?', 'No. Once you miss a login day during the active 30-day window, that day’s 90 daily Primogems cannot be claimed retroactively.'],
      ['How do I check Google Play Points before buying Genesis Crystals or Welkin?', 'Verify that Google Play processes your checkout directly and check the live point rate shown on the Android confirmation dialog before paying.']
    ],
    [
      ['공월 축복 기간 중 접속하지 못한 날의 원석 90개는 나중에 받을 수 있나요?', '아니요. 공월 축복의 일일 원석 90개는 해당 날짜에 로그인해 수령하지 않으면 소멸되며 다음 날 소급 지급되지 않습니다.'],
      ['결제 전 Google Play Points 적립 조건은 어디서 확인하나요?', 'Android 기기 내 Google Play 결제 확인 화면에 표시되는 최종 적립률과 결제할 Google 계정의 국가 설정을 확인하면 됩니다.']
    ],
    [
      ['空月祝福漏領那一天的 90 原石之後可以補領嗎？', '不行。只要在生效的 30 天內有哪一天沒有登入領取，當天的 90 原石就不會補發，規劃預算時建議按實際登入天數計算。'],
      ['購買創世結晶或空月祝福前，怎麼確認這次有幾倍 Play Points？', '實際點擊購買並停在 Android Google Play 結帳確認視窗時，畫面會顯示這筆訂單採用的最終積點率與實付金額。']
    ]
  ),
  monst: t(
    [
      ['Does spending Orbs already in my box earn Play Points?', 'No. Play Points depend on eligible cash checkouts through Google Play, not on spending in-game Orbs or tickets you already own.'],
      ['Can an English-language account get US Google Play Points rates on the JP Monster Strike app?', 'Your Google Play Points earn rate always depends on the Play country of the paying Google Account, not on the language of a guide or game menu.']
    ],
    [
      ['몬스터 스트라이크 앱에서 이미 보유한 오브를 쓰면 포인트가 쌓이나요?', '아니요. 이미 계정 안에 있는 오브를 소모하는 것은 신규 현금 결제가 아니므로 Google Play Points가 적립되지 않습니다.'],
      ['한국 계정이 아니라 일본 Google 계정으로 결제하면 어떻게 되나요?', 'Play Points 적립 기준과 등급 조건은 실제로 결제하는 Google 계정의 Play 국가 설정(예: 일본 엔화 vs 한국 원화)을 그대로 따릅니다.']
    ],
    [
      ['在《怪物彈珠》花掉原本持有的寶珠或使用 APK 版會累積 Play Points 嗎？', '不會。使用既有的寶珠不是新的消費，且透過官方網站 APK 或外部商店購買的項目也不經由 Google Play 計點，只有台灣 Google Play 適用內購才會產生點數。'],
      ['《怪物彈珠》會員跟網路商店寶珠包怎麼一起規劃預算？', '先比較會員本地特典是否符合每週遊玩頻率，再拿剩餘預算比對同金額下 App 內購與官方網路商店的實拿寶珠數量與各自點數。']
    ]
  ),
  starrail: t(
    [
      ['Does buying Express Supply Pass via Google Play earn Points on the same rules as Oneiric Shards?', 'Yes. When billed directly through your eligible Google Play Account on Android, both the pass and direct shard packs follow that account’s live earn rate on the pre-tax USD checkout total.'],
      ['Do missed daily Stellar Jades carry over if I skip a day?', 'No. You receive the 300 Oneiric Shards upfront, while each daily 90 Stellar Jades is forfeited on any day you do not log in during the 30-day term.']
    ],
    [
      ['열차 보급 허가증도 오래된 꿈 트럭 결제처럼 Play Points가 적립되나요?', '네. Android에서 한국 Google Play 결제로 직접 승인되는 적격 상품이라면, 동일한 계정의 등급·적립률 기준(세전 원화 기준)으로 적립됩니다.'],
      ['로그인하지 못한 날의 일일 성옥 90개는 누적되나요?', '아니요. 구매 당일 받는 오래된 꿈 300개 외에 매일 주어지는 성옥 90개는 미접속 시 복구되지 않으므로 실제 플레이 일수로 계산해야 합니다.']
    ],
    [
      ['買列車補給憑證也能跟單筆儲值古老夢華一樣拿 Play Points 嗎？', '可以。只要透過台灣 Android 的 Google Play 結帳付款，兩者都依同一支 Google 帳號的等級與最終積點率計算（以未稅實付金額為準）。'],
      ['如果中途有幾天沒登入，補給憑證的每日 90 星瓊會累積保留嗎？', '不會。購買當下先給 300 古老夢華，其餘每日 90 星瓊漏領即作廢，建議依這 30 天實際能上線的天數估算。']
    ]
  ),
  zzz: t(
    [
      ['Are missed Polychromes from Inter-Knot Membership compensated on the next login?', 'No. Daily 90-Polychrome rewards are granted only on days you log in while the 30-day membership is active.'],
      ['Can I split Inter-Knot Membership renewal with my existing Google Play balance?', 'Only if your Android Google Play subscription checkout offers Google Play balance as a supported payment method for your account and region.']
    ],
    [
      ['로프넷 회원 기간 중 하루 접속을 빼먹으면 폴리크롬 90개가 밀려서 지급되나요?', '아니요. 구매 시 지급되는 모노크롬 300개를 제외한 일일 폴리크롬 90개는 접속한 날에만 받을 수 있으며 미접속분은 소급되지 않습니다.'],
      ['로프넷 회원 결제 시 Google Play 적립 포인트는 어디서 확인하나요?', 'Android의 Google Play 결제창에서 실제 청구 원화 금액과 최종 적립률을 확인한 뒤, 젠레스 존 제로 계산기에 넣어 보면 정확합니다.']
    ],
    [
      ['絕區零繩網會員少領幾天的 90 菲林之後會補發嗎？', '不會。30 天效期內的每日 90 菲林僅於當日登入時發放，沒上線就不會補發；購買當下的 300 菲林底片則不受登入天數影響。'],
      ['用遊戲內計算機估算繩網會員或直接儲值時該輸入哪個數字？', '請輸入 Google Play 結帳確認頁顯示的實際 NT$ 金額，以及該筆交易適用的最終積點率，不要把跨平台或官網商店收據算入。']
    ]
  ),
  umamusume: t(
    [
      ['Can I earn Google Play Points on the PC or external web shop versions of Umamusume?', 'No. Play Points accrue strictly on eligible Google Play checkouts; purchases processed on PC storefronts or third-party billing portals follow their own rules.'],
      ['How can I factor the Daily Carat Pack into my Google Play Points budget?', 'Add the exact US dollar checkout price on Android Google Play and check your active point multiplier before confirming the pack.']
    ],
    [
      ['PC 클라이언트나 외부 결제 경로에서 구매해도 Play Points가 적립되나요?', '아니요. Google Play Points는 Android Google Play 결제 시스템을 통해 승인된 적격 구매에만 적립됩니다.'],
      ['먼슬리 우마와 일반 쥬얼 팩을 함께 비교할 때 기준은 무엇인가요?', '목표 가챠 종료 전까지 손에 들어오는 유료·무료 쥬얼 합계를 먼저 맞추고, Google Play 결제창의 원화 가격과 적립률로 최종 체감 비용을 비교하세요.']
    ],
    [
      ['透過官方儲值渠道或非 Google Play 平台買《賽馬娘》商品也有 Play Points 嗎？', '沒有。只有透過 Android 上的 Google Play 完成結帳的適用消費才會產生 Play Points，外部付款管道不列入計算。'],
      ['怎麼拿「賽馬娘訂閱」（原每日寶石包）與單次寶石包來比較卡池預算？', '先把購買當下拿到的 500 付費寶石與目標卡池截止前能領完的每日免費寶石算進來，再用結帳畫面的新台幣金額搭配 Play Points 試算實際還差多少抽數與點數。']
    ]
  ),
  proseka: t(
    [
      ['Does buying Colorful+ or MYSEKAI passes via an external web store earn Play Points?', 'No. Only eligible transactions billed directly by Google Play qualify for Google Play Points.'],
      ['What should I check before a Colorful+ first-month discount renews?', 'Review your Google Play Subscriptions screen at least 24 hours before renewal because second-month billing switches to standard non-promotional pricing.']
    ],
    [
      ['웹 상점이나 외부 결제 수단으로 결제해도 Play Points가 쌓이나요?', '아니요. Google Play 결제 시스템을 거치지 않는 외부 스토어 결제는 Play Points 적립 대상이 아닙니다.'],
      ['컬러풀 패스 해지나 첫 달 할인 종료는 어디서 관리하나요?', 'Google Play 스토어의 프로필 → 결제 및 정기 결제 → 정기 결제에서 갱신일과 해지 시점을 미리 확인하고 24시간 전까지 변경할 수 있습니다.']
    ],
    [
      ['從遊戲官方網頁商店或其他平台購買《世界計畫》商品會有 Play Points 嗎？', '沒有。必須透過 Android 上的 Google Play 進行結帳，才會計入你的 Google Play Points 餘額與年度等級進度。'],
      ['比較世界通行證與純水晶商品前，該先看哪一項資訊？', '先在遊戲內看清楚當期任務剩餘天數與自己實際拿得到的獎勵，不要把英語版或日版的限時方案內容直接套進繁中版。']
    ]
  ),
  pokepoke: t(
    [
      ['Do Premium Pass monthly renewals via Google Play earn Play Points?', 'Yes, eligible paid renewals billed through Google Play on Android count toward your Play Points balance and tier progress, while the free trial charge of $0 does not.'],
      ['Will uninstalling Pokémon TCG Pocket cancel my Premium Pass?', 'No. You must cancel inside Google Play → Payments & subscriptions → Subscriptions at least 24 hours before the trial or billing cycle ends.']
    ],
    [
      ['프리미엄 패스 14일 무료 체험 중에도 Play Points가 적립되나요?', '무료 체험 기간은 실제 결제 금액이 0원이므로 포인트가 쌓이지 않으며, 유료 정기 결제가 Google Play에서 정상 청구된 이후부터 적립 기준에 반영됩니다.'],
      ['앱을 삭제하면 프리미엄 패스 정기 결제도 자동으로 해지되나요?', '아니요. 앱 삭제만으로는 해지되지 않으므로 Google Play의 정기 결제 관리 메뉴에서 갱신 24시간 전까지 직접 구독 취소를 완료해야 합니다.']
    ],
    [
      ['《Pokémon TCG Pocket》特級護照 14 天免費試用期會累積 Play Points 嗎？', '不會。免費試用期間實付金額為 0，待到期後實際透過 Google Play 扣款續訂月費時，該筆實付金額才會依積點率計算點數。'],
      ['把遊戲 App 刪掉就能取消特級護照續訂嗎？', '不行。請務必於扣款前至少 24 小時，到 Google Play 商店「付款與訂閱」→「訂閱」中操作取消訂閱，取消後當期天數仍可使用。']
    ]
  ),
  pad: t(
    [
      ['Does Google Play billing cover P&D Pass renewals in the US?', 'Yes. Paid renewals processed through Google Play on Android count toward your US Play Points earn rate, while spending in-game Magic Stones already held does not.'],
      ['Does canceling P&D Pass remove rewards I already claimed?', 'No. Canceling stops the next renewal charge while letting you keep your active pass perks until the end of the current billing cycle.']
    ],
    [
      ['유료 퍼드패스 결제와 이미 가진 마법석 사용 중 어느 쪽이 포인트 대상인가요?', 'Google Play에서 현금·적격 수단으로 결제하는 유료 퍼드패스와 마법석 팩만 적립 대상이며, 보유 중인 마법석을 소비하는 행동은 적립되지 않습니다.'],
      ['퍼드패스를 해지하면 이미 받은 보상이나 전용 던전 기록이 사라지나요?', '아니요. 다음 자동 갱신만 중단되며 이미 수령한 보상과 현재 결제 기간 만료 전까지의 혜택은 그대로 유지됩니다.']
    ],
    [
      ['比較《龍族拼圖》魔法石或通行證方案時，消耗手上的魔法石會集點嗎？', '不會。只有透過 Google Play 實際結帳的消費才會累積 Play Points；花用帳號裡原有的魔法石或免費送的石頭不會產生點數。'],
      ['試算魔法石課金時需要注意哪個價格基準？', '請以自己 Android 裝置於 Google Play 結帳視窗實際顯示的 NT$ 金額與當期積點率為準，不要拿日版 ¥980 或美版美元定價換算。']
    ]
  ),
  arknights: t(
    [
      ['Can I use Play Points when paying for Arknights through an external portal?', 'No. Google Play Points only accumulate on eligible purchases billed inside Google Play checkout, not third-party portals.'],
      ['Why separate Monthly Card daily payouts from Originite Prime packs before a Limited banner?', 'Monthly Card rewards spread across 30 days, so late login rewards arriving after a Limited Headhunting banner ends cannot cover pulls needed before it closes.']
    ],
    [
      ['공식 외부 결제나 다른 플랫폼에서 사도 Google Play Points가 쌓이나요?', '아니요. Android의 Google Play 결제창을 통해 처리된 적격 구매에만 Play Points가 적용됩니다.'],
      ['한정 헤드헌팅 직전에는 왜 월정액과 오리지늄 팩을 따로 계산해야 하나요?', '월정액은 매일 나누어 지급되므로, 한정 배너 종료일 이후에 들어오는 후반부 보상은 이번 배너 천장 계산에 넣을 수 없기 때문입니다.']
    ],
    [
      ['《明日方舟》繁中版月卡跟單買源石在 Play Points 上計算方式相同嗎？', '只要兩者都是在台灣 Google Play 內購畫面完成結帳，就會依照同一支 Google 帳號的當前積點率與實付金額計算。'],
      ['限定尋訪快結束時，為什麼建議只算截止前拿得到的月卡資源？', '因為月卡採每日領取，卡池結束後才領得到的合成玉趕不上這一次尋訪，將「當下可得」與「未來存量」分開才不會誤算補石成本。']
    ]
  ),
  dokkan: t(
    [
      ['Are first-purchase or sale bonuses guaranteed on every account?', 'No. Check the live checkout screen inside Dokkan Battle and the official Web Store because step-up or limited sale packs track per-account purchase limits individually.'],
      ['How do I factor Play Points cleanly against a Web Store discount?', 'Calculate your net cash price and total Stones at each store first, then add estimated Play Points value only to the Google Play option if you actively redeem them.']
    ],
    [
      ['세일 팩이나 초회 보너스는 모든 계정에 똑같이 적용되나요?', '아니요. 계정별 구매 횟수 제한과 기간 조건이 있으므로 실제 결제 직전 상점 화면에서 본인 계정 잔여 한도를 확인해야 합니다.'],
      ['웹 스토어 추가 용석과 Google Play Points 중 무엇이 더 유리한지 어떻게 비교하나요?', '먼저 같은 예산으로 즉시 받는 총 용석 수량을 비교하고, Google Play 쪽에만 자신의 실제 포인트 활용도를 더해서 판단하는 것이 가장 정확합니다.']
    ],
    [
      ['特惠或限量龍石包每次活動都會重置購買次數嗎？', '不一定。每個活動與帳號的限購次數不同，比價前請先確認自己遊戲內或 Web Store 結帳畫面的當下可購數量與實付金額。'],
      ['拿 Web Store 加量龍石跟 Google Play Points 比較時該注意什麼？', '建議先把兩邊同樣金額下實拿的「總龍石數」比出來，只在自己平常真的會換抵用金或優惠券時，才將 Play Points 的估算價值加進 Google Play 這一側。']
    ]
  ),
  hbr: t(
    [
      ['Does buying Quartz in the Taiwan/HK/Macau WEBSHOP count toward US Google Play Points?', 'No. The regional WEBSHOP is both regionally restricted (Taiwan, Hong Kong, Macau) and billed outside Google Play, so neither its items nor its points earn Google Play Points.'],
      ['Can I use the 3-month pass bundle to cover a banner ending this week?', 'Only include immediate Quartz and daily passes collectable before the banner ends—later days belong to future banners, not this week’s pull target.']
    ],
    [
      ['대만·홍콩·마카오 공식 WEBSHOP 혜택을 한국 Google Play 결제에 적용할 수 있나요?', '아니요. 공식 WEBSHOP은 대상 지역이 대만·홍콩·마카오로 제한되며 Google Play 외부 결제이므로 한국 계정의 구매 대안이나 Play Points 적립 대상이 되지 않습니다.'],
      ['헤븐 번즈 레드 3개월 패스를 사면 3개월 치 쿼츠가 첫날 한 번에 들어오나요?', '아니요. 월정액·패스는 기간에 걸쳐 단계적으로 지급되는 구성이므로 당장 급한 픽업에는 즉시 지급 몫만 예산에 반영해야 합니다.']
    ],
    [
      ['官方 WEBSHOP 支援台灣以外的所有地區或所有月費方案嗎？', '依官方說明，繁中官方 WEBSHOP 限台灣、香港、澳門地區使用，且並非所有遊戲內月費商品皆於網頁商店販售，選購前請以當期上架品項為準。'],
      ['在台灣透過 Android Google Play 課《緋染天空》時怎麼估算回饋？', '直接把 Google Play 結帳確認頁顯示的新台幣金額與最終積點率代入本站計算機即可；WEBSHOP 消費則單獨依網頁商店自身點數規則計算。']
    ]
  ),
  honkai3rd: t(
    [
      ['What happens if I top up on the wrong server or regional storefront?', 'Top-Ups are bound to a specific server and receiving UID; double-check server alignment before paying because cross-region web store offers do not transfer across servers.'],
      ['Do Google Play Points apply when renewing an Android Honkai Impact 3rd Monthly Card?', 'Yes, provided the payment runs through Google Play checkout on an eligible Android account with Play Points enrolled.']
    ],
    [
      ['공식 충전 센터 이용 시 서버나 계정을 다르게 선택하면 어떻게 되나요?', '충전 재화는 지정한 서버·UID로 귀속되므로 결제 전 내 한국판 계정과 동일한 서버인지 반드시 먼저 확인해야 합니다.'],
      ['Android 앱에서 구매하는 월정액·수정도 Play Points 적립 대상인가요?', '네. Play Points에 가입된 Google 계정으로 Android Google Play 결제를 완료하면 해당 계정의 적립률에 따라 포인트가 적립됩니다.']
    ],
    [
      ['《崩壞3rd》不同地區（例如日版與繁中版）的商品與月卡規則一樣嗎？', '不盡相同。請以你實際遊玩的繁中版遊戲內商店與當期公告為準，不要直接拿日本 HoYoLAB 文章內的日版規格當成台灣帳戶條件。'],
      ['走官方儲值中心與走 Android Google Play 結帳，哪邊才會有 Play Points？', '只有經過 Google Play 結帳完成付款的那一筆消費會計入 Play Points；官方儲值中心網頁付款屬於獨立交易，不會產生 Google Play 點數。']
    ]
  ),
  phantomparade: t(
    [
      ['Do Japanese Web Shop miles carry over to the global Bilibili client?', 'No. The Japanese release and global release run on separate publishers and billing accounts, so Japanese Web Shop passes or miles never apply to global accounts.'],
      ['Are Google Play Points earned on global Monthly or Weekly passes bought on Android?', 'Yes, eligible purchases processed through Android Google Play checkout follow your paying account’s active earn rate.']
    ],
    [
      ['일본 공식 WEB SHOP의 마일리지나 패스를 글로벌 한국어판 계정으로 보낼 수 있나요?', '아니요. 일본판과 Bilibili 글로벌판은 서비스·계정 체계가 분리되어 있어 일본 웹샵 상품이나 마일리지는 글로벌 계정에 적용되지 않습니다.'],
      ['글로벌판 Android 인앱 구매 시 Play Points 적립은 어떻게 계산하나요?', '결제창에 뜨는 한국 원화 금액(세전 기준)과 Google Play 등급별 최종 적립률을 계산기에 넣으면 예상 포인트를 바로 볼 수 있습니다.']
    ],
    [
      ['日版《咒術迴戰 幻影夜行》WEB SHOP 送的商店里程點數可以用在台灣玩的全球繁中版嗎？', '不行。台灣遊玩的全球版由 Bilibili 營運，與日版官方 WEB SHOP 屬於各自獨立的伺服器與帳號系統，商品內容與里程無法互通。'],
      ['在全球繁中版透過 Android Google Play 買月卡或週卡怎麼計算 Play Points？', '只要在 Android Play 商店完成結帳，即可依結帳畫面實付的新台幣金額（未稅基準）與你的帳號當前積點率試算點數。']
    ]
  ),
  'prospi-a': t(
    [
      ['Does buying Energy on the KONAMI Games Store earn Google Play Points?', 'No. KONAMI Games Store transactions are external web receipts billed outside Google Play checkout, so they do not qualify for Google Play Points.'],
      ['What determines which country’s Play Points rate applies if I buy in-app on Android?', 'Play Points follow the Google Play country and currency of the Google Account making the payment—reading an English guide does not apply US rates to a Japanese account.']
    ],
    [
      ['KONAMI Games Store에서 산 에너지 결제도 Google Play Points 적립이 되나요?', '아니요. KONAMI Games Store는 Google Play 외부 결제 경로이므로 Google Play Points가 적립되지 않습니다.'],
      ['인앱 결제로 일본판 프로스피A를 결제하면 어느 국가 Play Points 규칙을 따르나요?', '실제로 결제하는 Google 계정의 Play 국가·통화 설정을 따릅니다. 한국 안내 문서를 읽더라도 결제 계정이 일본 계정이면 일본 기준이 적용됩니다.']
    ],
    [
      ['透過 KONAMI Games Store 買日版 Prospi A 的 Energy 可以集 Google Play 點數嗎？', '不行。KONAMI 官方網路商店走外部付款流程，不經過 Google Play 結帳，因此不會累積任何 Google Play Points。'],
      ['如果在 Android App 內課日版 Prospi A，是照台灣的 Play Points 規則算嗎？', '不是。Play Points 的計算基準永遠跟著「實際付款的 Google 帳號設定的 Play 國家／地區」走，不會因為用繁體中文閱讀攻略就套用台灣條件。']
    ]
  ),
  'pokemon-go': t(
    [
      ['Do both the in-game shop and Pokémon GO Web Store advance Reward Road?', 'Yes, eligible real-money purchases in both the in-game shop and official Web Store advance Reward Road, whereas Google Play Points apply strictly to eligible Google Play purchases.'],
      ['Is GO Pass Deluxe a recurring monthly subscription?', 'No. Google’s/Niantic’s October GO Pass Deluxe is treated as an optional time-limited pass upgrade rather than an auto-renewing monthly subscription.']
    ],
    [
      ['리워드 로드(Reward Road)는 Web Store에서만 오르나요?', '아니요. 앱 내 상점과 공식 Web Store의 대상 현금 결제 모두 리워드 로드 진행도에 반영되지만, Google Play Points만 대상 Google Play 구매에 별도로 적립됩니다.'],
      ['GO 패스 디럭스는 매달 자동 결제되는 정기 구독 상품인가요?', '아니요. 기간 한정 이벤트 패스의 선택형 유료 업그레이드이므로 매달 자동 청구되는 구독과 구분해 단발성 구매로 비교해야 합니다.']
    ],
    [
      ['獎勵之路（Reward Road）是只有 Pokémon GO Web Store 才能累積嗎？', '不是。App 內商店與官方 Web Store 符合條件的現金購買都能累積獎勵之路進度；兩邊真正的差別之一是 Google Play Points 只會計在 Google Play 適用結帳上。'],
      ['GO Pass 豪華版（GO Pass Deluxe）屬於每月自動續訂的月費嗎？', '不是。它是限時通行證的單次選擇性升級項目，不會每月自動扣款，評估預算時與純寶可幣包分開比較最清楚。']
    ]
  ),
  efootball: t(
    [
      ['Do my eFootball Points expire on the same schedule as Google Play Points?', 'No. Claimed KONAMI eFootball Points expire at the end of the month six months after claiming, while Google Play Points expire 12 months after your last earn or spend activity.'],
      ['Do spending eFootball Coins I already own earn more Google Play Points?', 'No. Only eligible cash purchases through Google Play generate new Play Points—using existing Coins in your balance does not count as a new purchase.']
    ],
    [
      ['eFootball™ 포인트와 Google Play Points의 유효기간 규정이 같은가요?', '아니요. 수령한 eFootball™ 포인트는 수령 6개월 후 해당 월 말에 만료되지만, Google Play Points는 마지막 적립·사용일로부터 1년 뒤 만료됩니다.'],
      ['이미 보유한 eFootball™ 코인을 쓸 때도 Play Points가 적립되나요?', '아니요. 새로운 현금·적격 결제 시에만 Google Play Points가 쌓이며, 보유 코인을 게임 내에서 소모할 때는 적립되지 않습니다.']
    ],
    [
      ['eFootball™ 點數跟 Google Play Points 的過期時間一樣嗎？', '不一樣。已領取的 KONAMI eFootball™ 點數會在領取六個月後的該月底到期；而 Google Play Points 則是在最後一次獲得或使用點數後一年到期。'],
      ['花掉帳號裡本來就有的 eFootball™ 金幣，也能拿 Play Points 嗎？', '不會。只有透過 Google Play 完成新的適用付款購買金幣包時才會累積 Play Points，消耗既有金幣不計點。']
    ]
  ),
  wutheringwaves: t(
    [
      ['Can buying Lunites at the Kuro Games Top-Up Center earn US Google Play Points?', 'No. Only eligible real-money purchases processed directly through Google Play billing earn Play Points.'],
      ['Do missed daily Astrites from Lunite Subscription carry over if I skip a day?', 'No. You receive 300 Lunites at purchase, while daily 90 Astrites are forfeited on days you do not log in during the 30-day cycle.']
    ],
    [
      ['Kuro Games 공식 충전 센터에서 사면 한국 Google Play Points가 쌓이나요?', '아니요. Google Play 결제창을 통해 승인된 적격 구매에만 Play Points가 적립되며, 공식 충전 센터 웹 결제는 제외됩니다.'],
      ['달빛 관측 카드 기간 중 접속을 하루 빠지면 별의 소리 90개는 어떻게 되나요?', '구매 시 즉시 지급되는 달빛 300개 외에 일일 별의 소리 90개는 해당 날짜에 로그인하지 않으면 받을 수 없으므로 실제 접속 일수로 계산해야 합니다.']
    ],
    [
      ['在庫洛官方儲值中心課金可以累積台灣 Google Play Points 嗎？', '不能。只有經由 Google Play 結帳系統完成的合格交易才會產生 Play Points，官網儲值中心屬於外部金流。'],
      ['月相觀測卡漏領那一天的 90 星聲之後還能補領嗎？', '不行。購買當下的 300 月相立得以外，每日 90 星聲必須當天登入領取，漏領不會累計保留。']
    ]
  ),
  shadowversewb: t(
    [
      ['Does unlocking the Premium Pass with Crystals I already own earn Play Points?', 'No. Unlocking the Battle Pass spends in-game Crystals; only purchasing new Crystal bundles via Google Play earns Play Points.'],
      ['Do Cygames WebStore bundles grant Google Play Points?', 'No. Cygames WebStore uses external checkout tied to Cygames ID and does not qualify as a Google Play transaction.']
    ],
    [
      ['이미 보유한 크리스탈로 프리미엄 패스를 열어도 Play Points가 오르나요?', '아니요. 보유 크리스탈 소비는 신규 결제가 아니며, Google Play를 통해 크리스탈을 직접 유료 구매할 때만 적립 대상이 됩니다.'],
      ['Cygames WebStore 결제에도 Google Play Points 배율 이벤트가 적용되나요?', '아니요. Cygames ID로 결제하는 공식 웹 상점은 Google Play 외부 결제이므로 배율 오퍼 대상이 아닙니다.']
    ],
    [
      ['使用本來就有的水晶解鎖高級通行證還會再給 Play Points 嗎？', '不會。消耗現有水晶不算新消費，只有在 Google Play 購買水晶或禮包完成結帳時才會依積點率計點。'],
      ['在 Cygames WebStore 購買的商品能吃到台灣 Google Play 的加倍活動嗎？', '不能。Cygames WebStore 是獨立的網頁商店結帳，必須改從 Android Google Play 結帳才能參與。']
    ]
  ),
  mementomori: t(
    [
      ['Can global or US accounts buy from the MementoMori Web Store?', 'No. Bank of Innovation states that the official Web Store and BOI edition are limited to Japan only.'],
      ['Does Covenant Privilege advance MementoMori VIP EXP or recharge campaigns?', 'No. Unlike Monthly Boost or direct packs, Covenant subscription billing is excluded from VIP EXP and top-up event milestones.']
    ],
    [
      ['한국 계정도 메멘토 모리 공식 Web 스토어에서 크리스탈을 살 수 있나요?', '아니요. 공식 Web 스토어와 BOI 버전은 일본 국내 전용으로 운영됩니다.'],
      ['맹약 특권 구독도 VIP 경험치와 누적 다이아 충전 이벤트에 합산되나요?', '아니요. 월간 부스트나 일반 다이아 상품과 달리 맹약 특권 구독 결제는 VIP 경험치와 충전 이벤트 집계에서 제외됩니다.']
    ],
    [
      ['台灣帳號可以使用《MementoMori》官方 Web 商店買月包嗎？', '不行，官方 Web 商店與 BOI 版本明確限日本地區提供，非日本帳號無法當作一般替代儲值入口。'],
      ['訂閱盟約特權會計入遊戲內的 VIP 經驗值或累充獎勵嗎？', '不會。與每月強化組合包不同，商店自動續訂的盟約特權不包含在 VIP 經驗與累充統計內。']
    ]
  ),
  reverse1999: t(
    [
      ['What is the difference between Crystal Drops and Clear Drops in Reverse: 1999?', 'Crystal Drops are paid currency usable for outfits or progression packs (and convertible 1:1 into Clear Drops), whereas Clear Drops go primarily toward Unilogs and stamina.'],
      ['Do web Top-Up Center recharges for Reverse: 1999 earn Play Points?', 'No. External publisher top-up portals bypass Google Play billing; only Android or Play Games PC Google Play checkouts earn Play Points.']
    ],
    [
      ['리버스: 1999의 순수의 빗방울과 순결의 빗방울은 무엇이 다른가요?', '순수의 빗방울은 유료 의상이나 성장 패키지에 쓰며 1:1로 순결의 빗방울로 바꿀 수 있는 유료 재화이고, 순결의 빗방울은 주로 소환(모노로그 교환)과 활성 회복에 씁니다.'],
      ['공식 웹 충전소에서 결제해도 한국 Google Play Points가 쌓이나요?', '아니요. Google Play 결제가 아닌 외부 웹 충전은 Play Points 적립과 등급 실적에 들어가지 않습니다.']
    ],
    [
      ['《重返未來：1999》的粹雨滴跟純雨滴差別在哪裡？', '粹雨滴是課金取得、可用來買角色衣著與禮包的付費貨幣（也能 1:1 換成純雨滴），純雨滴則主要用於徵集抽卡與體力。'],
      ['透過代理商網頁儲值中心購買《重返未來：1999》商品會有 Play Points 嗎？', '沒有。外部代理商網頁結帳不屬於 Google Play 交易，不會累計任何 Play Points。']
    ]
  )
};

function enrichGuide(guide) {
  const editorial = EDITORIAL[guide.gameId];
  if (!editorial) throw new Error('地域別記事の編集情報がありません: ' + guide.gameId);
  const game = GAME_EVIDENCE[guide.gameId];
  const content = Object.fromEntries(['en', 'ko', 'tw'].map(locale => {
    const base = guide.content[locale];
    const faqQ = FAQ[guide.gameId]?.[locale][0] || base.faqQ;
    const faqA = FAQ[guide.gameId]?.[locale][1] || base.faqA;
    const faqs = [[faqQ, faqA], ...(EXTRA_FAQ[guide.gameId]?.[locale] || [])];
    return [locale, { ...base, title: editorial.titles?.[locale] || base.title,
      market: editorial.intros?.[locale] || base.market,
      description: editorial.descriptions?.[locale],
      answer: editorial.answers[locale],
      chapters: editorial.chapters.map(item => ({ title: item.headings[locale], paragraphs: item.paragraphs[locale] })),
      offers: game.offers[locale],
      edition: game.editions[locale],
      faqQ,
      faqA,
      faqs,
      reference: (game.referenceLocales || []).includes(locale)
    }];
  }));
  return {
    ...guide,
    content,
    modifiedAt: guide.publishedAt && guide.modifiedAt ? guide.modifiedAt : t('2026-10-14', '2026-10-14', '2026-10-14'),
    verifiedAt: guide.verifiedAt || (guide.gameId === 'pokepoke' ? '2026-10-08' : REVIEWED_AT)
  };
}

module.exports = { EDITORIAL, enrichGuide };
