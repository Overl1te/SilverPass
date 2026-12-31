export const MAP_FOUND_KEY = 'silverpass-map-found';
export const MAP_CHANGES_KEY = 'silverpass-map-changes';
export const MAP_PROGRESS_FORMAT = 'silverpass-map-progress';
const MAX_MARKERS = 5000;
const MAX_MAP_CHANGES = 10000;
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

export function normalizeMapChanges(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    const changes = new Map();
    for (const [rawId, rawChange] of Object.entries(value)) {
        const id = normalizeMarkerId(rawId);
        if (!id || !rawChange || typeof rawChange !== 'object' || Array.isArray(rawChange)) continue;
        const {found, at} = rawChange;
        if (typeof found !== 'boolean' || typeof at !== 'number' || !Number.isFinite(at) || at < 0) continue;
        const previous = changes.get(id);
        if (!previous || at > previous.at) changes.set(id, {found, at: Math.trunc(at)});
    }
    const newest = [...changes.entries()]
        .sort((a, b) => b[1].at - a[1].at)
        .slice(0, MAX_MAP_CHANGES)
        .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    return Object.fromEntries(newest);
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
    const categoryRaw = params.get('category');
    const category = /^\d{1,2}$/.test(categoryRaw ?? '') && Number(categoryRaw) < 34 ? Number(categoryRaw) : null;
    return category === null ? {level, floor, marker} : {level, floor, marker, category};
}

export function buildMapUrl(currentUrl, {level = null, floor = null, marker = null, category = undefined}) {
    const url = new URL(currentUrl);
    const setOrDelete = (name, value) => {
        if (value === null || value === undefined || value === '') url.searchParams.delete(name);
        else url.searchParams.set(name, String(value));
    };
    setOrDelete('level', level);
    setOrDelete('floor', floor);
    setOrDelete('marker', marker);
    if (category !== undefined) setOrDelete('category', category);
    return url.pathname + url.search + url.hash;
}


export function parseMapFilterPreferences(raw, defaultCategories, categoryCount) {
    let value = null;
    try { value = JSON.parse(raw); } catch {}
    const categories = Array.isArray(value?.categories)
        ? [...new Set(value.categories.filter(id => Number.isInteger(id) && id >= 0 && id < categoryCount))]
        : [...defaultCategories];
    return {categories, hideFound: value?.hideFound === true};
}

// Only accept verified district assignments. Missing/ambiguous points remain unknown.
export function districtForMarker(id, assignments = {}, districtCount = 12) {
    const value = assignments[String(id)];
    return Number.isInteger(value) && value >= 0 && value < districtCount ? String(value) : 'unknown';
}

// Liftways are navigational landmarks, not one-time collectible points.
export function isTrackableMapPoint(point) { return Number(point[1]) !== 30; }

export function nearestMapRoute(points, start, found, limit = 12) {
    const candidates = points.filter(point => isTrackableMapPoint(point) && !found.has(String(point[0])) && Number.isFinite(point[2]) && Number.isFinite(point[3]));
    const unique = [...new Map(candidates.map(point => [String(point[0]), point])).values()];
    const ordered = [];
    let [x, y] = start;
    while (unique.length && ordered.length < limit) {
        let best = 0;
        let distance = Infinity;
        for (let i = 0; i < unique.length; i++) {
            const point = unique[i];
            const d = Math.hypot((point[2] - x) * 6144, (point[3] - y) * 4096);
            if (d < distance) { best = i; distance = d; }
        }
        const [point] = unique.splice(best, 1);
        ordered.push(point);
        x = point[2]; y = point[3];
    }
    return ordered;
}
