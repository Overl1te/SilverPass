const cache = new Map();
const lifetime = 60000;

export function loadPageData(url, type) {
    const key = new URL(url, location.href).href;
    const cached = cache.get(key);
    if (cached && Date.now() - cached.time < lifetime) return cached.promise;
    const entry = { time: Date.now() };
    entry.promise = fetch(key, { headers: { Accept: type === 'json' ? 'application/json' : 'text/html' }, credentials: 'same-origin' })
        .then((response) => {
            if (!response.ok) throw new Error('Request failed');
            return type === 'json' ? response.json() : response.text();
        })
        .catch((error) => {
            if (cache.get(key) === entry) cache.delete(key);
            throw error;
        });
    cache.set(key, entry);
    return entry.promise;
}

export function prefetchPageData() {
    if (navigator.connection?.saveData) return;
    const characters = document.querySelector('meta[name="character-data-url"]')?.content;
    const timeline = document.querySelector('meta[name="timeline-data-url"]')?.content;
    if (characters) loadPageData(characters, 'html').catch(() => {});
    if (timeline) {
        loadPageData(timeline, 'json').catch(() => {});
        import('./timeline').catch(() => {});
    }
}
