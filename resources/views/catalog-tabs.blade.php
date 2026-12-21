<nav class="catalog-tabs" aria-label="Разделы базы данных">
    @foreach(['characters.index' => 'Персонажи', 'catalog.motives' => 'Мотивы', 'catalog.agnisias' => 'Агнистии', 'catalog.insights' => 'Озарения'] as $name => $label)
        <a href="{{ route($name) }}" @if(request()->routeIs($name)) aria-current="page" @endif>{{ $label }}</a>
    @endforeach
</nav>
