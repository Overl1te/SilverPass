import {test, expect} from '@playwright/test';

test('calculator uses honest automatic ranges, exact manual input, and keeps saved goals', async ({page}) => {
    await page.goto('/calculator');
    const form = page.locator('[data-planner-form]');
    await expect(form.locator('[data-planner-progress]')).toContainText('История пуста');
    await expect(form.locator('.planner-metric').first()).toContainText('100');
    await expect(form.locator('input[name="manualPity"]')).toHaveValue('0');
    await expect(form.locator('input[name="softPity"]')).toHaveValue('66');
    await form.locator('input[name="manualPity"]').fill('90');
    await form.locator('input[name="tickets"]').fill('2');
    await form.locator('input[name="crystals"]').fill('319');
    await form.locator('input[name="targetDate"]').fill('');
    await expect(form.locator('.planner-metric').first()).toContainText('10');
    await expect(form.locator('.planner-forecast')).toContainText('961 кристаллов');
    await expect(form.locator('input[name="pitySlider"]')).toHaveValue('90');
    await form.getByRole('button', {name: 'Сохранить цель'}).click();
    await expect(form.locator('[data-planner-status]')).toContainText('Цель сохранена');
    await page.reload();
    await expect(form.locator('input[name="manualPity"]')).toHaveValue('90');
    await expect(form.locator('input[name="pityMode"]')).toHaveValue('manual');
    await expect(form.locator('input[name="banner"][value="beginner"]')).toHaveCount(0);
    await form.locator('input[name="banner"][value="standard_weapon"]').check();
    await expect(form.locator('input[name="pityMode"]')).toHaveValue('auto');
    await expect(form.locator('.planner-metric').first()).toContainText('80');
    await expect(form.locator('.planner-soft-note')).toContainText('66');
});

test('empty history assumes zero pity and shows concrete guarantee numbers', async ({page}) => {
    await page.goto('/calculator');
    const form = page.locator('[data-planner-form]');
    await form.locator('input[name="crystals"]').fill('1600');
    await expect(page.locator('.planner-gauge-total')).toHaveText('10');
    await expect(page.locator('.planner-gauge-sub')).toContainText('прогресс 10 / 100');
    await expect(page.locator('[data-planner-badge]')).toContainText('Не хватает 90');
    await expect(form.locator('.planner-forecast')).toContainText('Ещё 14');
    await expect(form.locator('.planner-forecast')).toContainText('Недостаёт 90 откровений');
    await expect(form.locator('.planner-soft-note')).toContainText('66');
    await expect(form.locator('.planner-forecast')).not.toContainText('неизвестен');
    await form.locator('input[name="softPity"]').fill('');
    await expect(form.locator('.planner-soft-note')).toHaveCount(0);
});

