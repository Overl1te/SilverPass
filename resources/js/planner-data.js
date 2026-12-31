export const PLANNER_KEY = 'silver-palace.planner.v1';
export const PLANNER_FORMAT = 'silver-palace-planner';
export const PLANNER_BANNERS = [
    {id: 'limited_character', label: 'Ивентовый персонаж', limit: 100, softPity: 66},
    {id: 'limited_weapon', label: 'Ивентовый мотив', limit: 80, softPity: 66},
    {id: 'standard', label: 'Стандартный персонаж', limit: 80, softPity: 66},
    {id: 'standard_weapon', label: 'Стандартный мотив', limit: 80, softPity: 66},
    {id: 'beginner', label: 'Новичковый баннер', limit: 50, softPity: null},
];

const PLANNER_ODDS = {
    limited_character: {baseFive: 0.008, baseFeatured: 0.004, topFeatured: 0.30},
    limited_weapon: {baseFive: 0.008, baseFeatured: 0.004, topFeatured: 0.144},
    standard: {baseFive: 0.008, baseFeatured: 0.008, topFeatured: 0.358},
    standard_weapon: {baseFive: 0.008, baseFeatured: 0.008, topFeatured: 0.358},
};

export function plannerLimit(banner) {
    return PLANNER_BANNERS.find(item => item.id === banner)?.limit ?? null;
}

function featuredRateAt(pull, limit, softPity, base, top) {
    if (!softPity || pull < softPity) return base;
    if (pull >= limit - 1) return top;
    const steps = limit - softPity;
    return base + (top - base) * Math.min(1, Math.max(0, (pull - softPity + 1) / steps));
}

export function pullOdds({banner, pity = 0, pulls = 0, softPity = 66}) {
    const limit = plannerLimit(banner);
    const rates = PLANNER_ODDS[banner];
    if (!limit || !rates) return null;
    const startPity = Math.min(limit - 1, Math.max(0, Math.floor(nonNegative(pity))));
    const horizon = Math.floor(nonNegative(pulls));
    const parsedSoftPity = softPity === null || softPity === '' || softPity === undefined ? NaN : Number(softPity);
    const softStart = Number.isFinite(parsedSoftPity) && parsedSoftPity >= 1
        ? Math.min(limit - 1, Math.floor(parsedSoftPity))
        : null;
    const effectivePulls = Math.min(horizon, limit - startPity);
    const hasFeatured = rates.baseFeatured < rates.baseFive;
    const remaining = limit - startPity;
    if (effectivePulls <= 0) {
        return {pulls: 0, remaining, any: 0, featured: 0, guaranteed: false, hasFeatured, softPity: softStart};
    }
    if (startPity + effectivePulls >= limit) {
        return {pulls: effectivePulls, remaining, any: 1, featured: 1, guaranteed: true, hasFeatured, softPity: softStart};
    }
    const standardRate = Math.max(0, rates.baseFive - rates.baseFeatured);
    let noneAny = 1;
    let noneFeatured = 1;
    for (let step = 1; step <= effectivePulls; step += 1) {
        const featuredRate = featuredRateAt(startPity + step, limit, softStart, rates.baseFeatured, rates.topFeatured);
        noneFeatured *= 1 - featuredRate;
        noneAny *= 1 - Math.min(1, featuredRate + standardRate);
    }
    return {
        pulls: effectivePulls,
        remaining,
        any: 1 - noneAny,
        featured: hasFeatured ? 1 - noneFeatured : 1 - noneAny,
        guaranteed: false,
        hasFeatured,
        softPity: softStart,
    };
}

function nonNegative(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : fallback;
}

function localDay(value = new Date()) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function resolveTargetDate(schedule = [], banner, now = new Date()) {
    const today = localDay(now);
    const periods = schedule
        .filter(item => item && item.banner === banner && /^\d{4}-\d{2}-\d{2}$/.test(item.start) && /^\d{4}-\d{2}-\d{2}$/.test(item.end) && item.start < item.end)
        .sort((a, b) => a.start.localeCompare(b.start));
    const active = periods.find(item => item.start <= today && today <= item.end);
    if (active) return active.end;
    const upcoming = periods.find(item => item.start > today);
    if (upcoming) return upcoming.end;
    return periods.length ? periods[periods.length - 1].end : null;
}

