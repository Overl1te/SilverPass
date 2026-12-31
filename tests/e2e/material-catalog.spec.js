import {test, expect} from '@playwright/test';

test('material database loads usable mobile filters and character/planner links', async ({page})=>{
    await page.setViewportSize({width:320,height:800});
    await page.addInitScript(()=>localStorage.setItem('silverpass-analytics-consent-v1','declined'));
    await page.goto('/database/materials');
    await expect(page.locator('h1')).toHaveText('Материалы');
    await expect(page.getByLabel('Поиск материалов')).toBeVisible();
    await expect(page.getByLabel('Категория',{exact:true})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.goto('/library/character/cinderella');
    await expect(page.getByRole('link',{name:'Материалы прокачки'})).toHaveAttribute('href',/\/database\/materials\?character=cinderella/);
    await page.goto('/planner');
    await expect(page.getByRole('link',{name:'База материалов: где найти и кому нужны'})).toBeVisible();
});
