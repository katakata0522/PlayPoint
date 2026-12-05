'use strict';

(() => {
    const examples = Array.from(document.querySelectorAll('a[data-compare-preset]'),
        link => ({ link, href: link.href }));

    function updateLinks() {
        const conditions = new URLSearchParams(window.location.hash.slice(1));
        if (window.location.hash && conditions.get('mode') !== 'main') return;
        const hasPreset = ['status', 'target', 'points'].every(key => conditions.get(key));
        for (const { link, href } of examples) {
            // 各地域の計算例を基準に、入力済みの条件だけを引き継ぎ、特別獲得率は3に保つ。
            const url = new URL(href);
            if (hasPreset) {
                for (const key of ['status', 'target', 'points', 'baseRate']) {
                    if (conditions.has(key)) url.searchParams.set(key, conditions.get(key));
                }
            }
            link.href = url.href;
        }
    }
    updateLinks();
    window.addEventListener('hashchange', updateLinks);
})();