export function planGoal({banner, progress = null, manualPity = null, crystals = 0, tickets = 0, costPerPull = 160, dailyIncome = 0, oneTimeIncome = 0, targetDate = null, now = new Date()}) {
    const limit = plannerLimit(banner);
    if (limit === null) return null;
    const cost = Math.max(1, Math.floor(nonNegative(costPerPull, 160)));
    const ownedCrystals = Math.floor(nonNegative(crystals));
    const ownedTickets = Math.floor(nonNegative(tickets));
    const income = Math.floor(nonNegative(dailyIncome));
    const plannedRewards = Math.floor(nonNegative(oneTimeIncome));
    let remainingMin;
    let remainingMax;
    let known = true;
    let note = null;

    if (manualPity !== null && manualPity !== '' && Number.isFinite(Number(manualPity))) {
        const pity = Math.min(limit - 1, Math.floor(nonNegative(manualPity)));
        remainingMin = remainingMax = limit - pity;
        note = 'Расчёт по указанному вручную прогрессу гаранта.';
    } else if (!progress || progress.status === 'empty') {
        remainingMin = 1;
        remainingMax = limit;
        known = false;
        note = 'История пуста или не найдена — расчёт от полного гаранта.';
    } else if (progress.status === 'complete') {
        remainingMin = 0;
        remainingMax = 0;
    } else if (progress.status === 'unknown') {
        remainingMin = 1;
        remainingMax = limit;
        known = false;
        note = 'Прогресс гаранта не удалось определить точно — показан диапазон от полного гаранта.';
    } else if (progress.status === 'lower-bound') {
        remainingMin = 1;
        remainingMax = Math.max(1, limit - progress.min);
        note = 'Известен только минимум прогресса — показан диапазон.';
    } else if (progress.status === 'range') {
        remainingMin = Math.max(0, limit - progress.max);
        remainingMax = Math.max(remainingMin, limit - progress.min);
    } else {
        remainingMin = 1;
        remainingMax = limit;
        known = false;
        note = 'Недостаточно данных для точной оценки прогресса.';
    }

    const pullsToBuyMin = Math.max(0, remainingMin - ownedTickets);
    const pullsToBuyMax = Math.max(0, remainingMax - ownedTickets);
    const crystalsNeededMin = pullsToBuyMin * cost;
    const crystalsNeededMax = pullsToBuyMax * cost;
    const shortfallMin = Math.max(0, crystalsNeededMin - ownedCrystals);
    const shortfallMax = Math.max(0, crystalsNeededMax - ownedCrystals);

    let daysLeft = null;
    let dailyNeededMax = null;
    let feasible = null;
    if (typeof targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        const [year, month, day] = targetDate.split('-').map(Number);
        const targetTime = Date.UTC(year, month - 1, day);
        const todayTime = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
        if (Number.isFinite(targetTime) && new Date(targetTime).toISOString().slice(0, 10) === targetDate) {
            daysLeft = Math.max(0, Math.round((targetTime - todayTime) / 86400000));
            if (daysLeft > 0) dailyNeededMax = Math.ceil(Math.max(0, shortfallMax - plannedRewards) / daysLeft);
            feasible = daysLeft > 0 ? shortfallMax <= plannedRewards + income * daysLeft : shortfallMax <= plannedRewards;
        }
    }

    const projectedCrystals = ownedCrystals + plannedRewards + income * (daysLeft ?? 0);
    const crystalPulls = Math.floor(ownedCrystals / cost);
    const projectedCrystalPulls = Math.floor(projectedCrystals / cost);
    const available = ownedTickets + crystalPulls;
    const projectedAvailable = ownedTickets + projectedCrystalPulls;

    return {
        limit,
        progressMin: limit - remainingMax,
        progressMax: limit - remainingMin,
        ownedTickets, ownedCrystals, plannedRewards, cost, crystalPulls, available, projectedCrystals, projectedCrystalPulls, projectedAvailable,
        crystalRemainder: ownedCrystals % cost,
        projectedRemainder: projectedCrystals % cost,
        projectedShortfallMin: Math.max(0, crystalsNeededMin - projectedCrystals),
        projectedShortfallMax: Math.max(0, crystalsNeededMax - projectedCrystals),
        missingPullsMin: Math.max(0, remainingMin - projectedAvailable),
        missingPullsMax: Math.max(0, remainingMax - projectedAvailable),
        sparePulls: Math.max(0, projectedAvailable - remainingMax),
        remainingMin,
        remainingMax,
        known,
        pullsToBuyMin,
        pullsToBuyMax,
        crystalsNeededMin,
        crystalsNeededMax,
        shortfallMin,
        shortfallMax,
        daysLeft,
        dailyNeededMax,
        feasible,
        note,
    };
}

