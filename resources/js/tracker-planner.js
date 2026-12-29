import localizedNames from './tracker-names.json';
import {guaranteeProgress, parseBackup} from './tracker-data.js';
import {planGoal, PLANNER_BANNERS, plannerLimit, quickCost, readPlanner, resolveTargetDate, savePlanner} from './planner-data.js';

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
    let lastBanner = fields.banner.value;

    const fillAccounts = (selected) => {
        const accounts = [...new Set(entries.map(item => item.account).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
        const current = selected ?? (accountSelect.value || accounts[0]);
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
        accountSelect.value = current === '' || accounts.includes(current) ? current : (accounts.length ? accounts[0] : '');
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
        manualPity: fields.pityMode.value === 'manual' ? Math.min(plannerLimit(fields.banner.value) - 1, Math.max(0, fields.manualPity.valueAsNumber || 0)) : null,
    });

    const currentProgress = () => {
        const account = accountSelect.value;
        const relevant = account ? entries.filter(item => item.account === account) : entries;
        return {
            hasEntries: relevant.length > 0,
            progress: !account && new Set(relevant.map(item => item.account)).size > 1
                ? {status: 'unknown'} : guaranteeProgress(relevant, fields.banner.value, schedule, localizedNames),
        };
    };

    const range = (min, max) => min === max ? number.format(min) : `${number.format(min)}–${number.format(max)}`;
    const ticketLabels = {
        limited_character: 'Выстрелы для ивентового персонажа (Judgement Shots)',
        limited_weapon: 'Выстрелы для ивентового мотива (Deduction Shots)',
        standard: 'Выстрелы для стандартного пула (Simulation Shots)',
        standard_weapon: 'Выстрелы для стандартного пула (Simulation Shots)',
        beginner: 'Выстрелы для новичкового баннера (Simulation Shots)',
    };
    const manual = form.querySelector('[data-planner-manual]');
    const ticketLabel = form.querySelector('[data-planner-ticket-label]');
    const resetNote = form.querySelector('[data-planner-reset-note]');
    const configureManual = () => {
        const limit = plannerLimit(fields.banner.value);
        const enabled = fields.pityMode.value === 'manual';
        manual.hidden = !enabled;
        fields.manualPity.disabled = fields.pitySlider.disabled = !enabled;
        accountSelect.disabled = enabled;
        fields.manualPity.max = fields.pitySlider.max = limit - 1;
        fields.pitySlider.value = Math.min(limit - 1, Math.max(0, fields.manualPity.valueAsNumber || 0));
        ticketLabel.textContent = ticketLabels[fields.banner.value];
        resetNote.textContent = fields.banner.value.startsWith('limited_')
            ? 'Считайте откровения после получения последней эксклюзивной награды этого типа.'
            : 'Считайте откровения после последней награды 5★ (или с начала баннера).';
    };
    const create = (tag, className, value) => {
        const node = document.createElement(tag);
        node.className = className;
        if (value !== undefined) node.textContent = value;
        return node;
    };
    const metric = (label, value, note) => {
        const card = create('div', 'planner-metric');
        card.append(create('span', '', label), create('strong', '', value));
        if (note) card.append(create('small', '', note));
        return card;
    };
    const render = () => {
        configureManual();
        const {hasEntries, progress} = currentProgress();
        const goal = collectGoal();
        const banner = PLANNER_BANNERS.find(item => item.id === goal.banner);
        const plan = planGoal({...goal, progress});
        if (!plan) return;
        progressNode.textContent = goal.manualPity !== null
            ? `Вручную: ${goal.manualPity} из ${plan.limit} откровений.`
            : progressText(progress, hasEntries);
        if (!goal.account && new Set(entries.map(item => item.account)).size > 1 && goal.manualPity === null) {
            progressNode.textContent = 'Найдено несколько аккаунтов. Выберите один или введите прогресс вручную; объединять гаранты нельзя.';
        }
        result.replaceChildren();
        const actual = goal.manualPity !== null || progress?.status === 'complete' || progress?.status === 'range' || progress?.status === 'lower-bound';
        const barSection = create('div', 'planner-bar-section');
        const barHead = create('div', 'planner-bar-head');
        const pityText = actual ? range(plan.progressMin, plan.progressMax) : 'Неизвестен';
        barHead.append(create('span', '', 'Текущий гарант'), create('strong', '', actual ? `${pityText} / ${plan.limit}` : pityText));
        const track = create('div', 'planner-pity-track');
        track.setAttribute('role', 'img');
        track.setAttribute('aria-label', `Прогресс гаранта: ${pityText}. Твёрдая гарантия: ${plan.limit}.`);
        const uncertain = create('span', 'planner-pity-uncertain');
        const confirmed = create('span', 'planner-pity-confirmed');
        uncertain.style.width = `${actual ? plan.progressMax / plan.limit * 100 : 100}%`;
        confirmed.style.width = `${actual ? plan.progressMin / plan.limit * 100 : 0}%`;
        track.append(uncertain, confirmed);
        if (banner.softPity) {
            const marker = create('span', 'planner-pity-marker');
            marker.style.left = `${banner.softPity / plan.limit * 100}%`;
            track.append(marker);
        }
        const legend = create('div', 'planner-bar-legend');
        legend.append(create('span', '', '0'));
        if (banner.softPity) legend.append(create('span', '', `Мягкий гарант: ${banner.softPity}`));
        legend.append(create('span', '', `Гарант ${plan.limit}`));
        barSection.append(barHead, track, legend);
        if (banner.softPity) {
            const reward = goal.banner.startsWith('limited_') ? 'эксклюзивной награды 5★' : 'награды 5★';
            let softNote = `С 66-го откровения повышается шанс ${reward}.`;
            if (actual && plan.progressMin >= banner.softPity - 1) softNote += ' Следующее откровение уже в зоне мягкого гаранта.';
            else if (actual && plan.progressMax < banner.softPity - 1) softNote += ` До начала: ${range(banner.softPity - plan.progressMax, banner.softPity - plan.progressMin)} откровений.`;
            else if (!actual || plan.progressMin !== plan.progressMax) softNote += ' Точный остаток до этой отметки неизвестен.';
            barSection.append(create('p', 'planner-soft-note', softNote));
        }
        result.append(barSection);
        const metrics = create('div', 'planner-metrics');
        metrics.append(
            metric('До гаранта', range(plan.remainingMin, plan.remainingMax), 'откровений'),
            metric(plan.daysLeft === null ? 'Доступно сейчас' : 'Доступно к дате', number.format(plan.projectedAvailable), plan.daysLeft === null ? 'откровений' : `сейчас: ${number.format(plan.available)}`),
        );
        result.append(metrics);
        const forecast = create('div', 'planner-forecast');
        forecast.dataset.state = plan.projectedShortfallMax === 0 ? 'ready' : 'missing';
        forecast.append(create('span', 'planner-eyebrow', plan.daysLeft === null ? 'РЕСУРСЫ СЕЙЧАС' : 'ПРОГНОЗ К ДАТЕ ЦЕЛИ'));
        if (plan.projectedShortfallMax === 0) {
            forecast.append(create('strong', '', 'Ресурсов достаточно'), create('p', '', `Запас сверх максимального гаранта: ${number.format(plan.sparePulls)} откровений.`));
        } else {
            forecast.append(create('strong', '', `Ещё ${range(plan.projectedShortfallMin, plan.projectedShortfallMax)} кристаллов`), create('p', '', `Недостаёт ${range(plan.missingPullsMin, plan.missingPullsMax)} откровений.`));
        }
        if (plan.remainingMin !== plan.remainingMax) forecast.append(create('small', '', 'Точный остаток неизвестен. Верхняя граница — безопасный план накоплений.'));
        result.append(forecast);
        const details = create('div', 'planner-details');
        appendLine(details, 'Выстрелы', number.format(plan.ownedTickets));
        appendLine(details, 'Кристаллы сейчас', number.format(plan.ownedCrystals));
        appendLine(details, 'Откровения из кристаллов сейчас', number.format(plan.crystalPulls));
        appendLine(details, 'Остаток кристаллов сейчас', number.format(plan.crystalRemainder));
        if (plan.daysLeft !== null) {
            appendLine(details, 'До даты цели', `${plan.daysLeft} дн.`);
            appendLine(details, 'Кристаллы к дате', number.format(plan.projectedCrystals));
            appendLine(details, 'Откровения из кристаллов к дате', number.format(plan.projectedCrystalPulls));
            appendLine(details, 'Остаток кристаллов к дате', number.format(plan.projectedRemainder));
            if (plan.dailyNeededMax !== null) appendLine(details, 'Нужно в день для гарантии', `${number.format(plan.dailyNeededMax)} кристаллов`);
        }
        if (plan.cost !== 160) appendLine(details, 'Своя стоимость откровения', `${number.format(plan.cost)} кристаллов`);
        result.append(details);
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
        fields.pityMode.value = goal.manualPity !== undefined && goal.manualPity !== null ? 'manual' : 'auto';
        fields.manualPity.value = goal.manualPity ?? 0;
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
        if (fields.banner.value !== urlBanner) { fields.pityMode.value = 'auto'; fields.manualPity.value = '0'; fields.tickets.value = '0'; }
        fields.banner.value = urlBanner;
        fields.targetDate.value = '';
    }
    lastBanner = fields.banner.value;
    render();
    applyDefaultDate();
    render();

    form.addEventListener('submit', event => {
        event.preventDefault();
        persist();
        render();
    }, {signal});
    form.addEventListener('change', event => {
        if (event.target.name === 'banner') {
            fields.pityMode.value = 'auto';
            fields.manualPity.value = '0';
            const sharesTickets = ['standard', 'standard_weapon', 'beginner'].includes(lastBanner) && ['standard', 'standard_weapon', 'beginner'].includes(fields.banner.value);
            if (!sharesTickets) fields.tickets.value = '0';
            lastBanner = fields.banner.value;
            if (scheduleLoaded) {
                const date = resolveTargetDate(schedule, fields.banner.value);
                fields.targetDate.value = date ?? '';
            }
            render();
        }
        if (event.target === fields.manualPity) fields.manualPity.value = collectGoal().manualPity ?? 0;
        render();
        persist(false);
    }, {signal});
    form.addEventListener('input', event => {
        if (event.target.name === 'banner') return;
        if (event.target === fields.pitySlider) fields.manualPity.value = fields.pitySlider.value;
        render();
    }, {signal});

    const refreshHistory = () => {
        entries = readHistory();
        fillAccounts(accountSelect.value);
        render();
    };
    window.addEventListener('storage', refreshHistory, {signal});
    window.addEventListener('tracker-history-synced', refreshHistory, {signal});
    window.addEventListener('silverpass-preferences-synced', () => { applyGoal(readPlanner()); lastBanner = fields.banner.value; render(); }, {signal});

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


