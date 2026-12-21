import { BANNERS } from './tracker-data.js';

const norm = (value) => value.normalize('NFKC').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const datePattern = /\b(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{4})\s*(?:[T,]\s*)?(\d{1,2})\s*[:：]\s*(\d{2})(?:\s*[:：]\s*(\d{2}))?\b/gu;
const dateValue = (raw, h, m, s) => {
    const parts = raw.split(/[-/.]/);
    const [y, month, d] = parts[0].length === 4 ? parts : [parts[2], parts[1], parts[0]];
    const date = `${y}-${month.padStart(2, '0')}-${d.padStart(2, '0')}T${h.padStart(2, '0')}:${m}${s === undefined ? '' : ':' + s}`;
    return validDate(date) ? date : '';
};

export function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value)) return false;
    const parsed = new Date(value + (value.length === 16 ? ':00Z' : 'Z'));
    return Number.isFinite(+parsed) && parsed.toISOString().slice(0, value.length) === value;
}

export function parseImageText(text, aliases = {}) {
    const names = Object.entries(aliases).flatMap(([name, translated]) => [[norm(name), name], [norm(translated), name]])
        .filter(([n]) => n.length > 2).sort((a, b) => b[0].length - a[0].length);
    const rows = [];
    const consumed = new Set();
    const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    lines.forEach((line, i) => {
        const matches = [...line.matchAll(datePattern)];
        matches.forEach(([full, raw, h, m, s], j) => {
            const previous = matches[j - 1];
            const from = previous ? previous.index + previous[0].length : 0;
            const context = line.slice(from, matches[j].index);
            const hasOwnContext = norm(context).length > 1;
            const priorLine = i > 0 && !consumed.has(i - 1) && ![...lines[i - 1].matchAll(datePattern)].length ? lines[i - 1] : '';
            if (!hasOwnContext && priorLine) consumed.add(i - 1);
            const evidence = hasOwnContext ? context : priorLine;
            const key = ' ' + norm(evidence) + ' ';
            const known = names.find(([name]) => key.includes(' ' + name + ' '));
            const rarity = evidence.match(/(?:^|\s)([345])\s*(?:[★☆*]|stars?\b)/iu)?.[1] ?? '';
            rows.push({name: known?.[1] ?? '', date: dateValue(raw, h, m, s), rarity, source: [evidence, full].join(' ').trim()});
        });
    });
    return rows;
}

export function validImageRow(row) {
    return row.name.trim() && row.name.trim().length <= 150 && validDate(row.date) && [3, 4, 5].includes(Number(row.rarity));
}

export function addImageRows(current, rows, account, banner, makeId) {
    if (!account.trim() || account.trim().length > 100 || !BANNERS.includes(banner) || rows.some(row => !validImageRow(row))) throw new Error('invalid image rows');
    const key = (row) => JSON.stringify([norm(row.account), row.banner, norm(row.name), Number(row.rarity), row.date.slice(0, 16)]);
    const existing = new Map();
    for (const row of current) existing.set(key(row), (existing.get(key(row)) ?? 0) + 1);
    const byPage = new Map();
    const incoming = [];
    rows.forEach((row) => {
        const record = {account: account.trim(), banner, name: row.name.trim(), date: row.date, rarity: Number(row.rarity)};
        const fingerprint = key(record);
        const pageKey = JSON.stringify([row.page, fingerprint]);
        const count = (byPage.get(pageKey) ?? 0) + 1;
        byPage.set(pageKey, count);
        if (count <= (existing.get(fingerprint) ?? 0)) return;
        existing.set(fingerprint, count);
        incoming.push({...record, id: makeId()});
    });
    return [...current, ...incoming];
}

// Sparse OCR sometimes separates columns into different text blocks. Align
// words by their visual baseline before associating names with timestamps.
export function imageTextFromTsv(tsv, fallback = '') {
    const words = (tsv ?? '').split(/\r?\n/).flatMap((line) => {
        const cols = line.split('\t');
        const [left, top, , height] = cols.slice(6, 10).map(Number);
        const text = cols.slice(11).join(' ').trim();
        return cols[0] === '5' && text && Number.isFinite(left + top + height) && height > 0
            ? [{left, center: top + height / 2, height, text}] : [];
    }).sort((a, b) => a.center - b.center);
    const lines = [];
    for (const word of words) {
        const line = lines.at(-1);
        if (line && Math.abs(word.center - line.center) <= Math.max(4, Math.max(line.height, word.height) * .45)) {
            line.words.push(word);
        } else lines.push({...word, words: [word]});
    }
    return lines.length ? lines.map(line => line.words.sort((a, b) => a.left - b.left).map(word => word.text).join(' ')).join('\n') : fallback;
}
