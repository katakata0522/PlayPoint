'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function makeOpener(browser, baseUrl, blockExternalRequests) {
  let activeContext;
  return {
    async open(relative, options = {}, beforeNavigation) {
      await activeContext?.close();
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block', timezoneId: 'Asia/Tokyo', ...options });
      activeContext = context;
      await blockExternalRequests(context, new URL(baseUrl).origin);
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      if (beforeNavigation) await beforeNavigation(page);
      const response = await page.goto(new URL(relative, baseUrl).href, { waitUntil: 'load' });
      assert.ok(response?.ok(), relative + ': HTTP');
      return { page, context, errors };
    },
    async close() {
      await activeContext?.close();
    }
  };
}

// 既存browser-smokeの一部として実行する。外部送信は同じ遮断器へ委譲する。
async function verifyUiContracts(browser, baseUrl, locales, blockExternalRequests, artifactDir) {
  const results = {};
  const branchA = makeOpener(browser, baseUrl, blockExternalRequests);
  const branchB = makeOpener(browser, baseUrl, blockExternalRequests);
  try {
    const runBranchA = async () => {
      const { open } = branchA;
      // 実タブのselected/tabindex/panel/focusを6地域で往復する。
      results.tabs = [];
      for (const locale of locales) {
        const { page, errors } = await open(locale.path, { locale: locale.locale });
        await page.waitForFunction(() => document.querySelector('#currentStatus')?.options.length > 1);
        await page.locator('#tab-main').focus();
        for (const [key, id, panel] of [['ArrowRight','tab-reverse','reverseMode'], ['End','tab-diary','diaryMode'], ['Home','tab-main','mainMode'], ['ArrowLeft','tab-diary','diaryMode']]) {
          await page.keyboard.press(key);
          await page.locator('#' + panel).waitFor({ state: 'visible' });
          assert.equal(await page.locator('#' + id).getAttribute('aria-selected'), 'true', locale.key);
          assert.equal(await page.locator('#' + id).getAttribute('tabindex'), '0', locale.key);
          assert.equal(await page.locator('[role="tab"][tabindex="0"]').count(), 1, locale.key);
          assert.ok(await page.locator('#' + id).evaluate(el => el === document.activeElement), locale.key + ': keyboard focus');
        }
        // 端末保存地域をわざと別地域にしても実URLが優先する。
        await page.evaluate(() => localStorage.setItem('playpointRegion', 'TW'));
        await page.reload({ waitUntil: 'load' });
        await page.waitForFunction(() => document.querySelector('#currentStatus')?.options.length > 1);
        assert.equal(await page.locator('.region-switch button.active').getAttribute('data-region'), locale.key);
        // 不正な共有条件は既定値で計算しない。両モード・6地域、3つの画面幅を通す。
        const index = results.tabs.length;
        const reverse = index % 2 === 1;
        await page.setViewportSize({ width:[390,768,1280][index % 3], height:900 });
        const query = reverse ? '?mode=reverse&amount=10000&status=9' : '?mode=main&points=100&multiplier=1.23';
        await page.goto(new URL(locale.path + query, baseUrl).href, {waitUntil:'load'});
        const result = page.locator(reverse ? '#reverseResult' : '#result');
        await result.locator('.error-text').waitFor();
        assert.ok((await result.innerText()).trim());
        assert.equal(await result.getAttribute('data-share-url'), null);
        assert.equal(await result.locator('[data-value]').count(), 0);
        const calcButton = page.locator(reverse ? '#reverseCalculateButton' : '#calculateButton');
        await calcButton.click();
        assert.equal(await result.locator('.error-text').count(), 1, '条件未訂正の再計算を既定値で確定しない');
        if (index === 0) {
          for (const args of ['points=10&target=notgold', 'points=0x64', 'points=100&points=250']) {
            await page.goto(new URL(locale.path + '?mode=main&' + args, baseUrl).href, {waitUntil:'load'});
            await page.locator('#result .error-text').waitFor();
          }
        }
        assert.deepEqual(errors, [], locale.key);
        results.tabs.push({ region: locale.key, keyboard: true, pathPriority: true, invalidShareRejected:true });
      }

      // 2つの固定日からGoogle URLと実ダウンロード内容を確認。Googleへ移動しない。
      results.calendar = [];
      for (const fixture of [
        { path: '', now: '2026-10-01T12:00:00Z', start: '20261002T010000Z', end: '20261002T020000Z' },
        { path: 'en/', now: '2026-10-02T15:00:00Z', start: '20261009T140000Z', end: '20261009T150000Z' }
      ]) {
        const { page } = await open(fixture.path, {}, page => page.clock.setFixedTime(new Date(fixture.now)));
        await page.waitForFunction(() => document.querySelector('#currentStatus')?.options.length > 1);
        await page.locator('#tab-diary').click();
        await page.locator('#weekInputs .week-row').first().waitFor();
        const google = new URL(await page.locator('#register-google-cal-btn').getAttribute('href'));
        assert.equal(google.hostname, 'calendar.google.com');
        assert.equal(google.searchParams.get('dates'), fixture.start + '/' + fixture.end);
        const downloadPromise = page.waitForEvent('download');
        // 年間記録/バックアップのdetailsにある実ボタンを開く。
        await page.locator('#download-ical-btn').evaluate(el => { for (let p=el.parentElement;p;p=p.parentElement) if(p.tagName==='DETAILS')p.open=true; });
        await page.locator('#download-ical-btn').click();
        const download = await downloadPromise;
        const bytes = fs.readFileSync(await download.path(), 'utf8');
        assert.ok(bytes.includes('DTSTART:' + fixture.start + '\r\n'));
        assert.ok(bytes.includes('DTEND:' + fixture.end + '\r\n'));
        assert.ok(bytes.includes('RRULE:FREQ=WEEKLY;BYDAY=FR'));
        assert.match(download.suggestedFilename(), /\.ics$/);
        results.calendar.push({ ...fixture, google: true, ics: true });
      }

      // clipboardはテスト内へ差し替え、成功時だけ共通trackを呼ぶ。
      results.embed = [];
      for (const [locale,expected] of [['zh-HK','/hk/'],['en-IN','/in/']]) {
        const {page,errors}=await open('embed.html',{locale}, page => page.addInitScript(() => {
          window.__copies=[];window.__copyEvents=[];
          Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText(value){window.__copies.push(value);return window.__copyReject?Promise.reject(Error('fixture denied')):Promise.resolve();}}});
        }));
        await page.evaluate(()=>{window.PlayPointAnalytics={track:(...args)=>{window.__copyEvents.push(args);return true;}};});
        assert.equal(new URL(await page.locator('#footer-calculator-link').getAttribute('href'),page.url()).pathname,expected);
        await page.locator('#select-lang').selectOption('ja');
        await page.locator('#select-mode').selectOption('reverse');
        await page.locator('#btn-copy').click();
        await page.waitForFunction(()=>window.__copyEvents.length===1);
        assert.equal(await page.evaluate(()=>window.__copies[0]),await page.locator('#code-output').textContent());
        assert.equal(await page.evaluate(()=>window.__copyEvents[0][0]),'widget_code_copied');
        assert.match(await page.locator('#copy-status').innerText(),/HTML/,'コピー後の貼り付け先を案内する');
        await page.evaluate(()=>window.__copyReject=true);
        await page.locator('#btn-copy').click();
        await page.waitForFunction(()=>window.__copies.length===2);
        assert.equal(await page.evaluate(()=>window.__copyEvents.length),1,'失敗コピーを計測しない');
        assert.match(await page.locator('#copy-status').innerText(),/2行とも/,'拒否時は手動コピーを案内する');
        assert.ok(await page.locator('#code-output').evaluate(el=>el.closest('pre')===document.activeElement),'手動コピー対象へフォーカスする');
        await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
        await page.locator('#btn-copy').click();
        assert.match(await page.locator('#copy-status').innerText(),/HTML/,'API非対応でも貼り付け先を案内する');
        assert.equal(await page.evaluate(()=>window.__copyEvents.length),1,'API非対応を成功として計測しない');
        assert.deepEqual(errors,[],'コピーAPI非対応でも未処理例外を出さない');
        results.embed.push({locale,path:expected,successOnly:true,deniedAndUnavailableExplained:true});
      }

      // 成功経路は実ブラウザのクリップボードを読み、コピーした2行をそのまま記事へ貼る。
      {
        const {page,context,errors}=await open('embed.html',{locale:'ja-JP',permissions:['clipboard-read','clipboard-write']});
        await page.bringToFront();
        await page.locator('#select-lang').selectOption('ja');
        await page.locator('#select-mode').selectOption('reverse');
        await page.locator('#btn-copy').click();
        await page.waitForFunction(()=>document.querySelector('#copy-status').textContent.startsWith('コピーしました'));
        const snippet=await page.evaluate(()=>navigator.clipboard.readText());
        assert.equal(snippet.replaceAll('\r\n','\n'),(await page.locator('#code-output').textContent()).replaceAll('\r\n','\n'),'実クリップボードと表示コードが一致する');
        const article=await context.newPage();
        const articleErrors=[];
        article.on('pageerror',e=>articleErrors.push(e.message));
        // 発行URLは保ち、配布JSは検証対象SHAのファイルへ解決する。公開JS自体はembed-widget-smokeが別途検証する。
        await article.route('https://playpoint-sim.com/embed/playpoint-widget.js',route=>route.fulfill({path:path.resolve(__dirname,'../../embed/playpoint-widget.js'),contentType:'text/javascript'}));
        await article.setContent(`<!doctype html><html lang="ja"><body><article><h1>購入予定のポイントを計算</h1>${snippet}</article></body></html>`,{waitUntil:'load'});
        const widget=article.locator('playpoint-widget');
        await widget.locator('#amount').fill('10000');
        await widget.locator('#reverse-status').selectOption('1.5');
        await widget.locator('#calculate').click();
        assert.match(await widget.locator('#result').innerText(),/150\s*pt/,'貼り付けた計算機で1万円・ゴールド→150pt');
        assert.equal(await widget.locator('a').getAttribute('href'),'https://playpoint-sim.com/?entry=widget');
        assert.deepEqual(errors.concat(articleErrors),[],'コピーから貼り付けまでの実行エラー');
        results.embedPaste={realClipboard:true,copiedCodeUnchanged:true,amount:10000,points:150};
      }
    };

    const runBranchB = async () => {
      const { open } = branchB;
      // 比較記事: 目次生成後のDOM、実再計算、読み上げ、狭幅の操作。
      const rounding = await open('articles/2026-07-24-play-points-1-value.html');
      const rp = rounding.page;
      await rp.locator('#rounding-result').waitFor();
      await rp.locator('#rounding-result').scrollIntoViewIfNeeded();
      await rp.waitForFunction(()=>document.querySelector('#rounding-result')?.textContent.trim());
      await rp.waitForFunction(()=>document.querySelector('#rounding-result')?.innerText.trim());
      assert.equal(await rp.locator('.rounding-jump').count(), 1);
      assert.equal(await rp.locator('.article-next-step-cta').count(), 1);
      assert.equal(await rp.locator('.contextual-guide-links.related-links-section').count(), 1);
      assert.match(await rp.locator('#rounding-result').innerText(), /1ポイント多い/);
      assert.equal(await rp.locator('#rounding-result').getAttribute('aria-live'), 'off');
      for (const invalid of ['', '1.5']) {
        await rp.locator('#rounding-price').fill(invalid);
        assert.equal(await rp.locator('#rounding-result').isHidden(), true);
        await rp.locator('#rounding-calculate').click();
        assert.equal(await rp.locator('#rounding-result dl').count(), 0);
        assert.ok((await rp.locator('#rounding-result').innerText()).trim(), '無効な価格を説明する');
      }
      await rp.locator('#rounding-price').fill('200');
      assert.equal(await rp.locator('#rounding-result').isHidden(), true);
      await rp.locator('#rounding-calculate').click();
      assert.match(await rp.locator('#rounding-result').innerText(), /差はありません/);
      assert.equal(await rp.locator('#rounding-result').getAttribute('role'), 'status');
      assert.equal(await rp.locator('#rounding-result').getAttribute('aria-live'), 'polite');
      await rp.locator('#rounding-count').fill('0');
      await rp.locator('#rounding-calculate').click();
      assert.match(await rp.locator('#rounding-result').innerText(), /購入回数/);
      await rp.locator('.reader-toc > summary').click();
      const toc = await rp.locator('.reader-toc a').evaluateAll(nodes => nodes.map(el => {const target=document.querySelector(el.getAttribute('href'));return {href:el.getAttribute('href'),auxiliary:!!target?.closest('.faq,.contextual-guide-links')};}));
      assert.ok(toc.length > 0, '実目次が生成されない');
      assert.ok(toc.every(link => !link.auxiliary), 'FAQ/補助導線が目次へ混入');
      await rp.keyboard.press('Escape');
      results.rounding = [];
      for (const width of [320,390,1280]) {
        await rp.setViewportSize({ width, height: 900 });
        const state = await rp.evaluate(() => ({ overflow: document.documentElement.scrollWidth-innerWidth,
          cells: [...document.querySelectorAll('.rounding-table td')].map(el => ({display:getComputedStyle(el).display,label:getComputedStyle(el,'::before').content})),
          buttons: [...document.querySelectorAll('.rounding-jump__button,.rounding-action')].map(el=>{const r=el.getBoundingClientRect();return {width:r.width,left:r.left,right:r.right,height:r.height};}) }));
        assert.ok(state.overflow<=1, '比較記事の横はみ出し: '+width);
        assert.ok(state.buttons.length>0 && state.buttons.every(r=>r.width>0&&r.height>=40&&r.left>=-1&&r.right<=width+1));
        if(width<=390)assert.ok(state.cells.every(c=>['block','grid'].includes(c.display)&&c.label!=='none'&&c.label!=='normal'), 'カードの項目名欠落');
        results.rounding.push({width,...state});
      }

      // あとがきの戻りボタンは計算機との往復と実コントラストを担当する。
      const info = await open('info.html');
      assert.equal(await info.page.locator('.top-bar,.lang-nav').count(),0);
      assert.equal(await info.page.locator('style[data-weekly-reward-ui]').count(),0);
      await info.page.locator('#btn-back-home').waitFor({state:'visible'});
      for(const width of [320,390,1280]) {
        await info.page.setViewportSize({width,height:900});
        const button=info.page.locator('#btn-back-home');
        const state=await button.evaluate(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {left:r.left,right:r.right,width:r.width,color:s.color,background:s.backgroundColor};});
        assert.ok(state.width>0&&state.left>=-1&&state.right<=width+1);
        assert.notEqual(state.color,state.background,'あとがきの文字と背景が同色');
      }
      await info.page.locator('#btn-back-home').click();
      await info.page.locator('#calculateButton').waitFor({state:'visible'});
      results.info={returnNavigation:true};

      // content-visibilityは先頭を遅延せず、印刷で全sectionを描画する。
      const print = await open('articles/2025-12-25-best-use.html');
      const visibility=()=>[...document.querySelectorAll('.content > .section')].map(el=>getComputedStyle(el).contentVisibility);
      const screen=await print.page.evaluate(visibility);
      assert.ok(screen.length>=3 && screen[0]==='visible' && screen.includes('auto'));
      await print.page.emulateMedia({media:'print'});
      const paper=await print.page.evaluate(visibility);
      assert.ok(paper.every(v=>v==='visible'),'印刷時のsection描画');
      results.print={screen,paper};

      // 初回表示で未描画の画像付き節を越えても、目次のEnterで後半の見出しへ着地する。
      const lateArticle = await open('articles/2026-10-10-diamond-play-pass-value.html');
      const latePage = lateArticle.page;
      await latePage.waitForFunction(()=>document.documentElement.classList.contains('guide-navigation-ready'));
      await latePage.locator('.reader-toc > summary').click();
      await latePage.locator('.reader-toc a[href="#article-section-10"]').focus();
      await latePage.keyboard.press('Enter');
      await latePage.waitForFunction(()=>{
        const heading=document.getElementById('article-section-10');
        if(!heading)return false;
        const bounds=heading.getBoundingClientRect();
        const headerBottom=document.querySelector('.guide-header')?.getBoundingClientRect().bottom || 0;
        return location.hash==='#article-section-10' && bounds.top>=headerBottom-1 && bounds.bottom<=innerHeight+1;
      });
      assert.ok(await latePage.locator('#article-section-10').evaluate(el=>el===document.activeElement),'目次のEnter後は選んだ見出しから読み進められる');
      const captionLayout=await latePage.locator('#breakeven table.reading-responsive-table').evaluate(table=>{
        const caption=table.caption?.getBoundingClientRect();
        return caption ? {tableWidth:table.getBoundingClientRect().width,width:caption.width,height:caption.height} : null;
      });
      assert.ok(captionLayout && captionLayout.tableWidth>0 && captionLayout.width>=captionLayout.tableWidth*0.9 && captionLayout.width<=captionLayout.tableWidth+2 && captionLayout.height>0 && captionLayout.height<captionLayout.width,'スマホの損益表captionが表幅を使い、1文字ずつ縦に折れない: '+JSON.stringify(captionLayout));
      assert.deepEqual(lateArticle.errors,[],'後半の目次移動');
      results.articleAnchor={firstVisit:true,keyboard:true,target:'#article-section-10',viewport:390,captionLayout};

      const home=await open('');
      await home.page.waitForFunction(()=>document.querySelector('#currentStatus')?.options.length>1);
      assert.equal(await home.page.evaluate(()=>performance.getEntriesByType('resource').some(entry=>new URL(entry.name).pathname==='/js/home-experience.js')),false,'初期表示で補助ガイドを先読みしない');
      const lowerRequests=[];
      home.page.on('request',request=>lowerRequests.push(new URL(request.url()).pathname));
      await home.page.locator('#tab-diary').click();
      await home.page.locator('.mode-context-grid').waitFor({state:'visible'});
      results.home=[];
      for(const width of [320,390,760]) {
        await home.page.setViewportSize({width,height:900});
        const state=await home.page.locator('.mode-context-grid').evaluate(el=>({columns:getComputedStyle(el).gridTemplateColumns.split(' ').length,
          links:[...el.querySelectorAll('a')].map(a=>({href:a.href,text:a.textContent,width:a.getBoundingClientRect().width}))}));
        assert.equal(state.columns,width<=340?1:2);
        const targets=state.links.map(link=>new URL(link.href).pathname);
        assert.deepEqual(targets,['/articles/2025-12-25-weekly-reward.html','/articles/2026-08-16-weekly-reward-not-showing.html','/articles/2026-07-31-super-weekly-reward.html','/articles/2026-08-05-play-points-levels-guide.html']);
        assert.ok(state.links.every(link=>link.width>0&&link.text.trim()),JSON.stringify(state));
        results.home.push({width,...state});
      }
      await home.page.locator('#tab-main').click();
      await home.page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
      const back=home.page.locator('#back-to-top');
      await back.waitFor({state:'visible'});
      const backBox=await back.boundingBox();assert.ok(backBox.width>=44&&backBox.height>=44);
      await back.click();
      await home.page.waitForFunction(()=>scrollY===0);
      assert.ok(lowerRequests.includes('/js/home-experience.js'),'モード操作から遅延moduleを読まない');
      for(const width of [390,1280]) {
        await home.page.setViewportSize({width,height:900});
        const links=home.page.locator('.top-bar .header-links a');
        assert.ok(await links.count()>0);
        for(const link of await links.all())assert.equal(await link.isVisible(),true,'現行のヘッダー導線: '+width);
      }

      // 初回画像だけ優先し、後続は実observer通知でロードする。unsafe URLはplaceholderへ。
      const fixture=['../images/game-icons/fgo.webp','../articles/ogp/2025-12-25-best-use.png','https://unsafe.example/image.png','//unsafe.example/x.png','../images/game-icons/../bad.webp'];
      const thumbnails = await open('blog/', {}, async page => {
        await page.addInitScript(() => {
          window.__imageObservers=[];
          window.IntersectionObserver=class {
            constructor(callback){this.callback=callback;this.targets=new Set();window.__imageObservers.push(this);}
            observe(el){this.targets.add(el);} unobserve(el){this.targets.delete(el);} disconnect(){this.targets.clear();}
          };
        });
        await page.route('**/blog/articles.json*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(fixture.map((thumbnail,i)=>({id:'probe-'+i,title:'Audit '+i,date:'2026-09-01',description:'Guide',category:'使い方',file:'../articles/2025-12-25-best-use.html',thumbnail,thumbnailKind:i===0?'app-icon':'generic'})))}));
      });
      await thumbnails.page.waitForFunction(()=>document.querySelectorAll('.article-card').length===5);
      const images=thumbnails.page.locator('.article-card img');
      assert.equal(await images.first().getAttribute('loading'),'eager');
      assert.equal(await images.first().getAttribute('fetchpriority'),'high');
      assert.match(await images.first().getAttribute('src'),/images\/game-icons\/fgo\.webp$/);
      for(let i=1;i<5;i++) {
        assert.equal(await images.nth(i).getAttribute('loading'),'lazy');
        assert.equal(await images.nth(i).getAttribute('fetchpriority'),'low');
        if(i>=2)assert.equal(await images.nth(i).getAttribute('data-src'),'/images/article-placeholder.svg');
      }
      await thumbnails.page.evaluate(()=>{for(const observer of window.__imageObservers){const nodes=[...observer.targets].filter(el=>el.matches('img[data-src]'));if(nodes.length)observer.callback(nodes.map(target=>({target,isIntersecting:true})),observer);}});
      await thumbnails.page.waitForFunction(()=>![...document.querySelectorAll('.article-card img')].some(el=>el.hasAttribute('data-src')));
      assert.ok(await images.evaluateAll(nodes=>nodes.every(el=>new URL(el.src).origin===location.origin)));
      results.thumbnails={count:5,priority:true,deferred:true,unsafeFallback:3};

      // サンプル全12記事の文脈navがanswer/calloutに入らず実リンクとして表示される。
      const contextual = require('../../scripts/article-role-next-action-audit.cjs').articleCorpus(path.resolve(__dirname,'../..'))
        .filter(article=>fs.readFileSync(path.resolve(__dirname,'../..',article.relativePath),'utf8').includes('data-contextual-nav="editorial"'));
      results.contextual=[];
      for(const article of contextual) {
        const {page}=await open(article.relativePath);
        const nav=page.locator('nav[data-contextual-nav="editorial"]');
        assert.equal(await nav.count(),1,article.relativePath);
        assert.equal(await nav.evaluate(el=>!!el.closest('.answer-box,.editorial-answer,.callout')),false,article.relativePath);
        for(const width of [320,1280]) {
          await page.setViewportSize({width,height:900});
          await nav.scrollIntoViewIfNeeded();
          assert.ok(await nav.isVisible(),article.relativePath);
          const link=nav.locator('a').first();
          await link.focus();
          assert.ok(await link.evaluate(el=>el===document.activeElement));
          assert.ok(await nav.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1));
        }
        results.contextual.push(article.relativePath);
      }
      // Official rule copy must also remain rendered and readable at narrow widths.
      results.superTickets=[];
      for(const [locale,country,phrases] of [
        ['en','US',['Tuesday','Thursday','48 hours','eight weeks','gives up the first prize','lower or higher']],
        ['ko','KR',['화요일','목요일','48시간','8주','기존 보상이 사라지고','더 적거나 많을']],
        ['tw','TW',['星期二','星期四','48 小時','8 週','放棄原獎勵','較少或較多']]
      ]){
        const relative=locale+'/articles/google-play-points-super-weekly-reward.html';
        const {page,errors}=await open(relative);
        const section=page.locator('section').filter({has:page.locator('#section-4')});
        for(const width of [320,1280]){
          await page.setViewportSize({width,height:900});await section.scrollIntoViewIfNeeded();
          assert.ok(await section.isVisible(),relative);
          await page.waitForFunction(({selector,phrase})=>document.querySelector(selector)?.closest('section')?.innerText.includes(phrase),{selector:'#section-4',phrase:phrases[0]});
          const text=await section.innerText();for(const phrase of phrases)assert.ok(text.includes(phrase),relative+': '+phrase);
          assert.ok(await section.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1),relative+': overflow');
          const source=page.locator('aside.official-source-note a[href*="answer/9080348"]');
          await source.scrollIntoViewIfNeeded();assert.ok(await source.isVisible(),relative+': source');
          assert.equal(new URL(await source.getAttribute('href')).searchParams.get('co'),'GENIE.CountryCode='+country);
          if(width===320&&artifactDir)await page.screenshot({path:path.join(artifactDir,'super-ticket-'+locale+'.png')});
        }
        assert.deepEqual(errors,[],relative);results.superTickets.push({locale,country,widths:[320,1280],visibleRules:true,source:true});
      }
    };

    await Promise.all([runBranchA(), runBranchB()]);
    const orderedResults = {
      passed: true,
      tabs: results.tabs,
      calendar: results.calendar,
      rounding: results.rounding,
      info: results.info,
      print: results.print,
      articleAnchor: results.articleAnchor,
      home: results.home,
      thumbnails: results.thumbnails,
      embed: results.embed,
      embedPaste: results.embedPaste,
      contextual: results.contextual,
      superTickets: results.superTickets,
    };
    if(artifactDir)fs.writeFileSync(path.join(artifactDir,'ui-contract-report.json'),JSON.stringify(orderedResults,null,2));
    return orderedResults;
  } finally {
    await Promise.all([branchA.close(), branchB.close()]);
  }
}
module.exports={verifyUiContracts};
