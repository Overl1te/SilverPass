@extends('tool')
@section('title', 'Калькулятор откровений')
@section('description', 'Рассчитайте, сколько Reactor Crystals нужно для запланированных откровений.')
@section('seo_title', 'Калькулятор круток Silver Palace — расчёт откровений')
@section('seo_description', 'Калькулятор круток Silver Palace: узнайте, сколько Reactor Crystals понадобится для откровений, которые игроки также называют молитвами.')
@section('tool')
<section class="panel tool-panel planner-panel">
    <form class="tracker-form planner-form" data-pull-calculator data-planner-form data-schedule-url="{{ route('tracker.banner-schedule') }}">
        <div class="planner-grid">
            <label>Баннер<select name="banner" data-planner-banner>
                <option value="limited_character">Ивентовый персонаж</option>
                <option value="limited_weapon">Ивентовый мотив</option>
                <option value="standard">Стандартный персонаж</option>
                <option value="standard_weapon">Стандартный мотив</option>
                <option value="beginner">Новичковый баннер</option>
            </select></label>
            <label>Аккаунт из истории<select name="account" data-planner-account><option value="">Все записи</option></select></label>
            <label>Цель (необязательно)<input type="text" name="name" maxlength="150" placeholder="Имя персонажа или мотива" data-planner-name></label>
            <label>Уже есть билетов<input type="number" name="tickets" min="0" max="1000000" step="1" value="0" required></label>
            <label>Уже есть Reactor Crystals<input type="number" name="crystals" min="0" max="1000000000" step="1" value="0" required></label>
            <label>Кристаллов за одно откровение<input type="number" name="cost" min="1" max="1000000" step="1" value="{{ $costPerPull }}" required></label>
            <label>Ежедневный доход кристаллов<input type="number" name="dailyIncome" min="0" max="100000000" step="1" value="0"></label>
            <label>Дата цели<input type="date" name="targetDate" data-planner-date></label>
        </div>
        <p class="planner-progress" data-planner-progress role="status">Прогресс гаранта: проверяем сохранённую историю…</p>
        <div class="planner-result" data-planner-result aria-live="polite"></div>
        <div class="planner-actions">
            <button class="archive-button" type="submit">Рассчитать и сохранить цель</button>
            <p class="planner-save-status" data-planner-status role="status"></p>
        </div>
        <fieldset class="planner-quick">
            <legend>Быстрый расчёт по числу откровений</legend>
            <label>Планируемые откровения<input type="number" name="pulls" min="0" max="1000000" step="1" value="10" required></label>
            <output data-quick-output aria-live="polite"></output>
        </fieldset>
    </form>
    <p class="tool-note">Стоимость по умолчанию — 160 кристаллов за откровение. Эксклюзивная гарантия переносится между временными баннерами одного типа. Если история неполная, показывается диапазон возможного остатка.</p>
</section>
@endsection
