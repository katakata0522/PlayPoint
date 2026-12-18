'use strict';

(() => {
    const GA_MEASUREMENT_ID = 'G-HED6D0FR4L';
    const ADSENSE_CLIENT = 'ca-pub-3845885843809455';
    const MANAGED_ADSENSE_SLOT = '8250492620';
    const ANALYTICS_DELAY_MS = 300;
    const ANALYTICS_RETRY_DELAY_MS = 1200;
    const ADSENSE_DELAY_MS = 3000;
    const ANALYTICS_SCRIPT_SRC = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    const ADSENSE_SCRIPT_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;

    let gaLoaded = false;
    let analyticsRetryAttempted = false;
    let adsLoaded = false;
    let adsRetryAttempted = false;
    let thirdPartyScheduled = false;
    let consentManagerPromise = null;
    let analyticsCorePromise = null;
    let weeklyRewardUiPromise = null;

    function loadScript(src, attrs = {}) {
        return new Promise((resolve, reject) => {
            const existing = document.querySelector(`script[src="${src}"]`);
            if (existing) {
                resolve(existing);
                return;
            }

            const script = document.createElement('script');
            script.src = src;
            script.async = true;
            Object.entries(attrs).forEach(([key, value]) => script.setAttribute(key, value));
            script.onload = () => resolve(script);
            script.onerror = () => {
                // Failed script elements must not satisfy a later retry as an already-loaded dependency.
                script.remove();
                reject(new Error(`Failed to load: ${src}`));
            };
            document.head.appendChild(script);
        });
    }

    function getDisplayMode() {
        if (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) return 'standalone';
        if (window.navigator && window.navigator.standalone === true) return 'standalone';
        return 'browser';
    }

    async function loadAnalytics() {
        if (gaLoaded) return;
        if (window.__playpointGaConfigured) {
            gaLoaded = true;
            return;
        }
        try {
            await ensureAnalyticsCore();
            if (window.PlayPointAnalytics.installGtagBridge() !== true) return;
            await loadScript(ANALYTICS_SCRIPT_SRC, { fetchpriority: 'low' });
            if (window.PlayPointAnalytics.installGtagBridge() !== true) return;
            window.gtag('js', new Date());
            window.gtag('set', { app_display_mode: getDisplayMode() });
            window.__playpointManualPageView = true;
            window.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false });
            window.__playpointGaConfigured = true;
            gaLoaded = true;
            window.PlayPointAnalytics.markAnalyticsReady();
        } catch (error) {
            console.error('Analytics load failed:', error);
            if (!analyticsRetryAttempted) {
                analyticsRetryAttempted = true;
                window.setTimeout(() => void loadAnalytics(), ANALYTICS_RETRY_DELAY_MS);
            }
        }
    }

    function syncAdPausedAttribute() {
        if (window.PlayPointAdPrivacy?.getState?.().paused === true) {
            document?.documentElement?.setAttribute?.('data-ad-requests-paused', 'true');
        }
    }

    function initializeManagedAds() {
        syncAdPausedAttribute();
        if (window.PlayPointAdPrivacy?.protect?.() !== true) return;
        const primaryAds = Array.from(document.querySelectorAll('.lp-ad-container ins.adsbygoogle, .game-ad-container ins.adsbygoogle, body[data-game-guide-article] .article-ad-container ins.adsbygoogle') || []);
        const intlArticleAds = !document.querySelector('script[src*="blog/article.js"]')
            ? Array.from(document.querySelectorAll('.intl-layout-container .article-ad-container ins.adsbygoogle') || [])
            : [];
        for (const ad of new Set([...primaryAds, ...intlArticleAds])) {
            if (!ad.dataset.adSlot) ad.dataset.adSlot = MANAGED_ADSENSE_SLOT;
            if (ad.dataset.playpointAdRequested === 'true' || ad.dataset.adsbygoogleStatus) continue;
            ad.dataset.playpointAdRequested = 'true';
            try {
                (window.adsbygoogle = window.adsbygoogle || []).push({});
            } catch (error) {
                delete ad.dataset.playpointAdRequested;
                console.error('AdSense slot initialization failed:', error);
            }
        }
    }

    async function loadAdsense() {
        syncAdPausedAttribute();
        if (window.PlayPointAdPrivacy?.protect?.() !== true) return;
        if (adsLoaded) return;
        try {
            const attrs = { crossorigin: 'anonymous' };
            // 対象記事ではGoogle公式の設定で大型アンカーの展開を抑える。
            if (document.querySelector('meta[name="playpoint:anchor-ads"]')?.content === 'collapsed-bottom') {
                attrs['data-overlays'] = 'collapsed-bottom';
            }
            await loadScript(ADSENSE_SCRIPT_SRC, attrs);
            adsLoaded = true;
        } catch (error) {
            console.error('AdSense load failed:', error);
            if (!adsRetryAttempted) {
                adsRetryAttempted = true;
                window.setTimeout(() => void loadAdsense(), ADSENSE_DELAY_MS);
            }
        }
    }

    function getCurrentAssetPrefix() {
        let prefix = '/';
        const currentScript = document.currentScript || document.querySelector('script[src*="js/third-party.js"]');
        if (!currentScript || !currentScript.src) return prefix;
        const src = currentScript.getAttribute('src') || '';
        const index = src.indexOf('js/third-party.js');
        if (index !== -1) prefix = src.substring(0, index);
        return prefix;
    }

    function ensureWeeklyRewardUi() {
        // Analytics/AdSense unit tests use a deliberately minimal document stub.
        // In real calculator pages, only load the enhancement when the diary tab exists.
        if (typeof document.getElementById !== 'function' || !document.getElementById('tab-diary')) {
            return Promise.resolve(null);
        }
        if (!weeklyRewardUiPromise) {
            weeklyRewardUiPromise = import('/js/weekly-reward-ui.js?v=7f6710d9e1')
                .catch((error) => {
                    weeklyRewardUiPromise = null;
                    throw error;
                });
        }
        return weeklyRewardUiPromise;
    }

    function ensureAnalyticsCore() {
        if (window.PlayPointAnalytics) return Promise.resolve(window.PlayPointAnalytics);
        if (!analyticsCorePromise) {
            const prefix = getCurrentAssetPrefix();
            analyticsCorePromise = loadScript(`${prefix}js/analytics-core.js?v=df7758e9f5`)
                .then(() => {
                    if (!window.PlayPointAnalytics) {
                        throw new Error('Analytics core loaded without PlayPointAnalytics.');
                    }
                    return window.PlayPointAnalytics;
                })
                .catch((error) => {
                    analyticsCorePromise = null;
                    throw error;
                });
        }
        return analyticsCorePromise;
    }

    function ensureConsentManager() {
        if (window.PlayPointConsent) return Promise.resolve(window.PlayPointConsent);
        if (!consentManagerPromise) {
            const prefix = getCurrentAssetPrefix();
            consentManagerPromise = loadScript(`${prefix}js/consent.js?v=8c5b4cd6f2`)
                .then(() => {
                    if (!window.PlayPointConsent) {
                        throw new Error('Consent manager loaded without PlayPointConsent.');
                    }
                    return window.PlayPointConsent;
                })
                .catch((error) => {
                    consentManagerPromise = null;
                    throw error;
                });
        }
        return consentManagerPromise;
    }

    function runAfterConsent(callback, purpose = 'analytics', allowRetry = true) {
        return ensureConsentManager()
            .then((consent) => {
                if (purpose === 'ads' && typeof consent.whenAdsAllowed === 'function') {
                    consent.whenAdsAllowed(callback);
                    return;
                }
                if (typeof consent.whenAnalyticsGranted === 'function') {
                    consent.whenAnalyticsGranted(callback);
                    return;
                }
                consent.whenGranted(callback);
            })
            .catch((error) => {
                console.error('Consent manager load failed:', error);
                if (allowRetry) {
                    window.setTimeout(() => void runAfterConsent(callback, purpose, false), ANALYTICS_RETRY_DELAY_MS);
                }
            });
    }

    function runWhenIdle(callback, timeout = 800) {
        if ('requestIdleCallback' in window) {
            window.requestIdleCallback(callback, { timeout });
            return;
        }
        window.setTimeout(callback, Math.min(timeout, 500));
    }

    function scheduleDelayedIdleTask(callback, delay) {
        window.setTimeout(() => runWhenIdle(callback), delay);
    }

    function scheduleWeeklyRewardUiLoad() {
        if (typeof document.getElementById === 'function' && !document.getElementById('diaryMode')) return;
        void ensureWeeklyRewardUi().catch((error) => console.warn('Weekly reward UI load failed:', error));
    }

    function scheduleThirdPartyLoad() {
        if (thirdPartyScheduled) return;
        thirdPartyScheduled = true;

        // Load the async AdSense library early so Google Privacy & Messaging / TCF can initialize.
        // Manual ad-slot requests remain gated by ad_storage consent below.
        // 初回描画の機会を先に渡す。非表示のページと旧ブラウザではCMP取得を止めない。
        if (typeof window.requestAnimationFrame === 'function' && document.visibilityState !== 'hidden') {
            let started = false;
            const start = () => { if (!started) { started = true; document.removeEventListener('visibilitychange', onVisibility); scheduleWeeklyRewardUiLoad(); void loadAdsense(); } };
            const onVisibility = () => { if (document.visibilityState === 'hidden') start(); };
            document.addEventListener('visibilitychange', onVisibility);
            window.requestAnimationFrame(() => window.requestAnimationFrame(start));
        } else {
            scheduleWeeklyRewardUiLoad();
            void loadAdsense();
        }
        void runAfterConsent(initializeManagedAds, 'ads');

        const scheduleAfterLoad = () => {
            scheduleDelayedIdleTask(() => void runAfterConsent(loadAnalytics, 'analytics'), ANALYTICS_DELAY_MS);
        };

        if (document.readyState === 'complete') scheduleAfterLoad();
        else window.addEventListener('load', scheduleAfterLoad, { once: true });
    }

    function initializeThirdParty() {
        syncAdPausedAttribute();
        // Preload failures are recoverable: dependency promises reset and later scheduled work retries.
        void ensureAnalyticsCore().catch((error) => console.warn('Analytics core preload failed:', error));
        void ensureConsentManager().catch((error) => console.warn('Consent manager preload failed:', error));
        scheduleThirdPartyLoad();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeThirdParty, { once: true });
    } else {
        initializeThirdParty();
    }
})();
