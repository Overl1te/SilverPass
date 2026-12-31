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
@php($ogImage = $entry->cover_image ?: (file_exists(public_path('images/characters/'.$entry->slug.'.webp')) ? '/images/characters/'.$entry->slug.'.webp' : null))
@if($ogImage)
@section('og_image')
    <meta property="og:image" content="{{ rtrim(config('app.public_url'), '/').$ogImage }}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image" content="{{ rtrim(config('app.public_url'), '/').$ogImage }}">
@endsection
@endif
@section('content')
@if($entry->type === 'guide')
<a class="back-link" href="{{ route('guides') }}">← Гайды</a>
@elseif($entry->type === 'promo')
<a class="back-link" href="{{ route('promocodes') }}">← Промокоды</a>
@elseif(in_array($entry->type, ['motive', 'agnisia', 'insight', 'catalyst', 'gift', 'material', 'enemy'], true))
@php($catalog = match ($entry->type) {
    'motive' => ['catalog.motives', 'Мотивы'],
    'agnisia' => ['catalog.agnisias', 'Инсигнии'],
    'insight' => ['catalog.insights', 'Озарения'],
    'catalyst' => ['catalog.catalysts', 'Катализаторы'],
    'gift' => ['catalog.gifts', 'Подарки'],
    'material' => ['catalog.materials', 'Материалы'],
    'enemy' => ['catalog.enemies', 'Враги и боссы'],
})
<a class="back-link" href="{{ route($catalog[0]) }}">← {{ $catalog[1] }}</a>
@else
<a class="back-link" href="{{ route('characters.index') }}">← {{ $text['library.back'] ?? '' }}</a>
@endif
@php($profile = $entry->type === 'character' ? config('character_profiles.'.$entry->slug) : null)
@php($details = $entry->type === 'character' ? ($entry->character_details !== null ? json_decode($entry->character_details, true) : config('character_details.'.$entry->slug)) : null)
@php($isNewCharacter = in_array($entry->slug, ['bunsen', 'cordelia', 'feys', 'susan', 'skink', 'tinsley', 'morgane'], true))
@php($entryHtml = $entry->body ? \App\Http\ArticleRenderer::render($entry->body) : '')
@php(preg_match('~^<nav class="article-toc".*?</nav>~s', $entryHtml, $contentsMatch))
@php($entryContents = $contentsMatch[0] ?? '')
@php($entryHtml = substr($entryHtml, strlen($entryContents)))
<div class="entry-layout{{ $entryContents ? ' entry-layout--with-contents' : '' }}">
<article class="entry-panel"><div class="entry-heading {{ $isNewCharacter ? 'entry-heading--artwork' : '' }}">@if($profile)<img class="entry-portrait" src="{{ asset('images/characters/'.$entry->slug.'.webp') }}" alt="">@elseif($entry->type === 'character')<span class="character-monogram large" aria-hidden="true">{{ mb_substr($displayName, 0, 1) }}</span>@endif<div>@if($profile && $profile['rarity'])<p class="character-stars character-stars--{{ $profile['rarity'] }}">{{ str_repeat('★', $profile['rarity']) }}</p>@endif<h1>{{ $displayName }}</h1>@if($profile)<p class="entry-attributes">@include('resonance', ['element' => $profile['element'] ?? null])@if(! empty($profile['element']) && ! empty($profile['role'])) · @endif{{ $profile['role'] ?? '' }}</p>@endif @if($entry->type === 'character' && $profile && ! empty($profile['rarity']))<a class="archive-button archive-button--quiet entry-planner-link" href="{{ route('planner', ['character' => $entry->slug]) }}">Планировщик материалов</a>@endif</div></div>
@if(in_array($entry->type, ['character', 'motive'], true))
<div class="collection-entry" data-collection-entry data-collection-type="{{ $entry->type }}" data-collection-slug="{{ $entry->slug }}" data-collection-title="{{ $displayName }}"></div>
@endif
@if($entry->type === 'character' && $entry->slug !== 'detective')
<p class="tool-links"><a href="{{ route('catalog.gifts', ['character' => $entry->slug]) }}">Любимые подарки персонажа</a></p>
@endif
@if($entry->type === 'character')
<p class="tool-links"><a href="{{ route('catalog.materials', ['character' => $entry->slug]) }}">Материалы прокачки</a></p>
@endif
@if($characterStats && count($characterStats['rows']))
<div id="character-stats-board" class="character-stats-board" data-stats='@json($characterStats)' data-character-name="{{ $displayName }}"></div>
@elseif($entry->type === 'character' && $profile)
<section class="character-stats-board"><div class="character-stats-board__inner"><h2>Характеристики</h2><p class="character-stats-board__note">Подтверждённые характеристики пока недоступны. Мы добавим их после проверки игровых данных.</p></div></section>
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
@if($entry->type === 'insight' && $entry->cover_image)
<img src="{{ $entry->cover_image }}" width="128" height="144" style="object-fit: contain; max-width: 100%;" alt="{{ $displayName }} — игровая иконка озарения">
@endif
@if($entry->type === 'catalyst' && $entry->cover_image)
<img src="{{ $entry->cover_image }}" width="128" height="128" style="object-fit: contain; max-width: 100%;" alt="{{ $displayName }} — игровая иконка катализатора">
@endif
@if($entry->type === 'gift' && $entry->cover_image)
<img src="{{ $entry->cover_image }}" width="128" height="128" style="object-fit: contain; max-width: 100%;" alt="{{ $displayName }} — игровая иконка подарка">
@endif
@if($entry->type === 'material' && $entry->cover_image)
<img src="{{ $entry->cover_image }}" width="128" height="128" style="object-fit: contain; max-width: 100%;" alt="{{ $displayName }} — игровая иконка материала">
@endif
@if($entry->type === 'enemy' && $entry->cover_image)
<img src="{{ $entry->cover_image }}" width="256" height="256" style="object-fit: contain; max-width: 100%;" alt="{{ $displayName }} — игровое изображение противника">
@endif
@if($entry->type === 'guide' && $entry->cover_image)
<img class="guide-cover" src="{{ $entry->cover_image }}" alt="{{ $displayName }}">
@endif
@if($entry->type === 'guide')
<p class="section-label">Редакция SilverPass
    @if(! empty($entry->published_at))
    · <time datetime="{{ (new \DateTimeImmutable($entry->published_at, new \DateTimeZone('UTC')))->format(DATE_ATOM) }}">Опубликовано: {{ (new \DateTimeImmutable($entry->published_at))->format('d.m.Y') }}</time>
    @endif
    @if($modifiedAt = \App\Http\StructuredData::entryModifiedAt($entry))
    · <time datetime="{{ $modifiedAt }}">Обновлено: {{ (new \DateTimeImmutable($modifiedAt))->format('d.m.Y') }}</time>
    @endif
