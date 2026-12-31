import localizedNames from './tracker-names.json';
import {guaranteeProgress, parseBackup} from './tracker-data.js';
import {planGoal, PLANNER_BANNERS, plannerLimit, pullOdds, quickCost, readPlanner, savePlanner} from './planner-data.js';

import {REWARD_SOURCES, clampRewardPlan, readRewardPlan, rewardLimits, saveRewardPlan} from './planner-reward-data.js';

const STORAGE_KEY = 'silver-palace.history.v1';
const number = new Intl.NumberFormat('ru-RU');
const percentFormat = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1});
const percent = value => `${percentFormat.format(Math.max(0, Math.min(1, value)) * 100)}%`;
const pluralPulls = count => {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return 'откровение';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'откровения';
    return 'откровений';
};
const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvg(tag, attributes = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
}

function readHistory() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return saved === null ? [] : parseBackup(saved);
    } catch {
        return [];
    }
}

function progressText(progress, hasEntries) {
    if (!hasEntries || !progress || progress.status === 'empty') return 'История пуста — считаем прогресс с 0. Измените ползунок, если он другой.';
    if (progress.status === 'complete') return 'Гарант уже получен.';
    if (progress.status === 'unknown') return 'Прогресс не удалось определить — укажите его ползунком.';
    if (progress.status === 'lower-bound') return `Прогресс из истории: не менее ${progress.min} из ${progress.limit}.`;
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
    const badgeNode = form.querySelector('[data-planner-badge]');
    const bannerNote = form.querySelector('[data-planner-banner-note]');
    const limitNode = form.querySelector('[data-planner-limit]');
    const daysNote = form.querySelector('[data-planner-days-note]');
    const mobileBar = document.querySelector('[data-planner-mobile-bar]');
    const mobileTotal = mobileBar?.querySelector('[data-planner-mobile-total]');
    const mobileStatus = mobileBar?.querySelector('[data-planner-mobile-status]');
    const accountSelect = fields.account;
    const accountField = form.querySelector('[data-planner-account-field]');
    const bannerTrack = form.querySelector('[data-planner-banner-track]');
    const bannerPrev = form.querySelector('[data-planner-banner-prev]');
    const bannerNext = form.querySelector('[data-planner-banner-next]');
    const availableBanners = new Set([...form.querySelectorAll('input[name="banner"]')].map(input => input.value));
    let schedule = [];
    let entries = readHistory();
    let lastBanner = fields.banner.value;
    let rewardData = null;
    let rewardAccount = null;
    const rewardInputs = Object.fromEntries([...form.querySelectorAll('[data-reward-amount]')].map(input => [input.dataset.rewardAmount, input]));
    const rewardStatus = form.querySelector('[data-reward-status]');
    const rewardStorage = (() => { try { return window.localStorage; } catch { return null; } })();
    const syncRewardLimits = () => {
        if (!rewardData) return {};
        const limits = rewardLimits(rewardData, rewardStorage);
        for (const key of REWARD_SOURCES) {
            const input = rewardInputs[key];
            if (!input) continue;
            input.max = limits[key];
            input.disabled = limits[key] === 0;
            const label = form.querySelector(`[data-reward-limit="${key}"]`);
            label.textContent = key === 'jaunts-first' && limits[key] === 0
                ? 'Период завершён' : `Неотмечено: до ${number.format(limits[key])}`;
        }
        return limits;
    };
    const rewardAmounts = () => Object.fromEntries(Object.entries(rewardInputs).map(([key, input]) => [key, input.valueAsNumber || 0]));
    const updateRewardPlan = (normalize = false, write = false) => {
        if (!rewardData) return 0;
        const limits = syncRewardLimits();
        const account = accountSelect.value;
        const accountChanged = rewardAccount !== account;
        const amounts = clampRewardPlan(accountChanged ? readRewardPlan(rewardStorage, account) : rewardAmounts(), limits);
        rewardAccount = account;
        if (normalize || accountChanged) {
            for (const [key, amount] of Object.entries(amounts)) if (rewardInputs[key]) rewardInputs[key].value = amount;
            if (write) saveRewardPlan(rewardStorage, account, amounts);
        }
        const total = Object.values(amounts).reduce((sum, amount) => sum + amount, 0);
        if (rewardStatus) rewardStatus.textContent = `В прогноз: +${number.format(total)} кристаллов. Доступный максимум зависит от ваших отметок.`;
        return total;
    };

    const defaultSoftPity = (bannerId) => {
        const softPity = PLANNER_BANNERS.find(item => item.id === bannerId)?.softPity;
        return softPity === null || softPity === undefined ? '' : softPity;
    };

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
        if (accountField) accountField.hidden = accounts.length === 0;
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
        softPity: fields.softPity && fields.softPity.value.trim() !== '' && Number.isFinite(fields.softPity.valueAsNumber) ? Math.max(0, Math.floor(fields.softPity.valueAsNumber)) : null,
    });

    const currentProgress = () => {
        const account = accountSelect.value;
        const relevant = account ? entries.filter(item => item.account === account) : entries;
        const rawProgress = !account && new Set(relevant.map(item => item.account)).size > 1
            ? {status: 'unknown'} : guaranteeProgress(relevant, fields.banner.value, schedule, localizedNames);
        const progress = rawProgress.status === 'empty'
            ? {status: 'range', min: 0, max: 0, limit: plannerLimit(fields.banner.value)}
            : rawProgress;
        return {hasEntries: relevant.length > 0, rawProgress, progress};
    };

    const range = (min, max) => min === max ? number.format(min) : `${number.format(min)}–${number.format(max)}`;
    const ticketLabels = {
        limited_character: 'Выстрелы суждения',
        limited_weapon: 'Выстрелы дедукции',
        standard: 'Выстрелы симуляции',
        standard_weapon: 'Выстрелы симуляции',
    };
    const ticketLabel = form.querySelector('[data-planner-ticket-label]');
    const resetNote = form.querySelector('[data-planner-reset-note]');
    const currentShotIcon = () => form.querySelector('input[name="banner"]:checked')?.dataset.shotIcon ?? '';
    const configurePity = () => {
        const limit = plannerLimit(fields.banner.value);
        fields.manualPity.max = fields.pitySlider.max = limit - 1;
        if (fields.softPity) fields.softPity.max = limit - 1;
        const shotIcon = currentShotIcon();
        if (shotIcon) form.querySelectorAll('[data-planner-shot-icon]').forEach(icon => { icon.src = shotIcon; });
        ticketLabel.textContent = ticketLabels[fields.banner.value];
        if (bannerNote) bannerNote.textContent = `Гарант на ${limit}-м откровении. Валюта: ${ticketLabels[fields.banner.value].toLowerCase()}.`;
        if (limitNode) limitNode.textContent = String(limit);
        resetNote.textContent = fields.banner.value.startsWith('limited_')
            ? 'Считайте откровения после получения последней эксклюзивной награды этого типа.'
            : 'Считайте откровения после последней награды 5★ (или с начала баннера).';
    };
    const readSoftPity = () => {
        if (!fields.softPity) return null;
        const raw = fields.softPity.value.trim();
        if (raw === '') return null;
        const value = Number(raw);
        if (!Number.isFinite(value)) return null;
        const softPity = Math.floor(value);
        return softPity >= 1 && softPity <= plannerLimit(fields.banner.value) - 1 ? softPity : null;
    };
    const bannerStep = () => {
        const card = bannerTrack?.querySelector('.planner-banner');
        if (!card) return 0;
        const gap = parseFloat(getComputedStyle(bannerTrack).columnGap) || 0;
        return card.getBoundingClientRect().width + gap;
    };
    const syncBannerNav = () => {
        if (!bannerTrack || !bannerPrev || !bannerNext) return;
        const max = Math.max(0, bannerTrack.scrollWidth - bannerTrack.clientWidth);
        bannerPrev.disabled = bannerTrack.scrollLeft <= 2;
        bannerNext.disabled = bannerTrack.scrollLeft >= max - 2;
    };
    const snapBanner = () => {
        if (!bannerTrack) return;
        const step = bannerStep();
        if (!step) return;
        const max = Math.max(0, bannerTrack.scrollWidth - bannerTrack.clientWidth);
        const index = Math.round(bannerTrack.scrollLeft / step);
        bannerTrack.scrollTo({left: Math.min(max, Math.max(0, index * step)), behavior: 'smooth'});
    };
    const revealBanner = (card) => {
        if (!bannerTrack || !card) return;
        const start = card.offsetLeft;
        const end = start + card.offsetWidth;
        const viewStart = bannerTrack.scrollLeft;
        const viewEnd = viewStart + bannerTrack.clientWidth;
        if (start < viewStart) bannerTrack.scrollTo({left: start, behavior: 'smooth'});
        else if (end > viewEnd) bannerTrack.scrollTo({left: end - bannerTrack.clientWidth, behavior: 'smooth'});
    };
    const create = (tag, className, value) => {
        const node = document.createElement(tag);
        node.className = className;
        if (value !== undefined) node.textContent = value;
        return node;
    };
    const metric = (label, value, note, iconName) => {
        const card = create('div', 'planner-metric');
        card.append(create('span', 'planner-metric-label', label));
        const valueRow = create('p', 'planner-metric-value');
        if (iconName) {
            const icon = create('img', `planner-metric-icon planner-metric-icon--${iconName}`);
            icon.src = iconName === 'crystal' ? form.dataset.crystalIcon : currentShotIcon();
            icon.alt = '';
            icon.width = 18;
            icon.height = 18;
            valueRow.append(icon);
        }
        valueRow.append(create('strong', '', value));
        card.append(valueRow);
        if (note) card.append(create('small', '', note));
        return card;
    };
    const gauge = (plan, actual, softPity) => {
        const wrapper = create('div', 'planner-gauge');
        const ring = create('div', 'planner-gauge-ring');
        const radius = 84;
        const circumference = 2 * Math.PI * radius;
        const base = actual ? plan.progressMax : 0;
        const progressArc = Math.min(plan.limit, base);
        const availableArc = Math.min(plan.projectedAvailable, Math.max(0, plan.limit - base));
        const svg = createSvg('svg', {viewBox: '0 0 200 200', class: 'planner-gauge-svg', 'aria-hidden': 'true'});
        const defs = createSvg('defs');
        const gradient = createSvg('linearGradient', {id: 'planner-ring-gradient', x1: '0', y1: '0', x2: '1', y2: '1'});
        gradient.append(
            createSvg('stop', {offset: '0%', 'stop-color': '#e6c992'}),
            createSvg('stop', {offset: '100%', 'stop-color': '#a99be8'}),
        );
        defs.append(gradient);
        svg.append(defs);
        svg.append(createSvg('circle', {cx: 100, cy: 100, r: radius, fill: 'none', stroke: 'rgba(255,255,255,.07)', 'stroke-width': 12}));
        if (progressArc > 0) {
            svg.append(createSvg('circle', {
                cx: 100, cy: 100, r: radius, fill: 'none', stroke: 'rgba(255,255,255,.22)', 'stroke-width': 12,
                'stroke-dasharray': `${circumference * progressArc / plan.limit} ${circumference}`,
            }));
        }
        if (availableArc > 0) {
            svg.append(createSvg('circle', {
                cx: 100, cy: 100, r: radius, fill: 'none', stroke: 'url(#planner-ring-gradient)', 'stroke-width': 12,
                'stroke-linecap': 'round',
                'stroke-dasharray': `${circumference * availableArc / plan.limit} ${circumference}`,
                'stroke-dashoffset': `${-circumference * progressArc / plan.limit}`,
            }));
        }
        ring.append(svg);
        if (softPity) {
            const marker = create('span', 'planner-gauge-marker');
            marker.style.transform = `translate(-50%, -50%) rotate(${softPity / plan.limit * 360}deg) translateY(calc(var(--gauge-size) * -0.42))`;
            ring.append(marker);
        }
        const totalMin = Math.min(plan.limit, (actual ? plan.progressMin : 0) + plan.projectedAvailable);
        const totalMax = Math.min(plan.limit, (actual ? plan.progressMax : 0) + plan.projectedAvailable);
        const progressLabel = actual ? range(totalMin, totalMax) : '?';
        const center = create('div', 'planner-gauge-center');
        center.append(
            create('span', 'planner-gauge-label', 'Всего откровений'),
            create('strong', 'planner-gauge-total', number.format(plan.projectedAvailable)),
            create('span', 'planner-gauge-sub', `прогресс ${progressLabel} / ${plan.limit}`),
        );
        ring.append(center);
        wrapper.append(ring);
        return wrapper;
    };
    const render = () => {
        configurePity();
        const {hasEntries, progress, rawProgress} = currentProgress();
        const goal = collectGoal();
        const plan = planGoal({...goal, progress, oneTimeIncome: updateRewardPlan()});
        if (!plan) return;
        const softPity = readSoftPity();
        const manual = goal.manualPity !== null;
        if (manual) {
            fields.pitySlider.value = Math.min(plan.limit - 1, Math.max(0, goal.manualPity));
        } else {
            const displayPity = progress.status === 'complete' ? plan.limit - 1 : progress.status === 'range' ? progress.min : 0;
            const clamped = Math.min(plan.limit - 1, Math.max(0, displayPity));
            if (document.activeElement !== fields.manualPity) fields.manualPity.value = clamped;
            fields.pitySlider.value = clamped;
        }
        progressNode.textContent = manual
            ? `Указано вручную: ${goal.manualPity} из ${plan.limit} откровений.`
            : progressText(rawProgress, hasEntries);
        if (!goal.account && new Set(entries.map(item => item.account)).size > 1 && !manual) {
            progressNode.textContent = 'Найдено несколько аккаунтов. Выберите один или введите прогресс вручную; объединять гаранты нельзя.';
        }
        if (daysNote) {
            daysNote.textContent = plan.daysLeft === null
                ? 'Необязательно. Доход учитывается до даты цели.'
                : `Необязательно. Доход учитывается за ${plan.daysLeft} дн.`;
        }
        result.replaceChildren();
        const actual = manual || progress.status === 'complete' || progress.status === 'range' || progress.status === 'lower-bound';
        const pityText = actual ? range(plan.progressMin, plan.progressMax) : 'Неизвестен';
        const covered = plan.projectedShortfallMax === 0;
        const badgeText = covered
            ? (plan.available < plan.remainingMax ? (plan.daysLeft !== null ? 'По прогнозу к дате хватит' : 'После сбора хватит') : 'Гарант покрыт')
            : plan.missingPullsMin === 0
                ? `Нужно ещё до ${number.format(plan.missingPullsMax)}`
                : `Не хватает ${range(plan.missingPullsMin, plan.missingPullsMax)}`;
        if (badgeNode) {
            badgeNode.dataset.state = covered ? 'ready' : 'missing';
            badgeNode.textContent = badgeText;
        }
        if (mobileBar) {
            if (mobileTotal) mobileTotal.textContent = number.format(plan.projectedAvailable);
            if (mobileStatus) mobileStatus.textContent = badgeText;
        }
        result.append(gauge(plan, actual, softPity));
        const metrics = create('div', 'planner-metrics');
        metrics.append(
            metric('До гаранта', range(plan.remainingMin, plan.remainingMax), 'откровений', 'shot'),
            metric(plan.daysLeft === null ? (plan.plannedRewards ? 'После сбора' : 'Доступно сейчас') : 'Доступно к дате', number.format(plan.projectedAvailable), plan.daysLeft === null && !plan.plannedRewards ? 'откровений' : `сейчас: ${number.format(plan.available)}`, 'shot'),
            metric('Остаток кристаллов', number.format(plan.projectedRemainder), plan.daysLeft === null && !plan.plannedRewards ? 'кристаллов' : `сейчас: ${number.format(plan.crystalRemainder)}`, 'crystal'),
        );
        result.append(metrics);
        const barSection = create('div', 'planner-bar-section');
        const barHead = create('div', 'planner-bar-head');
        barHead.append(create('span', '', 'Текущий гарант'), create('strong', '', actual ? `${pityText} / ${plan.limit}` : pityText));
        const track = create('div', 'planner-pity-track');
        track.setAttribute('role', 'img');
        track.setAttribute('aria-label', `Прогресс гаранта: ${pityText}. Твёрдая гарантия: ${plan.limit}.`);
        const confirmed = create('span', 'planner-pity-confirmed');
        const uncertain = create('span', 'planner-pity-uncertain');
        const availableSpan = create('span', 'planner-pity-available');
        if (actual) {
            const minPct = plan.progressMin / plan.limit * 100;
            const maxPct = plan.progressMax / plan.limit * 100;
            confirmed.style.left = '0';
            confirmed.style.width = `${minPct}%`;
            uncertain.style.left = `${minPct}%`;
            uncertain.style.width = `${maxPct - minPct}%`;
            const pullsWidth = Math.min(plan.projectedAvailable, Math.max(0, plan.limit - plan.progressMax)) / plan.limit * 100;
            availableSpan.style.left = `${maxPct}%`;
            availableSpan.style.width = `${pullsWidth}%`;
        } else {
            confirmed.style.width = '0';
            uncertain.style.left = '0';
            uncertain.style.width = '100%';
            availableSpan.style.width = '0';
        }
        track.append(confirmed, uncertain, availableSpan);
        if (softPity) {
            const marker = create('span', 'planner-pity-marker');
            marker.style.left = `${softPity / plan.limit * 100}%`;
            track.append(marker);
        }
        const legend = create('div', 'planner-bar-legend');
        legend.append(create('span', '', '0'));
        if (softPity) legend.append(create('span', 'planner-bar-soft', `Софт гарант ~${softPity}`));
        legend.append(create('span', '', `Гарант ${plan.limit}`));
        barSection.append(barHead, track, legend);
        if (softPity) {
            const reward = goal.banner.startsWith('limited_') ? 'эксклюзивной награды 5★' : 'награды 5★';
            let softNote = `С ${softPity}-го откровения повышается шанс ${reward}.`;
            if (actual && plan.progressMin >= softPity - 1) softNote += ' Следующее откровение уже в зоне софт гаранта.';
            else if (actual && plan.progressMax < softPity - 1) softNote += ` До начала: ${range(softPity - plan.progressMax, softPity - plan.progressMin)} откровений.`;
            else if (!actual || plan.progressMin !== plan.progressMax) softNote += ' Точный остаток до этой отметки неизвестен.';
            barSection.append(create('p', 'planner-soft-note', softNote));
        }
        result.append(barSection);
        const oddsPulls = plan.projectedAvailable;
        const oddsLow = pullOdds({banner: goal.banner, pity: plan.progressMin, pulls: oddsPulls, softPity});
        const oddsHigh = pullOdds({banner: goal.banner, pity: plan.progressMax, pulls: oddsPulls, softPity});
        if (oddsLow && oddsHigh) {
            const odds = create('div', 'planner-odds');
            const oddsHead = create('div', 'planner-odds-head');
            oddsHead.append(create('span', 'planner-eyebrow', 'Оценщик шансов'));
            const scope = `за ${number.format(oddsPulls)} ${pluralPulls(oddsPulls)}${plan.daysLeft !== null && plan.projectedAvailable !== plan.available ? ' к дате' : plan.plannedRewards ? ' после сбора' : ''}`;
            oddsHead.append(create('span', 'planner-odds-pulls', scope));
            const formatOdds = (low, high) => {
                const lo = percent(low);
                const hi = percent(high);
                return lo === hi ? lo : `${lo}–${hi}`;
            };
            const oddsTile = (label, value, note, modifier = '') => {
                const tile = create('div', `planner-odds-item${modifier}`);
                tile.append(create('span', 'planner-odds-label', label), create('strong', 'planner-odds-value', value), create('small', '', note));
                return tile;
            };
            const oddsGrid = create('div', 'planner-odds-grid');
            oddsGrid.append(oddsTile(
                oddsLow.hasFeatured ? 'Любой 5★' : '5★',
                formatOdds(oddsLow.any, oddsHigh.any),
                oddsLow.hasFeatured ? 'включая стандартных' : 'любая награда 5★',
            ));
            if (oddsLow.hasFeatured) {
                oddsGrid.append(oddsTile('Ивентовый 5★', formatOdds(oddsLow.featured, oddsHigh.featured), 'награда баннера', ' planner-odds-item--featured'));
            }
            odds.append(oddsHead, oddsGrid);
            let oddsNote;
            if (oddsPulls === 0) {
                oddsNote = 'Добавьте кристаллы или выстрелы — оценщик посчитает шанс для доступных откровений.';
            } else if (softPity) {
                oddsNote = `Оценка по официальным ставкам с учётом текущего гаранта. Рост с ${softPity}-го откровения до пика баннера сглажен линейно: точные шаги между опорными точками не опубликованы.`;
            } else {
                oddsNote = 'Оценка по официальным базовым ставкам с учётом текущего гаранта. Софт гарант отключён.';
            }
            if (oddsPulls > 0 && !actual) oddsNote += ' Гарант неизвестен — показан диапазон от 0 до максимального прогресса.';
            odds.append(create('p', 'planner-odds-note', oddsNote));
            result.append(odds);
        }
        const forecast = create('div', 'planner-forecast');
        forecast.dataset.state = plan.projectedShortfallMax === 0 ? 'ready' : 'missing';
        forecast.append(create('span', 'planner-eyebrow', plan.daysLeft === null ? (plan.plannedRewards ? 'ПРОГНОЗ ПОСЛЕ СБОРА' : 'РЕСУРСЫ СЕЙЧАС') : 'ПРОГНОЗ К ДАТЕ ЦЕЛИ'));
        if (plan.projectedShortfallMax === 0) {
            forecast.append(create('strong', '', 'Ресурсов достаточно'), create('p', '', `Запас сверх максимального гаранта: ${number.format(plan.sparePulls)} откровений.`));
        } else {
            forecast.append(create('strong', '', `Ещё ${range(plan.projectedShortfallMin, plan.projectedShortfallMax)} кристаллов`), create('p', '', `Недостаёт ${range(plan.missingPullsMin, plan.missingPullsMax)} откровений.`));
        }
        if (plan.plannedRewards) forecast.append(create('small', '', `Условный прогноз: +${number.format(plan.plannedRewards)} кристаллов при сборе выбранных наград. Это не текущий баланс.`));
        if (plan.remainingMin !== plan.remainingMax) forecast.append(create('small', '', 'Точный остаток неизвестен. Верхняя граница — безопасный план накоплений.'));
        result.append(forecast);
        const breakdown = create('details', 'planner-breakdown');
        breakdown.append(create('summary', '', 'Подробный расчёт'));
        const details = create('div', 'planner-details');
        appendLine(details, 'Выстрелы', number.format(plan.ownedTickets));
        appendLine(details, 'Кристаллы сейчас', number.format(plan.ownedCrystals));
        appendLine(details, 'Откровения из кристаллов сейчас', number.format(plan.crystalPulls));
        appendLine(details, 'Остаток кристаллов сейчас', number.format(plan.crystalRemainder));
        if (plan.plannedRewards) {
            appendLine(details, 'Разовые награды в плане', number.format(plan.plannedRewards));
            if (plan.daysLeft === null) appendLine(details, 'Кристаллы после сбора', number.format(plan.projectedCrystals));
        }
        if (plan.daysLeft !== null) {
            appendLine(details, 'До даты цели', `${plan.daysLeft} дн.`);
            appendLine(details, 'Кристаллы к дате', number.format(plan.projectedCrystals));
            appendLine(details, 'Откровения из кристаллов к дате', number.format(plan.projectedCrystalPulls));
            appendLine(details, 'Остаток кристаллов к дате', number.format(plan.projectedRemainder));
            if (plan.dailyNeededMax !== null) appendLine(details, 'Нужно в день для гарантии', `${number.format(plan.dailyNeededMax)} кристаллов`);
        }
        if (plan.cost !== 160) appendLine(details, 'Своя стоимость откровения', `${number.format(plan.cost)} кристаллов`);
        breakdown.append(details);
        result.append(breakdown);
        const plannedPulls = Math.max(0, Math.floor(fields.pulls.valueAsNumber || 0));
        const quick = quickCost({pulls: plannedPulls, tickets: goal.tickets, crystals: goal.crystals, costPerPull: goal.costPerPull});
        if (plannedPulls === 0) {
            quickOutput.textContent = 'Укажите число откровений — посчитаем, сколько кристаллов докупить.';
        } else if (quick.needed === 0) {
            quickOutput.textContent = 'У вас хватает ресурсов для запланированных откровений.';
        } else {
            quickOutput.textContent = `Нужно ещё ${number.format(quick.needed)} кристаллов реактора.`;
        }
    };

    const persist = (showStatus = true) => {
        updateRewardPlan(true, true);
        try {
            savePlanner(collectGoal());
            if (showStatus) statusNode.textContent = 'Цель сохранена в браузере.';
        } catch {
            if (showStatus) statusNode.textContent = 'Не удалось сохранить цель: проверьте доступ к хранилищу браузера.';
        }
    };

    const applyGoal = (goal) => {
        if (!goal) return;
        if (availableBanners.has(goal.banner)) fields.banner.value = goal.banner;
        fields.name.value = goal.name ?? '';
        fields.crystals.value = goal.crystals;
        fields.tickets.value = goal.tickets;
        fields.cost.value = goal.costPerPull;
        fields.dailyIncome.value = goal.dailyIncome;
        fields.targetDate.value = goal.targetDate ?? '';
        fields.pityMode.value = goal.manualPity !== undefined && goal.manualPity !== null ? 'manual' : 'auto';
        fields.manualPity.value = goal.manualPity ?? 0;
        if (fields.softPity) fields.softPity.value = goal.softPity === undefined ? defaultSoftPity(fields.banner.value) : (goal.softPity ?? '');
        fillAccounts(goal.account);
    };

    fillAccounts();
    applyGoal(readPlanner());
    const urlBanner = new URLSearchParams(window.location.search).get('banner');
    if (urlBanner && availableBanners.has(urlBanner)) {
        if (fields.banner.value !== urlBanner) {
            fields.pityMode.value = 'auto';
            fields.manualPity.value = '0';
            fields.tickets.value = '0';
            if (fields.softPity) fields.softPity.value = defaultSoftPity(urlBanner);
        }
        fields.banner.value = urlBanner;
        fields.targetDate.value = '';
    }
    lastBanner = fields.banner.value;
    render();

    form.querySelectorAll('[data-planner-add]').forEach(button => {
        button.addEventListener('click', () => {
            const pulls = Number(button.dataset.plannerAdd);
            if (!Number.isFinite(pulls) || pulls <= 0) return;
            const cost = Math.max(1, Math.floor(fields.cost.valueAsNumber || 160));
            const current = Math.max(0, Math.floor(fields.crystals.valueAsNumber || 0));
            fields.crystals.value = Math.min(1000000000, current + pulls * cost);
            render();
        }, {signal});
    });

    if (bannerTrack && bannerPrev && bannerNext) {
        bannerPrev.addEventListener('click', () => bannerTrack.scrollBy({left: -bannerStep(), behavior: 'smooth'}), {signal});
        bannerNext.addEventListener('click', () => bannerTrack.scrollBy({left: bannerStep(), behavior: 'smooth'}), {signal});
        bannerTrack.addEventListener('scroll', syncBannerNav, {passive: true, signal});
        window.addEventListener('resize', syncBannerNav, {signal});
        syncBannerNav();
        let dragState = null;
        let suppressClick = false;
        bannerTrack.addEventListener('dragstart', event => event.preventDefault(), {signal});
        bannerTrack.addEventListener('pointerdown', event => {
            if (event.pointerType === 'touch' || event.button !== 0) return;
            dragState = {id: event.pointerId, startX: event.clientX, startScroll: bannerTrack.scrollLeft, moved: false};
        }, {signal});
        bannerTrack.addEventListener('pointermove', event => {
            if (!dragState || event.pointerId !== dragState.id) return;
            const delta = event.clientX - dragState.startX;
            if (!dragState.moved && Math.abs(delta) < 5) return;
            if (!dragState.moved) {
                dragState.moved = true;
                bannerTrack.classList.add('is-dragging');
                try { bannerTrack.setPointerCapture(event.pointerId); } catch {}
            }
            event.preventDefault();
            bannerTrack.scrollLeft = dragState.startScroll - delta;
        }, {signal});
        const endDrag = event => {
            if (!dragState || event.pointerId !== dragState.id) return;
            const moved = dragState.moved;
            if (bannerTrack.hasPointerCapture?.(event.pointerId)) {
                try { bannerTrack.releasePointerCapture(event.pointerId); } catch {}
            }
            dragState = null;
            if (!moved) return;
            suppressClick = true;
            bannerTrack.classList.remove('is-dragging');
            snapBanner();
            setTimeout(() => { suppressClick = false; }, 0);
        };
        bannerTrack.addEventListener('pointerup', endDrag, {signal});
        bannerTrack.addEventListener('pointercancel', endDrag, {signal});
        bannerTrack.addEventListener('click', event => {
            if (!suppressClick) return;
            event.preventDefault();
            event.stopPropagation();
            suppressClick = false;
        }, {capture: true, signal});
    }

    const summaryPanel = form.querySelector('.planner-summary');
    if (mobileBar && summaryPanel && 'IntersectionObserver' in window) {
        const observer = new IntersectionObserver(entriesList => {
            mobileBar.classList.toggle('is-visible', !entriesList[0].isIntersecting);
        }, {threshold: 0.12});
        observer.observe(summaryPanel);
        signal?.addEventListener('abort', () => observer.disconnect(), {once: true});
    }

    form.addEventListener('submit', event => {
        event.preventDefault();
        persist();
        render();
    }, {signal});
    form.addEventListener('change', event => {
        if (event.target.name === 'banner') {
            fields.pityMode.value = 'auto';
            fields.manualPity.value = '0';
            if (fields.softPity) fields.softPity.value = defaultSoftPity(fields.banner.value);
            const sharesTickets = ['standard', 'standard_weapon', 'beginner'].includes(lastBanner) && ['standard', 'standard_weapon', 'beginner'].includes(fields.banner.value);
            if (!sharesTickets) fields.tickets.value = '0';
            lastBanner = fields.banner.value;
            revealBanner(event.target.closest('.planner-banner'));
            render();
        }
        if (event.target === fields.manualPity) {
            fields.pityMode.value = 'manual';
            fields.manualPity.value = collectGoal().manualPity ?? 0;
        }
        render();
        persist(false);
    }, {signal});
    form.addEventListener('input', event => {
        if (event.target.name === 'banner') return;
        if (event.target === fields.pitySlider) {
            fields.pityMode.value = 'manual';
            fields.manualPity.value = fields.pitySlider.value;
        }
        if (event.target === fields.manualPity) {
            fields.pityMode.value = 'manual';
        }
        render();
    }, {signal});

    const refreshHistory = () => {
        entries = readHistory();
        fillAccounts(accountSelect.value);
        render();
    };
    window.addEventListener('storage', event => {
        if (event.key === 'silverpass-planned-rewards-v1') rewardAccount = null;
        updateRewardPlan(true);
        refreshHistory();
    }, {signal});
    window.addEventListener('tracker-history-synced', refreshHistory, {signal});
    window.addEventListener('silverpass-preferences-synced', () => { applyGoal(readPlanner()); lastBanner = fields.banner.value; updateRewardPlan(true); render(); }, {signal});

    if (form.dataset.rewardUrl && rewardStatus) {
        fetch(form.dataset.rewardUrl, {headers: {Accept: 'application/json'}, signal})
            .then(response => response.ok ? response.json() : Promise.reject())
            .then(data => {
                if (!data.map?.markers || !Array.isArray(data.achievements) || !Array.isArray(data.quests)) throw new Error('Invalid reward data');
                rewardData = data;
                updateRewardPlan(true);
                render();
            })
            .catch(() => {
                if (!signal?.aborted) rewardStatus.textContent = 'Не удалось загрузить награды. Текущий баланс и обычный калькулятор работают без них.';
            });
    }
    const refreshRewards = () => { if (rewardData) { updateRewardPlan(true); render(); } };
    window.addEventListener('focus', refreshRewards, {signal});
    const rewardTimer = window.setInterval(refreshRewards, 60000);
    signal?.addEventListener('abort', () => window.clearInterval(rewardTimer), {once: true});

    fetch(form.dataset.scheduleUrl, {headers: {Accept: 'application/json'}, signal})
        .then(response => response.ok ? response.json() : Promise.reject())
        .then(data => {
            schedule = Array.isArray(data.banners)
                ? data.banners.filter(item => item && ['limited_character', 'limited_weapon'].includes(item.banner) && typeof item.name === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.start) && /^\d{4}-\d{2}-\d{2}$/.test(item.end) && item.start < item.end)
                : [];
        })
        .catch(() => { schedule = []; })
        .finally(() => {
            render();
        });
}
