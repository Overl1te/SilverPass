const KIND_VALUES = ['error', 'unhandledrejection', 'resource'];
const LIMITS = { message: 500, source: 500, stack: 4000, url: 1000 };

export function sanitizeText(value, limit) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]+/g, '').trim().slice(0, limit);
}

export function normalizeUrl(value, limit = LIMITS.url) {
    const clean = sanitizeText(value, 2000);
    if (!clean) return '';
    return clean.replace(/[?#].*$/, '').slice(0, limit);
}

export function normalizeCoordinate(value) {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) return null;
    return Math.min(Math.round(number), 1000000);
}

export function buildErrorPayload(input = {}) {
    const message = sanitizeText(input.message, LIMITS.message);
    if (!message) return null;
    return {
        kind: KIND_VALUES.includes(input.kind) ? input.kind : 'error',
        message,
        source: sanitizeText(input.source, LIMITS.source),
        line: normalizeCoordinate(input.line),
        column: normalizeCoordinate(input.column),
        stack: sanitizeText(input.stack, LIMITS.stack),
        url: normalizeUrl(input.url, LIMITS.url),
    };
}
