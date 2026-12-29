import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeEntries, mergeImportedEntries, initialHistoryBanner, isHistoryDate, guaranteeProgress, describeHistory, luckStatistics, parseBackup, serializeBackup } from '../resources/js/tracker-data.js';

const first = {id:'record-1', name:'Hugin', account:'main', banner:'standard', rarity:5, date:'2026-12-12T12:30'};
const second = {id:'record-2', name:'Motive', account:'second', banner:'limited_weapon', rarity:4, date:'2026-12-12T13:30'};

test('backup round trip keeps data for different accounts', () => {
    assert.deepEqual(parseBackup(serializeBackup([first, second])), [first, second]);
});

test('restoring the same records preserves existing data without duplicates', () => {
    const existing = {...first, name:'Updated'};
    assert.deepEqual(mergeEntries([existing], parseBackup(serializeBackup([first, second]))), [existing, second]);
});

test('malformed, unsupported and duplicate backups are rejected', () => {
    assert.throws(() => parseBackup('{'));
    assert.throws(() => parseBackup(JSON.stringify({format:'silver-palace-history', version:2, entries:[]})));
    assert.throws(() => parseBackup(serializeBackup([first, first])));
    assert.throws(() => parseBackup(serializeBackup([{...first, rarity:9}])));
});

test('reimport separates standard motives without changing unrelated legacy records', () => {
    const legacy = {...first, id: 'game-motive', banner: 'standard'};
    const imported = {...legacy, banner: 'standard_weapon'};
    assert.deepEqual(mergeImportedEntries([legacy, first], [imported]), [imported, first]);
    assert.deepEqual(parseBackup(serializeBackup([imported])), [imported]);
});

const schedule = [{banner:'limited_character', name:'Cinderella', start:'2026-12-14', end:'2027-01-04'}];
const pull = (name, rarity, date, banner = 'limited_character') => ({name, rarity, date, banner});
test('limited guarantee ignores standard five stars and resets on the featured reward', () => {
    const rows = [pull('Cinderella', 5, '2026-12-15T10:00'), pull('Cynthia II', 5, '2026-12-15T10:01'), pull('Motive', 3, '2026-12-15T10:02')];
    assert.deepEqual(guaranteeProgress(rows, 'limited_character', schedule), {limit:100, status:'range', min:2, max:2});
});
test('standard banners reset on any five star and account for same-minute uncertainty', () => {
    const rows = [pull('Rex', 5, '2026-12-15T10:00', 'standard'), pull('Motive', 3, '2026-12-15T10:00', 'standard'), pull('Motive', 3, '2026-12-15T10:01', 'standard')];
    assert.deepEqual(guaranteeProgress(rows, 'standard'), {limit:80, status:'range', min:1, max:2});
});
test('incomplete history and unknown limited rewards never claim a precise guarantee', () => {
    assert.deepEqual(guaranteeProgress([pull('Motive', 3, '2026-12-15T10:00')], 'limited_character'), {limit:100, status:'lower-bound', min:1});
    const rows = [pull('Cinderella', 5, '2026-12-15T10:00'), pull('Unknown', 5, '2026-12-15T10:01'), pull('Motive', 3, '2026-12-15T10:02')];
    assert.deepEqual(guaranteeProgress(rows, 'limited_character', schedule), {limit:100, status:'range', min:1, max:2});
});
test('beginner guarantee is complete after the first five star', () => {
    assert.deepEqual(guaranteeProgress([pull('Rex', 5, '2026-12-15T10:00', 'beginner')], 'beginner'), {limit:50, status:'complete'});
});

