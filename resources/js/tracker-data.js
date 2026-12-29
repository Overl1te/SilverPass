export const STORAGE_KEY = 'silver-palace.history.v1';
export const BANNERS = ['limited_character', 'limited_weapon', 'standard', 'standard_weapon', 'beginner', 'other'];

export function isHistoryDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value)) return false;
    const precise = value.length === 16 ? value + ':00' : value;
    const parsed = new Date(precise + 'Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 19) === precise;
}

export function initialHistoryBanner(entries, account) {
    const populated = new Set(entries.filter(entry => entry.account === account).map(entry => entry.banner));
    return BANNERS.find(banner => populated.has(banner)) ?? BANNERS[0];
}

function isValidEntry(entry) {
    return entry && typeof entry === 'object' && typeof entry.id === 'string' && entry.id.length > 0 && entry.id.length <= 100
        && typeof entry.name === 'string' && entry.name.trim().length > 0 && entry.name.length <= 150
        && typeof entry.account === 'string' && entry.account.trim().length > 0 && entry.account.length <= 100
        && BANNERS.includes(entry.banner) && [3, 4, 5].includes(entry.rarity)
        && isHistoryDate(entry.date);
}

export function validateBackup(value) {
    if (!value || value.format !== 'silver-palace-history' || value.version !== 1 || !Array.isArray(value.entries) || value.entries.length > 100000) throw new Error('invalid');
    const ids = new Set();
    for (const entry of value.entries) {
        if (!isValidEntry(entry) || ids.has(entry.id)) throw new Error('invalid');
        ids.add(entry.id);
    }
    return value.entries.map(({id, name, account, banner, rarity, date}) => ({id, name, account, banner, rarity, date}));
}

export function parseBackup(text) {
    return validateBackup(JSON.parse(text));
}

export function serializeBackup(entries) {
    return JSON.stringify({format: 'silver-palace-history', version: 1, entries}, null, 2);
}

export function mergeEntries(current, incoming) {
    const ids = new Set(current.map((entry) => entry.id));
    return [...current, ...incoming.filter((entry) => !ids.has(entry.id))];
}

export function mergeImportedEntries(current, incoming) {
    const importedById = new Map(incoming.map(entry => [entry.id, entry]));
    const updated = current.map(entry => {
        const imported = importedById.get(entry.id);
        if (!imported) return entry;
        const date = entry.date.length === 16 && imported.date.length === 19 && imported.date.startsWith(entry.date + ':') ? imported.date : entry.date;
        const banner = entry.banner === 'standard' && imported.banner === 'standard_weapon' ? imported.banner : entry.banner;
        return {...entry, date, banner};
    });
    return mergeEntries(updated, incoming);
}

const LIMITED_REWARDS = {
    limited_character: {
        standard: ['Cynthia II', 'Синтия II', 'Gratia', 'Грация', 'Rex', 'Рекс', 'Tinsley', 'Тинсли', 'Morgane', 'Моргана', 'Моргейн'],
    },
    limited_weapon: {
        standard: ['The Daydream Mystery', 'Тайна сновидения', 'The Ordinance Mystery', 'Тайна закона', 'The Chivalry Mystery', 'Тайна рыцарства', 'The Unrecognised Gear Mystery', 'Тайна скрытой шестерни', 'The Love and Death Mystery', 'Тайна любви и смерти'],
    },
};
const normalized = (name) => name.trim().toLocaleLowerCase('ru');
function resetType(entry, banner, schedule, aliases) {
    if (entry.rarity !== 5) return 'none';
    const rewards = LIMITED_REWARDS[banner];
    if (!rewards) return 'reset';
    const name = normalized(entry.name);
    const match = schedule.filter(item => item.banner === banner && normalized(aliases[item.name] ?? item.name) === normalized(aliases[entry.name] ?? entry.name));
    const day = entry.date.slice(0, 10);
    if (match.some(item => day > item.start && day < item.end)) return 'reset';
    if (match.some(item => day === item.start || day === item.end)) return 'unknown';
    if (rewards.standard.some(item => normalized(item) === name)) return 'none';
    return 'unknown';
}
export function guaranteeProgress(entries, banner, schedule = [], aliases = {}) {
    const limit = {limited_character: 100, limited_weapon: 80, standard: 80, standard_weapon: 80, beginner: 50}[banner];
    if (!limit) return null;
    const relevant = entries.filter(item => item.banner === banner).sort((a, b) => b.date.localeCompare(a.date));
    if (!relevant.length) return {limit, status: 'empty'};
    if (banner === 'beginner' && relevant.some(item => item.rarity === 5)) return {limit, status: 'complete'};
    const impreciseMinutes = new Set(relevant.filter(item => item.date.length === 16).map(item => item.date));
    let newer = 0;
    let minimum = null;
    for (let index = 0; index < relevant.length;) {
        const date = relevant[index].date;
        const minute = date.slice(0, 16);
        const minuteIsImprecise = impreciseMinutes.has(minute);
        const group = [];
        while (index < relevant.length && (minuteIsImprecise ? relevant[index].date.slice(0, 16) === minute : relevant[index].date === date)) group.push(relevant[index++]);
        const types = group.map(item => resetType(item, banner, schedule, aliases));
        const possibleReset = types.includes('reset') || types.includes('unknown');
        if (possibleReset && minimum === null) minimum = newer;
        if (types.includes('reset')) {
            const maximum = newer + group.length - 1;
            if (maximum >= limit) return {limit, status: 'unknown'};
            return {limit, status: 'range', min: minimum, max: maximum};
        }
        newer += group.length;
    }
    const lower = minimum ?? newer;
    if (lower >= limit) return {limit, status: 'unknown'};
    return {limit, status: 'lower-bound', min: lower};
}

