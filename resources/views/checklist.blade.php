@extends('layout')
@section('title', $title.' Silver Palace — список и прогресс')
@section('description', $description)
@section('content')
<section class="checklist-page" data-checklist="{{ $kind }}">
    <div class="page-heading"><p class="section-label">Личное дело</p><h1>{{ $title }}</h1><p>{{ $description }}</p></div>
    <nav class="catalog-tabs" aria-label="Разделы прогресса">
        <a href="{{ route('achievements') }}" @if($kind === 'achievements') aria-current="page" @endif>Достижения</a>
        <a href="{{ route('quests') }}" @if($kind === 'quests') aria-current="page" @endif>Задания</a>
        <a href="{{ route('map') }}">Карта</a><a href="{{ route('calculator') }}">Калькулятор</a>
    </nav>
    <div class="checklist-overview">
        <div><small>ПРОГРЕСС</small><strong data-checklist-count>0 из {{ count($rows) }}</strong><progress data-checklist-bar value="0" max="{{ count($rows) }}"></progress></div>
        <div><small>ПОДТВЕРЖДЁННЫЕ НАГРАДЫ ЕЩЁ НЕ ОТМЕЧЕНЫ</small><strong><img src="{{ asset('images/items/reactor-crystal.webp') }}" alt="Кристаллы реактора" width="26" height="26"> <span data-checklist-crystals>{{ collect($rows)->where('unconfirmed', false)->sum('crystals') }}</span></strong><p>Это оценка по вашим отметкам, не игровой баланс.</p></div>
    </div>
    <div class="checklist-controls" data-checklist-controls hidden>
        <label>Поиск <input type="search" data-checklist-search placeholder="Название или условие…" aria-label="Поиск по списку"></label>
        <label>Раздел <select data-checklist-filter aria-label="Раздел списка"><option value="">Все разделы</option>@foreach(collect($rows)->pluck('group')->unique() as $group)<option value="{{ $group }}">{{ $group }}</option>@endforeach</select></label>
        <label class="checklist-check"><input type="checkbox" data-checklist-missing> Только неотмеченные</label>
        @if($kind === 'achievements')<label class="checklist-check"><input type="checkbox" data-checklist-spoilers> Показать скрытые достижения</label>@endif
    </div>
    <p class="checklist-note">{{ $kind === 'achievements' ? 'Отмечайте только те достижения, награду за которые уже получили в игре.' : 'Отмечайте выполненные задания. Городские повторяемые активности и их отдельные точки учитываются на карте.' }} Отметки хранятся в этом браузере.</p>
    <noscript><p>Для сохранения отметок и фильтрации включите JavaScript. Список можно читать без него.</p></noscript>
    @foreach(collect($rows)->groupBy('group') as $group => $items)
        <details class="checklist-group" data-checklist-group data-group="{{ $group }}" @if($loop->first) open @endif>
            <summary><strong>{{ $group }}</strong><span data-checklist-group-count>0 / {{ count($items) }}</span></summary>
            <ul>
                @foreach($items as $item)
                    @php($secret = $item['secret'] ?? false)
                    <li class="checklist-row" data-checklist-row data-id="{{ $item['id'] }}" data-crystals="{{ $item['crystals'] }}" data-unconfirmed="{{ $item['unconfirmed'] ? 'true' : 'false' }}" data-secret="{{ $secret ? 'true' : 'false' }}" @if($secret) hidden data-nosnippet @endif>
                        @if($kind === 'achievements')<img class="checklist-medal" src="{{ asset('images/achievements/'.$item['medal'].'.webp') }}" width="40" height="40" loading="lazy" alt="{{ ['bronze' => 'Бронза', 'silver' => 'Серебро', 'gold' => 'Золото'][$item['medal']] }}">@endif
                        <label class="checklist-row-copy"><input type="checkbox" data-checklist-toggle disabled aria-label="Отметить: {{ $item['title'] }}"><span><strong>{{ $item['title'] }}</strong>@if($item['condition'])<small>{{ $item['condition'] }}</small>@endif</span></label>
                        <div class="checklist-row-reward">
                            @if($item['unconfirmed'])<small>Награда не подтверждена</small>@elseif($item['crystals'] > 0)<span title="Кристаллы реактора"><img src="{{ asset('images/items/reactor-crystal.webp') }}" alt="Кристаллы реактора" width="20" height="20" loading="lazy"> {{ $item['crystals'] }}</span>@endif
                            @if(! empty($item['guide']))<a href="{{ route('library.show', ['type' => 'guide', 'slug' => $item['guide']]) }}">Гайд</a>@endif
                        </div>
                    </li>
                @endforeach
            </ul>
        </details>
    @endforeach
    <p data-checklist-empty hidden>По вашему запросу ничего не найдено.</p>
    <p class="checklist-note">Список и награды сверены по игровым данным: <a href="https://silverpalace.life/ru/database/{{ $kind }}/">SilverPalace.life</a> и <a href="https://tooltip.gg/ru/silver-palace/{{ $kind }}/">Tooltip</a>. Несовпадающие или недоступные награды не учитываются в прогнозе.</p>
</section>
@endsection
