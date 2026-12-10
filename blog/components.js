(function () {
    'use strict';

    const GA_MEASUREMENT_ID = 'G-HED6D0FR4L';
    const ADSENSE_CLIENT = 'ca-pub-3845885843809455';
    const ADSENSE_RETRY_DELAY_MS = 3000;
    let blogAdsenseLoaded = false;
    let blogAdsenseRetryAttempted = false;
    let consentManagerPromise = null;
    let analyticsCorePromise = null;

    const isArticlePageTop = window.location.pathname.includes('/articles/');
    const isBlogPage = window.location.pathname.includes('/blog');
    const isLatestPage = window.location.pathname.includes('/latest/');
    const rootPath = /^\/blog\/page\/\d+\//.test(window.location.pathname) ? '/' : (isArticlePageTop || isBlogPage || isLatestPage) ? '../' : './';

    function ensureConsentManager() {
        if (window.PlayPointConsent) return Promise.resolve(window.PlayPointConsent);
        if (consentManagerPromise) return consentManagerPromise;

        consentManagerPromise = new Promise((resolve, reject) => {
            const existing = document.querySelector('script[src*="/js/consent.js?v=8c5b4cd6f2"]');
            if (existing) {
                existing.addEventListener('load', () => resolve(window.PlayPointConsent), { once: true });
                existing.addEventListener('error', reject, { once: true });
                return;
            }
            const script = document.createElement('script');
            script.src = rootPath + 'js/consent.js?v=8c5b4cd6f2';
            script.async = true;
            script.addEventListener('load', () => resolve(window.PlayPointConsent), { once: true });
            script.addEventListener('error', reject, { once: true });
            document.head.appendChild(script);
        });
        return consentManagerPromise;
    }

    function ensureAnalyticsCore() {
        if (window.PlayPointAnalytics) return Promise.resolve(window.PlayPointAnalytics);
        if (analyticsCorePromise) return analyticsCorePromise;

        analyticsCorePromise = new Promise((resolve, reject) => {
            const existing = document.querySelector('script[src*="/js/analytics-core.js?v=8c30c353a7"]');
            if (existing) {
                existing.addEventListener('load', () => resolve(window.PlayPointAnalytics), { once: true });
                existing.addEventListener('error', reject, { once: true });
                return;
            }
            const script = document.createElement('script');
            script.src = rootPath + 'js/analytics-core.js?v=8c30c353a7';
            script.async = true;
            script.addEventListener('load', () => resolve(window.PlayPointAnalytics), { once: true });
            script.addEventListener('error', reject, { once: true });
            document.head.appendChild(script);
        });
        return analyticsCorePromise;
    }

    function runAfterConsent(callback, purpose = 'analytics') {
        // 広告の同意確認を解析モジュールの取得成否に依存させない。
        const prerequisites = purpose === 'ads'
            ? ensureConsentManager()
            : Promise.all([ensureAnalyticsCore(), ensureConsentManager()]);
        return prerequisites
            .then(() => {
                const consent = window.PlayPointConsent;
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
            .catch((error) => console.error('Consent manager load failed:', error));
    }

    function getDisplayMode() {
        if (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) {
            return 'standalone';
        }
        if (window.navigator && window.navigator.standalone === true) {
            return 'standalone';
        }
        return 'browser';
    }

    // 記事ページにもブログで選んだテーマとカテゴリー配色を引き継ぐ
    function applyArticlePresentationSettings() {
        if (!window.location.pathname.includes('/articles/')) return;

        const theme = document.documentElement?.dataset.readingTheme || 'light';

        const allowedCategories = ['ランク', 'トラブル', '使い方', 'キャンペーン'];
        const category = document.querySelector('meta[name="article:category"]')?.content;
        document.body.dataset.blogTheme = theme;
        document.body.dataset.articleCategory = allowedCategories.includes(category) ? category : '使い方';
    }

    // ブログと記事のイベントキューをGA4へ送れるよう、初期描画後に一度だけ読み込む
    function loadCommonAnalytics() {
        if (window.__playpointGaConfigured) return;
        if (window.PlayPointAnalytics.installGtagBridge() !== true) return;
        window.__playpointGaConfigured = true;
        window.gtag('js', new Date());
        window.gtag('set', { app_display_mode: getDisplayMode() });
        window.gtag('config', GA_MEASUREMENT_ID);
        window.PlayPointAnalytics.markAnalyticsReady();

        if (document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"]`)) return;
        const script = document.createElement('script');
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
        script.onerror = () => console.error('Analytics load failed');
        document.head.appendChild(script);
    }

    function scheduleCommonAnalytics() {
        if ('requestIdleCallback' in window) {
            window.requestIdleCallback(() => void runAfterConsent(loadCommonAnalytics), { timeout: 2500 });
            return;
        }
        window.setTimeout(() => void runAfterConsent(loadCommonAnalytics), 1500);
    }

    function syncAdPausedAttribute() {
        if (window.PlayPointAdPrivacy?.getState?.().paused === true) {
            document?.documentElement?.setAttribute?.('data-ad-requests-paused', 'true');
        }
    }

    function loadBlogAdsense() {
        syncAdPausedAttribute();
        if (window.PlayPointAdPrivacy?.protect?.() !== true) return;
        if (blogAdsenseLoaded) return;
        blogAdsenseLoaded = true;
        if (document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')) return;

        const script = document.createElement('script');
        script.async = true;
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
        script.crossOrigin = 'anonymous';
        // 対象記事ではGoogle公式の設定で大型アンカーの展開を抑える。
        if (document.querySelector('meta[name="playpoint:anchor-ads"]')?.content === 'collapsed-bottom') {
            script.setAttribute('data-overlays', 'collapsed-bottom');
        }
        script.onerror = () => {
            // 自分で作成した失敗タグだけを除去し、同じURLを一度だけ再取得する。
            script.onerror = null;
            script.remove();
            blogAdsenseLoaded = false;
            console.error('AdSense load failed');
            if (!blogAdsenseRetryAttempted) {
                blogAdsenseRetryAttempted = true;
                window.setTimeout(loadBlogAdsense, ADSENSE_RETRY_DELAY_MS);
            }
        };
        document.head.appendChild(script);
    }

    function requestBlogAds(container = document) {
        if (!isBlogPage) return;
        return runAfterConsent(() => {
            if (window.PlayPointAdPrivacy?.protect?.() !== true) return;
            container.querySelectorAll('.article-ad ins.adsbygoogle, .blog-bottom-ad ins.adsbygoogle').forEach(ad => {
                if (!ad.isConnected || ad.dataset.playpointAdRequested === 'true' || ad.dataset.adsbygoogleStatus) return;
                ad.dataset.playpointAdRequested = 'true';
                try { (window.adsbygoogle = window.adsbygoogle || []).push({}); }
                catch (error) { delete ad.dataset.playpointAdRequested; console.error('Blog ad request failed:', error); }
            });
        }, 'ads');
    }
    window.PlayPointBlogAds = { request: requestBlogAds };

    function setupBlogAdsense() {
        syncAdPausedAttribute();
        if (!(isBlogPage || isArticlePageTop)) return;
        // CMPは最初の描画機会の直後に取得し、本文の描画を先に進める。
        // 手動広告枠のpushはarticle.js側でad_storage許可後にだけ実行する。
        if (typeof window.requestAnimationFrame === 'function' && document.visibilityState !== 'hidden') {
            let started = false;
            const start = () => { if (!started) { started = true; document.removeEventListener('visibilitychange', onVisibility); loadBlogAdsense(); } };
            const onVisibility = () => { if (document.visibilityState === 'hidden') start(); };
            document.addEventListener('visibilitychange', onVisibility);
            window.requestAnimationFrame(() => window.requestAnimationFrame(start));
        } else loadBlogAdsense();
        if (isBlogPage) void requestBlogAds();
    }

    function ensureCommonStyles() {
        // 共通シェルCSSが既に読込済みのページでは、遅延CSSの動的追加を行わない。
        if (document.querySelector('link[data-common-components-style]')
            || document.querySelector('link[href*="/articles/japanese-shell.css"]')) return;
        const stylesheet = document.createElement('link');
        stylesheet.rel = 'stylesheet';
        stylesheet.href = rootPath + 'blog/common-components.css?v=e16afac12e';
        stylesheet.dataset.commonComponentsStyle = 'true';
        document.head.appendChild(stylesheet);
    }

    // ===========================================
    // Common Header & Footer
    // ===========================================
    function renderCommonComponents() {
        // ページ固有のヘッダー・フッターがあれば、そのデザインを優先して重複生成しない
        const existingHeader = document.querySelector('header');
        const existingFooter = document.querySelector('footer');

        // Allow relative path adjustment if needed (default to absolute/root-relative for now based on file analysis)
        // Since files are in /articles/, links need to go up one level or use absolute URLs
        // The existing code used absolute URLs (https://playpoint-sim.com/), we will preserve that for consistency with current production
        // OR use relative paths if running locally. Let's stick to the existing absolute URLs as seen in the file,
        // BUT for local development, it might be better to handle relative paths.
        // Let's use relative paths for better local preview support, based on where the script is running.

        // --- Header Rendering ---
        if (!existingHeader) {
            const headerHTML = `
            <div class="header-inner">
                <a class="logo" href="${rootPath}index.html">🎮 Playポイント計算機</a>
                <nav class="nav">
                    <a href="${rootPath}blog/">📝 記事一覧</a>
                    <a href="${rootPath}latest/">最新情報</a>
                </nav>
            </div>
            `;
            const header = document.createElement('header');
            header.className = 'header';
            header.innerHTML = headerHTML;
            document.body.insertBefore(header, document.body.firstChild);
        }

        // --- Footer Rendering ---
        if (!existingFooter) {
            const footerHTML = `
            <p style="margin-bottom: 0.5rem; font-size: 0.8rem;">
                <a href="${rootPath}privacy.html">プライバシーポリシー</a> ｜
                <a href="${rootPath}terms.html">利用規約</a>
            </p>
            <p>© <span class="copyright-year">2024-${new Date().getFullYear()}</span> Playポイント計算機</p>
            `;
            const footer = document.createElement('footer');
            footer.className = 'site-footer';
            footer.innerHTML = footerHTML;
            document.body.appendChild(footer);
        }
    }

    // ===========================================
    // Auto Table of Contents (TOC)
    // ===========================================
    function generateTableOfContents() {
        const content = document.querySelector('.content, .main-content-column');
        if (!content || content.hasAttribute('data-no-auto-toc') || content.closest('[data-no-auto-toc]') || content.querySelector('[data-no-auto-toc]') || content.querySelector('.toc-box, .inpage-toc, .intl-article-toc, .toc-container, .article-toc, [aria-label*="目次"], [aria-label*="Table of contents"]')) return;

        // 主題となるセクションだけに絞り、CTAや補足見出しで目次を膨らませない
        const headings = Array.from(content.querySelectorAll('.section > h2, article > section > h2'))
            .filter(heading => !heading.closest('.faq, .cta-box, .article-next-step-cta, .article-calculator-prompt, .cocoon-box-point'));
        if (headings.length < 3) return;

        const tocContainer = document.createElement('details');
        tocContainer.className = 'inpage-toc';
        tocContainer.setAttribute('aria-label', 'この記事の目次');

        const tocTitle = document.createElement('summary');
        tocTitle.className = 'inpage-toc-title';
        tocTitle.textContent = '目次を開く';

        const tocList = document.createElement('ol');

        headings.forEach((heading, index) => {
            if (!heading.id) heading.id = `section-${index + 1}`;

            const item = document.createElement('li');

            const link = document.createElement('a');
            link.href = `#${heading.id}`;
            // 先頭の「1. 」「2. 」などの連番重複を取り除く
            let cleanText = heading.textContent.replace(/^\s*\d+[\.、．]\s*/u, '').trim();
            cleanText = cleanText.replace(/^[^\p{L}\p{N}【]+(?![】])/u, '').trim();
            link.textContent = cleanText || heading.textContent.trim();

            item.appendChild(link);
            tocList.appendChild(item);
        });

        tocContainer.append(tocTitle, tocList);

        const pointBox = content.querySelector('.cocoon-box-point');
        const badgeGrid = content.querySelector('.feature-badge-grid');
        const summaryBox = content.querySelector('.summary-box');
        const intro = content.querySelector('.intro');
        const answer = content.querySelector('.answer-box, .editorial-summary');
        const anchor = answer || badgeGrid || pointBox || summaryBox || intro;
        if (anchor) {
            anchor.insertAdjacentElement('afterend', tocContainer);
            return;
        }
        (headings[0].closest('section') || headings[0]).insertAdjacentElement('afterend', tocContainer);
    }

    ensureCommonStyles();
    void ensureAnalyticsCore().catch((error) => console.warn('Analytics core preload failed:', error));
    applyArticlePresentationSettings();

    // Execute functions
    document.addEventListener('DOMContentLoaded', () => {
        scheduleCommonAnalytics();
        setupBlogAdsense();
        renderCommonComponents();
        generateTableOfContents();
    });

})();
