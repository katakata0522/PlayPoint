/* 記事の移動は全画面広告で遮らない。広告のアカウント設定や計算機トップは変更しない。 */
(function () {
  'use strict';
  const doc = document;
  if (!['ja', 'en', 'ko', 'zh-TW'].includes(doc.documentElement.lang)) return;
  // Google公式: https://support.google.com/adsense/answer/17016693
  const protectLinks = node => {
    if (node.nodeType !== 1) return;
    const links = [...node.querySelectorAll('a[href]')];
    if (node.matches('a[href]')) links.unshift(node);
    for (const link of links) {
      if (link.hasAttribute('data-google-vignette')) continue;
      try {
        if (new URL(link.getAttribute('href'), doc.baseURI).origin === location.origin) {
          link.setAttribute('data-google-vignette', 'false');
        }
      } catch { /* 解釈できないリンクは既存のまま残す。 */ }
    }
  };
  const init = () => {
    if (!doc.querySelector('.guide-header')) return;
    protectLinks(doc.body);
    // 検索結果・保存記事・履歴は後から作られるため、追加された要素だけを扱う。
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) protectLinks(node);
    }).observe(doc.body, { childList: true, subtree: true });
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', () => queueMicrotask(init), { once: true }); else queueMicrotask(init);
})();

/* 注目枠は常設の確認先、または期限付きの1件。本文の追従案内はPCの長い記事だけで使う。 */
(function () {
  'use strict';
  function init() {
    const doc = document;
    const locale = ({ja:'ja',en:'en',ko:'ko','zh-TW':'tw'})[doc.documentElement.lang];
    if (!locale) return;
    const pick = doc.querySelector('[data-reader-spotlight]');
    if (pick) {
      const params = new URLSearchParams(location.search);
      const initialFilter = Boolean(params.get('pp_q') ?? params.get('q')) || ['game','topic','category'].some(key => params.get(key) && params.get(key) !== 'all');
      if (initialFilter) doc.body.classList.add('reader-initial-filter');
      const deadline = pick.dataset.expires ? Date.parse(pick.dataset.expires) : null;
      const update = () => { pick.hidden = deadline !== null && !(Date.now() < deadline); };
      update();
      doc.addEventListener('visibilitychange', update);
      // 開いたまま期限を越えた場合も、古いおすすめを固定し続けない。
      const remaining = deadline === null ? 0 : deadline - Date.now();
      if (remaining > 0 && remaining < 2147483647) setTimeout(update, remaining + 1);
    }
    doc.addEventListener('click', event => {
      const link = event.target.closest('[data-reader-popular]');
      const target = link && doc.getElementById('reader-popular');
      if (!target) return;
      event.preventDefault();
      link.closest('details').open = false;
      for (let parent = target.parentElement; parent; parent = parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true;
      const title = target.querySelector('h2');
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
      title.scrollIntoView({ block: 'start' });
    });
    const article = doc.querySelector('article.content, article.main-content-column');
    const sidebar = doc.querySelector('aside.sidebar-column');
    if (!article || !sidebar || sidebar.querySelector('.reader-follow')) return;
    const headings = [...article.querySelectorAll('h2')].filter(h => !h.closest('summary,.inpage-toc,.reader-toc,.intl-article-toc,.answer-box,.editorial-answer,.article-calculator-prompt,.related-links-section,.article-related-guides,.contextual-guide-links,.reader-followthrough,.author-profile-box,.faq,aside,.article-next-step-cta'));
    if (headings.length < 3 || article.scrollHeight < innerHeight * 2) return;
    const labels = {ja:['主な見出し','次に読む'],en:['Key sections','Read next'],ko:['주요 내용','다음 글'],tw:['重點章節','接著閱讀']}[locale];
    const nav = doc.createElement('nav'); nav.className = 'reader-follow'; nav.setAttribute('aria-label', labels[0]);
    const title = doc.createElement('p'); title.className = 'reader-follow-title'; title.textContent = labels[0]; nav.append(title);
    const list = doc.createElement('ol');
    for (const [index, heading] of headings.slice(0, 12).entries()) {
      if (!heading.id) {
        let id = 'reader-section-' + (index + 1);
        while (doc.getElementById(id)) id += '-toc';
        heading.id = id;
      }
      const li = doc.createElement('li'), link = doc.createElement('a');
      link.href = '#' + heading.id; link.textContent = heading.textContent.trim(); li.append(link); list.append(li);
    }
    nav.append(list);
    const next = sidebar.querySelector('.sidebar-related-link:not([aria-current])') || sidebar.querySelector('.sidebar-next-link[href]');
    if (next) {
      const link = next.cloneNode(true); link.className = 'reader-follow-next';
      link.textContent = labels[1] + (locale === 'ja' || locale === 'tw' ? '：' : ': ') + next.textContent.trim(); nav.append(link);
    }
    sidebar.append(nav); sidebar.classList.add('reader-has-follow');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
})();

/* スマホでは既存の入口をメニューへ移す。複製せず、保存状態や操作を引き継ぐ。 */
(function () {
  'use strict';
  const doc = document;
  const locale = ({ja:'ja',en:'en',ko:'ko','zh-TW':'tw'})[doc.documentElement.lang];
  if (!locale || typeof window.HTMLDialogElement?.prototype.showModal !== 'function') return;
  const intl = locale !== 'ja';
  // headで同期実行し、最初の描画からスマホ用の配置を確保する。
  if (!intl) doc.documentElement.classList.add('guide-navigation-enabled');
  function init() {
    const header = doc.querySelector('.guide-header');
    if (!header) return;
    const article = doc.querySelector('article.content, article.main-content-column');
    const compactArticle = Boolean(article);
    if (compactArticle && !intl) doc.documentElement.classList.add('guide-article-header');
    const el = (tag, className, text) => {
      const node = doc.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node;
    };
    initBackToTop(doc, el, locale);
    const inner = header.querySelector('.site-header-inner');
    if (!inner.querySelector('.guide-brand-short, .guide-brand-news')) {
      const brand = inner.querySelector('.brand,.site-logo'), full = el('span', 'guide-brand-full', brand.textContent), short = el('span', 'guide-brand-short', 'PlayPoint');
      short.append(el('span', '', '記事ガイド')); brand.replaceChildren(full, short);
    }
    const button = (text, id) => {
      const node = el('button', 'guide-nav-button', text); node.type = 'button'; node.setAttribute('aria-controls', id); node.setAttribute('aria-expanded', 'false'); node.setAttribute('aria-haspopup', 'dialog'); return node;
    };
    const menuButton = button('', 'guide-menu');
    menuButton.setAttribute('aria-label', 'メニュー');
    menuButton.title = 'メニュー';
    if (!intl) {
      menuButton.prepend(el('span', 'guide-menu-icon')); menuButton.firstChild.setAttribute('aria-hidden', 'true');
      inner.append(menuButton);
    }
    const makeDialog = (id, title, trigger) => {
      const dialog = el('dialog', 'guide-dialog'); dialog.id = id; dialog.setAttribute('aria-labelledby', id + '-title'); dialog.setAttribute('closedby', 'any');
      const closeText = {ja:'閉じる',en:'Close',ko:'닫기',tw:'關閉'}[locale];
      const top = el('div', 'guide-dialog-header'), heading = el('h2', '', title), close = el('button', 'guide-close');
      heading.id = id + '-title'; close.type = 'button'; close.autofocus = true; close.setAttribute('aria-label', intl ? closeText : title + 'を閉じる');
      close.innerHTML = `<span>${closeText}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>`;
      top.append(heading, close); dialog.append(top); doc.body.append(dialog);
      const finish = () => {
        trigger?.setAttribute('aria-expanded', String(dialog.open));
        if (!doc.querySelector('.guide-dialog[open]')) doc.documentElement.classList.remove('guide-dialog-open');
      };
      const open = () => { if (dialog.open) return; dialog.showModal(); dialog.scrollTop = 0; trigger?.setAttribute('aria-expanded', 'true'); doc.documentElement.classList.add('guide-dialog-open'); };
      trigger?.addEventListener('click', open); close.addEventListener('click', () => dialog.close()); dialog.addEventListener('close', finish);
      const outside = event => { const r = dialog.getBoundingClientRect(); return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom; };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', event => { pressedOutside = event.target === dialog && outside(event); });
      dialog.addEventListener('pointerup', event => { if (pressedOutside && event.target === dialog && outside(event)) dialog.close(); pressedOutside = false; });
      dialog.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); dialog.close(); } });
      return { dialog, open };
    };
    if (intl) {
      const libraryTitle = { en: 'Saved & history', ko: '저장·최근 읽은 글', tw: '已儲存與閱讀紀錄' }[locale];
      const defaultHint = { en: 'Read later & recently viewed', ko: '나중에 읽기·최근 본 글', tw: '稍後閱讀與最近瀏覽' }[locale];
      const libraryDialog = makeDialog('intl-library-dialog', libraryTitle, null);
      const libraryBody = el('div', 'intl-library-dialog-body');
      libraryBody.id = 'intl-library-dialog-body';
      libraryDialog.dialog.append(libraryBody);
      let lastLibraryTrigger = null;
      const adoptLibraryPanel = () => {
        const panel = doc.getElementById('reading-library');
        if (panel && panel.parentElement !== libraryBody) libraryBody.append(panel);
        return panel;
      };
      adoptLibraryPanel();
      const pathLocale = (value) => {
        try {
          const pathname = new URL(String(value || ''), location.href).pathname;
          const m = pathname.match(/^\/(en|ko|tw)(?:\/|$)/);
          return m ? m[1] : 'ja';
        } catch {
          return 'ja';
        }
      };
      const syncIntlLibraryBadges = () => {
        let saved = 0, recent = 0;
        try {
          const parsed = JSON.parse(localStorage.getItem('playpoint_reading_library_v1') || '{}');
          saved = Array.isArray(parsed.saved) ? parsed.saved.filter((item) => item && pathLocale(item.path) === locale).length : 0;
          recent = Array.isArray(parsed.recent) ? parsed.recent.filter((item) => item && pathLocale(item.path) === locale).length : 0;
        } catch {}
        doc.querySelectorAll('[data-saved-count]').forEach(badge => {
          badge.hidden = saved === 0;
          badge.textContent = String(saved);
        });
        const hintText = (saved || recent) ? {
          en: `${saved} saved · ${recent} recent`,
          ko: `저장 ${saved} · 최근 ${recent}`,
          tw: `已儲存 ${saved} · 紀錄 ${recent}`
        }[locale] : defaultHint;
        doc.querySelectorAll('[data-library-hint]').forEach(hint => {
          hint.textContent = hintText;
        });
      };
      const openLibraryDialog = (triggerEl = null) => {
        for (const panel of header.querySelectorAll('details[open]')) panel.open = false;
        const panel = adoptLibraryPanel();
        if (panel) panel.open = true;
        lastLibraryTrigger = triggerEl || doc.activeElement;
        libraryDialog.open();
      };
      libraryDialog.dialog.addEventListener('close', () => {
        syncIntlLibraryBadges();
        if (lastLibraryTrigger && lastLibraryTrigger.isConnected && lastLibraryTrigger.getClientRects?.().length) {
          lastLibraryTrigger.focus({ preventScroll: true });
        }
        lastLibraryTrigger = null;
      });
      syncIntlLibraryBadges();
      window.addEventListener('playpoint:reading-library-change', syncIntlLibraryBadges);
      window.addEventListener('storage', syncIntlLibraryBadges);
      doc.addEventListener('click', event => {
        if (event.target.closest('.reading-tools button')) setTimeout(syncIntlLibraryBadges, 0);
        const triggerEl = event.target.closest('[data-open-reading-library], [data-reading-library-menu], [data-reading-library-link]');
        if (triggerEl) {
          event.preventDefault();
          openLibraryDialog(triggerEl);
          return;
        }
        const hashLink = event.target.closest('a[href]');
        if (!hashLink) return;
        try {
          const url = new URL(hashLink.href, location.href);
          if (url.origin === location.origin && url.pathname === location.pathname && url.hash === '#reading-library') {
            event.preventDefault();
            openLibraryDialog(hashLink);
          }
        } catch {}
      });
      if (location.hash === '#reading-library') openLibraryDialog();
      window.addEventListener('hashchange', () => { if (location.hash === '#reading-library') openLibraryDialog(); });
      window.addEventListener('pagehide', () => libraryDialog.dialog.close());

      if (!/^\/(?:en|ko|tw)\/articles\/[^/]+\.html$/.test(location.pathname)) return;
      const search = articleSearch(inner.querySelector('.site-header-tools'), button, makeDialog, null, el, locale);
      const trigger = header.querySelector('[aria-controls="guide-search"]'); trigger.classList.add('intl-search-trigger');
      trigger.addEventListener('click', () => { for (const panel of header.querySelectorAll('details[open]')) panel.open = false; });
      window.addEventListener('pagehide', () => search.dialog.close());
      return;
    }
    const menu = makeDialog('guide-menu', 'メニュー', menuButton), menuBody = el('div', 'guide-menu-body ja-article-sidebar'); menu.dialog.append(menuBody);
    const sidebar = doc.querySelector('aside.ja-article-sidebar');
    const moves = [];
    function moveLater(node, label, sharedTarget) {
      if (!node) return;
      const marker = doc.createComment('スマホメニューから戻す位置'); node.before(marker);
      const target = sharedTarget || el(label ? 'details' : 'div', label ? 'guide-menu-group' : 'guide-menu-slot');
      if (label) target.append(el('summary', '', label));
      if (!sharedTarget) menuBody.append(target);
      moves.push({ node, marker, target });
      return target;
    }
    const hasAccordion = node => Boolean(node?.querySelector(':scope > details.sidebar-accordion'));
    const browseWidget = sidebar?.querySelector('.sidebar-widget--browse');
    const gamesWidget = sidebar?.querySelector('.sidebar-widget--games');
    const catsAccordion = browseWidget?.querySelector(':scope > details.sidebar-accordion') || doc.getElementById('sidebar-cats-accordion');
    const catsWasOpen = catsAccordion ? catsAccordion.hasAttribute('open') : false;
    const navSlot = moveLater(doc.querySelector('.ja-global-nav'));
    if (navSlot) {
      navSlot.dataset.guideSlot = 'global-nav';
      const quickRow = el('div', 'guide-menu-quick-row');
      const campaignLink = el('a', 'guide-menu-quick-link', '大感謝祭2026特集');
      campaignLink.href = '/campaign/diamond-valley-2026/';
      if (location.pathname.startsWith('/campaign/diamond-valley-2026')) campaignLink.setAttribute('aria-current', 'page');
      const gamesLink = el('a', 'guide-menu-quick-link', 'ゲーム別の計算機');
      gamesLink.href = '/games/';
      if (location.pathname === '/games/' || location.pathname === '/games/index.html') gamesLink.setAttribute('aria-current', 'page');
      quickRow.append(campaignLink, gamesLink);
      navSlot.append(quickRow);
    }
    moveLater(sidebar?.querySelector('.sidebar-widget--search'));
    const libraryInline = doc.body.classList.contains('blog-index-compact');
    let libraryMoveTarget = null;
    if (!libraryInline) {
      const existingLibrary = doc.getElementById('reading-library');
      if (existingLibrary) {
        moveLater(existingLibrary);
      } else {
        libraryMoveTarget = el('div', 'guide-menu-slot');
        menuBody.append(libraryMoveTarget);
        const adoptLibrary = () => {
          const panel = doc.getElementById('reading-library');
          if (!panel || moves.some(item => item.node === panel)) return false;
          const marker = doc.createComment('スマホメニューから戻す位置');
          panel.before(marker);
          moves.push({ node: panel, marker, target: libraryMoveTarget });
          if (media.matches) libraryMoveTarget.append(panel);
          else marker.after(panel);
          return true;
        };
        if (!adoptLibrary()) {
          window.addEventListener('playpoint:reading-library-change', () => {
            if (adoptLibrary()) syncLibraryBadges();
          }, { once: true });
        }
      }
    }
    moveLater(browseWidget, hasAccordion(browseWidget) ? null : 'すべてのカテゴリー');
    moveLater(gamesWidget, hasAccordion(gamesWidget) ? null : 'ゲーム別に探す');
    moveLater(sidebar?.querySelector('.sidebar-widget--popular'), 'よく読まれている記事');
    // 一覧には人気記事を残す。本文では読書を遮らない位置で呼び出す。
    if (sidebar) for (const widget of sidebar.querySelectorAll(':scope > .sidebar-widget')) {
      if (moves.some(item => item.node === widget)) continue;
      if (widget.matches('.sidebar-widget--author')) continue;
      moveLater(widget, widget.querySelector('h2')?.textContent || '関連リンク');
    }
    moveLater(sidebar?.querySelector('.sidebar-widget--author'), '運営者情報');
    const settings = header.querySelector('.site-header-links');
    const themeSlot = moveLater(settings);
    if (themeSlot) themeSlot.dataset.guideSlot = 'theme-toggle';

    if (article && !article.hasAttribute('data-no-auto-toc')) {
      const headings = [...article.querySelectorAll('h2[id]')].filter(h => !h.closest('.author-profile-box,.related-links-section,.article-ad-container,.faq,.contextual-guide-links,.article-calculator-prompt,.article-next-step-cta'));
      if (headings.length) {
          let details = article.querySelector('.reader-toc, .inpage-toc');
          if (!details) {
            details = el('details', 'inpage-toc reader-toc'); details.append(el('summary', 'inpage-toc-title', '目次を開く'));
            const list = el('ol', ''), nav = el('nav', ''); nav.setAttribute('aria-label', 'この記事の目次');
            for (const heading of headings) {
              const item = el('li', ''), link = el('a', '', heading.textContent.trim()); link.href = '#' + heading.id; item.append(link); list.append(item);
            }
            nav.append(list); details.append(nav);
            const answer = article.querySelector('.answer-box,.editorial-answer');
            if (answer) answer.after(details);
            else {
              // 題名と導入を先に見せ、最初の本文見出しの直前に目次を置く。
              let firstSection = headings[0];
              while (firstSection.parentElement && firstSection.parentElement !== article) firstSection = firstSection.parentElement;
              if (firstSection.parentElement === article) firstSection.before(details);
              else article.append(details);
            }
          }
          details.classList.add('reader-toc');
          const tocSummary = details.querySelector(':scope > summary');
          if (tocSummary && tocSummary.textContent.trim() === '目次を開く') {
            const updateTocLabel = () => { tocSummary.textContent = details.open ? '目次を閉じる' : '目次を開く'; };
            details.addEventListener('toggle', updateTocLabel);
            updateTocLabel();
          }
          details.addEventListener('click', event => {
            const link = event.target.closest('a[href^="#"]'), heading = link && doc.getElementById(link.hash.slice(1));
            if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
          });
      }
    }
    const media = matchMedia('(max-width: 1023.98px)');
    const search = articleSearch(inner, button, makeDialog, menu, el);
    const jaPathLocale = (value) => {
      try {
        const pathname = new URL(String(value || ''), location.href).pathname;
        const m = pathname.match(/^\/(en|ko|tw)(?:\/|$)/);
        return m ? m[1] : 'ja';
      } catch {
        return 'ja';
      }
    };
    const syncLibraryBadges = () => {
      let saved = 0, recent = 0;
      try {
        const parsed = JSON.parse(localStorage.getItem('playpoint_reading_library_v1') || '{}');
        saved = Array.isArray(parsed.saved) ? parsed.saved.filter((item) => item && jaPathLocale(item.path) === 'ja').length : 0;
        recent = Array.isArray(parsed.recent) ? parsed.recent.filter((item) => item && jaPathLocale(item.path) === 'ja').length : 0;
      } catch {}
      doc.querySelectorAll('[data-saved-count]').forEach(badge => {
        badge.hidden = saved === 0;
        badge.textContent = String(saved);
      });
      const hintText = (saved || recent) ? `保存 ${saved}件 · 履歴 ${recent}件` : 'あとで読む・最近見た記事';
      doc.querySelectorAll('[data-library-hint]').forEach(hint => {
        hint.textContent = hintText;
      });
    };
    syncLibraryBadges();
    menu.dialog.addEventListener('close', syncLibraryBadges);
    window.addEventListener('storage', syncLibraryBadges);
    doc.addEventListener('click', event => {
      if (event.target.closest('.reading-tools button')) setTimeout(syncLibraryBadges, 0);
      if (!doc.body.classList.contains('blog-index-compact') && event.target.closest('[data-open-reading-library]')) {
        event.preventDefault();
        const panel = doc.getElementById('reading-library');
        if (!panel) { location.href = '/blog/#reading-library'; return; }
        if (menu.dialog.contains(panel) || media.matches) menu.open();
        panel.open = true;
        panel.scrollIntoView({ block: 'nearest' });
      }
    });
    function layout() {
      menu.dialog.close(); search?.dialog.close();
      for (const { node, marker, target } of moves) { if (media.matches) target.append(node); else marker.after(node); }
      if (catsAccordion) catsAccordion.open = media.matches ? false : catsWasOpen;
      doc.documentElement.classList.add('guide-navigation-ready');
    }
    function libraryFromHash() {
      if (!libraryInline && media.matches && location.hash === '#reading-library') { const panel = doc.getElementById('reading-library'); if (panel) { menu.open(); panel.open = true; panel.scrollIntoView({ block: 'start' }); } }
    }
    layout(); media.addEventListener('change', () => { layout(); libraryFromHash(); });
    // ページ内案内でも、移動した見出しからキーボードで読み進められるようにする。
    doc.querySelector('.reader-guide-order')?.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      const section = link && doc.getElementById(link.hash.slice(1));
      if (section) { section.tabIndex = -1; section.focus({ preventScroll: true }); }
    });
    libraryFromHash(); window.addEventListener('hashchange', libraryFromHash);
    doc.addEventListener('click', event => { if (event.target.closest('a[href="#reading-library"]') && !libraryInline && media.matches) { event.preventDefault(); const panel = doc.getElementById('reading-library'); menu.open(); panel.open = true; panel.scrollIntoView({ block: 'start' }); } });
    window.addEventListener('pagehide', () => { menu.dialog.close(); search?.dialog.close(); });
  }
  // 検索を開いたときだけ、一覧と同じ検索エンジン・本文索引を読み込む。
  function articleSearch(inner, button, makeDialog, menu, el, locale = 'ja') {
    const searchModule = doc.querySelector('script[src*="/js/guide-navigation.js"]')?.dataset.searchModule || '/js/article-search.js';
    const copy = {
      ja: ['記事を検索','キーワード','Play Pass、ランク、反映…','検索','もう一度読み込む','記事一覧で探す →','ゲーム名や気になる言葉で探せます。','記事を読み込んでいます…','検索を読み込めませんでした。再読み込みするか、記事一覧から探せます。','該当する記事がありません。別の言葉でも試してみてください。'],
      en: ['Search guides','Keyword','Game, payment method, points…','Search','Try again','Browse all guides →','Search by game or topic.','Loading guides…','Search is unavailable. Try again or browse all guides.','No matching guides. Try another keyword.'],
      ko: ['가이드 검색','키워드','게임, 결제 수단, 포인트…','검색','다시 시도','전체 가이드 보기 →','게임 이름이나 주제로 검색하세요.','가이드를 불러오는 중…','검색을 불러오지 못했습니다. 다시 시도하거나 전체 가이드를 확인하세요.','일치하는 가이드가 없습니다. 다른 키워드로 검색해 보세요.'],
      tw: ['搜尋指南','關鍵字','遊戲、付款方式、點數…','搜尋','重試','瀏覽所有指南 →','依遊戲名稱或主題搜尋。','正在載入指南…','無法載入搜尋，請重試或瀏覽所有指南。','找不到符合的指南，請試試其他關鍵字。']
    }[locale];
    const hub = locale === 'ja' ? '/blog/' : `/${locale}/articles/`;
    const trigger = button('', 'guide-search'); trigger.setAttribute('aria-label', copy[0]);
    trigger.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
    inner.prepend(trigger);
    const search = makeDialog('guide-search', copy[0], trigger);
    if (locale === 'ja') search.dialog.querySelector('.guide-close').setAttribute('aria-label', '検索を閉じる');
    const body = el('div', 'guide-search-body');
    const searchIcon = '<svg class="guide-search-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/></svg>';
    body.innerHTML = `<form action="${hub}" method="get" role="search"><label for="guide-search-input">${copy[1]}</label><div class="guide-search-line"><div class="guide-search-field">${searchIcon}<input id="guide-search-input" type="search" name="pp_q" placeholder="${copy[2]}" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"></div><button type="submit">${copy[3]}</button></div></form><p class="guide-search-status" role="status" aria-live="polite"></p><div class="guide-search-results"></div><button type="button" class="guide-search-retry" hidden>${copy[4]}</button><a class="guide-search-all" href="${hub}">${copy[5]}</a>`;
    search.dialog.append(body);
    const input = body.querySelector('input'), status = body.querySelector('[role="status"]'), results = body.querySelector('.guide-search-results'), retry = body.querySelector('.guide-search-retry'), all = body.querySelector('.guide-search-all');
    if (locale !== 'ja') {
      body.classList.add('guide-search-body--intl');
      status.after(all);
    } else if (doc.body.classList.contains('blog-index-compact')) {
      all.hidden = true;
    }
    let articles, fullLoaded = false, loadFailed = false, pending, generation = 0;
    function render() {
      const query = input.value.trim(); results.replaceChildren();
      all.href = hub + (query ? '?pp_q=' + encodeURIComponent(query) : '');
      if (locale !== 'ja') all.textContent = query ? ({en:'See all results →',ko:'전체 검색 결과 보기 →',tw:'查看所有搜尋結果 →'})[locale] : copy[5];
      else if (doc.body.classList.contains('blog-index-compact')) {
        all.hidden = !query;
        if (query) all.textContent = `「${query}」で記事一覧を絞り込む →`;
      }
      if (!articles) return;
      if (!query) { status.textContent = loadFailed ? copy[8] : copy[6]; return; }
      const engine = window.PlayPointSearch;
      const matches = articles.filter(article => engine.matches(article, query, locale))
        .map(article => ({ article, score: engine.score(article, query, locale) }))
        .sort((a, b) => b.score - a.score);
      const count = matches.length, limit = count > 20;
      status.textContent = count ? ({ja:`${count}件の記事が見つかりました${limit ? '（上位20件を表示）' : ''}`,en:`${count} guides found${limit ? ' (top 20 shown)' : ''}`,ko:`가이드 ${count}개${limit ? ' (상위 20개 표시)' : ''}`,tw:`找到 ${count} 篇指南${limit ? '（顯示前20篇）' : ''}`})[locale] : (!fullLoaded && pending ? copy[7] : copy[9]);
      if (loadFailed) status.textContent = copy[8];
      for (const { article } of matches.slice(0,20)) {
        const link = el('a', 'guide-search-result'); link.href = article.path.replace(/index\.html$/, '');
        link.append(el('strong', '', article.title), el('span', '', engine.excerpt(article, query, locale).text)); results.append(link);
      }
    }
    function load() {
      if (fullLoaded || pending) return;
      const requestCache = loadFailed ? 'reload' : 'default';
      loadFailed = false; retry.hidden = true; status.textContent = copy[7];
      const cache = window.__playpointSearchIndexCache = window.__playpointSearchIndexCache || Object.create(null);
      const modPromise = window.PlayPointSearch ? Promise.resolve() : import(searchModule);
      const cachedIndex = cache[hub], attempt = ++generation;
      const controller = new AbortController();
      let timeout;
      const deadline = new Promise((_, reject) => {
        timeout = setTimeout(() => { controller.abort(); reject(Error('Search timeout')); }, 12000);
      });
      let metaRecords, fullRecords, installedIndex;
      const samePaths = (a, b) => a.size === b.size && [...a.keys()].every(path => b.has(path));
      function fail() {
        if (attempt !== generation) return;
        if (cache[hub] && (cache[hub] === cachedIndex || cache[hub] === installedIndex)) delete cache[hub];
        fullRecords = null; fullLoaded = false; loadFailed = true; retry.hidden = false;
        status.textContent = copy[8];
        articles = metaRecords ? [...metaRecords.values()] : undefined;
        render();
      }
      let metaPromise;
      if (!cachedIndex && !doc.documentElement.hasAttribute('data-pp-stg-batch')) {
        metaPromise = Promise.race([deadline, Promise.all([
          modPromise,
          fetch(hub + 'article-search-meta.json', { cache: requestCache, signal: controller.signal }).then(response => { if (!response.ok) throw Error('Unavailable'); return response.json(); })
        ])]).then(([, meta]) => {
          if (attempt !== generation) return;
          metaRecords = window.PlayPointSearch.readIndex(meta, locale, null, true);
          // 仮索引が後着しても完全な本文を上書きしない。世代が食い違う間は再試行可能にする。
          if (fullRecords && !samePaths(fullRecords, metaRecords)) { fail(); return; }
          if (!fullLoaded) { articles = [...metaRecords.values()]; render(); }
        }).catch(() => {}); // 補助索引の不調で、正常な本文まで利用不能にしない。
      }
      const indexPromise = cachedIndex ? Promise.resolve(cachedIndex) : fetch(hub + 'article-search-index.json', { cache: requestCache, signal: controller.signal }).then(response => { if (!response.ok) throw Error('Unavailable'); return response.json(); });
      pending = Promise.race([deadline, Promise.all([modPromise, indexPromise])]).then(([,index]) => {
        const records = window.PlayPointSearch.readIndex(index, locale, metaRecords && new Set(metaRecords.keys()));
        fullRecords = records; articles = [...records.values()]; fullLoaded = true;
        render();
        cache[hub] = installedIndex = index;
      }).catch(fail).finally(() => { pending = null; });
      Promise.allSettled([metaPromise, pending]).then(() => clearTimeout(timeout));
    }
    trigger.addEventListener('click', () => { if (menu?.dialog.open) menu.dialog.close(); input.focus(); render(); load(); });
    input.addEventListener('input', render);
    body.querySelector('form').addEventListener('submit', event => { event.preventDefault(); render(); load(); });
    retry.addEventListener('click', load);
    search.dialog.addEventListener('close', () => { if (trigger.getClientRects().length) trigger.focus(); });
    return search;
  }
  function initBackToTop(doc, el, locale) {
    if (doc.getElementById('back-to-top') || doc.querySelector('.guide-back-to-top')) return;
    const label = { ja: 'ページの先頭へ戻る', en: 'Back to top', ko: '맨 위로 이동', tw: '回到頁首' }[locale] || 'Back to top';
    const btn = el('button', 'guide-back-to-top');
    btn.type = 'button';
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.dataset.visible = 'false';
    btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
    doc.body.append(btn);

    btn.addEventListener('click', () => {
      const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });

    const getAnchorOffset = () => {
      const vh = window.innerHeight || 0;
      if (!vh) return 0;
      let maxHeight = 0;
      const candidates = doc.querySelectorAll('ins.adsbygoogle, [data-anchor-status], body > div[style*="position: fixed"]');
      for (const node of candidates) {
        if (node === btn || node.closest('.guide-dialog, .guide-header')) continue;
        const container = node.closest('ins.adsbygoogle, body > div') || node;
        const rect = container.getBoundingClientRect();
        if (rect.height < 36 || rect.height > 220) continue;
        if (rect.bottom < vh - 12 || rect.top < vh * 0.5) continue;
        const style = getComputedStyle(container);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
        if (style.position === 'fixed' || node.dataset.anchorStatus === 'displayed') {
          if (rect.height > maxHeight) maxHeight = rect.height;
        }
      }
      return maxHeight > 0 ? Math.ceil(maxHeight) + 14 : 0;
    };

    let lastAnchorOffset = -1;
    const update = () => {
      const threshold = Math.max(420, window.innerHeight * 0.6);
      const nextVisible = window.scrollY > threshold ? 'true' : 'false';
      if (btn.dataset.visible !== nextVisible) btn.dataset.visible = nextVisible;
      const anchorOffset = getAnchorOffset();
      if (anchorOffset !== lastAnchorOffset) {
        lastAnchorOffset = anchorOffset;
        if (anchorOffset > 0) btn.style.setProperty('--guide-btt-offset', anchorOffset + 'px');
        else btn.style.removeProperty('--guide-btt-offset');
      }
    };

    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        update();
      });
    };

    let observer = null;
    const observeAds = () => {
      if (observer || typeof MutationObserver !== 'function') return;
      observer = new MutationObserver(records => {
        if (records.every(r => r.target === btn)) return;
        scheduleUpdate();
      });
      observer.observe(doc.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style', 'class', 'data-anchor-status', 'hidden']
      });
    };

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    observeAds();
    update();

    window.addEventListener('pagehide', () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      observer?.disconnect();
      observer = null;
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) {
        observeAds();
        scheduleUpdate();
      }
    });
  }
  // 保存リストなど既存の初期化が終わってから移動する。
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', () => queueMicrotask(init)); else queueMicrotask(init);
})();

