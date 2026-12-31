import {test, expect} from '@playwright/test';

test('enemy catalog has usable mobile filters and spoiler controls', async ({page})=>{
    await page.setViewportSize({width:320,height:800});
    await page.addInitScript(()=>localStorage.setItem('silverpass-analytics-consent-v1','declined'));
    await page.goto('/database/enemies');
    await expect(page.locator('h1')).toHaveText('Враги и боссы');
    await expect(page.getByLabel('Поиск врагов')).toBeVisible();
    await expect(page.getByLabel('Режим',{exact:true})).toBeVisible();
    await expect(page.getByLabel('Показать сюжетных боссов')).not.toBeChecked();
    await page.getByLabel('Показать сюжетных боссов').check();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
