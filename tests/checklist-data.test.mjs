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
    assert.equal(result.total, 6315);
    assert.equal(result.remaining, 6315);
    assert.equal(mapCrystalTotals(rewards, ['5000011240901']).remaining, 6285);
    assert.deepEqual(mapCrystalTotals({markers:{one:{sourceId:'a',kind:'chest'},two:{sourceId:'a',kind:'chest'}}, kinds:{chest:{gives:[['770002',5]]}}}, ['two']), {total:5,remaining:0,sources:1});
});

test('sixth nightmare is an independent underground marker with one-time reward and guide metadata', () => {
    const city = data('../public/images/map/city.json');
    const details = data('../public/images/map/details.json');
    const rewards = data('../public/images/map/rewards.json');
    const id = 5000025200601;
    assert.equal(city.floors.flat().filter(point => point[0] === id).length, 1);
    assert.deepEqual(city.floors[3].find(point => point[0] === id).slice(0,4), [id,20,0.78158,0.2207]);
    assert.equal(details.markerDistricts[id], 10);
    assert.equal(Object.keys(details.bossDetails).length, 12);
    assert.equal(rewards.markers[id].sourceId, 'nightmare:25200601');
    assert.equal(mapCrystalTotals(rewards, [String(id)]).remaining, 6295);
});

test('additional crates preserve prior crystal totals and expose only verified item rewards', () => {
    const city = data('../public/images/map/city.json');
    const details = data('../public/images/map/details.json');
    const rewards = data('../public/images/map/rewards.json');
    const extra = city.floors.flat().filter(point=>point[1]===34);
    assert.equal(extra.length,181);
    assert.equal(city.floors[1].filter(point=>point[1]===34).length,3);
    assert.equal(details.additionalSources['crate-items'].existingUndergroundCratesMoved,62);
    assert.equal(rewards.markers['5000020031608'].kind,'crate:3');
    assert.equal(Object.keys(rewards.markers).length,3358);
    assert.equal(Object.values(rewards.markers).filter(m => /^crate:[01246]$/.test(m.kind)).length,852);
    assert.equal(rewards.items['21206001'],'Простой овсяный батончик');
    assert.equal(mapCrystalTotals(rewards,[]).total,6315);
    assert.equal(Object.values(rewards.markers).filter(m => rewards.kinds[m.kind].gives.some(([id])=>id==='770002')).length,656);
});