/* 記事右欄の広告は、運営者カードまで読み進めたデスクトップだけでリクエストする。 */
(function () {
  'use strict';
  function init() {
    if (document.documentElement.lang !== 'ja' || !window.IntersectionObserver || !window.matchMedia) return;
    const sidebar = document.querySelector('aside.ja-article-sidebar');
    const author = document.querySelector('.sidebar-widget--author');
    if (!sidebar || !author) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    let nearAuthor = false;
    let requested = false;
    const observer = new IntersectionObserver(([entry]) => {
      nearAuthor = entry.isIntersecting;
      request();
    }, { rootMargin: '200px 0px' });
    function request() {
      if (requested || !nearAuthor || !desktop.matches || author.parentElement !== sidebar) return;
      if (window.PlayPointConsent?.getAdStatus() !== 'granted') return;
      const privacy = window.PlayPointAdPrivacy;
      if (privacy?.protect() !== true || privacy.getState().paused) return;
      requested = true;
      observer.disconnect();
      desktop.removeEventListener('change', request);
      document.removeEventListener('playpoint:consent-updated', request);
      document.removeEventListener('playpoint:consent-ready', request);
      const slot = document.createElement('section');
      slot.className = 'sidebar-display-ad';
      slot.setAttribute('aria-label', '広告');
      const label = document.createElement('span');
      label.className = 'sidebar-ad-label';
      label.textContent = '広告';
      const ad = document.createElement('ins');
      ad.className = 'adsbygoogle';
      ad.style.display = 'block';
      ad.dataset.adClient = 'ca-pub-3845885843809455';
      ad.dataset.adSlot = '8250492620';
      ad.dataset.adFormat = 'rectangle';
      ad.dataset.fullWidthResponsive = 'false';
      slot.append(label, ad);
      author.after(slot);
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        slot.remove();
      }
    }
    observer.observe(author);
    desktop.addEventListener('change', request);
    document.addEventListener('playpoint:consent-updated', request);
    document.addEventListener('playpoint:consent-ready', request);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
