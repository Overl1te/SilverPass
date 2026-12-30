import { test, expect, chromium } from '@playwright/test';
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
        await expect(page.locator('[data-pull-calculator] output')).toHaveText('Нужно ещё 500 кристаллов реактора.');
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
    await expect(notice.getByRole('heading', { name: 'Cookies и аналитика' })).toBeVisible();
    await expect(notice.getByRole('link', { name: 'Политика cookies' })).toHaveAttribute('href', /\/cookies$/);
    const necessary = notice.getByRole('button', { name: 'Только необходимые' });
    const accept = notice.getByRole('button', { name: 'Разрешить аналитику' });
    const [left, right] = await Promise.all([necessary.boundingBox(), accept.boundingBox()]);
    expect(left.y).toBeCloseTo(right.y, 0);
    expect(left.width).toBeCloseTo(right.width, 0);
    expect(left.height).toBeGreaterThanOrEqual(44);
    await expect(necessary).toHaveCSS('background-image', 'none');
    await expect(accept).toHaveCSS('background-color', await necessary.evaluate(button => getComputedStyle(button).backgroundColor));
    expect(await page.evaluate(key => localStorage.getItem(key), key)).toBeNull();
    await notice.getByRole('button', {name:'Только необходимые'}).click();
    await expect(notice).toBeHidden();
    expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('declined');
    await page.goto('/settings');
    await expect(notice).toBeHidden();
    await page.locator('main [data-cookie-open]').click();
    const dialog = page.locator('[data-cookie-dialog]');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-analytics-status]')).toHaveText('Аналитика выключена.');
    await dialog.getByRole('button', { name: 'Закрыть' }).click();
    expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('declined');
    await page.locator('main [data-cookie-open]').click();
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
    await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
    await page.goto('/timeline');
    const event = page.locator('.timeline-slot--version .timeline-event').first();
    await expect(event).toBeAttached();
    await expect(page.locator('.site-footer')).toBeHidden();
    await expect.poll(() => event.evaluate(element => getComputedStyle(element, '::before').backgroundImage)).toBe('none');
    await event.click();
    await expect(page.locator('.timeline-dialog[open] h2')).toBeVisible();
});


test('timeline preserves the visual calendar and shows current event details', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
    await page.setViewportSize({width: 360, height: 800});
    await page.goto('/timeline');
    await expect(page.locator('.timeline-chart')).toBeVisible();
    const item = page.getByRole('button', {name: /^Путеводитель по вылазкам,/});
    await item.click();
    await expect(page.locator('.timeline-dialog[open]')).toContainText('04:00 (сервер)');
    await expect(page.locator('.timeline-dialog[open]')).toContainText('7 января');
    await expect(page.locator('.timeline-dialog[open]').getByRole('link', {name: 'Источник ↗'})).toBeVisible();
    await page.getByRole('button', {name: 'Закрыть', exact:true}).click();
    await expect(page.locator('.timeline-dialog[open]')).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('timeline can be dragged horizontally with a mouse without opening events', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/timeline');
    const denyCookies = page.locator('[data-cookie-notice]').getByRole('button', { name: 'Только необходимые' });
    if (await denyCookies.isVisible().catch(() => false)) await denyCookies.click();

    const calendar = page.locator('.timeline-scroll');
    const event = page.locator('.timeline-slot--version .timeline-event').first();
    const dialog = page.locator('.timeline-dialog[open]');
    await expect(event).toBeVisible();
    await page.getByRole('button', { name: 'Сегодня', exact: true }).click();

    // Start the drag on the visible portion of a real event, not only empty grid space.
    const gridBox = await calendar.boundingBox();
    const eventBox = await event.boundingBox();
    const x = Math.floor(Math.min(gridBox.x + gridBox.width - 30, eventBox.x + eventBox.width - 10));
    const y = Math.floor(eventBox.y + eventBox.height / 2);
    expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.timeline-event'), { x, y })).toBe(true);
    const scrollLeft = () => calendar.evaluate(element => element.scrollLeft);
    const before = await scrollLeft();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 180, y, { steps: 12 });
    await expect(calendar).toHaveClass(/is-dragging/);
    await page.mouse.up();
    await expect.poll(scrollLeft).toBeGreaterThanOrEqual(before + 175);
    await expect(calendar).not.toHaveClass(/is-dragging/);
    await expect(dialog).toHaveCount(0);

    const after = await scrollLeft();
    await page.mouse.move(x - 180, gridBox.y + 20);
    await page.mouse.down();
    await page.mouse.move(x - 50, gridBox.y + 20, { steps: 10 });
    await page.mouse.up();
    await expect.poll(scrollLeft).toBeLessThanOrEqual(after - 125);
    await expect(dialog).toHaveCount(0);

    // Normal clicks and keyboard activation still open the event dialog.
    await event.click();
    await expect(dialog).toBeVisible();
    await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await event.focus();
    await event.press('Enter');
    await expect(dialog).toBeVisible();
    await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
});

