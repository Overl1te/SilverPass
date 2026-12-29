export const MAP_FOUND_KEY = 'silverpass-map-found';
export const MAP_PROGRESS_FORMAT = 'silverpass-map-progress';
const MAX_MARKERS = 5000;
const MAX_PROGRESS_BYTES = 250000;

function normalizeMarkerId(value) {
    if (typeof value === 'string' && value.length > 0 && value.length <= 100) return value;
    // Older versions saved the numeric IDs from the map dataset directly.
    if (Number.isSafeInteger(value) && value > 0) return String(value);
    return null;
}

export function normalizeStoredFound(value) {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.map(normalizeMarkerId).filter(id => id !== null))].slice(0, MAX_MARKERS);
}

export function parseFound(raw) {
    if (typeof raw !== 'string' || raw === '') return [];
    try {
        return normalizeStoredFound(JSON.parse(raw));
    } catch {
        return [];
    }
}

export function serializeProgress(found = []) {
    const ids = normalizeStoredFound([...found]).sort();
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
    const known = knownIds instanceof Set || Array.isArray(knownIds)
        ? new Set([...knownIds].map(normalizeMarkerId).filter(id => id !== null)) : null;
    const found = [];
    let ignored = 0;
    for (const item of value.found) {
        const id = normalizeMarkerId(item);
        if (id === null || (known && !known.has(id))) {
            ignored++;
            continue;
        }
        if (!found.includes(id)) found.push(id);
        if (found.length >= MAX_MARKERS) break;
    }
    return {ok: true, found, ignored};
}

export function mergeFound(current = [], incoming = []) {
    return normalizeStoredFound([...current, ...incoming]);
}

export function progressStats(found = [], knownIds = []) {
    // The map keeps a normalized Set for this hot path; avoid rebuilding it on every render.
    const known = knownIds instanceof Set ? knownIds : new Set([...knownIds].map(normalizeMarkerId).filter(id => id !== null));
    const foundSet = new Set(normalizeStoredFound([...found]));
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
