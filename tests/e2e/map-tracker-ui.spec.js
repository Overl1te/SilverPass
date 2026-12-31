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


test('map level selector fits each area and can completely disable marker grouping', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/map');
    await dismissNotice(page);
    const menu = page.locator('[data-map-level-menu]');
    const grouping = page.getByRole('checkbox', { name: 'Группировать', exact: true });
    const overlay = page.locator('[data-map-overlay]');
    await expect(page.locator('[data-map-progress]')).toHaveText(/Найдено 0 из/);
    await expect(menu).toHaveAttribute('open', '');
    await expect(grouping).toBeChecked();
    await expect(page.locator('.map-cluster').first()).toBeAttached();
    const visibleCount = async () => Number((await page.locator('[data-map-count]').textContent()).match(/Показано: (\d+)/)[1]);

    const stage = page.locator('[data-map-stage]');
    const originalCamera = await stage.evaluate(element => element.style.transform);
    await grouping.uncheck();
    await expect(page.locator('.map-cluster')).toHaveCount(0);
    await expect(page.locator('.map-marker')).toHaveCount(await visibleCount());
    expect(await stage.evaluate(element => element.style.transform)).toBe(originalCamera);

    await menu.locator('[data-map-subfloor="3"]').click();
    await expect(page).toHaveURL(/level=1&floor=3$/);
    await expect(page.locator('[data-map-level-name]')).toHaveText('Тороид · этаж 3');
    await expect(menu.locator('[data-map-subfloor="3"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(overlay).toHaveAttribute('src', /sewer-toroid-level-3\.webp$/);
    await expect(overlay).toBeVisible();
    const centeredOverlay = async () => {
        const [area, viewport] = await Promise.all([overlay.boundingBox(), page.locator('[data-map-viewport]').boundingBox()]);
        expect(area).not.toBeNull();
        expect(Math.abs(area.x + area.width / 2 - viewport.x - viewport.width / 2)).toBeLessThan(3);
        expect(Math.abs(area.y + area.height / 2 - viewport.y - viewport.height / 2)).toBeLessThan(3);
        expect(area.width).toBeLessThanOrEqual(viewport.width);
        expect(area.height).toBeLessThanOrEqual(viewport.height);
    };
    await centeredOverlay();
    await expect(page.locator('.map-cluster')).toHaveCount(0);
    await menu.locator('[data-map-subfloor="4"]').click();
    await expect(page).toHaveURL(/level=1&floor=4$/);
    await expect(overlay).toHaveAttribute('src', /sewer-toroid-level-4\.webp$/);
    await expect(overlay).toBeVisible();

    for (const [level, file] of [[2, 'sewer-south-church'], [3, 'sewer-north-church'], [4, 'sewer-meadow']]) {
        await menu.locator('[data-map-level="' + level + '"]').click();
        await expect(page).toHaveURL(new RegExp('level=' + level + '$'));
        await expect(overlay).toHaveAttribute('src', new RegExp(file + '\\.webp$'));
        await expect(overlay).toBeVisible();
        await centeredOverlay();
        await expect(menu.locator('[data-map-subfloor][aria-pressed="true"]')).toHaveCount(0);
        await expect(page.locator('.map-cluster')).toHaveCount(0);
    }

    await page.reload();
    await expect(grouping).not.toBeChecked();
    await expect(overlay).toHaveAttribute('src', /sewer-meadow\.webp$/);
    await expect(page.locator('[data-map-level="4"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.map-cluster')).toHaveCount(0);
    await menu.locator('[data-map-level="0"]').click();
    await expect(page).toHaveURL(/level=0$/);
    await expect(overlay).toBeHidden();
    await expect(page.locator('.map-marker')).toHaveCount(await visibleCount());
    await grouping.check();
    await expect(page.locator('.map-cluster').first()).toBeAttached();
    await expect(page.locator('[data-map-progress]')).toHaveText(/Найдено 0 из/);
});


test('map remembers selected categories, hide-found and a completely empty selection', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto('/map');
    await dismissNotice(page);
    const total = page.locator('[data-map-filter-total]');
    const all = page.locator('[data-map-all]');
    const hideFound = page.getByRole('checkbox', {name: 'Скрыть найденные', exact: true});
    const basic = page.locator('.map-category-card[data-name="обычный"]');
    const fine = page.locator('.map-category-card[data-name="изысканный"]');
    await expect(total).toHaveText('6 / 35');
    await all.click();
    await expect(total).toHaveText('0 / 35');
    await expect(page.locator('.map-marker')).toHaveCount(0);
    await hideFound.check();

    await page.reload();
    await expect(total).toHaveText('0 / 35');
    await expect(all).toHaveText('Показать все');
    await expect(hideFound).toBeChecked();
    await expect(page.locator('.map-marker')).toHaveCount(0);

    await basic.click();
    await fine.click();
    await expect(total).toHaveText('2 / 35');
    await expect(basic.locator('input')).toBeChecked();
    await expect(fine.locator('input')).toBeChecked();
    await expect(page.locator('.map-marker').first()).toBeAttached();
    await page.goto('/guides');
    await page.goto('/map');
    await expect(total).toHaveText('2 / 35');
    await expect(basic.locator('input')).toBeChecked();
    await expect(fine.locator('input')).toBeChecked();
    await expect(hideFound).toBeChecked();
    await expect(page.locator('.map-category-card input:checked')).toHaveCount(2);
    await all.click();
    await all.click();
    await expect(total).toHaveText('35 / 35');
    await page.reload();
    await expect(total).toHaveText('35 / 35');
    await expect(page.locator('.map-category-card input:checked')).toHaveCount(35);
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


    test('map levels are directly selectable on a narrow phone', async ({page}) => {
        await page.setViewportSize({width: 320, height: 740});
        await page.goto('/map');
        await dismissNotice(page);
        await expect(page.locator('.map-marker').first()).toBeAttached();
        const menu = page.locator('[data-map-level-menu]');
        const summary = menu.locator('summary');
        for (const width of [320, 390]) {
            await page.setViewportSize({width, height: 740});
            await expect(menu).not.toHaveAttribute('open', '');
            await summary.tap();
            await expect(menu).toHaveAttribute('open', '');
            const bounds = await menu.locator('.map-level-options').boundingBox();
            expect(bounds.x).toBeGreaterThanOrEqual(0);
            expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
            const floor = menu.locator('[data-map-subfloor="2"]');
            expect((await floor.boundingBox()).height).toBeGreaterThanOrEqual(44);
            await floor.tap();
            await expect(page).toHaveURL(/level=1&floor=2$/);
            await expect(page.locator('[data-map-level-name]')).toHaveText('Тороид · этаж 2');
            await expect(menu).not.toHaveAttribute('open', '');
            await expect(page.locator('[data-map-overlay]')).toBeVisible();
            await summary.tap();
            await menu.locator('[data-map-level="0"]').tap();
            await expect(page).toHaveURL(/level=0$/);
            await expect(menu).not.toHaveAttribute('open', '');
        }
        await page.locator('[data-map-panel-toggle]').tap();
        const grouping = page.getByRole('checkbox', {name: 'Группировать', exact: true});
        await expect(grouping).toBeChecked();
        await grouping.uncheck();
        await expect(page.locator('.map-cluster')).toHaveCount(0);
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

test('district progress and farming route preserve the map controls and guide links', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.addInitScript(() => localStorage.setItem('silverpass-map-found', JSON.stringify(['11112401'])));
    await page.goto('/map');
    await dismissNotice(page);
    await expect(page.locator('[data-map-progress]')).toHaveText(/Найдено 1 из/);
    const districtPanel = page.locator('[data-map-district-panel]');
    await expect(districtPanel).toBeVisible();
    await districtPanel.locator('summary').click();
    const district = page.getByRole('combobox', {name: 'Квартал карты'});
    await expect(district.locator('option')).toHaveCount(14);
    await district.selectOption('0');
    await expect(page.locator('[data-map-district-progress]')).toHaveText(/Найдено 1 из \d+ меток квартала/);
    await page.reload();
    await expect(districtPanel).toBeVisible();
    await districtPanel.locator('summary').click();
    await expect(district).toHaveValue('0');
    await district.selectOption('all');
    await districtPanel.locator('summary').click();
    const routePanel = page.locator('[data-map-route-panel]');
    await routePanel.locator('summary').click();
    await page.getByRole('button', {name: 'Построить от центра карты'}).click();
    await expect(page.locator('[data-map-route-list] li')).toHaveCount(12);
    await page.locator('[data-map-route-list] li button').first().click();
    await expect(page.locator('[data-map-detail]')).toBeVisible();
    await page.getByRole('button', {name: 'Очистить маршрут'}).click();
    await expect(page.locator('[data-map-route-list] li')).toHaveCount(0);
    await page.route('**/editor-media/346', route => route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="gold"/></svg>'}));
    await page.goto('/map?marker=5000011240901');
    await expect(page.locator('[data-map-detail]')).toContainText('Вольфрамит');
    await expect(page.locator('[data-map-detail] .map-point-rewards')).toContainText(/Кристалл реактора ×30/);
    await expect(page.locator('[data-map-crystal-progress]')).toContainText(/6\s?315/);
    await expect(page.locator('[data-map-detail] a', {hasText: 'Открыть прохождение'})).toHaveAttribute('href', '/library/guide/groznye-protivniki-silver-palace-vse-12#article-section-14');
    await expect(page.locator('[data-map-detail] .map-detail-photo img')).toHaveAttribute('src', '/editor-media/346');
    const guide = page.locator('.map-guide-details');
    const search = page.getByRole('searchbox', {name: 'Поиск категорий'});
    await search.fill('кошмары');
    await search.fill('');
    await expect(guide).toBeVisible();
});

test('sixth nightmare opens on the correct underground level, with its own rewards and guide', async ({page}) => {
    await page.setViewportSize({width:390,height:844});
    await page.goto('/map?level=3&marker=5000025200601');
    await dismissNotice(page);
    const detail = page.locator('[data-map-detail]');
    await expect(detail).toContainText('Ожившее прошлое');
    await expect(detail.locator('.map-point-rewards')).toContainText('Кристалл реактора ×20');
    await expect(detail.getByRole('link',{name:'Открыть прохождение'})).toHaveAttribute('href','/library/guide/ozhivshee-proshloe-silver-palace-statui-sunduki');
    await expect(page.locator('[data-map-level-name]')).toContainText('Северная церковь');
});

test('material deep links temporarily select the category and navigation landmarks do not inflate progress', async ({page}) => {
    await page.addInitScript(() => localStorage.setItem('silverpass-map-filter-preferences',JSON.stringify({categories:[5],hideFound:false})));
    await page.goto('/map?category=33');
    await dismissNotice(page);
    await expect(page.locator('[data-map-filter-total]')).toHaveText('1 / 35');
    await expect(page.locator('.map-category-card').filter({hasText:'Жидкое серебро'}).locator('input')).toBeChecked();
    await expect(page.locator('[data-map-progress]')).toContainText('3976');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('silverpass-map-filter-preferences')).categories)).toEqual([5]);
    await page.goto('/map?level=0&marker=5000011112704');
    const detail=page.locator('[data-map-detail]');
    await expect(detail).toContainText('Навигационный ориентир');
    await expect(detail.getByRole('button',{name:'Отметить найденным'})).toHaveCount(0);
    await page.goto('/map');
    await expect(page.locator('[data-map-filter-total]')).toHaveText('1 / 35');
    await expect(page.locator('.map-category-card').filter({hasText:'Обычный'}).locator('input')).toBeChecked();
});

test('additional item crates open with verified loot, including underground points', async ({page})=>{
    await page.goto('/map?level=1&marker=5000020031608');
    await dismissNotice(page);
    const detail=page.locator('[data-map-detail]');
    await expect(detail).toContainText('Ящик с предметами');
    await expect(detail.locator('.map-point-rewards')).toContainText('Простой овсяный батончик ×1');
    await expect(detail.locator('.map-point-rewards')).toContainText(/Унции ×2\s?000/);
    await expect(page.locator('[data-map-level-name]')).toContainText('Тороид');
});
