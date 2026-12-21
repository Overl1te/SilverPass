export function inspectHistoryUrl(value) {
    let url;
    try {
        if (!/^https:\/\//i.test(value)) throw new Error();
        url = new URL(value);
    } catch {
        throw new Error('Введите корректную HTTPS-ссылку на историю.');
    }
    const match = /^pd-release-(asia|hmt|eu|na)-gacha\.silverpalacegame\.com$/.exec(url.hostname);
    if (!match || url.protocol !== 'https:' || url.port || url.pathname !== '/gacha/redirect') {
        throw new Error('Ссылка не похожа на адрес истории Silver Palace.');
    }
    const regions = {asia: '976', hmt: '977', eu: '978', na: '979'};
    const world = url.searchParams.get('world_id');
    const pool = url.searchParams.get('pool_id');
    if ((world !== null && world !== regions[match[1]]) || (pool !== null && !['2001', '1001', '3001', '1002', '4001'].includes(pool))) {
        throw new Error('Не удалось распознать регион или баннер в ссылке.');
    }
    return {region: match[1].toUpperCase(), pool};
}
