import localizedNames from './tracker-names.json';
import {parseBackup} from './tracker-data.js';
import {COLLECTION_KEY, collectionItemHidden, collectionStats, historyOwnedKeys, isItemOwned, readCollection, saveCollection, toggleManualItem} from './collection-data.js';
import '../css/collection.css';

const HISTORY_KEY = 'silver-palace.history.v1';

function readHistory() {
    try {
        const raw = localStorage.getItem(HISTORY_KEY);
        return raw === null ? [] : parseBackup(raw);
    } catch {
        return [];
    }
}

function readItem(element) {
    return {
        type: element.dataset.collectionType,
        slug: element.dataset.collectionSlug,
        title: element.dataset.collectionTitle,
    };
}

function createBadge(element) {
    let badge = element.querySelector('[data-collection-badge]');
    if (!badge) {
        badge = document.createElement('span');
        badge.className = 'collection-badge';
        badge.dataset.collectionBadge = '';
        element.append(badge);
    }
    return badge;
}

function createEntryWidget(element) {
    let widget = element.querySelector('[data-collection-entry-widget]');
    if (!widget) {
        widget = document.createElement('div');
        widget.className = 'collection-entry-widget';
        widget.dataset.collectionEntryWidget = '';
        element.append(widget);
    }
    return widget;
}

export function initializeCollection(signal) {
    const toolbar = document.querySelector('[data-collection-toolbar]');
    if (!toolbar && !document.querySelector('[data-collection-item], [data-collection-entry]')) return;
    let filterMissing = false;
    let collection = readCollection();
    let autoKeys = historyOwnedKeys(readHistory(), localizedNames);

    const renderToolbar = (items) => {
        if (!toolbar) return;
        let progress = toolbar.querySelector('[data-collection-progress]');
        let filter = toolbar.querySelector('[data-collection-filter]');
        if (!progress || !filter) {
            toolbar.replaceChildren();
            const inner = document.createElement('div');
            inner.className = 'collection-toolbar-inner';
            progress = document.createElement('p');
            progress.className = 'collection-progress';
            progress.dataset.collectionProgress = '';
            progress.setAttribute('role', 'status');
            filter = document.createElement('button');
            filter.type = 'button';
            filter.className = 'archive-button archive-button--quiet collection-filter';
            filter.dataset.collectionFilter = '';
            filter.textContent = 'Только отсутствующие';
            filter.addEventListener('click', () => {
                filterMissing = !filterMissing;
                refresh();
            }, {signal});
            inner.append(progress, filter);
            toolbar.append(inner);
        }
        const stats = collectionStats(items.map(({element}) => readItem(element)), collection, autoKeys);
        progress.textContent = stats.total > 0
            ? `Собрано ${stats.owned} из ${stats.total}${stats.owned === stats.total ? ' · коллекция собрана' : ''}`
            : 'В этом разделе пока нет материалов для коллекции.';
        filter.hidden = stats.total === 0;
        filter.setAttribute('aria-pressed', String(filterMissing));
        filter.textContent = filterMissing ? 'Показать все' : 'Только отсутствующие';
    };

    const renderEntry = (element) => {
        element.dataset.collectionReady = 'true';
        const item = readItem(element);
        const status = isItemOwned(item, collection, autoKeys);
        const widget = createEntryWidget(element);
        widget.replaceChildren();
        if (status.auto && !status.manual) {
            const badge = document.createElement('span');
            badge.className = 'collection-entry-badge';
            badge.textContent = 'Получено по истории откровений';
            widget.append(badge);
            return;
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `archive-button archive-button--quiet collection-entry-toggle${status.owned ? ' is-owned' : ''}`;
        button.setAttribute('aria-pressed', String(status.owned));
        button.textContent = status.owned ? 'Убрать отметку «Есть»' : 'Отметить как получено';
        button.addEventListener('click', () => {
            collection = toggleManualItem(readCollection(), item.type, item.slug, !status.owned);
            saveCollection(collection);
            refresh();
        }, {signal});
        widget.append(button);
    };

    function refresh() {
        collection = readCollection();
        autoKeys = historyOwnedKeys(readHistory(), localizedNames);
        const items = [...document.querySelectorAll('[data-collection-item]')].map(element => ({element, item: readItem(element)}));
        for (const {element, item} of items) {
            element.dataset.collectionReady = 'true';
            const status = isItemOwned(item, collection, autoKeys);
            const badge = createBadge(element);
            badge.textContent = status.owned ? (status.auto && !status.manual ? 'Есть · по истории' : 'Есть') : '';
            badge.hidden = !status.owned;
            element.classList.toggle('collection-owned', status.owned);
            element.classList.toggle('collection-hidden', collectionItemHidden(status.owned, filterMissing));
        }
        document.querySelectorAll('[data-collection-entry]').forEach(renderEntry);
        renderToolbar(items);
    }

    let scheduled = false;
    const scheduleRefresh = () => {
        if (scheduled || signal?.aborted) return;
        scheduled = true;
        queueMicrotask(() => {
            scheduled = false;
            if (!signal?.aborted) refresh();
        });
    };
    const observer = new MutationObserver(() => {
        if (document.querySelector('[data-collection-item]:not([data-collection-ready]), [data-collection-entry]:not([data-collection-ready])')) {
            scheduleRefresh();
        }
    });
    observer.observe(document.body, {childList: true, subtree: true});

    window.addEventListener('silverpass-preferences-synced', scheduleRefresh, {signal});
    window.addEventListener('silverpass-collection-changed', scheduleRefresh, {signal});
    window.addEventListener('tracker-history-synced', scheduleRefresh, {signal});
    window.addEventListener('storage', event => {
        if (event.key === null || event.key === COLLECTION_KEY || event.key === HISTORY_KEY) scheduleRefresh();
    }, {signal});
    signal?.addEventListener('abort', () => observer.disconnect(), {once: true});
    refresh();
}
