@extends('layout')
@section('title', match ($type) { 'gift' => 'Подарки Silver Palace — кому что дарить и где купить', 'material' => 'Материалы Silver Palace — где получить и кому нужны', 'enemy' => 'Враги и боссы Silver Palace — где найти, уровни и награды', default => $title.' — база данных Silver Palace' })
@section('description', match ($type) { 'gift' => 'Список подарков Silver Palace: любимые предметы персонажей, бонусы доверия, цены и способы получения.', 'material' => 'Материалы повышения потенциала, методов, мотивов и уровня в Silver Palace: источники, редкость и количество для персонажей.', 'enemy' => 'База противников Silver Palace: боссы, городские враги, элементы, режимы, уровни и награды за бои.', default => $title.' в базе данных Silver Palace на SilverPass.' })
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
@if($type === 'material')
<p>Материалы повышения потенциала, навыков, мотивов, опыта и другие предметы. Выберите персонажа или категорию, чтобы найти нужные ресурсы и способы получения.</p>
<p class="tool-links"><a href="{{ route('planner') }}">Рассчитать количество в планировщике</a></p>
@php
    $materialCharacters = [];
    $materialGroups = [];
    foreach ($entries as $materialEntry) {
        $meta = $materialMetadata[$materialEntry->slug] ?? [];
        if (isset($meta['group'])) $materialGroups[$meta['group']] = $meta['group'];
        foreach (($meta['characters'] ?? []) as $i => $slug) {
            $materialCharacters[$slug] = $meta['names'][$i];
        }
    }
    asort($materialCharacters, SORT_NATURAL);
    asort($materialGroups, SORT_NATURAL);
@endphp
<div data-material-filters class="material-filters" hidden>
    <div><label for="material-query">Поиск материалов</label><input id="material-query" type="search" placeholder="Название или персонаж"></div>
    <div><label for="material-character">Персонаж</label><select id="material-character"><option value="">Все персонажи</option>@foreach($materialCharacters as $slug => $name)<option value="{{ $slug }}">{{ $name }}</option>@endforeach</select></div>
    <div><label for="material-group">Категория</label><select id="material-group"><option value="">Все категории</option>@foreach($materialGroups as $group)<option value="{{ $group }}">{{ $group }}</option>@endforeach</select></div>
    <div><label for="material-rarity">Редкость</label><select id="material-rarity"><option value="">Любая</option>@foreach([5,4,3,2,1] as $rarity)<option value="{{ $rarity }}">{{ $rarity }}★</option>@endforeach</select></div>
    <p data-material-count role="status"></p>
</div>
@endif
@if($type === 'enemy')
<p>Найдите противника по имени, элементу или режиму боя. Элемент врага не обязательно означает сопротивление или слабость. Сюжетные боссы скрываются по умолчанию в интерактивном каталоге.</p>
<div data-enemy-filters class="enemy-filters" hidden>
    <div><label for="enemy-query">Поиск врагов</label><input id="enemy-query" type="search" placeholder="Имя противника"></div>
    <div><label for="enemy-kind">Тип</label><select id="enemy-kind"><option value="">Все</option><option>Босс</option><option>Противник</option><option>Сюжетный босс</option></select></div>
    <div><label for="enemy-element">Элемент</label><select id="enemy-element"><option value="">Любой</option>@foreach(['Альба','Гляцио','Гравитас','Игнис','Радиацио','Ферруго','Фульмен','Не указан'] as $element)<option>{{ $element }}</option>@endforeach</select></div>
    <div><label for="enemy-mode">Режим</label><select id="enemy-mode"><option value="">Все режимы</option><option value="tough">Грозные противники</option><option value="streets">На улицах</option><option value="gauntlets">Испытания</option><option value="hotel">Отель «У Гильберта»</option><option value="ongoing">Долгосрочный проект</option><option value="brainstorm">Мозговой штурм</option></select></div>
    <label class="enemy-spoilers"><input type="checkbox" data-enemy-spoilers> Показать сюжетных боссов</label>
    <p data-enemy-count role="status"></p>
</div>
@endif
@if($type === 'motive')
<div class="collection-toolbar" data-collection-toolbar data-collection-type="motive"></div>
@endif
<div class="catalog-grid character-grid{{ $type === 'gift' ? ' gift-catalog' : ($type === 'material' ? ' material-catalog' : ($type === 'enemy' ? ' enemy-catalog' : '')) }}" @if($type === 'gift') data-gift-catalog @endif @if($type === 'material') data-material-catalog @endif @if($type === 'enemy') data-enemy-catalog @endif>
    @forelse($entries as $item)
        @php($gift = $type === 'gift' ? ($giftMetadata[$item->slug] ?? []) : [])
        @php($material = $type === 'material' ? ($materialMetadata[$item->slug] ?? []) : [])
        @php($enemy = $type === 'enemy' ? ($enemyMetadata[$item->slug] ?? []) : [])
        <a class="character-card" @if($type === 'enemy') data-enemy-card data-enemy-kind="{{ $enemy['kind'] ?? '' }}" data-enemy-element="{{ $enemy['element'] ?? '' }}" data-enemy-modes="{{ implode(' ', $enemy['modes'] ?? []) }}" data-enemy-story="{{ ($enemy['story'] ?? false) ? 'true' : 'false' }}" @endif @if($type === 'material') data-material-card data-material-characters="{{ implode(' ', $material['characters'] ?? []) }}" data-material-names="{{ implode(' ', $material['names'] ?? []) }}" data-material-group="{{ $material['group'] ?? '' }}" data-material-rarity="{{ $material['rarity'] ?? '' }}" data-material-universal="{{ in_array($material['id'] ?? '', ['1','11201001','11201002','11201003','11201004'], true) ? 'true' : 'false' }}" @endif @if($type === 'gift') data-gift-card data-gift-slugs="{{ implode(' ', $gift['slugs'] ?? []) }}" data-gift-rarity="{{ $gift['rarity'] ?? '' }}" data-gift-universal="{{ isset($gift['slugs']) && $gift['slugs'] === [] && ($gift['confirmed'] ?? false) ? 'true' : 'false' }}" @endif @if($type === 'motive') data-collection-item data-collection-type="motive" data-collection-slug="{{ $item->slug }}" data-collection-title="{{ $item->title }}" @endif href="{{ route('library.show', ['type' => $type, 'slug' => $item->slug]) }}">
            @if($item->cover_image)<span class="character-art"><img src="{{ $item->cover_image }}" alt="" loading="lazy"></span>@endif
            <span class="character-card-copy"><strong>{{ $item->title }}</strong>@if($item->summary)<span>{{ $item->summary }}</span>@endif</span>
        </a>
    @empty
        <p>В этом разделе пока нет опубликованных материалов.</p>
    @endforelse
</div>
@if($type === 'gift')<p data-gift-empty hidden>Подходящих подарков не найдено. Измените фильтры.</p>@endif
@if($type === 'material')<p data-material-empty hidden>Подходящих материалов не найдено. Измените фильтры.</p>@endif
@if($type === 'enemy')<p data-enemy-empty hidden>Подходящих противников не найдено. Измените фильтры.</p>@endif
@endsection
