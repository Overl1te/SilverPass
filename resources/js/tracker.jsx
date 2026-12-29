import { trackGoal } from './analytics';
import TrackerLuckPanel from './tracker-luck-panel';
import TrackerRarityChart from './tracker-rarity-chart';
import { createHistoryPageFetcher, validateHistoryPage } from './tracker-request';
import React, { useEffect, useRef, useState } from 'react';
import localizedNames from './tracker-names.json';
import motiveImages from './tracker-motives.json';
import { parseHistoryHar } from './tracker-har';
import TrackerImageImport from './tracker-image-import';
const PHOTO_IMPORT_ENABLED = false;
import { addImageRows } from './tracker-image-data';
import { BANNERS, STORAGE_KEY, initialHistoryBanner, mergeEntries, mergeImportedEntries, guaranteeProgress, describeHistory, luckStatistics, featuredRecord, parseBackup, serializeBackup } from './tracker-data';
import { readPlanner } from './planner-data';
import { buildShareSummary, shareOrDownloadCard } from './tracker-share';

const bannerLabels = {limited_character: 'Ивентовый баннер', limited_weapon: 'Ивентовый мотив', standard: 'Стандартный баннер', standard_weapon: 'Стандартный мотив', beginner: 'Новичковый', other: 'Другие'};
const t = (key) => bannerLabels[key] ?? window.trackerText[`tracker.${key}`] ?? key;
const displayName = (name) => localizedNames[name] ?? name;
const isCharacter = (name) => Object.hasOwn(characterNames, name);
const itemType = (name) => isCharacter(name) ? 'Персонаж' : (name.endsWith(' Mystery') || Object.hasOwn(localizedNames, name) ? 'Мотив' : 'Предмет');
const characterNames = Object.fromEntries(Object.entries(localizedNames).filter(([name]) => !name.endsWith(' Mystery')));
const importBannerOptions = [['limited_character', 'Ивентовый персонаж'], ['limited_weapon', 'Ивентовый мотив'], ['standard', 'Стандартный персонаж'], ['standard_weapon', 'Стандартный мотив'], ['beginner', 'Новичковый']];
const emptyForm = {name: '', account: '', banner: 'limited_character', rarity: '5', date: ''};

function readEntries() {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === null ? [] : parseBackup(saved);
}

