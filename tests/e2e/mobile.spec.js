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
