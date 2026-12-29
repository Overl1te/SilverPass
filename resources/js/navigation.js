export function initializeNavigation(initializePage) {
    const cache = new Map();
    let navigationId = 0;

    function eligible(link) {
        if (!link || link.matches('.character-card') || link.target || link.hasAttribute('download') || link.hasAttribute('data-no-navigation')) return null;
        const url = new URL(link.href, location.href);
        if (url.origin !== location.origin || !['http:', 'https:'].includes(url.protocol) || url.pathname.startsWith('/admin')) return null;
        if (url.pathname === location.pathname && url.search === location.search) return null;
        return url;
    }

    function load(url) {
        const key = url.origin + url.pathname + url.search;
        const cached = cache.get(key);
        if (cached && Date.now() - cached.time < 15000) return cached.promise;
        const promise = fetch(key, { headers: { 'Accept': 'text/html' }, credentials: 'same-origin' }).then(async (response) => {
            if (!response.ok || response.redirected || !response.headers.get('content-type')?.includes('text/html')) throw new Error('Page unavailable');
            const page = new DOMParser().parseFromString(await response.text(), 'text/html');
            if (!page.querySelector('.site-workspace main') || !page.querySelector('.site-sidebar')) throw new Error('Unsupported page');
            return page;
        }).catch((error) => {
            cache.delete(key);
            throw error;
        });
        cache.set(key, { time: Date.now(), promise });
        return promise;
    }

    async function visit(url, push) {
        const id = ++navigationId;
        try {
            const page = await load(url);
            if (id !== navigationId) return;
            const previousActive = document.querySelector('.site-nav a[aria-current]');
            const navigation = document.querySelector('.site-nav');
            const previousIndicator = document.querySelector('.site-nav-indicator');
            const previousBounds = (previousIndicator || previousActive)?.getBoundingClientRect();
            previousIndicator?.getAnimations().forEach((animation) => animation.cancel());
            previousIndicator?.remove();
            navigation.classList.remove('is-animating');
            document.querySelectorAll('.site-nav a.is-moving').forEach((link) => link.classList.remove('is-moving'));
            if (push) history.pushState(null, '', url.href);
            document.title = page.title;
            const pageMetadata = 'head meta[name="description"], head meta[name="robots"], head link[rel="canonical"], head meta[property^="og:"], head meta[name^="twitter:"], head script[type="application/ld+json"]';
            document.querySelectorAll(pageMetadata).forEach((element) => element.remove());
            page.querySelectorAll(pageMetadata).forEach((element) => document.head.append(element.cloneNode(true)));
            document.querySelector('.site-workspace main').replaceWith(page.querySelector('.site-workspace main').cloneNode(true));
            const nextActive = page.querySelector('.site-nav a[aria-current]');
            document.querySelectorAll('.site-nav a').forEach((link) => {
                if (nextActive && link.href === nextActive.href) link.setAttribute('aria-current', nextActive.getAttribute('aria-current'));
                else link.removeAttribute('aria-current');
            });
            initializePage();
            const active = document.querySelector('.site-nav a[aria-current]');
            const bounds = active?.getBoundingClientRect();
            if (previousBounds?.width && bounds?.width && (previousIndicator || previousActive?.href !== active.href) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
                const indicator = document.createElement('span');
                indicator.className = 'site-nav-indicator';
                indicator.setAttribute('aria-hidden', 'true');
                active.before(indicator);
                navigation.classList.add('is-animating');
                active.classList.add('is-moving');
                Object.assign(indicator.style, {
                    left: `${active.offsetLeft}px`,
                    top: `${active.offsetTop}px`,
                    width: `${active.offsetWidth}px`,
                    height: `${active.offsetHeight}px`,
                });
                const animation = indicator.animate([
                    { transform: `translate(${previousBounds.left - bounds.left}px, ${previousBounds.top - bounds.top}px)` },
                    { transform: 'translate(0, 0)' },
                ], { duration: 650, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' });
                animation.finished.then(() => {
                    indicator.remove();
                    active.classList.remove('is-moving');
                    navigation.classList.remove('is-animating');
                }, () => {});
            }
            if (url.hash) document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView();
            else window.scrollTo(0, 0);
        } catch {
            if (id === navigationId) location.href = url.href;
        }
    }

    document.addEventListener('click', (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const url = eligible(event.target.closest('a[href]'));
        if (!url) return;
        event.preventDefault();
        visit(url, true);
    });
    document.addEventListener('pointerover', (event) => {
        const url = eligible(event.target.closest('a[href]'));
        if (url) load(url).catch(() => {});
    }, { passive: true });
    document.addEventListener('focusin', (event) => {
        const url = eligible(event.target.closest('a[href]'));
        if (url) load(url).catch(() => {});
    });
    window.addEventListener('popstate', () => visit(new URL(location.href), false));
    if (!navigator.connection?.saveData) {
        const prefetchNavigation = () => document.querySelectorAll('.site-nav a[href]').forEach((link) => {
            const url = eligible(link);
            if (url) load(url).catch(() => {});
        });
        if ('requestIdleCallback' in window) requestIdleCallback(prefetchNavigation);
        else setTimeout(prefetchNavigation, 1000);
    }
}