test('new featured rewards are classified from their active schedule and never by name alone', () => {
    const events = [{banner:'limited_character', name:'New Character', start:'2027-02-01', end:'2027-02-21'}];
    const rows = [pull('New Character', 5, '2027-02-10T10:00'), pull('Motive', 3, '2027-02-10T10:01')];
    assert.deepEqual(guaranteeProgress(rows, 'limited_character', events), {limit:100, status:'range', min:1, max:1});
    assert.deepEqual(guaranteeProgress(rows, 'limited_character', []), {limit:100, status:'lower-bound', min:1});
    rows[0].date = '2027-02-01T10:00';
    assert.deepEqual(guaranteeProgress(rows, 'limited_character', events), {limit:100, status:'lower-bound', min:1});
});

test('a scheduled limited motive resets while a standard motive does not', () => {
    const events = [{banner:'limited_weapon', name:'New Motive', start:'2027-02-01', end:'2027-02-21'}];
    const rows = [pull('New Motive', 5, '2027-02-10T10:00', 'limited_weapon'), pull('The Chivalry Mystery', 5, '2027-02-10T10:01', 'limited_weapon')];
    assert.deepEqual(guaranteeProgress(rows, 'limited_weapon', events), {limit:80, status:'range', min:1, max:1});
});

test('history counts four stars since the previous four or five star', () => {
    const rows = [
        {...pull('Next 4', 4, '2026-12-15T10:04'), id:'e'},
        {...pull('Next 5', 5, '2026-12-15T10:03'), id:'d'},
        {...pull('First 4', 4, '2026-12-15T10:02'), id:'c'},
        {...pull('Common', 3, '2026-12-15T10:01'), id:'b'},
        {...pull('First 5', 5, '2026-12-15T10:00'), id:'a'},
    ];
    const details = describeHistory(rows.map(item => ({...item, banner:'standard'})));
    assert.deepEqual(details.get('a'), {number:1, interval:1});
    assert.deepEqual(details.get('c'), {number:3, interval:2});
    assert.deepEqual(details.get('d'), {number:4, interval:3});
    assert.deepEqual(details.get('e'), {number:5, interval:1});
});
test('history preserves the displayed order of pulls with the same timestamp', () => {
    const rows = [
        {...pull('Latest', 4, '2026-12-15T10:01'), id:'c'},
        {...pull('Common', 3, '2026-12-15T10:01'), id:'b'},
        {...pull('Earlier', 4, '2026-12-15T10:01'), id:'a'},
    ];
    const details = describeHistory(rows);
    assert.deepEqual(details.get('c'), {number:3, interval:2});
    assert.deepEqual(details.get('b'), {number:2, interval:null});
    assert.deepEqual(details.get('a'), {number:1, interval:1});
});

test('limited five-star guarantee continues after a standard five-star and resets after the featured reward', () => {
    const rows = Array.from({length: 85}, (_, i) => ({...pull('Motive', 3, '2026-12-15T10:00'), id:String(85-i)}));
    rows[85-44] = {...rows[85-44], name:'Cynthia II', rarity:5};
    rows[85-83] = {...rows[85-83], name:'Cinderella', rarity:5};
    rows[0] = {...rows[0], name:'Cynthia II', rarity:5};
    const details = describeHistory(rows, schedule);
    assert.equal(details.get('44').interval, 44);
    assert.equal(details.get('83').interval, 83);
    assert.equal(details.get('85').interval, 2);
});
test('a five-star with unknown featured status makes subsequent progress unknown until a confirmed reset', () => {
    const rows = [
        {...pull('Cinderella', 5, '2026-12-15T10:04'), id:'d'},
        {...pull('Cynthia II', 5, '2026-12-15T10:03'), id:'c'},
        {...pull('Unknown', 5, '2026-12-15T10:02'), id:'b'},
        {...pull('Motive', 3, '2026-12-15T10:01'), id:'a'},
    ];
    const details = describeHistory(rows, schedule);
    assert.equal(details.get('b').interval, 2);
    assert.equal(details.get('c').interval, '?');
    assert.equal(details.get('d').interval, '?');
});

