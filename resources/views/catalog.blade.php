@extends('layout')
@section('title', $type === 'gift' ? 'Подарки Silver Palace — кому что дарить и где купить' : $title.' — база данных Silver Palace')
@section('description', $type === 'gift' ? 'Список подарков Silver Palace: любимые предметы персонажей, бонусы доверия, цены и способы получения.' : $title.' в базе данных Silver Palace на SilverPass.')
@section('content')
<div class="page-heading"><p class="section-label">База данных</p><h1>{{ $title }}</h1></div>
@include('catalog-tabs')
@if($type === 'catalyst')
<p>Катализаторы реактора: эффекты тактической атаки, место получения и синергии. Три ячейки на персонажа расходуют 1, 2 и 4 единицы мощности команды. Один катализатор нельзя экипировать дважды.</p>
@endif
@if($type === 'gift')
<p>Подарки повышают доверие. Любимые дают дополнительный бонус, персональные предназначены только указанному персонажу. Выберите получателя, чтобы сравнить подходящие предметы.</p>
@php
    $giftCharacters = [];
    foreach ($entries as $giftEntry) {
        $meta = $giftMetadata[$giftEntry->slug] ?? [];
        foreach (($meta['slugs'] ?? []) as $i => $slug) {
            $giftCharacters[$slug] = $meta['characters'][$i];
        }
    }
    asort($giftCharacters, SORT_NATURAL);
@endphp
<div data-gift-filters class="gift-filters" hidden>
    <div><label for="gift-query">Поиск подарков</label><input id="gift-query" type="search" placeholder="Название или получатель"></div>
    <div><label for="gift-character">Персонаж</label><select id="gift-character"><option value="">Все персонажи</option>@foreach($giftCharacters as $slug => $name)<option value="{{ $slug }}">{{ $name }}</option>@endforeach</select></div>
    <div><label for="gift-rarity">Редкость</label><select id="gift-rarity"><option value="">Любая</option><option value="5">5★</option><option value="4">4★</option></select></div>
    <p data-gift-count role="status"></p>
</div>
@endif
@if($type === 'motive')
<div class="collection-toolbar" data-collection-toolbar data-collection-type="motive"></div>
@endif
<div class="catalog-grid character-grid{{ $type === 'gift' ? ' gift-catalog' : '' }}" @if($type === 'gift') data-gift-catalog @endif>
    @forelse($entries as $item)
        @php($gift = $type === 'gift' ? ($giftMetadata[$item->slug] ?? []) : [])
        <a class="character-card" @if($type === 'gift') data-gift-card data-gift-slugs="{{ implode(' ', $gift['slugs'] ?? []) }}" data-gift-rarity="{{ $gift['rarity'] ?? '' }}" data-gift-universal="{{ isset($gift['slugs']) && $gift['slugs'] === [] && ($gift['confirmed'] ?? false) ? 'true' : 'false' }}" @endif @if($type === 'motive') data-collection-item data-collection-type="motive" data-collection-slug="{{ $item->slug }}" data-collection-title="{{ $item->title }}" @endif href="{{ route('library.show', ['type' => $type, 'slug' => $item->slug]) }}">
            @if($item->cover_image)<span class="character-art"><img src="{{ $item->cover_image }}" alt="" loading="lazy"></span>@endif
            <span class="character-card-copy"><strong>{{ $item->title }}</strong>@if($item->summary)<span>{{ $item->summary }}</span>@endif</span>
        </a>
    @empty
        <p>В этом разделе пока нет опубликованных материалов.</p>
    @endforelse
</div>
@if($type === 'gift')<p data-gift-empty hidden>Подходящих подарков не найдено. Измените фильтры.</p>@endif
@endsection
