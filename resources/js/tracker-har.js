export function parseHistoryHar(text) {
    let har;
    try { har = JSON.parse(text); } catch { throw new Error('Не удалось прочитать HAR-файл. Выберите файл, экспортированный из Reqable.'); }
    if (!Array.isArray(har?.log?.entries)) throw new Error('Это не HAR-файл с записанными запросами.');
    const regions = {asia:'976', hmt:'977', eu:'978', na:'979'};
    const pools = new Map();
    let role = '', world = '';
    for (const entry of har.log.entries) {
        let url;
        try { url = new URL(entry?.request?.url); } catch { continue; }
        const match = /^pd-release-(asia|hmt|eu|na)-gacha\.silverpalacegame\.com$/.exec(url.hostname);
        if (url.protocol !== 'https:' || !match || url.pathname !== '/gacha/redirect') continue;
        const currentRole = url.searchParams.get('role_id');
        const currentWorld = url.searchParams.get('world_id');
        const pool = url.searchParams.get('pool_id');
        if (!/^\d{1,30}$/.test(currentRole || '') || currentWorld !== regions[match[1]] || !['2001','1001','3001','1002','4001'].includes(pool)) continue;
        let body = entry?.response?.content?.text;
        if (typeof body !== 'string') continue;
        if (entry.response.content.encoding === 'base64') {
            try { body = atob(body); } catch { continue; }
        }
        const token = /GACHA_ACCESS_TOKEN\s*=\s*["']([A-Za-z0-9._~-]{1,4096})["']/.exec(body)?.[1];
        if (!token) continue;
        if (role && (role !== currentRole || world !== currentWorld)) throw new Error('В HAR найдены разные аккаунты или серверы. Запишите историю только одного аккаунта.');
        role = currentRole; world = currentWorld; pools.set(pool, token);
    }
    if (!pools.size) throw new Error('Ключи истории не найдены. Включите запись в Reqable, откройте историю баннеров и экспортируйте новый HAR-файл.');
    return [role, world, ...[...pools].map(([pool, token]) => `${pool}:${token}`)].join('|');
}