export default function Tracker() {
    const isImportPage = document.getElementById('tracker').dataset.page === 'import';
    const [entries, setEntries] = useState([]);
    const [bannerSchedule, setBannerSchedule] = useState([]);
    const [account, setAccount] = useState('');
    const [chosenBanner, setSelectedBanner] = useState(null);
    const [rarities, setRarities] = useState([5, 4, 3]);
    const [sort, setSort] = useState('newest');
    const [page, setPage] = useState(1);
    const [message, setMessage] = useState('');
    const [importResult, setImportResult] = useState(null);
    const [available, setAvailable] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [importMethod, setImportMethod] = useState(() => {
        const method = isImportPage ? new URLSearchParams(window.location.search).get('method') : null;
        if (['windows', 'linux', 'android', 'ios', 'manual', 'json'].includes(method)) return method;
        const platform = navigator.userAgentData?.platform || navigator.userAgent || '';
        if (/android/i.test(navigator.userAgent)) return 'android';
        if (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
        if (/linux/i.test(platform)) return 'linux';
        return 'windows';
    });
    const bannerDrag = useRef(null);
    const suppressBannerClick = useRef(false);
    const [keys, setKeys] = useState('');
    const [importing, setImporting] = useState(false);
    const [importBanners, setImportBanners] = useState(() => importBannerOptions.map(([value]) => value));
    const allImportBannersSelected = importBanners.length === importBannerOptions.length;
    const includesImportBanner = (banner) => importBanners.includes(banner) || (banner === 'other' && allImportBannersSelected);
    const [progress, setProgress] = useState('');
    const [shareStatus, setShareStatus] = useState('');
    const [sharing, setSharing] = useState(false);
    const [plannerGoal, setPlannerGoal] = useState(() => { try { return readPlanner(); } catch { return null; } });
    const [commandCopied, setCommandCopied] = useState(false);
    const [linuxCommandCopied, setLinuxCommandCopied] = useState(false);
    const [domainCopyStatus, setDomainCopyStatus] = useState('');
    const [androidUrl, setAndroidUrl] = useState('');
    const linuxLauncherUrl = isImportPage ? `${document.getElementById('tracker').dataset.linuxScriptUrl}.sh` : '';
    const quotedLinuxLauncherUrl = `'${linuxLauncherUrl.replaceAll("'", "'\\''")}'`;
    const linuxCommand = String.raw`sh -c 'set -e; f=$(mktemp); trap "rm -f -- \"\$f\"" EXIT; if command -v curl >/dev/null 2>&1; then curl -fsSL "$1" -o "$f"; else wget -q -O "$f" "$1"; fi; sh "$f" "$1" --auto' sh ${quotedLinuxLauncherUrl}`;

    useEffect(() => {
        try { setEntries(readEntries()); setAvailable(true); } catch { setMessage(t('storage_error')); }
        const section = document.getElementById(window.location.hash.slice(1));
        section?.scrollIntoView();
        function onStorage(event) {
            if (event.key === STORAGE_KEY || event.key === null) {
                try { setEntries(readEntries()); setAvailable(true); } catch { setAvailable(false); setMessage(t('storage_error')); }
            }
        }
        window.addEventListener('storage', onStorage);
        const onSynced = () => { try { setEntries(readEntries()); } catch { setMessage(t('storage_error')); } };
        window.addEventListener('tracker-history-synced', onSynced);
        return () => { window.removeEventListener('storage', onStorage); window.removeEventListener('tracker-history-synced', onSynced); };
    }, []);

    useEffect(() => {
        const refreshPlanner = () => { try { setPlannerGoal(readPlanner()); } catch { setPlannerGoal(null); } };
        window.addEventListener('silverpass-preferences-synced', refreshPlanner);
        window.addEventListener('storage', refreshPlanner);
        return () => { window.removeEventListener('silverpass-preferences-synced', refreshPlanner); window.removeEventListener('storage', refreshPlanner); };
    }, []);

    useEffect(() => {
        if (isImportPage) return;
        const controller = new AbortController();
        const refresh = () => fetch(document.getElementById('tracker').dataset.bannerScheduleUrl, {signal: controller.signal})
            .then(response => response.ok ? response.json() : Promise.reject())
            .then(data => { if (Array.isArray(data.banners)) setBannerSchedule(data.banners.filter(item => item && ['limited_character', 'limited_weapon'].includes(item.banner) && typeof item.name === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.start) && /^\d{4}-\d{2}-\d{2}$/.test(item.end) && item.start < item.end)); })
            .catch(() => {});
        refresh();
        const timer = window.setInterval(refresh, 60 * 60 * 1000);
        return () => { controller.abort(); window.clearInterval(timer); };
    }, [isImportPage]);
    function update(change) {
        try {
            const next = change(readEntries());
            const serialized = serializeBackup(next);
            parseBackup(serialized);
            localStorage.setItem(STORAGE_KEY, serialized);
            setEntries(next); setMessage('');
            window.dispatchEvent(new Event('tracker-history-changed'));
            return true;
        } catch { setMessage(t('storage_error')); return false; }
    }

    function addManualEntry(event) {
        event.preventDefault();
        setImportResult(null);
        if (!form.name.trim() || !form.account.trim() || !form.date) {
            setMessage(t('required'));
            return;
        }
        if (!includesImportBanner(form.banner)) {
            setMessage('Выберите тип баннера в настройках импорта.');
            return;
        }
        const item = {
            id: crypto.randomUUID(),
            name: form.name.trim(),
            account: form.account.trim(),
            banner: form.banner,
            rarity: Number(form.rarity),
            date: form.date,
        };
        if (update((current) => [...current, item])) {
            setAccount(item.account);
            setForm({...emptyForm, account: item.account});
            setImportResult(true);
            setMessage('Запись добавлена.');
        }
    }

    async function importHistory(event, importKeys = keys, alreadyStarted = false) {
        event?.preventDefault();
        if (!alreadyStarted) trackGoal('import_start');
        const parts = importKeys.trim().split('|');
        const [role, world, ...tokens] = parts;
        const banners = {'2001':'limited_character', '1001':'standard', '3001':'limited_weapon', '1002':'standard_weapon', '4001':'beginner'};
        setImportResult(null);
        if (!/^\d{1,30}$/.test(role) || !['976','977','978','979'].includes(world) || !tokens.length || tokens.length > 5) {
            trackGoal('import_error'); setMessage('Не удалось распознать ключи. Скопируйте всю строку из скрипта.'); return;
        }
        const pools = tokens.map(value => { const separator = value.indexOf(':'); return separator > 0 ? [value.slice(0, separator), value.slice(separator + 1)] : ['', '']; });
        if (pools.some(([pool, token]) => !banners[pool] || !/^[A-Za-z0-9._~-]{1,4096}$/.test(token)) || new Set(pools.map(([pool]) => pool)).size !== pools.length) {
            trackGoal('import_error'); setMessage('Не удалось распознать ключи баннеров. Запустите скрипт ещё раз.'); return;
        }
        const selectedPools = pools.filter(([pool]) => includesImportBanner(banners[pool]));
        if (!selectedPools.length) {
            trackGoal('import_error'); setMessage('В ключах нет баннеров, выбранных в настройках импорта.'); return;
        }
        setImporting(true); setMessage('');
        try {
            const entries = []; const identities = []; const occurrences = new Map();
            const fetchHistoryPage = createHistoryPageFetcher();
            const config = document.getElementById('tracker').dataset;
            let loadError = null;
            try {
                for (const [pool, token] of selectedPools) {
                    let cursor = ''; const cursors = new Set();
                    do {
                        setProgress(`Загружаем историю: ${entries.length} записей`);
                        const data = await fetchHistoryPage(config.importUrl, {method:'POST', headers:{'Content-Type':'application/json', 'Accept':'application/json', 'X-CSRF-TOKEN':config.csrf}, body:JSON.stringify({world, token, cursor})}, {onRetry: () => setProgress(`Связь прервалась, повторяем запрос. Загружено: ${entries.length} записей`)});
                        const validated = validateHistoryPage(data, cursors, entries.length);
                        for (const row of validated.rows) {
                            const identity = `${world}|${role}|${pool}|${row.rawDate}|${row.name}|${row.level}`;
                            const count = (occurrences.get(identity) || 0) + 1; occurrences.set(identity, count);
                            identities.push(`${identity}|${count}`);
                            entries.push({id:'', name:row.name, account:`${role} (${world})`, banner:banners[pool], rarity:row.rarity, date:row.date});
                        }
                        cursor = validated.cursor;
                        if (cursor) cursors.add(cursor);
                    } while (cursor);
                }
            } catch (error) {
                if (!entries.length || entries.length > 100000) throw error;
                loadError = error;
            }
            for (let start = 0; start < identities.length; start += 200) {
                const batch = identities.slice(start, start + 200);
                let hashes;
                if (globalThis.crypto?.subtle) {
                    hashes = await Promise.all(batch.map(async identity => {
                        const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity));
                        return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
                    }));
                } else {
                    const response = await fetch(config.hashUrl, {method:'POST', headers:{'Content-Type':'application/json', 'Accept':'application/json', 'X-CSRF-TOKEN':config.csrf}, body:JSON.stringify({identities:batch})});
                    if (!response.ok) throw new Error('Не удалось подготовить историю к сохранению.');
                    hashes = (await response.json()).hashes;
                }
                if (!Array.isArray(hashes) || hashes.length !== batch.length || hashes.some(hash => !/^[a-f0-9]{64}$/.test(hash))) throw new Error('Не удалось подготовить историю к сохранению.');
                hashes.forEach((hash, index) => { entries[start + index].id = `game-${hash}`; });
            }
            let added = 0;
            if (update(current => {
                const merged = mergeImportedEntries(current, entries);
                added = merged.length - current.length;
                return merged;
            })) {
                setAccount(`${role} (${world})`);
                setImportResult(true);
                if (loadError) {
                    trackGoal('import_error');
                    setMessage(`Импорт прерван: ${loadError.message || 'ошибка загрузки'}. Новых записей: ${added}; уже были: ${entries.length - added}. Повторите импорт, чтобы загрузить остальное.`);
                } else {
                    setKeys('');
                    trackGoal(entries.length > 0 ? 'import_success' : 'import_empty');
                    setMessage(entries.length === 0 ? 'Выбранные баннеры не содержат записей. Проверьте историю в игре.' : `Импорт завершён. Новых записей: ${added}; уже были: ${entries.length - added}.`);
                }
            } else trackGoal('import_error');
        } catch (error) { trackGoal('import_error'); setMessage(error.message || 'Не удалось импортировать историю. Попробуйте ещё раз.'); }
        finally { setImporting(false); setProgress(''); }
    }
    const importResultLink = importResult && entries.length > 0 && <a className="tracker-button" href={document.getElementById('tracker').dataset.homeUrl}>Посмотреть историю</a>;
    const importOutcome = message && <div className="tracker-import-outcome" role="status"><p>{message}</p>{importResultLink}</div>;
    const importSettings = <details className="tracker-import-settings">
            <summary>Настройки импорта</summary>
            <div className="tracker-import-settings-options">
                <label><input type="checkbox" disabled={importing} checked={allImportBannersSelected} onChange={e => setImportBanners(e.target.checked ? importBannerOptions.map(([value]) => value) : [])} /> Выбрать все</label>
                {importBannerOptions.map(([value, label]) => <label key={value}><input type="checkbox" disabled={importing} checked={importBanners.includes(value)} onChange={e => { const checked = e.target.checked; setImportBanners(current => checked ? [...current, value] : current.filter(item => item !== value)); }} /> {label}</label>)}
            </div>
        </details>;
    if (isImportPage) return <div className="tracker-import-page">
        {!available && message && <p className="tracker-message" role="status">{message}</p>}
        <nav className="tracker-import-methods" aria-label="Способ добавления истории">
            <button type="button" className="tracker-import-method" aria-pressed={importMethod === 'windows'} disabled={importing} onClick={() => { setMessage(''); setImportResult(null); setImportMethod('windows'); }}>
                Windows
            </button>
            <button type="button" className="tracker-import-method" aria-pressed={importMethod === 'linux'} disabled={importing} onClick={() => { setMessage(''); setImportResult(null); setImportMethod('linux'); }}>Linux <span className="tracker-import-beta">Бета</span></button>
            <button type="button" className="tracker-import-method" aria-pressed={importMethod === 'android'} disabled={importing} onClick={() => { setMessage(''); setImportResult(null); setImportMethod('android'); }}>Android <span className="tracker-import-beta tracker-import-new">Новый</span></button>
            <button type="button" className="tracker-import-method" aria-pressed={importMethod === 'ios'} disabled={importing} onClick={() => { setMessage(''); setImportResult(null); setImportMethod('ios'); }}>iOS</button>
            <button type="button" className="tracker-import-method" aria-pressed={importMethod === 'json'} disabled={importing} onClick={() => { setMessage(''); setImportResult(null); setImportMethod('json'); }}>JSON</button>
            {PHOTO_IMPORT_ENABLED && <button type="button" className="tracker-import-method" aria-pressed={importMethod === 'photo'} disabled={importing} onClick={() => { setMessage(''); setImportResult(null); setImportMethod('photo'); }}>Фото и скриншоты</button>}
            <button type="button" className="tracker-import-method" aria-pressed={importMethod === 'manual'} disabled={importing} onClick={() => { setMessage(''); setImportResult(null); setImportMethod('manual'); }}>
                Ручное добавление
            </button>
        </nav>
        {PHOTO_IMPORT_ENABLED && importMethod === 'photo' ? <TrackerImageImport available={available} bannerLabel={t} aliases={localizedNames}
            onImport={(rows, accountName, banner) => {
                let added = 0;
                const ok = update(current => {
                    const next = addImageRows(current, rows, accountName, banner, () => crypto.randomUUID());
                    added = next.length - current.length;
                    return next;
                });
                return ok ? added : null;
            }} /> : importMethod === 'json' ? <section key="json" className="panel tracker-import-guide tracker-manual-entry">
            <h2>Импорт из JSON</h2>
            <p>Выберите JSON-файл, который вы ранее вручную экспортировали из SilverPass в настройках. Файлы из игры и других сервисов не поддерживаются.</p>
            <p>Записи добавятся к сохранённой истории; повторные записи не будут продублированы. Файл останется на вашем устройстве.</p>
            {importSettings}
            <div className="tracker-ios-upload"><label className={`tracker-button tracker-ios-file ${!available ? 'tracker-ios-file--disabled' : ''}`} htmlFor="tracker-json-file">Выбрать JSON-файл</label><input id="tracker-json-file" type="file" accept=".json,application/json" disabled={!available} onChange={async e => {
                const file = e.target.files?.[0]; e.target.value = '';
                if (!file) return;
                trackGoal('import_start');
                setImportResult(null);
                try {
                    const incoming = parseBackup(await file.text()).filter(item => includesImportBanner(item.banner));
                    let added = 0;
                    if (update(current => { const merged = mergeEntries(current, incoming); added = merged.length - current.length; return merged; })) {
                        setImportResult(true);
                        trackGoal(incoming.length > 0 ? 'import_success' : 'import_empty');
                        setMessage(`Импорт завершён: добавлено записей — ${added}.`);
                    } else trackGoal('import_error');
                } catch { trackGoal('import_error'); setMessage('Не удалось прочитать файл. Выберите JSON, экспортированный из SilverPass.'); }
            }} /></div>{importOutcome}
        </section> : importMethod === 'manual' ? <section key="manual" className="panel tracker-manual-entry">
            <h2>Добавить запись вручную</h2>
            <form className="tracker-form" onSubmit={addManualEntry}>
                <label>{t('account')}<input required maxLength={100} value={form.account} onChange={e => setForm({...form, account: e.target.value})}/><small>{t('account_hint')}</small></label>
                <label>{t('name')}<input required maxLength={150} value={form.name} onChange={e => setForm({...form, name: e.target.value})}/></label>
                <label>{t('banner')}<select value={form.banner} onChange={e => setForm({...form, banner: e.target.value})}>{BANNERS.map(banner => <option key={banner} value={banner}>{t(banner)}</option>)}</select></label>
                <label>{t('rarity')}<select value={form.rarity} onChange={e => setForm({...form, rarity: e.target.value})}>{[5, 4, 3].map(value => <option key={value} value={value}>{value}★</option>)}</select></label>
                <label>{t('date')}<input required type="datetime-local" value={form.date} onChange={e => setForm({...form, date: e.target.value})}/></label>
                {importSettings}
                <button className="tracker-button" disabled={!available}>Добавить запись</button>{importOutcome}
            </form>
        </section> : importMethod === 'android' ? <React.Fragment key="android"><section className="panel tracker-import-guide tracker-manual-entry" aria-label="Видеоинструкция для Android">
            <h2>Видеоинструкция</h2>
            <video className="tracker-import-video" controls playsInline preload="metadata" poster="/images/android-import-guide-poster.jpg" aria-label="Видеоинструкция по импорту истории на Android">
                <source src="/android-import-guide.mp4" type="video/mp4" />
                Ваш браузер не поддерживает воспроизведение видео.
            </video>
        </section><section className="panel tracker-import-guide" aria-label="Инструкция для Android">
            <div className="tracker-import-step"><span className="tracker-step-number">1</span><div><h2>Установите Rethink</h2><p>Скачайте приложение <a href="https://play.google.com/store/apps/details?id=com.celzero.bravedns" target="_blank" rel="noreferrer">Rethink в Google Play</a>.</p></div></div>
            <div className="tracker-import-step"><span className="tracker-step-number">2</span><div><h2>Откройте правила доменов</h2><p>В Rethink откройте <strong>Настройка → Брандмауэр → Правила IP и портов → Правила доменов</strong>.</p></div></div>
            <div className="tracker-import-step"><span className="tracker-step-number">3</span><div><h2>Добавьте домен</h2><p>Нажмите «+» и добавьте домен своего региона:</p><div className="tracker-import-domains">{[['Европа', 'pd-release-eu-gacha.silverpalacegame.com'], ['Азия', 'pd-release-asia-gacha.silverpalacegame.com'], ['Гонконг, Макао и Тайвань', 'pd-release-hmt-gacha.silverpalacegame.com'], ['Северная Америка', 'pd-release-na-gacha.silverpalacegame.com']].map(([region, domain]) => <div key={domain}><span>{region}: </span><button type="button" title="Скопировать домен" aria-label={`Скопировать домен: ${region}`} onClick={async () => {
                try {
                    if (navigator.clipboard?.writeText && window.isSecureContext) {
                        await navigator.clipboard.writeText(domain);
                    } else {
                        const field = document.createElement('textarea');
                        field.value = domain; field.readOnly = true;
                        field.style.position = 'fixed'; field.style.opacity = '0';
                        document.body.appendChild(field);
                        try { field.focus(); field.select(); if (!document.execCommand('copy')) throw new Error(); }
                        finally { field.remove(); }
                    }
                    setDomainCopyStatus(`Домен для региона «${region}» скопирован.`);
                } catch { setDomainCopyStatus('Не удалось скопировать домен. Выделите и скопируйте адрес вручную.'); }
            }}><code>{domain}</code></button></div>)}<p role="status">{domainCopyStatus || 'Нажмите на домен, чтобы скопировать.'}</p></div></div></div>
            <div className="tracker-import-step"><span className="tracker-step-number">4</span><div><h2>Заблокируйте домен</h2><p>Выберите <strong>Блокировать</strong>.</p></div></div>
            <div className="tracker-import-step"><span className="tracker-step-number">5</span><div><h2>Запустите Rethink</h2><p>Вернитесь на главный экран Rethink, нажмите <strong>Старт</strong> и подтвердите запуск VPN.</p></div></div>
            <div className="tracker-import-step"><span className="tracker-step-number">6</span><div><h2>Откройте историю в игре</h2><p>Полностью закройте Silver Palace, откройте игру заново и зайдите в историю откровений.</p></div></div>
            <div className="tracker-import-step"><span className="tracker-step-number">7</span><div><h2>Скопируйте ссылки</h2><p>По очереди копируйте ссылки из игры и сразу вставляйте их в форму ниже. Повторите для каждого баннера. После получения ссылок остановите Rethink и отмените правило блокировки, чтобы история в игре снова открывалась.</p></div></div>
        </section>
        <section className="panel tracker-import-guide tracker-manual-entry" aria-label="Импорт истории с Android">
            <h2>Импорт истории</h2>
            <p className="tracker-import-lead">Ссылка даёт временный доступ к истории одного баннера. Не передавайте её другим.</p>
            <form className="tracker-import-form" onSubmit={async e => {
                e.preventDefault();
                trackGoal('import_start');
                setImportResult(null); setImporting(true); setMessage('');
                try {
                    const config = document.getElementById('tracker').dataset;
                    const response = await fetch(config.androidUrl, {method:'POST', headers:{'Content-Type':'application/json', 'Accept':'application/json', 'X-CSRF-TOKEN':config.csrf}, body:JSON.stringify({url:androidUrl.trim()})});
                    const data = await response.json();
                    if (!response.ok) throw new Error(data.message || 'Не удалось обработать ссылку.');
                    setAndroidUrl('');
                    await importHistory(null, `${data.role}|${data.world}|${data.pool}:${data.token}`, true);
                } catch (error) { trackGoal('import_error'); setMessage(error.message || 'Не удалось импортировать историю. Попробуйте ещё раз.'); }
                finally { setImporting(false); }
            }}>
                <label htmlFor="tracker-android-url">Ссылка на историю</label><textarea id="tracker-android-url" required rows={3} autoComplete="off" spellCheck={false} value={androidUrl} onChange={e => setAndroidUrl(e.target.value)} placeholder="Вставьте полную ссылку" />
                {importSettings}
                <div className="tracker-import-actions">{progress && <p role="status">{progress}</p>}<button className="tracker-button" disabled={!available || importing}>{importing ? 'Загружаем…' : 'Импортировать историю'}</button></div>{importOutcome}
            </form>
        </section></React.Fragment> : importMethod === 'linux' ? <section key="linux" className="panel tracker-import-guide" aria-label="Импорт с Linux">
            <div className="tracker-ios-notice"><strong>Проверено на Arch Linux</strong><p>Импорт успешно протестирован на Arch Linux с Nadare. Поддерживаются Steam, Lutris, Bottles, Heroic и обычный Wine. При несовместимой автономной сборке используется Python 3.9+ с cryptography.</p><p>Пользуетесь другим дистрибутивом или лаунчером? Напишите нам на <a href="mailto:help@silverpass.site">help@silverpass.site</a>. Ваш опыт поможет протестировать импорт и сделать SilverPass лучше.</p></div>
            <div className="tracker-import-step"><span className="tracker-step-number">1</span><div><h2>Подготовьте игру</h2><p>Войдите в игру на нужном сервере, откройте историю откровений и дождитесь её загрузки. Откройте нужные баннеры.</p></div></div>
            <div className="tracker-import-step"><span className="tracker-step-number">2</span><div><h2>Запустите импорт в терминале</h2><p>Скопируйте команду, вставьте её в терминал и нажмите Enter. Актуальная версия запустится автоматически.</p>
                <div className="tracker-import-command"><div><span>Linux</span><button type="button" onClick={async () => {
                    try { await navigator.clipboard.writeText(linuxCommand); setLinuxCommandCopied(true); }
                    catch { setLinuxCommandCopied(false); setMessage('Не удалось скопировать команду. Выделите её и скопируйте вручную.'); }
                }}>{linuxCommandCopied ? 'Скопировано' : 'Скопировать'}</button></div><code>{linuxCommand}</code></div>
                <p>Скрипт автоматически выберет самую свежую установку и скопирует ключи в буфер обмена. Если буфер недоступен, он сохранит ключи в локальный файл.</p><p><a href={document.getElementById('tracker').dataset.linuxScriptUrl} download>Скачать автономную сборку</a> · Исходный код: <a href="/import-history-linux.sh">запуск</a>, <a href="/import-history-linux.py">Python</a> и <a href="/history-unprotect.c">помощник Wine</a>.</p></div></div>
            <form className="tracker-import-form" onSubmit={importHistory}><div className="tracker-import-step"><span className="tracker-step-number">3</span><div><h2>Вставьте ключи</h2><p>Нажмите Ctrl+V в поле ниже. Если скрипт сохранил ключи в файл, скопируйте строку из него. Не передавайте ключи другим.</p><label htmlFor="tracker-linux-keys">Ключи импорта</label><textarea id="tracker-linux-keys" required value={keys} onChange={e => setKeys(e.target.value)} rows={3} /></div></div>{importSettings}<div className="tracker-import-actions">{progress && <p role="status">{progress}</p>}<button className="tracker-button" disabled={!available || importing}>{importing ? 'Загружаем…' : 'Импортировать историю'}</button></div>{importOutcome}</form>
        </section> : importMethod === 'ios' ? <section key="ios" className="panel tracker-import-guide tracker-ios" aria-label="Импорт с iOS">
            <div className="tracker-ios-intro">
                <div><h2>Импорт с iPhone или iPad</h2><p>Сначала запишем открытие истории в Reqable, затем перенесём её в трекер.</p></div>
                <p className="tracker-ios-once">Настройка сертификата нужна только при первом использовании. В следующий раз начинайте с записи.</p>
            </div>
            <div className="tracker-ios-notice"><strong>Перед началом</strong><p>Закройте другие приложения. Reqable может записывать их сетевые запросы, а HAR-файл может содержать личные данные. Не отправляйте его другим людям.</p></div>
            <ol className="tracker-ios-steps">
                <li><span className="tracker-ios-number">1</span><div><h3>Установите Reqable</h3><p>Откройте <a href="https://apps.apple.com/app/id6473166828" target="_blank" rel="noreferrer">Reqable в App Store</a> на том же устройстве, где установлена игра. Скачайте приложение и запустите его.</p></div></li>
                <li><span className="tracker-ios-number">2</span><div><h3>Установите сертификат</h3><p>В Reqable откройте боковое меню и выберите <strong>Certificate Management</strong>. Следуйте подсказкам приложения, чтобы скачать сертификат.</p><ol><li>Откройте <strong>Настройки</strong> iPhone или iPad и нажмите <strong>Профиль загружен</strong>. Выберите сертификат Reqable и нажмите «Установить».</li><li>Затем откройте <strong>Настройки → Основные → Об этом устройстве → Доверие сертификатам</strong> и включите доверие для сертификата Reqable.</li></ol><p>Оба действия необходимы, чтобы Reqable мог прочитать ответ игры. Названия пунктов могут немного отличаться в разных версиях iOS. <a href="https://reqable.com/docs/getting-started/installation/" target="_blank" rel="noreferrer">Инструкция Reqable по сертификату</a></p></div></li>
                <li><span className="tracker-ios-number">3</span><div><h3>Включите запись</h3><p>Вернитесь в Reqable и нажмите кнопку начала записи. Если iOS попросит разрешение на добавление конфигурации VPN, подтвердите его. Оставьте Reqable работающим и перейдите в игру.</p><p>Если запросы не появляются, проверьте в Reqable, что <strong>Record Mode</strong> установлен в <strong>VPN</strong>, а фильтры и поиск выключены.</p></div></li>
                <li><span className="tracker-ios-number">4</span><div><h3>Откройте историю в игре</h3><p>Войдите на нужный сервер и откройте историю откровений. По очереди откройте каждый баннер, который хотите перенести, и дождитесь загрузки страницы. Записывать вручную результаты не нужно.</p></div></li>
                <li><span className="tracker-ios-number">5</span><div><h3>Сохраните HAR-файл</h3><p>Вернитесь в Reqable и остановите запись. В меню <strong>⋮</strong> выберите <strong>Export</strong>, затем формат <strong>HAR</strong>. Сохраните файл в приложении «Файлы», например в папке «Загрузки».</p><p>Ключи истории действуют ограниченное время, поэтому переходите к следующему шагу сразу после экспорта.</p></div></li>
                <li><span className="tracker-ios-number">6</span><div><h3>Импортируйте историю</h3><p>Вернитесь на эту страницу, выберите сохранённый файл .har и дождитесь сообщения об окончании импорта.</p>
                    {importSettings}
                    <div className="tracker-ios-upload"><label className={`tracker-button tracker-ios-file ${!available || importing ? 'tracker-ios-file--disabled' : ''}`} htmlFor="tracker-har-file">{importing ? 'Загружаем историю…' : 'Выбрать HAR-файл'}</label><input id="tracker-har-file" type="file" accept=".har,application/json" disabled={!available || importing} onChange={async e => {
                        const file = e.target.files?.[0]; e.target.value = '';
                        if (!file) return;
                        trackGoal('import_start');
                        setImportResult(null);
                        try { await importHistory(null, parseHistoryHar(await file.text()), true); } catch (error) { trackGoal('import_error'); setMessage(error.message || 'Не удалось прочитать файл.'); }
                    }} /><p>Файл остаётся на устройстве. На сервер отправляются только ключи, необходимые для загрузки истории.</p>{progress && <p role="status">{progress}</p>}{importOutcome}</div>
                </div></li>
            </ol>
            <details className="tracker-ios-help"><summary>Не получилось импортировать?</summary><p>Проверьте установку и доверие к сертификату, режим VPN и отсутствие фильтров в Reqable. Затем заново включите запись, откройте историю баннеров и экспортируйте новый HAR-файл.</p><p>После импорта остановите запись в Reqable. Если сертификат больше не нужен, его можно удалить в настройках iOS.</p><a href="https://reqable.com/docs/faq/ios" target="_blank" rel="noreferrer">Помощь Reqable для iOS</a></details>
        </section> : <section key="windows" className="panel tracker-import-guide" aria-label="Импорт истории">
            <div className="tracker-import-step"><span className="tracker-step-number">1</span><div><h2>Подготовьте игру</h2><p>Войдите в игру на компьютере, откройте историю откровений и дождитесь её загрузки. Откройте нужные баннеры перед запуском скрипта.</p></div></div>
            <div className="tracker-import-step"><span className="tracker-step-number">2</span><div><h2>Получите ключи</h2><p>Откройте PowerShell, вставьте команду и запустите её. Скрипт скопирует ключи в буфер обмена или покажет их в окне.</p>
                <div className="tracker-import-command"><div><span>PowerShell</span><button type="button" onClick={async () => {
                    try {
                        await navigator.clipboard.writeText(`(iwr -useb '${document.getElementById('tracker').dataset.scriptUrl.replaceAll("'", "''")}').Content | iex`);
                        setCommandCopied(true);
                    } catch { setMessage('Не удалось скопировать команду. Выделите её и скопируйте вручную.'); }
                }}>{commandCopied ? 'Скопировано' : 'Скопировать'}</button></div><code>{`(iwr -useb '${document.getElementById('tracker').dataset.scriptUrl.replaceAll("'", "''")}').Content | iex`}</code></div>
                <p>Подробнее как работает скрипт вы можете ознакомиться: <a href='https://github.com/Overl1te/SilverPass/blob/main/import-history.ps1'>https://github.com/Overl1te/SilverPass/blob/main/import-history.ps1</a></p>
            </div></div>
            <form className="tracker-import-form" onSubmit={importHistory}>
                <div className="tracker-import-step"><span className="tracker-step-number">3</span><div><h2>Вставьте ключи</h2><label htmlFor="tracker-import-keys">Ключи импорта</label><textarea id="tracker-import-keys" required value={keys} onChange={e => setKeys(e.target.value)} placeholder="Вставьте строку из PowerShell" rows={3} /><p>Ключи временно дают доступ к истории откровений. Не передавайте их другим.</p></div></div>
                {importSettings}
                <div className="tracker-import-actions">{progress && <p role="status">{progress}</p>}<button className="tracker-button" disabled={!available || importing}>{importing ? 'Загружаем…' : 'Импортировать историю'}</button></div>{importOutcome}
            </form>
        </section>}    </div>;
    const accounts = [...new Set(entries.map((item) => item.account))].sort((a, b) => a.localeCompare(b, 'ru'));
    const activeAccount = accounts.includes(account) ? account : (accounts[0] ?? '');
    const selectedBanner = chosenBanner && (chosenBanner !== 'other' || entries.some(entry => entry.account === activeAccount && entry.banner === 'other')) ? chosenBanner : initialHistoryBanner(entries, activeAccount);
    const accountEntries = entries.filter((item) => item.account === activeAccount).sort((a, b) => b.date.localeCompare(a.date));
    const visible = accountEntries.filter((item) => item.banner === selectedBanner);
    const rare5 = visible.filter((item) => item.rarity === 5);
    const rare4 = visible.filter((item) => item.rarity === 4);
    const historyDetails = describeHistory(visible, bannerSchedule, localizedNames);
    const displayed = visible.filter((item) => rarities.includes(item.rarity)).sort((a, b) => {
        if (sort === 'oldest') return a.date.localeCompare(b.date);
        if (sort === 'rarity') return b.rarity - a.rarity || b.date.localeCompare(a.date);
        if (sort === 'name') return displayName(a.name).localeCompare(displayName(b.name), 'ru') || b.date.localeCompare(a.date);
        return b.date.localeCompare(a.date);
    });
    const pageCount = Math.max(1, Math.ceil(displayed.length / 20));
    const activePage = Math.min(page, pageCount);
    const pageEntries = displayed.slice((activePage - 1) * 20, activePage * 20);
    const luck = luckStatistics(visible, selectedBanner, bannerSchedule, localizedNames);
    const selectedProgress = guaranteeProgress(accountEntries, selectedBanner, bannerSchedule, localizedNames);
    const featured = featuredRecord(accountEntries, selectedBanner, bannerSchedule, localizedNames);
    const selectedProgressText = selectedProgress?.status === 'complete' ? 'Гарант получен'
        : selectedProgress?.status === 'unknown' ? 'Гарант неизвестен'
        : selectedProgress?.status === 'lower-bound' ? `от ${selectedProgress.min}/${selectedProgress.limit}`
        : selectedProgress?.status === 'range' ? `${selectedProgress.min === selectedProgress.max ? selectedProgress.min : `${selectedProgress.min}–${selectedProgress.max}`}/${selectedProgress.limit}`
        : 'Нет данных';
    const featuredStatus = !featured.supported ? 'Не применяется'
        : featured.nextGuaranteed === true ? 'Гарантированный целевой'
        : featured.nextGuaranteed === false ? 'До гарантии ещё есть откровения'
        : 'Недостаточно данных';
    async function shareStats() {
        setSharing(true); setShareStatus('');
        try {
            const summary = buildShareSummary({entries: accountEntries, banner: selectedBanner, schedule: bannerSchedule, aliases: localizedNames});
            const outcome = await shareOrDownloadCard(summary);
            if (outcome === 'downloaded') setShareStatus('Карточка статистики сохранена в загрузки.');
            else if (outcome === 'shared') setShareStatus('Карточка статистики отправлена.');
        } catch {
            setShareStatus('Не удалось создать карточку статистики. Попробуйте ещё раз.');
        } finally {
            setSharing(false);
        }
    }
    const bannerArtwork = {
        limited_character: {image: 'limited-character-card'},
        limited_weapon: {image: 'limited-motive-card'},
        standard: {image: 'standard-character-card'},
        standard_weapon: {image: 'standard-motive-card'},
        beginner: {image: 'beginner-card'},
    };
    function startBannerDrag(event) {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        suppressBannerClick.current = false;
        bannerDrag.current = {x: event.clientX, scrollLeft: event.currentTarget.scrollLeft, moved: false};
    }
    function moveBannerDrag(event) {
        const drag = bannerDrag.current;
        if (!drag) return;
        const distance = event.clientX - drag.x;
        if (!drag.moved && Math.abs(distance) > 5) {
            drag.moved = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            event.currentTarget.classList.add('is-dragging');
        }
        if (drag.moved) {
            event.preventDefault();
            event.currentTarget.scrollLeft = drag.scrollLeft - distance;
        }
    }
    function endBannerDrag(event) {
        if (!bannerDrag.current) return;
        suppressBannerClick.current = bannerDrag.current.moved;
        bannerDrag.current = null;
        event.currentTarget.classList.remove('is-dragging');
    }
    const portrait = (name) => `/images/characters/thumbs/${name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.webp`;
    if (!available || entries.length === 0) {
        return <div className="tracker-workspace">
            {message && <p className="tracker-message" role="status">{message}</p>}
            {available && <section className="tracker-welcome" aria-labelledby="tracker-welcome-title">
                <div className="tracker-welcome-art" aria-hidden="true"><img src="/images/mascot.webp" alt="" decoding="async" width="900" height="822" /></div>
                <div className="tracker-welcome-copy">
                    <p className="section-label">Архив откровений</p>
                    <h2 id="tracker-welcome-title">История пока пуста</h2>
                    <p>Добавьте первые откровения, и здесь появятся история по баннерам, статистика и счётчик гаранта.</p><a className="tracker-button" href="/tracker/import">Импортировать историю</a>
                </div>
            </section>}
        </div>;
    }
    return <div className="tracker-workspace">
        {message && <p className="tracker-message" role="status">{message}</p>}
        <div className="tracker-toolbar">
            {accounts.length > 0 && <label className="tracker-filter">{t('account')}<select value={activeAccount} onChange={e => { setAccount(e.target.value); setSelectedBanner(null); setPage(1); }}>{accounts.map(name => <option key={name} value={name}>{name}</option>)}</select></label>}
        </div>
        <h2 className="tracker-section-title">Баннеры</h2>
        <div className="tracker-banners" aria-label="Выбор баннера" onPointerDown={startBannerDrag} onPointerMove={moveBannerDrag} onPointerUp={endBannerDrag} onPointerCancel={endBannerDrag} onClickCapture={event => {
            if (suppressBannerClick.current) { event.preventDefault(); event.stopPropagation(); suppressBannerClick.current = false; }
        }}>
            {BANNERS.filter((banner) => banner !== 'other' || accountEntries.some(item => item.banner === banner)).map((banner) => {
                const progress = guaranteeProgress(accountEntries, banner, bannerSchedule, localizedNames);
                let progressText = 'Нет данных';
                if (progress?.status === 'complete') progressText = 'Гарант получен';
                if (progress?.status === 'unknown') progressText = 'Гарант неизвестен';
                if (progress?.status === 'lower-bound') progressText = `от ${progress.min}/${progress.limit}`;
                if (progress?.status === 'range') progressText = `${progress.min === progress.max ? progress.min : `${progress.min}–${progress.max}`}/${progress.limit}`;

                return <button type="button" className="tracker-banner" key={banner} aria-pressed={selectedBanner === banner} onClick={() => { setSelectedBanner(banner); setPage(1); }} style={bannerArtwork[banner] ? {backgroundImage: `linear-gradient(90deg, #19191df0 0%, #19191db3 45%, #19191d26), url(/images/banners/${bannerArtwork[banner].image}.webp)`} : undefined}>
                    <span className="tracker-banner-content"><strong>{t(banner)}</strong><span title="Прогресс гаранта по сохранённой истории; при неполной истории или неизвестном порядке показана оценка">{progressText}</span></span>
                </button>;
            })}
        </div>
        <div className="tracker-overview">
            <section className="panel tracker-summary">
                <TrackerRarityChart key={activeAccount + ':' + selectedBanner} total={visible.length}
                    counts={{5: rare5.length, 4: rare4.length, 3: visible.length - rare5.length - rare4.length}}
                    selected={rarities.length === 1 ? rarities[0] : null}
                    onSelect={value => { setRarities(current => value === null || (current.length === 1 && current[0] === value) ? [5, 4, 3] : [value]); setPage(1); }} />
            </section>
            <TrackerLuckPanel luck={luck} total={visible.length} bannerKey={activeAccount + ':' + selectedBanner} />
        </div>
        <section className="panel tracker-guarantee" aria-label="Гарант и эксклюзивные награды">
            <div className="tracker-guarantee-head">
                <div><p className="section-label">Гарант и эксклюзивные награды</p><h2>{t(selectedBanner)}</h2></div>
                <div className="tracker-guarantee-actions">
                    <button type="button" className="archive-button archive-button--quiet" onClick={shareStats} disabled={sharing}>{sharing ? 'Готовим карточку…' : 'Поделиться статистикой'}</button>
                    <a className="archive-button archive-button--quiet" href={`/calculator?banner=${encodeURIComponent(selectedBanner)}`}>Планировщик накоплений</a>
                </div>
            </div>
            <div className="tracker-guarantee-grid">
                <div className="tracker-guarantee-item"><span>Прогресс гаранта</span><strong>{selectedProgressText}</strong><small title="Прогресс по сохранённой истории; при неполной истории показана оценка">По сохранённой истории выбранного аккаунта</small></div>
                <div className="tracker-guarantee-item"><span>Следующее откровение</span><strong>{featuredStatus}</strong><small>{featured.supported ? (featured.nextGuaranteed === true ? 'Достигнут предел цикла эксклюзивной награды.' : featured.nextGuaranteed === false ? 'Стандартный 5★ не сбрасывает счётчик эксклюзивной гарантии и не гарантирует следующий 5★.' : 'Истории недостаточно, чтобы определить оставшийся прогресс точно.') : 'Отдельный счётчик эксклюзивной награды действует на временных баннерах.'}</small></div>
                <div className="tracker-guarantee-item"><span>Награды 5★ по истории</span><strong>{featured.supported ? `${featured.wins} экскл. · ${featured.losses} стандарт.` : '—'}</strong><small>{featured.supported ? `${featured.unknown ? `Не определено: ${featured.unknown}. ` : ''}Счётчик переносится между временными баннерами одного типа.` : 'Для стандартных и новичковых баннеров не рассчитывается.'}</small></div>
            </div>
            {plannerGoal && plannerGoal.banner === selectedBanner && <p className="tracker-guarantee-goal">Цель планировщика: {plannerGoal.name || t(selectedBanner)} · кристаллов {plannerGoal.crystals.toLocaleString('ru-RU')} · билетов {plannerGoal.tickets.toLocaleString('ru-RU')} <a href={`/calculator?banner=${encodeURIComponent(selectedBanner)}`}>изменить</a></p>}
            {shareStatus && <p className="tracker-guarantee-status" role="status">{shareStatus}</p>}
        </section>
        <section className="panel tracker-recent"><div className="section-header"><h2>Последние 5★</h2></div>{rare5.length ? <div className="tracker-recent-list">{rare5.map(item => <div className="tracker-recent-item" key={item.id}><div className="tracker-portrait">{(isCharacter(item.name) || motiveImages[item.name]) ? <img src={isCharacter(item.name) ? portrait(item.name) : motiveImages[item.name]} alt="" onError={e => { e.currentTarget.hidden = true; }}/> : <b>{itemType(item.name) === 'Мотив' ? 'М' : '•'}</b>}<span>5★</span></div><strong>{displayName(item.name)}</strong><time>{item.date.slice(0, 10)}</time></div>)}</div> : <p className="tracker-empty">Здесь появятся ваши выпадения 5★.</p>}</section>
        <section className="panel tracker-history"><div className="section-header tracker-history-heading"><div><h2>{t('history')}</h2></div><div className="tracker-history-sort"><label>Сортировка<select value={sort} onChange={e => {setSort(e.target.value); setPage(1);}}><option value="newest">Сначала новые</option><option value="oldest">Сначала старые</option><option value="rarity">По редкости</option><option value="name">По названию</option></select></label><div className="tracker-rarity-filter" aria-label="Показывать редкость">{[5, 4, 3].map(value => <button type="button" key={value} aria-pressed={rarities.includes(value)} onClick={() => {setRarities(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value]); setPage(1);}}>{value}★</button>)}</div></div></div>
            <div className="tracker-history-controls"><span className="tracker-history-count">{displayed.length ? `${(activePage - 1) * 20 + 1}–${Math.min(activePage * 20, displayed.length)} из ${displayed.length}` : '0 записей'}</span></div>
            {displayed.length === 0 ? <p className="tracker-empty">{visible.length ? 'Нет записей выбранной редкости.' : t('empty')}</p> : <><div className="tracker-history-table" role="table" aria-label="История откровений"><div className="tracker-table-head" role="row"><span role="columnheader">№</span><span className="tracker-table-item-heading" role="columnheader">Предмет</span><span role="columnheader">Редкость</span><span role="columnheader">Откровений</span><span role="columnheader">Время</span></div><ul className="tracker-list" role="rowgroup">{pageEntries.map(item => { const details = historyDetails.get(item.id); return <li role="row" className={`tracker-history-row tracker-history-row--${item.rarity}${item.rarity === 3 && itemType(item.name) === 'Мотив' ? ' tracker-history-row--motive' : ''}`} key={item.id}><span className="tracker-row-number" role="cell">{details.number}</span><div className="tracker-item" role="cell"><span className={`tracker-item-image${isCharacter(item.name) && [4, 5].includes(item.rarity) ? ' tracker-item-image--character' : ''}`}>{(isCharacter(item.name) || motiveImages[item.name]) ? <img src={isCharacter(item.name) ? portrait(item.name) : motiveImages[item.name]} alt="" onError={e => {e.currentTarget.hidden = true;}}/> : <b>{itemType(item.name) === 'Мотив' ? 'М' : '•'}</b>}</span><span className="tracker-item-details"><span className="tracker-item-heading"><strong>{displayName(item.name)}</strong><span className={`tracker-rarity tracker-rarity--${item.rarity}`} aria-label={`${item.rarity} звёзд`}>{'★'.repeat(item.rarity)}</span></span><span className={`tracker-history-interval${item.rarity >= 4 && typeof details.interval === 'number' ? (details.interval <= (item.rarity === 5 ? 50 : 5) ? ' tracker-history-interval--early' : (item.rarity === 5 && details.interval <= 70 ? ' tracker-history-interval--average' : ' tracker-history-interval--late')) : ''}`}>{details.interval ?? '—'}</span><small>{itemType(item.name)} · {t(item.banner)}</small></span></div><time role="cell" dateTime={item.date}>{item.date.replace('T', ' ')}</time></li>; })}</ul></div>{pageCount > 1 && <div className="tracker-pagination"><span>Страница {activePage} из {pageCount}</span><button type="button" disabled={activePage === 1} onClick={() => setPage(activePage - 1)} aria-label="Предыдущая страница">‹</button><button type="button" disabled={activePage === pageCount} onClick={() => setPage(activePage + 1)} aria-label="Следующая страница">›</button></div>}</>}
        </section>

    </div>;
}
