import localizedNames from './tracker-names.json';
import {guaranteeProgress, parseBackup} from './tracker-data.js';
import {planGoal, plannerLimit, quickCost, readPlanner, resolveTargetDate, savePlanner} from './planner-data.js';

const STORAGE_KEY = 'silver-palace.history.v1';
const number = new Intl.NumberFormat('ru-RU');

function readHistory() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return saved === null ? [] : parseBackup(saved);
    } catch {
        return [];
    }
}

function progressText(progress, hasEntries) {
    if (!hasEntries || !progress || progress.status === 'empty') return 'История пуста или не найдена — расчёт от полного гаранта.';
    if (progress.status === 'complete') return 'Гарант новичкового баннера уже получен.';
    if (progress.status === 'unknown') return 'Прогресс гаранта не удалось определить — расчёт от полного гаранта.';
    if (progress.status === 'lower-bound') return `Прогресс из истории: не менее ${progress.min} из ${progress.limit} (оценка).`;
    if (progress.status === 'range') return `Прогресс из истории: ${progress.min === progress.max ? progress.min : `${progress.min}–${progress.max}`} из ${progress.limit}.`;
    return 'Прогресс гаранта неизвестен.';
}

function appendLine(container, label, value) {
    const row = document.createElement('p');
    row.className = 'planner-result-line';
    const strong = document.createElement('strong');
    strong.textContent = `${label}: `;
    const span = document.createElement('span');
    span.textContent = value;
    row.append(strong, span);
    container.append(row);
}

