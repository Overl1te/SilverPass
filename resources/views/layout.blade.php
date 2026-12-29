<!doctype html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    @php
        $pageTitle = trim(html_entity_decode($__env->yieldContent('seo_title') ?: $__env->yieldContent('title'), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        $pageDescription = trim(html_entity_decode($__env->yieldContent('seo_description') ?: $__env->yieldContent('description'), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        $canonicalUrl = rtrim(config('app.public_url'), '/').request()->getPathInfo();
        $structuredData = \App\Http\StructuredData::forPage(request()->route()->getName(), $pageTitle, $pageDescription, $canonicalUrl, $entries ?? null, $placements ?? null, $entry ?? null, $timelineEvents ?? null);
    @endphp
    <meta name="description" content="{{ $pageDescription }}">
    @if(request()->routeIs('settings', 'legal.privacy', 'legal.cookies', 'legal.terms') || (request()->routeIs('library.show') && request()->route('type') === 'promo'))
        <meta name="robots" content="noindex, follow">
    @endif
    @yield('meta')
    <title>{{ $pageTitle }} · SilverPass</title>
    <link rel="canonical" href="{{ $canonicalUrl }}">
    <meta property="og:type" content="{{ request()->routeIs('library.show') && ($entry->type ?? null) === 'guide' ? 'article' : 'website' }}">
    @if(request()->routeIs('library.show') && ($entry->type ?? null) === 'guide' && ($modifiedAt = \App\Http\StructuredData::entryModifiedAt($entry)))
        <meta property="article:modified_time" content="{{ $modifiedAt }}">
    @endif
    @if(request()->routeIs('library.show') && ($entry->type ?? null) === 'guide' && ! empty($entry->published_at))
        <meta property="article:published_time" content="{{ (new \DateTimeImmutable($entry->published_at, new \DateTimeZone('UTC')))->format(DATE_ATOM) }}">
    @endif
    <meta property="og:site_name" content="SilverPass">
    <meta property="og:title" content="{{ $pageTitle }} · SilverPass">
    <meta property="og:description" content="{{ $pageDescription }}">
    <meta property="og:url" content="{{ $canonicalUrl }}">
    @hasSection('og_image')
        @yield('og_image')
    @else
        <meta property="og:image" content="{{ rtrim(config('app.public_url'), '/') }}/images/og-default.jpg">
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:image" content="{{ rtrim(config('app.public_url'), '/') }}/images/og-default.jpg">
    @endif
    <link rel="icon" type="image/png" sizes="64x64" href="{{ asset('images/silverpass-mascot-favicon-64.png') }}">
    <link rel="icon" type="image/png" sizes="192x192" href="{{ asset('images/icons/icon-192.png') }}">
    <link rel="apple-touch-icon" href="{{ asset('images/icons/apple-touch-icon.png') }}">
    <link rel="manifest" href="{{ asset('manifest.webmanifest') }}">
    <meta name="theme-color" content="#0c1219">
    @if($structuredData)
        <script type="application/ld+json">{!! json_encode($structuredData, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) !!}</script>
    @endif
    @if(request()->routeIs('home'))
        <link rel="preload" as="image" href="{{ asset('images/banners/limited-character-card.webp') }}" fetchpriority="high">
    @endif
    <meta name="character-data-url" content="{{ route('characters.data') }}">
    <meta name="timeline-data-url" content="{{ route('timeline.data') }}">
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
</head>
<body class="archive-site">
    <div id="tracker-yandex-sync" hidden></div>
    <a class="skip-link" href="#main">К содержанию</a>
    @include('sidebar')
    <div class="site-workspace">
        <aside class="cookie-notice" aria-labelledby="cookie-notice-heading" aria-describedby="cookie-notice-description" data-cookie-notice hidden>
            <h2 id="cookie-notice-heading">Cookies и аналитика</h2>
            <p id="cookie-notice-description">Необходимые cookies обеспечивают работу сайта. Яндекс Метрика включается только с вашего согласия. История откровений и ключи импорта не передаются в аналитику.</p>
            <a class="cookie-policy-link" href="{{ route('legal.cookies') }}">Политика cookies <span aria-hidden="true">↗</span></a>
            <div class="cookie-choices">
                <button class="cookie-choice" type="button" data-cookie-dismiss>Только необходимые</button>
                <button class="cookie-choice" type="button" data-cookie-accept>Разрешить аналитику</button>
            </div>
        </aside>
        <script>
            try {
                document.querySelector('[data-cookie-notice]').hidden = ['accepted', 'declined'].includes(localStorage.getItem('silverpass-analytics-consent-v1'));
            } catch {
                document.querySelector('[data-cookie-notice]').hidden = false;
            }
        </script>
        <main id="main" @class(['content' => true, 'timeline-content' => request()->routeIs('timeline')])>
            @yield('content')
        </main>
        <footer class="site-footer">
            <div><a class="wordmark" href="{{ route('home') }}">Silver<span>Pass</span></a><p>SilverPass не связан с Elementa Games и создателями Silver Palace.<br>Silver Palace, игровые материалы и названия принадлежат соответствующим правообладателям.</p></div>
            <section>
                <nav aria-label="Ссылки сайта">
                    <a href="{{ route('legal.privacy') }}">Конфиденциальность</a>
                    <a href="{{ route('legal.cookies') }}">Cookies</a>
                    <a href="{{ route('legal.terms') }}">Пользовательское соглашение</a>
                    <button type="button" data-cookie-open hidden>Настройки cookies</button>
                </nav>
                <p>@if(config('app.privacy_email'))Поддержка: <a href="mailto:{{ config('app.privacy_email') }}">{{ config('app.privacy_email') }}</a> <span class="footer-link-separator" aria-hidden="true">·</span> @endifИсходный код: <a href="https://github.com/Overl1te/SilverPass">GitHub</a></p>
            </section>
        </footer>
    </div>
    <dialog class="cookie-dialog cookie-preferences" data-cookie-dialog aria-labelledby="cookie-heading" aria-describedby="cookie-preferences-description">
        <h2 id="cookie-heading">Настройки cookies</h2>
        <p id="cookie-preferences-description">Необходимые cookies поддерживают сессию и защищают запросы. Аналитика Яндекс Метрики необязательна: реклама и запись действий пользователя отключены.</p>
        <p class="cookie-status"><span data-analytics-status></span> Вы можете изменить выбор в любое время.</p>
        <a class="cookie-policy-link" href="{{ route('legal.cookies') }}">Политика cookies <span aria-hidden="true">↗</span></a>
        <form method="dialog">
            <div class="cookie-choices">
                <button class="cookie-choice" type="button" data-cookie-dismiss>Только необходимые</button>
                <button class="cookie-choice" type="button" data-cookie-accept>Разрешить аналитику</button>
            </div>
            <button class="cookie-preferences-close" type="submit" autofocus>Закрыть</button>
        </form>
    </dialog>
    <script>
        if ('serviceWorker' in navigator && location.protocol === 'https:' && !['localhost', '127.0.0.1'].includes(location.hostname)) {
            window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
        }
    </script>
</body>
</html>


