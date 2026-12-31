@extends('layout')
@section('title', 'Интерактивная карта')
@section('description', 'Интерактивная карта Сильвернии с метками и прогрессом.')
@section('seo_title', 'Интерактивная карта Silver Palace (Сильвер Палас) — сундуки и сейфы')
@section('seo_description', 'Интерактивная карта Сильвернии в Silver Palace: сундуки, сейфы, загадки, омела, посылки, материалы, телепорты и канализация. Отмечайте найденные объекты и сохраняйте прогресс.')
@section('og_image')
    <meta property="og:image" content="{{ rtrim(config('app.public_url'), '/') }}/images/map/overview.webp">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image" content="{{ rtrim(config('app.public_url'), '/') }}/images/map/overview.webp">
@endsection
@section('content')
<section class="map-page" id="interactive-map" data-assets="{{ asset('images/map') }}" data-catalysts='@json($publishedCatalysts ?? [])' data-enemies='@json($publishedEnemies ?? [])'>
<h1 class="map-screen-title">Интерактивная карта Silver Palace — Сильверния</h1>
<div class="map-layout"><button class="map-panel-toggle" type="button" data-map-panel-toggle aria-controls="map-filter-panel" aria-expanded="true"><span aria-hidden="true">☰</span> Метки</button><aside id="map-filter-panel" class="map-filters" aria-label="Фильтры меток">
    <div class="map-filter-head"><div><span class="map-filter-kicker">КАРТА СИЛЬВЕРНИИ</span><h2>Метки</h2></div><span class="map-filter-total" data-map-filter-total></span><button class="map-panel-close" type="button" data-map-panel-close aria-label="Скрыть панель меток">×</button></div>
    <div class="map-filter-controls"><input type="search" placeholder="Поиск меток…" aria-label="Поиск категорий" data-map-search><div class="map-filter-actions"><label class="map-hide-found"><input type="checkbox" data-map-hide-found><span>Скрыть найденные</span></label><label class="map-hide-found map-group-toggle"><input type="checkbox" data-map-group checked><span>Группировать</span></label><button type="button" data-map-all>Скрыть все</button></div></div>
    <div class="map-progress-panel" aria-label="Прогресс исследования">
        <p class="map-progress" data-map-progress role="status">Прогресс загружается…</p>
        <div class="map-progress-bar" aria-hidden="true"><span data-map-progress-bar></span></div>
        <div class="map-progress-actions">
            <button type="button" data-map-export aria-label="Экспорт прогресса" title="Экспорт прогресса">Экспорт</button>
            <button type="button" data-map-import-trigger aria-label="Импорт прогресса" title="Импорт прогресса">Импорт</button>
            <button type="button" data-map-clear aria-label="Сбросить прогресс" title="Сбросить прогресс">Сброс</button>
            <input type="file" accept="application/json,.json" data-map-import hidden>
        </div>
        <p class="map-progress-status" data-map-progress-status role="status"></p>
        <p class="map-progress-rewards" data-map-crystal-progress hidden></p>
    </div>
    <div class="map-filter-list" data-map-categories tabindex="0" aria-label="Категории меток">
    <details class="map-extra-panel" data-map-district-panel hidden>
        <summary>Прогресс по кварталам</summary>
        <label for="map-district-select">Квартал</label>
        <select id="map-district-select" data-map-district aria-label="Квартал карты"><option value="all">Все кварталы</option></select>
        <p data-map-district-progress></p>
        <p class="map-extra-note">Учитываются метки с подтверждённым кварталом; не равно проценту исследования в игре. <a href="https://silverpalace.life/ru/map/" target="_blank" rel="noopener noreferrer">Источник сверки</a>.</p>
    </details>
    <details class="map-extra-panel" data-map-route-panel>
        <summary>Маршрут сбора</summary>
        <p class="map-extra-note">До 12 ближайших ненайденных меток выбранных категорий на текущем уровне. Порядок по прямой, без учёта дорог и препятствий.</p>
        <button type="button" data-map-route-build>Построить от центра карты</button>
        <button type="button" data-map-route-clear hidden>Очистить маршрут</button>
        <p data-map-route-status role="status"></p>
        <ol data-map-route-list></ol>
    </details>
        <details class="map-guide-details">
            <summary>Карта Silver Palace: сундуки, сейфы и ресурсы</summary>
            <p>Интерактивная карта Сильвернии объединяет более 4 100 меток в 35 категориях. Выберите нужные объекты, нажмите на метку для подробностей и отметьте найденное.</p>
            <h2>Что можно найти на карте</h2>
            <ul>
                <li>Обычные, изысканные, великолепные и праздничные сундуки; сейфы и загадки.</li>
                <li>Омела, ракушки, электрические ядра, белый песок и жидкое серебро.</li>
                <li>Потерянные посылки, документы, почтовые ящики, уличные слухи, унции и ящики с дополнительными предметами.</li>
                <li>Точки перемещения, магазины, подъёмники, контуры, достопримечательности, противники и поручения. Навигационные подъёмники не входят в прогресс находок.</li>
            </ul>
            <h2>Город и канализация</h2>
            <p>В меню уровней доступны город, Центральный тороид (четыре схемы этажей), Южная и Северная церкви и Луга. Выбирайте нужную схему в переключателе уровней. При выборе уровня карта сразу перемещается к нему. Снимите флажок «Группировать», чтобы показать все выбранные метки по отдельности. На схеме отмечены районы Риверсайд, Бриджхед, Мэдоу, Феликс, Модный и Финансовый кварталы и другие части города.</p>
            <h2>Награды за находки</h2>
            <p>Показываем награды только у меток, которые удалось сопоставить с игровыми данными по идентификатору и координатам. Сумма неотмеченных кристаллов не включает неподтверждённые места. Источники: <a href="https://silverpalace.life/ru/map/" target="_blank" rel="noopener noreferrer">SilverPalace.life</a> и <a href="https://tooltip.gg/ru/silver-palace/map/" target="_blank" rel="noopener noreferrer">Tooltip</a>.</p>
            <h2>Как сохранить прогресс</h2>
            <p>Включите «Скрыть найденные», чтобы оставить только ещё не посещённые метки. Прогресс сохраняется в браузере. В панели меток можно выгрузить JSON и импортировать его на другом устройстве; ссылка на выбранную точку копируется из карточки объекта.</p>
            @include('related-links', ['relatedEntries' => $relatedEntries, 'relatedTools' => ['guides' => 'Все гайды Silver Palace', 'characters.index' => 'База персонажей', 'promocodes' => 'Промокоды и награды']])
        </details>
        <noscript><p>Для фильтров, масштабирования и отметок прогресса включите JavaScript. <a href="{{ asset('images/map/overview.webp') }}">Открыть обзорную карту Сильвернии</a>.</p></noscript>
    </div>
    <div class="map-filter-scroll-hint" aria-hidden="true">↓ Прокрутите список меток</div>
