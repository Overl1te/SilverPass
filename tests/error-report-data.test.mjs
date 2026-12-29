import test from 'node:test';
import assert from 'node:assert/strict';
import { buildErrorPayload, normalizeCoordinate, normalizeUrl, sanitizeText } from '../resources/js/error-report-data.js';
import { initializeErrorReporter } from '../resources/js/error-reporter.js';

function createFakeWindow(href = 'https://silverpass.site/tracker?token=secret#top') {
    const listeners = new Map();
    const window = {
        location: { href },
        document: { querySelector: (selector) => selector.includes('csrf') ? { content: 'csrf-token' } : null },
        addEventListener(type, listener, capture) {
            const entries = listeners.get(type) ?? [];
            entries.push({ listener, capture });
            listeners.set(type, entries);
        },
        removeEventListener(type, listener, capture) {
            listeners.set(type, (listeners.get(type) ?? []).filter((entry) => entry.listener !== listener || entry.capture !== capture));
        },
    };
    return {
        window,
        listeners,
        emit(type, event) {
            for (const entry of [...(listeners.get(type) ?? [])]) entry.listener(event);
        },
    };
}

test('buildErrorPayload normalizes, trims and truncates fields', () => {
    const payload = buildErrorPayload({
        kind: 'unhandledrejection',
        message: '  \u0000Boom\u0007  ',
        source: '/build/app.js',
        line: 42.4,
        column: -3,
        stack: 'Error: Boom\n    at app.js:42',
        url: 'https://silverpass.site/tracker?token=secret#top',
    });
    assert.deepEqual(payload, {
        kind: 'unhandledrejection',
        message: 'Boom',
        source: '/build/app.js',
        line: 42,
        column: null,
        stack: 'Error: Boom\n    at app.js:42',
        url: 'https://silverpass.site/tracker',
    });
    assert.equal(buildErrorPayload({ message: '   ' }), null);
    assert.equal(buildErrorPayload({ message: 'Hi', kind: 'weird' }).kind, 'error');
    assert.equal(buildErrorPayload({ message: 'x'.repeat(600) }).message.length, 500);
    assert.equal(buildErrorPayload({ message: 'x', line: 1e9 }).line, 1000000);
    assert.equal(normalizeCoordinate('12'), 12);
    assert.equal(normalizeCoordinate(Infinity), null);
    assert.equal(normalizeUrl('https://example.test/page?q=1#x'), 'https://example.test/page');
    assert.equal(sanitizeText(null, 10), '');
});

test('error reporter posts errors with csrf token and strips query strings', () => {
    const { window, emit } = createFakeWindow();
    const calls = [];
    const reporter = initializeErrorReporter({
        window,
        fetch: (url, init) => {
            calls.push({ url, init });
            return Promise.resolve({ ok: true });
        },
    });
    emit('error', { message: 'Uncaught Error: Boom', filename: '/build/app.js', lineno: 10, colno: 2, error: { message: 'Boom', stack: 'Error: Boom' } });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/client-errors');
    assert.equal(calls[0].init.method, 'POST');
    assert.equal(calls[0].init.keepalive, true);
    assert.equal(calls[0].init.headers['X-CSRF-TOKEN'], 'csrf-token');
    const payload = JSON.parse(calls[0].init.body);
    assert.equal(payload.kind, 'error');
    assert.equal(payload.message, 'Boom');
    assert.equal(payload.source, '/build/app.js');
    assert.equal(payload.line, 10);
    assert.equal(payload.column, 2);
    assert.equal(payload.url, 'https://silverpass.site/tracker');
    assert.equal(initializeErrorReporter({ window }), reporter);
});

test('error reporter deduplicates, reports rejections and resources, and caps page reports', () => {
    const { window, emit } = createFakeWindow('https://silverpass.site/');
    const calls = [];
    let clock = 1000;
    initializeErrorReporter({
        window,
        now: () => clock,
        fetch: (url, init) => {
            calls.push({ url, init });
            return Promise.resolve({ ok: true });
        },
    });

    emit('error', { message: 'Same', filename: '/app.js', lineno: 1 });
    emit('error', { message: 'Same', filename: '/app.js', lineno: 1 });
    assert.equal(calls.length, 1);

    clock += 20000;
    emit('error', { message: 'Same', filename: '/app.js', lineno: 1 });
    assert.equal(calls.length, 2);

    emit('unhandledrejection', { reason: new Error('Rejected') });
    assert.equal(calls.length, 3);
    assert.equal(JSON.parse(calls[2].init.body).kind, 'unhandledrejection');
    assert.equal(JSON.parse(calls[2].init.body).message, 'Rejected');

    emit('error', { target: { tagName: 'IMG', src: '/images/missing.webp' } });
    assert.equal(calls.length, 4);
    const resource = JSON.parse(calls[3].init.body);
    assert.equal(resource.kind, 'resource');
    assert.equal(resource.source, '/images/missing.webp');

    emit('error', { target: { tagName: 'DIV' } });
    assert.equal(calls.length, 4);

    for (let index = 0; index < 10; index += 1) {
        emit('error', { message: `Unique ${index}`, filename: '/app.js', lineno: index + 1 });
    }
    assert.equal(calls.length, 8);
});

test('destroy removes listeners and allows a fresh reporter', () => {
    const { window, listeners, emit } = createFakeWindow();
    const calls = [];
    const reporter = initializeErrorReporter({
        window,
        fetch: (url, init) => {
            calls.push({ url, init });
            return Promise.resolve({ ok: true });
        },
    });
    assert.equal(listeners.get('error').length, 1);
    assert.equal(listeners.get('unhandledrejection').length, 1);

    reporter.destroy();
    assert.equal(listeners.get('error').length, 0);
    assert.equal(listeners.get('unhandledrejection').length, 0);
    emit('error', { message: 'After destroy' });
    assert.equal(calls.length, 0);

    initializeErrorReporter({
        window,
        fetch: (url, init) => {
            calls.push({ url, init });
            return Promise.resolve({ ok: true });
        },
    });
    emit('error', { message: 'Fresh' });
    assert.equal(calls.length, 1);
});
