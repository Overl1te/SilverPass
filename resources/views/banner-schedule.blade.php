@extends('tool')
@section('title', 'Расписание баннеров')
@section('description', 'Текущие и будущие баннеры персонажей и мотивов Silver Palace.')
@section('seo_title', 'Баннеры Silver Palace — расписание персонажей и мотивов')
@section('seo_description', 'Расписание баннеров Silver Palace: персонажи, мотивы, даты начала и завершения игровых событий.')
@section('tool')
<div class="banner-schedule">
    <section class="banner-phase" data-banner-start="2026-12-14T11:00:00+08:00" data-banner-end="2027-01-04T11:59:00+08:00">
        <header class="banner-phase-heading"><div><p class="banner-schedule-kicker">ОБНОВЛЕНИЕ 1.0</p><h2>Первая половина</h2><p>14 декабря 2026 — 4 января 2027</p></div><p class="banner-schedule-countdown" data-banner-countdown></p></header>
        <div class="banner-pair">
            <article class="banner-tile" itemscope itemtype="https://schema.org/CreativeWork"><img itemprop="image" src="{{ asset('images/banners/limited-character.webp') }}" alt="Баннер Золушки «Мстительный муравей»"><div class="banner-tile-copy"><p class="banner-schedule-kicker">ВРЕМЕННЫЙ РЕПЕРТУАР</p><h3 itemprop="name">Мстительный муравей</h3><p>Золушка <span>5★</span> · Игнис · отступник</p><p class="banner-tile-detail" itemprop="description">С повышенным шансом: Бентам, Аргос и Фирто (4★).</p></div></article>
            <article class="banner-tile" itemscope itemtype="https://schema.org/CreativeWork"><img itemprop="image" src="{{ asset('images/banners/limited-motive.webp') }}" alt="Баннер мотива «Пламя в её сердце»"><div class="banner-tile-copy"><p class="banner-schedule-kicker">ВРЕМЕННЫЙ МОНОЛОГ</p><h3 itemprop="name">Пламя в её сердце</h3><p>Тайна горящего камня <span>5★</span></p><p class="banner-tile-detail" itemprop="description">С повышенным шансом: Тайна кабинета, Тайна притворной искренности и Тайна сердцебиения (4★).</p></div></article>
        </div>
    </section>
    <section class="banner-phase" data-banner-start="2027-01-04T12:00:00+08:00" data-banner-end="2027-01-25T05:59:00+08:00">
        <header class="banner-phase-heading"><div><p class="banner-schedule-kicker">ОБНОВЛЕНИЕ 1.0</p><h2>Вторая половина</h2><p>4–25 января 2027</p></div><p class="banner-schedule-countdown" data-banner-countdown></p></header>
        <div class="banner-pair">
            <article class="banner-tile" itemscope itemtype="https://schema.org/CreativeWork"><img itemprop="image" src="{{ asset('images/banners/red-rose-character.webp') }}" alt="Баннер Алой Розы «Цветок на крови»" loading="lazy"><div class="banner-tile-copy"><p class="banner-schedule-kicker">ВРЕМЕННЫЙ РЕПЕРТУАР</p><h3 itemprop="name">Цветок на крови</h3><p>Алая Роза <span>5★</span> · Игнис · спаситель</p></div></article>
            <article class="banner-tile" itemscope itemtype="https://schema.org/CreativeWork"><img itemprop="image" src="{{ asset('images/banners/red-rose-motive.webp') }}" alt="Баннер мотива «Войны роз»" loading="lazy"><div class="banner-tile-copy"><p class="banner-schedule-kicker">ВРЕМЕННЫЙ МОНОЛОГ</p><h3 itemprop="name">Войны роз</h3><p>Тайна кровавой бойни <span>5★</span></p></div></article>
        </div>
    </section>
    <section class="banner-phase" data-banner-date="2027-01-25">
        <header class="banner-phase-heading"><div><p class="banner-schedule-kicker">СЛЕДУЮЩЕЕ ОБНОВЛЕНИЕ</p><h2>Будущие баннеры</h2><p>С 25 января 2027 · дата окончания не объявлена</p></div><p class="banner-schedule-countdown" data-banner-countdown></p></header>
        <div class="banner-pair">
            <article class="banner-tile" itemscope itemtype="https://schema.org/CreativeWork"><img itemprop="image" src="{{ asset('images/characters/bunsen.webp') }}" alt="Баннер Бунзен" loading="lazy"><div class="banner-tile-copy"><p class="banner-schedule-kicker">ВРЕМЕННЫЙ РЕПЕРТУАР</p><h3 itemprop="name">Звезда в сумерках</h3><p>Бунзен <span>5★</span> · Гравитас · страж</p></div></article>
            <article class="banner-tile" itemscope itemtype="https://schema.org/CreativeWork"><div class="banner-placeholder">Изображение баннера пока не найдено</div><div class="banner-tile-copy"><p class="banner-schedule-kicker">ВРЕМЕННЫЙ МОНОЛОГ</p><h3 itemprop="name">Ни зова сердца, ни родного крова</h3><p>Сигнатурный мотив Бунзен</p></div></article>
        </div>
    </section>
</div>
@endsection
