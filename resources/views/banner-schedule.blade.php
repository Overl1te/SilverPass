@extends('tool')
@section('title', 'Расписание баннеров')
@section('description', 'Текущие и будущие баннеры персонажей и мотивов Silver Palace.')
@section('seo_title', 'Баннеры Silver Palace — расписание персонажей и мотивов')
@section('seo_description', 'Расписание баннеров Silver Palace: персонажи, мотивы, даты начала и завершения игровых событий.')
@section('tool')
<div class="banner-calendar-links">
    <a class="archive-button archive-button--quiet" href="{{ route('banner-schedule.calendar') }}" download="silverpass-banners.ics">Скачать календарь баннеров (.ics)</a>
</div>
<div class="banner-schedule">
    @foreach(['phase-1' => ['phase-1-character', 'phase-1-motive'], 'phase-2' => ['phase-2-character', 'phase-2-motive'], 'future' => ['future-character', 'future-motive']] as $phaseKey => $pair)
        @php($phase = $bannerNames[$pair[0]])
        <section class="banner-phase" @if(isset($phase['end'])) data-banner-start="{{ $phase['start'] }}" data-banner-end="{{ $phase['end'] }}" @else data-banner-date="{{ $phase['start'] }}" @endif>
            <header class="banner-phase-heading"><div><p class="banner-schedule-kicker">{{ $phase['update'] }}</p><h2>{{ $phase['phase'] }}</h2><p>{{ $phase['period'] }}</p></div><p class="banner-schedule-countdown" data-banner-countdown></p><a class="banner-calendar-link" href="{{ route('banner-schedule.calendar', ['phase' => $phaseKey]) }}" download="silverpass-banners-{{ $phaseKey }}.ics">Добавить в календарь</a></header>
            <div class="banner-pair">
                @foreach($pair as $index => $id)
                    @php($banner = $bannerNames[$id])
                    <article class="banner-tile" itemscope itemtype="https://schema.org/CreativeWork">@if($banner['image'])<img itemprop="image" src="{{ $banner['image'] }}" alt="{{ $banner['alt'] ?? '' }}" @if(!str_starts_with($id, 'phase-1')) loading="lazy" @endif>@else<div class="banner-placeholder">Изображение баннера пока не найдено</div>@endif<div class="banner-tile-copy"><p class="banner-schedule-kicker">{{ $index === 0 ? 'ВРЕМЕННЫЙ РЕПЕРТУАР' : 'ВРЕМЕННЫЙ МОНОЛОГ' }}</p><h3 itemprop="name">{{ $banner['name'] }}</h3><p>{{ $banner['subtitle'] }}@if(!empty($banner['rarity'])) <span>{{ $banner['rarity'] }}</span>@endif{{ $banner['suffix'] ?? '' }}</p>@if(!empty($banner['description']))<p class="banner-tile-detail" itemprop="description">{{ $banner['description'] }}</p>@endif</div></article>
                @endforeach
            </div>
        </section>
    @endforeach
</div>
@endsection
