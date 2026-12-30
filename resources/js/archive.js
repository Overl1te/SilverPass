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

const sidebar = document.querySelector('.site-sidebar');
const navigationToggle = document.querySelector('[data-nav-toggle]');
const sidebarBackdrop = document.querySelector('[data-sidebar-backdrop]');

if (sidebar && navigationToggle) {
    const body = document.body;
    const mobileViewport = matchMedia('(max-width: 900px)');
    const dragThreshold = 8;
    let swipe = null;
    let suppressClickUntil = 0;

    const isOpen = () => body.classList.contains('sidebar-open');
    const drawerWidth = () => sidebar.getBoundingClientRect().width || Math.min(300, innerWidth - 56);
    const setToggleState = (open) => {
        navigationToggle.setAttribute('aria-expanded', String(open));
        const label = open ? 'Закрыть меню' : 'Открыть меню';
        navigationToggle.setAttribute('aria-label', label);
        navigationToggle.title = label;
    };

    const clearDragStyles = () => {
        sidebar.style.removeProperty('transform');
        navigationToggle.style.removeProperty('transform');
        sidebarBackdrop?.style.removeProperty('opacity');
        navigationToggle.classList.remove('is-pulled');
        body.classList.remove('sidebar-dragging');
    };

    const setOpen = (open, { focusToggle = false } = {}) => {
        swipe = null;
        clearDragStyles();
        if (open) sidebar.scrollTop = 0;
        body.classList.toggle('sidebar-open', open);
        setToggleState(open);
        if (!open && focusToggle) navigationToggle.focus({ preventScroll: true });
    };

    const applyDrag = (progress) => {
        const width = swipe.width;
        const clamped = Math.min(1, Math.max(0, progress));
        sidebar.style.transform = `translateX(${-(1 - clamped) * width}px)`;
        navigationToggle.style.transform = `translateX(${clamped * width}px)`;
        if (sidebarBackdrop) sidebarBackdrop.style.opacity = String(clamped);
        navigationToggle.classList.toggle('is-pulled', clamped > .5);
    };

    const finishDrag = (open) => {
        clearDragStyles();
        if (open) sidebar.scrollTop = 0;
        body.classList.toggle('sidebar-open', open);
        setToggleState(open);
        swipe = null;
    };

    const startSwipe = (event, mode) => {
        swipe = {
            mode,
            pointerId: event.pointerId,
            pointerType: event.pointerType,
            startX: event.clientX,
            startY: event.clientY,
            lastX: event.clientX,
            lastTime: performance.now(),
            velocity: 0,
            active: false,
            width: drawerWidth(),
            originOpen: isOpen(),
        };
    };

    const interactiveSelector = 'a, button, input, select, textarea, summary, label, [role="slider"], [role="button"], [contenteditable="true"]';

    const onPointerDown = (event) => {
        suppressClickUntil = 0;
        if (!mobileViewport.matches || swipe || !event.isPrimary) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if (isOpen()) {
            if (event.target.closest?.('.site-sidebar') && !event.target.closest?.('.sidebar-toggle')) startSwipe(event, 'close');
            return;
        }
        if (event.target.closest?.(interactiveSelector) || event.target.closest?.('.timeline-scroll')) return;
        const swipeZone = document.querySelector('#interactive-map') ? 30 : innerWidth / 2;
        if (event.clientX <= swipeZone) {
            startSwipe(event, 'open');
            event.stopPropagation();
        }
    };

    const onTouchMove = (event) => {
        if (!swipe || swipe.pointerType !== 'touch') return;
        if (swipe.active) {
            event.preventDefault();
            return;
        }
        const touch = event.touches[0];
        if (!touch) return;
        const dx = touch.clientX - swipe.startX;
        const dy = touch.clientY - swipe.startY;
        if (Math.abs(dx) > 4 && Math.abs(dx) > Math.abs(dy) * 1.1
            && ((swipe.mode === 'open' && dx > 0) || (swipe.mode === 'close' && dx < 0))) {
            event.preventDefault();
        }
    };

    const onPointerMove = (event) => {
        if (!swipe || swipe.pointerId !== event.pointerId) return;
        const dx = event.clientX - swipe.startX;
        const dy = event.clientY - swipe.startY;
        if (!swipe.active) {
            const horizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
            if (swipe.mode === 'open' && dx > dragThreshold && horizontal) {
                swipe.active = true;
                body.classList.add('sidebar-dragging');
            } else if (swipe.mode === 'close' && dx < -dragThreshold && horizontal) {
                swipe.active = true;
                body.classList.add('sidebar-dragging');
            } else if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.1) {
                swipe = null;
                return;
            } else if ((swipe.mode === 'open' && dx < -10) || (swipe.mode === 'close' && dx > 10)) {
                swipe = null;
                return;
            }
        }
        if (!swipe.active) return;
        event.preventDefault();
        event.stopPropagation();
        const now = performance.now();
        const elapsed = now - swipe.lastTime;
        if (elapsed > 0) swipe.velocity = (event.clientX - swipe.lastX) / elapsed;
        swipe.lastX = event.clientX;
        swipe.lastTime = now;
        const progress = swipe.mode === 'open'
            ? (event.clientX - swipe.startX) / swipe.width
            : 1 + (event.clientX - swipe.startX) / swipe.width;
        applyDrag(progress);
    };

    const onPointerUp = (event) => {
        if (!swipe || swipe.pointerId !== event.pointerId) return;
        const state = swipe;
        swipe = null;
        if (!state.active) return;
        event.preventDefault();
        event.stopPropagation();
        suppressClickUntil = performance.now() + 350;
        const progress = state.mode === 'open'
            ? (event.clientX - state.startX) / state.width
            : 1 + (event.clientX - state.startX) / state.width;
        const open = state.mode === 'open'
            ? (progress >= .3 || state.velocity > .35)
            : !(progress <= .7 || state.velocity < -.35);
        finishDrag(open);
    };

    const onPointerCancel = (event) => {
        if (!swipe || swipe.pointerId !== event.pointerId) return;
        const state = swipe;
        swipe = null;
        if (state.active) {
            suppressClickUntil = performance.now() + 350;
            finishDrag(state.originOpen);
        }
    };

    const onViewportChange = () => {
        if (mobileViewport.matches) return;
        if (isOpen() || swipe) setOpen(false);
        clearDragStyles();
        swipe = null;
    };

    body.classList.add('sidebar-enhanced');
    navigationToggle.hidden = false;
    setOpen(false);

    navigationToggle.addEventListener('click', () => setOpen(!isOpen()), { signal });
    sidebarBackdrop?.addEventListener('click', () => { if (isOpen()) setOpen(false); }, { signal });
    // Chromium can target HTML rather than the backdrop at the edge of a touch viewport.
    // Check the actual hit point while the drawer is open, including those retargeted taps.
    let backdropTouch = null;
    const hitsBackdrop = (event) => sidebarBackdrop && (
        sidebarBackdrop.contains(event.target) ||
        (event.target === document.documentElement && document.elementFromPoint(event.clientX, event.clientY) === sidebarBackdrop)
    );
    document.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'touch' && event.isPrimary && isOpen() && hitsBackdrop(event)) {
            backdropTouch = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }
    }, { capture: true, signal });
    document.addEventListener('pointercancel', (event) => {
        if (backdropTouch?.id === event.pointerId) backdropTouch = null;
    }, { capture: true, signal });
    document.addEventListener('pointerup', (event) => {
        if (backdropTouch?.id !== event.pointerId) return;
        const touch = backdropTouch;
        backdropTouch = null;
        if (!isOpen() || !hitsBackdrop(event)) return;
        if (Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > dragThreshold) return;
        event.preventDefault();
        suppressClickUntil = performance.now() + 350;
        setOpen(false);
    }, { capture: true, signal });
    sidebar.addEventListener('click', (event) => {
        if (isOpen() && event.target.closest('a[href], [data-global-search-open]')) setOpen(false);
    }, { signal });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && isOpen()) setOpen(false, { focusToggle: true });
    }, { signal });
    document.addEventListener('click', (event) => {
        if (performance.now() < suppressClickUntil) {
            event.preventDefault();
            event.stopPropagation();
            suppressClickUntil = 0;
        }
    }, { capture: true, signal });
    document.addEventListener('pointerdown', onPointerDown, { capture: true, signal });
    document.addEventListener('touchmove', onTouchMove, { capture: true, passive: false, signal });
    document.addEventListener('pointermove', onPointerMove, { capture: true, passive: false, signal });
    document.addEventListener('pointerup', onPointerUp, { capture: true, signal });
    document.addEventListener('pointercancel', onPointerCancel, { capture: true, signal });
    mobileViewport.addEventListener('change', onViewportChange);
    signal.addEventListener('abort', () => mobileViewport.removeEventListener('change', onViewportChange), { once: true });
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
