@extends('tool')
@section('title', 'Калькулятор откровений')
@section('description', 'Рассчитайте, сколько Reactor Crystals нужно для запланированных откровений.')
@section('seo_title', 'Калькулятор круток Silver Palace — расчёт откровений')
@section('seo_description', 'Калькулятор круток Silver Palace: узнайте, сколько Reactor Crystals понадобится для откровений, которые игроки также называют молитвами.')
@section('tool')
<section class="panel tool-panel">
    <form class="tracker-form" data-pull-calculator>
        <label>Планируемые откровения<input type="number" name="pulls" min="0" max="1000000" step="1" value="10" required></label>
        <label>Уже есть билетов нужного баннера<input type="number" name="tickets" min="0" max="1000000" step="1" value="0" required></label>
        <label>Уже есть Reactor Crystals<input type="number" name="crystals" min="0" max="1000000000" step="1" value="0" required></label>
        <label>Кристаллов за одно откровение<input type="number" name="cost" min="1" max="1000000" step="1" value="{{ $costPerPull }}" required></label>
        <button class="archive-button" type="submit">Рассчитать</button>
        <output aria-live="polite"></output>
    </form>
    <p class="tool-note">Начальное значение стоимости взято из предрелизных материалов. Его можно заменить актуальным значением.</p>
</section>
@endsection
