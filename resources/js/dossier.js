import {readCollection, saveCollection, historyOwnedKeys, collectionStats, isItemOwned, toggleManualItem} from './collection-data.js';
import {parseBackup} from './tracker-data.js';
import localizedNames from './tracker-names.json';
import {readPlanner, PLANNER_BANNERS} from './planner-data.js';
import {MATERIAL_PLANNER_CHARACTERS, loadPlannerState, mergePlanMaterials, planProgress} from './material-planner-data.js';
import {CHECKLIST_KEYS, parseChecklist, checklistTotals} from './checklist-data.js';
import {MAP_FOUND_KEY, parseFound} from './map-data.js';
import {mapCrystalTotals} from './map-reward-data.js';
import {DOSSIER_LEVELS, readDossierLevels, saveDossierLevel} from './dossier-data.js';
import '../css/dossier.css';

const number = new Intl.NumberFormat('ru-RU');
const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== null && text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
};

export function initializeDossier(signal) {
    const root = document.querySelector('[data-dossier]');
    if (!root || signal?.aborted) return;
    let entries;
    try { entries = JSON.parse(root.dataset.entries); } catch { entries = []; }
    const items = Array.isArray(entries) ? entries : [];
    const characters = items.filter(item => item.type === 'character');
    const motives = items.filter(item => item.type === 'motive');
    const slugs = new Set(characters.map(item => item.slug));
    const plannerCharacters = new Map(MATERIAL_PLANNER_CHARACTERS.map(item => [item.slug, item]));
    const all = root.querySelector('[data-dossier-all]');
    const grid = root.querySelector('[data-dossier-characters]');
    const status = root.querySelector('[data-dossier-status]');
    const storage = (() => { try { return window.localStorage; } catch { return null; } })();
    const get = key => { try { return storage?.getItem(key); } catch { return null; } };
    let rewards = null;
    const write = (name, value) => { root.querySelector(`[data-dossier-${name}]`).textContent = value; };
    const link = (href, text) => { const node = make('a',text); node.href = href; return node; };

    function render() {
        if (signal?.aborted) return;
        const collection = readCollection(storage);
        let history = [];
        try { history = parseBackup(get('silver-palace.history.v1') || '') || []; } catch {}
        const keys = historyOwnedKeys(history, localizedNames);
        const charStats = collectionStats(characters, collection, keys);
        const motiveStats = collectionStats(motives, collection, keys);
        write('collection', `${charStats.owned} из ${charStats.total} персонажей`);
        write('motives', `${motiveStats.owned} из ${motiveStats.total} мотивов`);
        const found = parseFound(get(MAP_FOUND_KEY));
        write('map', `${number.format(found.length)} сохранённых отметок`);
        if (rewards) {
            const crystals = mapCrystalTotals(rewards.map, found);
            write('map-rewards', `До ${number.format(crystals.remaining)} кристаллов на сверенных метках`);
            for (const kind of ['achievements','quests']) {
                const rows = rewards[kind];
                const completed = parseChecklist(get(CHECKLIST_KEYS[kind]), new Set(rows.map(row => String(row.id))));
                const stats = checklistTotals(rows, completed);
                write(kind, `${stats.claimed} из ${stats.total} ${kind === 'achievements' ? 'достижений' : 'заданий'}`);
            }
        }
        const goal = readPlanner(storage);
        write('goal', goal ? (goal.name || PLANNER_BANNERS.find(item => item.id === goal.banner)?.label || 'Цель сохранена') : 'Цель не задана');
        write('goal-info', goal ? `Баланс в плане: ${number.format(goal.crystals)} кристаллов${goal.targetDate ? ' · до ' + goal.targetDate.split('-').reverse().join('.') : ''}` : 'Сохраните цель в калькуляторе откровений.');
        const plan = loadPlannerState(storage, '');
        const materialStats = planProgress(mergePlanMaterials(MATERIAL_PLANNER_CHARACTERS, plan.picks, plan.owned));
        const count = Object.keys(plan.picks).length;
        write('materials', count ? `${count} в плане · ${materialStats.percent}% материалов` : 'План пока пуст');
        write('materials-info', count ? `Осталось ${number.format(materialStats.totalLeft)} предметов и ${number.format(materialStats.ounceLeft)} унций` : 'Добавьте персонажей в планировщик.');
        const levels = readDossierLevels(storage, slugs);
        const roster = characters.filter(item => all.checked || isItemOwned(item, collection, keys).owned);
        grid.replaceChildren();
        if (!roster.length) grid.append(make('p','Пока нет полученных персонажей. Включите «Показать всех», чтобы добавить их вручную.'));
        for (const item of roster) {
            const own = isItemOwned(item, collection, keys);
            const plannerChar = plannerCharacters.get(item.slug);
            const displayName = plannerChar?.name || (item.slug === 'bunsen' ? 'Бунзен' : item.title);
            const card = make('article',null,'dossier-character'); card.dataset.dossierSlug = item.slug;
            const portrait = make('img'); portrait.alt = ''; portrait.loading='lazy';
            const image = plannerChar?.portrait || item.cover_image;
            if (typeof image === 'string' && /^\/(?:images\/|editor-media\/)/.test(image)) portrait.src = image;
            const body = make('div');
            const title = make('h3'); title.append(link(`/library/character/${encodeURIComponent(item.slug)}`,displayName));
            body.append(title,make('p',own.auto ? 'Получено по истории откровений' : own.manual ? 'Есть · отмечено вручную' : 'Не отмечен'));
            if (own.owned) {
                const label = make('label','Текущий уровень');
                const select = make('select'); select.setAttribute('aria-label', `Текущий уровень: ${displayName}`);
                select.add(new Option('Не указан',''));
                DOSSIER_LEVELS.forEach(level => select.add(new Option(String(level),String(level))));
                select.value = levels[item.slug] ?? '';
                select.addEventListener('change', () => {
                    const success = saveDossierLevel(storage, slugs, item.slug, select.value === '' ? null : Number(select.value));
                    status.textContent = success ? 'Уровень сохранён в этом браузере.' : 'Не удалось сохранить уровень.';
                }, {signal});
                label.append(select); body.append(label);
            }
            if (!own.auto) {
                const toggle = make('button', own.manual ? 'Убрать отметку' : 'Отметить как получено');
                toggle.type='button'; toggle.setAttribute('aria-label', `${toggle.textContent}: ${displayName}`);
                toggle.addEventListener('click', () => {
                    try {
                        if (!storage) throw new Error();
                        saveCollection(toggleManualItem(readCollection(storage),'character',item.slug,!own.manual),storage);
                        status.textContent = 'Коллекция обновлена.'; render();
                    } catch { status.textContent = 'Не удалось сохранить отметку.'; }
                },{signal});
                body.append(toggle);
            }
            if (plannerChar) {
                const pick = plan.picks[item.slug];
                const info = make('p');
                if (pick) info.append(document.createTextNode(`Потенциал в плане: ${pick.breakFrom} → ${pick.breakTo} · `));
                info.append(link(`/planner?character=${encodeURIComponent(item.slug)}`,'Прокачка'));
                body.append(info);
            }
            card.append(portrait,body); grid.append(card);
        }
    }

    all.addEventListener('change',render,{signal});
    for (const event of ['storage','tracker-history-synced','silverpass-preferences-synced','silverpass-collection-changed']) window.addEventListener(event,render,{signal});
    render();
    fetch(root.dataset.rewardsUrl,{headers:{Accept:'application/json'},signal})
        .then(response => response.ok ? response.json() : Promise.reject())
        .then(data => {
            if (!data.map?.markers || !Array.isArray(data.achievements) || !Array.isArray(data.quests)) throw new Error();
            rewards = data; render();
        })
        .catch(() => { if (!signal?.aborted) { write('map-rewards','Данные наград недоступны'); write('achievements','Данные недоступны'); write('quests','Данные недоступны'); } });
}
