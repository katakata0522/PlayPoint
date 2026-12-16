'use strict';

const { TOP_PAGE_CONTENT_DATES } = require('./content-dates.cjs');

function createLocales() {
  return {
    'en': {
        region: 'US',
        langCode: 'en',           // BCP47 言語コード（lang属性・inLanguageに使用）
        inLanguage: 'en',
        modifiedAt: TOP_PAGE_CONTENT_DATES.en,
        title: 'Google Play Points Calculator | How much to reach the next level?',
        description: 'Google Play Points calculator. Estimate spending to reach Silver, Gold, Platinum, or Diamond with base and promo earn rates, plus weekly prize notes.',
        ogTitle: 'Google Play Points Calculator | How much to reach the next level?',
        ogDescription: 'Estimate Play Points level-up spending and reverse calculations using the higher of your base earn rate or the special earn rate shown in Google Play.',
        currency: 'USD',
        appName: 'Google Play Points Calculator',
        alternateName: 'Play Points Calculator',
        appDesc: 'An unofficial calculator to estimate required spending to reach Google Play Points goals based on your current level.',
        staticText: {
            eligibleAmountSummary: 'Set eligible price before tax (optional)',
            eligibleAmountLabel: 'Eligible price before tax',
            eligibleAmountHelp: 'Enter this only if you know the before-tax price. Leave blank to estimate from the amount above.',
            errorEligibleAmount: 'Enter an eligible price between 0 and the spending amount.',
            resultBasisEligible: 'Using eligible price before tax',
            resultBasisEstimate: 'Estimate from spending amount',
            purchasePointsCheck: 'Before purchase, check the points shown by Google Play.',
            pointsBasisNote: 'Amounts use the eligible item price before tax. Entering the checkout total gives an estimate. Check the points shown by Google Play before purchase.',
            closeAria: 'Close', showHelpAria: 'Show explanation', shareResultAria: 'Share calculation result', prevYearAria: 'Previous year', nextYearAria: 'Next year',
            mainTitle: 'Google Play Points Calculator',
            siteAlias: 'Unofficial Google Play Points planning calculator',
            siteDescription: "Enter your levels and points needed to estimate how much to spend.",
            linkAttention: 'Country rules',
            linkGames: 'Game calculators',
            linkLatest: '🆕 Latest Hub (Japanese)',
            linkArticles: 'Articles',
            linkKatakata: '🧪 KatakataLab (Japanese)',
            tabMain: 'Spending for a goal',
            tabReverse: 'Points from spending',
            tabDiary: 'Weekly Prizes Log',
            lastCalculationReuse: 'Use last values',
            firstStepTitle: 'Enter just 3 items first',
            firstStepCurrent: 'Current level',
            firstStepTarget: 'Target level',
            firstStepNeeded: 'Points needed',
            sectionTitleStatus: 'Your level goal',
            labelCurrentStatus: 'Current level',
            labelTargetStatus: 'Target level',
            labelNeededPoints: 'Points to next level',
            neededPointsPlaceholder: 'e.g., 125',

            sectionTitleRate: 'Earn rate settings',
            labelBaseRate: 'Earn rate per $1 (direct entry)',
            labelMultiplier: 'Promotion special earn rate (e.g. 3 pt / $1)',
            warningRate: 'The calculator compares your base earn rate with the special earn rate shown in Google Play and uses the higher rate. It does not multiply your level rate by the promotion number. Confirm eligibility, caps, and activation in Google Play.',
            calculateButton: 'Calculate amount',
            copyButton: 'Copy',
            tweetButton: 'Share on X',
            sectionTitleReverse: 'Points from spending',
            labelAmountYen: 'Amount spent (USD)',
            amountYenPlaceholder: 'e.g., 50',
            labelMultiplierReverse: 'Promotion special earn rate (e.g. 3 pt / $1)',
            reverseCalculateButton: 'Calculate points',
            sectionTitleDiary: 'Weekly Prizes Log',
            currentYearLabel: 'Current year',
            initialMonthLabel: 'January',
            monthlySummaryTitle: 'Monthly Summary',
            yearlySummaryTitle: 'Yearly Summary',
            yearlyChartTitle: 'Yearly record chart',
            yearlyChartDescription: 'Compare monthly recorded points only on this device.',
            totalLabel: 'Total:',
            averageLabel: 'Average:',
            perWeekUnit: 'pts/week',
            guestNotice: 'Note: Your weekly log is stored only in this browser on this device. Clearing site data, using private browsing, or switching devices will erase it—keep an exported copy if needed.',
            reminderTitle: 'Weekly Prize Friday Reminder (Calendar)',
            reminderDesc: 'For eligible accounts with regular weekly prizes, set a Friday reminder to check the Perks screen.',
            btnGoogleCal: 'Add to Google Calendar',
            btnICal: 'Add to Calendar App (iCal)',
            backupTitle: 'Backup & Restore Data',
            exportBtn: 'Export Data (Copy)',
            importBtn: 'Import Data (Restore)',
            confirmImportBtn: 'Restore data',
            backupPlaceholder: 'Paste your exported data here',
            backupDataLabel: 'Data to restore',
            linkPrivacy: 'Privacy Policy',
            linkTerms: 'Terms of Service',
            linkQA: 'Afterword & Updates (Japanese)',
            linkFeedback: 'Feedback',
            linkAbout: 'What are Play Points?',
            linkWidget: 'Free widget (Japanese)',
            linkDiscount: '💡 Gift Card & Discount Guide',
            linkAuthor: 'Operator & Policy'
        },
        faqJsonLd: `    <!-- FAQ_JSON_LD_START -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "How is the spending goal calculated?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Enter the points you still need and choose your target level. The calculator compares your base earn rate with any special earn rate shown in Google Play and uses the higher rate—it never multiplies the two rates together."
          }
        },
        {
          "@type": "Question",
          "name": "How does 'Points from spending' work?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Enter your planned spending amount to estimate the points you'll earn using the higher of your base earn rate and any special earn rate shown in Google Play."
          }
        },
        {
          "@type": "Question",
          "name": "Is this an official Google page?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "No. This site is an unofficial independent tool and is not operated by Google. Treat the calculation result as an estimate, and check the official Google Play screen for the latest level requirements and benefits."
          }
        },
        {
          "@type": "Question",
          "name": "Is my weekly prize log data saved?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Your weekly log is stored only in this browser on this device. It does not move to another device or browser and can be lost when site data is cleared or private browsing ends. Keep an exported copy if needed."
          }
        }
      ]
    }
    </script>
    <!-- FAQ_JSON_LD_END -->`,
        faqSection: `    <!-- FAQ_SECTION_START -->
    <section class="section home-secondary-section home-faq-section">
        <h2>❓ Frequently Asked Questions (FAQ)</h2>
        <details class="faq-item">
            <summary>Q. How is the spending goal calculated?</summary>
            <p>A. Enter the points you still need and choose your target level. The calculator compares your base earn rate with any special earn rate shown in Google Play and uses the higher rate—it never multiplies the two rates together.</p>
        </details>
        <details class="faq-item">
            <summary>Q. How does 'Points from spending' work?</summary>
            <p>A. Enter your planned spending amount to estimate the points you'll earn using the higher of your base earn rate and any special earn rate shown in Google Play.</p>
        </details>
        <details class="faq-item">
            <summary>Q. Is this an official Google page?</summary>
            <p>A. No. This site is an unofficial independent tool and is not operated by Google. Treat the calculation result as an estimate, and check the official Google Play screen for the latest level requirements and benefits.</p>
        </details>
        <details class="faq-item">
            <summary>Q. Is my weekly prize log data saved?</summary>
            <p>A. Your weekly log is stored only in this browser on this device. It does not move to another device or browser and can be lost when site data is cleared or private browsing ends. Keep an exported copy if needed.</p>
        </details>
    </section>
    <!-- FAQ_SECTION_END -->`,
        articleDrawerSection: `    <!-- ARTICLE_DRAWER_START -->
    <section class="section home-secondary-section home-guides-section">
      <h2 data-lang-key="articleDrawerTitle">Find Articles by Common Concerns</h2>
      <p class="home-guides-lead">Browse practical guides from level-up costs to how to spend your points.</p>
      <ul class="article-link-list home-rank-links" aria-label="Recommended guides by goal">
        <li><a class="article-link-card home-rank-card home-rank-card--diamond" href="articles/google-play-points-platinum-diamond-cost.html"><span class="article-link-tag">Level up</span><span class="article-link-title">Platinum &amp; Diamond<wbr> Cost</span><span class="home-rank-hint">Thresholds, spend<wbr> &amp; pacing</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--gold" href="articles/google-play-points-basics.html"><span class="article-link-tag">Basics</span><span class="article-link-title">Play Points<wbr> Basics</span><span class="home-rank-hint">Levels, earn rates<wbr> &amp; perks</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--platinum" href="articles/google-play-points-use-coupons.html"><span class="article-link-tag">Spending points</span><span class="article-link-title">How to Spend<wbr> Points</span><span class="home-rank-hint">Coupons, Play<wbr> credit &amp; tips</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--silver" href="articles/google-play-points-level-maintenance-reset.html"><span class="article-link-tag">Maintenance</span><span class="article-link-title">Annual Reset &amp;<wbr> Maintenance</span><span class="home-rank-hint">How level status<wbr> carries over</span></a></li>
      </ul>
      <nav class="home-guide-shortcuts" aria-label="More guides">
        <a href="points-cost/">Points cost calculator</a>
        <a href="maintenance/platinum/">Platinum maintenance</a>
        <a href="games/">Game calculators</a>
        <a href="articles/">All guides</a>
      </nav>
    </section>
    <!-- ARTICLE_DRAWER_END -->`,
        descriptionSection: `    <!-- DESCRIPTION_SECTION_START -->
    <section class="section home-secondary-section home-description-section">
        <h2>What You Can Do with Google Play Points Calculator</h2>
        <p class="home-description-lead">Use this page to check <strong>the spending needed to level up</strong>, <strong>the Play Points you can earn from a spending amount</strong>, and <strong>estimates using a special earn rate shown in Google Play</strong>.</p>
        <figure class="calculation-flow-figure">
            <img src="../images/calculation-flow-en.svg" width="960" height="360" loading="lazy" decoding="async" alt="Three-step flow from points needed through the selected reward condition to estimated spending">
            <figcaption>Points needed → earn rate (e.g., 2 pt / $1 promo) → estimated spending. The 1,728-point figure is an input example.</figcaption>
        </figure>
    </section>
    <!-- DESCRIPTION_SECTION_END -->`,
        metaLine: `        <!-- META_LINE_START -->
        <p class="meta-line">Operator: <a href="/en/author/katakata.html" rel="author">katakata</a> / Content updated: ${TOP_PAGE_CONTENT_DATES.en}</p>
        <!-- META_LINE_END -->`,
        trademarkDisclaimer: `        <!-- TRADEMARK_DISCLAIMER_START -->
        <p class="site-footer-trademark">Google Play, the Google Play logo, and Android are trademarks of Google LLC. This website is an unofficial community calculator and guide, not affiliated with or endorsed by Google LLC or any game publishers mentioned.</p>
        <!-- TRADEMARK_DISCLAIMER_END -->`,
        authorName: 'katakata'
    },
    'ko': {
        region: 'KR',
        langCode: 'ko',           // BCP47 言語コード
        inLanguage: 'ko',
        title: 'Google Play Points 계산기 | 다음 등급까지 얼마가 필요할까?',
        description: '구글 플레이 포인트 등급 달성 계산기. 실버, 골드, 플래티넘, 다이아몬드 등급까지 필요한 결제 금액을 기본 적립률과 Google Play에 표시된 특별 적립률 중 높은 값을 사용해 계산합니다.',
        modifiedAt: TOP_PAGE_CONTENT_DATES.ko,
        ogTitle: 'Google Play Points 계산기 | 다음 등급까지 얼마가 필요할까?',
        ogDescription: '구글 플레이 포인트 등급 달성 조건 및 획득 포인트를 무료로 시뮬레이션하는 계산기입니다.',
        currency: 'KRW',
        appName: 'Google Play Points 계산기',
        alternateName: '구글 플레이 포인트 계산기',
        appDesc: '구글 플레이 포인트의 현재 등급에서 목표 등급까지 필요한 결제 금액을 계산할 수 있는 도구입니다.',
        staticText: {
            eligibleAmountSummary: '세전 적립 대상 금액 지정 (선택)',
            eligibleAmountLabel: '세전 적립 대상 금액',
            eligibleAmountHelp: '세전 가격을 아는 경우에만 입력하세요. 비워 두면 위 금액으로 추정합니다.',
            errorEligibleAmount: '적립 대상 금액은 0부터 결제 금액 사이로 입력하세요.',
            resultBasisEligible: '세전 적립 대상 금액 기준',
            resultBasisEstimate: '결제 금액으로 추정',
            purchasePointsCheck: '구매 전 Google Play의 예상 적립 포인트를 확인하세요.',
            pointsBasisNote: '금액은 세금을 제외한 포인트 적립 대상 상품 가격 기준입니다. 결제 총액을 입력하면 추정치가 됩니다. 구매 전 Google Play의 예상 적립 포인트를 확인하세요.',
            closeAria: '닫기', showHelpAria: '설명 보기', shareResultAria: '계산 결과 공유', prevYearAria: '이전 연도', nextYearAria: '다음 연도',
            mainTitle: 'Google Play Points 계산기',
            siteAlias: '비공식 Google Play Points 계산 도구',
            siteDescription: "현재 등급과 목표까지 남은 포인트로 필요한 결제 금액을 계산하세요.",
            linkAttention: '국가별 규칙',
            linkGames: '🎮 게임별 계산',
            linkLatest: '🆕 최신 정보 허브 (일본어)',
            linkArticles: '가이드',
            linkKatakata: '🧪 KatakataLab (일본어)',
            tabMain: '목표 등급까지 금액',
            tabReverse: '결제액으로 포인트',
            tabDiary: '주간 혜택 기록',
            lastCalculationReuse: '지난번 조건 사용',
            sectionTitleStatus: '등급 입력',
            labelCurrentStatus: '현재 등급',
            labelTargetStatus: '목표 등급',
            labelNeededPoints: '목표까지 필요한 포인트',
            neededPointsPlaceholder: '예: 120',
            sectionTitleRate: '적립 설정',
            labelBaseRate: '₩1,000당 적립률 (자동 입력·수정 가능)',
            labelMultiplier: '프로모션 특별 적립률 (예: ₩1,000당 3pt)',
            warningRate: 'Google Play에 표시된 특별 적립률과 기본 적립률 중 높은 값을 사용합니다. 현재 등급의 기본 적립률에 프로모션 숫자를 곱하지 않습니다. 대상, 상한, 활성화 조건은 Google Play에서 확인하세요.',
            calculateButton: '결제 금액 계산',
            copyButton: '복사하기',
            tweetButton: '결과를 X에 공유',
            sectionTitleReverse: '결제액으로 포인트 계산',
            labelAmountYen: '결제 금액 (₩)',
            amountYenPlaceholder: '예: 50000',
            labelMultiplierReverse: '프로모션 특별 적립률 (예: ₩1,000당 3pt)',
            reverseCalculateButton: '포인트 계산',
            sectionTitleDiary: '주간 혜택 기록',
            currentYearLabel: '현재 연도',
            initialMonthLabel: '1월',
            monthlySummaryTitle: '월간 합계',
            yearlySummaryTitle: '연간 합계',
            yearlyChartTitle: '연간 기록 그래프',
            yearlyChartDescription: '월별 기록 포인트를 이 기기 안에서만 비교합니다.',
            totalLabel: '합계:',
            averageLabel: '평균:',
            perWeekUnit: 'pt/주',
            guestNotice: '안내: 주간 혜택 기록은 이 브라우저의 로컬 저장소에만 보관됩니다. 사이트 데이터 삭제, 시크릿 모드 종료, 다른 기기·브라우저로 이동할 때는 이어지지 않으므로 필요하면 내보낸 데이터를 보관하세요.',
            reminderTitle: '금요 주간 혜택 알림 (캘린더)',
            reminderDesc: '일반 주간 특별 혜택이 표시되는 대상 계정이라면 매주 금요일 확인 알림을 등록할 수 있습니다.',
            btnGoogleCal: 'Google 캘린더 등록',
            btnICal: '캘린더 앱 (iCal) 등록',
            backupTitle: '데이터 백업 및 복원',
            exportBtn: '데이터 내보내기 (복사)',
            importBtn: '데이터 가져오기 (복원)',
            confirmImportBtn: '복원하기',
            backupPlaceholder: '내보낸 데이터를 여기에 붙여넣어 주세요',
            backupDataLabel: '복원할 데이터',
            linkPrivacy: '개인정보처리방침',
            linkTerms: '이용약관',
            linkQA: '후기 및 업데이트 (일본어)',
            linkFeedback: '의견 제안',
            linkAbout: 'Play 포인트란?',
            linkWidget: '무료 위젯 (일본어)',
            linkDiscount: '💡 할인 구매 가이드',
            linkAuthor: '운영자 및 정책'
        },
        faqJsonLd: `    <!-- FAQ_JSON_LD_START -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "등급 달성 계산은 어떻게 진행되나요?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "현재 등급과 목표 등급까지 부족한 포인트를 입력하면, 기본 적립률과 Google Play에 표시된 특별 적립률을 비교해 높은 값을 사용하여 필요한 결제 금액을 계산합니다. 두 적립률을 서로 곱하지 않습니다."
          }
        },
        {
          "@type": "Question",
          "name": "‘결제액으로 포인트’ 탭은 어떻게 계산하나요?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "결제할 금액을 입력하면, 현재 등급의 기본 적립률과 Google Play에 표시된 특별 적립률 중 높은 값을 사용해 획득 예상 포인트를 계산합니다."
          }
        },
        {
          "@type": "Question",
          "name": "이 사이트는 공식 페이지인가요?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "아니요. 이 사이트는 Google이 운영하는 공식 페이지가 아니라 개인이 운영하는 비공식 계산 도구입니다. 계산 결과는 참고용으로만 사용하고, 최신 등급 조건과 혜택은 Google Play 공식 화면에서 확인해 주세요."
          }
        },
        {
          "@type": "Question",
          "name": "주간 혜택 기록 데이터는 저장되나요?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "기록 데이터는 이 브라우저의 로컬 저장소에만 보관됩니다. 사이트 데이터 삭제, 시크릿 모드 종료, 다른 기기나 브라우저로 이동할 때는 자동으로 이어지지 않으므로 필요하면 내보낸 데이터를 보관하세요."
          }
        }
      ]
    }
    </script>
    <!-- FAQ_JSON_LD_END -->`,
        faqSection: `    <!-- FAQ_SECTION_START -->
    <section class="section home-secondary-section home-faq-section">
        <h2>❓ 자주 묻는 질문 (FAQ)</h2>
        <details class="faq-item">
            <summary>Q. 등급 달성 계산은 어떻게 진행되나요?</summary>
            <p>A. 현재 등급과 목표 등급까지 부족한 포인트를 입력하면, 기본 적립률과 Google Play에 표시된 특별 적립률을 비교해 높은 값을 사용하여 필요한 결제 금액을 계산합니다. 두 적립률을 서로 곱하지 않습니다.</p>
        </details>
        <details class="faq-item">
            <summary>Q. ‘결제액으로 포인트’ 탭은 어떻게 계산하나요?</summary>
            <p>A. 결제할 금액을 입력하면, 현재 등급의 기본 적립률과 Google Play에 표시된 특별 적립률 중 높은 값을 사용해 획득 예상 포인트를 계산합니다.</p>
        </details>
        <details class="faq-item">
            <summary>Q. 이 사이트는 공식 페이지인가요?</summary>
            <p>A. 아니요. 이 사이트는 Google이 운영하는 공식 페이지가 아니라 개인이 운영하는 비공식 계산 도구입니다. 계산 결과는 참고용으로만 사용하고, 최신 등급 조건과 혜택은 Google Play 공식 화면에서 확인해 주세요.</p>
        </details>
        <details class="faq-item">
            <summary>Q. 주간 혜택 기록 데이터는 저장되나요?</summary>
            <p>A. 기록 데이터는 이 브라우저의 로컬 저장소에만 보관됩니다. 사이트 데이터 삭제, 시크릿 모드 종료, 다른 기기나 브라우저로 이동할 때는 자동으로 이어지지 않으므로 필요하면 내보낸 데이터를 보관하세요.</p>
        </details>
    </section>
    <!-- FAQ_SECTION_END -->`,
        articleDrawerSection: `    <!-- ARTICLE_DRAWER_START -->
    <section class="section home-secondary-section home-guides-section">
      <h2 data-lang-key="articleDrawerTitle">고민별 가이드 찾기</h2>
      <p class="home-guides-lead">등급 승급 비용부터 포인트 활용법까지, 궁금한 주제부터 바로 확인해 보세요.</p>
      <ul class="article-link-list home-rank-links" aria-label="목적별 추천 가이드">
        <li><a class="article-link-card home-rank-card home-rank-card--diamond" href="articles/google-play-points-platinum-diamond-cost.html"><span class="article-link-tag">등급 승급</span><span class="article-link-title">플래티넘·다이아몬드<wbr> 비용</span><span class="home-rank-hint">달성 기준·<wbr>필요 결제액 확인</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--gold" href="articles/google-play-points-basics.html"><span class="article-link-tag">기본 가이드</span><span class="article-link-title">Play Points<wbr> 기본 안내</span><span class="home-rank-hint">등급별 적립률·<wbr>혜택 정리</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--platinum" href="articles/google-play-points-use-coupons.html"><span class="article-link-tag">포인트 사용</span><span class="article-link-title">모은 포인트<wbr> 사용법</span><span class="home-rank-hint">쿠폰·Play 크레딧<wbr> 활용 팁</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--silver" href="articles/google-play-points-level-maintenance-reset.html"><span class="article-link-tag">등급 유지</span><span class="article-link-title">연간 초기화·<wbr>등급 유지</span><span class="home-rank-hint">새해 등급 산정<wbr> 규칙 확인</span></a></li>
      </ul>
      <nav class="home-guide-shortcuts" aria-label="기타 가이드">
        <a href="points-cost/">포인트별 필요 결제액</a>
        <a href="maintenance/platinum/">플래티넘 유지 계산</a>
        <a href="games/">게임별 계산</a>
        <a href="articles/">가이드 전체 보기</a>
      </nav>
    </section>
    <!-- ARTICLE_DRAWER_END -->`,
        descriptionSection: `    <!-- DESCRIPTION_SECTION_START -->
    <section class="section home-secondary-section home-description-section">
        <h2>Google Play Points 계산기로 할 수 있는 것</h2>
        <p class="home-description-lead">이 페이지에서 <strong>등급 업까지 필요한 결제 금액</strong>, <strong>결제 금액으로 획득 가능한 포인트</strong>, <strong>Google Play에 표시된 특별 적립률을 사용한 예상치</strong>를 바로 확인할 수 있습니다.</p>
        <figure class="calculation-flow-figure">
            <img src="../images/calculation-flow-ko.svg" width="960" height="360" loading="lazy" decoding="async" alt="필요 포인트와 적립 조건에서 예상 결제 금액까지 이어지는 3단계 계산 흐름">
            <figcaption>필요 포인트 → 적립 조건 → 예상 결제 금액. 그림의 1,728pt는 입력 예시입니다.</figcaption>
        </figure>
    </section>
    <!-- DESCRIPTION_SECTION_END -->`,
        metaLine: `        <!-- META_LINE_START -->
        <p class="meta-line">운영자: <a href="/ko/author/katakata.html" rel="author">katakata</a> / 콘텐츠 업데이트: ${TOP_PAGE_CONTENT_DATES.ko}</p>
        <!-- META_LINE_END -->`,
        trademarkDisclaimer: `        <!-- TRADEMARK_DISCLAIMER_START -->
        <p class="site-footer-trademark">Google Play, Google Play 로고 및 Android는 Google LLC의 상표입니다. 본 사이트는 개인이 운영하는 비공식 계산기 및 가이드 사이트이며, Google LLC 및 각 게임 개발사/배급사와 제휴 또는 승인 관계가 없습니다.</p>
        <!-- TRADEMARK_DISCLAIMER_END -->`,
        authorName: 'katakata'
    },
    'tw': {
        region: 'TW',
        langCode: 'zh-TW',        // BCP47 言語コード（"tw" は非標準のため必ず zh-TW を使用）
        inLanguage: 'zh-TW',
        modifiedAt: TOP_PAGE_CONTENT_DATES.tw,
        title: 'Google Play Points 計算機 | 距離升級還差多少？',
        description: 'Google Play Points 點數等級計算機。估算達到銀級、黃金級、白金級、鑽石級所需的消費金額，會比較基本積點率與 Google Play 顯示的活動特別積點率並採用較高者，也可記錄每週獎勵。',
        ogTitle: 'Google Play Points 計算機 | 距離升級還差多少？',
        ogDescription: '免費試算 Google Play 點數升級需求與可獲點數，會比較基本積點率與 Google Play 顯示的活動特別積點率。',
        currency: 'TWD',
        appName: 'Google Play Points 計算機',
        alternateName: 'Google Play 點數計算機',
        appDesc: '本工具可協助計算從目前等級達到 Google Play 點數目標等級所需的消費金額。',
        staticText: {
            eligibleAmountSummary: '指定稅前適用金額（選填）',
            eligibleAmountLabel: '稅前點數適用金額',
            eligibleAmountHelp: '知道稅前價格時才填寫。留空則使用上方金額估算。',
            errorEligibleAmount: '適用金額須介於 0 與付款金額之間。',
            resultBasisEligible: '以稅前適用金額計算',
            resultBasisEstimate: '以付款金額估算',
            purchasePointsCheck: '購買前請確認 Google Play 顯示的預計點數。',
            pointsBasisNote: '金額以不含稅的點數適用商品價格為準。輸入付款總額時僅為估算，購買前請確認 Google Play 顯示的預計點數。',
            closeAria: '關閉', showHelpAria: '顯示說明', shareResultAria: '分享計算結果', prevYearAria: '上一年', nextYearAria: '下一年',
            mainTitle: 'Google Play Points 計算機',
            siteAlias: '非官方 Google Play Points 試算工具',
            siteDescription: "輸入目前等級與尚需點數，試算升級所需消費金額。",
            linkAttention: '各國規則比較',
            linkGames: '🎮 遊戲專屬計算',
            linkLatest: '🆕 最新資訊中心 (日文)',
            linkArticles: '指南',
            linkKatakata: '🧪 KatakataLab (日文)',
            tabMain: '目標等級所需金額',
            tabReverse: '依消費算點數',
            tabDiary: '每週獎勵紀錄',
            lastCalculationReuse: '使用上次條件',
            sectionTitleStatus: '輸入等級',
            labelCurrentStatus: '目前等級',
            labelTargetStatus: '目標等級',
            labelNeededPoints: '距離目標所需點數',
            neededPointsPlaceholder: '例如：125',
            sectionTitleRate: '積點設定',
            labelBaseRate: '每 NT$30 積點率（自動帶入，可修改）',
            labelMultiplier: '活動特別積點率（例：每 NT$30 3 點）',
            warningRate: '計算機會比較 Google Play 顯示的活動特別積點率與基本積點率，採用較高者；不會把目前等級的基本積點率再乘上活動數字。適用商品、上限與啟用條件請以 Google Play 為準。',
            calculateButton: '計算消費金額',
            copyButton: '複製',
            tweetButton: '分享至 X',
            sectionTitleReverse: '依消費算點數',
            labelAmountYen: '消費金額 (NT$)',
            amountYenPlaceholder: '例如：1500',
            labelMultiplierReverse: '活動特別積點率（例：每 NT$30 3 點）',
            reverseCalculateButton: '計算點數',
            sectionTitleDiary: '每週獎勵紀錄',
            currentYearLabel: '目前年份',
            initialMonthLabel: '1月',
            monthlySummaryTitle: '每月統計',
            yearlySummaryTitle: '全年統計',
            yearlyChartTitle: '年度紀錄圖表',
            yearlyChartDescription: '只在此裝置上比較每月記錄的點數。',
            totalLabel: '合計:',
            averageLabel: '平均:',
            perWeekUnit: 'pt/週',
            guestNotice: '提醒：每週獎勵紀錄僅儲存在此瀏覽器的本機儲存空間。清除網站資料、結束無痕瀏覽或改用其他裝置與瀏覽器時不會自動移轉；如有需要請保留匯出資料。',
            reminderTitle: '週五獎勵提醒 (日曆)',
            reminderDesc: '若帳號顯示一般每週獎勵，可設定每週五檢查獎勵頁面的提醒。',
            btnGoogleCal: '新增至 Google 日曆',
            btnICal: '新增至日曆 App (iCal)',
            backupTitle: '資料備份與還原',
            exportBtn: '匯出資料 (複製)',
            importBtn: '匯入資料 (還原)',
            confirmImportBtn: '確認還原',
            backupPlaceholder: '請將匯出的資料貼到這裡',
            backupDataLabel: '要還原的資料',
            linkPrivacy: '隱私權政策',
            linkTerms: '服務條款',
            linkQA: '後記與更新資訊 (日文)',
            linkFeedback: '意見回饋',
            linkAbout: '什麼是 Play Points？',
            linkWidget: '免費小工具 (日文)',
            linkDiscount: '💡 優惠儲值指南',
            linkAuthor: '營運者與政策'
        },
        faqJsonLd: `    <!-- FAQ_JSON_LD_START -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "升級目標的消費金額是如何計算的？",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "輸入目前等級、目標等級，以及 Google Play 顯示的距離目標尚欠點數後，系統會比較基本積點率與 Google Play 顯示的活動特別積點率，採用較高者計算所需消費金額，不會把兩個積點率相乘。"
          }
        },
        {
          "@type": "Question",
          "name": "「依消費算點數」是如何計算的？",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "輸入預計消費金額後，系統會使用目前等級的基本積點率與 Google Play 顯示的活動特別積點率中較高者，估算可獲得點數。"
          }
        },
        {
          "@type": "Question",
          "name": "這是官方內容嗎？",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "不是。本站不是 Google 官方營運的頁面，而是個人製作的非官方試算工具。計算結果請作為參考，最新等級條件與優惠內容請以 Google Play 官方畫面為準。"
          }
        },
        {
          "@type": "Question",
          "name": "每週獎勵紀錄的資料會被儲存嗎？",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "紀錄資料只儲存在此瀏覽器的本機儲存空間。清除網站資料、結束無痕瀏覽或改用其他裝置與瀏覽器時不會自動移轉；如有需要請保留匯出資料。"
          }
        }
      ]
    }
    </script>
    <!-- FAQ_JSON_LD_END -->`,
        faqSection: `    <!-- FAQ_SECTION_START -->
    <section class="section home-secondary-section home-faq-section">
        <h2>❓ 常見問題 (FAQ)</h2>
        <details class="faq-item">
            <summary>Q. 升級目標的消費金額是如何計算的？</summary>
            <p>A. 輸入目前等級、目標等級，以及 Google Play 顯示的距離目標尚欠點數後，系統會比較基本積點率與 Google Play 顯示的活動特別積點率，採用較高者計算所需消費金額，不會把兩個積點率相乘。</p>
        </details>
        <details class="faq-item">
            <summary>Q. 「依消費算點數」是如何計算的？</summary>
            <p>A. 輸入預計消費金額後，系統會使用目前等級的基本積點率與 Google Play 顯示的活動特別積點率中較高者，估算可獲得點數。</p>
        </details>
        <details class="faq-item">
            <summary>Q. 這是官方內容嗎？</summary>
            <p>A. 不是。本站不是 Google 官方營運的頁面，而是個人製作的非官方試算工具。計算結果請作為參考，最新等級條件與優惠內容請以 Google Play 官方畫面為準。</p>
        </details>
        <details class="faq-item">
            <summary>Q. 每週獎勵紀錄的資料會被儲存嗎？</summary>
            <p>A. 紀錄資料只儲存在此瀏覽器的本機儲存空間。清除網站資料、結束無痕瀏覽或改用其他裝置與瀏覽器時不會自動移轉；如有需要請保留匯出資料。</p>
        </details>
    </section>
    <!-- FAQ_SECTION_END -->`,
        articleDrawerSection: `    <!-- ARTICLE_DRAWER_START -->
    <section class="section home-secondary-section home-guides-section">
      <h2 data-lang-key="articleDrawerTitle">從常見問題尋找指南</h2>
      <p class="home-guides-lead">從升級所需金額到點數用法，依你最在意的主題快速查看。</p>
      <ul class="article-link-list home-rank-links" aria-label="依目的推薦指南">
        <li><a class="article-link-card home-rank-card home-rank-card--diamond" href="articles/google-play-points-platinum-diamond-cost.html"><span class="article-link-tag">等級升級</span><span class="article-link-title">白金級・鑽石級<wbr>成本比較</span><span class="home-rank-hint">門檻、消費金額<wbr>與差異比較</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--gold" href="articles/google-play-points-basics.html"><span class="article-link-tag">基礎說明</span><span class="article-link-title">Play Points<wbr> 完整基礎</span><span class="home-rank-hint">等級門檻、積點率<wbr>與福利介紹</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--platinum" href="articles/google-play-points-use-coupons.html"><span class="article-link-tag">點數用法</span><span class="article-link-title">點數怎麼用<wbr>最划算？</span><span class="home-rank-hint">折價券、抵用金<wbr>兌換技巧</span></a></li>
        <li><a class="article-link-card home-rank-card home-rank-card--silver" href="articles/google-play-points-level-maintenance-reset.html"><span class="article-link-tag">等級維持</span><span class="article-link-title">年度重置與<wbr>保級規則</span><span class="home-rank-hint">確認隔年資格<wbr>認定方式</span></a></li>
      </ul>
      <nav class="home-guide-shortcuts" aria-label="其他指南">
        <a href="points-cost/">依點數算金額</a>
        <a href="maintenance/platinum/">白金級維持計算</a>
        <a href="games/">遊戲專屬計算</a>
        <a href="articles/">所有指南</a>
      </nav>
    </section>
    <!-- ARTICLE_DRAWER_END -->`,
        descriptionSection: `    <!-- DESCRIPTION_SECTION_START -->
    <section class="section home-secondary-section home-description-section">
        <h2>Google Play Points 計算機可以做什麼？</h2>
        <p class="home-description-lead">此頁面可直接確認 <strong>升級所需的消費金額</strong>、<strong>消費金額可獲得的點數</strong>，以及 <strong>套用 Google Play 顯示的活動特別積點率後的預估結果</strong>。</p>
        <figure class="calculation-flow-figure">
            <img src="../images/calculation-flow-tw.svg" width="960" height="360" loading="lazy" decoding="async" alt="從所需點數與積點條件到預估消費金額的三步驟計算流程">
            <figcaption>所需點數 → 積點條件 → 預估消費金額。圖中的 1,728pt 是輸入範例。</figcaption>
        </figure>
    </section>
    <!-- DESCRIPTION_SECTION_END -->`,
        metaLine: `        <!-- META_LINE_START -->
        <p class="meta-line">營運者: <a href="/tw/author/katakata.html" rel="author">katakata</a> / 內容更新: ${TOP_PAGE_CONTENT_DATES.tw}</p>
        <!-- META_LINE_END -->`,
        trademarkDisclaimer: `        <!-- TRADEMARK_DISCLAIMER_START -->
        <p class="site-footer-trademark">Google Play、Google Play 標誌及 Android 均為 Google LLC 的商標。本網站為非官方社群營運之計算機與攻略指南，與 Google LLC 及各遊戲開發/發行商無關。</p>
        <!-- TRADEMARK_DISCLAIMER_END -->`,
        authorName: 'katakata'
    }
};

}

module.exports = {
  createLocales
};
