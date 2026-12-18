@extends('layout')
@section('title', $text['nav.tracker'] ?? '')
@section('description', $text['tracker.description'] ?? '')
@section('seo_title', 'Трекер круток Silver Palace — история Revelation')
@section('seo_description', 'Отслеживайте историю круток и статистику Revelation в Silver Palace. Импортируйте записи из игры и сохраняйте резервную копию.')
@section('content')
<header class="page-heading tracker-heading">
    <div><p class="section-label">Revelation Tracker</p><h1>{{ $text['nav.tracker'] ?? '' }}</h1></div>
    <nav class="tool-links" aria-label="Действия трекера">
        <a class="archive-button archive-button--quiet" href="{{ route('tracker.import') }}">Импорт круток</a>
        <a class="archive-button archive-button--quiet" href="{{ route('settings') }}">Настройки</a>
    </nav>
</header>
<div id="tracker" data-text="{{ $text->toJson() }}" data-banner-schedule-url="{{ route('tracker.banner-schedule') }}" data-import-url="{{ route('tracker.import-page') }}" data-script-url="{{ route('tracker.import-script') }}" data-csrf="{{ csrf_token() }}"></div>
@endsection
