import {test, expect} from '@playwright/test';

test('achievement and quest checklists preserve marks and hide spoilers, without counting uncertain rewards', async ({page}) => {
    await page.goto('/achievements');
    await page.getByRole('button', {name:'Только необходимые'}).click();
    await expect(page.locator('[data-checklist-count]')).toHaveText('0 из 265');
    await expect(page.locator('[data-checklist-crystals]')).toHaveText(/1\s?745/);
    await expect(page.locator('[data-id="10102"]')).toBeHidden();
    await page.getByRole('checkbox', {name:'Показать скрытые достижения'}).check();
    await page.getByRole('searchbox', {name:'Поиск по списку'}).fill('После золотого века');
    await expect(page.locator('[data-id="10102"]')).toBeVisible();
    await page.getByRole('searchbox', {name:'Поиск по списку'}).fill('Падение с вершины');
    await page.getByRole('checkbox', {name:'Отметить: Падение с вершины'}).check();
    await expect(page.locator('[data-checklist-count]')).toHaveText('1 из 265');
    await expect(page.locator('[data-checklist-crystals]')).toHaveText(/1\s?740/);
    await page.reload();
    await expect(page.locator('[data-checklist-count]')).toHaveText('1 из 265');
    await page.goto('/quests');
    await expect(page.locator('[data-checklist-count]')).toHaveText('0 из 101');
    await expect(page.locator('[data-checklist-crystals]')).toHaveText(/2\s?510/);
    await page.getByRole('searchbox', {name:'Поиск по списку'}).fill('Растерянный кролик');
    await expect(page.locator('[data-id="21120"]')).toContainText('Награда не подтверждена');
    await page.getByRole('checkbox', {name:'Отметить: Растерянный кролик и мистер Конь'}).check();
    await expect(page.locator('[data-checklist-crystals]')).toHaveText(/2\s?510/);
});

test('mobile checklist controls fit a narrow screen', async ({page}) => {
    await page.setViewportSize({width:320,height:740});
    await page.goto('/achievements');
    await page.getByRole('button', {name:'Только необходимые'}).click();
    await expect(page.locator('[data-checklist-controls]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
    await page.getByRole('searchbox', {name:'Поиск по списку'}).fill('Познание города');
    await page.getByRole('checkbox', {name:'Отметить: Познание города'}).check();
    await expect(page.locator('[data-checklist-count]')).toHaveText('1 из 265');
});
