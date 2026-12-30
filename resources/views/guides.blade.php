@extends('tool')
@section('title', 'Гайды')
@section('description', 'Билды персонажей, прохождения заданий, решения головоломок и игровые механики Silver Palace.')
@section('seo_title', 'Гайды по Silver Palace — руководства и советы')
@section('seo_description', 'Гайды по Silver Palace: билды персонажей, прохождения заданий, решения головоломок, боссы, прокачка и игровые механики.')
@section('tool')
@include('related-links', ['relatedTools' => ['map' => 'Интерактивная карта: сундуки и сейфы', 'characters.index' => 'База персонажей', 'catalog.motives' => 'Мотивы', 'calculator' => 'Калькулятор откровений', 'promocodes' => 'Промокоды Silver Palace']])
@php
    $topics = \App\Http\GuideCatalog::CATEGORIES;
    $guides = $entries->map(fn ($entry) => [
        'entry' => $entry,
        'category' => \App\Http\GuideCatalog::category($entry->slug, $entry->title),
    ]);
    $topicCounts = $guides->countBy('category');
@endphp
<section class="panel tool-panel guides-panel" aria-label="Список гайдов">
    <div class="guides-toolbar" data-guides-filter hidden>
        <div class="guides-controls" role="group" aria-label="Поиск и сортировка">
            <label class="guides-search">Поиск по гайдам<input type="search" placeholder="Например, Золушка или коды сейфов" maxlength="150" data-guides-query></label>
            <label class="guides-sort">Сортировка<select data-guides-sort><option value="relevance">По релевантности</option><option value="new">Сначала новые</option><option value="title">По алфавиту</option></select></label>
        </div>
        <fieldset class="guides-categories">
            <legend>Категории</legend>
            <div class="guides-category-options">
                <button type="button" class="guides-category" aria-pressed="true" data-guides-category="all">Все <span data-guides-category-count>{{ $guides->count() }}</span></button>
                @foreach($topics as $key => $topic)
                    @if($topicCounts->get($key, 0) > 0)
                        <button type="button" class="guides-category" aria-pressed="false" data-guides-category="{{ $key }}">{{ $topic }} <span data-guides-category-count>{{ $topicCounts->get($key) }}</span></button>
                    @endif
                @endforeach
            </div>
        </fieldset>
        <div class="guides-toolbar-footer">
            <p class="guides-count" data-guides-count role="status"></p>
            <button type="button" class="guides-reset" data-guides-reset hidden>Сбросить фильтры</button>
        </div>
    </div>
    <div class="guides-list">
        @forelse($guides as $guide)
            @php($entry = $guide['entry'])
            @php($category = $guide['category'])
            <article class="guide-card" data-guide-card data-guide-title="{{ $entry->title }}" data-guide-summary="{{ $entry->summary }}" data-guide-order="{{ $loop->index }}" data-guide-category="{{ $category }}" data-guide-keywords="{{ $topics[$category] }} {{ $entry->slug }} {{ \App\Http\GuideCatalog::keywords($entry->slug) }}">
                @if($entry->cover_image)
                    <a class="guide-card-image" href="{{ route('library.show', ['type' => 'guide', 'slug' => $entry->slug]) }}" tabindex="-1" aria-hidden="true"><img src="{{ $entry->cover_image }}" alt="" loading="lazy"></a>
                @endif
                <div class="guide-card-text">
                    <span class="guide-card-topic">{{ $topics[$category] }}</span>
                    <h2><a href="{{ route('library.show', ['type' => 'guide', 'slug' => $entry->slug]) }}">{{ $entry->title }}</a></h2>
                    @if($entry->summary)<p>{{ $entry->summary }}</p>@endif
                </div>
            </article>
        @empty
            <p class="tool-note">Гайды пока не опубликованы.</p>
        @endforelse
    </div>
    <p class="guides-empty" data-guides-empty hidden>Гайды не найдены. Измените запрос или выберите другую категорию.</p>
</section>
@endsection
