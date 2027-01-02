'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { INTERNATIONAL_LOCALES } = require('../../scripts/locale-ids.cjs');

async function verifyDiscoveryControls(page, width) {
  const selectors = width >= 901
    ? ['#sidebar-search-input', '.sidebar-accordion-summary', '#sort-toggle']
    : ['#search-input', '#browse-category-filter', '#sort-toggle'];
  // 幅変更後、対象レイアウトの検索欄が描画された時点で同じ画面の全操作部を測る。
  await page.locator(selectors[0]).waitFor({ state: 'visible', timeout: 10000 });
  const failures = await page.evaluate(selectors => selectors.flatMap(selector => {
    const elements = [...document.querySelectorAll(selector)];
    if (!elements.length) return [{ selector, missing: true }];
    return elements.flatMap(el => {
      const { left, right, height } = el.getBoundingClientRect();
      return left >= 0 && right <= innerWidth && height >= 40 ? [] : [{ selector, left, right, height }];
    });
  }), selectors);
  assert.deepEqual(failures, [], `記事一覧の操作部 ${width}px: ${JSON.stringify(failures)}`);
}

async function verifyReadingWriteLock(browser, baseUrl, blockExternalRequests) {
  const context = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block', reducedMotion:'reduce', locale:'ja-JP' });
  const key = 'playpoint_reading_library_v1', lockName = 'playpoint-storage-write-v1:' + key;
  const errors = [];
  try {
    await blockExternalRequests(context, new URL(baseUrl).origin);
    const paths = ['/articles/2025-12-25-best-use.html','/articles/2025-12-25-campaign.html','/articles/2025-12-25-check-balance.html'];
    const [a,b,c,hub] = await Promise.all(paths.concat('/blog/#reading-library').map(async route => {
      const page = await context.newPage();
      page.on('pageerror',err=>errors.push(err.message));
      const res = await page.goto(new URL(route,baseUrl).href,{waitUntil:'domcontentloaded'});
      assert(res?.ok(),route+' did not load');
      return page;
    }));
    await hub.waitForFunction(({key,paths})=>paths.every(path=>JSON.parse(localStorage.getItem(key) || '{}').recent?.some(item=>item.path===path)),{key,paths});
    // Hold the real lock so both independent transactions are queued before either can read/write.
    await hub.evaluate(name=>new Promise(started=>{
      window.__readingHold = navigator.locks.request(name,()=>new Promise(release=>{window.__readingRelease=release;started();}));
    }),lockName);
    const save = page => page.locator('[data-reading-tools] button');
    async function pending(n) {
      const end = Date.now()+5000;
      do {
        if (await hub.evaluate(async ({name,n})=>(await navigator.locks.query()).pending.filter(l=>l.name===name).length>=n,{name:lockName,n})) return;
        await new Promise(resolve=>setTimeout(resolve,25));
      } while (Date.now()<end);
      throw Error('Reading lock waiters were not observed: '+n);
    }
    const release = () => hub.evaluate(()=>{window.__readingRelease(); return window.__readingHold;});
    await Promise.all([save(a).click(),save(b).click()]);
    await pending(2);
    const state=()=>hub.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    assert.equal((await state()).saved.length,0,'Pending bookmarks must not write before obtaining the lock');
    await release();
    await hub.waitForFunction(({key,paths})=>paths.slice(0,2).every(path=>JSON.parse(localStorage.getItem(key)).saved.some(i=>i.path===path)),{key,paths});
    await Promise.all([a,b].map(p=>p.locator('[data-reading-tools] button[aria-pressed="true"]').waitFor({state:'visible'})));
    // A third article waiting to be added must not be swept up by an already confirmed clear.
    const clear = hub.locator('[data-reading-focus="clear:saved"]');
    await clear.waitFor({state:'attached'});
    await hub.evaluate(name=>new Promise(started=>{window.__readingHold=navigator.locks.request(name,()=>new Promise(release=>{window.__readingRelease=release;started();}));}),lockName);
    await save(c).click(); await pending(1);
    hub.once('dialog',dialog=>dialog.accept());
    await clear.evaluate(el=>el.click());
    await pending(2);
    await release();
    await hub.waitForFunction(({key,path})=>{const s=JSON.parse(localStorage.getItem(key));return s.saved.length===1 && s.saved[0].path===path;},{key,path:paths[2]});
    assert.equal((await state()).recent.length,3,'Clearing saved articles must preserve history');
    assert.deepEqual(errors,[]);
    return { tabs:4, parallelBookmarks:2, clearOnlyConfirmedSnapshot:true, historyPreserved:true };
  } finally { await context.close(); }
}

