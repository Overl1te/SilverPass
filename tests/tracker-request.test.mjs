import test from 'node:test';
import assert from 'node:assert/strict';
import { createHistoryPageFetcher, fetchHistoryPage, validateHistoryPage } from '../resources/js/tracker-request.js';

test('paces successive pages and retries across the whole import', async () => {
    const events = []; let calls = 0;
    const fetchPage = createHistoryPageFetcher({
        fetchPage: async () => {
            events.push('request');
            return ++calls === 2
                ? {ok: false, json: async () => ({retryable: true})}
                : {ok: true, json: async () => ({records: []})};
        },
        wait: async delay => events.push(delay),
    });
    await fetchPage('/page', {});
    await fetchPage('/page', {});
    assert.deepEqual(events, ['request', 1000, 'request', 1000, 1000, 'request']);
});

test('retries transient failures before returning a successful page', async () => {
    let calls = 0; const delays = [];
    const result = await fetchHistoryPage('/page', {}, {
        fetchPage: async () => ++calls === 1 ? {ok: false, json: async () => ({retryable: true})} : {ok: true, json: async () => ({records: []})},
        wait: async delay => delays.push(delay),
    });
    assert.deepEqual(result, {records: []});
    assert.equal(calls, 2);
    assert.deepEqual(delays, [1000]);
});

test('does not retry authorization errors', async () => {
    let calls = 0;
    await assert.rejects(fetchHistoryPage('/page', {}, {fetchPage: async () => { calls++; return {ok: false, json: async () => ({message: 'access denied'})}; }, wait: async () => {}}), /access denied/);
    assert.equal(calls, 1);
});

test('stops after three network failures', async () => {
    let calls = 0;
    await assert.rejects(fetchHistoryPage('/page', {}, {fetchPage: async () => { calls++; throw new Error('offline'); }, wait: async () => {}}), /связаться с сайтом/);
    assert.equal(calls, 3);
});

test('retries temporary non-JSON upstream responses but not permanent errors', async () => {
    let calls = 0;
    const wait = async () => {};
    const response = await fetchHistoryPage('/page', {}, {
        fetchPage: async () => ++calls === 1
            ? {ok: false, status: 503, json: async () => { throw new Error('html'); }}
            : {ok: true, json: async () => ({records: []})},
        wait,
    });
    assert.equal(calls, 2);
    assert.deepEqual(response, {records: []});
    calls = 0;
    await assert.rejects(fetchHistoryPage('/page', {}, {
        fetchPage: async () => { calls++; return {ok: false, status: 429, json: async () => { throw new Error('html'); }}; }, wait,
    }), /неизвестного формата/);
    assert.equal(calls, 1);
});

const gameRow = {item_name: 'Cinderella', level: 4, date: '2026-12-25 12:00:00'};

test('page validation rejects repeating cursors before records are accepted', () => {
    const seen = new Set(['123']);
    assert.throws(() => validateHistoryPage({records: [gameRow], next_cursor: '123'}, seen, 1), /следующей странице/);
    assert.equal(seen.size, 1);
    assert.deepEqual(validateHistoryPage({records: [gameRow, gameRow], next_cursor: '456'}, seen, 1), {
        cursor: '456', rows: Array.from({length: 2}, () => ({name: 'Cinderella', level: '4', rarity: 5, rawDate: gameRow.date, date: '2026-12-25T12:00:00'})),
    });
});

test('rejects invalid rows atomically and prevents oversized histories', () => {
    for (const invalid of [{...gameRow, level: '__proto__'}, {...gameRow, date: '2026-02-30 12:00:00'}, {...gameRow, item_name: ''}, null]) {
        assert.throws(() => validateHistoryPage({records: [gameRow, invalid], next_cursor: ''}, new Set(), 0), /распознать запись/);
    }
    assert.throws(() => validateHistoryPage({records: [gameRow, gameRow], next_cursor: ''}, new Set(), 99999), /слишком большая/);
});
