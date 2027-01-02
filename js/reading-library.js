(function (root) {
  'use strict';
  const KEY = 'playpoint_reading_library_v1';
  const RECOVERY_KEY = 'playpointReadingLibraryRecoveryV1';
  const BLOG_KEY = 'katakata_blog_settings';
  const BLOG_RECOVERY_KEY = 'katakataBlogSettingsRecoveryV1';
  function normalizeArticlePath(value) {
    if (typeof value !== 'string') return null;
    if (/^\/(?:en\/|ko\/|tw\/)?articles\/[a-z0-9-]+\.html$/.test(value) && !value.endsWith('/index.html')) return value;
    if (/^\/games\/[a-z0-9-]+\/[a-z0-9-]+\/(?:index\.html)?$/.test(value)) return value.replace(/index\.html$/, '');
    return null;
  }
  function safePath(value) { return normalizeArticlePath(value) !== null; }
  function cleanItems(items, limit) {
    const seen = new Set();
    return (Array.isArray(items) ? items : []).map(item => item && ({ ...item, path: normalizeArticlePath(item.path) }))
      .filter(item => item && safePath(item.path) && typeof item.title === 'string' && !seen.has(item.path) && seen.add(item.path))
      .slice(0, limit).map(item => ({ path: item.path, title: item.title.slice(0, 240) }));
  }
  const plainObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
  function validateReadingStore(value) {
    if (!plainObject(value) || !Object.keys(value).every(key => ['saved', 'recent', 'historyEnabled'].includes(key))) return false;
    if ('historyEnabled' in value && typeof value.historyEnabled !== 'boolean') return false;
    for (const [key, limit] of [['saved', 100], ['recent', 20]]) {
      if (!(key in value)) continue;
      if (!Array.isArray(value[key]) || value[key].length > limit) return false;
      const seen = new Set();
      for (const item of value[key]) {
        if (!plainObject(item) || !Object.keys(item).every(name => name === 'path' || name === 'title') || typeof item.title !== 'string' || item.title.length > 240) return false;
        const articlePath = normalizeArticlePath(item.path);
        if (articlePath === null || articlePath !== item.path || seen.has(articlePath)) return false;
        seen.add(articlePath);
      }
    }
    return true;
  }
  function validateBlogSettings(value) {
    return plainObject(value)
      && (!('theme' in value) || value.theme === 'light' || value.theme === 'dark')
      && (!('sortNewestFirst' in value) || typeof value.sortNewestFirst === 'boolean')
      && (!('sortMode' in value) || ['newest', 'oldest', 'updated'].includes(value.sortMode));
  }
  const SAFETY = {
    [KEY]: [RECOVERY_KEY, validateReadingStore],
    [BLOG_KEY]: [BLOG_RECOVERY_KEY, validateBlogSettings]
  };
  const SAFETY_MARK = Symbol.for('pp.articleStorageSafety.v1');
  const rawReaders = new WeakMap();
  function storageValueKind(key, raw) {
    if (raw === null) return 0;
    let value;
    try { value = JSON.parse(raw); } catch { return 'malformed-json'; }
    if (Number.isInteger(value?.version) && value.version > 1) return 'future-version';
    return SAFETY[key][1](value) ? 1 : 'invalid-schema';
  }
  function sameRecovery(text, key, raw) {
    try { const value = JSON.parse(text); return value?.sourceKey === key && value?.raw === raw; } catch { return false; }
  }
  function installArticleStorageSafety(target = root, now = () => new Date().toISOString()) {
    let storage, prototype;
    try { storage = target?.localStorage; prototype = target?.Storage?.prototype; } catch { return false; }
    if (!storage || !prototype) return false;
    if (prototype[SAFETY_MARK]) return true;
    const originalGet = prototype.getItem, originalSet = prototype.setItem;
    if (typeof originalGet !== 'function' || typeof originalSet !== 'function') return false;
    try {
      rawReaders.set(storage, key => originalGet.call(storage, key));
      prototype.getItem = function (key) {
        key = String(key);
        const raw = originalGet.call(this, key), owned = SAFETY[key];
        if (this !== storage || !owned) return raw;
        const kind = storageValueKind(key, raw);
        if ((key === BLOG_KEY && kind !== 0 && kind !== 1) || kind === 'future-version') return null;
        return raw;
      };
      prototype.setItem = function (key, value) {
        key = String(key);
        const owned = SAFETY[key];
        if (this !== storage || !owned) return originalSet.call(this, key, value);
        value = String(value);
        if (storageValueKind(key, value) !== 1) throw new TypeError('refused to write invalid data');
        const raw = originalGet.call(this, key), reason = storageValueKind(key, raw);
        if (reason !== 0 && reason !== 1) {
          const recoveryKey = owned[0], recovery = originalGet.call(this, recoveryKey);
          if (recovery === null) originalSet.call(this, recoveryKey, JSON.stringify({ version: 1, sourceKey: key, reason, capturedAt: now(), raw }));
          else if (!sameRecovery(recovery, key, raw)) throw new Error('different recovery copy already exists');
        }
        return originalSet.call(this, key, value);
      };
      prototype[SAFETY_MARK] = true;
    } catch { return false; }
    return true;
  }
  function inspectStore(storage) {
    const raw = rawReaders.get(storage)?.(KEY) ?? storage.getItem(KEY);
    return { raw, kind: storageValueKind(KEY, raw) };
  }
  function recoverStore(storage, now = () => new Date().toISOString()) {
    const { raw, kind } = inspectStore(storage);
    if (kind === 0 || kind === 1) return false;
    if (kind === 'future-version') throw Object.assign(Error('Newer version is protected'), { code: 'future_version' });
    const existing = storage.getItem(RECOVERY_KEY);
    if (existing !== null && !sameRecovery(existing, KEY, raw)) throw Object.assign(Error('Existing recovery is protected'), { code: 'recovery_conflict' });
    if (existing === null) storage.setItem(RECOVERY_KEY, JSON.stringify({ version: 1, sourceKey: KEY, reason: kind, capturedAt: now(), raw }));
    // 退避の書込成功後だけ初期化。容量/権限エラーは元データを維持する。
    storage.setItem(KEY, JSON.stringify({ saved: [], recent: [], historyEnabled: true }));
    return true;
  }
  function makeStore(storage) {
    function read() {
      const inspected = inspectStore(storage);
      if (inspected.kind === 'future-version') throw Object.assign(Error('Newer version is protected'), { code: 'future_version' });
      const raw = JSON.parse(inspected.raw || '{}');
      return { saved: cleanItems(raw?.saved, 100), recent: cleanItems(raw?.recent, 20), historyEnabled: raw?.historyEnabled !== false };
    }
    function change(callback) {
      const state = read();
      // 無変更時に古いスナップショットを書き戻して別タブの更新を消さない。
      if (callback(state) !== false) storage.setItem(KEY, JSON.stringify(state));
      return state;
    }
    function updateSaved(item, desired) {
      const path = normalizeArticlePath(item?.path);
      if (!path) throw Error('Invalid article');
      return change(s => {
        const index = s.saved.findIndex(x => x.path === path);
        const present = index >= 0;
        if (desired === present) return false;
        if (present) s.saved.splice(index, 1);
        else {
          if (s.saved.length >= 100) throw Object.assign(Error('Saved list full'), { code: 'saved_limit' });
          // 従来のtoggleはタイトルのない新規項目を登録しない（既存項目はpathだけで解除可）。
          if (typeof item.title !== 'string') return false;
          s.saved.unshift({ path, title: item.title.slice(0, 240) });
        }
      });
    }
    return {
      read,
      toggle(item) { return updateSaved(item); },
      setSaved(item, desired) { return updateSaved(item, Boolean(desired)); },
      visit(item) {
        const articlePath = normalizeArticlePath(item?.path);
        if (!articlePath || typeof item.title !== 'string') return read();
        const article = { path: articlePath, title: item.title.slice(0, 240) };
        return change(s => {
          const first = s.recent[0];
          if (!s.historyEnabled || (first?.path === article.path && first.title === article.title)) return false;
          s.recent = [article, ...s.recent.filter(x => x.path !== article.path)].slice(0, 20);
        });
      },
      clear(type) {
        if (!['saved', 'recent'].includes(type)) throw Error('Invalid list');
        return change(s => { if (!s[type].length) return false; s[type] = []; });
      },
      remove(type, articlePath) {
        if (!['saved', 'recent'].includes(type)) throw Error('Invalid list');
        const path = normalizeArticlePath(articlePath);
        return change(s => {
          const index = s[type].findIndex(x => x.path === path);
          if (index === -1) return false;
          s[type].splice(index, 1);
        });
      },
      removeShown(type, shown) {
        if (!['saved', 'recent'].includes(type)) throw Error('Invalid list');
        const snapshot = new Map(shown.map(item => [item.path, item.title]));
        return change(state => {
          // Only clear the items the person saw, not concurrently added entries or other languages.
          const remaining = state[type].filter(item => !snapshot.has(item.path) || snapshot.get(item.path) !== item.title);
          if (remaining.length === state[type].length) return false;
          state[type] = remaining;
        });
      },
      history(enabled) {
        return change(s => {
          if (s.historyEnabled === Boolean(enabled)) return false;
          s.historyEnabled = Boolean(enabled);
        });
      }
    };
  }
  const COPY = {
    ja: ['あとで読む', '保存済み', '保存した記事・閲覧履歴', 'あとで読む', '最近読んだ記事', 'この記事をリストから削除', 'すべて削除', 'まだ記事はありません。', 'この端末だけに保存します（保存100件・履歴20件まで）。ブラウザのデータ削除で消えます。', '閲覧履歴を残す', '保存領域を利用できません。ブラウザの設定をご確認ください。', '保存しました。', '保存を解除しました。'],
    en: ['Read later', 'Saved', 'Saved articles & reading history', 'Read later', 'Recently read', 'Remove this article', 'Clear list', 'No articles yet.', 'Stored only on this device: up to 100 saved articles and 20 recent articles. Clearing browser data removes these lists.', 'Keep reading history', 'Storage is unavailable. Check your browser settings.', 'Article saved.', 'Article removed from saved.'],
    ko: ['나중에 읽기', '저장됨', '저장한 글·최근 읽은 글', '나중에 읽기', '최근 읽은 글', '목록에서 삭제', '목록 비우기', '아직 글이 없습니다.', '이 기기에만 저장됩니다. 저장한 글은 최대 100개, 최근 읽은 글은 20개까지이며 브라우저 데이터를 삭제하면 사라집니다.', '읽은 글 기록하기', '저장 공간을 사용할 수 없습니다. 브라우저 설정을 확인해 주세요.', '글을 저장했습니다.', '저장을 해제했습니다.'],
    tw: ['稍後閱讀', '已儲存', '已儲存文章與閱讀紀錄', '稍後閱讀', '最近閱讀', '從清單移除', '清空清單', '目前沒有文章。', '只儲存在此裝置：最多 100 篇收藏、20 篇閱讀紀錄。清除瀏覽器資料後，清單也會刪除。', '保留閱讀紀錄', '無法使用儲存空間，請檢查瀏覽器設定。', '已儲存文章。', '已取消儲存。']
  };
  const RECOVERY_COPY = {
    ja: ['保存データを読み取れません。元のデータは変更していません。', '退避して保存機能を初期化', '現在の保存・履歴を退避して、空のリストで再開しますか？', '元データを退避し、保存機能を初期化しました。', '新しいバージョンの保存データです。上書きせず保護しています。', '別の退避データがあるため初期化できません。データを確認してください。', 'このリストをすべて削除しますか？もう一方のリストは残ります。', '削除しました。', '容量不足のため保存できません。不要な保存記事を整理してください。'],
    en: ['Saved data could not be read. The original is unchanged.', 'Back up and reset reading lists', 'Back up current reading data and start with empty lists?', 'Original data backed up; reading lists reset.', 'Data from a newer version is protected from overwrite.', 'A different backup already exists. Review your saved data before resetting.', 'Clear this entire list? The other list will be kept.', 'List cleared.', 'Storage is full. Remove unneeded saved articles.'],
    ko: ['저장 데이터를 읽을 수 없습니다. 원본은 변경하지 않았습니다.', '백업 후 읽기 목록 초기화', '현재 데이터를 백업하고 빈 목록으로 시작할까요?', '원본을 백업하고 목록을 초기화했습니다.', '새 버전의 데이터는 덮어쓰지 않고 보호합니다.', '다른 백업이 있습니다. 초기화 전에 데이터를 확인해 주세요.', '이 목록을 모두 지울까요? 다른 목록은 유지됩니다.', '목록을 비웠습니다.', '저장 공간이 부족합니다. 불필요한 저장 글을 정리해 주세요.'],
    tw: ['無法讀取儲存資料，原始資料未變更。', '備份並重設閱讀清單', '備份目前的資料，並以空白清單重新開始？', '已備份原始資料並重設清單。', '這是較新版本的資料，已保護而不覆寫。', '已有不同的備份，請先檢查資料再重設。', '清除此清單的所有項目？另一份清單會保留。', '已清除清單。', '儲存空間不足，請移除不需要的已儲存文章。']
  };
  const api = { KEY, RECOVERY_KEY, BLOG_KEY, BLOG_RECOVERY_KEY, safePath, normalizeArticlePath, cleanItems, validateReadingStore, validateBlogSettings, installArticleStorageSafety, makeStore, inspectStore, recoverStore, COPY };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (!root?.document) return;
  installArticleStorageSafety(root);
  root.PlayPointReading = api;
  function init() {
    const document = root.document, pathname = normalizeArticlePath(root.location.pathname) || root.location.pathname;
    // 同じページの分類や履歴へ進んだときも、移動先をメニューで覆わない。
    document.querySelectorAll('.intl-mobile-menu').forEach(menu => menu.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const destination = new URL(link.href, root.location.href);
      if (destination.origin !== root.location.origin || destination.pathname !== root.location.pathname) return;
      menu.open = false;
      // 閉じたメニューの中へフォーカスを残さない。
      const target = destination.hash && document.getElementById(destination.hash.slice(1));
      if (target) { target.tabIndex = -1; target.focus({ preventScroll: true }); }
      else menu.querySelector('summary')?.focus({ preventScroll: true });
    }));
    const locale = pathname.match(/^\/(en|ko|tw)\//)?.[1] || 'ja', copy = COPY[locale];
    const hub = locale === 'ja' ? '/blog/' : `/${locale}/articles/`;
    const isHub = pathname === hub || pathname === hub + 'index.html';
    const article = document.querySelector('article.content, article'), h1 = document.querySelector('main h1, h1');
    const canSaveCurrent = !isHub && safePath(pathname) && Boolean(h1);
    const hasDrawerTrigger = Boolean(document.querySelector('[data-open-reading-library]'));
    if (!isHub && !canSaveCurrent && !hasDrawerTrigger) return;
    let store, storeError;
    function refreshStore() {
      try { store = makeStore(root.localStorage); store.read(); storeError = null; }
      catch (error) { store = null; storeError = error; }
    }
    refreshStore();
    const element = (tag, text) => { const el = document.createElement(tag); if (text) el.textContent = text; return el; };
    const status = element('span'); status.setAttribute('role', 'status');
    const recoveryCopy = RECOVERY_COPY[locale];
    function describeError(error) {
      if (error?.code === 'future_version') return recoveryCopy[4];
      if (error?.code === 'recovery_conflict') return recoveryCopy[5];
      if (error?.name === 'SyntaxError' || error?.code === 'recovery_source_changed') return recoveryCopy[0];
      if (error?.name === 'QuotaExceededError') return recoveryCopy[8];
      if (error?.code === 'saved_limit') return { ja: '保存は100件までです。不要な記事を削除してから保存してください。', en: 'You can save up to 100 articles. Remove one before saving another.', ko: '최대 100개까지 저장할 수 있습니다. 기존 글을 삭제한 뒤 저장해 주세요.', tw: '最多可儲存100篇，請先移除不需要的文章再儲存。' }[locale];
      return copy[10];
    }
    let buttonStatus;
    function attempt(action) { try { if (!store) throw storeError || Error('No storage'); action(); } catch (error) { status.textContent = describeError(error); if (buttonStatus) buttonStatus.textContent = status.textContent; } }
    let button, current, updateButton, refreshView;
    let writeQueue = Promise.resolve(), viewEpoch = 0;
    root.addEventListener('pagehide', () => { viewEpoch++; });
    root.addEventListener('pageshow', event => {
      if (event.persisted) { refreshStore(); attempt(() => refreshView?.()); }
    });
    function mutate(action, success, allowRecovery = false) {
      const epoch = viewEpoch;
      const work = async () => {
        if (epoch !== viewEpoch) return;
        try {
          if (!allowRecovery && !store) {
            refreshStore();
            if (!store) throw storeError || Error('No storage');
          }
          // Bundled staging pages may use a generation-specific asset. Never import across origins.
          const fallback = new URL('/js/storage-write-lock.js', root.location.href);
          let moduleHref = fallback.href;
          try {
            const configured = root.PlayPointStorageLockModuleUrl || root.PlayPointArticleBatch?.asset?.('/js/storage-write-lock.js');
            const candidate = new URL(configured || fallback.href, root.location.href);
            if (/^https?:$/.test(candidate.protocol) && candidate.origin === fallback.origin) moduleHref = candidate.href;
          } catch { /* An invalid override must not prevent use of the same-origin default. */ }
          const { withStorageWriteLock } = await import(moduleHref);
          const outcome = await withStorageWriteLock(KEY, () => {
            if (epoch !== viewEpoch) return null;
            const storage = root.localStorage;
            return { result: action(makeStore(storage), storage) };
          });
          if (outcome && epoch === viewEpoch) {
            status.textContent = '';
            if (buttonStatus) buttonStatus.textContent = '';
            success?.(outcome.result);
          }
        } catch (error) {
          if (epoch !== viewEpoch) return;
          // An intervening tab may have changed the persisted value while we were waiting.
          refreshStore();
          if (store) attempt(() => refreshView?.());
          const message = describeError(error);
          status.textContent = message;
          if (buttonStatus) buttonStatus.textContent = message;
        }
      };
      // Preserve this tab's intent order even when loading the module for the first time.
      writeQueue = writeQueue.then(work, work);
      return writeQueue;
    }
    const localLibrary = Boolean(document.querySelector('.guide-header'));
    const BOOKMARK_NS = 'http://www.w3.org/2000/svg';
    function createBookmarkIcon() {
      const svg = document.createElementNS(BOOKMARK_NS, 'svg');
      svg.setAttribute('class', 'reading-bookmark-icon');
      svg.setAttribute('width', '14');
      svg.setAttribute('height', '14');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('aria-hidden', 'true');
      const iconPath = document.createElementNS(BOOKMARK_NS, 'path');
      iconPath.setAttribute('d', 'M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z');
      svg.append(iconPath);
      return svg;
    }
    if (canSaveCurrent) {
      current = { path: pathname, title: h1.textContent.trim() };
      const tools = document.querySelector('[data-reading-tools]') || element('div'); tools.className = 'reading-tools';
      button = document.createElement('button'); button.type = 'button'; button.setAttribute('aria-pressed', 'false');
      const buttonLabel = element('span', copy[0]); buttonLabel.className = 'reading-bookmark-label';
      button.append(createBookmarkIcon(), buttonLabel);
      updateButton = (state = store.read()) => { const saved = state.saved.some(item => item.path === pathname); buttonLabel.textContent = copy[saved ? 1 : 0]; button.setAttribute('aria-pressed', String(saved)); };
      buttonStatus = element('span'); buttonStatus.setAttribute('role', 'status');
      refreshView = updateButton;
      button.addEventListener('click', () => {
        const desired = button.getAttribute('aria-pressed') !== 'true';
        return mutate(latest => latest.setSaved(current, desired), () => {
          refreshView(); buttonStatus.textContent = '';
        });
      });
      const link = element('a', copy[2]); link.href = (localLibrary ? '' : hub) + '#reading-library';
      link.dataset.readingLibraryLink = '';
      tools.replaceChildren(button, link, buttonStatus);
      if (!tools.isConnected) {
        const intlHero = locale !== 'ja' && h1.closest('.hero');
        const header = h1.closest('header');
        if (intlHero) intlHero.append(tools);
        else (header && !header.classList.contains('site-header') ? header : h1).after(tools);
      }
      // 履歴の書き込みに失敗しても、読み取れた保存状態は表示する。
      attempt(() => {
        const state = store.read();
        updateButton(state);
        const first = state.recent[0];
        if (state.historyEnabled && (first?.path !== current.path || first.title !== current.title)) {
          void mutate(latest => latest.visit(current), () => { if (localLibrary) render(); });
        }
      });
      if (!localLibrary) {
        root.addEventListener('storage', event => {
          if (event.key !== KEY && event.key !== null) return;
          const wasUnavailable = !store;
          refreshStore();
          attempt(() => {
            updateButton();
            if (wasUnavailable && buttonStatus) buttonStatus.textContent = '';
          });
        });
        return;
      }
    }
    const panel = document.getElementById('reading-library') || element('details'); panel.id = 'reading-library'; panel.className = 'reading-library';
    panel.replaceChildren(element('summary', copy[2]), element('p', copy[8]));
    const controls = element('div'); panel.append(controls, status);
    const mount = document.querySelector('[data-intl-guide-controls], #article-grid, #articles-grid, #blog-grid, .articles-grid');
    if (!panel.isConnected) {
      const intlDialogBody = locale !== 'ja' ? document.getElementById('intl-library-dialog-body') : null;
      const intlLibrarySlot = document.querySelector('[data-intl-reading-library-slot]');
      const sidebar = (!isHub && localLibrary && locale === 'ja') ? document.querySelector('aside.ja-article-sidebar') : null;
      if (intlDialogBody) intlDialogBody.append(panel);
      else if (sidebar) {
        // 保存・閲覧履歴を追従見出しの前に置き、スクロール中の重なりを防ぐ。
        sidebar.insertBefore(panel, sidebar.querySelector('.reader-follow'));
      } else if (intlLibrarySlot) intlLibrarySlot.append(panel);
      else if (mount) mount.before(panel);
      else (document.querySelector('main') || document.body).append(panel);
    }
    const localeFromPath = (value) => {
      let pathname = String(value || '');
      try { pathname = new URL(pathname, root.location ? root.location.href : 'https://playpoint-sim.com').pathname; } catch {}
      const match = pathname.match(/^\/(en|ko|tw)(?:\/|$)/);
      return match ? match[1] : 'ja';
    };
    const itemsForLocale = (items) => (Array.isArray(items) ? items.filter(item => item && localeFromPath(item.path) === locale) : []);
    function render() {
      // Use one successful read for both the bookmark and panel; a read error keeps the previous controls.
      const state = store.read();
      updateButton?.(state);
      const focused = controls.querySelector(':focus');
      const restoreKey = focused?.dataset.readingFocus;
      controls.replaceChildren();
      // 再訪時の入口は既存の履歴を使う。記録停止・空リストでは表示しない。
      const resume = isHub && locale === 'ja' && document.querySelector('[data-reading-resume]');
      if (resume) {
        const previous = state.historyEnabled && itemsForLocale(state.recent)[0];
        resume.replaceChildren(); resume.hidden = !previous;
        if (previous) {
          const heading = element('p', '前回読んだ記事'), link = element('a', previous.title);
          link.href = previous.path;
          const library = element('a', '保存した記事・閲覧履歴を見る'); library.href = '#reading-library';
          resume.append(heading, link, library);
        }
      }
      const label = element('label'), checkbox = element('input'); checkbox.type = 'checkbox'; checkbox.dataset.readingFocus = 'history'; checkbox.checked = state.historyEnabled;
      checkbox.addEventListener('change', () => {
        const desired = checkbox.checked;
        // 保存拒否や別タブでの破損時に、設定が変わったように見せない。
        checkbox.checked = state.historyEnabled;
        return mutate(latest => latest.history(desired), render);
      });
      label.append(checkbox, document.createTextNode(' ' + copy[9])); controls.append(label);
      ['saved', 'recent'].forEach((type, index) => {
        controls.append(element('h3', copy[3 + index])); const list = element('ul');
        const listItems = itemsForLocale(state[type]);
        if (!listItems.length) controls.append(element('p', copy[7]));
        for (const item of listItems) {
          const row = element('li'), link = element('a', item.title); link.href = item.path;
          const remove = element('button', '×'); remove.className = 'reading-library-remove'; remove.type = 'button'; remove.dataset.readingFocus = type + ':' + item.path; remove.setAttribute('aria-label', copy[5] + ': ' + item.title);
          remove.addEventListener('click', () => mutate(latest => latest.removeShown(type, [item]), render)); row.append(link, remove); list.append(row);
        }
        controls.append(list);
        if (listItems.length) {
          const clear = element('button', copy[6]); clear.type = 'button'; clear.dataset.readingFocus = 'clear:' + type;
          clear.addEventListener('click', () => {
            if (!root.confirm(recoveryCopy[6])) return;
            return mutate(latest => latest.removeShown(type, listItems), () => { render(); status.textContent = recoveryCopy[7]; });
          });
          controls.append(clear);
        }
      });
      if (restoreKey) (Array.from(controls.querySelectorAll('[data-reading-focus]')).find(el => el.dataset.readingFocus === restoreKey) || controls.querySelector('input'))?.focus({ preventScroll: true });
      root.dispatchEvent(new root.CustomEvent('playpoint:reading-library-change'));
    }
    function openFromHash() { if (root.location.hash === '#reading-library') { panel.open = true; panel.scrollIntoView({ block: 'start' }); } }
    refreshView = render;
    if (store) attempt(render);
    else {
      status.textContent = describeError(storeError);
      try {
        const kind = inspectStore(root.localStorage).kind;
        if (kind === 'malformed-json' || kind === 'invalid-schema') {
          const recover = element('button', recoveryCopy[1]); recover.type = 'button';
          recover.addEventListener('click', () => {
            try {
              const expected = inspectStore(root.localStorage);
              if (expected.kind === 0 || expected.kind === 1) { refreshStore(); render(); status.textContent = ''; return; }
              if (!root.confirm(recoveryCopy[2])) return;
              return mutate((latest, storage) => {
                const current = inspectStore(storage);
                if (current.kind === 0 || current.kind === 1) return false;
                if (current.kind === 'future-version') throw Object.assign(Error('Newer version is protected'), {code: 'future_version'});
                if (current.raw !== expected.raw) throw Object.assign(Error('Recovery source changed'), {code: 'recovery_source_changed'});
                return recoverStore(storage);
              }, restored => {
                refreshStore(); render(); status.textContent = restored ? recoveryCopy[3] : '';
                if (buttonStatus) buttonStatus.textContent = '';
                controls.querySelector('input')?.focus();
              }, true);
            } catch (error) { status.textContent = describeError(error); }
          });
          controls.append(recover);
        }
      } catch { /* 権限拒否時は初期化ボタンを出さない。 */ }
    }
    openFromHash(); root.addEventListener('hashchange', openFromHash);
    root.addEventListener('storage', event => {
      if (event.key !== KEY && event.key !== null) return;
      const wasUnavailable = !store;
      refreshStore();
      attempt(() => {
        render();
        if (wasUnavailable) {
          status.textContent = '';
          if (buttonStatus) buttonStatus.textContent = '';
        }
      });
    });
  }
  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', init); else init();
})(typeof globalThis === 'object' ? globalThis : this);
