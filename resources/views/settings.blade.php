@extends('tool')
@section('title', 'Настройки')
@section('description', 'Настройки хранения данных SilverPass.')
@section('tool')
<div class="reference-grid">
    <section class="panel">
        <h2>История круток</h2>
        <p class="tool-note">Перенесите историю круток из игры в журнал.</p>
        <p class="tool-links"><a href="{{ route('tracker.import') }}">Импорт круток</a></p>
    </section>
    <section class="panel">
        <h2>Cookies</h2>
        <p class="tool-note">Откройте настройки уведомления или прочитайте правила хранения данных.</p>
        <p class="tool-links"><button class="archive-button archive-button--quiet" type="button" data-cookie-open hidden>Настройки cookies</button><a href="{{ route('legal.cookies') }}">Политика cookies</a></p>
    </section>
</div>
@endsection
