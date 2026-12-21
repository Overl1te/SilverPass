import test from 'node:test';
import assert from 'node:assert/strict';
import { addImageRows, imageTextFromTsv, parseImageText, validDate, validImageRow } from '../resources/js/tracker-image-data.js';

const aliases = {Cinderella:'Золушка', Rex:'Рекс'};
const row = {name:'Rex', date:'2026-12-19T20:41', rarity:5, page:0};
test('reads Cyrillic names and local date formats without guessing rarity', () => {
    const rows = parseImageText('Золушка 5★   19.12.2026 20:41:07\nRex\n2026/12/20 09:16', aliases);
    assert.deepEqual(rows.map(({name, date, rarity}) => [name,date,rarity]), [
        ['Cinderella','2026-12-19T20:41:07','5'], ['Rex','2026-12-20T09:16',''],
    ]);
});
test('invalid timestamp and unknown names cannot silently enter history', () => {
    const [x] = parseImageText('Unknown 30.02.2026 12:34', aliases);
    assert.equal(x.date, '');
    assert.equal(x.name, '');
    assert.equal(Boolean(validImageRow(x)), false);
    assert.equal(validDate('2026-02-30T12:34'), false);
    assert.throws(() => addImageRows([], [x], 'Мой', 'standard', () => 'a'));
});
test('separate OCR columns align by row and preserve x order', () => {
    const word = (x,y,t) => [5,1,1,1,1,1,x,y,20,10,90,t].join('\t');
    const text = imageTextFromTsv([word(400,10,'2026-12-19'),word(510,11,'20:41'),word(20,10,'Rex'),word(30,40,'Cinderella')].join('\n'));
    assert.equal(text, 'Rex 2026-12-19 20:41\nCinderella');
});
test('preserves twin pulls in one image, skips overlap and second import', () => {
    let id = 0; const uuid = () => String(++id);
    const rows = [row,row,{...row,page:1}];
    const added = addImageRows([], rows, 'Мой', 'standard', uuid);
    assert.equal(added.length, 2);
    assert.equal(addImageRows(added, rows, 'Мой', 'standard', uuid).length, 2);
    assert.equal(addImageRows(added, [row], 'Другой', 'standard', uuid).length, 3);
});
