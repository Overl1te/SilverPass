@extends('layout')
@section('title', 'Импорт круток')
@section('description', 'Импорт истории круток Silver Palace в трекер.')
@section('meta')<meta name="robots" content="noindex, nofollow">@endsection
@section('content')
<header class="page-heading tracker-heading">
    <div><h1>Импорт круток</h1><p class="tracker-import-lead">Перенесите историю из игры в ваш журнал.</p></div>
    <a class="archive-button archive-button--quiet" href="{{ route('home') }}">Вернуться к истории</a>
</header>
<div id="tracker" data-page="import" data-text="{{ $text->toJson() }}" data-import-url="{{ route('tracker.import-page') }}" data-script-url="{{ route('tracker.import-script') }}" data-linux-script-url="{{ asset('import-history-linux') }}" data-csrf="{{ csrf_token() }}" data-home-url="{{ route('home') }}"></div>
@endsection
