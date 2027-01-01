@extends('layout')
@section('title', $text['nav.tracker'] ?? '')
@section('description', $text['tracker.description'] ?? '')
@section('seo_title', 'Трекер круток Silver Palace — история откровений')
@section('seo_description', 'Трекер SilverPass: история откровений (круток, или молитв), статистика баннеров и счётчик гаранта в Silver Palace.')
@section('content')
<header class="page-heading tracker-heading tracker-home-heading">
    <div><p class="section-label">Revelation Tracker</p><h1>{{ $text['nav.tracker'] ?? '' }}</h1></div>
    <nav class="tool-links" aria-label="Действия трекера">
        <a id="tracker-import-start" class="archive-button archive-button--quiet" href="{{ route('tracker.import') }}">Импорт откровений</a>
        <a class="archive-button archive-button--quiet" href="{{ route('settings') }}">Настройки</a>
        <svg class="tracker-import-arrow" viewBox="0 0 180 380" aria-hidden="true" focusable="false"><path d="M 10 369 C 96 362 147 302 152 164 C 154 113 155 60 155 16 M 137 35 L 155 16 L 171 36" vector-effect="non-scaling-stroke"/></svg>
    </nav>
    <p class="tool-intro">SilverPass — трекер откровений Silver Palace. Импортируйте историю откровений и следите за статистикой. На сайте также доступны <a href="{{ route('characters.index') }}">персонажи</a>, <a href="{{ route('banner-schedule') }}">расписание баннеров</a>, <a href="{{ route('promocodes') }}">промокоды</a> и <a href="{{ route('map') }}">интерактивная карта Silver Palace</a>.</p>
</header>
<div id="tracker" data-text="{{ $text->toJson() }}" data-banner-schedule-url="{{ route('tracker.banner-schedule') }}" data-import-url="{{ route('tracker.import-page') }}" data-script-url="{{ route('tracker.import-script') }}" data-csrf="{{ csrf_token() }}"></div>
@include('related-links', ['relatedEntries' => $relatedEntries, 'relatedTools' => ['guides' => 'Все гайды Silver Palace', 'catalog.motives' => 'Мотивы', 'catalog.agnisias' => 'Инсигнии', 'catalog.insights' => 'Озарения', 'catalog.catalysts' => 'Катализаторы', 'catalog.materials' => 'Материалы прокачки', 'catalog.enemies' => 'Враги и боссы', 'catalog.gifts' => 'Подарки персонажам', 'quests' => 'Задания']])
@endsection