</aside>
<div class="map-filter-backdrop" data-map-panel-backdrop aria-hidden="true"></div>
<div class="map-main">
    <div class="map-toolbar">
        <a href="{{ route('home') }}" class="map-home-link" data-no-navigation aria-label="На главную SilverPass">Silver<span>Pass</span></a>
        <span data-map-count></span>
        <span class="map-zoom-controls" role="group" aria-label="Масштаб карты"><button type="button" data-map-zoom="out" aria-label="Отдалить">−</button><button type="button" data-map-zoom="in" aria-label="Приблизить">+</button></span>
        <button type="button" data-map-reset>Весь уровень</button>
        <details class="map-level-menu" data-map-level-menu>
            <summary><span class="map-level-icon" aria-hidden="true">▱</span><span><small>УРОВЕНЬ</small><strong data-map-level-name>Город</strong></span><span aria-hidden="true">⌄</span></summary>
            <div class="map-level-options" role="group" aria-label="Уровни карты">
                <p>ПОВЕРХНОСТЬ</p>
                <button type="button" data-map-level="0" aria-pressed="true">Город</button>
                <p>КАНАЛИЗАЦИЯ</p>
                <button type="button" data-map-level="1" aria-pressed="false">Центральный тороид</button>
                <div class="map-floor-buttons" role="group" aria-label="Этаж канализации Центрального тороида">
                    <button type="button" data-map-subfloor="1" aria-pressed="false" aria-label="Центральный тороид, этаж 1">1</button>
                    <button type="button" data-map-subfloor="2" aria-pressed="false" aria-label="Центральный тороид, этаж 2">2</button>
                    <button type="button" data-map-subfloor="3" aria-pressed="false" aria-label="Центральный тороид, этаж 3">3</button>
                    <button type="button" data-map-subfloor="4" aria-pressed="false" aria-label="Центральный тороид, этаж 4">4</button>
                </div>
                <p class="map-floor-note" data-map-floor-controls hidden>Для меток этаж пока не указан · Схемы: <a href="https://silverpalacetracker.com/en/map" target="_blank" rel="noopener noreferrer">Silver Palace Tracker</a></p>
                <button type="button" data-map-level="2" aria-pressed="false">Южная церковь</button>
                <button type="button" data-map-level="3" aria-pressed="false">Северная церковь</button>
                <button type="button" data-map-level="4" aria-pressed="false">Луга</button>
            </div>
        </details>
    </div><div class="map-viewport" data-map-viewport aria-label="Карта: перетаскивайте для перемещения, прокручивайте для масштаба"><div class="map-stage" data-map-stage><img data-map-base src="{{ asset('images/map/overview.webp') }}" alt="Обзорная карта Сильвернии в Silver Palace" draggable="false"><img data-map-overlay alt="" draggable="false"><div data-map-markers></div></div><div class="map-detail" data-map-detail hidden></div></div><p class="map-hint">Перетащите карту, чтобы переместиться. Колёсико мыши меняет масштаб; нажмите на метку для подробностей.</p></div></div>
</section>
@endsection
