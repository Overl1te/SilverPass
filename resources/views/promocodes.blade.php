@extends('tool')
@php
    $lastmod = $entries->map(fn ($entry) => \App\Http\StructuredData::entryModifiedAt($entry))->filter()->max();
    $updated = $lastmod ? new \DateTimeImmutable($lastmod) : null;
    $months = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
    $period = $updated ? $months[(int) $updated->format('n') - 1].' '.$updated->format('Y') : null;
    $expired = $entries->filter(fn ($entry) => str_starts_with($entry->summary ?? '', 'Истёк:') || str_starts_with($entry->summary ?? '', 'По сообщениям истёк:'));
    $available = $entries->reject(fn ($entry) => $expired->contains('slug', $entry->slug));
    $reported = $available->filter(fn ($entry) => str_starts_with($entry->summary ?? '', 'По сообщениям работает:'));
@endphp
@section('title', 'Промокоды Silver Palace')
@section('description', 'Новые промокоды Сильвер Палас, награды, статус действия и способы активации.')
@section('seo_title', 'Промокоды Silver Palace'.($period ? ' — '.$period : '').': новые коды и награды')
@section('seo_description', 'Актуальные промокоды Silver Palace (Сильвер Палас)'.($period ? ' на '.$period : '').'. Коды, награды, истёкшие промокоды и инструкция по активации в игре и на официальном сайте.')
@section('tool')
@php
    $guideHtml = $guide ? \App\Http\ArticleRenderer::render($guide->body ?? '') : '';
    preg_match('~^<nav class="article-toc".*?</nav>~s', $guideHtml, $contentsMatch);
    $contents = $contentsMatch[0] ?? '';
    $guideHtml = substr($guideHtml, strlen($contents));
@endphp
<div class="promo-layout">
<div class="promo-main">
<section id="promo-codes" class="panel tool-panel promo-panel">
    <h2>Промокоды, которые можно попробовать</h2>
    <p class="tool-note promo-note">
        @if($updated)<time datetime="{{ $lastmod }}">Список обновлён {{ $updated->format('d.m.Y') }}.</time>@endif
        @if($reported->isNotEmpty()) Кодов с сообщениями об успешной активации: {{ $reported->count() }}. @endif
        Срок действия может измениться. Неофициальные коды сверены по внешним источникам, а не активированы редакцией на игровом аккаунте.
    </p>
    <p class="promo-official"><a class="archive-button" href="https://silverpalace.elementagames.com/special/gift/" target="_blank" rel="noopener noreferrer">Официальная активация кода ↗</a></p>
    <div class="promo-list">
    @forelse($available as $entry)
        <article class="promo-card">
            <div class="promo-card-content">
                <h3 class="promo-code-title"><a href="{{ route('library.show', ['type' => 'promo', 'slug' => $entry->slug]) }}">{{ $entry->title }}</a></h3>
                <span class="promo-status">{{ str_starts_with($entry->summary ?? '', 'По сообщениям работает:') ? 'Сообщается, что работает' : 'Статус не подтверждён' }}</span>
                <p>{{ preg_replace('/^По сообщениям работает:\s*/u', '', $entry->summary ?? '') }}</p>
                @if($entry->source_url)<a class="promo-source" href="{{ $entry->source_url }}" rel="noopener noreferrer">Источник сведений</a>@endif
            </div>
            <button type="button" class="promo-copy" data-code="{{ $entry->title }}">Скопировать код</button>
        </article>
    @empty
        <p class="tool-note">Промокоды пока не опубликованы.</p>
    @endforelse
    </div>
</section>
@if($expired->isNotEmpty())
<section id="expired-codes" class="panel tool-panel promo-panel">
    <h2>Истёкшие промокоды</h2>
    <p class="tool-note">Оставляем архив, чтобы отличать старые коды от новых.</p>
    <div class="promo-list">
        @foreach($expired as $entry)
        <article class="promo-card promo-card--expired">
            <div class="promo-card-content">
                <h3 class="promo-code-title"><a href="{{ route('library.show', ['type' => 'promo', 'slug' => $entry->slug]) }}">{{ $entry->title }}</a></h3>
                <span class="promo-status">{{ str_starts_with($entry->summary ?? '', 'Истёк:') ? 'Истёк официально' : 'По сообщениям истёк' }}</span>
                <p>{{ preg_replace('/^(?:Истёк|По сообщениям истёк):\s*/u', '', $entry->summary ?? '') }}</p>
                @if($entry->source_url)<a class="promo-source" href="{{ $entry->source_url }}" rel="noopener noreferrer">Источник сведений</a>@endif
            </div>
        </article>
        @endforeach
    </div>
</section>
@endif
@if($guide)
    <section id="promo-guide" class="panel tool-panel promo-guide">
        <h2>{{ $guide->title }}</h2>
        <div class="entry-body">{!! $guideHtml !!}</div>
    </section>
@endif
@include('related-links', ['relatedEntries' => $relatedEntries ?? [], 'relatedTools' => ['map' => 'Интерактивная карта: сундуки и сейфы', 'calculator' => 'Калькулятор откровений', 'banner-schedule' => 'Расписание баннеров']])
</div>
<aside class="promo-contents" aria-label="Навигация по странице">
    <div class="article-toc">
        <strong>Содержание</strong>
        <ol>
            <li><a href="#promo-codes">Новые промокоды</a></li>
            @if($expired->isNotEmpty())<li><a href="#expired-codes">Истёкшие коды</a></li>@endif
            @if($guide)<li><a href="#promo-guide">{{ $guide->title }}</a></li>@endif
        </ol>
        @if($contents){!! $contents !!}@endif
    </div>
</aside>
</div>
@endsection
