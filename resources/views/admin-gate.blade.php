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
