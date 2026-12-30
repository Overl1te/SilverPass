import {MAP_CHANGES_KEY, normalizeMapChanges, normalizeStoredFound} from './map-data.js';

export const PREFERENCES_FORMAT = 'silver-palace-preferences';
export const COLLECTION_KEY = 'silver-palace.collection.v1';
export const PLANNER_KEY = 'silver-palace.planner.v1';
export const MAP_KEY = 'silverpass-map-found';
const MAX_MAP_MARKERS = 5000;

function parseObject(raw) {
    if (typeof raw !== 'string' || raw === '') return null;
    try {
        const value = JSON.parse(raw);
        return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch {
        return null;
    }
}

function validTimestamp(value) {
    return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : null;
}

function validCollection(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    if (value.format !== 'silver-palace-collection' || value.version !== 1 || !value.manual || typeof value.manual !== 'object') return null;
    const manual = {};
    for (const type of ['character', 'motive']) {
        const list = Array.isArray(value.manual[type]) ? value.manual[type] : [];
        manual[type] = [...new Set(list.filter(item => typeof item === 'string' && item.length > 0 && item.length <= 150))].slice(0, 2000);
    }
    return {format: 'silver-palace-collection', version: 1, updatedAt: validTimestamp(value.updatedAt) ?? new Date(0).toISOString(), manual};
}

function validPlanner(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    if (value.format !== 'silver-palace-planner' || value.version !== 1 || !value.goal || typeof value.goal !== 'object') return null;
    return {format: 'silver-palace-planner', version: 1, updatedAt: validTimestamp(value.updatedAt) ?? new Date(0).toISOString(), goal: value.goal};
}

function validMapFound(value) {
    return normalizeStoredFound(value);
}

function validMapChanges(value) {
    return normalizeMapChanges(value);
}

function withMapChanges(preferences, mapChanges) {
    const normalized = validMapChanges(mapChanges);
    return Object.keys(normalized).length ? {...preferences, mapChanges: normalized} : preferences;
}

function readLocalMapChanges(storage) {
    try { return validMapChanges(JSON.parse(storage?.getItem(MAP_CHANGES_KEY) ?? '{}')); } catch { return {}; }
}

export function readLocalPreferences(storage = globalThis.localStorage) {
    const collection = validCollection(parseObject(storage?.getItem(COLLECTION_KEY)));
    const planner = validPlanner(parseObject(storage?.getItem(PLANNER_KEY)));
    let mapFound = [];
    try { mapFound = validMapFound(JSON.parse(storage?.getItem(MAP_KEY) ?? '[]')); } catch { mapFound = []; }
    return withMapChanges({collection, planner, mapFound}, readLocalMapChanges(storage));
}

export function parsePreferences(raw) {
    const value = parseObject(raw);
    if (!value || value.format !== PREFERENCES_FORMAT || value.version !== 1 || !value.data || typeof value.data !== 'object') return null;
    return withMapChanges({
        collection: validCollection(value.data.collection),
        planner: validPlanner(value.data.planner),
        mapFound: validMapFound(value.data.mapFound),
    }, value.data.mapChanges);
}

export function serializePreferences(preferences, updatedAt = new Date().toISOString()) {
    const data = {
        collection: validCollection(preferences?.collection),
        planner: validPlanner(preferences?.planner),
        mapFound: validMapFound(preferences?.mapFound),
    };
    const mapChanges = validMapChanges(preferences?.mapChanges);
    if (Object.keys(mapChanges).length) data.mapChanges = mapChanges;
    return JSON.stringify({
        format: PREFERENCES_FORMAT,
        version: 1,
        updatedAt,
        data,
    });
}

function pickLatest(local, remote) {
    if (!local) return remote;
    if (!remote) return local;
    return Date.parse(remote.updatedAt) > Date.parse(local.updatedAt) ? remote : local;
}

function applyMapAction(state, id, found, at) {
    const current = state.get(id);
    if (!current || at > current.at || (at === current.at && found && !current.found)) {
        state.set(id, {found, at});
    }
}

function collectMapState(preferences) {
    const state = new Map();
    if (!preferences) return state;
    const changes = validMapChanges(preferences.mapChanges);
    for (const id of validMapFound(preferences.mapFound)) {
        if (!Object.hasOwn(changes, id)) applyMapAction(state, id, true, 0);
    }
    for (const [id, change] of Object.entries(changes)) {
        applyMapAction(state, id, change.found, change.at);
    }
    return state;
}

export function mergePreferences(local, remoteList = []) {
    const merged = {
        collection: validCollection(local?.collection),
        planner: validPlanner(local?.planner),
        mapFound: validMapFound(local?.mapFound),
    };
    const state = collectMapState(local);
    for (const raw of Array.isArray(remoteList) ? remoteList : []) {
        const remote = parsePreferences(raw);
        if (!remote) continue;
        merged.collection = pickLatest(merged.collection, remote.collection);
        merged.planner = pickLatest(merged.planner, remote.planner);
        for (const [id, action] of collectMapState(remote)) {
            applyMapAction(state, id, action.found, action.at);
        }
    }
    merged.mapFound = [...state.entries()].filter(([, action]) => action.found).map(([id]) => id).sort().slice(0, MAX_MAP_MARKERS);
    const mapChanges = {};
    for (const [id, action] of state) {
        if (action.at > 0) mapChanges[id] = action;
    }
    return withMapChanges(merged, mapChanges);
}

export function preferencesEqual(a, b) {
    return JSON.stringify({
        collection: validCollection(a?.collection),
        planner: validPlanner(a?.planner),
        mapFound: validMapFound(a?.mapFound).slice().sort(),
    }) === JSON.stringify({
        collection: validCollection(b?.collection),
        planner: validPlanner(b?.planner),
        mapFound: validMapFound(b?.mapFound).slice().sort(),
    });
}

export function applyPreferences(preferences, storage = globalThis.localStorage) {
    const collection = validCollection(preferences?.collection);
    if (collection) storage?.setItem(COLLECTION_KEY, JSON.stringify(collection));
    const planner = validPlanner(preferences?.planner);
    if (planner) storage?.setItem(PLANNER_KEY, JSON.stringify(planner));
    const mapFound = validMapFound(preferences?.mapFound);
    if (mapFound.length || storage?.getItem(MAP_KEY) !== null) storage?.setItem(MAP_KEY, JSON.stringify(mapFound));
    const mapChanges = validMapChanges(preferences?.mapChanges);
    if (Object.keys(mapChanges).length) storage?.setItem(MAP_CHANGES_KEY, JSON.stringify(mapChanges));
}