export function describeHistory(entries, schedule = [], aliases = {}) {
    const chronological = [...entries].reverse();
    const descriptions = new Map();
    const previous = {4: 0, 5: 0};
    chronological.forEach((entry, index) => {
        const number = index + 1;
        let interval = null;
        if (entry.rarity === 4) {
            interval = number - previous[4];
            previous[4] = number;
        } else if (entry.rarity === 5) {
            previous[4] = number;
            interval = previous[5] === null ? '?' : number - previous[5];
            const reset = resetType(entry, entry.banner, schedule, aliases);
            if (reset === 'reset') previous[5] = number;
            else if (reset === 'unknown') previous[5] = null;
        }
        descriptions.set(entry.id, {number, interval});
    });
    return descriptions;
}

const FOUR_STAR_BANNERS = [
    {banner:'limited_character', start:'2026-12-14', end:'2027-01-04', featured:['Bentham', 'Argos', 'Firtho']},
    {banner:'limited_weapon', start:'2026-12-14', end:'2027-01-04', featured:['The Office Mystery', 'The Duplicity Mystery', 'The Heart Rate Mystery']},
];
export function luckStatistics(entries, banner, schedule = [], aliases = {}) {
    const relevant = entries.filter(item => item.banner === banner);
    const result = {};
    const limited = banner === 'limited_character' || banner === 'limited_weapon';
    const recognizedNames = new Set(Object.entries(aliases).flatMap(([name, translation]) => [normalized(name), normalized(translation)]));
    for (const rarity of [5, 4]) {
        const pulls = relevant.filter(item => item.rarity === rarity);
        const stats = {count: pulls.length, average: pulls.length ? relevant.length / pulls.length : null, rate: relevant.length ? pulls.length * 100 / relevant.length : null, featured: 0, standard: 0, unknown: 0};
        if (limited) for (const item of pulls) {
            let type = 'unknown';
            if (rarity === 5) type = resetType(item, banner, schedule, aliases);
            else {
                const day = item.date.slice(0, 10);
                const period = FOUR_STAR_BANNERS.find(current => current.banner === banner && day > current.start && day < current.end);
                if (period) {
                    const name = normalized(aliases[item.name] ?? item.name);
                    const isFeatured = period.featured.some(featured => normalized(aliases[featured] ?? featured) === name);
                    if (isFeatured) type = 'reset';
                    else if (recognizedNames.has(name) || recognizedNames.has(normalized(item.name))) type = 'none';
                }
            }
            if (type === 'reset') stats.featured++;
            else if (type === 'none') stats.standard++;
            else stats.unknown++;
        }
        result[rarity] = stats;
    }
    return {limited, rarities: result};
}

export function featuredRecord(entries, banner, schedule = [], aliases = {}) {
    const limited = banner === 'limited_character' || banner === 'limited_weapon';
    const record = {supported: limited, wins: 0, losses: 0, unknown: 0, total: 0, nextGuaranteed: null, last: null};
    if (!limited) return record;
    const fives = entries.filter(item => item.banner === banner && item.rarity === 5).sort((a, b) => a.date.localeCompare(b.date));
    for (const item of fives) {
        const reset = resetType(item, banner, schedule, aliases);
        const outcome = reset === 'reset' ? 'featured' : reset === 'none' ? 'standard' : 'unknown';
        if (outcome === 'featured') record.wins++;
        else if (outcome === 'standard') record.losses++;
        else record.unknown++;
        record.total++;
        record.last = {name: item.name, date: item.date, outcome};
    }
    // The exclusive reward is guaranteed within the banner's cycle; a standard
    // 5-star does not guarantee the next 5-star or reset the exclusive pity.
    const progress = guaranteeProgress(entries, banner, schedule, aliases);
    if (progress?.status === 'range') {
        if (progress.min >= progress.limit - 1) record.nextGuaranteed = true;
        else if (progress.max < progress.limit - 1) record.nextGuaranteed = false;
    } else if (progress?.status === 'lower-bound' && progress.min >= progress.limit - 1) {
        record.nextGuaranteed = true;
    }
    return record;
}
