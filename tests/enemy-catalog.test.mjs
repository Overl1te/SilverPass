import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {matchesEnemy} from '../resources/js/enemy-catalog-data.js';
const meta=JSON.parse(readFileSync(new URL('../database/seeders/data/enemy-metadata.json',import.meta.url)));
test('enemy catalog has 68 entries, 12 exact adversaries, two story bosses',()=>{
    assert.equal(Object.keys(meta).length,68);
    assert.equal(Object.values(meta).filter(row=>row.story).length,2);
    assert.equal(Object.values(meta).flatMap(row=>row.map_ids).length,12);
    assert.ok(meta.werewolf.farm.includes('crude-metal-blooded-claw'));
    assert.deepEqual(meta.werewolf.map_ids,[5000011210901]);
});
test('enemy filters distinguish element, encounter mode and story spoilers',()=>{
    const wolf={text:'Ликантроп',kind:'Противник',element:'Гравитас',modes:['tough','streets'],story:false};
    const story={text:'Золушка',kind:'Сюжетный босс',element:'Не указан',modes:[],story:true};
    assert.equal(matchesEnemy(wolf,{mode:'streets',element:'Гравитас'}),true);
    assert.equal(matchesEnemy(wolf,{mode:'hotel'}),false);
    assert.equal(matchesEnemy(wolf,{query:'ликантроп'}),true);
    assert.equal(matchesEnemy(story,{}),false);
    assert.equal(matchesEnemy(story,{showStory:true}),true);
    assert.equal(matchesEnemy(story,{kind:'Сюжетный босс'}),true);
});
