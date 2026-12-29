@extends('layout')
@php($displayName = config('character_names')[$entry->title] ?? $entry->title)
@php($defaultTitle = $entry->type === 'character' ? $displayName.' — персонаж Silver Palace' : (str_contains(mb_strtolower($displayName), 'silver palace') ? $displayName : $displayName.' — Silver Palace'))
@php($defaultDescription = match ($entry->type) {
    'character' => $displayName.' — персонаж Silver Palace. Сведения о герое, его навыках и резонансе в энциклопедии SilverPass.',
    'promo' => 'Промокод '.$displayName.' для Silver Palace. '.($entry->summary ?: 'Информация о коде и наградах.'),
    default => ($entry->summary ? rtrim($entry->summary, '. ').'. ' : '').'Гайд по Silver Palace на SilverPass.',
})
@section('title', $entry->seo_title ?: $defaultTitle)
@section('description', $entry->seo_description ?: $defaultDescription)
@if($entry->type === 'guide' && $entry->cover_image)
@section('meta')
    <meta property="og:image" content="{{ rtrim(config('app.public_url'), '/').$entry->cover_image }}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image" content="{{ rtrim(config('app.public_url'), '/').$entry->cover_image }}">
@endsection
@endif
@section('content')
@if($entry->type === 'guide')
<a class="back-link" href="{{ route('guides') }}">← Гайды</a>
@elseif($entry->type === 'promo')
<a class="back-link" href="{{ route('promocodes') }}">← Промокоды</a>
@else
<a class="back-link" href="{{ route('characters.index') }}">← {{ $text['library.back'] ?? '' }}</a>
@endif
@php($profile = $entry->type === 'character' ? config('character_profiles.'.$entry->slug) : null)
@php($details = $entry->type === 'character' ? ($entry->character_details !== null ? json_decode($entry->character_details, true) : config('character_details.'.$entry->slug)) : null)
@php($isNewCharacter = in_array($entry->slug, ['bunsen', 'cordelia', 'feys', 'susan', 'skink', 'tinsley', 'morgane'], true))
@php($characterStats = $profile ? [
    'health' => ['min' => $entry->slug === 'firtho' ? 756 : 700, 'max' => $entry->slug === 'firtho' ? 5512 : 4300],
    'attack' => ['min' => $entry->slug === 'firtho' ? 22 : 35, 'max' => $entry->slug === 'firtho' ? 275 : 240],
    'defense' => ['min' => $entry->slug === 'firtho' ? 32 : 40, 'max' => $entry->slug === 'firtho' ? 714 : 390],
    'critRate' => ['min' => 5, 'max' => 5],
    'critDamage' => ['min' => 50, 'max' => 50],
] : null)
@php($entryHtml = $entry->body ? \App\Http\ArticleRenderer::render($entry->body) : '')
@php(preg_match('~^<nav class="article-toc".*?</nav>~s', $entryHtml, $contentsMatch))
@php($entryContents = $contentsMatch[0] ?? '')
@php($entryHtml = substr($entryHtml, strlen($entryContents)))
<div class="entry-layout{{ $entryContents ? ' entry-layout--with-contents' : '' }}">
<article class="entry-panel"><div class="entry-heading {{ $isNewCharacter ? 'entry-heading--artwork' : '' }}">@if($profile)<img class="entry-portrait" src="{{ asset('images/characters/'.$entry->slug.'.webp') }}" alt="">@elseif($entry->type === 'character')<span class="character-monogram large" aria-hidden="true">{{ mb_substr($displayName, 0, 1) }}</span>@endif<div>@if($profile && $profile['rarity'])<p class="character-stars character-stars--{{ $profile['rarity'] }}">{{ str_repeat('★', $profile['rarity']) }}</p>@endif<h1>{{ $displayName }}</h1>@if($profile)<p class="entry-attributes">@include('resonance', ['element' => $profile['element'] ?? null])@if(! empty($profile['element']) && ! empty($profile['role'])) · @endif{{ $profile['role'] ?? '' }}</p>@endif</div></div>
@if(in_array($entry->type, ['character', 'motive'], true))
<div class="collection-entry" data-collection-entry data-collection-type="{{ $entry->type }}" data-collection-slug="{{ $entry->slug }}" data-collection-title="{{ $displayName }}"></div>
@endif
@if($characterStats)
<div id="character-stats-board" class="character-stats-board" data-stats='@json($characterStats)' data-character-name="{{ $displayName }}"></div>
@endif
@if($details)
<div class="profile-sections">
    <section class="profile-section"><p class="section-label">Личное дело</p><h2>Биография</h2><div class="entry-body">{!! \App\Http\ArticleRenderer::render($details['bio'] ?? '', false) !!}</div></section>
    <section class="profile-section"><p class="section-label">Боевые сведения</p><h2>Навыки</h2>
        @if(! empty($details['combat']))<div class="entry-body">{!! \App\Http\ArticleRenderer::render($details['combat'], false) !!}</div>@endif
        @if(! empty($details['basic']))<h3>Обычная атака</h3><div class="entry-body">{!! \App\Http\ArticleRenderer::render($details['basic'], false) !!}</div>@endif
    </section>
</div>
@endif
@if($entry->type === 'guide' && $entry->cover_image)
<img class="guide-cover" src="{{ $entry->cover_image }}" alt="{{ $displayName }}">
@endif
@if($entry->summary && ! $profile)<p class="entry-summary">{{ $entry->summary }}</p>@endif
@if($entry->body)<div class="entry-body">@if($entryContents)<div class="entry-inline-toc">{!! $entryContents !!}</div>@endif{!! $entryHtml !!}</div>@endif
@if($entry->type !== 'character' && $entry->source_url)<a href="{{ $entry->source_url }}" rel="noopener noreferrer">{{ parse_url($entry->source_url, PHP_URL_HOST) }}</a>@endif
</article>
@if($entryContents)
    <aside class="entry-contents" aria-label="Навигация по статье">{!! $entryContents !!}</aside>
@endif
</div>
@endsection
