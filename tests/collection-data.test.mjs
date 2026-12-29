import test from 'node:test';
import assert from 'node:assert/strict';
import {
    COLLECTION_KEY,
    collectionItemHidden,
    collectionStats,
    historyOwnedKeys,
    isItemOwned,
    normalizeText,
    parseCollection,
    readCollection,
    saveCollection,
    serializeCollection,
    slugify,
    toggleManualItem,
} from '../resources/js/collection-data.js';
import {
    applyPreferences,
    mergePreferences,
    parsePreferences,
    preferencesEqual,
    readLocalPreferences,
    serializePreferences,
} from '../resources/js/tracker-preferences.js';

const aliases = {
    'Cinderella': 'Золушка',
    'Red Rose': 'Алая Роза',
    'Hugin': 'Детектив',
    'The Burning Stone Mystery': 'Тайна горящего камня',
};

test('slugify and normalizeText handle Russian names and punctuation', () => {
    assert.equal(slugify('Cynthia II'), 'cynthia-ii');
    assert.equal(slugify('Алая Роза'), 'алая-роза');
    assert.equal(normalizeText('  Ёлка   Зелёная '), 'елка зеленая');
});

test('historyOwnedKeys maps history names and aliases including the detective slug', () => {
    const entries = [
        {name: 'Cinderella', rarity: 5},
        {name: 'The Burning Stone Mystery', rarity: 5},
        {name: 'Hugin', rarity: 5},
    ];
    const keys = historyOwnedKeys(entries, aliases);
    assert.ok(keys.has('cinderella'));
    assert.ok(keys.has('золушка'));
    assert.ok(keys.has('the-burning-stone-mystery'));
    assert.ok(keys.has('тайна-горящего-камня'));
    assert.ok(keys.has('detective'));
});

test('isItemOwned combines history-derived ownership and manual marks', () => {
    const autoKeys = historyOwnedKeys([{name: 'Cinderella'}, {name: 'The Burning Stone Mystery'}], aliases);
    const collection = {format: 'silver-palace-collection', version: 1, updatedAt: '2026-12-20T00:00:00.000Z', manual: {character: ['rex'], motive: []}};
    assert.deepEqual(isItemOwned({type: 'character', slug: 'cinderella', title: 'Золушка'}, collection, autoKeys), {owned: true, auto: true, manual: false});
    assert.deepEqual(isItemOwned({type: 'character', slug: 'rex', title: 'Рекс'}, collection, autoKeys), {owned: true, auto: false, manual: true});
    assert.deepEqual(isItemOwned({type: 'character', slug: 'alf', title: 'Альф'}, collection, autoKeys), {owned: false, auto: false, manual: false});
    assert.equal(isItemOwned({type: 'motive', slug: 'the-burning-stone-mystery', title: 'Тайна горящего камня'}, collection, autoKeys).owned, true);
    assert.equal(isItemOwned({type: 'character', slug: 'cinderella', title: 'Золушка'}, collection, new Set()).owned, false);
});

test('manual collection toggles persist and round trip through storage', () => {
    const data = new Map();
    const storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value)};
    let dispatched = 0;
    const collection = toggleManualItem(readCollection(storage), 'character', 'rex', true);
    assert.deepEqual(collection.manual.character, ['rex']);
    const saved = saveCollection(collection, storage, () => dispatched++, '2026-12-21T00:00:00.000Z');
    assert.equal(dispatched, 1);
    assert.ok(data.has(COLLECTION_KEY));
    assert.equal(saved.manual.character[0], 'rex');
    assert.deepEqual(parseCollection(serializeCollection(collection, '2026-12-21T00:00:00.000Z')).manual.character, ['rex']);
    const removed = toggleManualItem(saved, 'character', 'rex', false);
    assert.deepEqual(removed.manual.character, []);
    assert.deepEqual(toggleManualItem(removed, 'character', 'alf', true).manual.character, ['alf']);
    assert.equal(parseCollection('{'), null);
    assert.equal(parseCollection(JSON.stringify({format: 'wrong', version: 1})), null);
});

