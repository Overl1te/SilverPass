import { trackGoal } from './analytics';
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { initializeArchive } from './archive';
import { initializeTools } from './tools';
import { buildStatCards, hasPotentialBreak, CHARACTER_LEVEL_CHECKPOINTS } from './character-level-stats';
import { initializePlanner } from './tracker-planner';
import { initializeCollection } from './collection';
import { initializeGlobalSearch } from './global-search';
import { initializeGuidesFilter } from './guides-filter';
import { initializeChecklist } from './checklist';
import { initializeNavigation } from './navigation';
import '../css/tracker-planner.css';
import '../css/material-planner.css';
import { initializeErrorReporter } from './error-reporter';
import { loadPageData, prefetchPageData } from './page-data';
import '../css/banner-calendar.css';

const resonanceIcons = {
    'Альба': 'alba',
    'Гляцио': 'glacies',
    'Гравитас': 'gravitas',
    'Игнис': 'ignis',
    'Радиацио': 'radiatio',
    'Ферруго': 'ferrugo',
    'Фульмен': 'fulmen',
};

function CharacterSearch({ label, empty }) {
    const [query, setQuery] = useState('');
    const [element, setElement] = useState('');
    const [role, setRole] = useState('');
    const [rarity, setRarity] = useState('');
    const [count, setCount] = useState(null);
    const entries = [...document.querySelectorAll('[data-character-name]')];
    const options = (key) => [...new Set(entries.map((entry) => entry.dataset[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));

    useEffect(() => {
        const search = query.trim().toLocaleLowerCase('ru');
        let visible = 0;
        entries.forEach((entry) => {
            const matches = entry.dataset.characterName.toLocaleLowerCase('ru').includes(search)
                && (!element || entry.dataset.element === element)
                && (!role || entry.dataset.role === role)
                && (!rarity || entry.dataset.rarity === rarity);
            entry.hidden = !matches;
            if (matches) visible += 1;
        });
        setCount(visible);
    }, [query, element, role, rarity]);

    const filter = (title, allLabel, values, selected, setSelected, format = (value) => value) => <fieldset className="character-filter-group"><legend>{title}</legend><div className="character-filter-options">{['', ...values].map((value) => <button type="button" key={value} aria-pressed={selected === value} onClick={() => setSelected(value)}>{value ? format(value) : allLabel}</button>)}</div></fieldset>;

    return <div className="character-filters"><div className="search-area"><label htmlFor="character-query">{label}</label><input id="character-query" type="search" placeholder="Введите имя персонажа" value={query} onChange={(event) => setQuery(event.target.value)} /></div>{filter('Резонанс', 'Все резонансы', options('element'), element, setElement, (value) => <>{resonanceIcons[value] && <img className="resonance-icon" src={`/images/resonance/${resonanceIcons[value]}.webp`} alt="" />}<span>{value}</span></>)}{filter('Роль', 'Все роли', options('role'), role, setRole)}{filter('Редкость', 'Любая редкость', options('rarity').reverse(), rarity, setRarity, (value) => `${value}★`)}<p className="character-filter-count" role="status">{count === 0 ? empty : count !== null ? `Показано персонажей: ${count} из ${entries.length}` : ''}</p></div>;
}

function CharacterStatsBoard({ data, characterName }) {
    const tickLevels = CHARACTER_LEVEL_CHECKPOINTS;
    const [levelIndex, setLevelIndex] = useState(1);
    const level = tickLevels[levelIndex];
    const [afterBreak, setAfterBreak] = useState(false);
    const breakAvailable = hasPotentialBreak(data.rows, level);
    const stats = buildStatCards(data, level, breakAvailable && afterBreak);
    const labels = {
        health: 'Здоровье', attack: 'Атака', defense: 'Защита',
        critRate: 'Шанс крит. удара', critDamage: 'Крит. урон',
        resonanceCritRate: 'Шанс крит. удара резонанса', resonanceCritDamage: 'Крит. урон резонанса',
        ultimateChargeEfficiency: 'Эфф. заряда сверхспособности',
    };
    const icons = { health: 'health', attack: 'attack', defense: 'defense', critRate: 'crit-rate', critDamage: 'crit-damage', resonanceCritRate: 'crit-rate', resonanceCritDamage: 'crit-damage' };
    const changeLevel = (event) => {
        setLevelIndex(Number(event.target.value));
        setAfterBreak(false);
    };
    const format = (value) => value.toLocaleString('ru-RU');

    return <section className="character-stats-board__inner" aria-labelledby="character-stats-heading">
        <div className="character-stats-board__topline">
            <div><p className="section-label">Боевой профиль</p><h2 id="character-stats-heading">Характеристики {characterName}</h2></div>
            <output className="character-level-value" htmlFor="character-level"><span>Уровень</span><strong>{level}</strong></output>
        </div>
        {data.status === 'pre-release' && <p className="character-stats-board__note" role="status">Предрелизные данные: характеристики могут измениться после выхода персонажа.</p>}
        <label className="character-level-control" htmlFor="character-level">
            <span className="sr-only">Уровень персонажа</span>
            <input id="character-level" type="range" min="0" max={tickLevels.length - 1} step="1" value={levelIndex} aria-valuetext={level + ' уровень'} onChange={changeLevel} />
            <span className="character-level-ticks" aria-hidden="true">{tickLevels.map((value) => <i key={value}>{value}</i>)}</span>
        </label>
        {breakAvailable && <div className="character-potential-control" role="group" aria-label="Повышение потенциала">
            <button type="button" aria-pressed={!afterBreak} onClick={() => setAfterBreak(false)}>До повышения</button>
            <button type="button" aria-pressed={afterBreak} onClick={() => setAfterBreak(true)}>После повышения</button>
        </div>}
        {stats.length ? <div className="character-stats-grid" aria-live="polite">{stats.map(({ key, value, min, max, suffix, fixed }) =>
            <div className="character-stat" key={key} data-stat={key}>
                <div className="character-stat__heading">
                    {icons[key] && <img className="character-stat__icon" src={'/images/character-stats/' + icons[key] + '.svg'} alt="" />}
                    <span>{labels[key]}</span><strong>{format(value)}{suffix}</strong>
                </div>
                {!fixed && <div className="character-stat__bar" role="progressbar" aria-label={labels[key] + ' на уровне ' + level} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}><span style={{ width: (max === min ? 100 : Math.min(100, value / max * 100)) + '%' }} /></div>}
                <small>{fixed ? 'Базовое значение' : <>Уровень 1 · {format(min)} <span aria-hidden="true">→</span> уровень 80 · {format(max)}</>}</small>
            </div>
        )}</div> : <p role="status">Подтверждённое значение для этой ступени пока недоступно.</p>}
        <p className="character-stats-board__note">Базовые характеристики без мотивов, снаряжения, прообразов и узлов методов. Значения получены из игровой таблицы, без приблизительной интерполяции.{data.verifiedOn && ' Данные от ' + data.verifiedOn + '.'}</p>
    </section>;
}

function showLoadError(container, retry) {
    const message = document.createElement('p');
    message.className = 'tool-note';
    message.setAttribute('role', 'alert');
    message.textContent = 'Не удалось загрузить данные. ';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'archive-button archive-button--quiet';
    button.textContent = 'Попробовать снова';
    button.addEventListener('click', () => {
        message.textContent = 'Загружаем данные…';
        retry();
    });
    message.append(button);
    container.replaceChildren(message);
}

function initializeImageViewer(signal) {
    const dialog = document.createElement('dialog');
    dialog.className = 'image-viewer';
    dialog.setAttribute('aria-label', 'Просмотр изображения');
    dialog.innerHTML = '<div class="image-viewer-stage"><img alt="" role="button" tabindex="0" aria-label="Увеличить изображение" aria-pressed="false"></div>';
    document.body.append(dialog);
    const image = dialog.querySelector('img');
    const stage = dialog.querySelector('.image-viewer-stage');
    let fittedWidth = 0;
    let closingTimer;
    const resetZoom = () => { fittedWidth = 0; image.style.width = ''; image.classList.remove('is-zoomed'); image.setAttribute('aria-label', 'Увеличить изображение'); image.setAttribute('aria-pressed', 'false'); stage.scrollTo(0, 0); };
    const enhance = (root) => {
        root.querySelectorAll('.entry-body img').forEach((item) => {
            if (item.closest('a, button')) return;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'article-image-button';
            button.setAttribute('aria-label', item.alt ? `Увеличить изображение: ${item.alt}` : 'Увеличить изображение');
            item.replaceWith(button);
            button.append(item);
        });
    };
    enhance(document);
    document.addEventListener('click', (event) => {
        const button = event.target.closest('.article-image-button');
        if (!button) return;
        const source = button.querySelector('img');
        resetZoom();
        image.src = source.currentSrc || source.src;
        image.alt = source.alt;
        dialog.classList.remove('is-closing');
        dialog.showModal();
        image.focus();
    }, { signal });
    const toggleZoom = () => {
        if (image.classList.contains('is-zoomed')) {
            image.style.width = `${fittedWidth}px`;
            image.addEventListener('transitionend', resetZoom, { once: true, signal });
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) resetZoom();
            image.setAttribute('aria-label', 'Увеличить изображение');
            image.setAttribute('aria-pressed', 'false');
            return;
        }
        fittedWidth = image.getBoundingClientRect().width;
        image.style.width = `${fittedWidth}px`;
        image.classList.add('is-zoomed');
        requestAnimationFrame(() => requestAnimationFrame(() => { image.style.width = `${fittedWidth * 2}px`; }));
        image.setAttribute('aria-label', 'Уменьшить изображение');
        image.setAttribute('aria-pressed', 'true');
    };
    image.addEventListener('click', toggleZoom, { signal });
    image.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggleZoom(); } }, { signal });
    const closeViewer = () => {
        if (dialog.classList.contains('is-closing')) return;
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) { dialog.close(); return; }
        dialog.classList.add('is-closing');
        closingTimer = setTimeout(() => { if (dialog.open) dialog.close(); dialog.classList.remove('is-closing'); }, 180);
    };
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); closeViewer(); }, { signal });
    dialog.addEventListener('click', (event) => { if (event.target === dialog || event.target === stage) closeViewer(); }, { signal });
    signal.addEventListener('abort', () => { clearTimeout(closingTimer); dialog.remove(); }, { once: true });
    return enhance;
}

