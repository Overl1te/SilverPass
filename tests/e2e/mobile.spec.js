import { test, expect, devices } from '@playwright/test';

test.use({ ...devices['Pixel 7'] });

test.describe('Mobile SilverPass', () => {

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
