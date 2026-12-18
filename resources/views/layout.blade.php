<!doctype html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="@yield('description')">
    @yield('meta')
    <title>@yield('title') · SilverPass</title>
    <link rel="canonical" href="{{ rtrim(config('app.public_url'), '/').request()->getPathInfo() }}">
    <link rel="icon" type="image/png" href="{{ asset('images/red-rose-favicon-light.png') }}">
    <meta name="character-data-url" content="{{ route('characters.data') }}">
    <meta name="timeline-data-url" content="{{ route('timeline.data') }}">
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
</head>
<body class="archive-site">
    <a class="skip-link" href="#main">К содержанию</a>
    @include('sidebar')
    <div class="site-workspace">
        <aside class="cookie-notice" aria-label="Информация о cookies" data-cookie-notice hidden>
            <p><strong>Cookies на SilverPass</strong><br>Сайт использует технические cookies. История круток хранится в вашем браузере.</p>
            <div><a href="{{ route('legal.cookies') }}">Подробнее</a><button class="archive-button" type="button" data-cookie-dismiss>Понятно</button></div>
        </aside>
        <main id="main" @class(['content' => true, 'timeline-content' => request()->routeIs('timeline')])>
            @yield('content')
        </main>
        <footer class="site-footer">
            <div><a class="wordmark" href="{{ route('home') }}">Silver<span>Pass</span></a><p>SilverPass не связан с Elementa Games и создателями Silver Palace.<br>Silver Palace, игровые материалы и названия принадлежат соответствующим правообладателям.</p>@if(config('app.privacy_email'))<p>Поддержка: <a href="mailto:{{ config('app.privacy_email') }}">{{ config('app.privacy_email') }}</a></p>@endif</div>
            <nav aria-label="Документы сайта">
                <a href="{{ route('legal.privacy') }}">Конфиденциальность</a>
                <a href="{{ route('legal.cookies') }}">Cookies</a>
                <a href="{{ route('legal.terms') }}">Пользовательское соглашение</a>
                <button type="button" data-cookie-open hidden>Настройки cookies</button>
            </nav>
        </footer>
    </div>
    <dialog class="cookie-dialog" data-cookie-dialog aria-labelledby="cookie-heading">
        <h2 id="cookie-heading">Настройки cookies</h2>
        <p>Технические cookies поддерживают сессию и защищают запросы. Рекламных и аналитических cookies в приложении нет.</p>
        <p>Здесь можно снова показать уведомление. Хранение технических cookies настраивается в браузере.</p>
        <p><a href="{{ route('legal.cookies') }}">Политика использования cookies</a></p>
        <form method="dialog">
            <button class="archive-button archive-button--quiet" type="button" data-cookie-reset>Показать уведомление</button>
            <button class="archive-button" autofocus>Закрыть</button>
        </form>
    </dialog>
</body>
</html>


