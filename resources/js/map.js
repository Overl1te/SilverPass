import {MAP_CHANGES_KEY, buildMapUrl, districtForMarker, isTrackableMapPoint, nearestMapRoute, mergeFound, normalizeMapChanges, parseFound, parseMapParams, parseMapFilterPreferences, parseProgress, progressStats, serializeProgress} from './map-data.js';
import '../css/map-enhancements.css';
import {mapCrystalTotals} from './map-reward-data';

export function initializeMap() {
const root = document.querySelector('#interactive-map');
if (root && !root.dataset.initialized) {
    root.dataset.initialized = 'true';
    const names = ['Омела','Ракушка','Электрическое ядро','Белый песок','Места сбора','Обычный','Праздничные сундуки','Потерянные посылки','Унции','Документы','Еда и предметы','Загадки','Почтовые ящики','Уличные слухи','Порча','Сильные противники','Очистка','Спасение заложников','Совместный патруль','Особое реагирование','Кошмары','Поручения','Точки перемещения','Входы в канализацию','Магазины','Торговые автоматы','Достопримечательности','Изысканный','Великолепный','Сейфы','Подъёмники','Перезапуск подъёмника','Контуры','Жидкое серебро','Ящики с предметами'];
    const keys = ['gold-mistletoe','can-conch','electrified-core','whitesand','material-site','chest-basic','festive-chest','lost-package','ounce','document','food','puzzle','postbox','streetside-gossip','boss','powerful-adversary','contamination-clearance','rescue-hostages','joint-patrol','special-response','collective-nightmares','commission','teleporter','sewer','shop','auto-vendor','landmark','chest-fine','chest-luxury','safe','liftway','restart-liftway','liftway-circuit','liquid-silver','ounce'];
    const chestCategories = new Set([5, 6, 27, 28]);
    const clusterType = category => chestCategories.has(category) ? 'chest' : category;
    const floors = [null,['sewer-central-toroid',1943.2,1960.1,1572.9,1572.9],['sewer-south-church',3873.5,2159,524.3,524.3],['sewer-north-church',4499.1,157.1,524.3,1572.9],['sewer-meadow',2095.8,492.7,1572.9,524.3]];
    const el = (name) => root.querySelector(`[data-map-${name}]`);
    const viewport = el('viewport'), stage = el('stage'), overlay = el('overlay'), markers = el('markers');
    const assets = root.dataset.assets;
    const maxScale = 8;
    const defaultMapZoom = 1.25;
    const tiles = document.createElement('div'); tiles.className = 'map-tiles';
    for (let col = 0; col < 6; col++) for (let row = 0; row < 4; row++) {
        const tile = document.createElement('img'); tile.src = `${assets}/tiles/${col}_${row}.webp`; tile.alt = ''; tile.draggable = false;
        tile.style.left = `${col * 1024}px`; tile.style.top = `${row * 1024}px`; tiles.append(tile);
    }
    stage.insertBefore(tiles, overlay);
    const shade = document.createElement('div'); shade.className = 'map-floor-shade'; shade.hidden = true;
    stage.insertBefore(shade, overlay);
    const districts = [
        ['Риверсайд', .6765, .1889], ['Бриджхед', .3346, .2681], ['Мэдоу', .4688, .2661],
        ['Северный церковный квартал', .8451, .2739], ['Феликс', .6459, .3482],
        ['Квартал филиала ЕДК', .4362, .4664], ['Модный квартал', .6081, .5387],
        ['Южный церковный квартал', .7175, .5797], ['Первая Корона', .3028, .6247],
        ['Центральный тороид', .4486, .6325], ['Дозорный квартал', .6003, .7409],
        ['Финансовый квартал', .4043, .7898],
    ];
    const districtLayer = document.createElement('div'); districtLayer.className = 'map-districts';
    for (const [name, px, py] of districts) {
        const label = document.createElement('span'); label.className = 'map-district'; label.textContent = name;
        label.style.left = `${px * 6144}px`; label.style.top = `${py * 4096}px`; districtLayer.append(label);
    }
    stage.insertBefore(districtLayer, markers);
    let metadata = {districts: [], markerDistricts: {}, catalysts: {}};
    let rewardData = null;
    let crystalRewardData = null;
    const rewardFormat = new Intl.NumberFormat('ru-RU');
    const publishedCatalysts = new Set(JSON.parse(root.dataset.catalysts || '[]'));
    const publishedEnemies = new Set(JSON.parse(root.dataset.enemies || '[]'));
    const districtSelect = el('district');
    let district = 'all';
    const districtKey = 'silverpass-map-district';
    let route = [];
    const districtOf = point => districtForMarker(point[0], metadata.markerDistricts, metadata.districts.length);
    const inDistrict = point => district === 'all' || districtOf(point) === district;
    const guideByMarker = {
        '5000025200101': 'kamennyy-put-silver-palace-vse-sunduki',
        '5000025200201': 'zhivotvoryashchie-iskry-silver-palace-vse-sunduki',
        '5000025200301': 'progulka-sredi-oblakov-silver-palace-vse-sunduki',
        '5000025200401': 'luch-sveta-vo-tme-silver-palace-golovolomki',
        '5000025200501': 'ostorozhnyy-shag-silver-palace-vse-sunduki',
        '5000025200601': 'ozhivshee-proshloe-silver-palace-statui-sunduki',
    };
    let selectedFloor = 0;
    let selectedSubfloor = 1;
    const groupToggle = el('group');
    const groupingKey = 'silverpass-map-group-markers';
    try { groupToggle.checked = localStorage.getItem(groupingKey) !== 'false'; } catch {}
    let found; try { found = new Set(parseFound(localStorage.getItem('silverpass-map-found') || '[]')); } catch { found = new Set(); }
    let persistedFound = new Set(found);
    let mapChanges = readMapChanges();
    let knownIds = new Set();
    let currentMarker = null;
    const filterPreferencesKey = 'silverpass-map-filter-preferences';
    const defaultCategories = [5, 22, 26, 27, 28, 29];
    let storedFilters = null;
    try { storedFilters = localStorage.getItem(filterPreferencesKey); } catch {}
    const filterPreferences = parseMapFilterPreferences(storedFilters, defaultCategories, names.length);
    el('hide-found').checked = filterPreferences.hideFound;
    let active = new Set(filterPreferences.categories), data, scale = 1, x = 0, y = 0, drag;
    function persistFilterPreferences() {
        try {
            localStorage.setItem(filterPreferencesKey, JSON.stringify({
                categories: [...active],
                hideFound: el('hide-found').checked,
            }));
        } catch {}
    }
    function readMapChanges() {
        try { return normalizeMapChanges(JSON.parse(localStorage.getItem(MAP_CHANGES_KEY) || '{}')); } catch { return {}; }
    }
    function persistFound(notify = true, trackChanges = true) {
        if (trackChanges) {
            const at = Date.now();
            for (const id of found) if (!persistedFound.has(id)) mapChanges[id] = {found: true, at};
            for (const id of persistedFound) if (!found.has(id)) mapChanges[id] = {found: false, at};
        }
        persistedFound = new Set(found);
        try {
            localStorage.setItem('silverpass-map-found', JSON.stringify([...found]));
            if (trackChanges) localStorage.setItem(MAP_CHANGES_KEY, JSON.stringify(mapChanges));
        } catch {}
        if (notify) window.dispatchEvent(new Event('silverpass-preferences-changed'));
    }
    function reloadFoundFromStorage() {
        try { found = new Set(parseFound(localStorage.getItem('silverpass-map-found') || '[]')); } catch { found = new Set(); }
        persistedFound = new Set(found);
        mapChanges = readMapChanges();
    }
    function setProgressStatus(text) {
        const node = el('progress-status');
        if (node) node.textContent = text;
    }
    function updateDistrictProgress() {
        if (!metadata.districts.length || !data) return;
        const totals = new Map();
        const seen = new Set();
        for (const point of data.floors.flat()) {
            if (!isTrackableMapPoint(point) || seen.has(point[0])) continue;
            seen.add(point[0]);
            const key = districtOf(point);
            const entry = totals.get(key) || {total: 0, found: 0};
            entry.total++;
            if (found.has(point[0])) entry.found++;
            totals.set(key, entry);
        }
        for (const option of districtSelect.options) {
            if (option.value === 'all') continue;
            const entry = totals.get(option.value) || {total: 0, found: 0};
            const name = option.value === 'unknown' ? 'Квартал не указан' : metadata.districts[Number(option.value)];
            option.textContent = `${name} · ${entry.found}/${entry.total}`;
        }
        const entry = totals.get(district);
        const unknown = totals.get('unknown')?.total || 0;
        el('district-progress').textContent = entry ? `Найдено ${entry.found} из ${entry.total} меток квартала` : `Квартал известен у ${seen.size - unknown} из ${seen.size} меток`;
    }
    function updateRoute() {
        const list = el('route-list');
        list.replaceChildren();
        for (const point of route) {
            const li = document.createElement('li');
            const button = document.createElement('button'); button.type = 'button';
            const done = found.has(String(point[0]));
            button.textContent = `${done ? '✓ ' : ''}${point[4] || names[point[1]]}`;
            button.classList.toggle('is-found', done);
            button.addEventListener('click', () => { openMarkerById(String(point[0])); if (mobilePanel.matches) setPanelOpen(false); });
            li.append(button); list.append(li);
        }
        el('route-clear').hidden = !route.length;
        el('route-status').textContent = route.length ? `Отмечено ${route.filter(p => found.has(String(p[0]))).length} из ${route.length}` : '';
    }
    function updateProgress() {
        const stats = progressStats(found, knownIds);
        const progress = el('progress');
        if (progress) progress.textContent = stats.total ? `Найдено ${stats.found} из ${stats.total} (${stats.percent}%)` : 'Прогресс пока недоступен';
        const bar = el('progress-bar');
        if (bar) bar.style.width = `${stats.percent}%`;
        if (rewardData) {
            const totals = mapCrystalTotals(crystalRewardData, found, knownIds);
            el('crystal-progress').hidden = false;
            el('crystal-progress').textContent = `По сверенным меткам: ${rewardFormat.format(totals.remaining)} из ${rewardFormat.format(totals.total)} кристаллов ещё не отмечены`;
        }
        updateDistrictProgress();
        updateRoute();
        return stats;
    }
    function updateUrl({level = selectedFloor, floor = selectedFloor === 1 ? selectedSubfloor : null, marker = currentMarker, category = undefined} = {}) {
        try { history.replaceState(null, '', buildMapUrl(location.href, {level, floor, marker, category})); } catch {}
    }
    function hideDetail() {
        detail.hidden = true;
        if (currentMarker !== null) {
            currentMarker = null;
            updateUrl({level: selectedFloor, floor: selectedFloor === 1 ? selectedSubfloor : null, marker: null});
        }
    }
    async function copyText(text) {
        try { await navigator.clipboard.writeText(text); return true; } catch {}
        const area = document.createElement('textarea');
        area.value = text; area.readOnly = true; area.style.position = 'fixed'; area.style.opacity = '0';
        document.body.append(area); area.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch {}
        area.remove();
        return ok;
    }
    el('base').src = `${assets}/overview.webp`;
    let viewportWidth = viewport.clientWidth;
    const resizeObserver = new ResizeObserver(() => {
        if (!root.isConnected) { resizeObserver.disconnect(); return; }
        const width = viewport.clientWidth;
        if (width && viewportWidth && width !== viewportWidth) { x += (width - viewportWidth) / 2; transform(); }
        viewportWidth = width;
    });
    resizeObserver.observe(viewport);

    const transform = () => { stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`; stage.style.setProperty("--marker-scale", 1 / scale); stage.classList.toggle('map-show-landmark-names', scale >= .35); tiles.hidden = scale < .2; };
    const reset = (initial = false) => {
        const area = floors[selectedFloor] || [null, 0, 0, 6144, 4096];
        const padding = selectedFloor ? 1.35 : 1;
        scale = Math.min(maxScale, Math.min(viewport.clientWidth / (area[3] * padding), viewport.clientHeight / (area[4] * padding)) * defaultMapZoom);
        if (initial && !selectedFloor && matchMedia("(max-width: 800px)").matches) {
            scale = Math.min(maxScale, Math.max(viewport.clientWidth / area[3], viewport.clientHeight / area[4]));
        }
        x = (viewport.clientWidth - area[3] * scale) / 2 - area[1] * scale;
        y = (viewport.clientHeight - area[4] * scale) / 2 - area[2] * scale;
        transform(); if (data) render();
    };
    const panel = root.querySelector('#map-filter-panel');
    const panelToggle = el('panel-toggle');
    const panelBackdrop = el('panel-backdrop');
    const mobilePanel = matchMedia('(max-width: 800px)');
    let panelOpen = !mobilePanel.matches;
    const applyPanelState = ({ focusToggle = false } = {}) => {
        panel.classList.toggle('is-open', panelOpen);
        panelBackdrop?.classList.toggle('is-open', panelOpen);
        if (mobilePanel.matches) panel.hidden = false;
        else panel.hidden = !panelOpen;
        panelToggle.setAttribute('aria-expanded', String(panelOpen));
        panelToggle.classList.toggle('is-open', panelOpen);
        if (focusToggle && !panelOpen) panelToggle.focus();
    };
    const setPanelOpen = (open, options) => {
        panelOpen = open;
        applyPanelState(options);
    };
    panelToggle.addEventListener('click', () => setPanelOpen(!panelOpen));
    el('panel-close').addEventListener('click', () => setPanelOpen(false, { focusToggle: true }));
    panelBackdrop?.addEventListener('click', () => setPanelOpen(false, { focusToggle: true }));
    document.addEventListener('keydown', (event) => {
        if (!root.isConnected || !mobilePanel.matches || !panelOpen || event.key !== 'Escape') return;
        setPanelOpen(false, { focusToggle: true });
    });
    mobilePanel.addEventListener('change', () => {
        if (!root.isConnected) return;
        panelOpen = !mobilePanel.matches;
        applyPanelState();
    });
    applyPanelState();
    const detail = el('detail');
    function openMenu(button, points) {
        detail.hidden = false;
        detail.replaceChildren();
        const heading = document.createElement('div'); heading.className = 'map-detail-heading';
        const category = document.createElement('span'); category.textContent = points.length === 1 ? names[points[0][1]] : `Метки рядом · ${points.length}`;
        const actions = document.createElement('div'); actions.className = 'map-detail-heading-actions';
        const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'map-detail-copy'; copy.textContent = 'Ссылка'; copy.setAttribute('aria-label', 'Скопировать ссылку на метку');
        copy.onclick = async () => {
            const ok = await copyText(location.href);
            copy.textContent = ok ? 'Скопировано' : 'Не удалось';
            setTimeout(() => { copy.textContent = 'Ссылка'; }, 2000);
        };
        const close = document.createElement('button'); close.type = 'button'; close.className = 'map-detail-close'; close.textContent = '×'; close.setAttribute('aria-label', 'Закрыть'); close.onclick = () => { hideDetail(); };
        actions.append(copy, close);
        heading.append(category, actions); detail.append(heading);
        const list = document.createElement('div'); list.className = 'map-detail-list';
        for (const [id, type, px, py, title] of points) {
            const item = document.createElement('div'); item.className = 'map-detail-item';
            const identity = document.createElement('div'); identity.className = 'map-detail-identity';
            const icon = document.createElement('img'); icon.src = `${assets}/icons/${keys[type]}.webp`; icon.alt = '';
            const text = document.createElement('div'); const label = document.createElement('strong'); label.textContent = title || names[type];
            const trackable = isTrackableMapPoint([id,type]);
            const status = document.createElement('small'); status.textContent = trackable ? (found.has(id) ? 'Найдено' : 'Не найдено') : 'Навигационный ориентир'; text.append(label, status); identity.append(icon, text);
            const toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'map-detail-action'; toggle.textContent = found.has(id) ? 'Вернуть на карту' : 'Отметить найденным';
            toggle.onclick = () => { found.has(id) ? found.delete(id) : found.add(id); persistFound(); hideDetail(); render(); };
            item.append(identity);
            if (trackable) item.append(toggle);
            else { const info = document.createElement('p'); info.className = 'map-detail-travel'; info.textContent = 'Подъёмник: подъедьте верхом к входу, чтобы подняться в воздух. Это ориентир, не находка.'; item.append(info); }
            const transportNote = type === 31 ? 'Для перезапуска подъемника требуется 5 000 старинных монет.'
                : type === 32 ? 'Для открытия контура требуется 60% прогресса исследования. Проверьте условие в игре.'
                : type === 33 ? 'Возобновляемый ресурс. Отметка нужна для личного маршрута, не для одноразовой награды.'
                : null;
            if (transportNote) { const note = document.createElement('p'); note.className = 'map-detail-travel'; note.textContent = transportNote; item.append(note); }
            const districtName = metadata.districts[Number(districtOf([id]))];
            if (districtName) { const place = document.createElement('small'); place.className = 'map-detail-travel'; place.textContent = districtName; item.append(place); }
            const pointKind = rewardData?.kinds?.[rewardData?.markers?.[id]?.kind];
            if (pointKind?.gives?.length) {
                const box = document.createElement('div'); box.className = 'map-point-rewards';
                const title = document.createElement('strong'); title.textContent = `Награда: ${pointKind.name}`; box.append(title);
                const list = document.createElement('ul');
                for (const [itemId, amount] of pointKind.gives) {
                    if (String(itemId).startsWith('215010')) continue; // Catalyst shown separately with link.
                    const name = rewardData.items[itemId];
                    if (!name) continue;
                    const li = document.createElement('li'); li.textContent = `${name} ×${rewardFormat.format(amount)}`; list.append(li);
                }
                box.append(list); item.append(box);
            }
            const reward = metadata.catalysts[id];
            if (reward) {
                const row = document.createElement('div'); row.className = 'map-detail-reward'; row.textContent = 'Награда за противника: ';
                if (publishedCatalysts.has(reward.slug)) {
                    const link = document.createElement('a'); link.href = `/library/catalyst/${reward.slug}`; link.textContent = reward.name; row.append(link);
                } else row.append(reward.name);
                item.append(row);
            }
            const bossDetail = metadata.bossDetails?.[id];
            if (bossDetail?.enemySlug && publishedEnemies.has(bossDetail.enemySlug)) { const link = document.createElement('a'); link.className = 'map-detail-guide'; link.href = `/library/enemy/${bossDetail.enemySlug}`; link.textContent = 'Противник в базе'; item.append(link); }
            const guideSlug = bossDetail?.guide || guideByMarker[id] || (type === 29 ? 'vse-kody-ot-seyfov-v-silver-palace' : type === 15 ? 'groznye-protivniki-silver-palace-vse-12' : null);
            if (bossDetail && /^\/editor-media\/\d+$/.test(bossDetail.image)) {
                const figure = document.createElement('figure'); figure.className = 'map-detail-photo';
                const photo = document.createElement('img'); photo.src = bossDetail.image; photo.alt = bossDetail.alt || title || names[type]; photo.loading = 'lazy'; photo.decoding = 'async';
                const caption = document.createElement('figcaption'); caption.textContent = bossDetail.imageKind === 'location' ? 'Ориентир в игре' : 'Внешний вид противника';
                photo.addEventListener('error', () => figure.remove(), {once: true});
                figure.append(photo, caption); item.append(figure);
            }
            if (guideSlug) { const link = document.createElement('a'); link.className = 'map-detail-guide'; link.href = `/library/guide/${guideSlug}`; link.textContent = 'Открыть прохождение'; item.append(link); }
            if (selectedFloor === 1) { const note = document.createElement('small'); note.className = 'map-floor-note'; note.textContent = 'Этаж этой метки не указан'; item.append(note); }
            if (points.length === 1 && type !== 22) {
                const nearest = data.floors[0].filter(point => point[1] === 22).reduce((best, point) => {
                    const distance = Math.hypot((point[2] - px) * 6144, (point[3] - py) * 4096) * .390625;
                    return !best || distance < best.distance ? { distance } : best;
                }, null);
                if (nearest) { const travel = document.createElement('div'); travel.className = 'map-detail-travel'; travel.textContent = `Ближайшая точка перемещения · ${Math.round(nearest.distance)} м по прямой`; item.append(travel); }
            }
            list.append(item);
        }
        detail.append(list);
        if (button) {
            const bounds = viewport.getBoundingClientRect(), point = button.getBoundingClientRect();
            const left = Math.max(8, Math.min(bounds.width - detail.offsetWidth - 8, point.left - bounds.left + point.width + 10));
            const top = Math.max(8, Math.min(bounds.height - detail.offsetHeight - 8, point.top - bounds.top));
            detail.style.left = `${left}px`; detail.style.top = `${top}px`;
        } else {
            detail.style.left = '12px'; detail.style.top = '12px';
        }
    }
    let expandedGroupKey = null;
    function render() {
        if (!data) return;
        const floor = selectedFloor, list = floor === 0 ? data.floors.flat() : data.floors[floor];
        const info = floors[floor]; overlay.hidden = !info; shade.hidden = !info;
        districtLayer.hidden = floor !== 0;
        if (info) { const imageName = floor === 1 ? `sewer-toroid-level-${selectedSubfloor}` : info[0]; const imageUrl = `${assets}/${imageName}.webp`; if (overlay.getAttribute('src') !== imageUrl) { overlay.style.visibility = 'hidden'; overlay.onload = () => { overlay.style.visibility = 'visible'; }; overlay.src = imageUrl; } Object.assign(overlay.style, {left:`${info[1]}px`,top:`${info[2]}px`,width:`${info[3]}px`,height:`${info[4]}px`}); }
        const visible = list.filter(point => inDistrict(point) && active.has(point[1]) && !(el('hide-found').checked && found.has(point[0])));
        // Build clusters in screen space so their apparent size stays stable while zooming.
        const groups = [], cells = new Map(), radius = 24 / scale;
        for (const point of visible) {
            const mx = point[2] * 6144, my = point[3] * 4096;
            if (!groupToggle.checked) {
                groups.push({ x: mx, y: my, points: [point] });
                continue;
            }
            const cx = Math.floor(mx / radius), cy = Math.floor(my / radius);
            let group = null;
            for (let dx = -1; dx <= 1 && !group; dx++) for (let dy = -1; dy <= 1 && !group; dy++) {
                for (const candidate of cells.get(`${cx + dx},${cy + dy}`) || []) {
                    const sameType = clusterType(candidate.points[0][1]) === clusterType(point[1]);
                    if (sameType && (scale >= 2 ? candidate.x === mx && candidate.y === my : Math.hypot(candidate.x - mx, candidate.y - my) < radius)) { group = candidate; break; }
                }
            }
            if (group) group.points.push(point);
            else { group = { x: mx, y: my, points: [point] }; groups.push(group); const key = `${cx},${cy}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(group); }
        }
        const undergroundFloors = new Map();
        data.floors.slice(1).forEach((points, index) => points.forEach(point => undergroundFloors.set(point[0], index + 1)));
        const groupKey = group => group.points.map(point => point[0]).sort((a, b) => a - b).join(',');
        const displayGroups = groups.flatMap(group => {
            const expandOnZoom = scale >= 2 && group.points.length <= 12;
            if (group.points.length === 1 || (!expandOnZoom && scale < maxScale && groupKey(group) !== expandedGroupKey)) return [group];
            const radius = Math.max(20, group.points.length * 34 / (2 * Math.PI)) / scale;
            return group.points.map((point, index) => {
                const angle = 2 * Math.PI * index / group.points.length - Math.PI / 2;
                return { x: group.x + Math.cos(angle) * radius, y: group.y + Math.sin(angle) * radius, points: [point] };
            });
        });
        const fragment = document.createDocumentFragment();
        for (const group of displayGroups) {
            const [id, category,, , title] = group.points[0], button = document.createElement('button');
            button.type = 'button'; button.className = `map-marker${group.points.length > 1 ? ' map-cluster' : ''}${group.points.length === 1 && chestCategories.has(category) ? ' map-marker--chest' : ''}${group.points.length === 1 && category === 26 ? ' map-marker--landmark' : ''}${group.points.length === 1 && found.has(id) ? ' is-found' : ''}`;
            button.style.left = `${group.x}px`; button.style.top = `${group.y}px`;
            button.title = group.points.length > 1 ? `Метки рядом: ${group.points.length}` : `${title || names[category]}${undergroundFloors.has(id) ? ' · Под землёй' : ''}`; button.setAttribute('aria-label', button.title);
            if (group.points.length > 1) {
                const count = document.createElement('span'); count.textContent = group.points.length; button.append(count);
                button.addEventListener('click', () => {
                    if (group.points.length <= 12) {
                        expandedGroupKey = groupKey(group);
                        hideDetail();
                        render();
                        return;
                    }
                    expandedGroupKey = null;
                    const rect = viewport.getBoundingClientRect(), next = Math.min(maxScale, scale * 2);
                    x = rect.width / 2 - group.x * next; y = rect.height / 2 - group.y * next; scale = next; hideDetail(); transform(); render();
                });
            } else {
                const image = document.createElement('img'); image.src = `${assets}/icons/${keys[category]}.webp`; image.alt = ''; image.draggable = false; button.append(image);
                if (category === 26 && title) { const label = document.createElement('span'); label.className = 'map-landmark-name'; label.textContent = title; button.append(label); }
                if (undergroundFloors.has(id)) { const badge = document.createElement('span'); badge.className = 'map-marker-underground'; badge.setAttribute('aria-hidden', 'true'); badge.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 9 10-6 10 6-10 6L2 9Z"/><path d="m2 14 10 6 10-6"/></svg>'; button.append(badge); }
                button.addEventListener('click', () => {
                    if (selectedFloor === 0 && undergroundFloors.has(id)) {
                        selectFloor(undergroundFloors.get(id));
                        return;
                    }
                    currentMarker = String(id);
                    updateUrl({level: selectedFloor, floor: selectedFloor === 1 ? selectedSubfloor : null, marker: currentMarker});
                    openMenu(button, group.points);
                });
            }
            fragment.append(button);
        }
        markers.replaceChildren(fragment);
        const progress = updateProgress();
        el('count').textContent = `Показано: ${visible.length} · найдено: ${progress.found} из ${progress.total} (${progress.percent}%)`;
    }
    const categoryGroups = [
        { name: 'Места', categories: [22, 23, 24, 25, 26] },
        { name: 'Подъёмники и контуры', categories: [30, 31, 32] },
        { name: 'Сундуки', categories: [5, 27, 28] },
        { name: 'Сокровища и находки', categories: [6, 7, 8, 9, 10, 11, 29, 34] },
        { name: 'Материалы', categories: [0, 1, 2, 3, 4, 33] },
        { name: 'Почта и слухи', categories: [12, 13] },
        { name: 'Сражения', categories: [14, 15, 16, 17, 18, 19, 20] },
        { name: 'Поручения', categories: [21] },
    ];
    const categoryInputs = new Map();
    function syncFilters() {
        categoryInputs.forEach((input, i) => { input.checked = active.has(i); });
        el('all').textContent = active.size ? 'Скрыть все' : 'Показать все';
        el('filter-total').textContent = `${active.size} / ${names.length}`;
    }
    function updateFilters() { syncFilters(); persistFilterPreferences(); hideDetail(); updateUrl({category: null}); render(); }
    function createFilters() {
        for (const group of categoryGroups) {
            const section = document.createElement('section'); section.className = 'map-category-group';
            const header = document.createElement('div'); header.className = 'map-category-header';
            const heading = document.createElement('h3'); heading.textContent = group.name;
            const actions = document.createElement('div'); actions.className = 'map-category-actions';
            const select = document.createElement('button'); select.type = 'button'; select.textContent = 'Все'; select.setAttribute('aria-label', `Показать все: ${group.name}`);
            select.onclick = () => { group.categories.forEach(i => active.add(i)); updateFilters(); };
            const clear = document.createElement('button'); clear.type = 'button'; clear.textContent = 'Скрыть'; clear.setAttribute('aria-label', `Скрыть все: ${group.name}`);
            clear.onclick = () => { group.categories.forEach(i => active.delete(i)); updateFilters(); };
            actions.append(select, clear); header.append(heading, actions);
            const grid = document.createElement('div'); grid.className = 'map-category-grid';
            for (const i of group.categories) {
                const label = document.createElement('label'); label.className = 'map-category-card'; label.dataset.name = names[i].toLocaleLowerCase('ru').replace(/ё/g, 'е');
                const input = document.createElement('input'); input.type = 'checkbox'; input.checked = active.has(i); categoryInputs.set(i, input);
                input.onchange = () => { input.checked ? active.add(i) : active.delete(i); updateFilters(); };
                const icon = document.createElement('img'); icon.src = `${assets}/icons/${keys[i]}.webp`; icon.alt = '';
                const name = document.createElement('span'); name.className = 'map-category-name'; name.textContent = names[i];
                const count = document.createElement('span'); count.className = 'map-category-count'; count.textContent = data.floors.reduce((n, floor) => n + floor.filter(point => point[1] === i).length, 0);
                label.append(input, icon, name, count); grid.append(label);
            }
            section.append(header, grid); el('categories').append(section);
        }
        syncFilters();
    }
    function reconcileUndergroundDuplicates(mapData) {
        const surface = mapData.floors[0];
        const matchedSurfaceIds = new Set();
        for (const floor of mapData.floors.slice(1)) {
            for (const point of floor) {
                if (![5, 27, 28].includes(point[1])) continue;
                let closest = null, closestDistance = .25;
                for (const candidate of surface) {
                    if (![5, 27, 28].includes(candidate[1]) || candidate[1] !== point[1] || matchedSurfaceIds.has(candidate[0]) || (candidate[4] || '') !== (point[4] || '')) continue;
                    const distance = Math.hypot((candidate[2] - point[2]) * 6144, (candidate[3] - point[3]) * 4096);
                    if (distance < closestDistance) { closest = candidate; closestDistance = distance; }
                }
                if (!closest) continue;
                matchedSurfaceIds.add(closest[0]);
                if (found.has(point[0])) found.add(closest[0]);
                found.delete(point[0]);
                point[0] = closest[0];
            }
        }
        mapData.floors[0] = surface.filter(point => !matchedSurfaceIds.has(point[0]));
        persistFound(false, false);
        return mapData;
    }
    Promise.all([
        fetch(`${assets}/city.json`).then(response => { if (!response.ok) throw new Error(); return response.json(); }),
        fetch(`${assets}/details.json`).then(response => response.ok ? response.json() : null).catch(() => null),
        fetch(`${assets}/rewards.json`).then(response => response.ok ? response.json() : null).catch(() => null),
    ]).then(([json, details, rewards]) => {
        rewardData = rewards;
        if (rewards) {
            const crystalKinds = Object.fromEntries(Object.entries(rewards.kinds || {}).filter(([, kind]) =>
                kind.gives?.some(([id, amount]) => String(id) === '770002' && amount > 0)));
            crystalRewardData = {
                kinds: crystalKinds,
                markers: Object.fromEntries(Object.entries(rewards.markers || {}).filter(([, marker]) => Object.hasOwn(crystalKinds, marker.kind))),
            };
        }
        if (details && Array.isArray(details.districts) && details.markerDistricts && details.catalysts) {
            metadata = details;
            for (const [i, name] of metadata.districts.entries()) districtSelect.add(new Option(name, String(i)));
            districtSelect.add(new Option('Квартал не указан', 'unknown'));
            try {
                const saved = localStorage.getItem(districtKey);
                if ([...districtSelect.options].some(option => option.value === saved)) district = saved;
            } catch {}
            districtSelect.value = district;
            el('district-panel').hidden = false;
        }
        // The game dataset uses numeric IDs; progress backups and storage use strings.
        for (const floor of json.floors) {
            for (const point of floor) point[0] = String(point[0]);
        }
        data = reconcileUndergroundDuplicates(json);
        knownIds = new Set(data.floors.flat().filter(isTrackableMapPoint).map(point => point[0]));
        found = new Set([...found].filter(id => knownIds.has(id)));
        createFilters();
        reset(true);
        applyDeepLink();
        updateProgress();
    }).catch(() => { el('count').textContent = 'Не удалось загрузить данные карты'; });
    const levelMenu = el('level-menu');
    const wideLevelMenu = matchMedia('(min-width: 1101px)');
    levelMenu.open = wideLevelMenu.matches;
    wideLevelMenu.addEventListener('change', () => {
        if (root.isConnected) levelMenu.open = wideLevelMenu.matches;
    });
    function selectFloor(floor, {updateLink = true, subfloor = selectedSubfloor, fromMenu = false} = {}) {
        const changedLevel = floor !== selectedFloor;
        expandedGroupKey = null;
        selectedFloor = floor;
        if (floor === 1) selectedSubfloor = subfloor;
        el('floor-controls').hidden = floor !== 1;
        const options = root.querySelectorAll('[data-map-level]');
        const selected = [...options].find(option => Number(option.dataset.mapLevel) === floor);
        options.forEach(option => option.setAttribute('aria-pressed', String(option === selected)));
        root.querySelectorAll('[data-map-subfloor]').forEach(option => option.setAttribute('aria-pressed', String(floor === 1 && Number(option.dataset.mapSubfloor) === selectedSubfloor)));
        el('level-name').textContent = floor === 1 ? `Тороид · этаж ${selectedSubfloor}` : selected.textContent;
        if (fromMenu && !wideLevelMenu.matches) {
            levelMenu.open = false;
            levelMenu.querySelector('summary').focus();
        }
        hideDetail();
        if (data) {
            if (changedLevel) reset();
            else render();
        }
        if (updateLink) updateUrl({level: floor, floor: floor === 1 ? selectedSubfloor : null, marker: null});
    }
    for (const button of root.querySelectorAll('[data-map-level]')) {
        button.addEventListener('click', () => selectFloor(Number(button.dataset.mapLevel), {fromMenu: true}));
    }
    function findPoint(id) {
        if (!data) return null;
        for (let floor = 0; floor < data.floors.length; floor++) {
            const point = data.floors[floor].find(item => String(item[0]) === String(id));
            if (point) return {point, floor};
        }
        return null;
    }
    function centerOnPoint(px, py) {
        const rect = viewport.getBoundingClientRect();
        x = rect.width / 2 - px * 6144 * scale;
        y = rect.height / 2 - py * 4096 * scale;
        transform();
    }
    function openMarkerById(id) {
        const match = findPoint(id);
        if (!match) return false;
        if (selectedFloor !== match.floor) selectFloor(match.floor, {updateLink: false});
        if (!inDistrict(match.point)) {
            district = 'all'; districtSelect.value = district;
            try { localStorage.setItem(districtKey, district); } catch {}
        }
        centerOnPoint(match.point[2], match.point[3]);
        currentMarker = String(match.point[0]);
        render();
        updateUrl({level: selectedFloor, floor: selectedFloor === 1 ? selectedSubfloor : null, marker: currentMarker});
        openMenu(null, [match.point]);
        return true;
    }
    function applyDeepLink() {
        const params = parseMapParams(location.search);
        if (params.category !== undefined && params.category < names.length) {
            active = new Set([params.category]);
            district = 'all'; districtSelect.value = 'all';
            syncFilters(); render(); // Deep links never overwrite the saved filters.
        }
        if (params.level !== null && data && params.level < data.floors.length) {
            selectFloor(params.level, {updateLink: false, subfloor: params.floor ?? selectedSubfloor});
        }
        if (params.marker) openMarkerById(params.marker);
        else updateUrl({level: selectedFloor, floor: selectedFloor === 1 ? selectedSubfloor : null, marker: null});
    }
    function zoomBy(factor) {
        const rect = viewport.getBoundingClientRect();
        const cx = rect.width / 2, cy = rect.height / 2;
        const minScale = Math.min(viewport.clientWidth / 6144, viewport.clientHeight / 4096);
        const next = Math.max(minScale, Math.min(maxScale, scale * factor));
        x = cx - (cx - x) * next / scale;
        y = cy - (cy - y) * next / scale;
        scale = next;
        hideDetail();
        transform(); render();
    }
    root.querySelectorAll('[data-map-subfloor]').forEach(button => button.addEventListener('click', () => {
        selectFloor(1, {subfloor: Number(button.dataset.mapSubfloor), fromMenu: true});
    }));
    root.addEventListener('pointerdown', event => { if (!wideLevelMenu.matches && !levelMenu.contains(event.target)) levelMenu.open = false; });
    levelMenu.addEventListener('keydown', event => { if (event.key === 'Escape') { levelMenu.open = false; levelMenu.querySelector('summary').focus(); } });
    groupToggle.addEventListener('change', () => {
        try { localStorage.setItem(groupingKey, String(groupToggle.checked)); } catch {}
        expandedGroupKey = null;
        hideDetail();
        render();
    });
    el('hide-found').onchange = () => { persistFilterPreferences(); hideDetail(); render(); }; el('reset').onclick = () => { hideDetail(); reset(); };
    root.querySelectorAll('[data-map-zoom]').forEach(button => button.addEventListener('click', () => zoomBy(button.dataset.mapZoom === 'in' ? 1.25 : 0.8)));
    root.querySelector('[data-map-export]')?.addEventListener('click', () => {
        const blob = new Blob([serializeProgress([...found])], {type: 'application/json'});
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url; link.download = 'silverpass-map-progress.json';
        document.body.append(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setProgressStatus(`Экспортировано меток: ${found.size}.`);
    });
    const importInput = root.querySelector('[data-map-import]');
    root.querySelector('[data-map-import-trigger]')?.addEventListener('click', () => importInput?.click());
    importInput?.addEventListener('change', async () => {
        const file = importInput.files?.[0];
        importInput.value = '';
        if (!file) return;
        if (file.size > 250000) { setProgressStatus('Файл слишком большой для импорта прогресса.'); return; }
        let text = '';
        try { text = await file.text(); } catch { setProgressStatus('Не удалось прочитать файл прогресса.'); return; }
        const parsed = parseProgress(text, knownIds);
        if (!parsed.ok) { setProgressStatus('Не удалось прочитать файл прогресса. Выберите JSON, экспортированный из SilverPass.'); return; }
        const merged = mergeFound([...found], parsed.found);
        const added = merged.length - found.size;
        found = new Set(merged);
        persistFound();
        hideDetail();
        render();
        updateProgress();
        setProgressStatus(`Импорт завершён: добавлено меток — ${added}${parsed.ignored ? `, пропущено — ${parsed.ignored}` : ''}.`);
    });
    root.querySelector('[data-map-clear]')?.addEventListener('click', () => {
        if (!found.size) { setProgressStatus('Отмеченных меток пока нет.'); return; }
        if (!window.confirm('Сбросить все отметки найденных меток?')) return;
        found = new Set();
        persistFound();
        hideDetail();
        render();
        updateProgress();
        setProgressStatus('Отметки найденных меток сброшены.');
    });
    const refreshFromStorage = () => { reloadFoundFromStorage(); if (!data) return; found = new Set([...found].filter(id => knownIds.has(id))); hideDetail(); render(); updateProgress(); };
    window.addEventListener('silverpass-preferences-synced', refreshFromStorage);
    window.addEventListener('storage', event => {
        if (event.key === 'silverpass-map-found' || event.key === 'silverpass-map-changes' || event.key === null) refreshFromStorage();
    });
    districtSelect.addEventListener('change', () => {
        district = districtSelect.value;
        try { localStorage.setItem(districtKey, district); } catch {}
        route = []; hideDetail(); render();
    });
    el('route-build').addEventListener('click', () => {
        if (!data) return;
        const rect = viewport.getBoundingClientRect();
        const start = [(rect.width / 2 - x) / scale / 6144, (rect.height / 2 - y) / scale / 4096];
        route = nearestMapRoute(data.floors[selectedFloor].filter(point => inDistrict(point) && active.has(point[1])), start, found);
        updateRoute();
        if (!route.length) el('route-status').textContent = 'Нет ненайденных меток выбранных категорий.';
    });
    el('route-clear').addEventListener('click', () => { route = []; updateRoute(); });
    el('search').oninput = e => {
        const query = e.target.value.trim().toLocaleLowerCase('ru').replace(/ё/g, 'е');
        for (const section of el('categories').querySelectorAll(':scope > .map-category-group')) {
            let matched = false;
            for (const card of section.querySelectorAll('.map-category-card')) { card.hidden = !card.dataset.name.includes(query); matched ||= !card.hidden; }
            section.hidden = !matched;
        }
    };
    el('all').onclick = () => { active = new Set(active.size ? [] : names.map((_, i) => i)); updateFilters(); };
    viewport.addEventListener('wheel', e => { e.preventDefault(); expandedGroupKey = null; hideDetail(); const rect = viewport.getBoundingClientRect(), px = e.clientX - rect.left, py = e.clientY - rect.top, next = Math.max(Math.min(viewport.clientWidth / 6144, viewport.clientHeight / 4096), Math.min(maxScale, scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2))); x = px - (px - x) * next / scale; y = py - (py - y) * next / scale; scale = next; transform(); render(); }, {passive:false});
    let pinch = null;
    viewport.addEventListener('touchstart', event => {
        if (event.touches.length !== 2) return;
        const [a, b] = event.touches, rect = viewport.getBoundingClientRect();
        pinch = { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), scale, x, y, cx: (a.clientX + b.clientX) / 2 - rect.left, cy: (a.clientY + b.clientY) / 2 - rect.top };
        drag = null;
        hideDetail();
    }, { passive: true });
    viewport.addEventListener('touchmove', event => {
        if (!pinch || event.touches.length !== 2) return;
        event.preventDefault();
        const [a, b] = event.touches, rect = viewport.getBoundingClientRect();
        const cx = (a.clientX + b.clientX) / 2 - rect.left, cy = (a.clientY + b.clientY) / 2 - rect.top;
        const next = Math.max(Math.min(viewport.clientWidth / 6144, viewport.clientHeight / 4096), Math.min(maxScale, pinch.scale * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.distance));
        x = cx - (pinch.cx - pinch.x) * next / pinch.scale;
        y = cy - (pinch.cy - pinch.y) * next / pinch.scale;
        scale = next; transform();
    }, { passive: false });
    const endPinch = () => {
        if (!pinch) return;
        pinch = null;
        suppressMarkerClick = true;
        render();
    };
    viewport.addEventListener('touchend', endPinch);
    viewport.addEventListener('touchcancel', endPinch);
    let suppressMarkerClick = false;
    viewport.addEventListener('dragstart', event => event.preventDefault());
    viewport.addEventListener('click', event => {
        if (suppressMarkerClick) { event.preventDefault(); event.stopPropagation(); suppressMarkerClick = false; }
    }, true);
    viewport.addEventListener('pointerdown', event => {
        if (pinch || event.button !== 0 || event.target.closest('[data-map-detail]')) return;
        suppressMarkerClick = false;
        drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, x, y, moved: false };
    });
    viewport.addEventListener('pointermove', event => {
        if (pinch || !drag || drag.pointerId !== event.pointerId) return;
        const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        if (!drag.moved) {
            drag.moved = true;
            hideDetail();
            viewport.setPointerCapture(event.pointerId);
        }
        x = drag.x + dx; y = drag.y + dy; transform();
    });
    viewport.addEventListener('pointerup', event => {
        if (!drag || drag.pointerId !== event.pointerId) return;
        suppressMarkerClick = drag.moved;
        drag = null;
    });
    viewport.addEventListener('pointercancel', () => { drag = null; suppressMarkerClick = false; });

}

}
