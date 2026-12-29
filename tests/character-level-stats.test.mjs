import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { findStatRow, hasPotentialBreak, buildStatCards, CHARACTER_LEVEL_CHECKPOINTS } from '../resources/js/character-level-stats.js';

const dataset = JSON.parse(fs.readFileSync(new URL('../database/seeders/data/character-level-stats.json', import.meta.url), 'utf8'));
const hugin = { rows: dataset.characters.hugin.rows, fixedStats: dataset.fixed_stats };
test('all known characters have 80 levels and six distinct after-break states', () => {
    const available = Object.values(dataset.characters).filter(character => character.rows.length);
    assert.equal(available.length, 21);
    assert.equal(available.flatMap(character => character.rows).length, 1806);
    for (const character of available) {
        const rows = character.rows;
        assert.equal(new Set(rows.map(row => row.slice(0, 2).join(':'))).size, 86);
        for (let level = 1; level <= 80; level++) assert.ok(findStatRow(rows, level));
        assert.deepEqual(rows.filter(row => row[1]).map(row => row[0]), [20, 30, 40, 50, 60, 70]);
    }
});
test('level 20 potential breakthrough selects distinct exact values', () => {
    assert.deepEqual(findStatRow(hugin.rows, 20), [20, 0, 1369, 116, 133]);
    assert.deepEqual(findStatRow(hugin.rows, 20, true), [20, 1, 1648, 147, 175]);
    assert.ok(hasPotentialBreak(hugin.rows, 20));
    assert.equal(hasPotentialBreak(hugin.rows, 19), false);
    assert.equal(findStatRow(hugin.rows, 19, true), null);
    assert.deepEqual(buildStatCards(hugin, 20, true).slice(0, 3).map(card => card.value), [1648, 147, 175]);
});
test('no placeholder values for future characters or unconfirmed rows', () => {
    assert.deepEqual(buildStatCards({ rows: dataset.characters.bunsen.rows, fixedStats: dataset.fixed_stats }, 80), []);
    assert.equal(dataset.characters['red-rose'].status, 'pre-release');
});
test('verified maximum-level checkpoints and fixed stats', () => {
    const expected = { hugin: [5145, 535, 765], feys: [5670, 262, 692], cinderella: [4830, 566, 811], firtho: [5512, 275, 714] };
    for (const [slug, stats] of Object.entries(expected)) assert.deepEqual(findStatRow(dataset.characters[slug].rows, 80).slice(2), stats);
    assert.deepEqual(buildStatCards(hugin, 80).filter(card => card.fixed).map(card => card.value), [5, 50, 5, 50, 100]);
});

test('the slider exposes only start and ten-level checkpoints with exact rows', () => {
    assert.deepEqual(CHARACTER_LEVEL_CHECKPOINTS, [1, 10, 20, 30, 40, 50, 60, 70, 80]);
    for (const character of Object.values(dataset.characters).filter(character => character.rows.length)) {
        for (const level of CHARACTER_LEVEL_CHECKPOINTS) assert.ok(findStatRow(character.rows, level));
    }
});
