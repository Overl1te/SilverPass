import { CONSENT_KEY, readAnalyticsConsent, saveAnalyticsConsent, stopAnalytics, trackPage } from './analytics';
export function initializeArchive(signal) {
const cookieNotice = document.querySelector('[data-cookie-notice]');
const cookieDialog = document.querySelector('[data-cookie-dialog]');
const cookieSettings = document.querySelectorAll('[data-cookie-open]');

if (cookieNotice && cookieDialog && cookieSettings.length) {
    const status = cookieDialog.querySelector('[data-analytics-status]');
    const refresh = () => {
        const consent = readAnalyticsConsent();
        cookieNotice.hidden = consent === 'accepted' || consent === 'declined';
        if (status) status.textContent = consent === 'accepted' ? 'Аналитика разрешена.' : 'Аналитика выключена.';
    };
    refresh();
    cookieSettings.forEach(button => {
        button.hidden = false;
        button.addEventListener('click', () => cookieDialog.showModal(), { signal });
    });
    document.querySelectorAll('[data-cookie-accept], [data-cookie-dismiss]').forEach(button => {
        button.addEventListener('click', () => {
            const accepted = button.hasAttribute('data-cookie-accept');
            saveAnalyticsConsent(accepted ? 'accepted' : 'declined');
            refresh();
            cookieNotice.hidden = true;
            if (cookieDialog.open) cookieDialog.close();
            if (accepted) trackPage();
            else stopAnalytics();
        }, { signal });
    });
    window.addEventListener('storage', event => {
        if (event.key !== CONSENT_KEY && event.key !== null) return;
        refresh();
        if (readAnalyticsConsent() === 'accepted') trackPage();
        else stopAnalytics();
    }, { signal });
}
trackPage();

const sidebarCollapse = document.querySelector('[data-sidebar-collapse]');
if (sidebarCollapse) {
    const setCompact = (compact) => {
        document.body.classList.toggle('sidebar-compact', compact);
        sidebarCollapse.setAttribute('aria-pressed', String(compact));
        const label = compact ? 'Развернуть боковую панель' : 'Свернуть боковую панель';
        sidebarCollapse.setAttribute('aria-label', label);
        sidebarCollapse.title = label;
        sidebarCollapse.firstElementChild.textContent = compact ? '›' : '‹';
    };
    try { setCompact(localStorage.getItem('silverpass-sidebar-compact') === 'true'); } catch { setCompact(false); }
    sidebarCollapse.addEventListener('click', () => {
        const compact = !document.body.classList.contains('sidebar-compact');
        setCompact(compact);
        try { localStorage.setItem('silverpass-sidebar-compact', String(compact)); } catch {}
    }, { signal });
}

const navigationToggle = document.querySelector('[data-nav-toggle]');

if (navigationToggle) {
    const sidebar = navigationToggle.closest('.site-sidebar');
    const setExpanded = (expanded) => navigationToggle.setAttribute('aria-expanded', String(expanded));
    sidebar.dataset.enhanced = '';
    navigationToggle.hidden = false;
    navigationToggle.addEventListener('click', () => setExpanded(navigationToggle.getAttribute('aria-expanded') === 'false'), { signal });
    sidebar.querySelector('.site-nav').addEventListener('click', (event) => {
        if (event.target.closest('a')) setExpanded(false);
    }, { signal });
    document.addEventListener('click', (event) => {
        if (!sidebar.contains(event.target)) setExpanded(false);
    }, { signal });
    sidebar.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && navigationToggle.offsetWidth && navigationToggle.getAttribute('aria-expanded') === 'true') {
            setExpanded(false);
            navigationToggle.focus();
        }
    }, { signal });
}

const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');

if ('IntersectionObserver' in window && !motionPreference.matches) {
    const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        }
    }, { threshold: 0.16 });

    document.querySelectorAll('[data-reveal]').forEach((element) => observer.observe(element));
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
}

}
