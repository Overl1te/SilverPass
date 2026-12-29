export const CHARACTER_LEVEL_CHECKPOINTS = Object.freeze([1, 10, 20, 30, 40, 50, 60, 70, 80]);

// Rows are supplied by the database in level, break-state, HP, ATK, DEF order.
export function findStatRow(rows, level, afterBreak = false) {
    return rows.find(row => row[0] === level && Boolean(row[1]) === afterBreak) ?? null;
}

export function hasPotentialBreak(rows, level) {
    return findStatRow(rows, level, true) !== null;
}

export function buildStatCards(data, level, afterBreak = false) {
    const row = findStatRow(data.rows, level, afterBreak);
    const first = findStatRow(data.rows, 1);
    const last = findStatRow(data.rows, 80);
    if (!row || !first || !last) return [];
    const base = ['health', 'attack', 'defense'].map((key, index) => ({
        key, value: row[index + 2], min: first[index + 2], max: last[index + 2], suffix: '', fixed: false,
    }));
    const fixed = ['critRate', 'critDamage', 'resonanceCritRate', 'resonanceCritDamage', 'ultimateChargeEfficiency']
        .filter(key => Number.isFinite(data.fixedStats?.[key]))
        .map(key => ({ key, value: data.fixedStats[key], min: data.fixedStats[key], max: data.fixedStats[key], suffix: '%', fixed: true }));
    return [...base, ...fixed];
}
