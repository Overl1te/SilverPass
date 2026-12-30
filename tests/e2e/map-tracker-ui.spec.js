import { test, expect, devices } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function checkProgressControls(page, viewportWidth = null) {
    const panel = page.locator('.map-progress-panel');
    const buttons = panel.locator('.map-progress-actions button');
    await expect(buttons).toHaveCount(3);
    const bounds = await panel.boundingBox();
    const [exportBox, importBox, resetBox] = await Promise.all([0, 1, 2].map(index => buttons.nth(index).boundingBox()));
    for (const box of [exportBox, importBox, resetBox]) {
        expect(box.y).toBeCloseTo(exportBox.y, 0);
        expect(box.height).toBeCloseTo(exportBox.height, 0);
        expect(box.width).toBeCloseTo(exportBox.width, 0);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x).toBeGreaterThanOrEqual(bounds.x);
        expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
        if (viewportWidth) expect(box.x + box.width).toBeLessThanOrEqual(viewportWidth);
    }
}

async function dismissNotice(page) {
    await page.locator('[data-cookie-notice]').getByRole('button', { name: 'Только необходимые' }).click();
}

test('map progress controls evenly fit desktop and round-trip real marker IDs', async ({ page }) => {
    // Disposable local browser only; seed two real dataset IDs in legacy numeric/string form.
    await page.addInitScript(() => {
        if (!sessionStorage.getItem('map-test-seed')) {
            localStorage.setItem('silverpass-map-found', JSON.stringify([11112401, '11112402', '11112401']));
            sessionStorage.setItem('map-test-seed', '1');
        }
    });
    await page.goto('/map');
    await dismissNotice(page);
    const progress = page.locator('[data-map-progress]');
    await expect(progress).toHaveText(/Найдено 2 из/);
    await checkProgressControls(page);
    const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Экспорт прогресса' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('silverpass-map-progress.json');
    const raw = await readFile(await download.path());
    expect(JSON.parse(raw.toString())).toEqual({format: 'silverpass-map-progress', version: 1, found: ['11112401', '11112402']});
    await expect(page.locator('[data-map-progress-status]')).toHaveText('Экспортировано меток: 2.');

    page.once('dialog', dialog => dialog.dismiss());
    await page.getByRole('button', { name: 'Сбросить прогресс' }).click();
    await expect(progress).toHaveText(/Найдено 2 из/);
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Сбросить прогресс' }).click();
    await expect(progress).toHaveText(/Найдено 0 из/);
    await expect(page.locator('[data-map-progress-status]')).toHaveText('Отметки найденных меток сброшены.');

    const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        page.getByRole('button', { name: 'Импорт прогресса' }).click(),
    ]);
    await chooser.setFiles({ name: 'silverpass-map-progress.json', mimeType: 'application/json', buffer: raw });
    await expect(progress).toHaveText(/Найдено 2 из/);
    await expect(page.locator('[data-map-progress-status]')).toHaveText('Импорт завершён: добавлено меток — 2.');
    await page.reload();
    await expect(progress).toHaveText(/Найдено 2 из/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('silverpass-map-found')).sort())).toEqual(['11112401', '11112402']);
});

test('empty tracker import CTA has dark text on gold in every state and opens imports', async ({ page }) => {
    await page.goto('/');
    await dismissNotice(page);
    const link = page.getByRole('link', { name: 'Импортировать историю', exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveCSS('color', 'rgb(33, 27, 27)');
    await expect(link).toHaveCSS('background-color', 'rgb(216, 189, 139)');
    await expect(link).toHaveCSS('background-image', 'none');
    await link.hover();
    await expect(link).toHaveCSS('background-color', 'rgb(234, 212, 170)');
    await expect(link).toHaveCSS('color', 'rgb(33, 27, 27)');
    await page.mouse.move(0, 0);
    await page.keyboard.press('Tab');
    await link.focus();
    await expect.poll(() => link.evaluate(element => element.matches(':focus-visible'))).toBe(true);
    await expect(link).toHaveCSS('color', 'rgb(33, 27, 27)');
    await link.click();
    await expect(page).toHaveURL(/\/tracker\/import$/);
});

test.describe('map and tracker on touch viewports', () => {
    const {defaultBrowserType, ...mobileDevice} = devices['Pixel 7'];
    test.use(mobileDevice);

    test('map progress buttons stay in one even row at 320px and 390px', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 740 });
        await page.goto('/map');
        await dismissNotice(page);
        await expect(page.locator('[data-map-progress]')).toHaveText(/Найдено 0 из/);
        await page.locator('[data-map-panel-toggle]').tap();
        await expect(page.locator('[data-map-progress]')).toHaveText(/Найдено 0 из/);
        await expect.poll(async () => {
            const box = await page.locator('#map-filter-panel').boundingBox();
            return box ? Math.round(box.x + box.width) : 0;
        }).toBe(320);
        for (const width of [320, 390]) {
            await page.setViewportSize({ width, height: 740 });
            await checkProgressControls(page, width);
        }
    });

    test('empty tracker import CTA has readable dark text and fits narrow touch viewports', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 740 });
        await page.goto('/');
        await dismissNotice(page);
        const link = page.getByRole('link', { name: 'Импортировать историю', exact: true });
        await link.scrollIntoViewIfNeeded();
        await expect(link).toHaveCSS('color', 'rgb(33, 27, 27)');
        await expect(link).toHaveCSS('background-color', 'rgb(216, 189, 139)');
        for (const width of [320, 390]) {
            await page.setViewportSize({ width, height: 740 });
            const box = await link.boundingBox();
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
            expect(box.height).toBeGreaterThanOrEqual(44);
        }
        await link.tap();
        await expect(page).toHaveURL(/\/tracker\/import$/);
    });
});