test('the timeline omits its footer without removing it from other pages', async ({ page }) => {
    await page.goto('/timeline');
    await expect(page.locator('.site-footer')).toBeHidden();
    await page.locator('.site-nav a', {hasText:'Калькулятор'}).click();
    await expect(page).toHaveURL(/\/calculator$/);
    await expect(page.locator('.site-footer')).toBeVisible();
    await page.locator('.site-nav a', {hasText:'Лента событий'}).click();
    await expect(page).toHaveURL(/\/timeline$/);
    await expect(page.locator('.site-footer')).toBeHidden();
});

test('Metrika tag is absent until explicit consent and stays off after revocation', async ({}, testInfo) => {
    // Use the real local Laravel application through a loopback-only browser alias.
    // This exercises the production-host guard, while the Metrika endpoint is mocked.
    const local = new URL(testInfo.project.use.baseURL);
    expect(['127.0.0.1', 'localhost']).toContain(local.hostname);
    const origin = new URL(local);
    origin.hostname = 'silverpass.site';
    const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP silverpass.site 127.0.0.1', '--no-proxy-server'] });
    const context = await browser.newContext({ serviceWorkers: 'block' });
    let tagRequests = 0;
    await context.route('https://mc.yandex.ru/**', async route => {
        if (new URL(route.request().url()).pathname === '/metrika/tag.js') {
            tagRequests++;
        }
        await route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* mocked Metrika; no network events */' });
    });
    const page = await context.newPage();
    const consent = 'silverpass-analytics-consent-v1';
    const notice = page.locator('[data-cookie-notice]');
    const tag = page.locator('script[src*="mc.yandex.ru/metrika/tag.js"]');
    try {
        await page.goto(new URL('/', origin).href);
        await expect(page.locator('h1')).toHaveText('История откровений');
        await expect(notice).toBeVisible();
        await page.waitForLoadState('networkidle');
        expect(tagRequests).toBe(0);
        await expect(tag).toHaveCount(0);
        expect(await page.evaluate(() => typeof window.ym)).toBe('undefined');

        await notice.getByRole('button', { name: 'Только необходимые' }).click();
        await page.goto(new URL('/guides', origin).href);
        await page.waitForLoadState('networkidle');
        await expect(notice).toBeHidden();
        expect(tagRequests).toBe(0);
        await expect(tag).toHaveCount(0);

        await page.evaluate(key => localStorage.removeItem(key), consent);
        await page.goto(new URL('/', origin).href);
        await expect(notice).toBeVisible();
        await page.waitForLoadState('networkidle');
        expect(tagRequests).toBe(0);
        await notice.getByRole('button', { name: 'Разрешить аналитику' }).click();
        await expect.poll(() => tagRequests).toBe(1);
        await expect(tag).toHaveCount(1);
        expect(await page.evaluate(key => localStorage.getItem(key), consent)).toBe('accepted');
        expect(await page.evaluate(() => window.ym.a.map(call => call[1]))).toEqual(['init', 'hit']);

        await page.goto(new URL('/guides', origin).href);
        await expect(notice).toBeHidden();
        await expect.poll(() => tagRequests).toBe(2);
        expect(await page.evaluate(() => window.ym.a.map(call => call[1]))).toEqual(['init', 'hit', 'reachGoal']);

        await page.locator('.site-nav a', { hasText: 'Настройки' }).click();
        await expect(page).toHaveURL(/\/settings$/);
        await page.locator('main [data-cookie-open]').click();
        await page.locator('[data-cookie-dialog]').getByRole('button', { name: 'Только необходимые' }).click();
        await expect.poll(() => page.evaluate(key => localStorage.getItem(key), consent)).toBe('declined');
        await page.goto(new URL('/guides', origin).href);
        await page.waitForLoadState('networkidle');
        expect(tagRequests).toBe(2);
        await expect(tag).toHaveCount(0);
        expect(await page.evaluate(() => typeof window.ym)).toBe('undefined');
    } finally {
        await browser.close();
    }
});


test('official activation link has readable contrast in normal, hover and keyboard-focus states', async ({ page }) => {
    await page.goto('/promocodes');
    const activation = page.getByRole('link', { name: 'Официальная активация кода ↗' });
    await expect(activation).toBeVisible();
    const contrast = () => activation.evaluate(element => {
        const style = getComputedStyle(element);
        const luminance = value => {
            const channels = value.match(/[\d.]+/g).slice(0, 3).map(Number).map(channel => {
                const srgb = channel / 255;
                return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
        };
        const [text, background] = [luminance(style.color), luminance(style.backgroundColor)];
        return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
    });
    await expect(activation).toHaveCSS('background-image', 'none');
    expect(await contrast()).toBeGreaterThanOrEqual(4.5);
    await activation.hover();
    await expect(activation).toHaveCSS('background-color', 'rgb(234, 212, 170)');
    expect(await contrast()).toBeGreaterThanOrEqual(4.5);
    await page.mouse.move(0, 0);
    await page.keyboard.press('Tab');
    await activation.focus();
    await expect.poll(() => activation.evaluate(element => element.matches(':focus-visible'))).toBe(true);
    expect(await contrast()).toBeGreaterThanOrEqual(4.5);
});
