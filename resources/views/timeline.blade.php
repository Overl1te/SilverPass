@extends('layout')
@section('title', 'Лента событий')
@section('description', 'Актуальные события, награды, сроки баннеров и будущие обновления Silver Palace.')
@section('seo_title', 'Календарь событий Silver Palace — баннеры, награды и обновления')
@section('seo_description', 'Календарь событий Silver Palace: текущие и будущие баннеры, игровые события, подарки, сроки получения наград, даты обновлений и архив.')
@section('content')
<section class="timeline-page" aria-labelledby="timeline-title">
    <header class="timeline-heading">
        <p class="eyebrow">Календарь Сильвернии</p>
        <h1 id="timeline-title">Лента событий</h1>
        <p>Следите за текущими событиями, забирайте награды вовремя и планируйте следующие откровения. Подробности и источники — внутри карточек.</p>
    </header>
    <div id="timeline" data-url="{{ route('timeline.data') }}">
        <p class="tool-note" role="status">Загружаем события…</p>
    </div>
    <noscript><p>Для фильтров и интерактивного календаря включите JavaScript. <a href="{{ route('banner-schedule') }}">Расписание баннеров</a> доступно без JavaScript.</p></noscript>
</section>
@endsection
