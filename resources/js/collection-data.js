export const COLLECTION_KEY = 'silver-palace.collection.v1';
export const COLLECTION_FORMAT = 'silver-palace-collection';
export const COLLECTION_TYPES = ['character', 'motive'];

const CHARACTER_ALIASES = {
    hugin: 'detective',
    munin: 'detective',
    'детектив': 'detective',
    мунин: 'detective',
    моргана: 'morgane',
    моргейн: 'morgane',
    скинк: 'skink',
    сцинк: 'skink',
    'капитан-кабум': 'captain-kaboom',
    'капитан-бабах': 'captain-kaboom',
    гуция: 'gucia',
    гуча: 'gucia',
    фейс: 'feys',
    фэй: 'feys',
    сьюзан: 'susan',
    сьюзен: 'susan',
};

export function normalizeText(value) {
    return String(value ?? '')
        .toLocaleLowerCase('ru')
        .replace(/ё/g, 'е')
        .replace(/\s+/g, ' ')
        .trim();
}

export function slugify(value) {
    return normalizeText(value)
        .replace(/[^a-z0-9а-я]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export function emptyCollection() {
    return {character: [], motive: []};
}

export function validateCollection(value) {
    if (!value || typeof value !== 'object') return null;
    if (value.format !== COLLECTION_FORMAT || value.version !== 1) return null;
    if (!value.manual || typeof value.manual !== 'object') return null;
    const manual = emptyCollection();
    for (const type of COLLECTION_TYPES) {
        const list = Array.isArray(value.manual[type]) ? value.manual[type] : [];
        manual[type] = [...new Set(list.filter(item => typeof item === 'string' && item.length > 0 && item.length <= 150))].slice(0, 2000);
    }
    return {
        format: COLLECTION_FORMAT,
        version: 1,
        updatedAt: typeof value.updatedAt === 'string' && !Number.isNaN(Date.parse(value.updatedAt)) ? value.updatedAt : new Date(0).toISOString(),
        manual,
    };
}

export function parseCollection(raw) {
    if (typeof raw !== 'string' || raw === '') return null;
    try {
        return validateCollection(JSON.parse(raw));
    } catch {
        return null;
    }
}

export function serializeCollection(collection, updatedAt = new Date().toISOString()) {
    const validated = validateCollection(collection);
    return JSON.stringify({
        format: COLLECTION_FORMAT,
        version: 1,
        updatedAt,
        manual: validated?.manual ?? emptyCollection(),
    });
}

export function readCollection(storage = globalThis.localStorage) {
    try {
        const parsed = parseCollection(storage?.getItem(COLLECTION_KEY));
        return parsed ?? {format: COLLECTION_FORMAT, version: 1, updatedAt: new Date(0).toISOString(), manual: emptyCollection()};
    } catch {
        return {format: COLLECTION_FORMAT, version: 1, updatedAt: new Date(0).toISOString(), manual: emptyCollection()};
    }
}

export function saveCollection(collection, storage = globalThis.localStorage, dispatch = globalThis.window?.dispatchEvent?.bind(globalThis.window), updatedAt = new Date().toISOString()) {
    const serialized = serializeCollection(collection, updatedAt);
    storage?.setItem(COLLECTION_KEY, serialized);
    dispatch?.(new Event('silverpass-preferences-changed'));
    return parseCollection(serialized);
}

export function historyOwnedKeys(entries = [], aliases = {}) {
    const keys = new Set();
    const add = (value) => {
        const slug = slugify(value);
        if (!slug) return;
        keys.add(slug);
        keys.add(normalizeText(value));
        if (CHARACTER_ALIASES[slug]) keys.add(CHARACTER_ALIASES[slug]);
    };
    for (const entry of entries) {
        if (!entry || typeof entry.name !== 'string') continue;
        add(entry.name);
        if (typeof aliases[entry.name] === 'string') add(aliases[entry.name]);
    }
    return keys;
}

export function itemMatchesKeys(item, keys) {
    if (!item || !keys || keys.size === 0) return false;
    const candidates = [slugify(item.slug), normalizeText(item.slug), slugify(item.title), normalizeText(item.title)];
    return candidates.some(value => value && keys.has(value));
}

export function isItemOwned(item, collection, autoKeys) {
    if (!item) return {owned: false, auto: false, manual: false};
    const type = item.type;
    const auto = type === 'character' || type === 'motive' ? itemMatchesKeys(item, autoKeys) : false;
    const slug = String(item.slug ?? '').trim();
    const manual = COLLECTION_TYPES.includes(type) && slug !== '' && (collection?.manual?.[type] ?? []).includes(slug);
    return {owned: auto || manual, auto, manual};
}

export function toggleManualItem(collection, type, slug, owned = null) {
    if (!COLLECTION_TYPES.includes(type) || !slug) return collection;
    const current = validateCollection(collection) ?? {format: COLLECTION_FORMAT, version: 1, updatedAt: new Date(0).toISOString(), manual: emptyCollection()};
    const manual = {...current.manual, [type]: [...current.manual[type]]};
    const index = manual[type].indexOf(slug);
    const shouldOwn = owned === null ? index === -1 : owned;
    if (shouldOwn && index === -1) manual[type].push(slug);
    if (!shouldOwn && index !== -1) manual[type].splice(index, 1);
    return {...current, updatedAt: new Date().toISOString(), manual};
}

export function collectionItemHidden(owned, filterMissing) {
    return Boolean(filterMissing && owned);
}

export function collectionStats(items, collection, autoKeys) {
    let owned = 0;
    for (const item of items) {
        if (isItemOwned(item, collection, autoKeys).owned) owned++;
    }
    return {owned, total: items.length};
}
