import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('SilverPass smoke', () => {
    test('home renders tracker and client-side navigation reaches calculator', async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('h1')).toHaveText('История откровений');
        await expect(page.locator('#tracker-welcome-title')).toHaveText('История пока пуста');

        await page.locator('.site-nav a', { hasText: 'Калькулятор' }).click();
        await expect(page).toHaveURL(/\/calculator$/);
        await expect(page.locator('h1')).toHaveText('Калькулятор откровений');

        await page.fill('input[name="pulls"]', '5');
        await page.fill('input[name="tickets"]', '2');
        await page.fill('input[name="crystals"]', '100');
        await page.fill('input[name="cost"]', '200');
        await page.click('[data-pull-calculator] button[type="submit"]');
        await expect(page.locator('[data-pull-calculator] output')).toHaveText('Нужно ещё 500 Reactor Crystals.');
    });

    test('character catalog filters characters and opens a case dialog', async ({ page }) => {
        await page.goto('/database/characters');
        const search = page.locator('#character-query');
        await expect(search).toBeVisible();
        const cards = page.locator('.character-card');
        await expect(cards.first()).toBeVisible();

        await search.fill('Золушка');
        await expect(cards.filter({ visible: true })).toHaveCount(1);
        const card = cards.filter({ visible: true }).first();
        await expect(card).toContainText('Золушка');

        await card.click();
        const dialog = page.locator('.case-dialog[open]');
        await expect(dialog).toBeVisible();
        await expect(dialog.locator('.case-file')).toHaveCSS('background-image', 'none');
        await expect(dialog.locator('h1')).toContainText('Золушка');
        await expect(dialog.locator('[data-collection-entry-widget]')).toBeVisible();
        await expect(dialog.locator('#character-level')).toBeVisible();
        await dialog.locator('.case-close').click();
        await expect(page.locator('.case-dialog')).not.toHaveAttribute('open', '');
    });

    test('character stats slider uses exact DB values before and after potential break', async ({ page }) => {
        await page.goto('/library/character/detective');
        await expect(page.locator('[data-collection-entry-widget]')).toBeVisible();
        const slider = page.locator('#character-level');
        await expect(slider).toHaveValue('1');
        await expect(slider).toHaveAttribute('aria-valuetext', '10 уровень');
        await slider.press('Home');
        await expect(slider).toHaveAttribute('aria-valuetext', '1 уровень');
        await slider.press('ArrowRight');
        await expect(slider).toHaveAttribute('aria-valuetext', '10 уровень');
        await slider.press('ArrowRight');
        await expect(slider).toHaveAttribute('aria-valuetext', '20 уровень');
        await expect(page.locator('[data-stat="health"] strong')).toHaveText(/1[\s\u00a0]369/);
        await page.getByRole('button', { name: 'После повышения' }).click();
        await expect(page.locator('[data-stat="health"] strong')).toHaveText(/1[\s\u00a0]648/);
        await expect(page.locator('[data-stat="attack"] strong')).toHaveText('147');
        await expect(page.locator('[data-stat="defense"] strong')).toHaveText('175');
        await slider.press('End');
        await expect(slider).toHaveAttribute('aria-valuetext', '80 уровень');
        await expect(page.locator('[data-stat="health"] strong')).toHaveText(/5[\s\u00a0]145/);
        await expect(page.getByRole('button', { name: 'После повышения' })).toHaveCount(0);
    });

    test('client error reporter posts errors to the monitoring endpoint', async ({ page }) => {
        await page.goto('/');
        const requestPromise = page.waitForRequest((request) => request.url().endsWith('/client-errors') && request.method() === 'POST');
        await page.evaluate(() => {
            setTimeout(() => {
                throw new Error('E2E smoke error');
            }, 0);
        });
        const request = await requestPromise;
        const payload = request.postDataJSON();
        expect(payload.message).toBe('E2E smoke error');
        expect(payload.kind).toBe('error');
        expect(payload.url).not.toContain('?');
        const response = await request.response();
        expect(response.status()).toBe(204);
    });

    test('key pages load without serious or critical axe violations', async ({ page }) => {
        test.setTimeout(60000);
        for (const path of ['/', '/database/characters', '/calculator', '/settings']) {
            await page.goto(path);
            await page.waitForLoadState('networkidle');
            const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
            const blocking = results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact));
            expect(blocking, `${path}: ${blocking.map((violation) => `${violation.id} (${violation.nodes.length})`).join(', ')}`).toEqual([]);
        }
    });
});

test('analytics consent is explicit, persistent and can be refused in settings', async ({page}) => {
    await page.goto('/');
    const key = 'silverpass-analytics-consent-v1';
    const notice = page.locator('[data-cookie-notice]');
    await expect(notice).toBeVisible();
    expect(await page.evaluate(key => localStorage.getItem(key), key)).toBeNull();
    await notice.getByRole('button', {name:'Только необходимые'}).click();
    await expect(notice).toBeHidden();
    expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('declined');
    await page.goto('/settings');
    await expect(notice).toBeHidden();
    await page.locator('main [data-cookie-open]').click();
    const dialog = page.locator('[data-cookie-dialog]');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', {name:'Разрешить аналитику'}).click();
    expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('accepted');
    await page.locator('main [data-cookie-open]').click();
    await dialog.getByRole('button', {name:'Только необходимые'}).click();
    expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('declined');
});

test('interactive map offers contextual help without replacing map filters', async ({page}) => {
    await page.goto('/map');
    const help = page.locator('.map-guide-details');
    await expect(help.locator('summary')).toBeVisible();
    await expect(page.locator('.map-category-card').first()).toBeVisible();
    await help.locator('summary').click();
    await expect(help).toHaveAttribute('open', '');
    await expect(help.getByRole('heading', {name:'Город и канализация'})).toBeVisible();
    await expect(help.getByRole('link', {name:'Все гайды Silver Palace'})).toHaveAttribute('href', /\/guides$/);
});

test('timeline version entries render without the removed synthetic city backdrop', async ({ page }) => {
    await page.goto('/timeline');
    const event = page.locator('.timeline-slot--version .timeline-event').first();
    await expect(event).toBeAttached();
    await expect.poll(() => event.evaluate(element => getComputedStyle(element, '::before').backgroundImage)).toBe('none');
    await event.click();
    await expect(page.locator('.timeline-dialog[open] h2')).toBeVisible();
});
