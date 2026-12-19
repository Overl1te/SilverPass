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
        try { data = await response.json(); } catch { throw new Error('Сайт вернул ответ неизвестного формата.'); }
        if (response.ok) return data;
        if (!data?.retryable || attempt === 2) throw new Error(data?.message || 'Не удалось загрузить историю.');
        onRetry();
        await wait(1000 * (attempt + 1));
    }
}

