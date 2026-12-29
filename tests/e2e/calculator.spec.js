import {test, expect} from '@playwright/test';

test('calculator uses honest automatic ranges, exact manual input, and keeps saved goals', async ({page}) => {
    await page.goto('/calculator');
    const form = page.locator('[data-planner-form]');
    await expect(form.locator('[data-planner-progress]')).toContainText('История пуста');
    await expect(form.locator('.planner-metric').first()).toContainText('1–100');
    await form.locator('select[name="pityMode"]').selectOption('manual');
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
    await expect(form.locator('select[name="pityMode"]')).toHaveValue('manual');
    await form.locator('input[name="banner"][value="beginner"]').check();
    await expect(form.locator('select[name="pityMode"]')).toHaveValue('auto');
    await expect(form.locator('.planner-metric').first()).toContainText('1–50');
    await expect(form.locator('.planner-soft-note')).toHaveCount(0);
});

for (const width of [320, 390, 1440]) {
    test(`calculator fits ${width}px viewport and banner selection remains usable`, async ({page}) => {
        await page.setViewportSize({width, height: 900});
        await page.goto('/calculator');
        const panel = page.locator('.planner-panel');
        await expect(panel.locator('.planner-banner')).toHaveCount(5);
        await panel.locator('input[name="banner"][value="standard_weapon"]').check();
        await expect(panel.locator('.planner-soft-note')).toContainText('66');
        await panel.locator('select[name="pityMode"]').selectOption('manual');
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
