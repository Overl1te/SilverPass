export const CHECKLIST_KEYS = {achievements: 'silverpass-achievements-v1', quests: 'silverpass-quests-v1'};

export function parseChecklist(raw, knownIds) {
    try {
        const values = JSON.parse(raw || '[]');
        if (!Array.isArray(values)) return new Set();
        return new Set(values.filter(id => typeof id === 'string' && knownIds.has(id)));
    } catch { return new Set(); }
}

export function checklistTotals(rows, completed) {
    let claimed = 0;
    let remainingCrystals = 0;
    for (const row of rows) {
        if (completed.has(String(row.id))) claimed++;
        else if (!row.unconfirmed && Number.isSafeInteger(row.crystals) && row.crystals >= 0) remainingCrystals += row.crystals;
    }
    return {claimed, total: rows.length, remainingCrystals};
}
