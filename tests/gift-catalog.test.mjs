import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {matchesGift} from '../resources/js/gift-catalog-data.js';
const meta=JSON.parse(readFileSync(new URL('../database/seeders/data/gift-metadata.json',import.meta.url)));

test('gift metadata matches verified values; Bunsen is unconfirmed', () => {
    assert.equal(Object.keys(meta).length,28);
    assert.equal(Object.values(meta).filter(row=>row.confirmed).length,27);
    assert.deepEqual(meta['neuvyadayushchiy-buket'].slugs,['cinderella','morgane']);
    assert.equal(meta['neuvyadayushchiy-buket'].favorite,400);
    assert.equal(meta['potertaya-pugovitsa'].base,null);
    assert.equal(meta['potertaya-pugovitsa'].confirmed,false);
    assert.equal(meta['zakladka-iz-voronego-pera'].base,400);
});

test('gift filter keeps favorites, personal recipients and universal items separate', () => {
    const favorite={text:'Неувядающий букет · Золушка',slugs:['cinderella','morgane'],rarity:'5',universal:false};
    const universal={text:'Закладка из вороньего пера',slugs:[],rarity:'5',universal:true};
    assert.equal(matchesGift(favorite,{character:'cinderella',rarity:'5'}),true);
    assert.equal(matchesGift(favorite,{character:'gratia'}),false);
    assert.equal(matchesGift(favorite,{rarity:'4'}),false);
    assert.equal(matchesGift(favorite,{query:'золушка'}),true);
    assert.equal(matchesGift(universal,{character:'gratia',query:'вороньего'}),true);
});
