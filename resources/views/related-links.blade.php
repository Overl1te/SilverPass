<nav class="related-links" aria-label="Связанные материалы">
    <strong>Ещё в SilverPass</strong>
    <ul>
        @foreach($relatedEntries ?? [] as $related)
            <li><a href="{{ route('library.show', ['type' => $related->type, 'slug' => $related->slug]) }}">{{ $related->title }}</a></li>
        @endforeach
        @foreach($relatedTools ?? [] as $routeName => $label)
            <li><a href="{{ route($routeName) }}">{{ $label }}</a></li>
        @endforeach
    </ul>
</nav>
