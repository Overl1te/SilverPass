export async function request(url, method = 'GET', data) {
    const isForm = data instanceof FormData;
    const response = await fetch(url, { method, headers: { Accept: 'application/json', 'X-Admin-Token': localStorage.getItem('admin_access_token') ?? '', ...(isForm ? {} : { 'Content-Type': 'application/json' }), 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content }, body: data === undefined ? undefined : isForm ? data : JSON.stringify(data) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.errors ? Object.values(result.errors).flat().join(' ') : result.message || 'Не удалось выполнить запрос.');
    return result;
}
