import test from 'node:test';
import assert from 'node:assert/strict';
import {MAP_CHANGES_KEY, normalizeMapChanges} from '../resources/js/map-data.js';
import {applyPreferences, mergePreferences, parsePreferences, preferencesEqual, readLocalPreferences, serializePreferences} from '../resources/js/tracker-preferences.js';

test('map marker removals sync as tombstones and newer additions win', () => {
    const remote = serializePreferences({
        mapFound: ['a', 'b'],
        mapChanges: {a: {found: true, at: 1000}, b: {found: true, at: 1000}},
    });
    const local = {
        collection: null,
        planner: null,
        mapFound: ['a'],
        mapChanges: {a: {found: true, at: 1000}, b: {found: false, at: 2000}},
    };
    const merged = mergePreferences(local, [remote]);
    assert.deepEqual(merged.mapFound, ['a']);
    assert.deepEqual(merged.mapChanges.b, {found: false, at: 2000});
    assert.equal(parsePreferences(serializePreferences(merged)).mapChanges.b.found, false);
    assert.equal(preferencesEqual(local, merged), true);

    const readded = serializePreferences({
        mapFound: ['a', 'b'],
        mapChanges: {a: {found: true, at: 1000}, b: {found: true, at: 3000}},
    });
    const afterReadd = mergePreferences(local, [readded]);
    assert.deepEqual(afterReadd.mapFound, ['a', 'b']);
    assert.deepEqual(afterReadd.mapChanges.b, {found: true, at: 3000});
});

test('applyPreferences writes marker changes and clears stored map progress when needed', () => {
    const data = new Map([['silverpass-map-found', JSON.stringify(['a', 'b'])]]);
    const storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value)};
    applyPreferences({
        collection: null,
        planner: null,
        mapFound: ['a'],
        mapChanges: {a: {found: true, at: 1000}, b: {found: false, at: 2000}},
    }, storage);
    const local = readLocalPreferences(storage);
    assert.deepEqual(local.mapFound, ['a']);
    assert.deepEqual(local.mapChanges, {a: {found: true, at: 1000}, b: {found: false, at: 2000}});
    assert.deepEqual(JSON.parse(data.get(MAP_CHANGES_KEY)), local.mapChanges);
    applyPreferences({
        collection: null,
        planner: null,
        mapFound: [],
        mapChanges: {a: {found: false, at: 3000}, b: {found: false, at: 2000}},
    }, storage);
    assert.deepEqual(readLocalPreferences(storage).mapFound, []);
    assert.deepEqual(JSON.parse(data.get('silverpass-map-found')), []);
});

test('normalizeMapChanges drops malformed entries and keeps the newest action per marker', () => {
    const changes = normalizeMapChanges({
        '11112401': {found: false, at: 20},
        '11112402': {found: true, at: 10},
        x: {found: 'yes', at: 30},
        y: {found: false, at: -1},
        z: {found: true, at: 40},
        w: {found: true, at: '50'},
        bad: null,
    });
    assert.deepEqual(changes, {'11112401': {found: false, at: 20}, '11112402': {found: true, at: 10}, z: {found: true, at: 40}});
    assert.deepEqual(normalizeMapChanges(null), {});
    assert.deepEqual(normalizeMapChanges([{found: true, at: 1}]), {});
});
