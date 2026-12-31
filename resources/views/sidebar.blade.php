@php
    $navigation = [
        ['home', ['home'], 'Трекер откровений', 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z'],
        ['characters.index', ['characters.index', 'catalog.*'], 'База данных', 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 21v-2a7 7 0 0 1 14 0v2'],
        ['tier-list', ['tier-list'], 'Тир-лист', 'M4 5h16M4 12h16M4 19h16M8 3v4m4 3v4m4 3v4'],
        ['calculator', ['calculator'], 'Калькулятор', 'M5 3h14v18H5zM8 8h8m-8 5h2m4 0h2m-8 4h2m4 0h2'],
        ['dossier', ['dossier'], 'Моё досье', 'M4 5h16v15H4zM8 5V3h8v2M8 11h8m-8 4h8'],
        ['planner', ['planner'], 'Планировщик', 'M6 4h12v16H6zM9 9h6M9 13h6M9 17h4'],
        ['achievements', ['achievements', 'quests'], 'Прогресс', 'M5 4h14v16H5zM8 8l2 2 3-3m-5 8 2 2 3-3m2-5h2m-2 7h2'],
        ['guides', ['guides'], 'Гайды', 'M4 5a3 3 0 0 1 3-3h13v17H7a3 3 0 0 0-3 3zM4 5v17m4-15h8m-8 4h8'],
        ['promocodes', ['promocodes'], 'Промокоды', 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM12 7v10'],
        ['map', ['map'], 'Интерактивная карта', 'M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3zM9 3v15m6-12v15'],
        ['timeline', ['timeline'], 'Лента событий', 'M4 6h16v15H4zM8 3v6m8-6v6M4 11h16'],
        ['banner-schedule', ['banner-schedule'], 'Расписание баннеров', 'M5 3h14v18l-7-4-7 4zM9 8h6M9 11h6'],
        ['settings', ['settings'], 'Настройки', 'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6'],
    ];
@endphp
<script>document.body.classList.add('sidebar-enhanced');</script>
<button type="button" class="sidebar-toggle" aria-controls="site-navigation" aria-expanded="false" aria-label="Открыть меню" data-nav-toggle hidden>
    <span class="sidebar-toggle-icon" aria-hidden="true"><span></span><span></span><span></span></span>
</button>
<aside class="site-sidebar" aria-label="Боковая панель">
    <div class="sidebar-top">
        <a class="wordmark" href="{{ route('home') }}" aria-label="SilverPass — главная"><img class="brand-icon" src="{{ asset('images/silverpass.svg') }}" alt="" width="160" height="28"></a>
    </div>
    <nav id="site-navigation" class="site-nav" aria-label="Основная навигация">
        @foreach($navigation as [$route, $activeRoutes, $label, $icon])
            @php
                $librarySection = request()->routeIs('library.show') ? match (request()->route('type')) {
                    'character' => 'characters.index',
                    'motive', 'agnisia', 'insight', 'catalyst', 'gift', 'material', 'enemy' => 'characters.index',
                    'guide' => 'guides',
                    'promo' => 'promocodes',
                    default => null,
                } : null;
            @endphp
            <a href="{{ route($route) }}" title="{{ $label }}" aria-label="{{ $label }}" @if(request()->routeIs(...$activeRoutes) || $librarySection === $route) aria-current="{{ request()->routeIs($route) ? 'page' : 'true' }}" @endif>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{{ $icon }}"/></svg>
                <span class="site-nav-label">{{ $label }}</span>
            </a>
        @endforeach
    </nav>
    <button type="button" class="sidebar-search" data-global-search-open aria-label="Поиск Ctrl K" aria-keyshortcuts="Control+K Meta+K" title="Поиск (Ctrl+K)">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <span class="site-nav-label">Поиск</span>
        <kbd aria-hidden="true">Ctrl K</kbd>
    </button>
    <button type="button" class="sidebar-collapse" data-sidebar-collapse aria-pressed="false" aria-label="Свернуть боковую панель" title="Свернуть боковую панель"><span aria-hidden="true">‹</span></button>
    <p class="sidebar-caption">Фанатский архив Silver Palace</p>
</aside>
<button type="button" class="sidebar-backdrop" data-sidebar-backdrop tabindex="-1" aria-label="Закрыть меню"></button>
