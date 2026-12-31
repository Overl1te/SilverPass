import {test, expect} from '@playwright/test';

test('dossier reuses local progress, collection, goal and planner and keeps explicit levels on mobile', async ({page}) => {
    await page.setViewportSize({width:320,height:844});
    await page.addInitScript(() => {
        localStorage.setItem('silverpass-analytics-consent-v1','declined');
        localStorage.setItem('silverpass-map-found','["11112401"]');
        localStorage.setItem('silverpass-achievements-v1','["20101"]');
        localStorage.setItem('silver-palace.planner.v1',JSON.stringify({format:'silver-palace-planner',version:1,goal:{banner:'limited_character',name:'Алая Роза',crystals:1600,tickets:0,costPerPull:160,dailyIncome:0,targetDate:null}}));
        localStorage.setItem('silver-palace.material-planner.v1',JSON.stringify({picks:{cinderella:{breakFrom:0,breakTo:2,skills:[[1,1],[1,1],[1,1],[1,1]],extras:false}},owned:{}}));
    });
    await page.goto('/dossier');
    await expect(page.locator('h1')).toHaveText('Моё досье');
    await expect(page.locator('[data-dossier-map]')).toContainText('1 сохранённых отметок');
    await expect(page.locator('[data-dossier-achievements]')).toContainText('1 из 265');
    await expect(page.locator('[data-dossier-goal]')).toHaveText('Алая Роза');
    await expect(page.locator('[data-dossier-materials]')).toContainText('1 в плане');
    await page.getByLabel('Показать всех').check();
    const card = page.locator('.dossier-character').filter({has:page.getByRole('link',{name:'Золушка',exact:true})});
    await expect(card).toBeVisible();
    await card.getByRole('button',{name:'Отметить как получено: Золушка'}).click();
    await expect(card.getByLabel('Текущий уровень: Золушка')).toHaveValue('');
    await card.getByLabel('Текущий уровень: Золушка').selectOption('70');
    await expect(card).toContainText('Потенциал в плане: 0 → 2');
    await expect(page.locator('[data-dossier-collection]')).toContainText('1 из');
    await page.reload();
    await expect(card.getByLabel('Текущий уровень: Золушка')).toHaveValue('70');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('silver-palace.collection.v1')).manual.character)).toEqual(['cinderella']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await card.getByRole('link',{name:'Прокачка'}).click();
    await expect(page).toHaveURL(/\/planner\?character=cinderella/);
});
