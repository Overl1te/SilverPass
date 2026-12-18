import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHistoryHar } from '../resources/js/tracker-har.js';

const entry = (pool, role = '123', token = 'abc.def') => ({
    request: {url: `https://pd-release-eu-gacha.silverpalacegame.com/gacha/redirect?world_id=978&role_id=${role}&pool_id=${pool}`},
    response: {content: {text: `var GACHA_ACCESS_TOKEN = "${token}";`}},
});
const har = (...entries) => JSON.stringify({log: {entries}});

test('extracts the latest token for each recorded banner', () => {
    assert.equal(parseHistoryHar(har(entry('2001'), entry('1001'), entry('2001', '123', 'new.token'))), '123|978|2001:new.token|1001:abc.def');
});

test('reads base64 encoded responses', () => {
    const captured = entry('2001');
    captured.response.content = {encoding: 'base64', text: btoa(captured.response.content.text)};
    assert.equal(parseHistoryHar(har(captured)), '123|978|2001:abc.def');
});

test('rejects malformed files, unrelated hosts and mixed accounts', () => {
    assert.throws(() => parseHistoryHar('{'), /HAR/);
    const unrelated = entry('2001'); unrelated.request.url = unrelated.request.url.replace('silverpalacegame.com', 'example.com');
    assert.throws(() => parseHistoryHar(har(unrelated)), /не найдены/);
    assert.throws(() => parseHistoryHar(har(entry('2001'), entry('1001', '456'))), /разные аккаунты/);
});
