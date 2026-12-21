@extends('layout')
@section('title', $title.' — база данных Silver Palace')
@section('description', $title.' в базе данных Silver Palace на SilverPass.')
@section('content')
<div class="page-heading"><p class="section-label">База данных</p><h1>{{ $title }}</h1></div>
@include('catalog-tabs')
<div class="catalog-grid character-grid">
    @forelse($entries as $item)
        <a class="character-card" href="{{ route('library.show', ['type' => $type, 'slug' => $item->slug]) }}">
            @if($item->cover_image)<span class="character-art"><img src="{{ $item->cover_image }}" alt="" loading="lazy"></span>@endif
            <span class="character-card-copy"><strong>{{ $item->title }}</strong>@if($item->summary)<span>{{ $item->summary }}</span>@endif</span>
        </a>
    @empty
        <p>В этом разделе пока нет опубликованных материалов.</p>
    @endforelse
</div>
@endsection