export function initializePlanner(signal) {
    const form = document.querySelector('[data-planner-form]');
    if (!form) return;
    const fields = form.elements;
    const result = form.querySelector('[data-planner-result]');
    const progressNode = form.querySelector('[data-planner-progress]');
    const statusNode = form.querySelector('[data-planner-status]');
    const quickOutput = form.querySelector('[data-quick-output]');
    const accountSelect = fields.account;
    let schedule = [];
    let entries = readHistory();
    let scheduleLoaded = false;

    const fillAccounts = (selected) => {
        const accounts = [...new Set(entries.map(item => item.account).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
        const current = selected ?? accountSelect.value;
        accountSelect.replaceChildren();
        const all = document.createElement('option');
        all.value = '';
        all.textContent = accounts.length ? 'Все записи' : 'История не найдена';
        accountSelect.append(all);
        for (const name of accounts) {
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            accountSelect.append(option);
        }
        accountSelect.value = accounts.includes(current) ? current : (accounts.length ? accounts[0] : '');
    };

    const collectGoal = () => ({
        banner: fields.banner.value,
        account: accountSelect.value,
        name: fields.name.value,
        crystals: fields.crystals.valueAsNumber || 0,
        tickets: fields.tickets.valueAsNumber || 0,
        costPerPull: fields.cost.valueAsNumber || 160,
        dailyIncome: fields.dailyIncome.valueAsNumber || 0,
        targetDate: fields.targetDate.value || null,
    });

    const currentProgress = () => {
        const account = accountSelect.value;
        const relevant = account ? entries.filter(item => item.account === account) : entries;
        return {
            hasEntries: relevant.length > 0,
            progress: guaranteeProgress(relevant, fields.banner.value, schedule, localizedNames),
        };
    };

    const render = () => {
        const {hasEntries, progress} = currentProgress();
        progressNode.textContent = `Прогресс гаранта: ${progressText(progress, hasEntries)}`;
        const goal = collectGoal();
        const plan = planGoal({
            banner: goal.banner,
            progress,
            crystals: goal.crystals,
            tickets: goal.tickets,
            costPerPull: goal.costPerPull,
            dailyIncome: goal.dailyIncome,
            targetDate: goal.targetDate,
        });
        result.replaceChildren();
        if (!plan) return;
        const range = (min, max) => min === max ? number.format(min) : `${number.format(min)}–${number.format(max)}`;
        if (progress?.status === 'complete') {
            appendLine(result, 'Гарант', 'уже получен — дополнительные крутки для гаранта не нужны');
        } else {
            appendLine(result, 'Осталось до гаранта', `${range(plan.remainingMin, plan.remainingMax)} круток`);
            appendLine(result, 'Нужно кристаллов', `${range(plan.crystalsNeededMin, plan.crystalsNeededMax)}`);
            appendLine(result, 'С учётом билетов и накоплений', plan.shortfallMax === 0 ? 'ресурсов уже достаточно' : `нужно ещё ${range(plan.shortfallMin, plan.shortfallMax)} кристаллов`);
        }
        if (plan.daysLeft !== null) {
            appendLine(result, 'До даты цели', `${plan.daysLeft} дн.`);
            if (plan.dailyNeededMax !== null) {
                appendLine(result, 'Нужно в день', `${number.format(plan.dailyNeededMax)} кристаллов`);
            }
            if (plan.feasible === true) {
                appendLine(result, 'Прогноз', `при доходе ${number.format(goal.dailyIncome)} кристаллов в день вы успеваете накопить`);
            } else if (plan.feasible === false) {
                const missing = Math.max(0, plan.shortfallMax - goal.dailyIncome * (plan.daysLeft ?? 0));
                appendLine(result, 'Прогноз', missing > 0 ? `не хватает ${number.format(missing)} кристаллов при доходе ${number.format(goal.dailyIncome)} в день` : 'к дате цели накопить не получится');
            }
        }
        if (plan.note) appendLine(result, 'Оценка', plan.note);
        const quick = quickCost({pulls: fields.pulls.valueAsNumber || 0, tickets: goal.tickets, crystals: goal.crystals, costPerPull: goal.costPerPull});
        quickOutput.textContent = quick.needed === 0
            ? 'У вас хватает ресурсов для запланированных откровений.'
            : `Нужно ещё ${number.format(quick.needed)} Reactor Crystals.`;
    };

    const persist = (showStatus = true) => {
        try {
            savePlanner(collectGoal());
            if (showStatus) statusNode.textContent = 'Цель сохранена в браузере.';
        } catch {
            if (showStatus) statusNode.textContent = 'Не удалось сохранить цель: проверьте доступ к хранилищу браузера.';
        }
    };

    const applyGoal = (goal) => {
        if (!goal) return;
        if (plannerLimit(goal.banner)) fields.banner.value = goal.banner;
        fields.name.value = goal.name ?? '';
        fields.crystals.value = goal.crystals;
        fields.tickets.value = goal.tickets;
        fields.cost.value = goal.costPerPull;
        fields.dailyIncome.value = goal.dailyIncome;
        fields.targetDate.value = goal.targetDate ?? '';
        fillAccounts(goal.account);
    };

    const applyDefaultDate = () => {
        if (!scheduleLoaded || fields.targetDate.value) return;
        const date = resolveTargetDate(schedule, fields.banner.value);
        if (date) fields.targetDate.value = date;
    };

    fillAccounts();
    applyGoal(readPlanner());
    const urlBanner = new URLSearchParams(window.location.search).get('banner');
    if (urlBanner && plannerLimit(urlBanner)) {
        fields.banner.value = urlBanner;
        fields.targetDate.value = '';
    }
    render();
    applyDefaultDate();
    render();

    form.addEventListener('submit', event => {
        event.preventDefault();
        persist();
        render();
    }, {signal});
    form.addEventListener('change', event => {
        if (event.target === fields.banner) {
            if (scheduleLoaded) {
                const date = resolveTargetDate(schedule, fields.banner.value);
                if (date) fields.targetDate.value = date;
            }
            render();
        } else if (event.target === fields.targetDate) {
            render();
        }
        persist(false);
    }, {signal});
    form.addEventListener('input', () => render(), {signal});

    const refreshHistory = () => {
        entries = readHistory();
        fillAccounts(accountSelect.value);
        render();
    };
    window.addEventListener('storage', refreshHistory, {signal});
    window.addEventListener('tracker-history-synced', refreshHistory, {signal});
    window.addEventListener('silverpass-preferences-synced', () => { applyGoal(readPlanner()); render(); }, {signal});

    fetch(form.dataset.scheduleUrl, {headers: {Accept: 'application/json'}, signal})
        .then(response => response.ok ? response.json() : Promise.reject())
        .then(data => {
            schedule = Array.isArray(data.banners)
                ? data.banners.filter(item => item && ['limited_character', 'limited_weapon'].includes(item.banner) && typeof item.name === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.start) && /^\d{4}-\d{2}-\d{2}$/.test(item.end) && item.start < item.end)
                : [];
        })
        .catch(() => { schedule = []; })
        .finally(() => {
            scheduleLoaded = true;
            applyDefaultDate();
            render();
        });
}


