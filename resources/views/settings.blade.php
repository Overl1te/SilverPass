@extends('tool')
@section('title', 'Настройки')
@section('description', 'Настройки хранения данных SilverPass.')
@section('tool')
<div class="reference-grid">
    <div id="yandex-sync-settings"></div>
    <section class="panel">
        <h2>История откровений</h2>
        <p class="tool-note">Перенесите историю откровений из игры в журнал.</p>
        <p class="tool-links"><a href="{{ route('tracker.import') }}">Импорт откровений</a> <button class="archive-button archive-button--quiet" type="button" data-history-export>Экспорт в JSON</button></p>
        <p class="tool-note" data-history-export-status role="status"></p>
    </section>
    <section class="panel support-card">
        <div class="support-card__content">
            <span class="support-card__eyebrow">SilverPass <span aria-hidden="true">✦</span></span>
            <h2>Поддержать проект</h2>
            <p>Ваша поддержка помогает SilverPass развиваться. Спасибо, что вы с нами!</p>
            <a class="archive-button support-card__button" href="https://pay.cloudtips.ru/p/dd59ffe1" target="_blank" rel="noopener noreferrer">Поддержать <span aria-hidden="true">↗</span></a>
        </div>
        <div class="support-card__art" aria-hidden="true">
            <img src="{{ asset('images/support-princess.webp') }}" alt="" loading="lazy">
        </div>
    </section>
    <section class="panel">
        <h2>Cookies</h2>
        <p class="tool-note">Управляйте необязательной аналитикой или прочитайте правила хранения данных.</p>
        <p class="tool-links"><button class="archive-button archive-button--quiet" type="button" data-cookie-open hidden>Настройки cookies</button><a href="{{ route('legal.cookies') }}">Политика cookies</a></p>
    </section>
</div>
@endsection
