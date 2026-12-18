@extends('layout')
@section('title', 'Лента событий')
@section('description', 'Хронология событий Silver Palace по материалам архива.')
@section('content')
<section class="timeline-page" aria-labelledby="timeline-title">
    <header class="timeline-heading"><h1 id="timeline-title">Лента событий</h1></header>
    <div id="timeline" data-url="{{ route('timeline.data') }}" aria-live="polite">
        <p class="tool-note" role="status">Загружаем события…</p>
    </div>
    <noscript><p>Для отображения ленты включите JavaScript.</p></noscript>
</section>
@endsection
