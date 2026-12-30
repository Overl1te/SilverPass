import { test, expect, devices } from '@playwright/test';

test.use({ ...devices['Pixel 7'] });

async function touchSwipe(client, page, fromX, toX, y, steps = 8) {
    const touch = (type, x) => client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    });
    await touch('touchStart', fromX);
    for (let step = 1; step <= steps; step += 1) {
        await touch('touchMove', fromX + (toX - fromX) * step / steps);
        await page.waitForTimeout(16);
    }
    await touch('touchEnd', toX);
}

test.describe('Mobile SilverPass', () => {

    test('mobile navigation slides from the left with swipe, button and backdrop controls', async ({ page, context }) => {
        await page.goto('/calculator');
        const dismiss = page.locator('[data-cookie-notice]').getByRole('button', { name: 'Только необходимые' });
        if (await dismiss.isVisible().catch(() => false)) await dismiss.tap();
        const toggle = page.locator('[data-nav-toggle]');
        const sidebar = page.locator('.site-sidebar');
        const backdrop = page.locator('[data-sidebar-backdrop]');
        await expect(toggle).toBeVisible();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(sidebar).not.toBeInViewport();
        expect(await page.locator('main').evaluate((element) => element.getBoundingClientRect().top)).toBeLessThan(5);
        expect(await sidebar.evaluate((element) => getComputedStyle(element).transitionDuration)).toContain('0.34s');

        const client = await context.newCDPSession(page);
        await touchSwipe(client, page, 170, 330, 300);
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect.poll(async () => (await sidebar.boundingBox()).x).toBeGreaterThanOrEqual(-1);
        await expect(backdrop).toBeVisible();

        await touchSwipe(client, page, 260, 70, 380);
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect.poll(async () => {
            const box = await sidebar.boundingBox();
            return box.x + box.width;
        }).toBeLessThanOrEqual(1);

        await toggle.tap();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect.poll(async () => (await sidebar.boundingBox()).x).toBeGreaterThanOrEqual(-1);
        await page.locator('.site-nav a', { hasText: 'Настройки' }).tap();
        await expect(page).toHaveURL(/\/settings$/);
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect.poll(async () => {
            const box = await sidebar.boundingBox();
            return box.x + box.width;
        }).toBeLessThanOrEqual(1);

        await toggle.tap();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect.poll(async () => (await sidebar.boundingBox()).x).toBeGreaterThanOrEqual(-1);
        await backdrop.tap({ position: { x: 380, y: 380 } });
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });

    test('map keeps a small left menu button and uses the full mobile viewport', async ({ page, context }) => {
        await page.setViewportSize({ width: 320, height: 740 });
        await page.goto('/map');
        const dismiss = page.locator('[data-cookie-notice]').getByRole('button', { name: 'Только необходимые' });
        if (await dismiss.isVisible().catch(() => false)) await dismiss.tap();
        await expect(page.locator('[data-map-progress]')).toHaveText(/Найдено/);
        await expect(page.locator('.map-marker').first()).toBeAttached();
        const toggle = page.locator('[data-nav-toggle]');
        const panelToggle = page.locator('[data-map-panel-toggle]');
        const sidebar = page.locator('.site-sidebar');
        await expect(toggle).toBeVisible();
        const [toggleBox, panelBox, mapBox] = await Promise.all([
            toggle.boundingBox(),
            panelToggle.boundingBox(),
            page.locator('.map-viewport').boundingBox(),
        ]);
        expect(toggleBox.x).toBe(0);
        expect(toggleBox.x + toggleBox.width).toBeLessThanOrEqual(64);
        expect(panelBox.y).toBeGreaterThanOrEqual(toggleBox.y + toggleBox.height);
        expect(mapBox.y).toBe(0);
        expect(mapBox.height).toBeGreaterThanOrEqual(700);

        const filterPanel = page.locator('#map-filter-panel');
        const filterBackdrop = page.locator('[data-map-panel-backdrop]');
        await expect(filterPanel).not.toHaveClass(/is-open/);
        expect(await filterPanel.evaluate((element) => getComputedStyle(element).transitionDuration)).toContain('0.34s');
        await panelToggle.tap();
        await expect(filterPanel).toHaveClass(/is-open/);
        await expect.poll(async () => {
            const box = await filterPanel.boundingBox();
            return Math.round(box.x + box.width);
        }).toBe(320);
        await expect.poll(() => filterBackdrop.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
        const filterBox = await filterPanel.boundingBox();
        expect(filterBox.x).toBeGreaterThan(0);
        expect(filterBox.y).toBe(0);
        expect(filterBox.height).toBeGreaterThanOrEqual(730);
        await page.locator('[data-map-panel-close]').tap();
        await expect(filterPanel).not.toHaveClass(/is-open/);
        await expect.poll(async () => {
            const box = await filterPanel.boundingBox();
            return Math.round(box.x);
        }).toBeGreaterThanOrEqual(320);
        await expect.poll(() => filterBackdrop.evaluate((element) => getComputedStyle(element).visibility)).toBe('hidden');

        await toggle.tap();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect.poll(async () => (await sidebar.boundingBox()).x).toBeGreaterThanOrEqual(-1);
        await page.locator('[data-sidebar-backdrop]').tap({ position: { x: 315, y: 380 } });
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(panelToggle).toBeVisible();
        await expect.poll(async () => {
            const box = await sidebar.boundingBox();
            return box.x + box.width;
        }).toBeLessThanOrEqual(1);

        const client = await context.newCDPSession(page);
        const swipeY = await page.evaluate(() => {
            const markers = [...document.querySelectorAll('.map-marker')].map((marker) => marker.getBoundingClientRect());
            for (let y = 140; y < 700; y += 10) {
                const element = document.elementFromPoint(20, y);
                if (!element || element.closest('button, a, input, label, summary')) continue;
                const nearMarker = markers.some((rect) => 20 >= rect.left - 14 && 20 <= rect.right + 14 && y >= rect.top - 14 && y <= rect.bottom + 14);
                if (!nearMarker) return y;
            }
            return 400;
        });
        await touchSwipe(client, page, 20, 160, swipeY);
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect.poll(async () => (await sidebar.boundingBox()).x).toBeGreaterThanOrEqual(-1);
        await page.locator('[data-sidebar-backdrop]').tap({ position: { x: 315, y: 380 } });
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect.poll(async () => {
            const box = await sidebar.boundingBox();
            return box.x + box.width;
        }).toBeLessThanOrEqual(1);
        await touchSwipe(client, page, 50, 200, swipeY);
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });

    test('the original event calendar fills narrow screens and can be panned in both directions', async ({ page, context }) => {
        await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
        await page.setViewportSize({ width: 320, height: 740 });
        await page.goto('/timeline');
        const dismiss = page.locator('[data-cookie-notice]').getByRole('button', { name: 'Только необходимые' });
        if (await dismiss.isVisible().catch(() => false)) await dismiss.tap();

        const scroller = page.locator('.timeline-scroll');
        const today = page.getByRole('button', { name: 'Сегодня', exact: true });
        const toggle = page.locator('[data-nav-toggle]');
        await expect(scroller).toBeVisible();
        await expect(page.locator('.site-footer')).toBeHidden();
        await expect(page.locator('.timeline-chart')).toHaveCount(1);
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');

        for (const width of [320, 390, 820]) {
            await page.setViewportSize({ width, height: 740 });
            await expect.poll(async () => Math.round((await scroller.boundingBox()).width)).toBe(width);
            const box = await scroller.boundingBox();
            expect(box.height).toBeGreaterThan(400);
            expect(box.y + box.height).toBeLessThanOrEqual(741);
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
            expect((await today.boundingBox()).height).toBeGreaterThanOrEqual(44);
            const day = await page.locator('.timeline-day').first().boundingBox();
            const row = await page.locator('.timeline-track').first().boundingBox();
            if (width <= 640) {
                expect(Math.floor(box.width / day.width)).toBeGreaterThanOrEqual(width === 320 ? 11 : 13);
                expect(row.height).toBe(28);
                const rowSpacing = await page.locator('.timeline-track').nth(1).evaluate(element => element.offsetTop - element.previousElementSibling.offsetTop);
                expect(rowSpacing).toBe(32);
                // The user's actual concern is information density, not only smaller CSS values.
                expect(Math.floor((box.height - 40) / rowSpacing)).toBeGreaterThanOrEqual(17);
                expect(box.height).toBeGreaterThanOrEqual(600);
                expect((await page.locator('.timeline-controls').boundingBox()).height).toBeLessThanOrEqual(48);
                await expect(page.locator('.timeline-time-short')).toBeVisible();
            } else {
                expect(day.width).toBe(44);
                expect(row.height).toBe(44);
                await expect(page.locator('.timeline-time-long')).toBeVisible();
            }
        }

        // A short phone viewport still has enough space to scroll the compact rows.
        await page.setViewportSize({ width: 320, height: 520 });
        const localTime = page.getByRole('checkbox', { name: 'Показывать по местному времени' });
        await localTime.uncheck();
        await expect(page.locator('.timeline-time-zone')).toHaveText('(UTC+8)');
        await localTime.check();
        await today.tap();
        const getScroll = () => scroller.evaluate(element => ({ left: element.scrollLeft, top: element.scrollTop }));
        const initial = await getScroll();
        const client = await context.newCDPSession(page);
        const box = await scroller.boundingBox();
        await touchSwipe(client, page, 78, 250, box.y + 48);
        await expect.poll(async () => (await getScroll()).left).toBeLessThan(initial.left - 20);
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');

        const beforeVertical = await getScroll();
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: box.y + 320, id: 1 }] });
        for (let step = 1; step <= 8; step += 1) {
            await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 180, y: box.y + 320 - step * 26, id: 1 }] });
            await page.waitForTimeout(16);
        }
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await expect.poll(async () => (await getScroll()).top).toBeGreaterThan(beforeVertical.top + 20);
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');

        // A tap during a Chromium touch fling stops native momentum rather than clicking.
        // Confirm that both axes have settled before testing a separate menu tap.
        let previous = await getScroll();
        let stable = 0;
        await expect.poll(async () => {
            const position = await getScroll();
            stable = Math.abs(position.top - previous.top) < 1 && Math.abs(position.left - previous.left) < 1 ? stable + 1 : 0;
            previous = position;
            return stable;
        }, { intervals: [100], timeout: 5000 }).toBeGreaterThanOrEqual(4);
        await expect(toggle).toBeInViewport();
        await toggle.tap();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await toggle.tap();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });

    test('navigation, exact stat controls and collection stay usable on a narrow touch viewport', async ({ page, context }) => {
        await page.goto('/database/characters');
        const menu = page.locator('[data-nav-toggle]');
        await expect(menu).toBeVisible();
        await menu.tap();
        await expect(menu).toHaveAttribute('aria-expanded', 'true');
        await menu.tap();
        await expect(menu).toHaveAttribute('aria-expanded', 'false');

        const card = page.locator('[data-collection-slug="detective"]');
        await expect(card).toBeVisible();
        await card.tap();
        const dialog = page.locator('.case-dialog[open]');
        await expect(dialog).toBeVisible();
        await expect(dialog.locator('.case-file')).toHaveCSS('background-image', 'none');
        const slider = dialog.locator('#character-level');
        await expect(slider).toHaveAttribute('aria-valuetext', '10 уровень');
        await slider.press('ArrowRight');
        await expect(slider).toHaveAttribute('aria-valuetext', '20 уровень');
        await dialog.getByRole('button', { name: 'После повышения' }).tap();
        await expect(dialog.locator('[data-stat="health"] strong')).toHaveText(/1[\s\u00a0]648/);
        const bounds = await slider.boundingBox();
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(await page.evaluate(() => innerWidth + 1));

        const other = await context.newPage();
        await other.goto('/library/character/detective');
        const control = other.locator('[data-collection-entry-widget] button');
        await expect(control).toHaveAttribute('aria-pressed', 'false');
        await dialog.locator('[data-collection-entry-widget] button').tap();
        await expect(control).toHaveAttribute('aria-pressed', 'true');
        await other.reload();
        await expect(control).toHaveAttribute('aria-pressed', 'true');
        await control.tap();
        await expect(dialog.locator('[data-collection-entry-widget] button')).toHaveAttribute('aria-pressed', 'false');
        await other.close();
    });

    test('cookie choices stack on a narrow phone and settings can revoke and restore consent', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 740 });
        await page.goto('/');
        const notice = page.locator('[data-cookie-notice]');
        await expect(notice).toBeVisible();
        const necessary = notice.getByRole('button', { name: 'Только необходимые' });
        const accept = notice.getByRole('button', { name: 'Разрешить аналитику' });
        for (const width of [320, 390]) {
            await page.setViewportSize({ width, height: 740 });
            const [box, first, second] = await Promise.all([notice.boundingBox(), necessary.boundingBox(), accept.boundingBox()]);
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
            expect(box.y).toBeGreaterThanOrEqual(0);
            expect(box.y + box.height).toBeLessThanOrEqual(740);
            expect(first.width).toBeCloseTo(second.width, 0);
            expect(first.height).toBeGreaterThanOrEqual(44);
            expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
        }
        const key = 'silverpass-analytics-consent-v1';
        await accept.tap();
        await expect(notice).toBeHidden();
        expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('accepted');
        await page.goto('/settings');
        await page.locator('main [data-cookie-open]').tap();
        const dialog = page.locator('[data-cookie-dialog]');
        await expect(dialog.locator('[data-analytics-status]')).toHaveText('Аналитика разрешена.');
        await dialog.getByRole('button', { name: 'Только необходимые' }).tap();
        expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('declined');
        await page.reload();
        await expect(notice).toBeHidden();
        await page.locator('main [data-cookie-open]').tap();
        await expect(dialog.locator('[data-analytics-status]')).toHaveText('Аналитика выключена.');
        await dialog.getByRole('button', { name: 'Разрешить аналитику' }).tap();
        expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('accepted');
    });

    test('official activation link remains dark on gold and fits a 320px touch viewport', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 740 });
        await page.goto('/promocodes');
        const activation = page.getByRole('link', { name: 'Официальная активация кода ↗' });
        await activation.scrollIntoViewIfNeeded();
        await expect(activation).toBeVisible();
        await expect(activation).toHaveCSS('color', 'rgb(33, 27, 27)');
        await expect(activation).toHaveCSS('background-color', 'rgb(216, 189, 139)');
        const bounds = await activation.boundingBox();
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
    });

    test('PWA metadata and offline fallback work under mobile Chromium', async ({ page, context, request }) => {
        await page.goto('/');
        await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /manifest\.webmanifest$/);
        const result = await request.get('/manifest.webmanifest');
        expect(result.ok()).toBeTruthy();
        const manifest = await result.json();
        expect(manifest.display).toBe('standalone');
        expect(manifest.icons.map(icon => icon.sizes)).toContain('512x512');

        // Production automatically registers on HTTPS. Local CI runs on loopback;
        // register the same real worker explicitly to exercise its offline behavior.
        await page.evaluate(async () => {
            const previousCache = await caches.open('silverpass-static-silverpass-v1');
            await previousCache.put('/images/silvernia.webp', new Response('stale artwork'));
            await navigator.serviceWorker.register('/sw.js');
            await navigator.serviceWorker.ready;
        });
        await expect.poll(async () => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
        await expect.poll(async () => page.evaluate(async () => (await caches.keys()).includes('silverpass-static-silverpass-v1'))).toBe(false);
        await page.goto('/calculator');
        await expect(page.locator('h1')).toHaveText('Калькулятор откровений');
        await expect.poll(async () => page.evaluate(async () => Boolean(await caches.match('/calculator')))).toBe(true);

        await context.setOffline(true);
        try {
            await page.goto('/calculator');
            await expect(page.locator('h1')).toHaveText('Калькулятор откровений');
            await page.goto('/mobile-offline-uncached-probe');
            await expect(page.locator('h1')).toHaveText('Нет подключения к сети');
        } finally {
            await context.setOffline(false);
        }
    });
});
