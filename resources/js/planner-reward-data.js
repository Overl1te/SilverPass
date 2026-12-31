import {CHECKLIST_KEYS, checklistTotals, parseChecklist} from './checklist-data.js';
import {MAP_FOUND_KEY, parseFound} from './map-data.js';
import {mapCrystalTotals} from './map-reward-data.js';

export const REWARD_PLAN_KEY = 'silverpass-planned-rewards-v1';
export const REWARD_SOURCES = ['map', 'achievements', 'quests', 'jaunts-first'];

export function rewardLimits(data, storage, now = new Date()) {
    const get = key => {
        try { return storage?.getItem(key); } catch { return null; }
    };
    const limits = {map: mapCrystalTotals(data?.map, parseFound(get(MAP_FOUND_KEY))).remaining};
    for (const kind of ['achievements', 'quests']) {
        const rows = Array.isArray(data?.[kind]) ? data[kind] : [];
        const completed = parseChecklist(get(CHECKLIST_KEYS[kind]), new Set(rows.map(row => String(row.id))));
        limits[kind] = checklistTotals(rows, completed).remainingCrystals;
    }
    const event = data?.event;
    limits['jaunts-first'] = event?.id === 'jaunts-first' && Number.isSafeInteger(event.crystals)
        && event.crystals > 0 && new Date(event.startsAt) <= now && now < new Date(event.expiresAt) ? event.crystals : 0;
    return limits;
}

export function clampRewardPlan(amounts, limits) {
    return Object.fromEntries(REWARD_SOURCES.map(key => {
        const amount = Math.floor(Number(amounts?.[key]));
        const limit = Math.floor(Number(limits?.[key]));
        return [key, Number.isFinite(amount) && Number.isFinite(limit) ? Math.min(Math.max(0, amount), Math.max(0, limit)) : 0];
    }));
}

export function readRewardPlan(storage, account) {
    try {
        const value = JSON.parse(storage?.getItem(REWARD_PLAN_KEY) || 'null');
        return value?.account === account ? value.amounts : {};
    } catch { return {}; }
}

export function saveRewardPlan(storage, account, amounts) {
    try { storage?.setItem(REWARD_PLAN_KEY, JSON.stringify({account, amounts})); } catch {}
}
