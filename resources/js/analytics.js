const COUNTER_ID = 116295729;
export const CONSENT_KEY = 'silverpass-analytics-consent-v1';
const TAG_URL = 'https://mc.yandex.ru/metrika/tag.js?id=' + COUNTER_ID;

let initialized = false;
let lastPage = '';
let script;
let optedOut = false;

export function readAnalyticsConsent() {
    try { return localStorage.getItem(CONSENT_KEY); } catch { return null; }
}

export function saveAnalyticsConsent(value) {
    optedOut = value !== 'accepted';
    try { localStorage.setItem(CONSENT_KEY, value); } catch {}
    return readAnalyticsConsent() === value;
}

function safeUrl(value, external = false) {
    try {
        const url = new URL(value);
        if (!['https:', 'http:'].includes(url.protocol)) return '';
        if (url.origin !== location.origin) return external ? url.origin + '/' : '';
        return url.origin + url.pathname;
    } catch { return ''; }
}

function allowed() {
    return !optedOut && readAnalyticsConsent() === 'accepted'
        && navigator.globalPrivacyControl !== true
        && ['silverpass.site', 'www.silverpass.site'].includes(location.hostname)
        && /^\/(?:$|tracker\/import$|guides$|promocodes$|tier-list$|calculator$|map$|timeline$|banner-schedule$|database\/(?:characters|motives|agnisias|insights)$|library\/(?:guide|character|motive|agnisia|insight|promo)\/[a-z0-9-]+$)/.test(location.pathname);
}

export function trackPage() {
    if (!allowed()) return;
    const url = safeUrl(location.href);
    if (!url || lastPage === url) return;
    try {
        if (!initialized) {
            window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
            window.ym.l = Date.now();
            window.ym(COUNTER_ID, 'init', {
                defer: true, webvisor: false, clickmap: false, trackLinks: false,
                trackHash: false, accurateTrackBounce: true, url, referrer: safeUrl(document.referrer, true),
            });
            script = document.createElement('script');
            script.async = true;
            script.referrerPolicy = 'no-referrer';
            script.src = TAG_URL;
            document.head.append(script);
            initialized = true;
        }
        window.ym(COUNTER_ID, 'hit', url, {referrer: lastPage || safeUrl(document.referrer, true), title: document.title});
        lastPage = url;
    } catch {}
}

export function trackImportSuccess() {
    if (!allowed() || !initialized || typeof window.ym !== 'function') return;
    try { window.ym(COUNTER_ID, 'reachGoal', 'import_success'); } catch {}
}

export function stopAnalytics() {
    if (initialized) {
        try { window.ym(COUNTER_ID, 'destruct'); } catch {}
        script?.remove();
    }
    try {
        const names = document.cookie.split(';').map(value => value.split('=')[0].trim()).filter(name => /^_ym_/.test(name));
        names.forEach(name => {
            document.cookie = name + '=; Max-Age=0; Path=/';
            document.cookie = name + '=; Max-Age=0; Path=/; Domain=.silverpass.site';
        });
    } catch {}
    if (initialized && readAnalyticsConsent() !== 'accepted') location.reload();
}
