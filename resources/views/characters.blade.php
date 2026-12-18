@extends('layout')
@section('title', $text['library.characters_title'] ?? '')
@section('description', $text['library.characters_description'] ?? '')
@section('content')
<div class="page-heading"><p class="section-label">{{ $text['nav.library'] ?? '' }}</p><h1>{{ $text['nav.characters'] ?? '' }}</h1></div>
<div id="character-search" data-label="{{ $text['library.search'] ?? '' }}" data-empty="{{ $text['library.no_results'] ?? '' }}"></div>
<div id="character-content" data-url="{{ route('characters.data') }}" aria-live="polite">
    <p class="tool-note" role="status">Загружаем персонажей…</p>
</div>
<noscript><p>Для загрузки персонажей включите JavaScript или <a href="{{ route('characters.data') }}">откройте список персонажей</a>.</p></noscript>
@endsection
