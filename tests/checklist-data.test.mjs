import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseChecklist, checklistTotals} from '../resources/js/checklist-data.js';
import {mapCrystalTotals} from '../resources/js/map-reward-data.js';

const data = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));

test('checklists verify unique game identifiers and exclude disputed or unconfirmed rewards', () => {
    const achievements = data('../database/seeders/data/achievements.json');
    const quests = data('../database/seeders/data/quests.json');
    assert.equal(new Set(achievements.map(row => row.id)).size, 265);
    assert.equal(new Set(quests.map(row => row.id)).size, 101);
    assert.equal(achievements.reduce((n, row) => n + row.crystals, 0), 1840);
    assert.deepEqual(checklistTotals(achievements, new Set()), {claimed: 0, total: 265, remainingCrystals: 1745});
    assert.deepEqual(checklistTotals(quests, new Set()), {claimed: 0, total: 101, remainingCrystals: 2510});
    assert.equal(checklistTotals(achievements, new Set(['10101'])).remainingCrystals, 1740);
    assert.deepEqual([...parseChecklist('["10101","10101",10101,"unknown"]', new Set(['10101']))], ['10101']);
    assert.deepEqual([...parseChecklist('bad', new Set(['10101']))], []);
});

test('map reward estimates deduplicate source identifiers and only count verified positive crystals', () => {
    const rewards = data('../public/images/map/rewards.json');
    const result = mapCrystalTotals(rewards, []);
    assert.equal(result.total, 6295);
    assert.equal(result.remaining, 6295);
    assert.equal(mapCrystalTotals(rewards, ['5000011240901']).remaining, 6265);
    assert.deepEqual(mapCrystalTotals({markers:{one:{sourceId:'a',kind:'chest'},two:{sourceId:'a',kind:'chest'}}, kinds:{chest:{gives:[['770002',5]]}}}, ['two']), {total:5,remaining:0,sources:1});
});
