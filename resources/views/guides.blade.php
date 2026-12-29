@extends('tool')
@section('title', 'Гайды')
@section('description', 'Руководства по Silver Palace.')
@section('seo_title', 'Гайды по Silver Palace — руководства и советы')
@section('seo_description', 'Гайды по Silver Palace: руководства по игровым механикам, персонажам и полезным инструментам для игроков.')
@section('tool')
@include('related-links', ['relatedTools' => ['map' => 'Интерактивная карта: сундуки и сейфы', 'characters.index' => 'База персонажей', 'catalog.motives' => 'Мотивы', 'calculator' => 'Калькулятор откровений', 'promocodes' => 'Промокоды Silver Palace']])
<section class="panel tool-panel guides-panel" aria-label="Список гайдов">
    <div class="guides-toolbar" data-guides-filter>
        <label class="guides-search">Поиск по гайдам<input type="search" placeholder="Название или описание" data-guides-query></label>
        <label class="guides-sort">Сортировка<select data-guides-sort><option value="new">Сначала новые</option><option value="title">По алфавиту</option></select></label>
        <p class="guides-count" data-guides-count role="status"></p>
    </div>
    <div class="guides-list">
        @forelse($entries as $entry)
            <article class="guide-card" data-guide-card data-guide-title="{{ $entry->title }}" data-guide-summary="{{ $entry->summary }}" data-guide-order="{{ $loop->index }}">
                @if($entry->cover_image)
                    <a class="guide-card-image" href="{{ route('library.show', ['type' => 'guide', 'slug' => $entry->slug]) }}" tabindex="-1" aria-hidden="true"><img src="{{ $entry->cover_image }}" alt="" loading="lazy"></a>
                @endif
                <div class="guide-card-text"><h2><a href="{{ route('library.show', ['type' => 'guide', 'slug' => $entry->slug]) }}">{{ $entry->title }}</a></h2>
                @if($entry->summary)<p>{{ $entry->summary }}</p>@endif</div>
            </article>
        @empty
            <p class="tool-note">Гайды пока не опубликованы.</p>
        @endforelse
    </div>
    <p class="guides-empty" data-guides-empty hidden>Гайды не найдены. Попробуйте изменить запрос.</p>
</section>
@endsection
