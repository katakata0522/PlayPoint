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
  const moreFilters = document.querySelector('[data-guide-more]');
  const filterSummary = moreFilters?.querySelector('summary');
  const defaultFilterLabel = filterSummary?.textContent;
  if (!grid || !search || !buttons.length || !result || !empty) return;
  const PAGE_SIZE = Math.max(1, Number(grid.dataset.pageSize || 12));
  const locale = location.pathname.split('/')[1];
  const copy = {
    en: ['Search all categories', 'Reset search and filters', 'Related to some of your keywords', 'Start with these guides', 'Full-text search is unavailable. You can still search titles.'],
    ko: ['모든 분류에서 검색', '검색·분류 초기화', '입력한 일부 키워드와 관련된 글', '먼저 볼 가이드', '본문 검색을 불러오지 못했습니다. 제목으로 검색할 수 있습니다.'],
    tw: ['搜尋所有分類', '清除搜尋與篩選', '與部分關鍵字相關的文章', '可以先看這些指南', '無法載入全文搜尋，目前仍可搜尋標題。']
  }[locale];
  const cards = Array.from(grid.querySelectorAll('[data-guide-card]'));
  const originalHrefs = new Map(cards.map(card => [card, card.getAttribute('href')]));
  let articles = cards.map(card => ({ path: new URL(card.href).pathname, title: card.querySelector('.intl-guide-card__title')?.textContent || '', description: '', sections: [] }));
  let activeCategory = 'all';
  let currentPage = 1;
  let searchTimer;
  let bodySearchStatus = 'idle';
  const loadingCopy = { en: 'Searching article text…', ko: '본문 검색 중…', tw: '正在搜尋內文…' }[locale];
  const categories = new Set(buttons.map(button => button.dataset.guideFilter));
  function readUrl() {
    const params = new URLSearchParams(location.search);
    search.value = params.get('pp_q') ?? params.get('q') ?? '';
    for (const [select, key] of [[gameFilter, 'game'], [topicFilter, 'topic']]) {
      if (select) select.value = [...select.options].some(option => option.value === params.get(key)) ? params.get(key) : 'all';
    }
    activeCategory = categories.has(params.get('category')) ? params.get('category') : 'all';
    const parsedPage = Number.parseInt(params.get('page') || '1', 10);
    currentPage = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  }
  function writeUrl(push = false) {
    const url = new URL(location.href);
    url.searchParams.delete('q');
    for (const [key, value] of [['pp_q', search.value.trim()], ['game', gameFilter?.value], ['topic', topicFilter?.value], ['category', activeCategory]]) {
      if (value && value !== 'all') url.searchParams.set(key, value); else url.searchParams.delete(key);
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
    // 全件数は分類欄にあるため、絞り込み前だけ重複表示を省く。
    result.classList.toggle('is-default', !search.value.trim() && activeCategory === 'all' && (!gameFilter || gameFilter.value === 'all') && (!topicFilter || topicFilter.value === 'all'));
    const template = count === 1 && grid.dataset.resultTemplateSingle || grid.dataset.resultTemplate || '{count}';
    result.textContent = loading ? loadingCopy : template.replace('{count}', String(count));
    empty.hidden = loading || count !== 0; recovery.hidden = loading || count !== 0;
  }
  function addButton(label, action) { const button = document.createElement('button'); button.type = 'button'; button.textContent = label; button.addEventListener('click', action); recovery.append(button); }
  function recover() {
    recovery.replaceChildren();
    const selectedGame = gameFilter && !['all', 'games'].includes(gameFilter.value) ? gameFilter.value : null;
    if (selectedGame && (topicFilter?.value !== 'all' || search.value.trim())) addButton({ en: 'Show other guides for this game', ko: '이 게임의 다른 가이드 보기', tw: '查看此遊戲的其他指南' }[locale], () => { search.value = ''; topicFilter.value = 'all'; selectCategory('all'); writeUrl(true); trackFilter(); });
    if (activeCategory !== 'all') addButton(copy[0], () => { selectCategory('all'); writeUrl(true); trackFilter(); });
    addButton(copy[1], () => { search.value = ''; if (gameFilter) gameFilter.value = 'all'; if (topicFilter) topicFilter.value = 'all'; selectCategory('all'); writeUrl(true); trackFilter(); search.focus(); });
    const candidates = selectedGame ? articles.filter(article => cards.some(card => new URL(card.href).pathname === article.path && card.querySelector('[data-game]')?.dataset.game === selectedGame)) : articles;
    const suggestions = window.PlayPointSearch?.suggest(candidates, search.value, locale) || [];
    const heading = document.createElement('p'); heading.textContent = copy[suggestions.length ? 2 : 3]; recovery.append(heading);
    const list = document.createElement('ul');
    const choices = suggestions.length ? suggestions : candidates.slice(0, 3);
    choices.forEach(article => { const li = document.createElement('li'), link = document.createElement('a'); link.href = article.path; link.textContent = article.title; li.append(link); list.append(li); });
    recovery.append(list);
  }
  function renderPagination(totalItems, totalPages) {
    if (pageSummary) {
      if (totalItems === 0) {
        pageSummary.hidden = true;
      } else {
        pageSummary.hidden = false;
        const startItem = (currentPage - 1) * PAGE_SIZE + 1;
        const endItem = Math.min(currentPage * PAGE_SIZE, totalItems);
        const tpl = grid.dataset.pageSummaryTemplate || '{start}-{end} / {total}';
        pageSummary.textContent = tpl
          .replace('{start}', String(startItem))
          .replace('{end}', String(endItem))
          .replace('{total}', String(totalItems))
          .replace('{page}', String(currentPage))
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
    prev.disabled = currentPage <= 1;
    if (currentPage > 1) prev.addEventListener('click', () => goToPage(currentPage - 1));
    nav.append(prev);

    for (let p = 1; p <= totalPages; p += 1) {
      if (p === currentPage) {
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
    next.disabled = currentPage >= totalPages;
    if (currentPage < totalPages) next.addEventListener('click', () => goToPage(currentPage + 1));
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
    if (query && engine) ordered.sort((a, b) => b.score - a.score);
    const matched = [];
    for (const item of ordered) {
      const { card } = item;
      const categoryMatches = activeCategory === 'all' || card.dataset.category === activeCategory;
      const game = card.querySelector('[data-game]');
      const gameMatches = !gameFilter || gameFilter.value === 'all' || (gameFilter.value === 'games' ? Boolean(game) : game?.dataset.game === gameFilter.value);
      const topicMatches = !topicFilter || topicFilter.value === 'all' || (game?.dataset.topics || '').split(' ').includes(topicFilter.value);
      const queryMatches = !query || (engine ? engine.matches(item.searchable, query, locale) : card.dataset.search.toLowerCase().includes(query.toLowerCase()));
      const isMatch = categoryMatches && queryMatches && gameMatches && topicMatches;
      card.setAttribute('href', originalHrefs.get(card)); card.querySelector('.intl-guide-card__excerpt')?.remove();
      if (isMatch) matched.push(item);
      else card.hidden = true;
      grid.append(card);
    }
    const visible = matched.length;
    const totalPages = Math.max(1, Math.ceil(visible / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;
    const pageStart = (currentPage - 1) * PAGE_SIZE;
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
    renderPagination(visible, totalPages);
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
  [gameFilter, topicFilter].filter(Boolean).forEach(select => select.addEventListener('change', () => { currentPage = 1; applyFilters(); writeUrl(true); trackFilter(); }));
  search.addEventListener('focus', loadBodySearch, { once: true });
  search.addEventListener('input', () => { currentPage = 1; applyFilters(); writeUrl(); if (search.value.trim()) loadBodySearch(); clearTimeout(searchTimer); searchTimer = setTimeout(() => window.PlayPointAnalytics?.track('search', { results_count: cards.filter(card => !card.hidden).length }), 400); });
  function applyHash() {
    const map = { '#intl-hub-account': 'account', '#intl-hub-earn': 'earn', '#intl-hub-levels': 'levels', '#intl-hub-trouble': 'troubleshooting' };
    if (map[location.hash]) selectCategory(map[location.hash]);
  }
  window.addEventListener('hashchange', applyHash);
  window.addEventListener('popstate', () => { readUrl(); selectCategory(activeCategory, { preservePage: true }); if (search.value.trim()) loadBodySearch(); });
  readUrl(); applyHash(); selectCategory(activeCategory, { preservePage: true });
  let bodySearchPromise;
  function loadBodySearch() {
    if (bodySearchPromise) return bodySearchPromise;
    bodySearchStatus = 'loading';
    updateResult(cards.filter(card => !card.hidden).length);
    bodySearchPromise = fetch('article-search-index.json').then(response => { if (!response.ok) throw Error('Unavailable'); return response.json(); }).then(index => {
    const byPath = new Map(index.articles.map(article => [article.path, article]));
    articles = articles.map(article => byPath.get(article.path) || article); bodySearchStatus = 'ready'; applyFilters();
  }).catch(() => { bodySearchStatus = 'failed'; applyFilters(); const notice = document.createElement('p'); notice.setAttribute('role', 'status'); notice.textContent = copy[4]; search.after(notice); });
    return bodySearchPromise;
  }
  if (search.value.trim()) loadBodySearch();
})();