test('calculator uses in-game icons for crystals and shots and switches shot icon with banner', async ({page}) => {
    await page.goto('/calculator');
    const form = page.locator('[data-planner-form]');
    await expect(form.locator('.planner-banner-icon img')).toHaveCount(4);
    await expect(form.locator('label[for="planner-crystals"]')).toHaveText('Кристаллы реактора');
    const ticketLabel = form.locator('[data-planner-ticket-label]');
    await expect(ticketLabel).toHaveText('Выстрелы суждения');
    const crystalIcon = form.locator('img.planner-game-icon').first();
    await expect(crystalIcon).toHaveAttribute('src', /reactor-crystal\.webp/);
    expect(await crystalIcon.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    const shotIcon = form.locator('[data-planner-shot-icon]').first();
    await expect(shotIcon).toHaveAttribute('src', /judgement-shot\.webp/);
    expect(await shotIcon.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    await form.locator('input[name="banner"][value="limited_weapon"]').check();
    await expect(shotIcon).toHaveAttribute('src', /deduction-shot\.webp/);
    await expect(ticketLabel).toHaveText('Выстрелы дедукции');
    await expect(form.locator('[data-planner-banner-note]')).toContainText('выстрелы дедукции');
    await expect(form.locator('.planner-metric-icon--shot').first()).toHaveAttribute('src', /deduction-shot\.webp/);
    await form.locator('input[name="banner"][value="standard_weapon"]').check();
    await expect(shotIcon).toHaveAttribute('src', /simulation-shot\.webp/);
    await expect(ticketLabel).toHaveText('Выстрелы симуляции');
    await form.locator('input[name="banner"][value="standard"]').check();
    await expect(ticketLabel).toHaveText('Выстрелы симуляции');
    await expect(form.locator('.planner-metric-icon--shot').first()).toHaveAttribute('src', /simulation-shot\.webp/);
    await expect(form.locator('.planner-metric-icon--crystal')).toHaveAttribute('src', /reactor-crystal\.webp/);
});

test('planned pulls quick calculator explains empty input and crystal shortfall', async ({page}) => {
    await page.goto('/calculator');
    const form = page.locator('[data-planner-form]');
    const pulls = form.locator('input[name="pulls"]');
    const output = form.locator('[data-quick-output]');
    await expect(form.locator('label[for="planner-pulls"]')).toContainText('Сколько откровений планируете (необязательно)');
    await expect(pulls).toHaveValue('');
    await expect(pulls).toHaveAttribute('placeholder', 'Например, 10');
    await expect(pulls).not.toHaveAttribute('required', '');
    await expect(output).toContainText('Укажите число откровений');
    await pulls.fill('10');
    await expect(output).toContainText('Нужно ещё');
    await expect(output).toContainText('кристаллов реактора');
    await pulls.fill('');
    await expect(output).toContainText('Укажите число откровений');
    await form.locator('input[name="crystals"]').fill('1600');
    await pulls.fill('10');
    await expect(output).toContainText('У вас хватает ресурсов для запланированных откровений');
    await pulls.fill('20');
    await expect(output).toContainText('Нужно ещё');
    await expect(output).toContainText('кристаллов реактора');
    await pulls.fill('');
    await form.getByRole('button', {name: 'Сохранить цель'}).click();
    await expect(form.locator('[data-planner-status]')).toContainText('Цель сохранена');
});

test('odds estimator shows any 5-star and featured chances for available pulls', async ({page}) => {
    await page.goto('/calculator');
    const form = page.locator('[data-planner-form]');
    const odds = form.locator('.planner-odds');
    await expect(odds).toContainText('Оценщик шансов');
    await expect(odds).toContainText('за 0 откровений');
    await expect(odds.locator('.planner-odds-value')).toHaveText(['0%', '0%']);
    await form.locator('input[name="crystals"]').fill('1600');
    await expect(odds).toContainText('за 10 откровений');
    await expect(odds.locator('.planner-odds-value')).toHaveText(['7,7%', '3,9%']);
    await expect(odds).toContainText('включая стандартных');
    await expect(odds).toContainText('награда баннера');
    await form.locator('input[name="banner"][value="standard_weapon"]').check();
    await expect(odds.locator('.planner-odds-value')).toHaveText(['7,7%']);
    await expect(odds).toContainText('любая награда 5★');
    await form.locator('input[name="banner"][value="limited_character"]').check();
    await form.locator('input[name="tickets"]').fill('1');
    await form.locator('input[name="manualPity"]').fill('99');
    await expect(odds.locator('.planner-odds-value')).toHaveText(['100%', '100%']);
});

test('banner slider shows four banners and navigates with arrows', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto('/calculator');
    const panel = page.locator('.planner-panel');
    await expect(panel.locator('.planner-banner')).toHaveCount(4);
    const track = panel.locator('[data-planner-banner-track]');
    const prev = panel.locator('[data-planner-banner-prev]');
    const next = panel.locator('[data-planner-banner-next]');
    await expect(prev).toBeDisabled();
    await expect(next).toBeEnabled();
    await next.click();
    await expect.poll(() => track.evaluate(el => Math.round(el.scrollLeft))).toBeGreaterThan(40);
    await expect(prev).toBeEnabled();
    await expect(next).toBeDisabled();
    await prev.click();
    await expect.poll(() => track.evaluate(el => Math.round(el.scrollLeft))).toBeLessThan(4);
});

test('banner slider supports mouse drag without changing the selected banner', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto('/calculator');
    const track = page.locator('[data-planner-banner-track]');
    const box = await track.boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width - 40, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 60, y, {steps: 12});
    await page.mouse.up();
    await expect.poll(() => track.evaluate(el => Math.round(el.scrollLeft))).toBeGreaterThan(40);
    await expect(page.locator('input[name="banner"][value="limited_character"]')).toBeChecked();
});

