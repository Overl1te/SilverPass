@extends('layout')
@section('title', 'Тир-лист персонажей')
@section('description', 'Рейтинг персонажей Silver Palace по ролям.')
@section('seo_title', 'Тир-лист Silver Palace — рейтинг персонажей')
@section('seo_description', 'Тир-лист персонажей Silver Palace: сравнение героев по ролям и уровням для подбора команды.')
@section('content')
<div class="page-heading"><p class="section-label">СПРАВОЧНИК</p><h1>Тир-лист персонажей</h1><p>Распределение персонажей по ролям и уровням эффективности.</p></div>
@php
    $roles = ['dps' => ['Основной урон', 'Наносит основную часть урона команды.'], 'breaker' => ['Пробитие', 'Быстро заполняет шкалу пробития противника.'], 'support' => ['Поддержка', 'Усиливает команду и ослабляет врагов.'], 'survival' => ['Выживание', 'Лечит и защищает союзников.']];
@endphp
<div class="tier-scroll" tabindex="0" aria-label="Тир-лист персонажей; прокрутите таблицу по горизонтали">
    <table class="tier-table">
        <thead><tr><th scope="col">Уровень</th>@foreach($roles as $role => [$label, $description])<th scope="col" class="tier-heading tier-heading--{{ $role }}"><strong>{{ $label }}</strong><span>{{ $description }}</span></th>@endforeach</tr></thead>
        <tbody>@foreach(['S', 'A', 'B', 'C'] as $tier)<tr><th scope="row" class="tier-rank tier-rank--{{ strtolower($tier) }}">{{ $tier }}</th>@foreach($roles as $role => [$label, $description])<td><div class="tier-cell">@forelse($placements->where('tier', $tier)->where('role', $role) as $character)
            @php($profile = config('character_profiles.'.$character->slug))
            @php($name = config('character_names')[$character->title] ?? $character->title)
            <a class="tier-character" href="{{ route('library.show', ['type' => 'character', 'slug' => $character->slug]) }}"><span class="tier-portrait">@if($profile)<img src="{{ asset('images/characters/'.$character->slug.'.webp') }}" alt="" loading="lazy">@else<span aria-hidden="true">{{ mb_substr($name, 0, 1) }}</span>@endif @if($profile && $profile['rarity'])<span class="tier-stars character-stars--{{ $profile['rarity'] }}" aria-label="{{ $profile['rarity'] }} звёзд">{{ str_repeat('★', $profile['rarity']) }}</span>@endif @if($character->slug === 'cinderella')<span class="character-new-badge">НОВОЕ</span>@endif @if($character->psychic_level)<span class="tier-psychic">P{{ $character->psychic_level }}</span>@endif</span><strong>{{ $name }}</strong></a>
        @empty<span class="tier-empty" aria-label="Нет персонажей">—</span>@endforelse</div></td>@endforeach</tr>@endforeach</tbody>
    </table>
</div>
<div class="tier-mobile">
    @foreach($roles as $role => [$label, $description])
        <section class="tier-mobile-section">
            <h2 class="tier-heading tier-heading--{{ $role }}"><strong>{{ $label }}</strong><span>{{ $description }}</span></h2>
            @foreach(['S', 'A', 'B', 'C'] as $tier)
                <div class="tier-mobile-row"><strong class="tier-rank tier-rank--{{ strtolower($tier) }}">{{ $tier }}</strong><div class="tier-cell">
                    @forelse($placements->where('tier', $tier)->where('role', $role) as $character)
            @php($profile = config('character_profiles.'.$character->slug))
            @php($name = config('character_names')[$character->title] ?? $character->title)
            <a class="tier-character" href="{{ route('library.show', ['type' => 'character', 'slug' => $character->slug]) }}"><span class="tier-portrait">@if($profile)<img src="{{ asset('images/characters/'.$character->slug.'.webp') }}" alt="" loading="lazy">@else<span aria-hidden="true">{{ mb_substr($name, 0, 1) }}</span>@endif @if($profile && $profile['rarity'])<span class="tier-stars character-stars--{{ $profile['rarity'] }}" aria-label="{{ $profile['rarity'] }} звёзд">{{ str_repeat('★', $profile['rarity']) }}</span>@endif @if($character->slug === 'cinderella')<span class="character-new-badge">НОВОЕ</span>@endif @if($character->psychic_level)<span class="tier-psychic">P{{ $character->psychic_level }}</span>@endif</span><strong>{{ $name }}</strong></a>
                            @empty<span class="tier-empty" aria-label="Нет персонажей">—</span>@endforelse
                </div></div>
            @endforeach
        </section>
    @endforeach
</div>
@endsection
