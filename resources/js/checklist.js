import {CHECKLIST_KEYS, parseChecklist, checklistTotals} from './checklist-data';
import '../css/checklist.css';

export function initializeChecklist(signal) {
    const root = document.querySelector('[data-checklist]');
    if (!root || !CHECKLIST_KEYS[root.dataset.checklist]) return;
    const key = CHECKLIST_KEYS[root.dataset.checklist];
    const rows = [...root.querySelectorAll('[data-checklist-row]')].map(element => ({
        element, id: element.dataset.id, crystals: Number(element.dataset.crystals), unconfirmed: element.dataset.unconfirmed === 'true', secret: element.dataset.secret === 'true',
        group: element.closest('[data-checklist-group]'), input: element.querySelector('[data-checklist-toggle]'),
    }));
    const knownIds = new Set(rows.map(row => row.id));
    const choice = query => root.querySelector(`[data-checklist-${query}]`);
    const read = () => { try { return parseChecklist(localStorage.getItem(key), knownIds); } catch { return new Set(); } };
    let completed = read();
    const fmt = new Intl.NumberFormat('ru-RU');
    const lower = text => String(text).toLocaleLowerCase('ru').replace(/ё/g, 'е');
    function render() {
        const totals = checklistTotals(rows, completed);
        choice('count').textContent = `${totals.claimed} из ${totals.total}`;
        choice('bar').value = totals.claimed;
        choice('crystals').textContent = fmt.format(totals.remainingCrystals);
        const query = lower(choice('search').value.trim());
        const groupValue = choice('filter').value;
        const missing = choice('missing').checked;
        const spoilers = choice('spoilers')?.checked === true;
        let visible = 0;
        const groups = new Map();
        for (const row of rows) {
            const claimed = completed.has(row.id);
            row.input.checked = claimed;
            row.element.classList.toggle('is-done', claimed);
            const show = (!row.secret || spoilers) && (!missing || !claimed) && (!groupValue || row.group.dataset.group === groupValue) && (!query || lower(row.element.textContent).includes(query));
            row.element.hidden = !show;
            if (show) visible++;
            const group = groups.get(row.group) || {claimed: 0, total: 0, visible: 0};
            group.total++;
            if (claimed) group.claimed++;
            if (show) group.visible++;
            groups.set(row.group, group);
        }
        for (const [element, group] of groups) {
            element.hidden = group.visible === 0;
            element.querySelector('[data-checklist-group-count]').textContent = `${group.claimed} / ${group.total}`;
            if ((query || groupValue) && group.visible) element.open = true;
        }
        choice('empty').hidden = visible > 0;
    }
    for (const row of rows) {
        row.input.disabled = false;
        row.input.addEventListener('change', () => {
            if (row.input.checked) completed.add(row.id); else completed.delete(row.id);
            try { localStorage.setItem(key, JSON.stringify([...completed])); } catch {}
            render();
        }, {signal});
    }
    choice('controls').hidden = false;
    choice('controls').addEventListener('input', render, {signal});
    choice('controls').addEventListener('change', render, {signal});
    window.addEventListener('storage', event => { if (event.key === key || event.key === null) { completed = read(); render(); } }, {signal});
    render();
}
