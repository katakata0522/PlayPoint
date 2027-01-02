'use strict';
(() => {
  const grid = document.querySelector('[data-guide-grid]');
  const search = document.querySelector('[data-guide-search]');
  const buttons = Array.from(document.querySelectorAll('[data-guide-filter]'));
  const purposeButtons = Array.from(document.querySelectorAll('[data-purpose-filter]'));
  const result = document.querySelector('[data-guide-result]');
  const pageSummary = document.querySelector('[data-guide-page-summary]');
  const paginationEl = document.querySelector('[data-guide-pagination]');
  const empty = document.querySelector('[data-guide-empty]');
  const start = document.querySelector('[data-guide-start]');
  const gameFilter = document.querySelector('[data-guide-game]');
  const topicFilter = document.querySelector('[data-guide-topic]');
  const categoryFilter = document.querySelector('[data-guide-category]');
  const sortSelect = document.querySelector('[data-guide-sort]');
  const moreFilters = document.querySelector('[data-guide-more]');
  const filterSummary = moreFilters?.querySelector('summary');
  const defaultFilterLabel = filterSummary?.textContent;
  const sidebarForm = document.querySelector('.sidebar-search-form');
  const sidebarSearch = sidebarForm?.querySelector('.sidebar-search-input');
  if (!grid || !search || !result || !empty) return;
  const PAGE_SIZE = Math.max(1, Number(grid.dataset.pageSize || 12));
  const locale = location.pathname.split('/')[1];
  const SETTINGS_KEY = 'katakata_blog_settings';
  const copy = {
    en: ['Search all categories', 'Reset search and filters', 'Related to some of your keywords', 'Popular starting points', 'Full-text search is unavailable. You can still search titles.'],
    ko: ['모든 분류에서 검색', '검색·분류 초기화', '입력한 일부 키워드와 관련된 글', '먼저 볼 가이드', '본문 검색을 불러오지 못했습니다. 제목으로 검색할 수 있습니다.'],
    tw: ['搜尋所有分類', '清除搜尋與篩選', '與部分關鍵字相關的文章', '可以先看這些指南', '無法載入全文搜尋，目前仍可搜尋標題。']
  }[locale];
  const cards = Array.from(grid.querySelectorAll('[data-guide-card]'));
  const originalIndex = new Map(cards.map((card, i) => [card, i]));
  const originalHrefs = new Map(cards.map(card => [card, card.getAttribute('href')]));
  let articles = cards.map(card => ({ path: new URL(card.href).pathname, title: card.querySelector('.intl-guide-card__title')?.textContent || '', description: '', sections: [] }));
  let activeCategory = 'all';
  let sortMode = 'newest';
  let sortIsExplicit = false;
  let currentPage = 1;
  let searchTimer;
  let searchMeasurementId = 0;
  let matchedCount = cards.length;
  let bodySearchStatus = 'idle';
  const loadingCopy = { en: 'Searching article text…', ko: '본문 검색 중…', tw: '正在搜尋內文…' }[locale];
  const categories = categoryFilter
    ? new Set(Array.from(categoryFilter.options).map(option => option.value))
    : new Set(buttons.length ? buttons.map(button => button.dataset.guideFilter) : ['all', 'account', 'earn', 'games', 'levels', 'troubleshooting']);
  function readStoredSort() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return ['newest', 'oldest', 'updated'].includes(parsed?.sortMode) ? parsed.sortMode : 'newest';
    } catch { return 'newest'; }
  }
  function saveStoredSort(mode) {
    if (!['newest', 'oldest', 'updated'].includes(mode)) return;
    try {
      const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      const next = (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && !(parsed.version > 1)) ? parsed : {};
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...next, sortMode: mode }));
    } catch {}
  }
  function updateSortControl() {
    if (!sortSelect) return;
    const hasSearch = Boolean(search.value.trim());
    const relOpt = sortSelect.querySelector('option[value="relevance"]');
    if (relOpt) {
      relOpt.hidden = !hasSearch;
      relOpt.disabled = !hasSearch;
    }
    if (!hasSearch && sortMode === 'relevance') sortMode = readStoredSort();
    sortSelect.value = sortMode;
  }
  function syncSidebarSearch() {
    if (sidebarSearch && sidebarSearch.value !== search.value) sidebarSearch.value = search.value;
  }
  function readUrl() {
    const params = new URLSearchParams(location.search);
    search.value = params.get('pp_q') ?? params.get('q') ?? '';
    syncSidebarSearch();
    for (const [select, key] of [[gameFilter, 'game'], [topicFilter, 'topic']]) {
      if (select) select.value = [...select.options].some(option => option.value === params.get(key)) ? params.get(key) : 'all';
    }
    activeCategory = categories.has(params.get('category')) ? params.get('category') : 'all';
    const urlSort = params.get('sort');
    if (['newest', 'oldest', 'updated', 'relevance'].includes(urlSort)) {
      sortMode = urlSort;
      sortIsExplicit = true;
    } else {
      sortIsExplicit = false;
      sortMode = search.value.trim() ? 'relevance' : readStoredSort();
    }
    updateSortControl();
    const parsedPage = Number.parseInt(params.get('page') || '1', 10);
    currentPage = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  }
  function writeUrl(push = false) {
    const url = new URL(location.href);
    url.searchParams.delete('q');
    for (const [key, value] of [['pp_q', search.value.trim()], ['game', gameFilter?.value], ['topic', topicFilter?.value], ['category', activeCategory]]) {
      if (value && value !== 'all') url.searchParams.set(key, value); else url.searchParams.delete(key);
    }
    if (sortIsExplicit) {
      url.searchParams.set('sort', sortMode);
    } else {
      url.searchParams.delete('sort');
    }
    if (currentPage > 1) url.searchParams.set('page', String(currentPage));
    else url.searchParams.delete('page');
    url.hash = '';
    if (url.href !== location.href) history[push ? 'pushState' : 'replaceState'](null, '', url);
  }
  function trackFilter() {
    window.PlayPointAnalytics?.track('guide_filter_changed', { locale, game_id: gameFilter?.value || 'all', purchase_topic: topicFilter?.value || 'all', category_name: activeCategory });
  }
  const recovery = document.createElement('div'); recovery.className = 'search-recovery'; recovery.hidden = true; empty.after(recovery);
  function updateResult(count) {
    const loading = Boolean(search.value.trim()) && bodySearchStatus === 'loading';
    result.setAttribute('aria-busy', String(loading));
    const template = count === 1 && grid.dataset.resultTemplateSingle || grid.dataset.resultTemplate || '{count}';
    result.textContent = loading ? loadingCopy : template.replace('{count}', String(count));
    empty.hidden = loading || count !== 0; recovery.hidden = loading || count !== 0;
  }
  function addButton(label, action) { const button = document.createElement('button'); button.type = 'button'; button.textContent = label; button.addEventListener('click', action); recovery.append(button); }
  function recover() {
    recovery.replaceChildren();
    const selectedGame = gameFilter && !['all', 'games'].includes(gameFilter.value) ? gameFilter.value : null;
    if (selectedGame && (topicFilter?.value !== 'all' || search.value.trim())) addButton({ en: 'Show other guides for this game', ko: '이 게임의 다른 가이드 보기', tw: '查看此遊戲的其他指南' }[locale], () => { search.value = ''; syncSidebarSearch(); updateSortControl(); topicFilter.value = 'all'; selectCategory('all'); writeUrl(true); trackFilter(); });
    if (activeCategory !== 'all') addButton(copy[0], () => { selectCategory('all'); writeUrl(true); trackFilter(); });
    addButton(copy[1], () => { search.value = ''; syncSidebarSearch(); updateSortControl(); if (gameFilter) gameFilter.value = 'all'; if (topicFilter) topicFilter.value = 'all'; selectCategory('all'); writeUrl(true); trackFilter(); search.focus(); });
    const candidates = selectedGame ? articles.filter(article => cards.some(card => new URL(card.href).pathname === article.path && card.querySelector('[data-game]')?.dataset.game === selectedGame)) : articles;
    const suggestions = window.PlayPointSearch?.suggest(candidates, search.value, locale) || [];
    const heading = document.createElement('p'); heading.textContent = copy[suggestions.length ? 2 : 3]; recovery.append(heading);
    const list = document.createElement('ul');
    const choices = suggestions.length ? suggestions : candidates.slice(0, 3);
    choices.forEach(article => { const li = document.createElement('li'), link = document.createElement('a'); link.href = article.path; link.textContent = article.title; li.append(link); list.append(li); });
    recovery.append(list);
  }
  function renderPagination(totalItems, totalPages, page) {
    if (pageSummary) {
      if (totalItems === 0) {
        pageSummary.hidden = true;
      } else {
        pageSummary.hidden = false;
        const startItem = (page - 1) * PAGE_SIZE + 1;
        const endItem = Math.min(page * PAGE_SIZE, totalItems);
        const tpl = grid.dataset.pageSummaryTemplate || '{start}-{end} / {total}';
        pageSummary.textContent = tpl
          .replace('{start}', String(startItem))
          .replace('{end}', String(endItem))
          .replace('{total}', String(totalItems))
          .replace('{page}', String(page))
          .replace('{pages}', String(totalPages));
      }
    }
    if (!paginationEl) return;
    if (totalPages <= 1) {
      paginationEl.replaceChildren();
      paginationEl.hidden = true;
      return;
    }
    paginationEl.hidden = false;
    const nav = document.createElement('nav');
    nav.className = 'pagination-compact-wrapper';
    nav.setAttribute('aria-label', grid.dataset.paginationLabel || 'Pagination');

    const goToPage = (page) => {
      currentPage = page;
      applyFilters();
      writeUrl(true);
      const section = grid.closest('.intl-hub-browser') || grid;
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'pagination-nav pagination-box';
    prev.textContent = grid.dataset.prevLabel || '← Prev';
    prev.disabled = page <= 1;
    if (page > 1) prev.addEventListener('click', () => goToPage(page - 1));
    nav.append(prev);

    for (let p = 1; p <= totalPages; p += 1) {
      if (p === page) {
        const current = document.createElement('span');
        current.className = 'pagination-box pagination-page is-current';
        current.setAttribute('aria-current', 'page');
        current.textContent = String(p);
        nav.append(current);
      } else {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pagination-box pagination-page';
        btn.textContent = String(p);
        btn.addEventListener('click', () => goToPage(p));
        nav.append(btn);
      }
    }

    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'pagination-nav pagination-box';
    next.textContent = grid.dataset.nextLabel || 'Next →';
    next.disabled = page >= totalPages;
    if (page < totalPages) next.addEventListener('click', () => goToPage(page + 1));
    nav.append(next);

    paginationEl.replaceChildren(nav);
  }
  function applyFilters() {
    const query = search.value.trim(), engine = window.PlayPointSearch;
    const isFiltered = Boolean(query) || activeCategory !== 'all' || Boolean(gameFilter && gameFilter.value !== 'all') || Boolean(topicFilter && topicFilter.value !== 'all');
    document.body.classList.toggle('guide-is-filtered', isFiltered);
    document.body.classList.remove('reader-initial-filter');
    // 検索・分類の選択中は一致する結果を検索欄の直後に見せる。
    if (start) start.hidden = isFiltered;
    if (moreFilters && (gameFilter?.value !== 'all' || topicFilter?.value !== 'all')) moreFilters.open = true;
    // 閉じても選択中の条件が分かるよう、既存の見出しに表示する。
    if (filterSummary) filterSummary.textContent = [gameFilter, topicFilter]
      .filter(select => select && select.value !== 'all')
      .map(select => select.selectedOptions[0].textContent).join(' · ') || defaultFilterLabel;
    const byPath = new Map(articles.map(article => [article.path, article]));
    const ordered = cards.map(card => {
      const sourceArticle = byPath.get(new URL(card.href).pathname);
      // 検索用の別名や分類語を、読者に見せる抜粋へ混ぜない。
      const article = sourceArticle || { path: new URL(card.href).pathname, title: card.querySelector('.intl-guide-card__title')?.textContent || '', description: '', sections: [] };
      const searchable = { ...article, description: (article.description || '') + ' ' + card.dataset.search };
      return { card, article, searchable, score: query && engine ? engine.score(searchable, query, locale) : 0 };
    });
    const effectiveSort = (query && (!sortIsExplicit || sortMode === 'relevance')) ? 'relevance' : (sortMode === 'relevance' ? 'newest' : sortMode);
    if (effectiveSort === 'relevance' && query && engine) {
      ordered.sort((a, b) => (b.score - a.score) || (originalIndex.get(a.card) - originalIndex.get(b.card)));
    } else if (effectiveSort === 'oldest') {
      ordered.sort((a, b) => {
        const da = a.card.dataset.published || '';
        const db = b.card.dataset.published || '';
        if (!da && !db) return originalIndex.get(a.card) - originalIndex.get(b.card);
        if (!da) return 1;
        if (!db) return -1;
        return da.localeCompare(db) || (originalIndex.get(a.card) - originalIndex.get(b.card));
      });
    } else if (effectiveSort === 'updated') {
      ordered.sort((a, b) => {
        const da = a.card.dataset.modified || a.card.dataset.published || '';
        const db = b.card.dataset.modified || b.card.dataset.published || '';
        if (!da && !db) return originalIndex.get(a.card) - originalIndex.get(b.card);
        if (!da) return 1;
        if (!db) return -1;
        return db.localeCompare(da) || (originalIndex.get(a.card) - originalIndex.get(b.card));
      });
    } else {
      ordered.sort((a, b) => originalIndex.get(a.card) - originalIndex.get(b.card));
    }
    const matched = [];
    for (const item of ordered) {
      const { card } = item;
      const categoryMatches = activeCategory === 'all' || card.dataset.category === activeCategory;
      const game = card.querySelector('[data-game]');
      const gameMatches = !gameFilter || gameFilter.value === 'all' || (gameFilter.value === 'games' ? card.dataset.category === 'games' : game?.dataset.game === gameFilter.value);
      const topicMatches = !topicFilter || topicFilter.value === 'all' || (game?.dataset.topics || '').split(' ').includes(topicFilter.value);
      const queryMatches = !query || (engine ? engine.matches(item.searchable, query, locale) : card.dataset.search.toLowerCase().includes(query.toLowerCase()));
      const isMatch = categoryMatches && queryMatches && gameMatches && topicMatches;
      card.setAttribute('href', originalHrefs.get(card)); card.querySelector('.intl-guide-card__excerpt')?.remove();
      if (isMatch) matched.push(item);
      else card.hidden = true;
      grid.append(card);
    }
    const visible = matched.length;
    matchedCount = visible;
    const totalPages = Math.max(1, Math.ceil(visible / PAGE_SIZE));
    const page = Math.max(1, Math.min(currentPage, totalPages));
    // 仮のタイトル検索件数で、URLから受け取ったページ番号を上書きしない。
    if (!query || bodySearchStatus === 'ready') currentPage = page;
    const pageStart = (page - 1) * PAGE_SIZE;
    const pageEnd = pageStart + PAGE_SIZE;
    matched.forEach(({ card, article }, index) => {
      const inPage = index >= pageStart && index < pageEnd;
      card.hidden = !inPage;
      if (inPage && query && engine) {
        const snippet = engine.excerpt(article, query, locale);
        if (snippet.text && snippet.text.trim() !== article.title.trim()) {
          const paragraph = document.createElement('span'); paragraph.className = 'intl-guide-card__excerpt';
          paragraph.textContent = (snippet.heading ? snippet.heading + ' — ' : '') + snippet.text;
          (card.querySelector('.intl-guide-card__body') || card).append(paragraph);
        }
        if (snippet.id) card.href = article.path + '#' + encodeURIComponent(snippet.id);
      }
    });
    grid.dataset.paginationReady = 'true';
    updateResult(visible);
    renderPagination(visible, totalPages, page);
    if (!visible) recover();
  }
  function selectCategory(category, { focus = false, preservePage = false } = {}) {
    activeCategory = category;
    if (!preservePage) currentPage = 1;
    if (categoryFilter) categoryFilter.value = category;
    for (const button of buttons) { const active = button.dataset.guideFilter === category; button.classList.toggle('is-active', active); button.setAttribute('aria-pressed', String(active)); if (active && focus) button.focus({ preventScroll: true }); }
    applyFilters();
  }
  buttons.forEach(button => button.addEventListener('click', () => { selectCategory(button.dataset.guideFilter); writeUrl(true); trackFilter(); }));
  purposeButtons.forEach(link => link.addEventListener('click', (event) => {
    const target = link.dataset.purposeFilter;
    if (!target) return;
    event.preventDefault();
    selectCategory(target);
    writeUrl(true);
    trackFilter();
    const section = grid.closest('.intl-hub-browser') || grid;
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  categoryFilter?.addEventListener('change', () => { selectCategory(categoryFilter.value); writeUrl(true); trackFilter(); });
  sortSelect?.addEventListener('change', () => {
    sortMode = sortSelect.value;
    sortIsExplicit = true;
    saveStoredSort(sortMode);
    currentPage = 1;
    applyFilters();
    writeUrl(true);
  });
  [gameFilter, topicFilter].filter(Boolean).forEach(select => select.addEventListener('change', () => { currentPage = 1; applyFilters(); writeUrl(true); trackFilter(); }));
  // 計測はページ内の表示件数ではなく、検索全体の件数を使う。
  // 本文検索の取得待ち・失敗を0件と誤認しない。検索語そのものは渡さない。
  async function trackSearchResults(id) {
    const query = search.value.trim();
    if (query && bodySearchStatus === 'loading') await bodySearchPromise;
    if (id !== searchMeasurementId || search.value.trim() !== query) return;
    const params = query && bodySearchStatus !== 'ready' ? {} : { results_count: matchedCount };
    window.PlayPointAnalytics?.track('search', params);
  }
  // 失敗後は同じ語のままでも再フォーカスで再試行できる。成功・取得中は重複しない。
  search.addEventListener('focus', loadBodySearch);
  search.addEventListener('input', () => {
    syncSidebarSearch();
    currentPage = 1;
    const hasQuery = Boolean(search.value.trim());
    if (hasQuery && !sortIsExplicit) sortMode = 'relevance';
    else if (!hasQuery && sortMode === 'relevance') { sortIsExplicit = false; sortMode = readStoredSort(); }
    updateSortControl();
    applyFilters();
    writeUrl();
    const retryBodySearch = hasQuery && bodySearchStatus === 'failed';
    if (hasQuery && !retryBodySearch) loadBodySearch();
    clearTimeout(searchTimer);
    const measurementId = ++searchMeasurementId;
    searchTimer = setTimeout(() => {
      // 障害中の再取得は入力が止まってから。入力のたびに通信し直さない。
      if (retryBodySearch && search.value.trim()) loadBodySearch();
      trackSearchResults(measurementId);
    }, 400);
  });
  sidebarForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    search.value = (sidebarSearch?.value || '').trim();
    syncSidebarSearch();
    currentPage = 1;
    const hasQuery = Boolean(search.value);
    if (hasQuery && !sortIsExplicit) sortMode = 'relevance';
    else if (!hasQuery && sortMode === 'relevance') { sortIsExplicit = false; sortMode = readStoredSort(); }
    updateSortControl();
    applyFilters();
    writeUrl(true);
    if (hasQuery) loadBodySearch();
    clearTimeout(searchTimer);
    trackSearchResults(++searchMeasurementId);
    const section = grid.closest('.intl-hub-browser') || grid;
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  function applyHash() {
    const map = { '#intl-hub-account': 'account', '#intl-hub-earn': 'earn', '#intl-hub-game-billing': 'games', '#intl-hub-levels': 'levels', '#intl-hub-trouble': 'troubleshooting' };
    if (map[location.hash]) selectCategory(map[location.hash]);
  }
  window.addEventListener('hashchange', applyHash);
  window.addEventListener('popstate', () => { readUrl(); selectCategory(activeCategory, { preservePage: true }); if (search.value.trim()) loadBodySearch(); });
  readUrl(); applyHash(); selectCategory(activeCategory, { preservePage: true });
  let bodySearchPromise;
  let bodySearchNotice;
  async function fetchBodySearchIndex(cache) {
    const request = async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch('article-search-index.json', { cache, signal: controller.signal });
        // 本文受信が完了するまでは期限を解除しない。
        return { ok: response.ok, status: response.status, index: response.ok ? await response.json() : null };
      } finally { clearTimeout(timeout); }
    };
    const first = await request().catch(() => null);
    // 一時的な通信エラー・サーバー障害だけを1回再試行する。
    const response = !first || first.status >= 500
      ? await new Promise(resolve => setTimeout(resolve, 350)).then(request)
      : first;
    if (!response.ok) throw Error('Unavailable');
    return response.index;
  }
  function loadBodySearch() {
    if (bodySearchPromise) return bodySearchPromise;
    bodySearchNotice?.remove();
    bodySearchNotice = null;
    const cache = bodySearchStatus === 'failed' ? 'reload' : 'default';
    bodySearchStatus = 'loading';
    updateResult(matchedCount);
    bodySearchPromise = fetchBodySearchIndex(cache).then(index => {
      // 計算ツールへのカードは記事索引に含めない。実際の一覧記事とは全件突き合わせる。
      const expected = new Set(articles.map(article => article.path).filter(path => path.startsWith('/' + locale + '/articles/')));
      const byPath = window.PlayPointSearch.readIndex(index, locale, expected);
      articles = articles.map(article => byPath.get(article.path) || article);
      bodySearchStatus = 'ready';
      applyFilters();
    }).catch(() => {
      bodySearchPromise = null;
      bodySearchStatus = 'failed';
      applyFilters();
      bodySearchNotice = document.createElement('p');
      bodySearchNotice.setAttribute('role', 'status');
      bodySearchNotice.textContent = copy[4];
      search.after(bodySearchNotice);
    });
    return bodySearchPromise;
  }
  if (search.value.trim()) loadBodySearch();
})();
