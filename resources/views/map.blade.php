@extends('layout')
@section('title', 'Интерактивная карта')
@section('description', 'Интерактивная карта Сильвернии с метками и прогрессом.')
@section('seo_title', 'Интерактивная карта Silver Palace — карта Сильвернии')
@section('seo_description', 'Интерактивная карта Silver Palace: исследуйте Сильвернию, ищите метки и сохраняйте прогресс в браузере.')
@section('content')
<section class="map-page" id="interactive-map" data-assets="{{ asset('images/map') }}">
<h1 class="map-screen-title">Интерактивная карта Сильвернии</h1>
<div class="map-layout"><button class="map-panel-toggle" type="button" data-map-panel-toggle aria-controls="map-filter-panel" aria-expanded="true"><span aria-hidden="true">☰</span> Метки</button><aside id="map-filter-panel" class="map-filters" aria-label="Фильтры меток">
    <div class="map-filter-head"><div><span class="map-filter-kicker">КАРТА СИЛЬВЕРНИИ</span><h2>Метки</h2></div><span class="map-filter-total" data-map-filter-total></span><button class="map-panel-close" type="button" data-map-panel-close aria-label="Скрыть панель меток">×</button></div>
    <div class="map-filter-controls"><input type="search" placeholder="Поиск меток…" aria-label="Поиск категорий" data-map-search><div class="map-filter-actions"><label class="map-hide-found"><input type="checkbox" data-map-hide-found><span>Скрыть найденные</span></label><button type="button" data-map-all>Скрыть все</button></div></div>
    <div class="map-progress-panel" aria-label="Прогресс исследования">
        <p class="map-progress" data-map-progress role="status">Прогресс загружается…</p>
        <div class="map-progress-bar" aria-hidden="true"><span data-map-progress-bar></span></div>
        <div class="map-progress-actions">
            <button type="button" data-map-export>Экспорт прогресса</button>
            <label class="map-import-label">Импорт прогресса<input type="file" accept="application/json,.json" data-map-import></label>
            <button type="button" data-map-clear>Сбросить</button>
        </div>
        <p class="map-progress-status" data-map-progress-status role="status"></p>
    </div>
    <div class="map-filter-list" data-map-categories tabindex="0" aria-label="Категории меток"></div>
    <div class="map-filter-scroll-hint" aria-hidden="true">↓ Прокрутите список меток</div>
</aside>
<div class="map-main"><div class="map-toolbar"><a href="{{ route('home') }}" class="map-home-link" data-no-navigation aria-label="На главную SilverPass">Silver<span>Pass</span></a><details class="map-level-menu" data-map-level-menu><summary><span class="map-level-icon" aria-hidden="true">▱</span><span><small>УРОВЕНЬ</small><strong data-map-level-name>Город</strong></span><span aria-hidden="true">⌄</span></summary><div class="map-level-options" role="group" aria-label="Уровни карты"><p>ПОВЕРХНОСТЬ</p><button type="button" data-map-level="0" aria-pressed="true">Город</button><p>КАНАЛИЗАЦИЯ</p><button type="button" data-map-level="1" aria-pressed="false">Центральный тороид</button><button type="button" data-map-level="2" aria-pressed="false">Южная церковь</button><button type="button" data-map-level="3" aria-pressed="false">Северная церковь</button><button type="button" data-map-level="4" aria-pressed="false">Луга</button></div></details><span data-map-count></span><span class="map-zoom-controls" role="group" aria-label="Масштаб карты"><button type="button" data-map-zoom="out" aria-label="Отдалить">−</button><button type="button" data-map-zoom="in" aria-label="Приблизить">+</button></span><button type="button" data-map-reset>Весь уровень</button></div><div class="map-floor-controls" data-map-floor-controls hidden><div class="map-floor-control-heading"><span>ЦЕНТРАЛЬНЫЙ ТОРОИД</span><strong>Этаж</strong></div><div class="map-floor-buttons" role="group" aria-label="Этаж канализации"><button type="button" data-map-subfloor="1" aria-pressed="true">1</button><button type="button" data-map-subfloor="2" aria-pressed="false">2</button><button type="button" data-map-subfloor="3" aria-pressed="false">3</button><button type="button" data-map-subfloor="4" aria-pressed="false">4</button></div><p>Для меток этаж пока не указан · Схемы: <a href="https://silverpalacetracker.com/en/map" target="_blank" rel="noopener noreferrer">Silver Palace Tracker</a></p></div><div class="map-viewport" data-map-viewport aria-label="Карта: перетаскивайте для перемещения, прокручивайте для масштаба"><div class="map-stage" data-map-stage><img data-map-base alt="Карта Сильвернии" draggable="false"><img data-map-overlay alt="" draggable="false"><div data-map-markers></div></div><div class="map-detail" data-map-detail hidden></div></div><p class="map-hint">Перетащите карту, чтобы переместиться. Колёсико мыши меняет масштаб; нажмите на метку для подробностей.</p></div></div>
</section>
@endsection
