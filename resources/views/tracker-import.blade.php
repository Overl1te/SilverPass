@extends('layout')
@section('title', 'Импорт круток')
@section('description', 'Импорт истории круток Silver Palace в трекер.')
@section('seo_title', 'Импорт истории круток Silver Palace')
@section('seo_description', 'Перенесите историю круток Silver Palace в трекер SilverPass и сохраните свои записи в браузере.')
@section('content')
<header class="page-heading tracker-heading">
    <div><h1>Импорт круток</h1><p class="tracker-import-lead">Перенесите историю из игры в ваш журнал.</p></div>
    <a class="archive-button archive-button--quiet" href="{{ route('home') }}">Вернуться к истории</a>
</header>
<div id="tracker" data-page="import" data-text="{{ $text->toJson() }}" data-import-url="{{ route('tracker.import-page') }}" data-hash-url="{{ route('tracker.import-hashes') }}" data-android-url="{{ route('tracker.import-url') }}" data-script-url="{{ route('tracker.import-script') }}" data-linux-script-url="{{ asset('import-history-linux') }}" data-csrf="{{ csrf_token() }}" data-home-url="{{ route('home') }}"></div>
@endsection