let pageController;
let roots = [];
function initializePage() {
    pageController?.abort();
    roots.forEach((root) => root.unmount());
    roots = [];
    pageController = new AbortController();
    const signal = pageController.signal;
    if (document.querySelector('#interactive-map')) {
        import('./map').then(({ initializeMap }) => { if (!signal.aborted) initializeMap(); }).catch(() => {});
    }
    initializeArchive(signal);
    initializeTools(signal);
    initializePlanner(signal);
    initializeCollection(signal);
    initializeGlobalSearch(signal);
    initializeGuidesFilter(signal);
    initializeChecklist(signal);
    if (document.querySelector('[data-enemy-catalog]')) {
        import('./enemy-catalog').then(({initializeEnemyCatalog}) => { if (!signal.aborted) initializeEnemyCatalog(signal); }).catch(() => {});
    }
    if (document.querySelector('[data-material-catalog]')) {
        import('./material-catalog').then(({initializeMaterialCatalog}) => { if (!signal.aborted) initializeMaterialCatalog(signal); }).catch(() => {});
    }
    if (document.querySelector('[data-gift-catalog]')) {
        import('./gift-catalog').then(({initializeGiftCatalog}) => { if (!signal.aborted) initializeGiftCatalog(signal); }).catch(() => {});
    }
    if (document.querySelector('[data-dossier]')) {
        import('./dossier').then(({initializeDossier}) => { if (!signal.aborted) initializeDossier(signal); }).catch(() => { if (!signal.aborted) document.querySelector('[data-dossier-status]').textContent = 'Не удалось загрузить досье. Обновите страницу.'; });
    }
    const enhanceArticleImages = initializeImageViewer(signal);
    const bannerCards = document.querySelectorAll('[data-banner-countdown]');
    if (bannerCards.length) {
        const updateCountdowns = () => bannerCards.forEach((output) => {
            const card = output.closest('.banner-phase');
            const now = Date.now();
            if (card.dataset.bannerDate) {
                const today = new Date();
                const localDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
                const days = Math.round((Date.parse(`${card.dataset.bannerDate}T00:00:00Z`) - localDay) / 86400000);
                output.textContent = days > 0 ? `До даты начала: ${days} дн. · время не объявлено` : 'Дата окончания не объявлена';
                return;
            }
            const start = Date.parse(card.dataset.bannerStart);
            const end = Date.parse(card.dataset.bannerEnd);
            if (now >= end) {
                output.textContent = 'Баннер завершён';
                return;
            }
            const remaining = Math.max(0, Math.floor(((now < start ? start : end) - now) / 1000));
            const days = Math.floor(remaining / 86400);
            const hours = Math.floor(remaining % 86400 / 3600);
            const minutes = Math.floor(remaining % 3600 / 60);
            const seconds = remaining % 60;
            output.textContent = `${now < start ? 'До начала' : 'До окончания'}: ${days} дн. ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        });
        updateCountdowns();
        const timer = setInterval(updateCountdowns, 1000);
        signal.addEventListener('abort', () => clearInterval(timer), { once: true });
    }
    const mount = (element, component) => {
        const root = createRoot(element);
        roots.push(root);
        root.render(component);
    };
    const mountStatsBoard = (container) => {
        const statsBoard = container.matches?.('#character-stats-board') ? container : container.querySelector?.('#character-stats-board');
        if (statsBoard) {
            mount(statsBoard, <CharacterStatsBoard data={JSON.parse(statsBoard.dataset.stats)} characterName={statsBoard.dataset.characterName} />);
        }
    };
    const search = document.getElementById('character-search');
    const characters = document.getElementById('character-content');
    if (characters) {
        const dialog = document.createElement('dialog');
        dialog.className = 'case-dialog';
        dialog.setAttribute('aria-label', 'Досье персонажа');
        dialog.innerHTML = '<div class="case-file"><div class="case-toolbar"><span>Архив / Личное дело</span><button type="button" class="case-close" aria-label="Закрыть досье"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div><div class="case-content" aria-live="polite"></div></div>';
        characters.append(dialog);
        const content = dialog.querySelector('.case-content');
        dialog.querySelector('.case-close').addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
        content.addEventListener('click', (event) => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const link = event.target.closest('.article-toc a[href^="#"]');
            if (!link) return;
            const id = decodeURIComponent(link.getAttribute('href').slice(1));
            const target = [...content.querySelectorAll('[id]')].find((element) => element.id === id);
            if (!target) return;
            event.preventDefault();
            target.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
        }, { signal });
        characters.addEventListener('click', async (event) => {
            const link = event.target.closest('.character-card');
            if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            content.textContent = 'Открываем дело…';
            dialog.showModal();
            dialog.scrollTop = 0;
            try {
                const response = await fetch(link.href, { signal });
                if (!response.ok) throw new Error('Unavailable');
                const page = new DOMParser().parseFromString(await response.text(), 'text/html');
                const entry = page.querySelector('.entry-panel');
                if (!entry) throw new Error('Unavailable');
                const fullLink = document.createElement('a');
                fullLink.href = link.href;
                fullLink.className = 'case-full-link';
                fullLink.textContent = 'Открыть страницу персонажа ↗';
                content.replaceChildren(entry, fullLink);
                enhanceArticleImages(content);
                mountStatsBoard(content);
                if (dialog.open && !signal.aborted) trackGoal('view_character');
            } catch (error) {
                if (!signal.aborted) {
                    content.textContent = 'Не удалось открыть дело. ';
                    const fallback = document.createElement('a');
                    fallback.href = link.href;
                    fallback.textContent = 'Перейти на страницу персонажа';
                    content.append(fallback);
                }
            }
        }, { signal });
        const loadCharacters = async () => {
            try {
                const html = await loadPageData(characters.dataset.url, 'html');
                if (signal.aborted) return;
                const list = document.createElement('div');
                list.innerHTML = html;
                characters.replaceChildren(list, dialog);
                if (search) mount(search, <CharacterSearch label={search.dataset.label} empty={search.dataset.empty} />);
            } catch (error) {
                if (!signal.aborted) showLoadError(characters, loadCharacters);
            }
        };
        loadCharacters();
    }
    const tracker = document.getElementById('tracker');
    const yandexSync = document.getElementById('tracker-yandex-sync');
    if (yandexSync) {
        const loadSync = () => {
            if (signal.aborted) return;
            import('./tracker-yandex-sync').then(({ default: TrackerYandexSync }) => {
                if (!signal.aborted) mount(yandexSync, <TrackerYandexSync />);
            }).catch(() => {});
        };
        if ('requestIdleCallback' in window) requestIdleCallback(loadSync, { timeout: 2500 });
        else setTimeout(loadSync, 300);
    }
    if (tracker) {
        window.trackerText = JSON.parse(tracker.dataset.text);
        import('./tracker').then(({ default: Tracker }) => {
            if (!signal.aborted) mount(tracker, <Tracker />);
        }).catch(() => {
            if (!signal.aborted) tracker.textContent = 'Не удалось загрузить трекер. Обновите страницу.';
        });
    }
    const statsBoard = document.getElementById('character-stats-board');
    if (statsBoard) mountStatsBoard(statsBoard);
    const materialPlanner = document.getElementById('material-planner');
    if (materialPlanner) {
        import('./material-planner').then(({ default: MaterialPlanner }) => {
            if (!signal.aborted) mount(materialPlanner, <MaterialPlanner publishedMaterials={JSON.parse(materialPlanner.dataset.publishedMaterials || '[]')} />);
        }).catch(() => {
            if (!signal.aborted) materialPlanner.textContent = 'Не удалось загрузить планировщик. Обновите страницу.';
        });
    }
    const timeline = document.getElementById('timeline');
    if (timeline) {
        const loadTimeline = async () => {
            try {
                const [events, { default: Timeline }] = await Promise.all([
                    loadPageData(timeline.dataset.url, 'json'),
                    import('./timeline'),
                ]);
                if (!signal.aborted) mount(timeline, <Timeline events={events} />);
            } catch (error) {
                if (!signal.aborted) showLoadError(timeline, loadTimeline);
            }
        };
        loadTimeline();
    }
}
initializeErrorReporter();
initializePage();
initializeNavigation(initializePage);
if ('requestIdleCallback' in window) requestIdleCallback(prefetchPageData, { timeout: 1500 });
else setTimeout(prefetchPageData, 0);

