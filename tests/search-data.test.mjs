import test from 'node:test';
import assert from 'node:assert/strict';
import {groupResults, normalizeQuery, searchItems} from '../resources/js/search-data.js';

const items = [
    {type: 'page', title: 'Трекер откровений', summary: 'История круток и гарант', url: '/', keywords: 'статистика'},
    {type: 'character', title: 'Золушка', summary: 'Ивентовый персонаж', url: '/library/character/cinderella'},
    {type: 'guide', title: 'Гайд по гаче', summary: 'Гаранты и 50/50', url: '/library/guide/gacha'},
    {type: 'promo', title: 'SILVERPALACE1214', summary: 'Награда: кристаллы', url: '/library/promo/code'},
    {type: 'event', title: 'Ёлочный патч', summary: 'Праздничное событие', url: '/timeline'},
];

test('normalizeQuery lowercases, replaces ё and collapses spaces', () => {
    assert.equal(normalizeQuery('  Ёлочный   ПАТЧ '), 'елочный патч');
    assert.equal(normalizeQuery(null), '');
});

test('searchItems ranks title matches above summary and keywords and supports word order', () => {
    const results = searchItems(items, 'трекер');
    assert.equal(results[0].title, 'Трекер откровений');
    assert.equal(searchItems(items, 'круток').length, 1);
    assert.equal(searchItems(items, 'елочный патч')[0].title, 'Ёлочный патч');
    assert.equal(searchItems(items, '50/50')[0].title, 'Гайд по гаче');
    assert.equal(searchItems(items, '').length, 0);
    assert.equal(searchItems(items, 'несуществующий').length, 0);
    assert.equal(searchItems(items, 'персонаж', 1).length, 1);
});

test('groupResults orders groups and labels them', () => {
    const results = searchItems(items, 'гарант');
    const groups = groupResults(results);
    assert.deepEqual(groups.map(group => group.type), ['page', 'guide']);
    assert.equal(groups[0].label, 'Разделы');
    assert.equal(groups[1].label, 'Гайды');
    assert.equal(groupResults([{type: 'unknown', title: 'x'}])[0].type, 'page');
});