for (const width of [320, 390, 1440]) {
    test(`calculator fits ${width}px viewport and banner selection remains usable`, async ({page}) => {
        await page.setViewportSize({width, height: 900});
        await page.goto('/calculator');
        const panel = page.locator('.planner-panel');
        await expect(panel.locator('.planner-banner')).toHaveCount(4);
        await panel.locator('input[name="banner"][value="standard_weapon"]').check();
        await expect(panel.locator('.planner-soft-note')).toContainText('66');
        await expect(panel.locator('input[name="manualPity"]')).toHaveAttribute('max', '79');
        const dimensions = await panel.evaluate(element => ({
            panel: element.scrollWidth,
            visible: element.clientWidth,
            document: document.documentElement.scrollWidth,
            viewport: window.innerWidth,
        }));
        expect(dimensions.panel).toBeLessThanOrEqual(dimensions.visible + 1);
        expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
    });
}

test('unclaimed reward estimates are opt-in, capped by marked progress and preserve the current balance', async ({page}) => {
    await page.route('**/calculator/reward-data', route => route.fulfill({json: {
        map:{markers:{a:{sourceId:'a',kind:'chest'},b:{sourceId:'b',kind:'chest'}},kinds:{chest:{gives:[['770002',160]]}}},
        achievements:[{id:'one',crystals:10}], quests:[{id:'quest',crystals:50,unconfirmed:true}],
        event:{id:'jaunts-first',crystals:120,startsAt:'2026-12-31T04:00:00+08:00',expiresAt:'2027-01-07T04:00:00+08:00'},
    }}));
    await page.addInitScript(() => { localStorage.setItem('silverpass-map-found','["a"]'); });
    await page.goto('/calculator');
    const form = page.locator('[data-planner-form]');
    await expect(form.locator('[data-reward-limit="map"]')).toContainText('160');
    await expect(form.locator('[data-reward-amount="quests"]')).toBeDisabled();
    await expect(form.locator('.planner-gauge-total')).toHaveText('0');
    await form.locator('input[name="crystals"]').fill('160');
    await form.locator('[data-reward-amount="map"]').fill('160');
    await expect(form.locator('.planner-gauge-total')).toHaveText('2');
    await expect(form.locator('.planner-metric').nth(1)).toContainText('После сбора');
    await expect(form.locator('.planner-forecast')).toContainText('не текущий баланс');
    await expect(form.locator('input[name="crystals"]')).toHaveValue('160');
    await form.locator('input[name="pulls"]').fill('2');
    await expect(form.locator('[data-quick-output]')).toContainText('160');
    await form.getByRole('button',{name:'Сохранить цель'}).click();
    await page.reload();
    await expect(form.locator('[data-reward-amount="map"]')).toHaveValue('160');
    await expect(form.locator('input[name="crystals"]')).toHaveValue('160');
    await expect(form.locator('.planner-gauge-total')).toHaveText('2');
    await page.evaluate(() => {
        localStorage.setItem('silverpass-map-found','["a","b"]');
        window.dispatchEvent(new StorageEvent('storage',{key:'silverpass-map-found'}));
    });
    await expect(form.locator('[data-reward-amount="map"]')).toBeDisabled();
    await expect(form.locator('.planner-gauge-total')).toHaveText('1');
});
