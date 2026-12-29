import {normalizeQuery} from './search-data.js';
import '../css/guides-filter.css';

export function initializeGuidesFilter(signal) {
    const toolbar = document.querySelector('[data-guides-filter]');
    const list = document.querySelector('.guides-list');
    if (!toolbar || !list) return;
    const input = toolbar.querySelector('[data-guides-query]');
    const sort = toolbar.querySelector('[data-guides-sort]');
    const count = toolbar.querySelector('[data-guides-count]');
    const empty = document.querySelector('[data-guides-empty]');
    const cards = [...list.querySelectorAll('[data-guide-card]')];
    if (!input || !sort || !count) return;

    const apply = () => {
        const query = normalizeQuery(input.value);
        const words = query.split(' ').filter(Boolean);
        let visible = 0;
        for (const card of cards) {
            const text = normalizeQuery(`${card.dataset.guideTitle ?? ''} ${card.dataset.guideSummary ?? ''}`);
            const match = words.every(word => text.includes(word));
            card.hidden = !match;
            if (match) visible++;
        }
        const ordered = [...cards].sort((a, b) => sort.value === 'title'
            ? (a.dataset.guideTitle ?? '').localeCompare(b.dataset.guideTitle ?? '', 'ru')
            : Number(a.dataset.guideOrder) - Number(b.dataset.guideOrder));
        for (const card of ordered) list.append(card);
        count.textContent = cards.length ? `Показано ${visible} из ${cards.length}` : '';
        if (empty) empty.hidden = visible !== 0 || cards.length === 0;
    };

    input.addEventListener('input', apply, {signal});
    sort.addEventListener('change', apply, {signal});
    apply();
}