// 同じPR Gate/本番ブラウザsuiteに統合。外部広告は押さず、故障条件はこのcontextだけへ注入する。
async function verifyReadingUi(browser, baseUrl, blockExternalRequests, artifactDir, { syntheticFixtures = true } = {}) {
  const origin = new URL(baseUrl).origin;
  const report = { themes: [], interactions: {}, faults: {}, storage: {}, scope: 'browser; third-party responses stubbed; synthetic storage only' };
  report.syntheticReaderFixtures = syntheticFixtures ? 'included' : 'covered-by-pr-gate';
  const contexts = [];
  let lastPage;
  async function context() {
    const value = await browser.newContext({ locale:'ja-JP', timezoneId:'Asia/Tokyo', viewport:{width:390,height:844}, colorScheme:'light', reducedMotion:'reduce' });
    contexts.push(value); await blockExternalRequests(value,origin); return value;
  }
  async function goto(page, route) {
    lastPage = page;
    const response = await page.goto(new URL(route,baseUrl).href,{waitUntil:'domcontentloaded',timeout:45000});
    assert(response?.ok(), route + ' HTTP failure');
  }
  async function waitNavigationLayout(page) {
    // 幅変更の直後はCSSが先に切り替わり、matchMediaの通知でDOMが移動する。
    await page.waitForFunction(() => {
      if (!document.documentElement.classList.contains('guide-navigation-enabled')) return true;
      const menu = document.getElementById('guide-menu');
      const navigation = document.querySelector('.ja-global-nav,.top-bar');
      const mobile = matchMedia(document.documentElement.classList.contains('guide-article-header') ? '(max-width:950px)' : '(max-width:760px)').matches;
      return menu && navigation && menu.contains(navigation) === mobile && (mobile || !menu.open);
    });
  }
  async function openMenu(page) {
    await waitNavigationLayout(page);
    if (await page.locator('.guide-nav-button[aria-controls="guide-menu"]:visible').count() && !(await page.locator('#guide-menu').evaluate(el=>el.open))) await page.locator('[aria-controls="guide-menu"]').click();
  }
  async function closeMenu(page) { if (await page.locator('#guide-menu[open]').count()) await page.keyboard.press('Escape'); }
  async function chooseTheme(page) {
    if (await page.locator('#guide-menu #theme-toggle').count()) await openMenu(page);
    const settings=page.locator('.guide-menu-group').filter({has:page.locator('#theme-toggle')});
    if (await settings.count() && !(await settings.evaluate(el=>el.open))) await settings.locator('summary').click();
    await page.locator('#theme-toggle').click(); await closeMenu(page);
  }
  async function cards(page) {
    await page.locator('.article-card').first().waitFor({state:'visible',timeout:30000});
    // 初期カードは台帳より先に読める。操作・カテゴリの検証は取得完了を待つ。
    await page.waitForFunction(() =>
      document.querySelector('#browse-category-filter option[value="ゲーム別課金"]')
      && document.querySelector('#browse-category-filter')?.dataset.bound === 'true'
      && document.querySelector('#article-grid')?.getAttribute('aria-busy') !== 'true'
      && document.querySelector('#search-input')?.disabled === false,
      null, {timeout:30000});
  }
  async function openOptionalFilters(page) {
    await page.locator('#sort-toggle').waitFor({state:'visible',timeout:10000});
  }
  async function palette(page, selectors, { settle = false } = {}) {
    return page.evaluate(({ selectors, settle }) => {
      const rgb = color => (color.match(/[\d.]+/g)||[]).map(Number).slice(0,3);
      const luminance = color => rgb(color).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
      const sample = () => selectors.flatMap(selector=>{
        const elements=[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
        if(!elements.length) return [{selector,missing:true}];
        return elements.map((el,index)=>{
          let parent=el, bg='rgb(255, 255, 255)';
          while(parent) { const c=getComputedStyle(parent).backgroundColor; if(c!=='rgba(0, 0, 0, 0)'&&c!=='transparent'){bg=c;break;} parent=parent.parentElement; }
          const fg=getComputedStyle(el).color, a=luminance(fg),b=luminance(bg);
          return {selector,index,fg,bg,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
        });
      });
      if (!settle) return sample();
      // 対象の文字色・背景色が描画上安定してから同時に採色する。
      // 合格する色を待つ処理ではない。安定した低コントラストは従来どおり不合格にする。
      return new Promise((resolve, reject) => {
        let frameId, timer, previous, stableFrames = 0;
        const colorProperties = new Set(['color', 'background', 'background-color', 'backgroundColor', '-webkit-text-fill-color', 'webkitTextFillColor', 'WebkitTextFillColor']);
        const finish = (error, values) => {
          clearTimeout(timer);
          cancelAnimationFrame(frameId);
          if (error) reject(error); else resolve(values);
        };
        const frame = () => {
          try {
            const values = sample(), signature = JSON.stringify(values);
            const transitioning = selectors.some(selector => [...document.querySelectorAll(selector)].filter(element =>
              element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden').some(element => {
              for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
                if (ancestor.getAnimations?.().some(animation => {
                  if (animation.playState !== 'running' && !animation.pending) return false;
                  if (colorProperties.has(animation.transitionProperty)) return true;
                  return animation.effect?.getKeyframes?.().some(keyframe =>
                    Object.keys(keyframe).some(property => colorProperties.has(property)));
                })) return true;
              }
              return false;
            }));
            stableFrames = !transitioning && signature === previous ? stableFrames + 1 : 0;
            previous = signature;
            if (stableFrames >= 3) return finish(null, values);
            frameId = requestAnimationFrame(frame);
          } catch (error) { finish(error); }
        };
        timer = setTimeout(() => finish(new Error('Text palette did not settle within 10000 ms')), 10000);
        frameId = requestAnimationFrame(frame);
      });
    }, { selectors, settle });
  }
  try {
    // 台帳の通信を止めても、最初の12件の本文・リンクを利用できる。
    const delayed = await context(), initialPage = await delayed.newPage();
    let releaseCatalog;
    const catalogReady = new Promise(resolve => { releaseCatalog = resolve; });
    await delayed.route('**/blog/articles.json*', async route => { await catalogReady; await route.continue(); });
    await goto(initialPage, 'blog/');
    await initialPage.locator('[data-blog-initial-card]').first().waitFor({state:'visible'});
    assert.equal(await initialPage.locator('.article-card').count(),12);
    const firstCard = await initialPage.locator('.article-card').first().elementHandle();
    const initialTitle = await firstCard.$eval('h3', node => node.textContent);
    assert(initialTitle.trim(), '台帳の追加通信前に見出しを読める');
    assert(!(await initialPage.locator('#search-input').isDisabled()), '初期表示の検索欄は台帳待機中も入力を受け付ける');
    assert(await initialPage.locator('#browse-category-filter').evaluate(el => el.dataset.bound !== 'true'), '台帳の取得前は一覧操作の初期化が完了していない');
    await initialPage.locator('#search-input').focus();
    releaseCatalog();
    await cards(initialPage);
    await initialPage.locator('.pagination-next').waitFor({state:'visible'});
    assert(await firstCard.evaluate(node => node.isConnected), '同じ初期カードを通信後に作り直さない');
    assert.equal(await initialPage.locator('.article-card').first().locator('h3').textContent(), initialTitle);
    await delayed.close();
    const offline = await context(), offlinePage = await offline.newPage();
    await offline.route('**/blog/articles.json*', route => route.fulfill({status:503,body:'unavailable'}));
    await goto(offlinePage, 'blog/');
    await offlinePage.locator('.error-state').waitFor({state:'visible'});
    assert.equal(await offlinePage.locator('.article-card').count(),12,'通信失敗時も記事リンクを残す');
    await offlinePage.locator('#retry-load').click();
    assert.equal(await offlinePage.locator('.article-card').count(),12,'再試行中も記事リンクを残す');
    await offline.close();
    report.interactions.initialCards = { count:12, retainedAfterCatalog:true, retainedOnFailure:true };

    if (syntheticFixtures) {
      // 配信の切替中に、番号付きページのHTMLよりも古い記事台帳が届く状況を再現する。
      const stale = await context(), listing = await stale.newPage();
      const oldCatalog = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../blog/articles.json'), 'utf8')).slice(0, 12);
      const route = 'blog/page/2/';
      const expected = new URL(route, baseUrl).pathname;
      const checkAddress = async () => {
        assert.equal(new URL(listing.url()).pathname, expected);
        assert.equal(await listing.locator('link[rel="canonical"]').getAttribute('href'), 'https://playpoint-sim.com' + expected);
      };
      let attempts = 0, staleResponses = 2;
      await stale.route('**/blog/articles.json*', request => {
        attempts++;
        return attempts <= staleResponses ? request.fulfill({ json: oldCatalog }) : request.continue();
      });
      await goto(listing, route);
      await listing.locator('#retry-load').waitFor({ state: 'visible' });
      await checkAddress();
      assert.equal(attempts, 2, '自動再取得は1回まで');
      assert.equal(await listing.locator('#article-grid a[data-blog-initial-card]').count(), 12);
      assert.equal(await listing.locator('.pagination-static-nav .pagination-prev').getAttribute('href'), '/blog/');
      await listing.locator('#retry-load').click();
      await cards(listing);
      await checkAddress();
      assert.equal(await listing.locator('.pagination-page-input').inputValue(), '2');
      assert.equal(await listing.locator('.error-state').count(), 0);
      assert.equal(attempts, 3);
      attempts = 0;
      staleResponses = 1;
      await goto(listing, route);
      await cards(listing);
      await checkAddress();
      assert.equal(attempts, 2, '再取得に成功したらそのまま操作できる');
      await listing.locator('.pagination-prev').click();
      assert.equal(new URL(listing.url()).pathname, '/blog/');
      await stale.close();
      report.interactions.staleCatalog = { retainedStaticPage: true, manualRecovery: true, automaticRecovery: true };
    }
    const c = await context(), page = await c.newPage();
    await goto(page,'blog/'); await cards(page);
    async function verifyArticleNavigation() {
      const unprotected = await page.evaluate(() => [...document.querySelectorAll('a[href]')]
        .filter(link => new URL(link.href).origin === location.origin && link.dataset.googleVignette !== 'false')
        .map(link => link.getAttribute('href')));
      assert.deepEqual(unprotected, [], 'Guide navigation and dynamically rendered results must not trigger vignette ads');
    }
    await verifyArticleNavigation();
    for (const width of [390,1024]) {
      await page.setViewportSize({width,height:844});
      await waitNavigationLayout(page);
      for (const theme of ['light','dark']) {
        if (await page.locator('html').getAttribute('data-reading-theme') !== theme) await chooseTheme(page);
        // The attribute changes synchronously, but color-scheme style resolution can finish on the next paint.
        // Wait for the actual requested surface; an attribute-only match cannot prove that the theme works.
        await page.waitForFunction(t=>{
          if(document.documentElement.dataset.readingTheme!==t) return false;
          const channels=getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g)?.slice(0,3).map(Number)||[];
          return channels.length===3 && (t==='dark' ? Math.max(...channels)<128 : Math.min(...channels)>180);
        },theme,{timeout:10000});
        const brand = page.locator('.guide-header .brand');
        const brandText = await brand.innerText();
        assert(await brand.isVisible() && brandText.includes('Play Points') && brandText.includes('まとめニュース'),`${theme}/${width}: header brand must be visible`);
        const searchSelector = width >= 901 ? '#sidebar-search-input' : '#search-input';
        const selectors = ['h1','.article-card h3','.article-card time','#sort-toggle',searchSelector];
        if(await page.locator('.card-category:visible').count()) selectors.push('.card-category');
        const samples = await palette(page, selectors, { settle: true });
        for(const sample of samples) assert(!sample.missing && sample.ratio>=4.5,`${theme}/${width}: ${JSON.stringify(sample)}`);
        const bg = await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
        report.themes.push({width,theme,bg,samples});
        await page.screenshot({path:path.join(artifactDir,`reading-blog-${theme}-${width}.png`)});
      }
    }
    assert.notEqual(report.themes[0].bg,report.themes[1].bg,'Theme must change the actual outer surface');
    await page.reload({waitUntil:'domcontentloaded'}); await cards(page);
    assert.equal(await page.locator('html').getAttribute('data-reading-theme'),'dark','Theme persisted across reload');
    await page.setViewportSize({width:390,height:844});
    // 計算機案内が遅れて届いても、選択済みの記事カードを作り直さない。
    let releaseCalculators;
    const calculatorReady = new Promise(resolve => { releaseCalculators = resolve; });
    await page.route('**/blog/game-calculators.json', async route => {
      const response = await route.fetch();
      await calculatorReady;
      await route.fulfill({ response });
    });
    // 新着記事の追加順に依存せず、画像を持つ公開ゲーム記事を検証する。
    await goto(page,'blog/'); await cards(page);
    assert(await page.locator('#game-title-filter').isHidden(), '通常はゲーム選択を表示しない');
    const order = await page.evaluate(()=>({
      search:document.querySelector('#search-input')?.getBoundingClientRect().top,
      category:document.querySelector('#browse-category-filter')?.getBoundingClientRect().top,
      list:document.querySelector('.article-list-heading')?.getBoundingClientRect().top
    }));
    assert(order.search <= order.category && order.category < order.list,'Discovery order: '+JSON.stringify(order));
    await page.locator('#browse-category-filter').selectOption('ゲーム別課金');
    const gameFilter = page.locator('#game-title-filter');
    await gameFilter.waitFor({ state: 'visible', timeout: 10000 });
    await gameFilter.locator('option[value="FGO"]').waitFor({ state: 'attached', timeout: 10000 });
    await gameFilter.selectOption('FGO');
    await page.waitForFunction(() => new URL(location.href).searchParams.get('game') === 'FGO');
    await cards(page);
    assert.equal(await gameFilter.inputValue(), 'FGO', 'Game selection matches the URL');
    assert.equal(await page.locator('.reader-hub-entry').isVisible(), false, 'ゲーム絞り込み中は入門案内を畳む');
    assert.equal(await page.locator('.hub-access-row').isVisible(), false, 'ゲーム絞り込み中は上部の再訪案内を畳む');
    const stableArticle = await page.locator('.article-card').first().elementHandle();
    releaseCalculators();
    await page.locator('.game-search-links a[href="/games/fgo/"]').waitFor({ state: 'visible', timeout: 10000 });
    assert(await stableArticle.evaluate(el => el.isConnected), '計算機案内の到着で記事カードを交換しない');
    await verifyArticleNavigation();
    report.interactions.vignetteProtectedNavigation = true;
    await page.unroute('**/blog/game-calculators.json');
    report.interactions.lateCalculatorLinks = true;
    // 実画像をスクロールで読み込み、1px placeholderを合格にしない。
    const images = page.locator('.card-thumb--app-icon img');
    assert(await images.count()>0,'Known game filter must expose a real app icon');
    for(let i=0;i<await images.count();i++) {
      const image=images.nth(i); await image.scrollIntoViewIfNeeded();
      await image.evaluate(img=>new Promise((resolve,reject)=>{
        const end=Date.now()+15000;
        const check=()=>{if(img.currentSrc.includes('/images/game-icons/')&&img.complete&&img.naturalWidth>1){img.decode().then(resolve,reject);return;}if(Date.now()>end){reject(Error('Real thumbnail did not decode'));return;}setTimeout(check,50);};check();
      }));
    }
    report.interactions.decodedIcons = await images.count();
    await goto(page,'blog/'); await cards(page);
    const responsive=[];
    for(const width of [320,360,412,421,480,600,640,760,768,1024]) {
      await page.setViewportSize({width,height:844});
      await verifyDiscoveryControls(page, width);
      const state=await page.evaluate(()=>({
        overflow:document.documentElement.scrollWidth>innerWidth,
        controls:[...document.querySelectorAll('.guide-nav-button')].filter(el=>el.getClientRects().length).every(el=>{const r=el.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth;}),
        firstArticleY:document.querySelector('.article-card').getBoundingClientRect().top+scrollY,
        menuRight:(()=>{
          const button=document.querySelector('.guide-nav-button[aria-controls="guide-menu"]');
          const brand=document.querySelector('.guide-header .brand');
          if(!button||!brand) return null;
          return button.getBoundingClientRect().left > brand.getBoundingClientRect().right;
        })()
      }));
      assert(!state.overflow&&state.controls,`Responsive overflow at ${width}: ${JSON.stringify(state)}`);
      if(width<=760) {
        const visualCards=await page.evaluate(()=>[...document.querySelectorAll('.article-card--visual')].map(card=>({
          titleWidth:card.querySelector('h3').getBoundingClientRect().width,
          titleLeft:card.querySelector('h3').getBoundingClientRect().left,
          titleRight:card.querySelector('h3').getBoundingClientRect().right,
          titleTop:card.querySelector('h3').getBoundingClientRect().top,
          imageTop:card.querySelector('.card-thumb').getBoundingClientRect().top,
          imageRight:card.querySelector('.card-thumb').getBoundingClientRect().right,
          cardRight:card.getBoundingClientRect().right,
          cardWidth:card.getBoundingClientRect().width,
          imageFrames:card.querySelectorAll('.card-thumb img').length
        })));
        assert(visualCards.length>0&&visualCards.every(card=>card.titleWidth>=150&&card.titleLeft>=card.imageRight+8&&card.titleRight<=card.cardRight+1&&card.imageFrames===1&&Math.abs(card.titleTop-card.imageTop)<=1),`スマホの記事は画像と見出しを同じ開始行に揃え、見出しの可読幅を確保する: ${width}: ${JSON.stringify(visualCards)}`);
      } else if(width<1024) {
        const visualCards=await page.evaluate(()=>[...document.querySelectorAll('.article-card--visual')].map(card=>({
          cardLeft:card.getBoundingClientRect().left,
          cardRight:card.getBoundingClientRect().right,
          titleWidth:card.querySelector('h3').getBoundingClientRect().width,
          titleLeft:card.querySelector('h3').getBoundingClientRect().left,
          titleRight:card.querySelector('h3').getBoundingClientRect().right,
          titleTop:card.querySelector('h3').getBoundingClientRect().top,
          imageBottom:card.querySelector('.card-thumb').getBoundingClientRect().bottom,
          imageFrames:card.querySelectorAll('.card-thumb img').length
        })));
        assert(visualCards.length>=2&&visualCards.every(card=>card.titleWidth>=115&&card.titleLeft>=card.cardLeft-1&&card.titleRight<=card.cardRight+1&&card.imageFrames===1&&card.titleTop>=card.imageBottom-1),`タブレットの記事は2列縦型カードで画像下に十分な見出し幅を確保する: ${width}: ${JSON.stringify(visualCards)}`);
      }
      if(width<=760) {
        assert(state.firstArticleY<650, `スマホの初期画面に記事が入る: ${width}: ${state.firstArticleY}`);
        const entry = await page.locator('.reader-hub-entry a').first().boundingBox();
        assert(entry&&entry.y>=0&&entry.y+entry.height<=844&&entry.x>=0&&entry.x+entry.width<=width&&entry.height>=44,`記事トップの入門入口を最初の画面で開ける: ${width}`);
        assert(state.menuRight===true,`Mobile menu button must sit to the right of the centered brand at ${width}`);
      } else {
        assert(await page.locator('.reader-hub-entry a').first().isVisible(),'PCでも入門案内を開ける');
      }
      responsive.push({width,discoveryFit:true,...state});
    }
    report.interactions.responsive=responsive;
    await page.setViewportSize({width:390,height:844});

    await openMenu(page);
    const destinations=page.locator('.ja-global-nav a');
    assert.equal(await destinations.count(),7);
    await destinations.first().focus();
    await page.keyboard.press('Tab');
    assert(await destinations.nth(1).evaluate(el=>el===document.activeElement),'Primary navigation follows the visible order');
    await closeMenu(page);
    assert.equal(await page.locator('main').evaluate(el=>el.inert),false);
    await page.locator('.pagination-next').focus(); await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('.pagination-page-input')?.value==='2');
    assert(await page.locator('.article-card').first().evaluate(el=>el===document.activeElement),'New page begins at its first article');
    await page.keyboard.press('Tab');
    assert(await page.locator('.article-card').nth(1).evaluate(el=>el===document.activeElement),'Keyboard continues through the new results');
    await page.locator('.pagination-next').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('.pagination-page-input')?.value==='3');
    await page.locator('.pagination-page-input').fill('１'); await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('.pagination-page-input')?.value==='1');
    assert(await page.locator('.article-card').first().evaluate(el=>el===document.activeElement),'Page jump focuses the first result');
    for(const [raw,expected] of [['-1','1'],['2.7','1'],['９９９',null]]) {
      await goto(page,`blog/?page=${encodeURIComponent(raw)}`); await cards(page);
      const actual=await page.locator('.pagination-page-input').inputValue();
      const total=(await page.locator('.pagination-page-total').textContent()).trim();
      assert.equal(actual,expected||total);
      assert.equal(new URL(page.url()).pathname,actual==='1'?'/blog/':`/blog/page/${actual}/`,'Static URL matches displayed page');
      assert.equal(new URL(page.url()).searchParams.get('page'),null,'Legacy page query is normalized');
    }
    // 表記・条件・履歴が変わっても、次に読みたい記事へ直接進める。
    await goto(page,'blog/?sort=updated'); await cards(page);
    await page.locator('.pagination-next').click();
    await page.waitForFunction(()=>new URL(location.href).pathname==='/blog/page/2/');
    await page.goBack();
    await page.waitForFunction(()=>new URL(location.href).pathname==='/blog/');
    await page.locator('#search-input').fill('ポイントが消えた');
    await page.waitForFunction(()=>document.querySelector('#sort-toggle')?.value==='relevance');
    assert.match(await page.locator('.article-card').first().getAttribute('href'),/points-disappeared/);
    await page.locator('#sort-toggle').selectOption('newest');
    await page.locator('#search-input').fill('ニケ 月パス');
    await page.waitForFunction(()=>document.querySelector('#sort-toggle')?.value==='relevance');
    assert(await page.locator('#game-title-filter').isHidden(), 'キーワード検索だけならゲーム選択は隠れたまま');
    assert.equal(await page.locator('.reader-hub-entry').isVisible(),false,'検索中は入門案内を畳む');
    assert.equal(await page.locator('.reader-question-links').count(),0,'ノイズになる質問リンク枠を表示しない');
    await page.reload({waitUntil:'domcontentloaded'}); await cards(page);
    assert.equal(await page.locator('.reader-hub-entry').isVisible(),false,'再読込でも絞り込み表示を復元');
    await page.locator('.filter-reset-inline').click();
    const readerEntry = page.locator('.reader-hub-entry');
    assert(await readerEntry.locator('a').first().isVisible(),'解除すると入門案内の入口を戻す');
    assert.equal(await readerEntry.locator('a').count(),4,'目的別の4入口が表示される');
    assert(await page.locator('#reading-library summary').isHidden(),'保存記事は検索結果の前に出さない');
    await openMenu(page);
    assert(await page.locator('#reading-library summary').isVisible(),'メニューから保存記事へ進める');
    await closeMenu(page);
    await page.locator('#search-input').fill('ニケ 月パス');
    await page.waitForFunction(()=>document.querySelector('#sort-toggle')?.value==='relevance');
    await page.setViewportSize({width:1264,height:552}); await waitNavigationLayout(page);
    await goto(page,'blog/?q=' + encodeURIComponent('ニケ 月パス') + '&game=NIKKE'); await cards(page);
    assert.equal(await page.locator('#game-title-filter').inputValue(),'NIKKE','旧ゲームURLを復元する');
    const facet=page.locator('.guide-hub-sidebar .sidebar-browse-category[data-topic="ゲーム別課金"]');
    await facet.click();
    assert.equal(new URL(page.url()).searchParams.get('game'),'NIKKE');
    assert.equal(new URL(page.url()).searchParams.get('pp_q'),'ニケ 月パス');
    assert.equal(await facet.locator('.sidebar-browse-count').textContent(),'1');
    await goto(page,'blog/?sort=updated'); await cards(page);
    await page.evaluate(()=>{scrollTo(0,0);document.activeElement.blur();});
    await page.keyboard.press('Tab');
    assert(await page.locator('.hub-skip-link').evaluate(el=>el===document.activeElement),'First keyboard stop bypasses repeated navigation');
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.activeElement?.id==='article-list-title');
    const firstTitle=await page.locator('.article-card h3').first().boundingBox();
    assert(firstTitle.y+firstTitle.height<=552,'記事一覧へ進むと短いPC画面でも最初の見出しを読める');
    await page.setViewportSize({width:390,height:844}); await waitNavigationLayout(page);
    await openMenu(page);
    assert(await page.locator('#reading-library summary').isVisible(),'スマホもメニューから保存記事へ進める');
    await closeMenu(page);
    report.interactions.readerFlow={history:true,relevance:true,conditions:true,skip:true,mobileLibrary:true};
    // 本文索引が遅れても、検索結果の2ページ目を暫定件数で1ページ目にしない。
    const pagedContext = await context(), paged = await pagedContext.newPage();
    await paged.route('**/blog/article-search-index.json', async route => {
      await new Promise(resolve => setTimeout(resolve, 350));
      await route.continue();
    });
    const searchPage = 'blog/?q=Play+Pass&sort=updated&page=2';
    async function assertRestoredSearchPage() {
      await cards(paged);
      assert.equal(await paged.locator('#search-input').inputValue(), 'Play Pass');
      assert.equal(await paged.locator('#sort-toggle').inputValue(), 'updated');
      assert.equal(await paged.locator('.pagination-page-input').inputValue(), '2');
      assert.equal(new URL(paged.url()).searchParams.get('page'), '2');
      return paged.locator('.article-card').first().getAttribute('href');
    }
    await goto(paged, searchPage);
    const pageTwoArticle = await assertRestoredSearchPage();
    // 同じ共有条件を物理的な2ページ目のURLで開いても、本文索引・現在ページが一致する。
    await goto(paged, 'blog/page/2/?q=Play+Pass&sort=updated&page=2');
    assert.equal(await assertRestoredSearchPage(), pageTwoArticle, '深いURLでも索引と記事を正しく対応付ける');
    await paged.reload({waitUntil:'domcontentloaded'});
    assert.equal(await assertRestoredSearchPage(), pageTwoArticle, '再読込後も同じ2ページ目を表示する');
    await paged.locator('.article-card').first().click();
    await paged.waitForURL(url => /\/articles\/[^/]+\.html$/.test(url.pathname));
    await paged.goBack({waitUntil:'domcontentloaded'});
    assert.equal(await assertRestoredSearchPage(), pageTwoArticle, '記事から戻っても同じ2ページ目を表示する');
    await goto(paged, 'blog/?q=Play+Pass&sort=updated&page=999'); await cards(paged);
    assert.equal(await paged.locator('.pagination-page-input').inputValue(), (await paged.locator('.pagination-page-total').textContent()).trim(), '本文検索の全件数が確定してから上限ページへ補正する');
    await goto(paged, 'blog/?q=nonexistent-query-xyz123&page=999');
    await paged.locator('.empty-state').waitFor({state:'visible'});
    assert.equal(new URL(paged.url()).searchParams.has('page'), false, '0件では存在しないページ番号を残さない');
    await goto(paged, 'blog/page/2/'); await cards(paged);
    const deepInput = paged.locator('#sidebar-search-input:visible, #search-input:visible').first();
    await deepInput.focus();
    await paged.waitForFunction(()=>Boolean(window.__playpointSearchIndexCache?.['/blog/']));
    await deepInput.fill('329回以内');
    await paged.locator('.article-card[href*="fgo/pity-cost"]').waitFor({state:'visible'});
    report.interactions.searchPageRestoration={delayedIndex:true,reload:true,articleBack:true,outOfRange:true,empty:true};
    // 入力途中の履歴ではなく、検索前と確定した検索結果を往復できる。
    await goto(page,'blog/'); await cards(page);
    for (const query of ['ポイント','ポイント 期限','ポイント 有効期限']) {
      await page.locator('#search-input').fill(query);
      await page.waitForFunction(q=>new URL(location.href).searchParams.get('pp_q')===q,query);
    }
    await page.goBack();
    await page.waitForFunction(()=>document.querySelector('#search-input').value==='');
    await page.goForward();
    await page.waitForFunction(()=>document.querySelector('#search-input').value==='ポイント 有効期限');
    await page.locator('.filter-reset-inline').click();
    assert.equal(await page.locator('.reader-question-links').count(),0,'おすすめリンク枠は置かない');
    await openMenu(page);
    assert.equal(await page.locator('.reader-question-links').count(),0,'メニュー内にもノイズ枠を出さない');
    await closeMenu(page);
    await goto(page,'latest/#next-campaign-title');
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForFunction(()=>{const r=document.querySelector('#next-campaign-title')?.getBoundingClientRect();return r && r.top>=document.querySelector('.guide-header').getBoundingClientRect().bottom && r.top<innerHeight/2;});

    for (const slug of ['ranks','using-points','troubleshooting']) {
      await goto(page,`guides/${slug}/`); await page.evaluate(()=>document.fonts.ready);
      for (const theme of ['light','dark']) {
        if (await page.evaluate(()=>document.documentElement.dataset.readingTheme)!==theme) await chooseTheme(page);
        for (const item of await palette(page,['.reader-guide h1','.hero .reader-source'])) assert(item.ratio>=4.5,`${slug} ${theme} ${item.selector}: ${item.ratio}`);
      }
      await page.locator('.reader-guide-order a').first().click();
      await page.waitForFunction(()=>{const h=document.querySelector(location.hash)?.querySelector('h2');return h && h.getBoundingClientRect().top>=document.querySelector('.guide-header').getBoundingClientRect().bottom;});
      assert(await page.evaluate(()=>document.activeElement===document.querySelector(location.hash)),`${slug}: destination receives keyboard focus`);
    }
    await goto(page,'latest/');
    await page.locator('.benefit-audience summary').click();
    for (const theme of ['light','dark']) {
      if (await page.evaluate(()=>document.documentElement.dataset.readingTheme)!==theme) await chooseTheme(page);
      for (const item of await palette(page,['.benefit-audience-controls label'])) assert(item.ratio>=4.5,`Benefit label ${theme}: ${item.ratio}`);
      // 別のタブへマウス・フォーカスを移しても、選択中と同じ塗りつぶしにしない。
      const selectedTab = page.getByRole('tab', { name:'すべて', exact:true });
      const otherTab = page.getByRole('tab', { name:'終了', exact:true });
      await selectedTab.click();
      await otherTab.hover();
      await page.keyboard.press('Tab');
      await otherTab.focus();
      for (const item of await palette(page,['.benefit-tabs [role="tab"]'])) assert(item.ratio>=4.5,`Benefit tab hover/focus ${theme}: ${JSON.stringify(item)}`);
      const tabState = await page.evaluate(() => {
        const selected = document.querySelector('.benefit-tabs [aria-selected="true"]');
        const other = document.querySelector('#benefit-tab-ended');
        return {
          count:document.querySelectorAll('.benefit-tabs [aria-selected="true"]').length,
          selectedBg:getComputedStyle(selected).backgroundColor,
          otherBg:getComputedStyle(other).backgroundColor,
          focus:other.matches(':focus-visible'),
          outline:getComputedStyle(other).outlineStyle,
          outlineWidth:parseFloat(getComputedStyle(other).outlineWidth)
        };
      });
      assert.equal(tabState.count,1,'選択中のタブは1つ');
      assert.notEqual(tabState.selectedBg,tabState.otherBg,`${theme}: hoverで二重選択に見える`);
      assert(tabState.focus && tabState.outline!=='none' && tabState.outlineWidth>=3,`${theme}: キーボードフォーカスを枠で示す`);
    }
    await page.locator('#benefit-rank').selectOption('bronze');
    await page.locator('#benefit-pass').selectOption('no');
    assert.equal(await page.locator('[data-benefit-id="weekly-points"]').isVisible(),false);
    assert.equal(await page.locator('[data-benefit-id="play-pass"]').isVisible(),false);
    assert(await page.locator('[data-benefit-id="personal-promotion"]').isVisible());
    await page.locator('#benefit-rank').selectOption('gold');
    assert(await page.locator('[data-benefit-id="weekly-points"]').isVisible());
    await page.locator('[data-clear-audience]').click();
    assert(await page.locator('[data-benefit-id="play-pass"]').isVisible());
    await goto(page,'articles/2026-09-19-play-points-calendar-schedule-guide.html');
    const calendar=page.locator('[data-reader-calendar]');
    await calendar.locator('input[value="weekly"]').check();
    const downloading=page.waitForEvent('download');
    await calendar.getByRole('button',{name:'選んだ確認日を保存する'}).click();
    const downloaded=await downloading;
    assert.equal(downloaded.suggestedFilename(),'playpoint-check-dates.ics');
    assert.equal(await downloaded.failure(),null);
    report.interactions.followthrough={searchHistory:true,campaignArrival:true,guideThemes:true,guideAnchors:true,benefitFilter:true,calendarDownload:true};
    await goto(page,'blog/'); await cards(page);
    await page.locator('.reader-hub-entry a[href="/articles/2025-12-25-getting-started.html"]').click();
    await page.waitForURL('**/articles/2025-12-25-getting-started.html');
    await goto(page,'articles/2026-08-16-play-pass-worth-it.html#play-pass-basics');
    await page.locator('#play-pass-basics').waitFor({state:'visible'});
    assert.equal(new URL(page.url()).hash,'#play-pass-basics');
    assert.equal(await page.locator('.breadcrumbs-wrapper a').first().getAttribute('href'),'/blog/');
    await page.locator('.reader-followthrough a[href$="#reader-calendar-title"]').click();
    await page.locator('[data-reader-calendar]').waitFor({state:'visible'});
    assert.equal(new URL(page.url()).hash,'#reader-calendar-title');
    report.interactions.questionToAction=true;
    await goto(page,'blog/'); await cards(page);
    const articleRequests = [];
    const recordArticleRequest = request => articleRequests.push(new URL(request.url()).pathname);
    page.on('request', recordArticleRequest);
    await goto(page,'games/fgo/pity-cost/');
    await page.locator('[data-reading-theme-toggle]').waitFor({state:'attached'});
    page.off('request', recordArticleRequest);
    assert(!articleRequests.includes('/blog/articles.json'), '静的関連記事がある本文では一覧データを取得しない');
    assert(!articleRequests.includes('/js/article-search.js'), '本文では一覧用の検索コードを読み込まない');
    assert.equal(await page.locator('html').getAttribute('data-reading-theme'),'dark','Theme carried into game article');
    for(const sample of await palette(page,['h1','.breadcrumbs-wrapper span:last-child','.reading-metadata summary','.pack-table tbody td','.cta-btn'])) assert(sample.ratio>=4.5,JSON.stringify(sample));
    await page.locator('.reading-table-compact').first().waitFor({state:'attached'});
    assert.equal(await page.locator('.breadcrumbs-wrapper span:last-child').innerText(),'この記事');
    for(const width of [320,390,768,1280]) {
      await page.setViewportSize({width,height:844});
      const tables=await page.locator('.pack-table').evaluateAll(tables=>tables.map(table=>({w:table.getBoundingClientRect().width,available:table.parentElement.clientWidth,scroll:table.parentElement.scrollWidth})));
      assert(tables.every(t=>t.scroll<=t.available+2),`All three columns visible at ${width}: ${JSON.stringify(tables)}`);
      const intro = await page.locator('.article-header-meta').evaluate(el => {
        const date = el.querySelector('summary').getBoundingClientRect(), save = el.querySelector('button').getBoundingClientRect();
        return { date: {top:date.top,right:date.right}, save: {top:save.top,left:save.left}, scroll:el.scrollWidth, available:el.clientWidth };
      });
      assert(Math.abs(intro.date.top-intro.save.top)<=4 && intro.date.right<=intro.save.left+1,`Date and save fit one row at ${width}: ${JSON.stringify(intro)}`);
      assert(intro.scroll<=intro.available+2,`Article header fits at ${width}`);
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('.reading-metadata summary').click();
    assert(await page.locator('.reading-metadata [data-article-date="official-verified"]').isVisible(),'Official verification date remains accessible');
    await page.locator('.reading-metadata summary').click();
    await page.screenshot({path:path.join(artifactDir,'reading-game-390.png')});
    const save=page.locator('[data-reading-tools] button');
    // 同じ記事を別タブが先に保存した直後、表示前の保存操作を逆向きにしない。
    await page.evaluate(() => {
      const api = window.PlayPointReading;
      api.makeStore(localStorage).setSaved({ path: '/games/fgo/pity-cost/', title: document.querySelector('main h1, h1').textContent.trim() }, true);
    });
    await save.click();
    await save.and(page.locator('[aria-pressed="true"]')).waitFor({state:'visible'});
    await goto(page,'blog/#reading-library');
    await page.locator('#reading-library[open]').waitFor({state:'visible'});
    assert(await page.locator('#reading-library a[href="/games/fgo/pity-cost/"]').count()>0,'Saved game article discoverable');
    assert(await page.locator('[data-reading-resume] a[href="/games/fgo/pity-cost/"]').isVisible(),'前回読んだ記事から再開できる');
    const prior=await page.evaluate(()=>JSON.parse(localStorage.getItem('playpoint_reading_library_v1')));
    const failedHistoryChange = await page.evaluate(async () => {
      const key = 'playpoint_reading_library_v1', raw = localStorage.getItem(key), original = Storage.prototype.setItem;
      const checkbox = document.querySelector('#reading-library input[type=checkbox]');
      try {
        Storage.prototype.setItem = function (name, value) {
          if (this === localStorage && name === key) throw new DOMException('capacity', 'QuotaExceededError');
          return original.call(this, name, value);
        };
        checkbox.click();
        const status = document.querySelector('#reading-library [role=status]');
        const deadline = performance.now() + 3000;
        while (!status.textContent && performance.now() < deadline) await new Promise(resolve=>setTimeout(resolve,20));
        return { checked: document.querySelector('#reading-library input[type=checkbox]').checked, unchanged: raw === localStorage.getItem(key), error: status.textContent };
      } finally { Storage.prototype.setItem = original; }
    });
    assert(failedHistoryChange.checked && failedHistoryChange.unchanged && failedHistoryChange.error, 'Failed history setting must not display a false opt-out');
    await page.locator('#reading-library input[type=checkbox]').click();
    await page.waitForFunction(()=>document.querySelector('#reading-library input[type=checkbox]')?.checked === false);
    assert(await page.locator('[data-reading-resume]').isHidden(),'履歴停止中は再開欄を表示しない');
    const paused=await page.evaluate(()=>JSON.parse(localStorage.getItem('playpoint_reading_library_v1')));
    assert.deepEqual(paused.recent,prior.recent,'Stopping history does not erase past visits');
    const clearRecent=page.getByRole('button',{name:'すべて削除',exact:true}).nth(1);
    page.once('dialog',dialog=>dialog.dismiss()); await clearRecent.click();
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('playpoint_reading_library_v1')).recent),prior.recent);
    page.once('dialog',dialog=>dialog.accept()); await clearRecent.click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('playpoint_reading_library_v1')).recent.length===0);
    const cleared=await page.evaluate(()=>JSON.parse(localStorage.getItem('playpoint_reading_library_v1')));
    assert.equal(cleared.recent.length,0); assert.deepEqual(cleared.saved,prior.saved);
    report.storage.pausePreservesHistory=true; report.storage.confirmedClear=true;
    report.interactions.modal = report.interactions.pagination = report.interactions.urlNormalization = report.interactions.savedRoundTrip = true;

    if (await page.locator('html').getAttribute('data-reading-theme') === 'dark') await chooseTheme(page);
    // 主計算機の目的別モードと地域選択を、ガイド用メニューから独立して確認する。
    await goto(page,'');
    for (const width of [320,390,1280]) {
      await page.setViewportSize({width,height:844});
      await page.locator('#calculateButton').waitFor({state:'visible'});
      assert.equal(await page.locator('#guide-menu,.guide-calculator-header').count(),0,'Calculator has no guide menu');
      // 2026-12-14 ユーザー明示指示により改称。記事改修で意図せず変えない。
      assert.equal(await page.locator('#tab-main').innerText(),'目標ランクまでの金額');
      assert.equal(await page.locator('#tab-reverse').innerText(),'この課金で何ポイント？');
      assert(await page.locator('.top-bar .region-switch').isVisible(),'Region selector remains on the page');
      assert(await page.locator('.top-bar .header-links a[href$="blog/"]').isVisible(),'Article link remains on the page');
    }
    report.interactions.calculatorHeaderRestored = true;
    await page.setViewportSize({width:390,height:844});
    const mobilePages = [['blog','blog/'],['article','articles/2026-09-26-pokemon-sleep-play-points-coupon.html']];
    report.interactions.mobileNavigation = [];
    for (const [name,route] of mobilePages) {
      await goto(page,route);
      await page.locator('.guide-nav-button').first().waitFor({state:'visible'});
      if (name === 'blog') await cards(page);
      await page.evaluate(()=>scrollTo(0,0));
      await openMenu(page);
      assert.equal(await page.locator('#guide-menu').evaluate(el=>el.matches(':modal')),true);
      await page.screenshot({path:path.join(artifactDir,`mobile-${name}-menu-390.png`)});
      // ネイティブdialogはブラウザのアドレスバーへの移動を許す。
      // 文書にフォーカスがある間、背後のページへ漏れないことを検証する。
      for (const key of ['Tab', 'Shift+Tab']) for (let i=0;i<25;i++) {
        await page.keyboard.press(key);
        const focus = await page.locator('#guide-menu').evaluate(el => ({
          modal: el.matches(':modal'), inside: el.contains(document.activeElement),
          browserChrome: !document.hasFocus() && document.activeElement === document.body,
          active: document.activeElement?.outerHTML.slice(0,200)
        }));
        assert(focus.modal && (focus.inside || focus.browserChrome),'Menu must isolate page focus: '+JSON.stringify(focus));
      }
      await page.locator('#guide-menu .guide-close').focus();
      await closeMenu(page);
      assert(await page.locator('[aria-controls="guide-menu"]').evaluate(el=>el===document.activeElement),'Closing restores the menu button');
      await openMenu(page); await page.setViewportSize({width:1024,height:844});
      await waitNavigationLayout(page);
      assert.equal(await page.locator('#guide-menu').evaluate(el=>el.open),false);
      assert.equal(await page.locator('#guide-menu .ja-global-nav,#guide-menu .top-bar').count(),0,'Desktop restores the existing navigation');
      await page.setViewportSize({width:320,height:844}); await openMenu(page);
      assert(await page.locator('#guide-menu').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Small menu does not overflow');
      await closeMenu(page); await page.setViewportSize({width:390,height:844});
      if (name==='article') {
        assert.equal(await page.locator('.guide-header [aria-controls="guide-toc"]').count(),0,'記事の目次は本文に置く');
        const searchButton=page.locator('[aria-controls="guide-search"]');
        const searchRect=await searchButton.boundingBox(), menuRect=await page.locator('[aria-controls="guide-menu"]').boundingBox();
        assert(searchRect.x<menuRect.x,'記事検索は左、メニューは右');
        await searchButton.click();
        await page.waitForFunction(()=>document.activeElement?.id==='guide-search-input');
        await page.locator('#guide-search-input').fill('原神 空月');
        await page.locator('#guide-search .guide-search-result').first().waitFor({state:'visible'});
        assert((await page.locator('#guide-search .guide-search-result').first().textContent()).includes('空月'),'一覧と同じ複合検索で記事を探せる');
        await page.locator('#guide-search-input').fill('存在しない記事zz987');
        await page.waitForFunction(()=>document.querySelector('.guide-search-status').textContent.includes('該当する記事がありません'));
        await page.keyboard.press('Escape');
        assert(await searchButton.evaluate(el=>el===document.activeElement),'検索を閉じると検索ボタンへ戻る');
        await page.setViewportSize({width:768,height:844}); await waitNavigationLayout(page);
        assert(await searchButton.isVisible(),'タブレットでも検索を直接開ける');
        await openMenu(page);
        const menuBounds=await page.locator('#guide-menu').boundingBox();
        assert(Math.abs(menuBounds.x+menuBounds.width-768)<2,'記事メニューは右側から開く');
        await closeMenu(page); await page.setViewportSize({width:390,height:844}); await waitNavigationLayout(page);
        await page.locator('.reader-toc > summary').click();
        await page.screenshot({path:path.join(artifactDir,'mobile-article-toc-390.png')});
        await page.locator('.reader-toc a[href="#article-section-2"]').click();
        await page.waitForFunction(()=>{const y=document.getElementById('article-section-2').getBoundingClientRect().top;return y>=55&&y<200;});
        assert(await page.locator('#article-section-2').evaluate(el=>el===document.activeElement),'TOC puts focus on the chosen heading');
        for(const width of [320,390]) { await page.setViewportSize({width,height:844}); assert(await page.locator('[data-reading-table]').evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+2)),'Two-column table remains readable'); }
      }
      await page.evaluate(()=>scrollTo(0,0));
      const shots=[];
      for(let index=0;index<50;index++) {
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        const state=await page.evaluate(()=>({y:scrollY,height:innerHeight,bottom:document.documentElement.scrollHeight,overflow:document.documentElement.scrollWidth>innerWidth+1}));
        assert(!state.overflow,`${name}: horizontal page overflow`);
        await page.screenshot({path:path.join(artifactDir,`mobile-${name}-scroll-${String(index).padStart(2,'0')}.png`)});
        shots.push(state);
        if(state.y+state.height>=state.bottom-2) break;
        await page.evaluate(()=>scrollBy({top:innerHeight-80,behavior:'instant'}));
      }
      assert(shots.at(-1).y+shots.at(-1).height>=shots.at(-1).bottom-2,'Screenshots reach the end of '+name);
      report.interactions.mobileNavigation.push({name,shots});
    }

    // 架空の表・強制した通信障害・合成の検索順位はPRで再現する。本番では実カタログの操作を検査する。
    if (syntheticFixtures) {
      const fixturePage = await page.context().newPage();
      try {
        const { scrollWithArrow } = require('./accessibility-browser.cjs');
        await fixturePage.setContent('<style>button,input{height:44px}</style><input id="sidebar-search-input" hidden><button class="sidebar-accordion-summary">分類</button><button id="sort-toggle">順序</button><pre tabindex="0" style="width:80px;overflow:auto"><span style="display:block;width:500px">code</span></pre>');
        await fixturePage.evaluate(() => requestAnimationFrame(() => requestAnimationFrame(() => {
          document.querySelector('input').hidden = false;
        })));
        await verifyDiscoveryControls(fixturePage, 1024);
        await fixturePage.locator('#sort-toggle').evaluate(el => { el.style.height = '20px'; });
        await assert.rejects(verifyDiscoveryControls(fixturePage, 1024), /"height":20/);
        await fixturePage.locator('.sidebar-accordion-summary').evaluate(el => el.remove());
        await assert.rejects(verifyDiscoveryControls(fixturePage, 1024), /"missing":true/);

        const region = fixturePage.locator('pre');
        await region.focus();
        for (const width of [320, 1440]) {
          await fixturePage.setViewportSize({ width, height: 844 });
          const right = await scrollWithArrow(fixturePage, region, 'ArrowRight', 'fixture');
          const left = await scrollWithArrow(fixturePage, region, 'ArrowLeft', 'fixture');
          assert.ok(right > left);
        }
        await region.evaluate(el => el.addEventListener('keydown', event => event.preventDefault()));
        fixturePage.setDefaultTimeout(500);
        await assert.rejects(scrollWithArrow(fixturePage, region, 'ArrowRight', 'fixture'), /fixture ArrowRight.*"focused":true.*Timeout/s);
        report.interactions.responsiveMeasurement = true;
      } finally {
        await fixturePage.close();
      }
      // 画面外の表を強制計測せず、接近・幅変更・履歴復帰でも操作を準備できる。
      const tableContext = await context();
      await tableContext.addInitScript(() => {
        const native = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth');
        window.__tableMeasurements = [];
        Object.defineProperty(Element.prototype, 'scrollWidth', { ...native, get() {
          if (this.hasAttribute('data-reading-table')) window.__tableMeasurements.push(this.id);
          return native.get.call(this);
        } });
      });
      const tablePage = await tableContext.newPage();
      const tableFixture = '/articles/reading-table-performance-fixture.html';
      await tablePage.route(new URL(tableFixture, baseUrl).href, route => route.fulfill({contentType:'text/html',body:
        '<html><head><style>table{min-width:900px}.table-wrap{overflow:auto}.spacer{height:12000px}.section{content-visibility:auto;contain-intrinsic-size:auto 480px}</style></head><body><article class="content"><section class="section"><div class="table-wrap" id="near"><table><tr><td>A</td><td>B</td><td>C</td></tr></table></div></section><div class="spacer"></div><section class="section"><div class="table-wrap" id="far"><table><tr><td>D</td><td>E</td><td>F</td></tr></table></div></section></article><script src="/js/reading-experience.js"></script></body></html>'}));
      await goto(tablePage, tableFixture);
      await tablePage.locator('#near[tabindex="0"]').waitFor();
      assert.equal(await tablePage.evaluate(()=>window.__tableMeasurements.includes('far')),false,'Offscreen table must not force initial layout');
      await tablePage.locator('#far').scrollIntoViewIfNeeded();
      await tablePage.locator('#far[tabindex="0"][role="region"]').waitFor();
      await tablePage.locator('#far').focus(); await tablePage.keyboard.press('ArrowRight');
      await tablePage.waitForFunction(()=>document.getElementById('far').scrollLeft>0);
      await tablePage.setViewportSize({width:1280,height:844});
      await tablePage.waitForFunction(()=>!document.getElementById('far').hasAttribute('tabindex'));
      await tablePage.evaluate(()=>{dispatchEvent(new PageTransitionEvent('pagehide'));dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});
      await tablePage.setViewportSize({width:320,height:844});
      await tablePage.locator('#far[tabindex="0"]').waitFor();
      await tablePage.addInitScript(()=>{window.IntersectionObserver=undefined;});
      await goto(tablePage,tableFixture);
      await tablePage.locator('#far[tabindex="0"]').waitFor({state:'attached'});
      report.interactions.tableVisibility = report.interactions.tableResize = report.interactions.tableHistoryRestore = report.interactions.tableObserverFallback = true;

      // 三つの同意状態と、故障条件は専用context。実ユーザーの保存データを利用しない。
      const f = await context();
      await f.addInitScript(()=>{
        const Native=window.IntersectionObserver; window.__readingObservers=[];
        window.IntersectionObserver=class extends Native {
          constructor(callback, options){super(callback,options);this.targets=new Set();window.__readingObservers.push(this);}
          observe(el){this.targets.add(el);return super.observe(el);}
          unobserve(el){this.targets.delete(el);return super.unobserve(el);}
          disconnect(){this.targets.clear();return super.disconnect();}
        };
      });
      let indexAllowed=false,indexAttempts=0;
      await f.route('**/blog/article-search-index.json*',async route=>{indexAttempts++;if(!indexAllowed)return route.fulfill({status:200,contentType:'application/json',body:'{"articles":[]}'});return route.continue();});
      await f.route(/\/images\/game-icons\/fgo(?:-2x)?\.webp(?:\?.*)?$/,route=>route.fulfill({status:404,body:'fixture image failure'}));
      const fault=await f.newPage(),faultErrors=[];fault.on('pageerror',e=>faultErrors.push(e.message));
      await goto(fault,'blog/?game=FGO');await cards(fault);
      const faultImageSelector = '.article-card[href*="fgo/pity-cost"] .card-thumb img';
      // 記事が増えて表示順が変わっても、読者が対象カードまでスクロールした場合を確認する。
      await fault.locator(faultImageSelector).scrollIntoViewIfNeeded();
      await fault.waitForFunction(selector => {
        const image = document.querySelector(selector);
        return image?.currentSrc.endsWith('/images/article-placeholder.svg') && image.complete && image.naturalWidth > 0;
      }, faultImageSelector);
      await fault.evaluate(()=>{
        const analytics=window.PlayPointAnalytics;
        window.__auditSearchEvents=[];
        window.PlayPointAnalytics={...analytics,track(name,params){if(name==='search')window.__auditSearchEvents.push(params);}};
      });
      await fault.locator('#search-input').fill('329回以内');
      await fault.locator('#body-search-notice button').waitFor({state:'visible'});
      await fault.waitForFunction(()=>window.__auditSearchEvents.length>0);
      assert.equal(await fault.evaluate(()=>Object.hasOwn(window.__auditSearchEvents.at(-1),'results_count')),false,'不完全な索引の件数を送信しない');
      indexAllowed=true; await fault.locator('#body-search-notice button').click();
      await fault.locator('.article-card[href*="fgo/pity-cost"]').waitFor({state:'visible'});
      assert(indexAttempts>=2,'Index retries after incomplete response');
      await fault.locator('#search-input').fill('no-match-fixture-987xyz');
      await fault.waitForFunction(()=>window.__auditSearchEvents.at(-1)?.results_count===0);
      await fault.locator('#article-result-status button').click(); await cards(fault);
      await openOptionalFilters(fault);
      for(let i=0;i<20;i++) await fault.locator('#sort-toggle').selectOption(i%2?'newest':'oldest');
      assert(await fault.evaluate(()=>window.__readingObservers.every(o=>[...o.targets].every(t=>t.isConnected))),'Detached image targets are released');
      assert.equal(faultErrors.length,0,JSON.stringify(faultErrors));
      report.faults = {indexAttempts,localImageFallback:true,observerCleanup:true,uncaughtErrors:faultErrors};

      const modalContext = await context();
      try {
        const modalPage = await modalContext.newPage();
        let failFull, modalAttempts = 0;
        const waitFailure = new Promise(resolve => { failFull = resolve; });
        await modalPage.route('**/blog/article-search-index.json*', async route => {
          modalAttempts++;
          if (modalAttempts === 1) {
            await waitFailure;
            return route.fulfill({status:503,body:'temporarily unavailable'});
          }
          if (modalAttempts === 2) {
            const payload = await (await route.fetch()).json();
            payload.articles[0].sections = [null]; // 先頭だけ欠けても壊れた本文をcacheへ昇格させない。
            return route.fulfill({status:200,contentType:'application/json',json:payload});
          }
          return route.continue();
        });
        await goto(modalPage, 'articles/2025-12-25-best-use.html');
        await modalPage.locator('[aria-controls="guide-search"]').first().click();
        try {
          await modalPage.locator('#guide-search-input').fill('Play Pass');
          await modalPage.locator('#guide-search .guide-search-result').first().waitFor({state:'visible'});
        } finally { failFull(); }
        const retry = modalPage.locator('#guide-search .guide-search-retry');
        await retry.waitFor({state:'visible'});
        await modalPage.locator('#guide-search-input').fill('329回以内');
        assert.match(await modalPage.locator('#guide-search .guide-search-status').innerText(), /検索を読み込めませんでした/);
        await retry.click();
        await retry.waitFor({state:'visible'});
        assert.equal(modalAttempts, 2, '破損した200応答の後でも、もう一度試せる');
        assert.equal(await modalPage.evaluate(()=>Boolean(window.__playpointSearchIndexCache?.['/blog/'])),false);
        await retry.click();
        await modalPage.locator('#guide-search .guide-search-result[href*="fgo/pity-cost"]').waitFor({state:'visible'});
        assert.equal(modalAttempts,3);
        assert.equal(await retry.isVisible(), false);
      } finally { await modalContext.close(); }

      // 異なる関連度・公開日・更新日を持つ合成レコードで、成功検索の実際の順を比較。
      const sortContext=await context();
      const fixture=[
        {id:'old',title:'Old guide',description:'auditneedle',date:'2025-12-25',modified:'2026-09-18',category:'使い方',tags:[],file:'../articles/2025-12-25-best-use.html',thumbnail:'../ogp.png'},
        {id:'new',title:'auditneedle new guide',description:'New guide',date:'2026-09-13',modified:'2026-09-13',category:'使い方',tags:[],file:'../games/fgo/pity-cost/index.html',thumbnail:'../ogp.png'}
      ];
      await sortContext.route('**/blog/articles.json*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(fixture)}));
      await sortContext.route('**/blog/article-search-index.json*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({version:1,locale:'ja',articleCount:fixture.length,articles:fixture.map(item=>({title:item.title,path:new URL(item.file,new URL('blog/',baseUrl)).pathname,sections:[{id:'fixture',heading:'Details',text:'Fixture body'}]}))})}));
      const sp=await sortContext.newPage();await goto(sp,'blog/?q=auditneedle');await cards(sp);
      await openOptionalFilters(sp);
      const orders={};
      for(const [mode,expected] of [['relevance','fgo/pity-cost'],['oldest','2025-12-25-best-use'],['newest','fgo/pity-cost'],['updated','2025-12-25-best-use']]) {
        await sp.locator('#sort-toggle').selectOption(mode);
        orders[mode]=await sp.locator('.article-card').first().getAttribute('href');
        assert(orders[mode].includes(expected),`${mode} returned ${orders[mode]}`);
      }
      await sp.locator('#sort-toggle').selectOption('oldest');
      await goto(sp,'blog/');await cards(sp);assert.equal(await sp.locator('#sort-toggle').inputValue(),'oldest');
      await goto(sp,'blog/?sort=newest');await cards(sp);assert.equal(await sp.locator('#sort-toggle').inputValue(),'newest');
      report.interactions.sorts=orders;report.interactions.savedSort=true;
    }

    const storageContext=await context();
    await storageContext.addInitScript(()=>{localStorage.setItem('playpoint_reading_library_v1','{broken');});
    const st=await storageContext.newPage();await goto(st,'blog/#reading-library');
    const recover=st.getByRole('button',{name:'退避して保存機能を初期化'});await recover.waitFor({state:'visible'});
    st.once('dialog',dialog=>dialog.accept());await recover.click();
    await st.waitForFunction(()=>{try { return Array.isArray(JSON.parse(localStorage.getItem('playpoint_reading_library_v1'))?.saved); }catch{return false;}});
    const recovered=await st.evaluate(()=>({raw:JSON.parse(localStorage.getItem('playpointReadingLibraryRecoveryV1')).raw,state:JSON.parse(localStorage.getItem('playpoint_reading_library_v1'))}));
    assert.equal(recovered.raw,'{broken');assert.equal(recovered.state.saved.length,0);
    report.storage.backupRecovery=true;
    if (syntheticFixtures) report.storage.concurrentWrites = await verifyReadingWriteLock(browser, baseUrl, blockExternalRequests);
    // 内部のif文ではなく、実ページの通信とDOMで海外記事の境界を守る。
    const intlContext=await context(), ip=await intlContext.newPage();
    report.interactions.internationalResources=[];
    for(const locale of INTERNATIONAL_LOCALES) {
      const requests=[];
      const record=request=>requests.push(new URL(request.url()).pathname);
      ip.on('request',record);
      await goto(ip,`${locale}/articles/google-play-points-weekly-reward.html`);
      await ip.waitForLoadState('load');
      ip.off('request',record);
      assert(requests.includes('/blog/article.js'),locale+': article runtime was not exercised');
      assert(!requests.includes('/blog/articles.json'),locale+': Japanese article catalog must not be requested');
      assert(!requests.includes('/js/article-search.js'),locale+': hub-only search code must not be requested');
      assert.equal(await ip.locator('#article-nav').count(),0,locale+': empty previous/next navigation remains');
      report.interactions.internationalResources.push({locale,unusedRequests:0});
      // ゲーム・購入目的・全文検索を組み合わせ、ゼロ件から元へ戻せることを実操作で確認。
      await goto(ip,`${locale}/articles/`);
      const visibleGuides=ip.locator('[data-guide-grid] [data-guide-card]:visible');
      const initialCount=await visibleGuides.count();
      const gameGuides=ip.locator('[data-guide-grid] [data-guide-card][data-category="games"]');
      const gamePaths=await gameGuides.evaluateAll(cards=>cards.map(card=>card.getAttribute('href')).sort());
      assert(gamePaths.some(href=>href.endsWith('/monster-hunter-now-web-store-vs-google-play.html')),locale+': Monster Hunter Now is in the game catalog');
      const noGameIdGuide=gameGuides.and(ip.locator('[href="/'+locale+'/articles/pokemon-sleep-premium-pass-plans.html"]'));
      assert.equal(await noGameIdGuide.count(),1,locale+': Pokémon Sleep is in the game category');
      assert.equal(await noGameIdGuide.locator('[data-game]').count(),0,locale+': Pokémon Sleep exercises games without a named-game ID');
      const game=ip.locator('[data-guide-game]'),topic=ip.locator('[data-guide-topic]');
      await ip.locator('[data-guide-more] > summary').click();
      assert.equal(await game.isVisible(),true,locale+': additional filters open on request');
      await game.focus();await ip.keyboard.press('Home');await ip.keyboard.press('ArrowDown');
      await ip.waitForFunction(()=>document.querySelector('[data-guide-game]').value==='games');
      const filteredPages=[];
      const collectPageHrefs=async()=>{
        const hrefs=await visibleGuides.evaluateAll(cards=>cards.map(card=>card.getAttribute('href')));
        assert(hrefs.length<=12,locale+': keyboard game filter page exceeds 12 cards');
        return hrefs;
      };
      filteredPages.push(...await collectPageHrefs());
      const pageButtons=ip.locator('[data-guide-pagination] button.pagination-page');
      const remainingPages=await pageButtons.evaluateAll(buttons=>buttons.map(button=>button.textContent.trim()));
      for(const pageNumber of remainingPages){
        await pageButtons.filter({hasText:new RegExp(`^${pageNumber}$`)}).click();
        await ip.waitForFunction(expected=>document.querySelector('[data-guide-pagination] .pagination-page.is-current')?.textContent.trim()===expected,pageNumber);
        filteredPages.push(...await collectPageHrefs());
      }
      assert.equal(new Set(filteredPages).size,filteredPages.length,locale+': keyboard game filter has duplicate hrefs across pages');
      const filteredPaths=filteredPages.sort();
      assert(filteredPaths.includes('/'+locale+'/articles/pokemon-sleep-premium-pass-plans.html'),locale+': All game guides includes Pokémon Sleep without a named-game ID');
      assert.deepEqual(filteredPaths,gamePaths,locale+': keyboard game filter shows all and only game guides');
      await game.selectOption('pokepoke');await topic.selectOption('trial');
      assert.equal(await visibleGuides.count(),1,locale+': game + trial');
      assert.match(await visibleGuides.first().getAttribute('href'),/pokemon-tcg-pocket-premium-pass/);
      assert.equal(new URL(ip.url()).searchParams.get('game'),'pokepoke');
      assert.equal(new URL(ip.url()).searchParams.get('topic'),'trial');
      await ip.reload({waitUntil:'domcontentloaded'});
      await ip.waitForFunction(()=>document.querySelector('[data-guide-game]').value==='pokepoke');
      assert.equal(await topic.inputValue(),'trial');
      assert.equal(await visibleGuides.count(),1,locale+': reload restores filters');
      await game.selectOption('umamusume');
      assert.equal(await visibleGuides.count(),0,locale+': unrelated trial must not match');
      assert.equal(await ip.locator('[data-guide-empty]').isVisible(),true);
      await ip.locator('.search-recovery button').filter({hasText: /other guides|다른 가이드|其他指南/}).click();
      assert.equal(await game.inputValue(),'umamusume');
      assert.equal(await topic.inputValue(),'all');
      assert.equal(await visibleGuides.count(),1,locale+': recovery preserves current game');
      await topic.selectOption('trial');
      await ip.locator('.search-recovery button').filter({hasText: /Reset search|검색·분류 초기화|清除搜尋與篩選/}).click();
      assert.equal(await game.inputValue(),'all');assert.equal(await topic.inputValue(),'all');
      assert.equal(await visibleGuides.count(),initialCount,locale+': reset restores all guides');
      await game.selectOption('umamusume');
      const query={en:'Daily Carat',ko:'먼슬리 우마',tw:'每日寶石包'}[locale];
      await ip.locator('[data-guide-search]').fill(query);
      await ip.waitForFunction(()=>document.querySelector('[data-guide-grid] .intl-guide-card__excerpt'));
      assert.equal(await visibleGuides.count(),1,locale+': full-text search with game filter');
      assert.match(await visibleGuides.first().getAttribute('href'),/umamusume-umasuku/);
      assert.equal(new URL(ip.url()).searchParams.get('pp_q'),query);
      await ip.reload({waitUntil:'domcontentloaded'});
      await ip.waitForFunction(()=>document.querySelector('[data-guide-grid] .intl-guide-card__excerpt'));
      assert.equal(await ip.locator('[data-guide-search]').inputValue(),query);
      assert.equal(await visibleGuides.count(),1,locale+': shared URL restores text and game');
      await goto(ip, locale+'/articles/?pp_q='+encodeURIComponent({en:'gift card',ko:'기프트카드',tw:'禮物卡'}[locale])+'&sort=newest');
      await ip.waitForFunction(()=>document.querySelector('[data-guide-grid] .intl-guide-card__excerpt') && document.querySelector('[data-guide-result]')?.getAttribute('aria-busy')==='false');
      const secondPage=ip.locator('[data-guide-pagination] .pagination-page').filter({hasText:/^2$/});
      await secondPage.click();
      assert.equal(new URL(ip.url()).searchParams.get('sort'),'newest',locale+': explicit newest survives pagination');
      const secondHref=await visibleGuides.first().getAttribute('href');
      await ip.reload({waitUntil:'domcontentloaded'});
      await ip.waitForFunction(()=>document.querySelector('[data-guide-pagination] [aria-current="page"]')?.textContent.trim()==='2');
      await ip.waitForFunction(()=>document.querySelector('[data-guide-grid] .intl-guide-card__excerpt') && document.querySelector('[data-guide-result]')?.getAttribute('aria-busy')==='false');
      assert.equal(await ip.locator('[data-guide-sort]').inputValue(),'newest');
      assert.equal(await visibleGuides.first().getAttribute('href'),secondHref,locale+': reloaded search keeps order');
      report.interactions.internationalResources.at(-1).gameDiscovery=true;
    }
    if (syntheticFixtures && new Set(['127.0.0.1', 'localhost']).has(new URL(baseUrl).hostname)) {
      // 実索引を使い、タイトルだけでは1件の共有検索を通信失敗から回復させる。
      const terms = { en: 'receipt', ko: '영수증', tw: '收據' };
      const viewports = [{width:390,height:844},{width:1024,height:768},{width:1366,height:900}];
      report.interactions.internationalSearchRecovery = [];
      for (const locale of INTERNATIONAL_LOCALES) for (const viewport of viewports) {
        const label = locale + ' ' + viewport.width + 'x' + viewport.height;
        const searchContext = await browser.newContext({ viewport, hasTouch: viewport.width === 390, serviceWorkers: 'block' });
        try {
          await blockExternalRequests(searchContext, origin);
          const page = await searchContext.newPage();
          let attempts = 0, unblock;
          const hold = new Promise(resolve => { unblock = resolve; });
          await page.route('**/'+locale+'/articles/article-search-index.json*', async route => {
            attempts++;
            if (attempts === 1) return route.fulfill({status:503,body:'temporary unavailable'});
            await hold;
            return route.continue();
          });
          const cards = page.locator('[data-guide-grid] [data-guide-card]:not([hidden])');
          try {
            await goto(page, locale + '/articles/?q=' + encodeURIComponent(terms[locale]) + '&page=2');
            await page.waitForFunction(() => document.querySelector('[data-guide-grid]')?.dataset.paginationReady === 'true');
            assert.equal(await cards.count(), 1, label + ': one fallback result');
            assert.equal(new URL(page.url()).searchParams.get('page'), '2', label + ': shared page persisted');
          } finally { unblock(); }
          await page.waitForFunction(() => document.querySelector('[data-guide-pagination] [aria-current="page"]')?.textContent.trim() === '2', null, {timeout:10000});
          assert.equal(attempts, 2, label + ': exactly one retry');
          assert.match(await page.locator('[data-guide-page-summary]').innerText(), /13[–-]\d+/, label + ': results begin at 13');
          const count = await cards.count();
          assert(count > 0 && count <= 12, label + ': second page contains 1–12 results');
          assert.equal(await page.locator('[data-guide-search]').inputValue(), terms[locale], label + ': preserves search query');
          report.interactions.internationalSearchRecovery.push({ locale, ...viewport, attempts, page:2, count });
          console.log('ok - Intl search retry and shared page 2:', label);
        } finally { await searchContext.close(); }
      }
    }
    // 同じ公開導線で、条件変更・同額・不正値・JS失敗時の本文保持を確認する。
    {
      const comparisonContext = await context(), page = await comparisonContext.newPage();
      await goto(page, '/games/monst/google-play-vs-webshop/');
      const comparison = page.locator('#monst-comparison');
      await comparison.waitFor({state:'visible'});
      assert.equal(await comparison.getAttribute('open'), null);
      await comparison.locator('summary').first().click();
      await page.locator('#monst-play-value').fill('700');
      await page.getByRole('button',{name:'この条件で比べる',exact:true}).click();
      assert.match(await page.locator('#monst-comparison-conclusion').innerText(), /Google Play/);
      assert.match(await page.locator('#monst-comparison-today').innerText(), /180個/);
      assert.equal(await page.locator('#monst-monthly-row').isVisible(), false, 'Unavailable monthly purchase stays hidden');
      await page.locator('#monst-monthly-available').check();
      assert.equal(await page.locator('#monst-comparison-result').isVisible(), false);
      await page.getByRole('button',{name:'この条件で比べる',exact:true}).click();
      assert.match(await page.locator('#monst-comparison-conclusion').innerText(), /Web月イチ/);
      await page.locator('#monst-play-value').fill('1000');
      await page.getByRole('button',{name:'この条件で比べる',exact:true}).click();
      assert.match(await page.locator('#monst-comparison-conclusion').innerText(), /同じ/);
      await page.locator('#monst-play-value').fill('-1');
      await page.getByRole('button',{name:'この条件で比べる',exact:true}).click();
      assert.equal(await page.locator('#monst-comparison-error').isVisible(), true);
      assert.equal(await page.locator('#monst-comparison-result').isVisible(), false);
      await page.locator('#monst-play-value').fill('700');
      await page.getByRole('button',{name:'この条件で比べる',exact:true}).click();
      for (const width of [320,768]) {
        await page.setViewportSize({width,height:844});
        assert.equal(await comparison.evaluate(el => el.scrollWidth > el.clientWidth + 1), false, 'Comparison overflows at '+width);
      }
      await page.setViewportSize({width:390,height:844});
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      assert.equal(await comparison.evaluate(el => el.scrollWidth > el.clientWidth + 1), false, 'Comparison overflows with enlarged text');
      const fallback = await comparisonContext.newPage();
      await fallback.route('**/js/monst-purchase-comparison.js*', route => route.abort());
      await goto(fallback, '/games/monst/google-play-vs-webshop/');
      assert.equal(await fallback.locator('#monst-comparison').isVisible(), false);
      assert.match(await fallback.locator('#main-content > article.content').innerText(), /190個/);
      report.interactions.monstComparison = { userChangedConditions:true, exactTie:true, invalidInput:true, narrowLayout:true, scriptFailureKeepsArticle:true };
    }
    // The retired one-article WP route must use the shared static UI on every representative width.
    {
      const festContext = await context();
      const fest = await festContext.newPage();
      const errors = [];
      fest.on('pageerror', error => errors.push(error.message));
      const festPath = 'articles/2026-10-13-play-fest-deals.html';
      const expected = fs.readFileSync(path.resolve(__dirname, '../../', festPath), 'utf8')
        .match(/data-popular-snapshot="([^"]+)"/)?.[1];
      assert(expected, 'Static Fest source has a popular-articles snapshot');
      await goto(fest, festPath);
      await fest.locator('.reader-toc > summary').waitFor({state:'visible'});
      assert.deepEqual(await fest.locator('.reader-toc a[href^="#"]').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),
        [1,2,3,4,5,6,7,15].map(id=>'#article-section-'+id), 'Original Fest TOC links preserved');
      assert.equal(await fest.locator('[data-popular-snapshot]').getAttribute('data-popular-snapshot'), expected);
      assert.equal(await fest.locator('.content script[src*="blog/article.js"]').count(), 0, 'No article-body script duplication');
      const sharedRuntime = fest.locator('script[src*="blog/article.js"]');
      assert.equal(await sharedRuntime.count(), 1, 'One shared external article runtime');
      const tested = [];
      for (const width of [320,390,768,1280]) {
        await fest.setViewportSize({width,height:900});
        const toc = fest.locator('.reader-toc');
        if (!(await toc.evaluate(el=>el.open))) await toc.locator('summary').click();
        await toc.locator('a[href="#article-section-1"]').click();
        assert.equal(new URL(fest.url()).hash, '#article-section-1');
        assert.equal(await fest.locator('#article-section-1').count(),1);
        if (await toc.evaluate(el=>el.open)) await toc.locator('summary').click();
        const sources = fest.locator('#sources');
        if (!(await sources.evaluate(el=>el.open))) await sources.locator('summary').click();
        assert(await sources.locator('a[href*="blog.google"]').isVisible());
        await sources.locator('summary').click();
        const save = fest.locator('[data-reading-tools] button');
        await save.waitFor({state:'visible'});
        assert.equal(await save.getAttribute('aria-pressed'),'false');
        await save.click();
        await save.and(fest.locator('[aria-pressed="true"]')).waitFor({state:'visible'});
        await save.click();
        await save.and(fest.locator('[aria-pressed="false"]')).waitFor({state:'visible'});
        assert(await fest.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'Fest page horizontal overflow at '+width);
        tested.push(width);
      }
      assert.deepEqual(errors, [], 'Fest shared runtime JavaScript errors');
      report.interactions.festStatic = { widths:tested, sharedRuntime:true, snapshot:expected, toc:true, sources:true, bookmark:true };
    }
    fs.writeFileSync(path.join(artifactDir,'reading-ui-report.json'),JSON.stringify(report,null,2));
    return report;
  } catch(error) {
    report.error=error.message;
    if(lastPage) await lastPage.screenshot({path:path.join(artifactDir,'reading-ui-failure.png'),fullPage:true}).catch(()=>{});
    fs.writeFileSync(path.join(artifactDir,'reading-ui-report.json'),JSON.stringify(report,null,2));
    throw error;
  } finally { for(const value of contexts) await value.close(); }
}
module.exports={verifyReadingUi,verifyDiscoveryControls,verifyReadingWriteLock};
