@extends('tool')
@section('title', 'Калькулятор откровений')
@section('description', 'Спланируйте откровения, проверьте прогресс гаранта и узнайте, сколько ресурсов нужно накопить.')
@section('seo_title', 'Калькулятор круток Silver Palace — расчёт откровений')
@section('seo_description', 'Калькулятор круток Silver Palace: узнайте, сколько кристаллов реактора понадобится для откровений, которые игроки также называют молитвами.')
@section('tool')
@php
    $banners = [
        ['id' => 'limited_character', 'label' => 'Ивентовый персонаж', 'kind' => 'Репертуар', 'image' => 'limited-character-card', 'limit' => 100, 'glow' => 'rgba(216, 189, 139, .22)', 'icon' => 'judgement-shot'],
        ['id' => 'limited_weapon', 'label' => 'Ивентовый мотив', 'kind' => 'Монолог', 'image' => 'limited-motive-card', 'limit' => 80, 'glow' => 'rgba(232, 196, 130, .2)', 'icon' => 'deduction-shot'],
        ['id' => 'standard', 'label' => 'Стандартный персонаж', 'kind' => 'Стандарт', 'image' => 'standard-character-card', 'limit' => 80, 'glow' => 'rgba(120, 154, 200, .22)', 'icon' => 'simulation-shot'],
        ['id' => 'standard_weapon', 'label' => 'Стандартный мотив', 'kind' => 'Стандарт', 'image' => 'standard-motive-card', 'limit' => 80, 'glow' => 'rgba(110, 150, 200, .2)', 'icon' => 'simulation-shot'],
    ];
