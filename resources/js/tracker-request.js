import { isHistoryDate } from './tracker-data.js';

export function createHistoryPageFetcher({ fetchPage = fetch, wait = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
    let requested = false;

    return async (url, options, callbacks = {}) => fetchHistoryPage(url, options, {
        ...callbacks,
        wait,
        fetchPage: async (...args) => {
            if (requested) await wait(1000);
            requested = true;
            return fetchPage(...args);
        },
    });
}

export async function fetchHistoryPage(url, options, { fetchPage = fetch, wait = ms => new Promise(resolve => setTimeout(resolve, ms)), onRetry = () => {} } = {}) {
    for (let attempt = 0; attempt < 3; attempt++) {
        let response;
        try {
            response = await fetchPage(url, options);
        } catch {
            if (attempt === 2) throw new Error('Не удалось связаться с сайтом. Проверьте подключение и попробуйте снова.');
            onRetry();
            await wait(1000 * (attempt + 1));
            continue;
        }
        let data;
        try { data = await response.json(); } catch {
            if (![502, 503, 504].includes(response.status) || attempt === 2) throw new Error('Сайт вернул ответ неизвестного формата.');
            onRetry();
            await wait(1000 * (attempt + 1));
            continue;
        }
        if (response.ok) return data;
        if (!data?.retryable || attempt === 2) throw new Error(data?.message || 'Не удалось загрузить историю.');
        onRetry();
        await wait(1000 * (attempt + 1));
    }
}


// Validate the full page before adding any records or updating occurrence counts.
export function validateHistoryPage(data, seenCursors, currentCount) {
    const levels = {'0':3, '1':4, '2':4, '3':5, '4':5};
    if (!Array.isArray(data?.records)) throw new Error('Игра вернула неожиданный ответ.');
    const cursor = data.next_cursor == null || data.next_cursor === 0 ? '' : String(data.next_cursor);
    if (cursor && (!/^\d{1,100}$/.test(cursor) || seenCursors.has(cursor))) throw new Error('Не удалось перейти к следующей странице истории.');
    if (currentCount + data.records.length > 100000) throw new Error('История слишком большая для импорта.');
    const rows = data.records.map(row => {
        const level = String(row?.level);
        if (!Object.hasOwn(levels, level) || typeof row.item_name !== 'string' || !row.item_name.trim() || row.item_name.length > 150
            || typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(row.date)
            || !isHistoryDate(row.date.replace(' ', 'T'))) throw new Error('Не удалось распознать запись истории.');
        return {name: row.item_name, rawDate: row.date, level, rarity: levels[level], date: row.date.replace(' ', 'T')};
    });
    return {cursor, rows};
}
