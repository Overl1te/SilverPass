import { buildErrorPayload } from './error-report-data.js';

const MAX_REPORTS_PER_PAGE = 8;
const DEDUPE_WINDOW_MS = 10000;

export function initializeErrorReporter(options = {}) {
    const targetWindow = options.window ?? (typeof window !== 'undefined' ? window : null);
    if (!targetWindow) return null;
    if (targetWindow.__silverpassErrorReporter) return targetWindow.__silverpassErrorReporter;
    const endpoint = options.endpoint ?? '/client-errors';
    const fetchImpl = options.fetch ?? targetWindow.fetch?.bind(targetWindow) ?? fetch;
    const now = options.now ?? (() => Date.now());
    const csrfToken = options.csrfToken ?? targetWindow.document?.querySelector?.('meta[name="csrf-token"]')?.content ?? '';
    const seen = new Map();
    let sent = 0;
    const send = (payload) => {
        if (!payload || sent >= MAX_REPORTS_PER_PAGE) return false;
        const key = `${payload.kind}:${payload.message}:${payload.source}:${payload.line}`;
        const timestamp = now();
        if (seen.has(key) && timestamp - seen.get(key) < DEDUPE_WINDOW_MS) return false;
        seen.set(key, timestamp);
        sent += 1;
        try {
            fetchImpl(endpoint, {
                method: 'POST',
                keepalive: true,
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    ...(csrfToken ? { 'X-CSRF-TOKEN': csrfToken } : {}),
                },
                body: JSON.stringify(payload),
            })?.catch?.(() => {});
        } catch {
            return false;
        }
        return true;
    };
    const onError = (event) => {
        const target = event?.target;
        if (target && target !== targetWindow && target.tagName) {
            const tag = String(target.tagName).toLowerCase();
            if (['img', 'script', 'link'].includes(tag)) {
                send(buildErrorPayload({
                    kind: 'resource',
                    message: `Failed to load ${tag}`,
                    source: target.currentSrc || target.src || target.href || '',
                    url: targetWindow.location?.href || '',
                }));
            }
            return;
        }
        send(buildErrorPayload({
            kind: 'error',
            message: event?.error?.message || event?.message || 'Unknown error',
            source: event?.filename || '',
            line: event?.lineno,
            column: event?.colno,
            stack: event?.error?.stack || '',
            url: targetWindow.location?.href || '',
        }));
    };
    const onRejection = (event) => {
        const reason = event?.reason;
        send(buildErrorPayload({
            kind: 'unhandledrejection',
            message: reason?.message || String(reason || 'Unhandled rejection'),
            stack: reason?.stack || '',
            url: targetWindow.location?.href || '',
        }));
    };
    targetWindow.addEventListener('error', onError, true);
    targetWindow.addEventListener('unhandledrejection', onRejection);
    const reporter = {
        send,
        destroy() {
            targetWindow.removeEventListener('error', onError, true);
            targetWindow.removeEventListener('unhandledrejection', onRejection);
            if (targetWindow.__silverpassErrorReporter === reporter) delete targetWindow.__silverpassErrorReporter;
        },
    };
    targetWindow.__silverpassErrorReporter = reporter;
    return reporter;
}
