@extends('tool')
@section('title', 'Гайды')
@section('description', 'Руководства по Silver Palace.')
@section('seo_title', 'Гайды по Silver Palace — руководства и советы')
@section('seo_description', 'Гайды по Silver Palace: руководства по игровым механикам, персонажам и полезным инструментам для игроков.')
@section('tool')
<section class="panel tool-panel guides-panel" aria-label="Список гайдов">
    <div class="guides-list">
        @forelse($entries as $entry)
            <article class="guide-card">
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
</section>
@endsection
