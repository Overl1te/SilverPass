import { test, expect } from '@playwright/test';

const record = (name = 'Rex', level = 4) => ({item_name: name, level, date: '2026-12-25 12:00:00'});
const key = 'silver-palace.history.v1';
const readEntries = page => page.evaluate(storageKey => JSON.parse(localStorage.getItem(storageKey))?.entries ?? [], key);
const fakePage = (route, records, next_cursor = '') => route.fulfill({json: {records, next_cursor}});

test('new visitor imports Windows history and reimport does not duplicate records', async ({page}) => {
    await page.route('**/tracker/import-page', route => fakePage(route, [record(), record('The Blade Wind Mystery', 0)]));
    await page.goto('/');
    await page.getByRole('link', {name:'Импортировать историю', exact:true}).click();
    await page.getByRole('button', {name:'Windows', exact:true}).click();
    await page.locator('#tracker-import-keys').fill('123|978|1001:fake-test-token');
    await page.getByRole('button', {name:'Импортировать историю', exact:true}).click();
    await expect(page.getByRole('status').filter({hasText:'Новых записей: 2'})).toBeVisible();
    await expect(page.getByRole('link', {name:'Посмотреть историю'})).toBeVisible();
    await page.locator('#tracker-import-keys').fill('123|978|1001:fake-test-token');
    await page.getByRole('button', {name:'Импортировать историю', exact:true}).click();
    await expect(page.getByRole('status').filter({hasText:'Новых записей: 0; уже были: 2'})).toBeVisible();
    expect(await readEntries(page)).toHaveLength(2);
    await page.getByRole('link', {name:'Посмотреть историю'}).click();
    await expect(page.getByRole('button', {name:/Стандартный баннер/})).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.tracker-history-row')).toHaveCount(2);
    await expect(page.locator('.luck-card--5 .luck-card-primary strong')).toHaveText('50%');
});

test('Linux import saves only confirmed pages when the server repeats a cursor', async ({page}) => {
    await page.route('**/tracker/import-page', route => fakePage(route, [record()], '123'));
    await page.goto('/tracker/import?method=linux');
    await page.locator('#tracker-linux-keys').fill('123|978|2001:fake-test-token');
    await page.getByRole('button', {name:'Импортировать историю', exact:true}).click();
    await expect(page.getByRole('status').filter({hasText:'Импорт прерван'})).toContainText('Новых записей: 1');
    expect(await readEntries(page)).toHaveLength(1);
});

test('Android import accepts a synthetic link for NA and uses the returned banner', async ({page}) => {
    await page.route('**/tracker/import-url', route => route.fulfill({json:{role:'123',world:'979',pool:'1002',token:'fake-test-token'}}));
    await page.route('**/tracker/import-page', route => fakePage(route, [record('The Chivalry Mystery')]));
    await page.goto('/tracker/import?method=android');
    await expect(page.getByRole('button', {name:'Скопировать домен: Северная Америка'})).toBeVisible();
    await page.locator('#tracker-android-url').fill('https://pd-release-na-gacha.silverpalacegame.com/gacha/redirect?role_id=123&world_id=979&pool_id=1002');
    await page.getByRole('button', {name:'Импортировать историю', exact:true}).click();
    await expect(page.getByRole('status').filter({hasText:'Новых записей: 1'})).toBeVisible();
    expect(await readEntries(page)).toMatchObject([{account:'123 (979)',banner:'standard_weapon'}]);
});

test('iOS imports only game history from a synthetic HAR without uploading the file', async ({page}) => {
    const requests = [];
    await page.route('**/tracker/import-page', route => {
        requests.push(route.request().postDataJSON());
        return fakePage(route, [record()]);
    });
    await page.goto('/tracker/import?method=ios');
    const har = {log:{entries:[{
        request:{url:'https://pd-release-eu-gacha.silverpalacegame.com/gacha/redirect?world_id=978&role_id=123&pool_id=1001'},
        response:{content:{text:'var GACHA_ACCESS_TOKEN = "fake-test-token";'}},
    }, {request:{url:'https://example.com/unrelated'},response:{content:{text:'unrelated-private-synthetic-data'}}}]}};
    await page.locator('#tracker-har-file').setInputFiles({name:'history.har',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(har))});
    await expect(page.getByRole('status').filter({hasText:'Новых записей: 1'})).toBeVisible();
    expect(requests).toEqual([{world:'978',token:'fake-test-token',cursor:''}]);
    expect(await readEntries(page)).toHaveLength(1);
});
