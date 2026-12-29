import {groupResults, normalizeQuery, searchItems} from './search-data.js';
import '../css/global-search.css';

let indexPromise = null;

function loadIndex() {
    if (!indexPromise) {
        indexPromise = fetch('/search-index.json', {headers: {Accept: 'application/json'}, credentials: 'same-origin'})
            .then(response => response.ok ? response.json() : Promise.reject(new Error('index')))
            .then(data => Array.isArray(data.items) ? data.items : Promise.reject(new Error('index')))
            .catch(error => { indexPromise = null; throw error; });
    }
    return indexPromise;
}

function ensureDialog() {
    let dialog = document.querySelector('[data-global-search-dialog]');
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'global-search-dialog';
    dialog.dataset.globalSearchDialog = '';
    dialog.setAttribute('aria-labelledby', 'global-search-title');
    dialog.innerHTML = `
        <div class="global-search-panel">
            <div class="global-search-head">
                <h2 id="global-search-title" class="sr-only">Поиск по SilverPass</h2>
                <svg class="global-search-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
                <input type="search" class="global-search-input" placeholder="Поиск: персонажи, гайды, промокоды…" aria-label="Поиск по сайту" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="global-search-results" aria-autocomplete="list" data-global-search-input>
                <button type="button" class="global-search-close" aria-label="Закрыть поиск" data-global-search-close>Esc</button>
            </div>
            <p class="global-search-status" data-global-search-status role="status"></p>
            <div class="global-search-results" id="global-search-results" role="listbox" data-global-search-results></div>
            <p class="global-search-hint">Стрелки — выбрать · Enter — открыть · Esc — закрыть</p>
        </div>`;
    document.body.append(dialog);
    return dialog;
}

export function initializeGlobalSearch(signal) {
    const dialog = ensureDialog();
    const input = dialog.querySelector('[data-global-search-input]');
    const results = dialog.querySelector('[data-global-search-results]');
    const status = dialog.querySelector('[data-global-search-status]');
    let index = null;
    let loading = false;
    let activeIndex = -1;
    let timer = null;
    let resultCounter = 0;

    const setStatus = text => { status.textContent = text; };
    const resultLinks = () => [...results.querySelectorAll('[data-global-search-result]')];

    const resetActive = () => {
        activeIndex = -1;
        input.removeAttribute('aria-activedescendant');
        resultLinks().forEach(link => { link.classList.remove('is-active'); link.setAttribute('aria-selected', 'false'); });
    };

    const setActive = indexValue => {
        const links = resultLinks();
        if (!links.length) return;
        activeIndex = (indexValue + links.length) % links.length;
        links.forEach((link, i) => {
            const active = i === activeIndex;
            link.classList.toggle('is-active', active);
            link.setAttribute('aria-selected', String(active));
        });
        const activeLink = links[activeIndex];
        input.setAttribute('aria-activedescendant', activeLink.id);
        activeLink.scrollIntoView({block: 'nearest'});
    };

    const clearResults = (message = '') => {
        results.replaceChildren();
        setStatus(message);
        resetActive();
    };

    const renderGroups = items => {
        results.replaceChildren();
        activeIndex = -1;
        input.removeAttribute('aria-activedescendant');
        resultCounter = 0;
        for (const group of groupResults(items)) {
            const section = document.createElement('section');
            section.className = 'global-search-group';
            const heading = document.createElement('h3');
            heading.textContent = group.label;
            const list = document.createElement('ul');
            list.setAttribute('role', 'presentation');
            for (const item of group.items) {
                const row = document.createElement('li');
                row.setAttribute('role', 'presentation');
                const link = document.createElement('a');
                link.className = 'global-search-result';
                link.dataset.globalSearchResult = '';
                link.id = `global-search-option-${resultCounter++}`;
                link.href = item.url;
                link.setAttribute('role', 'option');
                link.setAttribute('aria-selected', 'false');
                link.tabIndex = -1;
                const type = document.createElement('span');
                type.className = 'global-search-result-type';
                type.textContent = item.typeLabel ?? group.label;
                const title = document.createElement('strong');
                title.textContent = item.title;
                link.append(type, title);
                if (item.summary) {
                    const summary = document.createElement('span');
                    summary.className = 'global-search-result-summary';
                    summary.textContent = item.summary;
                    link.append(summary);
                }
                row.append(link);
                list.append(row);
            }
            section.append(heading, list);
            results.append(section);
        }
        setStatus(`Найдено: ${items.length}`);
    };

    const runSearch = () => {
        if (!index) return;
        if (!normalizeQuery(input.value)) {
            clearResults('Начните вводить название персонажа, гайда, промокода или события.');
            return;
        }
        const items = searchItems(index, input.value, 30);
        if (!items.length) {
            clearResults('Ничего не найдено. Попробуйте другой запрос.');
            return;
        }
        renderGroups(items);
    };

    const open = async () => {
        if (!dialog.open) dialog.showModal();
        input.focus();
        input.select();
        if (index) {
            runSearch();
            return;
        }
        if (loading) return;
        loading = true;
        clearResults('Загружаем поиск…');
        try {
            index = await loadIndex();
            loading = false;
            if (dialog.open) runSearch();
        } catch {
            loading = false;
            if (dialog.open) clearResults('Не удалось загрузить поиск. Попробуйте ещё раз.');
        }
    };

    const close = () => { if (dialog.open) dialog.close(); };

    for (const trigger of document.querySelectorAll('[data-global-search-open]')) {
        trigger.addEventListener('click', open, {signal});
    }
    document.addEventListener('keydown', event => {
        if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
            event.preventDefault();
            if (dialog.open) close();
            else open();
        }
    }, {signal});
    dialog.querySelector('[data-global-search-close]')?.addEventListener('click', close, {signal});
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); }, {signal});
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); }, {signal});
    dialog.addEventListener('close', () => {
        window.clearTimeout(timer);
        input.value = '';
        clearResults('');
    }, {signal});
    input.addEventListener('input', () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(runSearch, 80);
    }, {signal});
    input.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown') { event.preventDefault(); setActive(activeIndex + 1); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(activeIndex - 1); }
        else if (event.key === 'Enter') {
            const links = resultLinks();
            if (!links.length) return;
            event.preventDefault();
            const link = links[activeIndex >= 0 ? activeIndex : 0];
            close();
            link.click();
        }
    }, {signal});
    results.addEventListener('click', event => {
        if (event.target.closest('[data-global-search-result]')) close();
    }, {signal});
    if (dialog.open) close();
}
