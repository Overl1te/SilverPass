@extends('layout')
@section('title', 'Лента событий')
@section('description', 'Хронология событий Silver Palace по материалам архива.')
@section('seo_title', 'Календарь событий Silver Palace — баннеры, награды и обновления')
@section('seo_description', 'Календарь событий Silver Palace: текущие и будущие баннеры, игровые события, подарки, сроки получения наград, даты обновлений и архив.')
@section('content')
<section class="timeline-page" aria-labelledby="timeline-title">
    <header class="timeline-heading"><h1 id="timeline-title">Лента событий</h1></header>
    <div id="timeline" data-url="{{ route('timeline.data') }}" aria-live="polite">
        <p class="tool-note" role="status">Загружаем события…</p>
    </div>
    <noscript><p>Для отображения ленты включите JavaScript.</p></noscript>
</section>
@endsection
