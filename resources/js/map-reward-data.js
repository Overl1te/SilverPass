export function mapCrystalTotals(rewards, found, visibleIds = null) {
    const entries = new Map();
    const marked = new Set([...found].map(String));
    for (const [id, marker] of Object.entries(rewards?.markers || {})) {
        if (visibleIds && !visibleIds.has(String(id))) continue;
        if (!marker.sourceId || !marker.kind) continue;
        const kind = rewards?.kinds?.[marker.kind];
        const value = kind?.gives?.find(([item]) => item === '770002')?.[1];
        if (!Number.isSafeInteger(value) || value <= 0) continue;
        const previous = entries.get(marker.sourceId);
        entries.set(marker.sourceId, {value, claimed: marked.has(String(id)) || previous?.claimed === true});
    }
    let total = 0;
    let remaining = 0;
    for (const entry of entries.values()) {
        total += entry.value;
        if (!entry.claimed) remaining += entry.value;
    }
    return {total, remaining, sources: entries.size};
}