@endphp
<section class="panel tool-panel planner-panel">
    <header class="planner-heading">
        <div class="planner-heading-row">
            <span class="planner-emblem" aria-hidden="true">
                <svg viewBox="0 0 72 48" fill="none"><path d="M14 24 26 .5h20L58 24 46 47.5H26Z" stroke="currentColor" stroke-opacity=".8"/><path d="M19 24 28.6 5h14.8L53 24l-9.6 19H28.6Z" stroke="currentColor" stroke-opacity=".28" stroke-width=".7"/></svg>
                <svg class="planner-emblem-spark" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0c.5 4.6 2.9 7 7.5 8-4.6 1-7 3.4-7.5 8-.5-4.6-2.9-7-7.5-8C5.1 7 7.5 4.6 8 0Z"/></svg>
            </span>
            <h2>Подсчитайте откровения</h2>
        </div>
        <div class="planner-heading-rule" aria-hidden="true"></div>
    </header>
    <form class="tracker-form planner-form" data-pull-calculator data-planner-form data-crystal-icon="{{ asset('images/items/reactor-crystal.webp') }}" data-reward-url="{{ route('calculator.reward-data') }}" data-schedule-url="{{ route('tracker.banner-schedule') }}">
        <div class="planner-layout">
            <div class="planner-inputs">
                <fieldset class="planner-banners">
                    <legend class="planner-sr-only">Баннер</legend>
                    <div class="planner-banners-head">
                        <span class="planner-banners-label" aria-hidden="true">Баннер</span>
                        <div class="planner-banner-nav">
                            <button type="button" class="planner-banner-arrow" data-planner-banner-prev aria-label="Предыдущий баннер">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                            </button>
                            <button type="button" class="planner-banner-arrow" data-planner-banner-next aria-label="Следующий баннер">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                            </button>
                        </div>
                    </div>
                    <div class="planner-banner-track" data-planner-banner-track>
                        @foreach ($banners as $banner)
                            <label class="planner-banner" style="--banner-glow: {{ $banner['glow'] }}">
                                <input type="radio" name="banner" value="{{ $banner['id'] }}" data-planner-banner data-shot-icon="{{ asset('images/items/'.$banner['icon'].'.webp') }}" @checked($loop->first)>
                                <img src="{{ asset('images/banners/'.$banner['image'].'.webp') }}" alt="" width="160" height="90">
                                <span class="planner-banner-top">
                                    <span class="planner-banner-icon"><img src="{{ asset('images/items/'.$banner['icon'].'.webp') }}" alt="" width="22" height="22" loading="lazy"></span>
                                    <span class="planner-banner-badge">Гарант {{ $banner['limit'] }}</span>
                                </span>
                                <span class="planner-banner-copy">
                                    <strong>{{ $banner['label'] }}</strong>
                                    <small>{{ $banner['kind'] }}</small>
                                </span>
                            </label>
                        @endforeach
                    </div>
                    <p class="planner-banner-note" data-planner-banner-note>Гарант на 100-м откровении. Валюта: выстрелы суждения.</p>
                </fieldset>

                <fieldset class="planner-card">
                    <legend class="planner-sr-only">Что у вас есть</legend>
                    <p class="planner-card-title" aria-hidden="true"><span class="planner-step">1</span>Что у вас есть</p>
                    <div class="planner-grid">
                        <div class="planner-field">
                            <label for="planner-crystals">Кристаллы реактора</label>
                            <div class="planner-input">
                                <img class="planner-game-icon" src="{{ asset('images/items/reactor-crystal.webp') }}" alt="" width="22" height="22">
                                <input id="planner-crystals" type="number" name="crystals" min="0" max="1000000000" step="1" value="0" required>
                                <button type="button" class="planner-chip" data-planner-add="1" aria-label="Добавить 1 откровение кристаллами">+1</button>
                                <button type="button" class="planner-chip" data-planner-add="10" aria-label="Добавить 10 откровений кристаллами">+10</button>
                            </div>
                        </div>
                        <div class="planner-field">
                            <label for="planner-tickets"><span data-planner-ticket-label>Выстрелы суждения</span></label>
                            <div class="planner-input">
                                <img class="planner-game-icon" data-planner-shot-icon src="{{ asset('images/items/judgement-shot.webp') }}" alt="" width="22" height="22">
                                <input id="planner-tickets" type="number" name="tickets" min="0" max="1000000" step="1" value="0" required>
                                <span class="planner-input-unit">выстрелы</span>
                            </div>
                            <p class="planner-field-note">Только для этого баннера.</p>
                        </div>
                        <div class="planner-field planner-field--full">
                            <label for="planner-manual-pity">Текущий гарант — откровений с последней награды 5★</label>
                            <div class="planner-input planner-pity-slider">
                                <img class="planner-game-icon" data-planner-shot-icon src="{{ asset('images/items/judgement-shot.webp') }}" alt="" width="22" height="22">
                                <input id="planner-manual-pity" type="number" name="manualPity" min="0" max="99" step="1" value="0">
                                <input type="range" name="pitySlider" min="0" max="99" step="1" value="0" aria-label="Текущий гарант">
                                <span class="planner-input-unit">из <span data-planner-limit>100</span></span>
                            </div>
                            <div class="planner-pity-meta">
                                <p class="planner-progress" data-planner-progress role="status">Проверяем сохранённую историю…</p>
                                <div class="planner-account" data-planner-account-field hidden>
                                    <label for="planner-account">Аккаунт из истории</label>
                                    <div class="planner-input">
                                        <svg class="planner-icon--violet" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
                                        <select id="planner-account" name="account" data-planner-account><option value="">Все записи</option></select>
                                    </div>
                                </div>
                            </div>
                            <small class="planner-field-note" data-planner-reset-note></small>
                            <input type="hidden" name="pityMode" value="auto">
                        </div>
                    </div>
                </fieldset>

                <fieldset class="planner-card">
                    <legend class="planner-sr-only">Допущения и накопления</legend>
                    <p class="planner-card-title" aria-hidden="true"><span class="planner-step">2</span>Допущения и накопления</p>
                    <div class="planner-grid">
                        <div class="planner-field">
                            <label for="planner-cost">Кристаллов за одно откровение</label>
                            <div class="planner-input">
                                <img class="planner-game-icon" src="{{ asset('images/items/reactor-crystal.webp') }}" alt="" width="22" height="22">
                                <input id="planner-cost" type="number" name="cost" min="1" max="1000000" step="1" value="{{ $costPerPull }}" required>
                                <span class="planner-input-unit">за откровение</span>
                            </div>
                            <p class="planner-field-note">Официальная цена — 160.</p>
                        </div>
                        <div class="planner-field">
                            <label for="planner-soft-pity">Софт гарант начинается с</label>
                            <div class="planner-input">
                                <svg class="planner-icon--crimson" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>
                                <input id="planner-soft-pity" type="number" name="softPity" min="0" max="99" step="1" value="66">
                                <span class="planner-input-unit">откр.</span>
                            </div>
                            <p class="planner-field-note">Официально: шансы растут с 66-го откровения. Очистите поле, чтобы не учитывать.</p>
                        </div>
                        <div class="planner-field">
                            <label for="planner-daily">Кристаллов в день</label>
                            <div class="planner-input">
                                <img class="planner-game-icon" src="{{ asset('images/items/reactor-crystal.webp') }}" alt="" width="22" height="22">
                                <input id="planner-daily" type="number" name="dailyIncome" min="0" max="100000000" step="1" value="0">
                                <span class="planner-input-unit">/ день</span>
                            </div>
                            <p class="planner-field-note">Необязательно. Доход копится до даты цели.</p>
                        </div>
                        <div class="planner-field">
                            <label for="planner-date">Дата цели</label>
                            <div class="planner-input">
                                <svg class="planner-icon--violet" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18"/></svg>
                                <input id="planner-date" type="date" name="targetDate" data-planner-date>
                            </div>
                            <p class="planner-field-note" data-planner-days-note>Необязательно. Доход учитывается до даты цели.</p>
                        </div>
                        <div class="planner-field planner-field--full">
                            <label for="planner-name">Цель (необязательно)</label>
                            <div class="planner-input">
                                <svg class="planner-icon--violet" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4m0 0h11l-2 4 2 4H5"/></svg>
                                <input id="planner-name" type="text" name="name" maxlength="150" placeholder="Имя персонажа или мотива" data-planner-name>
                            </div>
                        </div>
                        <div class="planner-field planner-field--full">
                            <label for="planner-pulls">Сколько откровений планируете (необязательно)</label>
                            <div class="planner-quick-row">
                                <div class="planner-input">
                                    <img class="planner-game-icon" data-planner-shot-icon src="{{ asset('images/items/judgement-shot.webp') }}" alt="" width="22" height="22">
                                    <input id="planner-pulls" type="number" name="pulls" min="0" max="1000000" step="1" placeholder="Например, 10">
                                    <span class="planner-input-unit">откр.</span>
                                </div>
                                <output data-quick-output aria-live="polite"></output>
                            </div>
                            <p class="planner-field-note">Быстрый расчёт: сколько кристаллов докупить на это количество с учётом выстрелов и кристаллов. Основной план и оценщик шансов считаются по вашим ресурсам.</p>
                        </div>
                    </div>
                </fieldset>
                <fieldset class="planner-card">
                    <legend class="planner-sr-only">Неполученные награды</legend>
                    <p class="planner-card-title" aria-hidden="true"><span class="planner-step">3</span>Неполученные награды</p>
                    <p class="planner-field-note">Выберите только то, что ещё не получили и собираетесь собрать. В баланс эти кристаллы не добавляются: они учитываются только в прогнозе.</p>
                    <p class="planner-field-note" data-reward-status role="status">Проверяем отмеченный прогресс…</p>
                    <div class="planner-grid" data-reward-fields>
                        @foreach ([
                            ['map', 'Исследование карты', route('map')],
                            ['achievements', 'Достижения', route('achievements')],
                            ['quests', 'Журнальные задания', route('quests')],
                            ['jaunts-first', 'Путеводитель по вылазкам', url('/library/guide/putevoditel-po-vylazkam-silver-palace-zadaniya-nagrady')],
                        ] as [$key, $label, $href])
                            <div class="planner-field" data-reward-row="{{ $key }}">
                                <label for="reward-{{ $key }}">{{ $label }}</label>
                                <div class="planner-input">
                                    <img class="planner-game-icon" src="{{ asset('images/items/reactor-crystal.webp') }}" alt="" width="22" height="22">
                                    <input id="reward-{{ $key }}" type="number" min="0" max="0" step="1" value="0" data-reward-amount="{{ $key }}" disabled>
                                    <span class="planner-input-unit">в план</span>
                                </div>
                                <p class="planner-field-note"><span data-reward-limit="{{ $key }}">—</span> · <a href="{{ $href }}">Открыть</a></p>
                                @if ($key === 'jaunts-first')
                                    <p class="planner-field-note">Первая группа до 7 января, 04:00 (UTC+8). Проверьте срок на своём сервере.</p>
                                @endif
                            </div>
                        @endforeach
                    </div>
                    <p class="planner-field-note">Неотмеченные записи могут быть уже получены в игре. Не включайте одни и те же награды в ежедневный доход и этот план. Точные награды, которых пока нет в базе, здесь не подсчитываются.</p>
                </fieldset>
            </div>

            <section id="planner-result" class="planner-summary" aria-label="Результат расчёта">
                <img class="planner-summary-art" src="{{ asset('images/characters/cinderella.webp') }}" alt="" width="420" height="420" loading="lazy">
                <div class="planner-summary-head">
                    <span class="planner-eyebrow">Ваш результат</span>
                    <span class="planner-status-badge" data-planner-badge data-state="missing">Не хватает 1–100</span>
                </div>
                <div class="planner-result" data-planner-result aria-live="polite"></div>
                <div class="planner-actions">
                    <button class="archive-button" type="submit">Сохранить цель</button>
                    <p class="planner-save-status" data-planner-status role="status"></p>
                </div>
                <p class="planner-defaults-note">Значения по умолчанию — правила баннеров версии 1.0.</p>
            </section>
        </div>
    </form>
    <a class="planner-mobile-bar" href="#planner-result" data-planner-mobile-bar aria-hidden="true" tabindex="-1">
        <strong data-planner-mobile-total>0</strong>
        <span class="planner-mobile-copy"><small>Всего откровений</small><span data-planner-mobile-status>Не хватает 1–100</span></span>
        <span class="planner-mobile-link">Результат ↓</span>
    </a>
    <p class="tool-note">Эксклюзивная гарантия переносится между временными баннерами одного типа. При неполной истории показывается диапазон; прогноз не обещает выпадение раньше твёрдой гарантии.</p>
</section>
@endsection
