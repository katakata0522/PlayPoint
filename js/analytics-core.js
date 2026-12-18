'use strict';

(() => {
    if (window.PlayPointAnalytics) return;

    const ENTRY_STORAGE_KEY = 'playpointCalculatorEntryContext';
    const PRESET_STORAGE_KEY = 'playpointPendingCalculatorPreset';
    const ENTRY_MAX_AGE_MS = 30 * 60 * 1000;
    const MAX_PENDING_EVENTS = 20;
    const MAX_TEXT_LENGTH = 120;
    const AUTOMATIC_SEARCH_KEYS = ['q', 's', 'search', 'query', 'keyword'];
    // 共有条件・検索語・日記等の入力をURL文脈へ渡さず、既存の流入判定だけを残す。
    const ATTRIBUTION_QUERY_KEYS = new Set([
        'utm_source', 'utm_medium', 'utm_campaign', 'utm_id', 'utm_term', 'utm_content',
        'utm_source_platform', 'utm_creative_format', 'utm_marketing_tactic',
        'gclid', 'dclid', 'gbraid', 'wbraid', 'gclsrc', 'gad_source', 'gad_campaignid', '_gl'
    ]);
    const CALCULATION_EVENTS = new Set([
        'calculation_completed',
        'reverse_calculation_completed'
    ]);
    const CALCULATOR_ATTRIBUTION_EVENTS = new Set([
        ...CALCULATION_EVENTS,
        'calculator_form_started',
        'calculator_funnel_completed'
    ]);
    const CALCULATOR_ENTRY_PARAMS = [
        'entry_source_path',
        'entry_link_context',
        'calculator_preset'
    ];
    // 役割別の次の行動を標準eventNameだけでも集計する。解決完了・再訪とは区別する。
    const ROLE_ACTION_EVENTS = Object.freeze({
        decision_support: 'article_decision_action',
        troubleshooting: 'article_resolution_action',
        reference: 'article_reference_action'
    });
    const CALCULATOR_PATHS = new Set(['/', '/en/', '/ko/', '/tw/', '/hk/', '/in/']);
    // 同名パラメータでもイベントごとに意味が異なる。海外ナビの分類で
    // 日本語ブログのarticle_categoryや計算結果の外部遷移を消さない。
    const RESULT_LINK_PARAM_VALUES = Object.freeze({
        destination_type: new Set(['internal', 'external', 'official_google_support'])
    });
    const RESULT_DECISION_PARAM_VALUES = Object.freeze({
        ...RESULT_LINK_PARAM_VALUES,
        link_position: new Set(['purchase-check', 'game-calculators'])
    });
    const ENUM_PARAM_VALUES = Object.freeze({
        purchase_comparison_opened: Object.freeze({ game_id: new Set(['monst']), region: new Set(['JP']) }),
        purchase_comparison_completed: Object.freeze({ game_id: new Set(['monst']), region: new Set(['JP']) }),
        game_form_started: Object.freeze({
            game_id: new Set(['genshin', 'starrail', 'zzz', 'bluearchive', 'pokepoke', 'fgo', 'umamusume', 'monst', 'gakumas', 'proseka', 'nikke', 'wutheringwaves', 'dokkan', 'pad', 'arknights', 'hbr', 'mementomori', 'phantomparade', 'reverse1999', 'honkai3rd', 'shadowversewb', 'prospi-a', 'pokemon-go', 'efootball']),
            region: new Set(['JP', 'US', 'KR', 'TW'])
        }),
        game_calculation_completed: Object.freeze({
            game_id: new Set(['genshin', 'starrail', 'zzz', 'bluearchive', 'pokepoke', 'fgo', 'umamusume', 'monst', 'gakumas', 'proseka', 'nikke', 'wutheringwaves', 'dokkan', 'pad', 'arknights', 'hbr', 'mementomori', 'phantomparade', 'reverse1999', 'honkai3rd', 'shadowversewb', 'prospi-a', 'pokemon-go', 'efootball']),
            region: new Set(['JP', 'US', 'KR', 'TW']),
            amount_bucket: new Set(['under_10_units', '10_to_99_units', '100_to_999_units', '1000_units_or_more']),
            calculation_basis: new Set(['payment_estimate', 'eligible_price'])
        }),
        guide_filter_changed: Object.freeze({
            locale: new Set(['en', 'ko', 'tw']),
            game_id: new Set(['all', 'games', 'fgo', 'genshin', 'monst', 'starrail', 'zzz', 'umamusume', 'proseka', 'pokepoke', 'pad', 'arknights', 'dokkan', 'hbr', 'honkai3rd', 'phantomparade', 'prospi-a', 'pokemon-go', 'efootball']),
            purchase_topic: new Set(['all', 'pass', 'trial', 'shop', 'rewards', 'version']),
            category_name: new Set(['all', 'account', 'earn', 'levels', 'troubleshooting', 'guides'])
        }),
        benefit_filter_changed: Object.freeze({
            rank_filter: new Set(['all', 'bronze', 'silver', 'gold', 'platinum', 'diamond']),
            pass_filter: new Set(['all', 'yes', 'no']),
            benefit_tab: new Set(['all', 'active', 'soon', 'upcoming', 'ended', 'other'])
        }),
        article_navigation_click: Object.freeze({
            component: new Set(['site_identity', 'global_nav', 'breadcrumb', 'region_switch', 'next_step', 'popular', 'related', 'author', 'katakatalab', 'browse', 'citation', 'diary', 'contextual_action']),
            locale: new Set(['ja', 'en', 'ko', 'tw']),
            article_role: new Set(['calculator_bridge', 'decision_support', 'troubleshooting', 'retention', 'game_decision', 'reference', 'hold']),
            article_category: new Set(['account', 'earn', 'levels', 'troubleshooting', 'guides']),
            destination_type: new Set(['calculator', 'diary', 'article', 'guide_hub', 'category', 'operator_profile', 'external_profile', 'region_home', 'section', 'internal', 'external', 'official_google_support'])
        }),
        result_related_article_clicked: RESULT_LINK_PARAM_VALUES,
        result_decision_link_clicked: RESULT_DECISION_PARAM_VALUES
    });
    const REQUIRED_PARAMS = Object.freeze({
        purchase_comparison_opened: Object.freeze(['game_id', 'region']),
        purchase_comparison_completed: Object.freeze(['game_id', 'region']),
        game_form_started: Object.freeze(['game_id', 'region']),
        game_calculation_completed: Object.freeze(['game_id', 'region', 'amount_bucket', 'calculation_basis']),
        guide_filter_changed: Object.freeze(['locale', 'game_id', 'purchase_topic', 'category_name']),
        article_navigation_click: Object.freeze(['source_path', 'component', 'locale', 'article_role', 'article_category', 'destination_type']),
        article_decision_action: Object.freeze(['source_path']),
        article_resolution_action: Object.freeze(['source_path']),
        article_reference_action: Object.freeze(['source_path'])
    });
    const ALLOWED_PARAMS = Object.freeze({
        purchase_comparison_opened: ['game_id', 'region'],
        purchase_comparison_completed: ['game_id', 'region'],
        page_view: [],
        calculation_completed: ['calculation_mode', 'region', 'target_status', 'entry_source', 'entry_medium', 'entry_campaign', 'entry_source_path', 'entry_link_context', 'calculator_preset'],
        reverse_calculation_completed: ['calculation_mode', 'region', 'entry_source', 'entry_medium', 'entry_campaign', 'entry_source_path', 'entry_link_context', 'calculator_preset'],
        calculator_form_started: ['calculation_mode', 'region', 'start_field', 'entry_source_path', 'entry_link_context', 'calculator_preset'],
        calculator_funnel_completed: ['calculation_mode', 'region', 'entry_source_path', 'entry_link_context', 'calculator_preset'],
        calculator_validation_error: ['calculation_mode', 'region', 'error_type'],
        calculator_mode_changed: ['region', 'from_mode', 'to_mode'],
        diary_tab_opened: ['region', 'open_surface'],
        diary_entry_saved: ['region', 'entry_type'],
        article_to_calculator_clicked: ['source_path', 'link_context', 'destination_path'],
        article_navigation_click: ['source_path', 'target_path', 'component', 'locale', 'article_role', 'article_category', 'destination_type', 'link_position'],
        article_decision_action: ['source_path', 'target_path'],
        article_resolution_action: ['source_path', 'target_path'],
        article_reference_action: ['source_path', 'target_path'],
        lp_to_calculator_clicked: ['source_path', 'source_surface', 'entry_campaign', 'link_context'],
        lp_related_link_clicked: ['source_path', 'target_path', 'link_context'],
        result_related_article_clicked: ['source_path', 'target_path', 'destination_type', 'target_status', 'calculation_mode', 'link_position'],
        result_decision_link_clicked: ['source_path', 'target_path', 'destination_type', 'target_status', 'calculation_mode', 'link_position'],
        share_url_copied: ['calculation_mode', 'region', 'target_status'],
        share_x_clicked: ['calculation_mode', 'region', 'target_status'],
        calendar_reminder_added: ['region', 'calendar_type'],
        pwa_install_accepted: ['region', 'install_surface'],
        widget_referral_landed: ['region', 'entry_surface'],
        widget_code_copied: ['theme', 'language', 'mode'],
        web_vital: ['metric_name', 'metric_rating', 'metric_value_bucket', 'page_group', 'release_version'],
        article_click: ['article_title', 'article_category'],
        search: ['results_count', 'intent_id'],
        reader_question_clicked: ['candidate_id', 'source_path', 'target_path'],
        benefit_filter_changed: ['rank_filter', 'pass_filter', 'benefit_tab', 'results_count'],
        reader_calendar_download: ['results_count'],
        category_filter: ['category_name'],
        theme_change: ['theme_mode'],
        points_cost_calculation_completed: ['region', 'status', 'point_bucket'],
        game_form_started: ['game_id', 'region'],
        game_calculation_completed: ['game_id', 'region', 'amount_bucket', 'calculation_basis'],
        guide_filter_changed: ['locale', 'game_id', 'purchase_topic', 'category_name']
    });

    const pendingEvents = [];
    let analyticsReady = false;
    let initialPageViewSent = false;
    let activeCalculatorEntry = null;
    let calculationEntryConsumed = false;
    let gtagBridge = null;
    let articleCalculatorTrackingInstalled = false;

    function getConsentStatus() {
        if (!window.PlayPointConsent || typeof window.PlayPointConsent.getStatus !== 'function') return null;
        return window.PlayPointConsent.getStatus();
    }

    function hasConsent() {
        return getConsentStatus() === 'granted';
    }

    function sanitizeValue(key, value, enumRules = {}) {
        if (value === undefined || value === null || value === '') return null;
        if (key === 'intent_id' || key === 'candidate_id') {
            return ['earn_free', 'use_points', 'current_benefits', 'rank_cost', 'weekly_rewards', 'point_value', 'troubleshooting', 'other'].includes(value) ? value : null;
        }
        if (key === 'link_position') {
            // 数値位置は従来どおり。購入確認の固定値だけを対象イベント内で許可する。
            if (enumRules.link_position && enumRules.link_position.has(value)) return value;
            const numberValue = Number(value);
            return Number.isInteger(numberValue) && numberValue >= 1 && numberValue <= 10
                ? numberValue
                : null;
        }
        if (key === 'results_count') {
            const numberValue = Number(value);
            return Number.isInteger(numberValue) && numberValue >= 0 ? numberValue : null;
        }

        let text = String(value).trim();
        if (!text) return null;
        const enumValues = enumRules[key];
        if (enumValues && !enumValues.has(text)) return null;
        if (key.endsWith('_path')) {
            try {
                const url = new URL(text, window.location.origin);
                if (url.origin !== window.location.origin) return null;
                text = url.pathname;
            } catch (error) {
                return null;
            }
        }
        return text.replace(/[<>"']/g, '').slice(0, MAX_TEXT_LENGTH);
    }

    function sanitizeAllowedParams(allowed, params = {}, enumRules = {}) {
        if (!Array.isArray(allowed) || !params || typeof params !== 'object') return null;
        return allowed.reduce((clean, key) => {
            const value = sanitizeValue(key, params[key], enumRules);
            if (value !== null) clean[key] = value;
            return clean;
        }, {});
    }

    function sanitizeParams(eventName, params = {}) {
        const allowed = ALLOWED_PARAMS[eventName];
        if (!allowed) return null;
        const clean = sanitizeAllowedParams(allowed, params, ENUM_PARAM_VALUES[eventName]);
        if (!clean) return null;
        const required = REQUIRED_PARAMS[eventName];
        if (required && required.some(key => clean[key] === undefined)) return null;
        return clean;
    }

    function sanitizeCalculatorEntry(params = {}) {
        return sanitizeAllowedParams(CALCULATOR_ENTRY_PARAMS, params) || {};
    }

    function getEntryContext() {
        if (typeof URLSearchParams === 'undefined' || !window.location) return {};
        const params = new URLSearchParams(window.location.search);
        return {
            entry_source: params.get('utm_source') || undefined,
            entry_medium: params.get('utm_medium') || undefined,
            entry_campaign: params.get('utm_campaign') || undefined
        };
    }

    function resolveUrl(link) {
        return link instanceof URL ? link : new URL(link.href || link, window.location.href);
    }

    function isCalculatorDestination(link) {
        try {
            const url = resolveUrl(link);
            return url.origin === window.location.origin && (CALCULATOR_PATHS.has(url.pathname) || /^\/(?:en\/|ko\/|tw\/)?games\/[a-z0-9-]+\/$/.test(url.pathname)) && url.searchParams.get('mode') !== 'diary';
        } catch (error) {
            return false;
        }
    }

    function clearStoredCalculatorEntry() {
        try {
            window.sessionStorage.removeItem(ENTRY_STORAGE_KEY);
        } catch (error) {
            console.warn('計算機の流入情報を削除できませんでした。', error);
        }
    }

    function clearCalculatorEntry() {
        activeCalculatorEntry = null;
        calculationEntryConsumed = false;
        clearStoredCalculatorEntry();
    }

    function readCalculatorEntry() {
        if (activeCalculatorEntry) return activeCalculatorEntry;
        try {
            const raw = window.sessionStorage.getItem(ENTRY_STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            const recordedAt = Number(parsed && parsed.recorded_at);
            if (!parsed || typeof parsed !== 'object' || !Number.isFinite(recordedAt)
                || recordedAt > Date.now() + 60 * 1000
                || Date.now() - recordedAt > ENTRY_MAX_AGE_MS) {
                clearCalculatorEntry();
                return null;
            }
            activeCalculatorEntry = sanitizeCalculatorEntry(parsed);
            clearStoredCalculatorEntry();
            return activeCalculatorEntry;
        } catch (error) {
            clearCalculatorEntry();
            console.warn('計算機の流入情報を読み込めませんでした。', error);
            return null;
        }
    }

    function rememberCalculatorEntry(link, context = {}) {
        if (!hasConsent()) return false;
        try {
            const url = resolveUrl(link);
            if (!isCalculatorDestination(url)) return false;

            const entry = sanitizeCalculatorEntry({
                entry_source_path: context.source_path || window.location.pathname,
                entry_link_context: context.link_context || 'internal_link',
                calculator_preset: url.search ? 'preset' : 'blank'
            });
            activeCalculatorEntry = null;
            calculationEntryConsumed = false;
            window.sessionStorage.setItem(ENTRY_STORAGE_KEY, JSON.stringify({
                ...entry,
                recorded_at: Date.now()
            }));
            return true;
        } catch (error) {
            console.warn('計算機の流入情報を保存できませんでした。', error);
            return false;
        }
    }

    function handoffCalculatorPresetNavigation(event, link) {
        if (!event || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return false;
        }
        if (!link || (link.target && link.target !== '_self') || link.hasAttribute?.('download')) {
            return false;
        }
        try {
            const url = resolveUrl(link);
            if (url.origin !== window.location.origin || !CALCULATOR_PATHS.has(url.pathname)) return false;
            const mode = url.searchParams.get('mode');
            if (mode !== 'main' && mode !== 'reverse') return false;

            window.sessionStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify({
                pathname: url.pathname,
                search: url.search,
                recorded_at: Date.now()
            }));

            const cleanUrl = new URL(url.pathname, url.origin);
            for (const [key, value] of url.searchParams.entries()) {
                if (ATTRIBUTION_QUERY_KEYS.has(key)) cleanUrl.searchParams.append(key, value);
            }
            if (typeof event.preventDefault === 'function') event.preventDefault();
            if (typeof window.location.assign === 'function') window.location.assign(cleanUrl.href);
            else window.location.href = cleanUrl.href;
            return true;
        } catch (error) {
            return false;
        }
    }

    function enrichSanitizedCalculationParams(eventName, cleanParams) {
        if (!CALCULATOR_ATTRIBUTION_EVENTS.has(eventName)) return cleanParams;

        const entry = readCalculatorEntry();
        if (!entry) return cleanParams;
        if (CALCULATION_EVENTS.has(eventName)) {
            if (calculationEntryConsumed) return cleanParams;
            calculationEntryConsumed = true;
        }
        return sanitizeParams(eventName, { ...cleanParams, ...entry });
    }

    function sanitizeAndEnrichCalculationParams(eventName, params) {
        const cleanParams = sanitizeParams(eventName, params);
        if (cleanParams === null) return null;
        return enrichSanitizedCalculationParams(eventName, cleanParams);
    }

    function normalizeSearchUrl() {
        try {
            const url = new URL(window.location.href);
            if (!AUTOMATIC_SEARCH_KEYS.some(key => url.searchParams.has(key))) return true;
            // 自動検索計測はpage_locationの上書きを迂回して実URLを読む。
            // 旧検索リンクの値・履歴stateを保持し、計測対象外のサイト専用キーへ移す。
            for (const key of AUTOMATIC_SEARCH_KEYS) {
                if (!url.searchParams.has(key)) continue;
                const privateKey = `pp_${key}`;
                if (!url.searchParams.has(privateKey)) {
                    for (const value of url.searchParams.getAll(key)) url.searchParams.append(privateKey, value);
                }
                url.searchParams.delete(key);
            }
            window.history.replaceState(window.history.state, '', url.href);
            return true;
        } catch (error) {
            console.warn('検索URLを保護できないため計測を開始しません。');
            return false;
        }
    }

    function sanitizePageUrl(value, preserveAttribution = false) {
        if (!value) return '';
        try {
            const url = new URL(value);
            if (!['https:', 'http:'].includes(url.protocol)) return '';
            url.username = '';
            url.password = '';
            url.hash = '';
            for (const key of [...url.searchParams.keys()]) {
                if (!preserveAttribution || !ATTRIBUTION_QUERY_KEYS.has(key)) url.searchParams.delete(key);
            }
            return url.href;
        } catch (error) {
            return '';
        }
    }

    function getPageContext() {
        return {
            page_location: sanitizePageUrl(window.location && window.location.href, true),
            // 省略するとGoogleタグが生のdocument.referrerを再利用するため空文字も明示する。
            page_referrer: sanitizePageUrl(window.document && window.document.referrer)
        };
    }

    function installGtagBridge() {
        if (!normalizeSearchUrl()) return false;
        if (window.__playpointGtagBridgeInstalled) return true;
        window.__playpointGtagBridgeInstalled = true;
        window.dataLayer = window.dataLayer || [];

        gtagBridge = function gtag(command, eventName, params) {
            if (command === 'event' && typeof eventName === 'string') {
                const enrichedParams = sanitizeAndEnrichCalculationParams(eventName, params || {});
                if (enrichedParams === null) return;
                arguments[2] = { ...enrichedParams, ...getPageContext() };
                arguments.length = Math.max(arguments.length, 3);
            } else if (command === 'config') {
                // ブログの自動page_viewと計算機の手動page_viewの両方へ適用する。
                arguments[2] = { ...params, ...getPageContext() };
                arguments.length = Math.max(arguments.length, 3);
            } else if (command === 'set' && eventName && typeof eventName === 'object') {
                arguments[1] = { ...eventName, ...getPageContext() };
            } else if (command === 'set' && ['page_location', 'page_referrer'].includes(eventName)) {
                arguments[2] = getPageContext()[eventName];
                arguments.length = Math.max(arguments.length, 3);
            }
            window.dataLayer.push(arguments);
        };
        window.gtag = gtagBridge;
        // タグ読込み前から、自動イベントが使う既定URLも保護する。
        window.gtag('set', getPageContext());
        return true;
    }

    function queue(eventName, params) {
        if (pendingEvents.length >= MAX_PENDING_EVENTS) pendingEvents.shift();
        pendingEvents.push({ eventName, params });
    }

    function discardPendingAnalytics() {
        pendingEvents.length = 0;
        clearCalculatorEntry();
    }

    function send(eventName, cleanParams) {
        if (!installGtagBridge()) return false;
        if (window.gtag === gtagBridge) {
            window.gtag('event', eventName, cleanParams);
            return true;
        }

        const enrichedParams = enrichSanitizedCalculationParams(eventName, cleanParams);
        if (enrichedParams === null) return false;
        window.gtag('event', eventName, { ...enrichedParams, ...getPageContext() });
        return true;
    }

    function track(eventName, params = {}) {
        if (!/^[a-z][a-z0-9_]{0,39}$/.test(eventName)) return false;
        const cleanParams = sanitizeParams(eventName, params);
        if (cleanParams === null) return false;

        const consentStatus = getConsentStatus();
        if (consentStatus === null || consentStatus === 'pending') {
            queue(eventName, cleanParams);
            return false;
        }
        if (consentStatus !== 'granted') {
            discardPendingAnalytics();
            return false;
        }
        if (!analyticsReady) {
            queue(eventName, cleanParams);
            return false;
        }

        return send(eventName, cleanParams);
    }

    function sendInitialPageView() {
        if (initialPageViewSent || !analyticsReady || !hasConsent()) return false;
        initialPageViewSent = true;
        if (!send('page_view', {})) {
            initialPageViewSent = false;
            return false;
        }
        return true;
    }

    function flushPending() {
        const consentStatus = getConsentStatus();
        if (consentStatus === null || consentStatus === 'pending') return;
        if (consentStatus !== 'granted') {
            discardPendingAnalytics();
            return;
        }
        if (!analyticsReady) return;

        if (window.__playpointManualPageView === true) sendInitialPageView();
        while (pendingEvents.length) {
            const { eventName, params } = pendingEvents.shift();
            send(eventName, params);
        }
    }

    function markAnalyticsReady() {
        if (analyticsReady) return;
        analyticsReady = true;
        flushPending();
    }


    const INTL_ARTICLE_PATH_PATTERN = /^\/(?:(en|ko|tw)\/)?articles\/[^/]+\.html$/;
    const ARTICLE_CATEGORY_BY_ANCHOR = Object.freeze({
        'intl-hub-account': 'account',
        'intl-hub-earn': 'earn',
        'intl-hub-levels': 'levels',
        'intl-hub-trouble': 'troubleshooting'
    });

    function getArticleJourneyContext() {
        const pathname = window.location && window.location.pathname ? String(window.location.pathname) : '';
        const localeMatch = pathname.match(INTL_ARTICLE_PATH_PATTERN);
        if (!localeMatch || !window.document || typeof window.document.querySelector !== 'function') return null;

        const japaneseSidebar = window.document.querySelector('.ja-article-sidebar');
        if (!localeMatch[1] && japaneseSidebar && typeof japaneseSidebar.getAttribute === 'function') {
            return {
                locale: 'ja',
                article_role: japaneseSidebar.getAttribute('data-article-role'),
                article_category: japaneseSidebar.getAttribute('data-article-category')
            };
        }
        const roleWidget = window.document.querySelector('.intl-article-sidebar .sidebar-widget--next');
        const roleMatch = String(roleWidget && roleWidget.className || '').match(/\bsidebar-widget--role-([a-z_]+)\b/);
        if (!roleMatch) return null;

        let articleCategory = 'guides';
        const categoryLink = window.document.querySelector('.intl-breadcrumb-category');
        const categoryHref = categoryLink && typeof categoryLink.getAttribute === 'function'
            ? String(categoryLink.getAttribute('href') || '')
            : '';
        for (const [anchor, category] of Object.entries(ARTICLE_CATEGORY_BY_ANCHOR)) {
            if (categoryHref.includes('#' + anchor)) {
                articleCategory = category;
                break;
            }
        }

        return {
            locale: localeMatch[1],
            article_role: roleMatch[1],
            article_category: articleCategory
        };
    }

    function getSelectorPosition(link, selector) {
        if (!window.document || typeof window.document.querySelectorAll !== 'function') return null;
        const links = Array.from(window.document.querySelectorAll(selector));
        const index = links.indexOf(link);
        return index >= 0 && index < 10 ? index + 1 : null;
    }

    function getPopularPosition(link) {
        const item = link && typeof link.closest === 'function' ? link.closest('.sidebar-popular-item') : null;
        const rank = item && typeof item.querySelector === 'function' ? item.querySelector('.sidebar-popular-rank') : null;
        const position = Number.parseInt(rank && rank.textContent || '', 10);
        return Number.isInteger(position) && position >= 1 && position <= 10 ? position : null;
    }

    function classifyArticleNavigationLink(link, url) {
        if (!link || !url) return null;
        const hasClass = name => Boolean(link.classList && typeof link.classList.contains === 'function' && link.classList.contains(name));
        const closest = selector => typeof link.closest === 'function' ? link.closest(selector) : null;

        if (closest('.article-diary-link')) return { component: 'diary', link_position: 1 };
        if (closest('.article-source-inline')) return { component: 'citation', link_position: null };
        if (closest('article .cta-box, article .article-next-step')) return { component: 'contextual_action', link_position: null };
        if (closest('article .reader-followthrough, article .article-next-step-cta, article .contextual-guide-links, article .article-related-guides, article .game-guide-next-action')) return { component: 'contextual_action', link_position: null };
        if (hasClass('site-logo')) return { component: 'site_identity', link_position: 1 };
        if (hasClass('nav-item') && (closest('.intl-global-nav') || closest('.ja-global-nav'))) return { component: 'global_nav', link_position: getSelectorPosition(link, '.intl-global-nav .nav-item, .ja-global-nav .nav-item') };
        if (closest('.intl-article-breadcrumbs')) return { component: 'breadcrumb', link_position: getSelectorPosition(link, '.intl-article-breadcrumbs a') };
        if (closest('.breadcrumbs-wrapper')) return { component: 'breadcrumb', link_position: getSelectorPosition(link, '.breadcrumbs-wrapper a') };
        if (closest('.site-region-menu')) return { component: 'region_switch', link_position: getSelectorPosition(link, '.site-region-menu a') };
        if (hasClass('sidebar-next-link')) return { component: 'next_step', link_position: 1 };
        if (hasClass('sidebar-popular-link')) return { component: 'popular', link_position: getPopularPosition(link) };
        if (hasClass('sidebar-related-link')) return { component: 'related', link_position: getSelectorPosition(link, '.sidebar-related-link') };
        if (closest('article .related-links-section')) return { component: 'related', link_position: getSelectorPosition(link, 'article .related-links-section a') };
        if (hasClass('sidebar-browse-link')) return { component: 'browse', link_position: getSelectorPosition(link, '.sidebar-browse-link') };
        if (hasClass('sidebar-browse-category')) return { component: 'browse', link_position: getSelectorPosition(link, '.sidebar-browse-category') };
        if (hasClass('site-about-link') || closest('.sidebar-author-links, .author-box-links')) {
            const hostname = String(url.hostname || '').toLowerCase();
            const isKatakataLab = hostname === 'katakatalab.com' || hostname.endsWith('.katakatalab.com');
            return {
                component: isKatakataLab ? 'katakatalab' : 'author',
                link_position: getSelectorPosition(link, '.sidebar-author-links a, .author-box-links a, .site-about-link')
            };
        }
        return null;
    }

    function classifyArticleDestination(url, component) {
        if (url.origin !== window.location.origin) {
            if (url.hostname === 'support.google.com' && url.pathname.startsWith('/googleplay/')) return 'official_google_support';
            return component === 'katakatalab' ? 'external_profile' : 'external';
        }
        if (CALCULATOR_PATHS.has(url.pathname) && url.searchParams.get('mode') === 'diary') return 'diary';
        if (isCalculatorDestination(url)) return component === 'region_switch' ? 'region_home' : 'calculator';
        if (component === 'author') return 'operator_profile';
        if (url.pathname === window.location.pathname && url.hash) return 'section';
        if (/\/(?:(?:en|ko|tw)\/)?articles\/[^/]+\.html$/.test(url.pathname)) return 'article';
        if (/\/(?:(?:en|ko|tw)\/articles|blog)\/$/.test(url.pathname)) return url.hash || ['category', 'topic', 'game', 'pp_q', 'q'].some(key => url.searchParams.has(key)) ? 'category' : 'guide_hub';
        return 'internal';
    }

    function getArticleCalculatorLinkContext(link) {
        if (!link || typeof link.closest !== 'function') return 'article_link';
        if (link.closest('.article-calculator-prompt')) return 'article_calculator_prompt';
        if (link.closest('.cta-box, .cta-banner')) return 'article_cta';
        return 'article_link';
    }

    function trackArticleToCalculatorClick(event, link, url, pathname) {
        const entryContext = {
            source_path: pathname,
            link_context: getArticleCalculatorLinkContext(link)
        };
        rememberCalculatorEntry(url, entryContext);
        track('article_to_calculator_clicked', {
            ...entryContext,
            destination_path: url.pathname
        });
        handoffCalculatorPresetNavigation(event, link);
    }

    function installArticleJourneyTracking() {
        if (!window.document || typeof window.document.addEventListener !== 'function') return;
        const pathname = window.location && window.location.pathname ? String(window.location.pathname) : '';
        if (!INTL_ARTICLE_PATH_PATTERN.test(pathname)) return;
        articleCalculatorTrackingInstalled = true;

        window.document.addEventListener('click', event => {
            const link = event && event.target && typeof event.target.closest === 'function'
                ? event.target.closest('a[href]')
                : null;
            if (!link) return;

            let url;
            try {
                url = resolveUrl(link);
            } catch (error) {
                return;
            }

            const journey = classifyArticleNavigationLink(link, url);
            const context = getArticleJourneyContext();
            if (journey && context) {
                const params = {
                    source_path: pathname,
                    component: journey.component,
                    locale: context.locale,
                    article_role: context.article_role,
                    article_category: context.article_category,
                    destination_type: classifyArticleDestination(url, journey.component)
                };
                if (journey.link_position !== null) params.link_position = journey.link_position;
                if (url.origin === window.location.origin) params.target_path = url.pathname;
                track('article_navigation_click', params);
                const outcomeEvent = ROLE_ACTION_EVENTS[context.article_role];
                if (outcomeEvent && ['contextual_action', 'next_step'].includes(journey.component) &&
                    !['section', 'operator_profile', 'external_profile', 'region_home'].includes(params.destination_type)) {
                    const outcome = { source_path: pathname };
                    if (url.origin === window.location.origin) outcome.target_path = url.pathname;
                    track(outcomeEvent, outcome);
                }
            }

            if (isCalculatorDestination(url) && !(journey && journey.component === 'region_switch')) {
                trackArticleToCalculatorClick(event, link, url, pathname);
            }
        });
    }

    function installReaderQuestionTracking() {
        if (!window.document || typeof window.document.addEventListener !== 'function') return;
        window.document.addEventListener('click', event => {
            const link = event.target?.closest?.('a[data-reader-question]');
            if (!link) return;
            let url;
            try { url = resolveUrl(link); } catch { return; }
            if (url.origin !== window.location.origin) return;
            const params = sanitizeParams('reader_question_clicked', {
                candidate_id: link.getAttribute('data-reader-question'), source_path: window.location.pathname, target_path: url.pathname
            });
            if (params?.candidate_id) track('reader_question_clicked', params);
        });
    }

    function markEngaged() {
        if (typeof window.dispatchEvent === 'function' && typeof window.CustomEvent === 'function') {
            window.dispatchEvent(new CustomEvent('playpoint:engaged'));
        }
    }

    window.PlayPointAnalytics = Object.freeze({
        clearCalculatorEntry,
        flushPending,
        getEntryContext,
        get handlesArticleCalculatorClicks() { return articleCalculatorTrackingInstalled; },
        handoffCalculatorPresetNavigation,
        hasConsent,
        installGtagBridge,
        isCalculatorDestination,
        markAnalyticsReady,
        markEngaged,
        rememberCalculatorEntry,
        sanitizeParams,
        track
    });

    installGtagBridge();
    if (typeof window.addEventListener === 'function') {
        window.addEventListener('popstate', normalizeSearchUrl);
        window.addEventListener('pageshow', normalizeSearchUrl);
    }
    installArticleJourneyTracking();
    installReaderQuestionTracking();
    if (window.document && typeof window.document.addEventListener === 'function') {
        window.document.addEventListener('playpoint:consent-ready', flushPending);
        window.document.addEventListener('playpoint:consent-updated', flushPending);
    }
})();
