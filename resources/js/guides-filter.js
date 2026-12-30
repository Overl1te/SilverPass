import {normalizeQuery, searchItems} from './search-data.js';
import '../css/guides-filter.css';

const normalizeGuideText = value => normalizeQuery(value).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function initializeGuidesFilter(signal) {
    const toolbar = document.querySelector('[data-guides-filter]');
    const list = document.querySelector('.guides-list');
    if (!toolbar || !list) return;
    const input = toolbar.querySelector('[data-guides-query]');
    const sort = toolbar.querySelector('[data-guides-sort]');
    const count = toolbar.querySelector('[data-guides-count]');
    const empty = document.querySelector('[data-guides-empty]');
    const reset = toolbar.querySelector('[data-guides-reset]');
    const categories = [...toolbar.querySelectorAll('[data-guides-category]')];
    const cards = [...list.querySelectorAll('[data-guide-card]')].map(card => ({
        card,
        title: normalizeGuideText(card.dataset.guideTitle),
        summary: normalizeGuideText(card.dataset.guideSummary),
        keywords: normalizeGuideText(card.dataset.guideKeywords),
        category: card.dataset.guideCategory,
        order: Number(card.dataset.guideOrder),
    }));
    if (!input || !sort || !count || !reset || categories.length === 0 || !cards.length) return;

    const params = new URL(location.href).searchParams;
    input.value = (params.get('q') ?? '').slice(0, 150);
    sort.value = ['relevance', 'new', 'title'].includes(params.get('sort')) ? params.get('sort') : 'relevance';
    let category = categories.some(button => button.dataset.guidesCategory === params.get('category'))
        ? params.get('category') : 'all';

    const writeUrl = () => {
        const url = new URL(location.href);
        const data = {q: input.value.trim(), category: category === 'all' ? '' : category, sort: sort.value === 'relevance' ? '' : sort.value};
        for (const [key, value] of Object.entries(data)) {
            if (value) url.searchParams.set(key, value);
            else url.searchParams.delete(key);
        }
        if (url.href !== location.href) {
            try { history.replaceState(history.state, '', url.href); } catch { /* Filtering still works if browser limits history changes. */ }
        }
    };

    const apply = () => {
        const query = normalizeGuideText(input.value);
        const matches = query ? searchItems(cards, query, cards.length) : [...cards];
        const matchSet = new Set(matches);
        const ranking = new Map(matches.map((item, index) => [item, index]));
        let visible = 0;
        const topicCounts = {};
        for (const item of cards) {
            const matchesQuery = matchSet.has(item);
            if (matchesQuery) topicCounts[item.category] = (topicCounts[item.category] ?? 0) + 1;
            const match = matchesQuery && (category === 'all' || item.category === category);
            item.card.hidden = !match;
            if (match) visible++;
        }
        for (const button of categories) {
            const key = button.dataset.guidesCategory;
            button.setAttribute('aria-pressed', String(key === category));
            const total = button.querySelector('[data-guides-category-count]');
            if (total) total.textContent = key === 'all' ? matches.length : (topicCounts[key] ?? 0);
        }
        const ordered = [...cards].sort((a, b) => {
            if (sort.value === 'title') return (a.card.dataset.guideTitle ?? '').localeCompare(b.card.dataset.guideTitle ?? '', 'ru') || a.order - b.order;
            if (sort.value === 'relevance' && query) return (ranking.get(a) ?? Infinity) - (ranking.get(b) ?? Infinity) || a.order - b.order;
            return a.order - b.order;
        });
        for (const item of ordered) list.append(item.card);
        count.textContent = `Показано ${visible} из ${cards.length}`;
        if (empty) empty.hidden = visible !== 0;
        reset.hidden = !input.value && category === 'all' && sort.value === 'relevance';
        writeUrl();
    };

    input.addEventListener('input', apply, {signal});
    sort.addEventListener('change', apply, {signal});
    for (const button of categories) {
        button.addEventListener('click', () => {
            category = button.dataset.guidesCategory;
            apply();
        }, {signal});
    }
    reset.addEventListener('click', () => {
        input.value = '';
        category = 'all';
        sort.value = 'relevance';
        apply();
        input.focus();
    }, {signal});
    toolbar.hidden = false;
    apply();
}