test('a standard five star resets the four-star interval but not the featured guarantee', () => {
    const rows = Array.from({length:83}, (_, i) => ({...pull('Motive', 3, '2026-12-15T10:00'), id:String(83-i)}));
    rows[83-40] = {...rows[83-40], name:'Bentham', rarity:4};
    rows[83-44] = {...rows[83-44], name:'Cynthia II', rarity:5};
    rows[83-48] = {...rows[83-48], name:'Lorin', rarity:4};
    rows[0] = {...rows[0], name:'Cinderella', rarity:5};
    const details = describeHistory(rows, schedule);
    assert.equal(details.get('44').interval, 44);
    assert.equal(details.get('48').interval, 4);
    assert.equal(details.get('83').interval, 83);
});

test('luck statistics classify recognized 5-star and 4-star results independently', () => {
    const aliases = {'Cinderella':'Золушка', 'Cynthia II':'Синтия II', 'Bentham':'Бентам', 'Lorin':'Лорин'};
    const rows = [
        {...pull('Cinderella', 5, '2026-12-15T10:04'), id:'a'},
        {...pull('Cynthia II', 5, '2026-12-15T10:03'), id:'b'},
        {...pull('Bentham', 4, '2026-12-15T10:02'), id:'c'},
        {...pull('Lorin', 4, '2026-12-15T10:01'), id:'d'},
        {...pull('Unknown', 4, '2026-12-15T10:00'), id:'e'},
    ];
    const result = luckStatistics(rows, 'limited_character', schedule, aliases);
    assert.deepEqual(result.rarities[5], {count:2, average:2.5, rate:40, featured:1, standard:1, unknown:0});
    assert.deepEqual(result.rarities[4], {count:3, average:5/3, rate:60, featured:1, standard:1, unknown:1});
});
test('luck statistics do not guess future rate-ups or classify standard banners as 50/50', () => {
    const rows = [{...pull('Bentham', 4, '2027-02-05T10:01'), id:'a'}];
    assert.equal(luckStatistics(rows, 'limited_character', [], {'Bentham':'Бентам'}).rarities[4].unknown, 1);
    assert.equal(luckStatistics([{...rows[0], banner:'standard'}], 'standard').limited, false);
    assert.equal(luckStatistics([], 'standard').rarities[5].average, null);
});

test('precise timestamps determine the guarantee within a minute', () => {
    const rows = [pull('Rex', 5, '2026-12-15T10:00:12', 'standard'), pull('Motive', 3, '2026-12-15T10:00:15', 'standard'), pull('Motive', 3, '2026-12-15T10:00:08', 'standard')];
    assert.deepEqual(guaranteeProgress(rows, 'standard'), {limit:80, status:'range', min:1, max:1});
});
test('mixed precision does not invent an order within a minute', () => {
    const rows = [pull('Rex', 5, '2026-12-15T10:00', 'standard'), pull('Motive', 3, '2026-12-15T10:00:15', 'standard')];
    assert.deepEqual(guaranteeProgress(rows, 'standard'), {limit:80, status:'range', min:0, max:1});
});
test('reimport restores seconds without duplicating existing records', () => {
    const original = {...first, id: 'game-record'};
    const precise = {...original, date:'2026-12-12T12:30:42'};
    const merged = mergeImportedEntries([original], [precise]);
    assert.deepEqual(merged, [precise]);
    assert.deepEqual(parseBackup(serializeBackup(merged)), [precise]);
});

test('backup validation rejects impossible dates instead of silently shifting them', () => {
    for (const date of ['2026-02-30T12:00', '2026-12-25T24:00', '2026-12-25T12:00:60']) {
        assert.throws(() => parseBackup(serializeBackup([{...first, date}])));
    }
    assert.equal(isHistoryDate('2028-02-29T12:00:00'), true);
});

test('first view opens the populated banner belonging to the selected account', () => {
    assert.equal(initialHistoryBanner([first, second], 'main'), 'standard');
    assert.equal(initialHistoryBanner([first, second], 'second'), 'limited_weapon');
    assert.equal(initialHistoryBanner([first, second], 'missing'), 'limited_character');
});
