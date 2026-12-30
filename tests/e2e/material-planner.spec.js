import {test, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({page}) => {
    await page.addInitScript(() => {
        localStorage.setItem('silverpass-analytics-consent-v1', 'declined');
    });
});

test('material planner merges character costs, tracks owned materials and persists the plan', async ({page}) => {
    await page.goto('/planner');
    await expect(page.locator('h1')).toHaveText('Планировщик материалов');
    await expect(page.locator('.mp-pick')).toHaveCount(20);
    await expect(page.locator('.mp-summary-empty')).toContainText('План пуст');
    await expect(page.locator('.mp-summary-empty')).toContainText('0%');

    await page.locator('[data-character="alf"]').click();
    await expect(page.locator('[data-character="alf"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-goal="alf"]')).toBeVisible();
    await expect(page.locator('[data-goal="alf"] .mp-goal-ounce')).toContainText(/1[\s\u00a0]894[\s\u00a0]500/);
    await expect(page.locator('[data-progress-percent]')).toHaveText('0%');
    await expect(page.locator('[data-ounce-left]')).toHaveText(/1[\s\u00a0]894[\s\u00a0]500/);
    await expect(page.locator('.mp-material')).toHaveCount(13);

    await page.locator('[data-goal="alf"] [data-field="break-from"]').selectOption('1');
    await page.locator('[data-goal="alf"] [data-field="extras"]').uncheck();
    for (let index = 0; index < 4; index += 1) {
        await page.locator(`[data-goal="alf"] [data-field="skill-${index}-to"]`).selectOption('1');
    }
    await expect(page.locator('[data-goal="alf"] .mp-goal-ounce')).toContainText(/348[\s\u00a0]000/);
    await expect(page.locator('.mp-material')).toHaveCount(6);
    await expect(page.locator('[data-plan-status]')).toContainText(/162/);
    await expect(page.locator('[data-plan-status]')).toContainText('предмета');

    await page.locator('[data-complete="rectified-high-temp-concentrate"]').click();
    await expect(page.locator('[data-owned="rectified-high-temp-concentrate"]')).toHaveValue('46');
    await expect(page.locator('[data-plan-status]')).toContainText(/116/);
    await expect(page.locator('[data-progress-percent]')).toHaveText('28%');
    await expect(page.locator('[data-ounce-left]')).toHaveText(/348[\s\u00a0]000/);

    await page.reload();
    await expect(page.locator('[data-character="alf"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-goal="alf"] [data-field="break-from"]')).toHaveValue('1');
    await expect(page.locator('[data-goal="alf"] [data-field="extras"]')).not.toBeChecked();
    await expect(page.locator('[data-owned="rectified-high-temp-concentrate"]')).toHaveValue('46');
    await expect(page.locator('[data-progress-percent]')).toHaveText('28%');

    await page.getByRole('button', {name: 'Начать заново'}).click();
    await expect(page.locator('[data-character="alf"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.mp-summary-empty')).toContainText('План пуст');
    await page.reload();
    await expect(page.locator('.mp-pick.is-selected')).toHaveCount(0);
});

test('material planner preselects a character from the query string and supports stepper controls', async ({page}) => {
    await page.goto('/planner?character=cinderella');
    await expect(page.locator('[data-character="cinderella"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-goal="cinderella"]')).toBeVisible();
    await expect(page.locator('[data-goal="cinderella"]')).toContainText('Игнис · Отступник');
    await expect(page.locator('[data-plan-status]')).toContainText(/414/);

    const stepper = page.locator('.mp-material[data-material="ounce"] .mp-stepper');
    await stepper.getByRole('button', {name: /На одну больше/}).click();
    await expect(page.locator('[data-owned="ounce"]')).toHaveValue('1');
    await stepper.getByRole('button', {name: /На одну меньше/}).click();
    await expect(page.locator('[data-owned="ounce"]')).toHaveValue('');
    await page.locator('[data-owned="ounce"]').fill('1500');
    await expect(page.locator('[data-owned="ounce"]')).toHaveValue('1500');
    await expect(page.locator('[data-ounce-left]')).toHaveText(/1[\s\u00a0]893[\s\u00a0]000/);

    await page.locator('[data-character="cinderella"]').click();
    await expect(page.locator('.mp-summary-empty')).toContainText('План пуст');
});

test('all twelve Method nodes and passive contribute to the full budget and correct boss item', async ({page}) => {
    await page.goto('/planner?character=cordelia');
    const goal = page.locator('[data-goal="cordelia"]');
    const extras = goal.locator('[data-field="extras"]');
    const boss = page.locator('[data-material="embryo-in-a-bottle"]');
    await expect(extras).toBeChecked();
    await expect(goal.locator('.mp-goal-ounce')).toContainText(/1[\s\u00a0]894[\s\u00a0]500/);
    await expect(boss.locator('.mp-material-left')).toHaveText('Осталось: 50');
    await expect(page.locator('[data-plan-status]')).toContainText(/414/);
    await extras.uncheck();
    await expect(goal.locator('.mp-goal-ounce')).toContainText(/1[\s\u00a0]555[\s\u00a0]000/);
    await expect(boss.locator('.mp-material-left')).toHaveText('Осталось: 36');
    await expect(page.locator('[data-plan-status]')).toContainText(/357/);
    await extras.check();
    await expect(goal.locator('.mp-goal-ounce')).toContainText(/1[\s\u00a0]894[\s\u00a0]500/);
});

test('FAQ uses collapsible details spoilers', async ({page}) => {
    await page.goto('/planner');
    const first = page.locator('.mp-faq-item').first();
    await expect(first).not.toHaveAttribute('open', '');
    await first.locator('summary').click();
    await expect(first).toHaveAttribute('open', '');
    await expect(first.locator('p')).toContainText('1 894 500 унций');
});

test('material planner page has no serious or critical axe violations', async ({page}) => {
    test.setTimeout(60000);
    await page.goto('/planner');
    await page.waitForSelector('.mp-shell');
    const empty = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(empty.violations.filter(violation => ['serious', 'critical'].includes(violation.impact))).toEqual([]);

    await page.locator('[data-character="alf"]').click();
    await expect(page.locator('[data-goal="alf"]')).toBeVisible();
    const planned = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(planned.violations.filter(violation => ['serious', 'critical'].includes(violation.impact))).toEqual([]);
});
