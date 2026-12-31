<nav class="catalog-tabs" aria-label="Разделы базы данных">
    @foreach(['characters.index' => 'Персонажи', 'catalog.motives' => 'Мотивы', 'catalog.agnisias' => 'Инсигнии', 'catalog.insights' => 'Озарения', 'catalog.catalysts' => 'Катализаторы', 'catalog.gifts' => 'Подарки', 'catalog.materials' => 'Материалы', 'catalog.enemies' => 'Враги'] as $name => $label)
        <a href="{{ route($name) }}" @if(request()->routeIs($name)) aria-current="page" @endif>{{ $label }}</a>
    @endforeach
</nav>
