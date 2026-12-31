import test from 'node:test';
import assert from 'node:assert/strict';
import {isTrackableMapPoint, 
    MAP_PROGRESS_FORMAT,
    buildMapUrl,
    districtForMarker,
    nearestMapRoute,
    mergeFound,
    parseFound,
    parseMapParams,
    parseMapFilterPreferences,
    parseProgress,
    progressStats,
    serializeProgress,
} from '../resources/js/map-data.js';

test('parseFound keeps only valid unique marker ids', () => {
    assert.deepEqual(parseFound('["a","b","a",11112401,"11112401",-1,2.5,null,""]'), ['a', 'b', '11112401']);
    assert.deepEqual(parseFound('not json'), []);
    assert.deepEqual(parseFound('{"a":1}'), []);
});

test('progress export round trips and validates imported files', () => {
    const exported = serializeProgress(['marker-2', 'marker-1', 'marker-1']);
    assert.equal(JSON.parse(exported).format, MAP_PROGRESS_FORMAT);
    assert.deepEqual(JSON.parse(exported).found, ['marker-1', 'marker-2']);
    assert.deepEqual(parseProgress(exported, new Set(['marker-1', 'marker-2'])), {ok: true, found: ['marker-1', 'marker-2'], ignored: 0});
    assert.deepEqual(parseProgress(exported, new Set(['marker-1'])), {ok: true, found: ['marker-1'], ignored: 1});
    assert.deepEqual(parseProgress('{"format":"other","version":1,"found":[]}'), {ok: false, found: [], ignored: 0});
    assert.deepEqual(parseProgress('{'), {ok: false, found: [], ignored: 0});
    assert.deepEqual(parseProgress(JSON.stringify({format: MAP_PROGRESS_FORMAT, version: 1, found: [123, 'ok']}), new Set(['ok'])), {ok: true, found: ['ok'], ignored: 1});
});

test('numeric game IDs and legacy progress normalize without changing the backup format', () => {
    const exported = serializeProgress([11112401, '11112401', 11112402]);
    assert.deepEqual(JSON.parse(exported), {format: MAP_PROGRESS_FORMAT, version: 1, found: ['11112401', '11112402']});
    const legacy = JSON.stringify({format: MAP_PROGRESS_FORMAT, version: 1, found: [11112401, '11112402', -1, 12.5, 'unknown']});
    assert.deepEqual(parseProgress(legacy, new Set(['11112401', 11112402])), {ok: true, found: ['11112401', '11112402'], ignored: 3});
    assert.deepEqual(mergeFound([11112401], ['11112401', '11112402']), ['11112401', '11112402']);
    assert.deepEqual(progressStats(['11112401'], [11112401, 11112402]), {found: 1, total: 2, percent: 50});
});

test('mergeFound and progressStats compute map completion', () => {
    assert.deepEqual(mergeFound(['a', 'b'], ['b', 'c']), ['a', 'b', 'c']);
    assert.deepEqual(progressStats(['a', 'b', 'unknown'], ['a', 'b', 'c', 'd']), {found: 2, total: 4, percent: 50});
    assert.deepEqual(progressStats([], []), {found: 0, total: 0, percent: 0});
});

test('deep link parameters are parsed and built safely', () => {
    assert.deepEqual(parseMapParams('?level=1&floor=3&marker=11112401'), {level: 1, floor: 3, marker: '11112401'});
    assert.deepEqual(parseMapParams('?level=9&floor=x&marker=<script>'), {level: null, floor: null, marker: null});
    assert.deepEqual(parseMapParams(''), {level: null, floor: null, marker: null});
    assert.equal(buildMapUrl('https://silverpass.site/map?foo=1', {level: 2, floor: 1, marker: '42'}), '/map?foo=1&level=2&floor=1&marker=42');
    assert.equal(buildMapUrl('https://silverpass.site/map?level=2&marker=42', {level: 0, floor: null, marker: null}), '/map?level=0');
    assert.equal(buildMapUrl('https://silverpass.site/map?foo=1', {}), '/map?foo=1');
});


test('map filters restore valid selections, including an intentionally empty set', () => {
    const defaults = [5, 22, 26, 27, 28, 29];
    assert.deepEqual(parseMapFilterPreferences(null, defaults, 30), {categories: defaults, hideFound: false});
    assert.deepEqual(parseMapFilterPreferences('bad json', defaults, 30), {categories: defaults, hideFound: false});
    assert.deepEqual(parseMapFilterPreferences('{"categories":[],"hideFound":true}', defaults, 30), {categories: [], hideFound: true});
    assert.deepEqual(parseMapFilterPreferences('{"categories":[5,5,29,-1,30,"22",null],"hideFound":"true"}', defaults, 30), {categories: [5, 29], hideFound: false});
});


test('district data never guesses unverified marker districts', () => {
    const assignments = {'11': 0, '22': 11, '33': 12};
    assert.equal(districtForMarker(11, assignments), '0');
    assert.equal(districtForMarker('22', assignments), '11');
    assert.equal(districtForMarker('33', assignments), 'unknown');
    assert.equal(districtForMarker('abc', assignments), 'unknown');
});

test('nearest route respects distance, already found IDs, duplicates and limit', () => {
    const points = [['a', 5, .2, .2], ['b', 5, .1, .1], ['c', 5, .11, .1], ['d', 5, .3, .3], ['c', 5, .11, .1]];
    assert.deepEqual(nearestMapRoute(points, [.1, .1], new Set(['b']), 2).map(p => p[0]), ['c', 'a']);
    assert.deepEqual(nearestMapRoute(points, [.1, .1], new Set(['a','b','c','d'])), []);
});

test('resource category links preserve saved preferences and liftways are not collectible', () => {
    assert.equal(parseMapParams('?category=33').category,33);
    assert.equal(parseMapParams('?category=34').category,34);
    assert.equal(parseMapParams('?category=35').category,undefined);
    assert.equal(buildMapUrl('https://silverpass.site/map?category=33',{level:0, marker:null}),'/map?category=33&level=0');
    assert.equal(buildMapUrl('https://silverpass.site/map?category=33',{level:0,category:null}),'/map?level=0');
    assert.equal(isTrackableMapPoint(['a',30]),false);
    assert.equal(isTrackableMapPoint(['b',33]),true);
    assert.deepEqual(nearestMapRoute([['a',30,0,0],['b',33,0.2,0.2]],[0,0],new Set()),[['b',33,0.2,0.2]]);
});
