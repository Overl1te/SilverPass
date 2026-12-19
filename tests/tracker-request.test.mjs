import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchHistoryPage } from '../resources/js/tracker-request.js';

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