export function quickCost({pulls = 0, tickets = 0, crystals = 0, costPerPull = 160}) {
    const planned = nonNegative(pulls);
    const cost = Math.max(1, Math.floor(nonNegative(costPerPull, 160)));
    const total = Math.max(0, planned - nonNegative(tickets)) * cost;
    return {total, needed: Math.max(0, total - nonNegative(crystals))};
}

export function validatePlannerGoal(value) {
    if (!value || typeof value !== 'object') return null;
    if (!plannerLimit(value.banner)) return null;
    const goal = {
        banner: value.banner,
        name: typeof value.name === 'string' ? value.name.trim().slice(0, 150) : '',
        account: typeof value.account === 'string' ? value.account.trim().slice(0, 100) : '',
        crystals: Math.floor(nonNegative(value.crystals)),
        tickets: Math.floor(nonNegative(value.tickets)),
        costPerPull: Math.max(1, Math.floor(nonNegative(value.costPerPull, 160))),
        dailyIncome: Math.floor(nonNegative(value.dailyIncome)),
        targetDate: typeof value.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.targetDate) ? value.targetDate : null,
    };
    if (value.manualPity !== null && value.manualPity !== undefined && value.manualPity !== '' && Number.isFinite(Number(value.manualPity))) {
        goal.manualPity = Math.min(plannerLimit(goal.banner) - 1, Math.floor(nonNegative(value.manualPity)));
    }
    if (value.softPity === null || value.softPity === '') {
        goal.softPity = null;
    } else if (value.softPity !== undefined && Number.isFinite(Number(value.softPity))) {
        goal.softPity = Math.min(plannerLimit(goal.banner) - 1, Math.max(0, Math.floor(Number(value.softPity))));
    }
    return goal;
}

export function parsePlanner(raw) {
    if (typeof raw !== 'string' || raw === '') return null;
    try {
        const data = JSON.parse(raw);
        if (!data || data.format !== PLANNER_FORMAT || data.version !== 1) return null;
        return validatePlannerGoal(data.goal);
    } catch {
        return null;
    }
}

export function serializePlanner(goal, updatedAt = new Date().toISOString()) {
    return JSON.stringify({format: PLANNER_FORMAT, version: 1, updatedAt, goal: validatePlannerGoal(goal)});
}

export function readPlanner(storage = globalThis.localStorage) {
    try {
        return parsePlanner(storage?.getItem(PLANNER_KEY));
    } catch {
        return null;
    }
}

export function savePlanner(goal, storage = globalThis.localStorage, dispatch = globalThis.window?.dispatchEvent?.bind(globalThis.window)) {
    const normalized = validatePlannerGoal(goal);
    if (!normalized) return null;
    const serialized = serializePlanner(normalized);
    storage?.setItem(PLANNER_KEY, serialized);
    dispatch?.(new Event('silverpass-preferences-changed'));
    return normalized;
}