test('collectionStats counts owned items', () => {
    const autoKeys = historyOwnedKeys([{name: 'Cinderella'}], aliases);
    const collection = {format: 'silver-palace-collection', version: 1, updatedAt: '2026-12-20T00:00:00.000Z', manual: {character: ['rex'], motive: []}};
    const items = [
        {type: 'character', slug: 'cinderella', title: 'Золушка'},
        {type: 'character', slug: 'rex', title: 'Рекс'},
        {type: 'character', slug: 'alf', title: 'Альф'},
    ];
    assert.deepEqual(collectionStats(items, collection, autoKeys), {owned: 2, total: 3});
});

test('preferences merge keeps the newest collection and planner and unions map progress', () => {
    const local = {
        collection: {format: 'silver-palace-collection', version: 1, updatedAt: '2026-12-20T00:00:00.000Z', manual: {character: ['rex'], motive: []}},
        planner: {format: 'silver-palace-planner', version: 1, updatedAt: '2026-12-20T00:00:00.000Z', goal: {banner: 'limited_character', crystals: 100}},
        mapFound: ['a', 'b'],
    };
    const remote = serializePreferences({
        collection: {format: 'silver-palace-collection', version: 1, updatedAt: '2026-12-21T00:00:00.000Z', manual: {character: ['alf'], motive: []}},
        planner: {format: 'silver-palace-planner', version: 1, updatedAt: '2026-12-19T00:00:00.000Z', goal: {banner: 'limited_weapon', crystals: 200}},
        mapFound: ['b', 'c'],
    });
    const merged = mergePreferences(local, [remote]);
    assert.deepEqual(merged.collection.manual.character, ['alf']);
    assert.equal(merged.planner.goal.banner, 'limited_character');
    assert.deepEqual(merged.mapFound, ['a', 'b', 'c']);
    assert.equal(preferencesEqual(local, merged), false);
    assert.equal(preferencesEqual(merged, mergePreferences(merged, [remote])), true);
    assert.equal(parsePreferences('{'), null);
    assert.equal(parsePreferences(JSON.stringify({format: 'other', version: 1, data: {}})), null);
});

test('applyPreferences writes collection, planner and map progress to localStorage', () => {
    const data = new Map();
    const storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value)};
    const prefs = {
        collection: {format: 'silver-palace-collection', version: 1, updatedAt: '2026-12-21T00:00:00.000Z', manual: {character: ['rex'], motive: []}},
        planner: {format: 'silver-palace-planner', version: 1, updatedAt: '2026-12-21T00:00:00.000Z', goal: {banner: 'limited_character', crystals: 160}},
        mapFound: ['marker-1'],
    };
    applyPreferences(prefs, storage);
    assert.deepEqual(readLocalPreferences(storage), prefs);
    const empty = readLocalPreferences({getItem: () => null});
    assert.deepEqual(empty, {collection: null, planner: null, mapFound: []});
});

test('preferences retain legacy numeric map markers as string IDs', () => {
    const storage = {getItem: key => key === 'silverpass-map-found' ? '[11112401,"11112401",11112402,-3,1.5]' : null};
    assert.deepEqual(readLocalPreferences(storage).mapFound, ['11112401', '11112402']);
    const serialized = serializePreferences({mapFound: [11112401, '11112402']});
    assert.deepEqual(parsePreferences(serialized).mapFound, ['11112401', '11112402']);
});

test('historical localized names still identify acquired characters', () => {
    const keys = historyOwnedKeys([{name:'Моргана'}, {name:'Скинк'}, {name:'Капитан Кабум'}]);
    for (const slug of ['morgane','skink','captain-kaboom']) assert.ok(keys.has(slug));
});

test('missing-only filter hides owned items and keeps unowned motives', () => {
    assert.equal(collectionItemHidden(true, true), true);
    assert.equal(collectionItemHidden(false, true), false);
    assert.equal(collectionItemHidden(true, false), false);
    assert.equal(collectionItemHidden(false, false), false);
});
