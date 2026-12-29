export const MAP_FOUND_KEY = 'silverpass-map-found';
export const MAP_PROGRESS_FORMAT = 'silverpass-map-progress';
const MAX_MARKERS = 5000;
const MAX_PROGRESS_BYTES = 250000;

export function parseFound(raw) {
    if (typeof raw !== 'string' || raw === '') return [];
    try {
        const value = JSON.parse(raw);
        if (!Array.isArray(value)) return [];
        return [...new Set(value.filter(item => typeof item === 'string' && item.length > 0 && item.length <= 100))].slice(0, MAX_MARKERS);
    } catch {
        return [];
    }
}

export function serializeProgress(found = []) {
    const ids = [...new Set([...found].filter(item => typeof item === 'string' && item.length > 0 && item.length <= 100))].slice(0, MAX_MARKERS).sort();
    return JSON.stringify({format: MAP_PROGRESS_FORMAT, version: 1, found: ids});
}

export function parseProgress(raw, knownIds = null) {
    if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_PROGRESS_BYTES) return {ok: false, found: [], ignored: 0};
    let value;
    try {
        value = JSON.parse(raw);
    } catch {
        return {ok: false, found: [], ignored: 0};
    }
    if (!value || typeof value !== 'object' || value.format !== MAP_PROGRESS_FORMAT || value.version !== 1 || !Array.isArray(value.found)) {
        return {ok: false, found: [], ignored: 0};
    }
    const known = knownIds instanceof Set ? knownIds : (Array.isArray(knownIds) ? new Set(knownIds) : null);
    const found = [];
    let ignored = 0;
    for (const item of value.found) {
        if (typeof item !== 'string' || item.length === 0 || item.length > 100) {
            ignored++;
            continue;
        }
        if (known && !known.has(item)) {
            ignored++;
            continue;
        }
        if (!found.includes(item)) found.push(item);
        if (found.length >= MAX_MARKERS) break;
    }
    return {ok: true, found, ignored};
}

export function mergeFound(current = [], incoming = []) {
    return [...new Set([...current, ...incoming])];
}

export function progressStats(found = [], knownIds = []) {
    const known = knownIds instanceof Set ? knownIds : new Set(knownIds);
    const foundSet = new Set(found);
    let foundCount = 0;
    for (const id of foundSet) {
        if (known.has(id)) foundCount++;
    }
    const total = known.size;
    const percent = total > 0 ? Math.round((foundCount / total) * 100) : 0;
    return {found: foundCount, total, percent};
}

export function parseMapParams(search = '') {
    const params = new URLSearchParams(search);
    const levelRaw = params.get('level');
    const floorRaw = params.get('floor');
    const markerRaw = params.get('marker');
    const level = /^[0-4]$/.test(levelRaw ?? '') ? Number(levelRaw) : null;
    const floor = /^[1-4]$/.test(floorRaw ?? '') ? Number(floorRaw) : null;
    const marker = /^\d{1,20}$/.test(markerRaw ?? '') ? markerRaw : null;
    return {level, floor, marker};
}

export function buildMapUrl(currentUrl, {level = null, floor = null, marker = null}) {
    const url = new URL(currentUrl);
    const setOrDelete = (name, value) => {
        if (value === null || value === undefined || value === '') url.searchParams.delete(name);
        else url.searchParams.set(name, String(value));
    };
    setOrDelete('level', level);
    setOrDelete('floor', floor);
    setOrDelete('marker', marker);
    return url.pathname + url.search + url.hash;
}