</p>
@endif
@if($entry->summary && ! $profile)<p class="entry-summary">{{ $entry->summary }}</p>@endif
@if($entry->body)<div class="entry-body">@if($entryContents)<div class="entry-inline-toc">{!! $entryContents !!}</div>@endif{!! $entryHtml !!}</div>@endif
@if(($materialEnemies ?? collect())->isNotEmpty())
<nav class="related-links" aria-label="Враги для фарма материала">
    <strong>Противники подходящего семейства</strong>
    <ul>@foreach($materialEnemies as $enemy)<li><a href="{{ route('library.show', ['type' => 'enemy', 'slug' => $enemy->slug]) }}">{{ $enemy->title }}</a></li>@endforeach</ul>
</nav>
@endif
@if(($mentionedMotives ?? collect())->isNotEmpty())
<nav class="related-links" aria-label="Мотивы из материала">
    <strong>Мотивы из этого материала</strong>
    <ul>
        @foreach($mentionedMotives as $motive)
            <li><a href="{{ route('library.show', ['type' => 'motive', 'slug' => $motive->slug]) }}">{{ $motive->title }}</a></li>
        @endforeach
        <li><a href="{{ route('catalog.motives') }}">Все мотивы</a></li>
    </ul>
</nav>
@endif
@if(($mentionedAgnisias ?? collect())->isNotEmpty())
<nav class="related-links" aria-label="Инсигнии из материала">
    <strong>Комплекты инсигний из этого материала</strong>
    <ul>
        @foreach($mentionedAgnisias as $agnisia)
            <li><a href="{{ route('library.show', ['type' => 'agnisia', 'slug' => $agnisia->slug]) }}">{{ $agnisia->title }}</a></li>
        @endforeach
        <li><a href="{{ route('catalog.agnisias') }}">Все инсигнии</a></li>
    </ul>
