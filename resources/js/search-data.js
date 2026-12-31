export const GROUP_LABELS = {
    page: 'Разделы',
    character: 'Персонажи',
    motive: 'Мотивы',
    guide: 'Гайды',
    promo: 'Промокоды',
    agnisia: 'Инсигнии',
    insight: 'Озарения',
    catalyst: 'Катализаторы',
    gift: 'Подарки',
    material: 'Материалы',
    enemy: 'Враги и боссы',
    event: 'События',
};

const GROUP_ORDER = ['page', 'character', 'motive', 'guide', 'promo', 'agnisia', 'insight', 'catalyst', 'gift', 'material', 'enemy', 'event'];

export function normalizeQuery(value) {
    return String(value ?? '')
        .toLocaleLowerCase('ru')
        .replace(/ё/g, 'е')
        .replace(/\s+/g, ' ')
        .trim();
}

export function searchItems(items, query, limit = 30) {
    const normalized = normalizeQuery(query);
    if (!normalized) return [];
    const words = normalized.split(' ').filter(Boolean);
    const scored = [];
    for (const item of Array.isArray(items) ? items : []) {
        if (!item || typeof item.title !== 'string') continue;
        const title = normalizeQuery(item.title);
        const summary = normalizeQuery(item.summary ?? '');
        const keywords = normalizeQuery(item.keywords ?? '');
        const haystack = `${title} ${summary} ${keywords}`;
        if (!words.every(word => haystack.includes(word))) continue;
        let score = 0;
        if (title === normalized) score += 100;
        else if (title.startsWith(normalized)) score += 70;
        else if (title.includes(normalized)) score += 45;
        if (summary.includes(normalized)) score += 15;
        if (keywords.includes(normalized)) score += 10;
        if (words.every(word => title.includes(word))) score += 20;
        score -= Math.min(title.length, 80) * 0.05;
        scored.push({item, score});
    }
    scored.sort((a, b) => b.score - a.score || String(a.item.title).localeCompare(String(b.item.title), 'ru'));
    return scored.slice(0, limit).map(entry => entry.item);
}

export function groupResults(items = []) {
    const buckets = new Map();
    for (const item of items) {
        const type = GROUP_LABELS[item.type] ? item.type : 'page';
        if (!buckets.has(type)) buckets.set(type, []);
        buckets.get(type).push(item);
    }
    return [...buckets.entries()]
        .sort(([a], [b]) => GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b))
        .map(([type, groupItems]) => ({type, label: GROUP_LABELS[type], items: groupItems}));
}
