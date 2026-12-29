@extends('layout')
@section('title', $text['library.characters_title'] ?? '')
@section('description', $text['library.characters_description'] ?? '')
@section('seo_title', 'Персонажи Silver Palace: список героев и навыки')
@section('seo_description', 'Все персонажи Silver Palace: герои, их резонанс, роли и навыки. Откройте карточку персонажа в энциклопедии SilverPass.')
@section('content')
<div class="page-heading"><p class="section-label">{{ $text['nav.library'] ?? '' }}</p><h1>{{ $text['nav.characters'] ?? '' }}</h1></div>
@include('catalog-tabs')
<div class="collection-toolbar" data-collection-toolbar data-collection-type="character"></div>
<div id="character-search" data-label="{{ $text['library.search'] ?? '' }}" data-empty="{{ $text['library.no_results'] ?? '' }}"></div>
<div id="character-content" data-url="{{ route('characters.data') }}" aria-live="polite">
    @include('character-list')
</div>
@endsection
