import {test, expect} from '@playwright/test';

test('guide catalog combines search, category, sorting and restores a shared filter', async ({page}) => {
    await page.addInitScript(() => localStorage.setItem('silverpass-analytics-consent-v1', 'declined'));
    await page.goto('/guides');
    const toolbar = page.locator('[data-guides-filter]');
    const search = toolbar.getByRole('searchbox');
    const cards = page.locator('[data-guide-card]');
    const visibleCards = cards.filter({visible: true});
    await expect(toolbar).toBeVisible();
    const total = await cards.count();
    expect(total).toBeGreaterThan(0);
    await expect(toolbar.locator('[data-guides-count]')).toHaveText(`Показано ${total} из ${total}`);

    const category = toolbar.locator('[data-guides-category="revelations"]');
    await category.click();
    await expect(category).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/category=revelations/);
    const categoryTotal = await cards.and(page.locator('[data-guide-category="revelations"]')).count();
    await expect(visibleCards).toHaveCount(categoryTotal);
    await expect(cards.and(page.locator('[data-guide-category="revelations"]')).filter({visible: true})).toHaveCount(categoryTotal);

    // Search aliases and punctuation normalization work even when the words
    // are not present in the Russian title or summary.
    await search.fill('REDEEM, CODE');
    await expect(visibleCards).toHaveCount(1);
    await expect(visibleCards.first()).toContainText('Как активировать промокоды');
    await expect(toolbar.locator('[data-guides-count]')).toHaveText(`Показано 1 из ${total}`);
    await toolbar.locator('[data-guides-sort]').selectOption('title');
    await page.reload();
    await expect(category).toHaveAttribute('aria-pressed', 'true');
    await expect(search).toHaveValue('REDEEM, CODE');
    await expect(toolbar.locator('[data-guides-sort]')).toHaveValue('title');
    await expect(visibleCards).toHaveCount(1);

    // The catalog retains its filters when returning from an article.
    await visibleCards.first().locator('h2 a').click();
    await expect(page).toHaveURL(/\/library\/guide\/kak-aktivirovat-promokody$/);
    await page.goBack();
    await expect(search).toHaveValue('REDEEM, CODE');
    await expect(visibleCards).toHaveCount(1);
    await search.fill('несуществующийназвание123');
    await expect(visibleCards).toHaveCount(0);
    await expect(page.locator('[data-guides-empty]')).toBeVisible();
    await toolbar.getByRole('button', {name:'Сбросить фильтры'}).click();
    await expect(search).toHaveValue('');
    await expect(toolbar.locator('[data-guides-category="all"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(visibleCards).toHaveCount(total);
    await expect(page).toHaveURL(/\/guides$/);
});

test('unfiltered guide links remain available without JavaScript', async ({browser}, testInfo) => {
    const context = await browser.newContext({javaScriptEnabled: false, baseURL: testInfo.project.use.baseURL});
    try {
        const page = await context.newPage();
        await page.goto('/guides?category=quests&q=missing');
        await expect(page.locator('[data-guides-filter]')).toBeHidden();
        await expect(page.locator('.guide-card h2 a', {hasText:'Как активировать промокоды'})).toBeVisible();
    } finally { await context.close(); }
});

for (const width of [320, 390]) {
    test(`guide filters fit a ${width}px mobile viewport`, async ({page}) => {
        await page.setViewportSize({width, height: 740});
        await page.addInitScript(() => localStorage.setItem('silverpass-analytics-consent-v1', 'declined'));
    await page.goto('/guides');
        const toolbar = page.locator('[data-guides-filter]');
        await expect(toolbar).toBeVisible();
        const category = toolbar.locator('[data-guides-category="revelations"]');
        await category.click();
        await expect(category).toHaveAttribute('aria-pressed', 'true');
        await toolbar.getByRole('searchbox').fill('промокоды');
        await expect(page.locator('[data-guide-card]').filter({visible: true}).first()).toBeVisible();
        for (const control of [toolbar, category, toolbar.getByRole('searchbox'), toolbar.locator('[data-guides-sort]')]) {
            const box = await control.boundingBox();
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    });
}
