import {test, expect} from '@playwright/test';

test('gift catalog and mobile filters load without disturbing the database navigation', async ({page}) => {
    await page.setViewportSize({width:320,height:800});
    await page.addInitScript(() => localStorage.setItem('silverpass-analytics-consent-v1','declined'));
    await page.goto('/database/gifts');
    await expect(page.locator('h1')).toHaveText('Подарки');
    await expect(page.getByLabel('Поиск подарков')).toBeVisible();
    await expect(page.getByLabel('Персонаж',{exact:true})).toBeVisible();
    await expect(page.getByLabel('Редкость',{exact:true})).toBeVisible();
    await page.getByLabel('Поиск подарков').fill('несуществующий предмет');
    await expect(page.locator('[data-gift-count]')).toContainText('Показано 0');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.goto('/library/character/cinderella');
    await expect(page.getByRole('link',{name:'Любимые подарки персонажа'})).toHaveAttribute('href',/\/database\/gifts\?character=cinderella/);
});
