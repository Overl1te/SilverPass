@extends('tool')
@section('title', 'Моё досье')
@section('description', 'Коллекция, прокачка, цели и личный прогресс в Сильвернии в одном месте.')
@section('meta')
<meta name="robots" content="noindex, follow">
@endsection
@section('tool')
<div data-dossier data-entries="{{ json_encode($entries, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) }}" data-rewards-url="{{ route('calculator.reward-data') }}">
    <p class="tool-note">Досье показывает сохранённые в этом браузере данные. Оно не получает уровень и прогресс из игры автоматически. Коллекция может включать несколько импортированных профилей.</p>
    <div class="dossier-overview">
        <section class="panel dossier-tile">
            <h2>Коллекция</h2>
            <strong data-dossier-collection>—</strong>
            <p data-dossier-motives>—</p>
            <p><a href="{{ route('characters.index') }}">База персонажей</a> · <a href="{{ route('catalog.motives') }}">Мотивы</a></p>
        </section>
        <section class="panel dossier-tile">
            <h2>Исследование</h2>
            <strong data-dossier-map>—</strong>
            <p data-dossier-map-rewards>—</p>
            <a href="{{ route('map') }}">Открыть карту</a>
        </section>
        <section class="panel dossier-tile">
            <h2>Задания и достижения</h2>
            <strong data-dossier-achievements>—</strong>
            <p data-dossier-quests>—</p>
            <p><a href="{{ route('achievements') }}">Достижения</a> · <a href="{{ route('quests') }}">Задания</a></p>
        </section>
        <section class="panel dossier-tile">
            <h2>Цель откровений</h2>
            <strong data-dossier-goal>—</strong>
            <p data-dossier-goal-info>—</p>
            <a href="{{ route('calculator') }}">Калькулятор</a>
        </section>
        <section class="panel dossier-tile">
            <h2>План прокачки</h2>
            <strong data-dossier-materials>—</strong>
            <p data-dossier-materials-info>—</p>
            <a href="{{ route('planner') }}">Планировщик материалов</a>
        </section>
    </div>
    <section class="panel dossier-roster">
        <header class="dossier-roster-head">
            <div><h2>Мои персонажи</h2><p class="tool-note">Укажите текущий уровень вручную. Он не меняет цель в планировщике материалов.</p></div>
            <label><input type="checkbox" data-dossier-all> Показать всех</label>
        </header>
        <p data-dossier-status role="status" class="tool-note"></p>
        <div class="dossier-character-grid" data-dossier-characters></div>
        <noscript><p>Для чтения локального прогресса включите JavaScript.</p></noscript>
    </section>
</div>
@endsection
