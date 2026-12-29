const VERSION = 'silverpass-v1';
const STATIC_CACHE = `silverpass-static-${VERSION}`;
const PAGE_CACHE = `silverpass-pages-${VERSION}`;
const MAX_PAGES = 20;
const PRECACHE = [
    '/',
    '/offline.html',
    '/manifest.webmanifest',
    '/images/icons/icon-192.png',
    '/images/icons/icon-512.png',
    '/fonts/manrope.ttf',
    '/fonts/cormorant-garamond.woff2',
];
const PRIVATE_PATH = /^\/(?:admin|editor|auth|tracker\/yandex|tracker\/import-|search-index)/;

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then(cache => Promise.allSettled(PRECACHE.map(url => cache.add(url))))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(key => key !== STATIC_CACHE && key !== PAGE_CACHE).map(key => caches.delete(key))))
            .then(() => self.clients.claim()),
    );
});

async function putTrimmed(cacheName, request, response) {
    const cache = await caches.open(cacheName);
    await cache.put(request, response);
    if (cacheName === PAGE_CACHE) {
        const keys = await cache.keys();
        if (keys.length > MAX_PAGES) {
            await Promise.all(keys.slice(0, keys.length - MAX_PAGES).map(key => cache.delete(key)));
        }
    }
}

function cacheable(response) {
    if (!response || !response.ok || response.type !== 'basic') return false;
    const control = response.headers.get('Cache-Control') || '';
    return !/no-store/i.test(control);
}

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (PRIVATE_PATH.test(url.pathname)) return;

    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then(response => {
                    if (cacheable(response)) {
                        const copy = response.clone();
                        event.waitUntil(putTrimmed(PAGE_CACHE, request, copy));
                    }
                    return response;
                })
                .catch(async () => (await caches.match(request)) || (await caches.match('/offline.html')) || Response.error()),
        );
        return;
    }

    if (url.pathname.startsWith('/build/assets/')) {
        event.respondWith(
            caches.match(request).then(cached => {
                if (cached) return cached;
                return fetch(request).then(response => {
                    if (cacheable(response)) {
                        const copy = response.clone();
                        event.waitUntil(putTrimmed(STATIC_CACHE, request, copy));
                    }
                    return response;
                });
            }),
        );
        return;
    }

    if (/\.(?:webp|png|jpe?g|svg|woff2?|ttf|ico)$/i.test(url.pathname)) {
        event.respondWith(
            caches.match(request).then(cached => {
                const network = fetch(request)
                    .then(response => {
                        if (cacheable(response)) {
                            const copy = response.clone();
                            event.waitUntil(putTrimmed(STATIC_CACHE, request, copy));
                        }
                        return response;
                    })
                    .catch(() => cached);
                return cached || network;
            }),
        );
    }
});
