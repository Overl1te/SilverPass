@extends('tool')
@section('title', 'Калькулятор откровений')
@section('description', 'Спланируйте откровения, проверьте прогресс гаранта и узнайте, сколько ресурсов нужно накопить.')
@section('seo_title', 'Калькулятор круток Silver Palace — расчёт откровений')
@section('seo_description', 'Калькулятор круток Silver Palace: узнайте, сколько Reactor Crystals понадобится для откровений, которые игроки также называют молитвами.')
@section('tool')
<section class="panel tool-panel planner-panel">
    <form class="tracker-form planner-form" data-pull-calculator data-planner-form data-schedule-url="{{ route('tracker.banner-schedule') }}">
        <fieldset class="planner-banners">
            <legend>1. Выберите баннер</legend>
            <div class="planner-banner-grid">
                @foreach ([
                    ['limited_character', 'Ивентовый персонаж', 'limited-character-card', '100'],
                    ['limited_weapon', 'Ивентовый мотив', 'limited-motive-card', '80'],
                    ['standard', 'Стандартный персонаж', 'standard-character-card', '80'],
                    ['standard_weapon', 'Стандартный мотив', 'standard-motive-card', '80'],
                    ['beginner', 'Новичковый баннер', 'beginner-card', '50'],
                ] as [$id, $label, $image, $limit])
                    <label class="planner-banner">
                        <input type="radio" name="banner" value="{{ $id }}" data-planner-banner @checked($loop->first)>
                        <img src="{{ asset('images/banners/'.$image.'.webp') }}" alt="" width="160" height="90">
                        <span>{{ $label }}<small>Гарант: {{ $limit }}</small></span>
                    </label>
                @endforeach
            </div>
        </fieldset>
        <div class="planner-columns">
            <div class="planner-inputs">
                <section class="planner-card">
                    <h2>2. Ваши ресурсы</h2>
                    <div class="planner-grid">
                        <label>Кристаллы реактора<input type="number" name="crystals" min="0" max="1000000000" step="1" value="0" required></label>
                        <label><span data-planner-ticket-label>Выстрелы для баннера</span><input type="number" name="tickets" min="0" max="1000000" step="1" value="0" required></label>
                        <label>Кристаллов за одно откровение<input type="number" name="cost" min="1" max="1000000" step="1" value="{{ $costPerPull }}" required></label>
                        <p class="planner-field-note">Стандартная стоимость — 160. Остальные валюты не учитываются.</p>
                    </div>
                </section>
                <section class="planner-card">
                    <h2>3. Прогресс гаранта</h2>
                    <div class="planner-grid">
                        <label>Источник прогресса<select name="pityMode"><option value="auto">Из истории (авто)</option><option value="manual">Указать вручную</option></select></label>
                        <label>Аккаунт из истории<select name="account" data-planner-account><option value="">Все записи</option></select></label>
                    </div>
                    <div class="planner-manual" data-planner-manual hidden>
                        <label>Откровений после последнего сброса<input type="number" name="manualPity" min="0" max="99" step="1" value="0" disabled></label>
                        <label class="planner-pity-range">Прогресс вручную<input type="range" name="pitySlider" value="0" min="0" max="99" disabled></label>
                        <small data-planner-reset-note></small>
                    </div>
                    <p class="planner-progress" data-planner-progress role="status">Проверяем сохранённую историю…</p>
                </section>
                <section class="planner-card">
                    <h2>4. План накоплений</h2>
                    <div class="planner-grid">
                        <label>Кристаллов в день<input type="number" name="dailyIncome" min="0" max="100000000" step="1" value="0"></label>
                        <label>Дата цели<input type="date" name="targetDate" data-planner-date></label>
                        <label class="planner-full">Цель (необязательно)<input type="text" name="name" maxlength="150" placeholder="Имя персонажа или мотива" data-planner-name></label>
                    </div>
                </section>
            </div>
            <section class="planner-card planner-summary" aria-label="Результат расчёта">
                <span class="planner-eyebrow">ВАШ ПЛАН</span>
                <h2>Прогноз откровений</h2>
                <div class="planner-result" data-planner-result aria-live="polite"></div>
                <div class="planner-actions">
                    <button class="archive-button" type="submit">Сохранить цель</button>
                    <p class="planner-save-status" data-planner-status role="status"></p>
                </div>
            </section>
        </div>
        <fieldset class="planner-quick planner-card">
            <legend>Быстрый расчёт</legend>
            <label>Планируемые откровения<input type="number" name="pulls" min="0" max="1000000" step="1" value="10" required></label>
            <output data-quick-output aria-live="polite"></output>
        </fieldset>
    </form>
    <p class="tool-note">Эксклюзивная гарантия переносится между временными баннерами одного типа. При неполной истории показывается диапазон; прогноз не обещает выпадение раньше твёрдой гарантии. <a href="https://silverpalace.elementagames.com/en-us/newsDetail?id=376" target="_blank" rel="noopener noreferrer">Правила откровений — письмо разработчиков от 19.12.2026.</a></p>
</section>
@endsection