</nav>
@endif
@if(($mentionedInsights ?? collect())->isNotEmpty())
<nav class="related-links" aria-label="Озарения из материала">
    <strong>Озарения из этого материала</strong>
    <ul>
        @foreach($mentionedInsights as $insight)
            <li><a href="{{ route('library.show', ['type' => 'insight', 'slug' => $insight->slug]) }}">{{ $insight->title }}</a></li>
        @endforeach
        <li><a href="{{ route('catalog.insights') }}">Все озарения</a></li>
    </ul>
</nav>
@endif
@if(($mentionedCatalysts ?? collect())->isNotEmpty())
<section class="entry-related"><h2>Катализаторы из сборки</h2><ul>
    @foreach($mentionedCatalysts as $catalyst)
    <li><a href="{{ route('library.show', ['type' => 'catalyst', 'slug' => $catalyst->slug]) }}">{{ $catalyst->title }}</a></li>
    @endforeach
    <li><a href="{{ route('catalog.catalysts') }}">Все катализаторы</a></li>
</ul></section>
@endif
@if($entry->type === 'agnisia' && ($relatedEntries ?? collect())->isNotEmpty())
<nav class="related-links" aria-label="Комплекты из того же испытания">
    <strong>Комплекты из того же испытания</strong>
    <ul>
        @foreach($relatedEntries as $related)
            <li><a href="{{ route('library.show', ['type' => 'agnisia', 'slug' => $related->slug]) }}">{{ $related->title }}</a></li>
        @endforeach
        <li><a href="{{ route('catalog.agnisias') }}">Все инсигнии</a></li>
    </ul>
</nav>
@endif
@if($entry->type === 'motive' && ($relatedEntries ?? collect())->isNotEmpty())
<nav class="related-links" aria-label="Другие мотивы класса">
    <strong>Другие мотивы этого класса</strong>
    <ul>
        @foreach($relatedEntries as $related)
            <li><a href="{{ route('library.show', ['type' => 'motive', 'slug' => $related->slug]) }}">{{ $related->title }}</a></li>
        @endforeach
        <li><a href="{{ route('catalog.motives') }}">Сравнить все мотивы</a></li>
    </ul>
</nav>
@endif
@if(in_array($entry->type, ['guide', 'character'], true))
    @include('related-links', ['relatedEntries' => $relatedEntries ?? [], 'relatedTools' => $entry->type === 'character' || str_ends_with($entry->slug, '-bild-gayd') ? ['catalog.motives' => 'Мотивы Silver Palace', 'catalog.agnisias' => 'Инсигнии', 'catalog.insights' => 'Озарения', 'catalog.catalysts' => 'Катализаторы', 'tier-list' => 'Тир-лист персонажей'] : ['map' => 'Интерактивная карта Сильвернии', 'promocodes' => 'Промокоды Silver Palace', 'calculator' => 'Калькулятор откровений', 'tracker.import' => 'Импорт истории откровений']])
@endif
@if($entry->type !== 'character' && $entry->source_url)<a href="{{ $entry->source_url }}" rel="noopener noreferrer">{{ parse_url($entry->source_url, PHP_URL_HOST) }}</a>@endif
</article>
@if($entryContents)
    <aside class="entry-contents" aria-label="Навигация по статье">{!! $entryContents !!}</aside>
@endif
</div>
@endsection
