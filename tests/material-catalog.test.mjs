import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {matchesMaterial} from '../resources/js/material-catalog-data.js';
const meta=JSON.parse(readFileSync(new URL('../database/seeders/data/material-metadata.json',import.meta.url)));
test('material catalog includes 112 game IDs and the same planner character associations',()=>{
    assert.equal(Object.keys(meta).length,112);
    assert.equal(new Set(Object.values(meta).map(item=>item.id)).size,112);
    assert.ok(meta['golden-bough-mistletoe'].characters.includes('cinderella'));
    assert.equal(meta['golden-bough-mistletoe'].rarity,1);
    assert.equal(meta['ounce'].characters.length,20);
    assert.equal(meta['golden-bough-mistletoe'].group,'Потенциал');
});
test('material catalog filters by known characters, category and rarity, with universal books',()=>{
    const item={text:'Серебряная омела Золушка',characters:['cinderella'],group:'Потенциал',rarity:'1',universal:false};
    assert.equal(matchesMaterial(item,{character:'cinderella',group:'Потенциал',rarity:'1'}),true);
    assert.equal(matchesMaterial(item,{character:'gratia'}),false);
    assert.equal(matchesMaterial(item,{query:'омела'}),true);
    const book={text:'Наука обо всем',characters:[],group:'Опыт и создание',rarity:'2',universal:true};
    assert.equal(matchesMaterial(book,{character:'gratia',group:'Опыт и создание'}),true);
    assert.equal(matchesMaterial(book,{character:'gratia',rarity:'5'}),false);
});
