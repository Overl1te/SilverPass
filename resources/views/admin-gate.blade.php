<!doctype html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>Страница не найдена</title>
</head>
<body>
    <h1>404 — Страница не найдена</h1>
    <p>Проверьте адрес или вернитесь на <a href="/">главную страницу</a>.</p>
@if(app()->environment('local') && request()->isSecure() && in_array(request()->getHost(), ['localhost', '127.0.0.1'], true) && in_array(request()->server('REMOTE_ADDR'), ['127.0.0.1', '::1'], true))
    <section>
        <h2>Локальная админка</h2>
        <p>Введите значение ADMIN_ACCESS_TOKEN из локального файла .env. Затем войдите с почтой и паролем администратора.</p>
        <form id="local-admin-access">
            <label>Ключ доступа <input name="token" type="password" autocomplete="off" required></label>
            <button type="submit">Открыть вход</button>
        </form>
        <p id="local-admin-error" role="alert"></p>
    </section>
    <script>
        document.getElementById('local-admin-access').addEventListener('submit', async (event) => {
            event.preventDefault();
            const field = event.currentTarget.elements.token;
            const token = field.value;
            field.value = '';
            try {
                const response = await fetch('/admin/page', { headers: { 'X-Admin-Token': token }, cache: 'no-store' });
                if (!response.ok) throw new Error('Не удалось открыть админку. Проверьте ключ доступа.');
                const html = await response.text();
                localStorage.setItem('admin_access_token', token);
                document.open();
                document.write(html);
                document.close();
            } catch (error) {
                document.getElementById('local-admin-error').textContent = error.message;
            }
        });
    </script>
@endif
<script>
    try {
        const token = localStorage.getItem('admin_access_token');
        if (token) {
            fetch('/admin/page', { headers: { 'X-Admin-Token': token }, cache: 'no-store' })
                .then(response => response.ok ? response.text() : null)
                .then(html => {
                    if (html !== null) {
                        document.open();
                        document.write(html);
                        document.close();
                    }
                }).catch(() => {});
        }
    } catch (error) {
        // Storage can be unavailable in restricted browser contexts.
    }
</script>

</body>
</html>
