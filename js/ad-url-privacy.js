'use strict';

(() => {
    if (window.PlayPointAdPrivacy) return;

    const Url = window.URL;
    let paused = false;
    let monitoring = false;

    const SAFE_TAXONOMY_VALUE = /^[\p{L}\p{N} ・：:._-]{1,40}$/u;
    const SAFE_ATTR_VALUE = /^[a-zA-Z0-9._-]{1,64}$/;
    const SAFE_CLICK_ID = /^[a-zA-Z0-9._-]{1,128}$/;
    const SAFE_SORT_VALUE = /^(?:newest|oldest|popular|updated|title|relevance|recommended)$/i;
    const SAFE_PAGE_VALUE = /^[1-9]\d{0,3}$/;
    const SAFE_WIDGET_ENTRY = /^widget$/;
    const SAFE_HASH_PATTERN = /^#[a-z][a-z0-9_-]{0,63}$/i;
    const SAFE_HASH_PREFIXES = ['intl-hub-', 'section-', 'article-section-', 'product-detail-', 'step-', 'current-info-'];
    const SAFE_HASH_EXACT = new Set([
        'main-content', 'reading-library', 'install-app', 'reader-popular',
        'related-guides', 'game-calculator', 'redemption-table', 'about-section',
        'quick-answer', 'decision-guide', 'play-points', 'official-source-scope',
        'article-list-title', 'faq', 'known-unknown', 'sources', 'differences'
    ]);

    function isSafeTaxonomyValue(rawVal) {
        if (!rawVal || rawVal.length > 200) return false;
        let decoded;
        try {
            decoded = decodeURIComponent(rawVal.replace(/\+/g, ' '));
        } catch {
            return false;
        }
        return SAFE_TAXONOMY_VALUE.test(decoded) && !/\d{5,}/.test(decoded);
    }

    function isSafeQueryParam(rawKey, rawVal) {
        if (!rawKey || !rawVal || /[%+]/.test(rawKey)) return false;
        switch (rawKey) {
            case 'game':
            case 'topic':
            case 'category':
                return isSafeTaxonomyValue(rawVal);
            case 'sort':
                return SAFE_SORT_VALUE.test(rawVal);
            case 'page':
                return SAFE_PAGE_VALUE.test(rawVal);
            case 'entry':
                return SAFE_WIDGET_ENTRY.test(rawVal);
            case 'utm_source':
            case 'utm_medium':
            case 'utm_campaign':
            case 'utm_content':
                return SAFE_ATTR_VALUE.test(rawVal);
            case 'gclid':
            case 'fbclid':
            case 'srsltid':
            case 'yclid':
                return SAFE_CLICK_ID.test(rawVal);
            default:
                return false;
        }
    }

    function isSafeQuery(search) {
        if (!search) return true;
        if (search[0] !== '?' || search.length === 1) return false;
        const seen = new Set();
        const parts = search.slice(1).split('&');
        for (const part of parts) {
            const eq = part.indexOf('=');
            if (eq <= 0) return false;
            const rawKey = part.slice(0, eq);
            const rawVal = part.slice(eq + 1);
            if (seen.has(rawKey)) return false;
            seen.add(rawKey);
            if (!isSafeQueryParam(rawKey, rawVal)) return false;
        }
        return true;
    }

    function isSafeHash(hash, checkDom) {
        if (!hash) return true;
        if (!SAFE_HASH_PATTERN.test(hash)) return false;
        const id = hash.slice(1);
        if (SAFE_HASH_EXACT.has(id)) return true;
        if (SAFE_HASH_PREFIXES.some(prefix => id.startsWith(prefix))) return true;
        if (checkDom && typeof document.getElementById === 'function') {
            try {
                return Boolean(document.getElementById(id));
            } catch {
                return false;
            }
        }
        return false;
    }

    function hasPrivateContext(raw, { allowEmpty = false, isReferrer = false, currentOrigin = '' } = {}) {
        if (allowEmpty && raw === '') return false;
        if (typeof raw !== 'string' || typeof Url !== 'function') return true;
        try {
            const url = new Url(raw);
            if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
                return true;
            }
            if (isReferrer && currentOrigin && url.origin !== currentOrigin) {
                return false;
            }
            if (!isSafeQuery(url.search)) return true;
            if (!isSafeHash(url.hash, !isReferrer)) return true;
            return false;
        } catch {
            return true;
        }
    }

    function protect(nextUrl) {
        try {
            let currentOrigin = '';
            try {
                currentOrigin = new Url(window.location.href).origin;
            } catch {
                paused = true;
            }
            paused = paused || hasPrivateContext(window.location.href)
                || hasPrivateContext(document.referrer, { allowEmpty: true, isReferrer: true, currentOrigin });
            if (nextUrl != null) {
                // native historyへ渡す値を二重に文字列化しない。未知の型は広告だけ保留する。
                paused = paused || typeof nextUrl !== 'string'
                    || hasPrivateContext(new Url(nextUrl, window.location.href).href);
            }
        } catch {
            paused = true;
        }
        if (!paused) return true;
        try {
            // Google公式API。入力をURLに残すページでは、このdocument中は再開しない。
            // https://support.google.com/adsense/answer/7670312
            (window.adsbygoogle = window.adsbygoogle || []).pauseAdRequests = 1;
            return true;
        } catch {
            return false;
        }
    }

    try {
        for (const name of ['pushState', 'replaceState']) {
            const original = window.history[name];
            if (typeof original !== 'function') throw new Error('history unavailable');
            const wrapped = function (state, title, url) {
                // Google側のhistory監視へ生のURLが渡る前に保留する。
                if (!protect(url)) throw new Error('広告URLを保護できないため履歴更新を中止しました。');
                return original.apply(this, arguments);
            };
            window.history[name] = wrapped;
            if (window.history[name] !== wrapped) throw new Error('history unavailable');
        }
        for (const name of ['popstate', 'pageshow', 'hashchange']) {
            window.addEventListener(name, () => protect());
        }
        for (const name of ['playpoint:consent-ready', 'playpoint:consent-updated']) {
            document.addEventListener(name, () => protect());
        }
        monitoring = true;
    } catch {
        // URL遷移を監視できない環境でも、CMP用ライブラリは保留状態で起動できる。
        paused = true;
    }

    protect();
    window.PlayPointAdPrivacy = Object.freeze({
        protect,
        getState() { return { paused, monitoring }; }
    });
})();
