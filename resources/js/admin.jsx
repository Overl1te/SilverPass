import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

const text = window.adminData.text;
const t = (key) => text[`admin.${key}`] ?? key;
const displayTitle = (item) => item.type === 'character' ? (window.adminData.characterNames?.[item.title] ?? item.title) : item.title;
const types = ['guide', 'promo', 'character', 'motive', 'equipment', 'item', 'event', 'banner', 'mechanic'];
const labels = { guide: 'Гайды', promo: 'Промокоды', character: 'Персонажи', motive: 'Мотивы', equipment: 'Снаряжение', item: 'Предметы', event: 'События', banner: 'Баннеры', mechanic: 'Механики' };
const blank = (type = 'guide') => ({ type, slug: '', status: 'draft', verification_status: 'unverified', source_url: '', cover_image: '', title: '', summary: '', body: '', seo_title: '', seo_description: '' });
const transliteration = { а:'a', б:'b', в:'v', г:'g', д:'d', е:'e', ё:'yo', ж:'zh', з:'z', и:'i', й:'y', к:'k', л:'l', м:'m', н:'n', о:'o', п:'p', р:'r', с:'s', т:'t', у:'u', ф:'f', х:'h', ц:'ts', ч:'ch', ш:'sh', щ:'shch', ъ:'', ы:'y', ь:'', э:'e', ю:'yu', я:'ya' };
const makeSlug = (value) => Array.from(value.toLowerCase()).map(char => transliteration[char] ?? char).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 160).replace(/-+$/, '');

async function request(url, method = 'GET', data) {
    const response = await fetch(url, { method, headers: { Accept: 'application/json', 'X-Admin-Token': localStorage.getItem('admin_access_token') ?? '', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content }, body: data === undefined ? undefined : JSON.stringify(data) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.errors ? Object.values(result.errors).flat().join(' ') : result.message || 'Не удалось выполнить запрос.');
    return result;
}

const tierRoles = { dps: 'Основной урон', breaker: 'Пробитие', support: 'Поддержка', survival: 'Выживание' };
function TierEditor({ entries, setMessage, setTierDirty }) {
    const [placements, setPlacements] = useState([]);
    const [saveStatus, setSaveStatus] = useState('loading');
    const latest = useRef([]);
    const pending = useRef(null);
    const saving = useRef(false);
    const [character, setCharacter] = useState('');
    const [role, setRole] = useState('dps');
    const [tier, setTier] = useState('S');
    const [psychicLevel, setPsychicLevel] = useState('');
    const [dragged, setDragged] = useState(null);
    const [dropTarget, setDropTarget] = useState(null);
    const [moveMessage, setMoveMessage] = useState('');
    useEffect(() => { request('/admin/tier-list').then(items => { latest.current = items; setPlacements(items); setSaveStatus('saved'); }).catch(error => { setSaveStatus('load-error'); setMessage(error.message); }); }, []);
    const savePending = async () => {
        if (saving.current || pending.current === null) return;
        saving.current = true;
        setMessage('');
        setSaveStatus('saving');
        while (pending.current !== null) {
            const snapshot = pending.current;
            pending.current = null;
            try {
                await request('/admin/tier-list', 'PUT', { placements: snapshot });
            } catch (error) {
                pending.current = pending.current ?? snapshot;
                saving.current = false;
                setSaveStatus('error');
                setMessage(`Не удалось сохранить тир-лист: ${error.message}`);
                return;
            }
        }
        saving.current = false;
        setTierDirty(false);
        setSaveStatus('saved');
    };
    const updatePlacements = (update) => {
        const next = update(latest.current);
        latest.current = next;
        pending.current = next;
        setPlacements(next);
        setTierDirty(true);
        savePending();
    };
    const characters = entries.filter(item => item.type === 'character');
    const add = () => {
        if (!character || placements.some(item => item.content_entry_id === Number(character) && item.role === role && item.tier === tier)) return;
        updatePlacements(current => [...current, { content_entry_id: Number(character), role, tier, psychic_level: psychicLevel ? Number(psychicLevel) : null }]);
    };
    const movePlacement = (item, targetRole, targetTier) => {
        if (item.role === targetRole && item.tier === targetTier) return;
        if (latest.current.some(row => row.content_entry_id === item.content_entry_id && row.role === targetRole && row.tier === targetTier)) {
            setMoveMessage('Этот персонаж уже находится в выбранной ячейке.');
            return;
        }
        setMoveMessage('');
        updatePlacements(current => current.map(row => row.content_entry_id === item.content_entry_id && row.role === item.role && row.tier === item.tier ? { ...row, role: targetRole, tier: targetTier } : row));
    };
    return <section><div className="admin-title"><div><h1>Тир-лист</h1><p>Добавляйте персонажей в нужные роли и уровни. Черновики не показываются на сайте.</p></div><div className="tier-save-status" role="status">{saveStatus === 'loading' ? 'Загрузка…' : saveStatus === 'saving' ? 'Сохранение…' : saveStatus === 'saved' ? 'Изменения сохраняются автоматически' : saveStatus === 'error' ? <><span>Не сохранено</span><button type="button" className="admin-quiet" onClick={savePending}>Повторить</button></> : 'Не удалось загрузить тир-лист'}</div></div>
        <div className="tier-admin-form"><label>Персонаж<select value={character} onChange={e => setCharacter(e.target.value)}><option value="">Выберите персонажа</option>{characters.map(item => <option key={item.id} value={item.id}>{displayTitle(item)}{item.status !== 'published' ? ' (черновик)' : ''}</option>)}</select></label><label>Роль<select value={role} onChange={e => setRole(e.target.value)}>{Object.entries(tierRoles).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label><label>Уровень<select value={tier} onChange={e => setTier(e.target.value)}>{['S', 'A', 'B', 'C'].map(value => <option key={value}>{value}</option>)}</select></label><label>Психика<select value={psychicLevel} onChange={e => setPsychicLevel(e.target.value)}><option value="">Не указана</option>{[1, 2, 3, 4, 5, 6].map(value => <option value={value} key={value}>P{value}</option>)}</select></label><button type="button" className="admin-quiet" disabled={saveStatus === 'loading' || saveStatus === 'load-error' || !character || placements.some(item => item.content_entry_id === Number(character) && item.role === role && item.tier === tier)} onClick={add}>Добавить</button></div>
        <p className="tier-admin-hint">Перетащите портрет в нужную ячейку.</p>
        <p className="tier-admin-move-message" role="status">{moveMessage}</p>
        <div className="tier-admin-board">{['S', 'A', 'B', 'C'].map(rank => <div className="tier-admin-rank" key={rank}>
            <h2 className={`tier-admin-rank-label tier-admin-rank-label--${rank.toLowerCase()}`}>{rank}</h2>
            {Object.entries(tierRoles).map(([key, label]) => <div
                className={`tier-admin-cell${dropTarget === `${rank}|${key}` ? ' is-drop-target' : ''}`}
                key={key}
                onDragOver={e => { if (dragged) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDropTarget(`${rank}|${key}`); } }}
                onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDropTarget(null); }}
                onDrop={e => { e.preventDefault(); if (dragged) movePlacement(dragged, key, rank); setDragged(null); setDropTarget(null); }}
            ><h3>{label}</h3><div className="tier-admin-cards">{placements.filter(item => item.tier === rank && item.role === key).map(item => {
                const found = characters.find(row => row.id === item.content_entry_id);
                const name = found ? displayTitle(found) : 'Персонаж удалён';
                return <div className="tier-admin-card" key={item.content_entry_id}>
                    <div className="tier-admin-portrait" draggable onDragStart={e => { setDragged(item); setMoveMessage(''); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'tier-character'); }} onDragEnd={() => { setDragged(null); setDropTarget(null); }}>
                        {found && <img src={`/images/characters/${encodeURIComponent(found.slug)}.webp`} alt="" draggable="false" onError={e => { e.currentTarget.hidden = true; }} />}
                        <span aria-hidden="true">{name?.charAt(0)}</span><button type="button" className="tier-admin-remove" aria-label={`Удалить ${name} из ${label} ${rank}`} onClick={() => updatePlacements(current => current.filter(row => row !== item))}>×</button>
                    </div>
                    <strong>{name}</strong>
                    <label>Психика<select aria-label={`Психика: ${name}, ${label}, ${rank}`} value={item.psychic_level ?? ''} onChange={e => { const level = e.target.value ? Number(e.target.value) : null; updatePlacements(current => current.map(row => row === item ? { ...row, psychic_level: level } : row)); }}><option value="">—</option>{[1, 2, 3, 4, 5, 6].map(value => <option key={value} value={value}>P{value}</option>)}</select></label>
                </div>;
            })}</div></div>)}
        </div>)}</div>
    </section>;
}
function ArticleEditor({ value, onChange, label = 'Содержание', editorId = 'article-body', tableOfContents = true }) {
    const textarea = useRef(null);
    const upload = useRef(null);
    const [preview, setPreview] = useState(null);
    const [error, setError] = useState('');
    const [uploading, setUploading] = useState(false);
    const insert = (before, after = '', placeholder = '') => {
        const field = textarea.current;
        const start = field.selectionStart;
        const end = field.selectionEnd;
        const selected = value.slice(start, end) || placeholder;
        onChange(value.slice(0, start) + before + selected + after + value.slice(end));
        requestAnimationFrame(() => { field.focus(); field.setSelectionRange(start + before.length, start + before.length + selected.length); });
    };
    const showPreview = async () => {
        setError('');
        try { setPreview((await request('/admin/preview', 'POST', { body: value, table_of_contents: tableOfContents })).html); }
        catch (err) { setError(err.message); }
    };
    const uploadImage = async (event) => {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        setUploading(true); setError('');
        try {
            const data = new FormData(); data.append('image', file);
            const response = await fetch('/admin/images', { method: 'POST', headers: { Accept: 'application/json', 'X-Admin-Token': localStorage.getItem('admin_access_token') ?? '', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content }, body: data });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || 'Не удалось загрузить изображение.');
            if (textarea.current?.isConnected) insert('\n\n![Описание изображения](' + result.url + ')\n\n');
        } catch (err) { setError(err.message); } finally { setUploading(false); }
    };
    return <div className="admin-article admin-field-wide"><div className="admin-article-heading"><label htmlFor={editorId}>{label}</label><div><button type="button" className="admin-quiet" onClick={() => setPreview(null)} aria-pressed={preview === null}>Редактор</button><button type="button" className="admin-quiet" disabled={uploading} onClick={showPreview} aria-pressed={preview !== null}>Предпросмотр</button></div></div><fieldset className="admin-toolbar" aria-label="Форматирование текста" disabled={uploading} hidden={preview !== null}><button type="button" onClick={() => insert('\n\n## ', '\n\n', 'Заголовок')}>Заголовок</button><button type="button" onClick={() => insert('\n\n### ', '\n\n', 'Подзаголовок')}>Подзаголовок</button><button type="button" onClick={() => insert('**', '**', 'Текст')}>Жирный</button><button type="button" onClick={() => insert('*', '*', 'Текст')}>Курсив</button><button type="button" onClick={() => insert('\n\n- ', '\n- Пункт\n', 'Пункт')}>Список</button><button type="button" onClick={() => insert('\n\n1. ', '\n2. Пункт\n', 'Пункт')}>Нумерация</button><button type="button" onClick={() => insert('[', '](https://example.com)', 'Текст ссылки')}>Ссылка</button><button type="button" disabled={uploading} onClick={() => upload.current.click()}>{uploading ? 'Загрузка…' : 'Изображение'}</button><button type="button" onClick={() => { const raw = window.prompt('Ссылка на изображение (https://)'); if (!raw) return; try { const url = new URL(raw); if (url.protocol !== 'https:') throw new Error(); insert('\n\n![Описание изображения](' + url.href.replace(/\)/g, '%29') + ')\n\n'); } catch { setError('Введите корректную ссылку на изображение, начинающуюся с https://.'); } }}>Изображение по ссылке</button><button type="button" onClick={() => { const raw = window.prompt('Ссылка на видео YouTube'); if (!raw) return; try { const url = new URL(raw); let id = ''; if (url.protocol !== 'https:') throw new Error(); if (url.hostname === 'youtu.be') id = url.pathname.slice(1); else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) id = url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:shorts|embed)\/([A-Za-z0-9_-]{11})$/)?.[1]; if (!/^[A-Za-z0-9_-]{11}$/.test(id || '')) throw new Error(); insert('\n\n[Видео](https://youtu.be/' + id + ')\n\n'); } catch { setError('Введите корректную ссылку на видео YouTube.'); } }}>Видео YouTube</button><input ref={upload} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={uploadImage} /></fieldset><div hidden={preview !== null}><textarea id={editorId} ref={textarea} rows="18" disabled={uploading} value={value} onChange={e => onChange(e.target.value)} placeholder="Начните писать статью…" /><p className="admin-article-hint">Выделите текст и выберите форматирование. Изображение добавляется в место курсора.</p></div>{preview !== null && <div className="entry-body admin-article-preview" dangerouslySetInnerHTML={{ __html: preview || '<p>Статья пока пуста.</p>' }} />}{error && <p role="alert">{error}</p>}</div>;
}

function CoverImageEditor({ value, onChange }) {
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const active = useRef(true);
    useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
    const upload = async (event) => {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        setUploading(true); setError('');
        try {
            const data = new FormData();
            data.append('image', file);
            const response = await fetch('/admin/images', { method: 'POST', headers: { Accept: 'application/json', 'X-Admin-Token': localStorage.getItem('admin_access_token') ?? '', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content }, body: data });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || 'Не удалось загрузить изображение.');
            if (active.current) onChange(result.url);
        } catch (err) {
            if (active.current) setError(err.message);
        } finally {
            if (active.current) setUploading(false);
        }
    };
    return <fieldset className="admin-cover admin-field-wide"><legend>Обложка статьи</legend>{value && <img src={value} alt="Предпросмотр обложки" />}<label>{uploading ? 'Загрузка…' : value ? 'Заменить изображение' : 'Загрузить изображение'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading} onChange={upload} /></label>{value && <button type="button" className="admin-quiet" disabled={uploading} onClick={() => onChange('')}>Убрать обложку</button>}<small>JPEG, PNG, WebP или GIF до 5 МБ. После загрузки сохраните материал.</small>{error && <p role="alert">{error}</p>}</fieldset>;
}

function Admin() {
    const [authenticated] = useState(window.adminData.authenticated);
    const [credentials, setCredentials] = useState({ email: '', password: '' });
    const [entries, setEntries] = useState([]);
    const [translations, setTranslations] = useState([]);
    const [section, setSection] = useState('guide');
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('all');
    const [entry, setEntry] = useState(null);
    const [original, setOriginal] = useState(null);
    const [slugEdited, setSlugEdited] = useState(false);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [tierDirty, setTierDirty] = useState(false);
    const dirty = entry !== null && JSON.stringify(entry) !== JSON.stringify(original);
    const load = async () => { const [items, strings] = await Promise.all([request('/admin/entries'), request('/admin/translations')]); setEntries(items); setTranslations(strings); };
    useEffect(() => { if (authenticated) load().catch(error => setMessage(error.message)); }, [authenticated]);
    useEffect(() => { const warn = event => { if (dirty || tierDirty) { event.preventDefault(); event.returnValue = ''; } }; window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [dirty, tierDirty]);
    const run = async (fn) => { setBusy(true); setMessage(''); try { await fn(); } catch (error) { setMessage(error.message); } finally { setBusy(false); } };
    const changeView = (fn) => { if (tierDirty) { setMessage('Дождитесь сохранения тир-листа или повторите попытку.'); return; } if (!dirty || window.confirm('Есть несохранённые изменения. Продолжить без сохранения?')) { fn(); setMessage(''); } };
    const openEntry = (item) => changeView(() => { const copy = { ...item }; setEntry(copy); setOriginal({ ...copy }); setSlugEdited(Boolean(copy.slug)); });
    const switchSection = (next) => changeView(() => { setSection(next); setEntry(null); setOriginal(null); setSearch(''); setStatus('all'); });
    const visible = useMemo(() => entries.filter(item => item.type === section && (status === 'all' || item.status === status) && `${item.title || ''} ${displayTitle(item) || ''} ${item.slug || ''}`.toLowerCase().includes(search.toLowerCase().trim())), [entries, section, search, status]);
    const save = (event) => { event.preventDefault(); run(async () => { const saved = await request(entry.id ? `/admin/entries/${entry.id}` : '/admin/entries', entry.id ? 'PUT' : 'POST', entry); const updated = { ...entry, id: saved.id }; setEntry(updated); setOriginal({ ...updated }); setSlugEdited(true); await load(); setMessage('Изменения сохранены.'); }); };
    const update = (key, value) => setEntry(current => ({ ...current, [key]: value, ...(key === 'title' && !slugEdited ? { slug: makeSlug(value) } : {}) }));
    const field = (key, label, options = {}) => <label className={options.wide ? 'admin-field-wide' : ''}>{label}{options.multiline ? <textarea rows={options.rows || 3} value={entry[key] ?? ''} onChange={e => update(key, e.target.value)} /> : <input type={options.type || 'text'} required={options.required} maxLength={options.maxLength} value={(key === 'title' ? displayTitle(entry) : entry[key]) ?? ''} onChange={e => { if (key === 'slug') setSlugEdited(true); update(key, e.target.value); }} />}{options.hint && <small>{options.hint}</small>}</label>;
    if (!authenticated) return <main className="admin-shell admin-login"><a className="admin-brand" href="/">Silver<span>Pass</span></a><h1>Вход в управление</h1>{message && <p className="admin-message" role="status">{message}</p>}<form onSubmit={e => { e.preventDefault(); run(async () => { await request('/admin/login', 'POST', credentials); window.location.reload(); }); }}><label>Электронная почта<input type="email" required autoComplete="username" value={credentials.email} onChange={e => setCredentials({ ...credentials, email: e.target.value })} /></label><label>Пароль<input type="password" required autoComplete="current-password" value={credentials.password} onChange={e => setCredentials({ ...credentials, password: e.target.value })} /></label><button className="admin-primary" disabled={busy}>Войти</button></form></main>;
    return <main className="admin-shell"><header className="admin-header"><div><a className="admin-brand" href="/">Silver<span>Pass</span></a><p>Управление сайтом</p></div><div className="admin-header-actions"><a href="/">Открыть сайт</a><button className="admin-quiet" type="button" onClick={() => changeView(() => run(async () => { await request('/admin/logout', 'POST'); window.location.reload(); }))}>Выйти</button></div></header>
        <div className="admin-layout"><aside className="admin-sidebar"><p>Материалы</p><nav aria-label="Разделы управления">{types.map(type => <button type="button" key={type} className={section === type ? 'is-active' : ''} aria-current={section === type ? 'page' : undefined} onClick={() => switchSection(type)}><span>{labels[type]}</span><span>{entries.filter(item => item.type === type).length}</span></button>)}<button type="button" className={section === 'tier-list' ? 'is-active' : ''} onClick={() => switchSection('tier-list')}><span>Тир-лист</span></button><button type="button" className={section === 'translations' ? 'is-active' : ''} aria-current={section === 'translations' ? 'page' : undefined} onClick={() => switchSection('translations')}><span>Тексты интерфейса</span></button></nav></aside>
        <div className="admin-content">{message && <p className="admin-message" role="status">{message}</p>}{section === 'tier-list' ? <TierEditor entries={entries} setMessage={setMessage} setTierDirty={setTierDirty} /> : section === 'translations' ? <><div className="admin-title"><div><h1>Тексты интерфейса</h1><p>Тексты кнопок, подписей и сообщений сайта.</p></div></div><label className="admin-search"><span className="admin-sr-only">Поиск текстов</span><input placeholder="Поиск по тексту или ключу" value={search} onChange={e => setSearch(e.target.value)} /></label><div className="admin-translations">{translations.filter(item => `${item.key} ${item.value}`.toLowerCase().includes(search.toLowerCase().trim())).map(item => <form key={item.key} onSubmit={e => { e.preventDefault(); run(async () => { await request(`/admin/translations/${encodeURIComponent(item.key)}`, 'PUT', { value: item.value }); setMessage('Текст сохранён.'); }); }}><label>{item.key}<textarea value={item.value} onChange={e => setTranslations(translations.map(row => row.key === item.key ? { ...row, value: e.target.value } : row))} /></label><button className="admin-quiet" disabled={busy}>Сохранить</button></form>)}</div></> : <><div className="admin-title"><div><h1>{labels[section]}</h1><p>{entries.filter(item => item.type === section).length} материалов</p></div><button className="admin-primary" type="button" onClick={() => openEntry(blank(section))}>+ Добавить</button></div><div className="admin-workspace"><section className="admin-list" aria-label="Список материалов"><div className="admin-list-tools"><label><span className="admin-sr-only">Поиск материалов</span><input placeholder="Поиск по названию" value={search} onChange={e => setSearch(e.target.value)} /></label><label><span className="admin-sr-only">Статус публикации</span><select value={status} onChange={e => setStatus(e.target.value)}><option value="all">Все статусы</option><option value="draft">Черновики</option><option value="published">Опубликованы</option></select></label></div><div className="admin-list-items">{visible.length ? visible.map(item => <button type="button" key={item.id} className={`admin-list-item ${entry?.id === item.id ? 'is-active' : ''}`} onClick={() => openEntry(item)}><strong>{displayTitle(item) || item.slug}</strong><span className={item.status === 'published' ? 'admin-published' : ''}>{t(item.status)}</span></button>) : <p className="admin-empty">Материалы не найдены.</p>}</div></section>
        {entry ? <form className="admin-editor" onSubmit={save}><div className="admin-editor-heading"><div><h2>{entry.id ? 'Редактирование' : 'Новый материал'}</h2><p>{dirty ? 'Есть несохранённые изменения' : entry.id ? 'Сохранено' : 'Черновик'}</p></div><button className="admin-primary" disabled={busy}>{busy ? 'Сохранение…' : 'Сохранить'}</button></div><div className="admin-fields">{field('title', entry.type === 'promo' ? 'Промокод' : 'Название', { required: true, maxLength: 255, wide: true, hint: entry.type === 'promo' ? 'Введите код так, как его должны копировать игроки.' : undefined })}{field('summary', entry.type === 'promo' ? 'Награды и условия' : 'Краткое описание', { multiline: true, wide: true, hint: entry.type === 'promo' ? 'Укажите награды, срок действия и особые условия: они отображаются в списке промокодов.' : undefined })}{entry.type === 'guide' && <CoverImageEditor key={entry.id ?? 'new-guide'} value={entry.cover_image ?? ''} onChange={value => update('cover_image', value)} />}{entry.type === 'character' && <fieldset className="admin-character-details admin-field-wide"><legend>Данные персонажа</legend>{[['bio', 'Биография'], ['combat', 'Навыки'], ['basic', 'Обычная атака']].map(([key, label]) => <ArticleEditor key={key} editorId={`character-${key}`} label={label} tableOfContents={false} value={entry.character_details?.[key] ?? ''} onChange={value => setEntry(current => ({ ...current, character_details: { ...(current.character_details || {}), [key]: value } }))} />)}</fieldset>}<ArticleEditor key={entry.id ?? `new-${section}`} value={entry.body ?? ''} onChange={value => update('body', value)} /><div className="admin-automation admin-field-wide"><button type="button" className="admin-quiet" disabled={!entry.body?.trim()} onClick={() => update('summary', entry.body.trim().replace(/\s+/g, ' ').slice(0, 200))}>Описание из содержания</button><button type="button" className="admin-quiet" disabled={!entry.title?.trim()} onClick={() => setEntry(current => ({ ...current, seo_title: displayTitle(current).slice(0, 255), seo_description: (current.summary || current.body || '').trim().replace(/\s+/g, ' ').slice(0, 160) }))}>Заполнить SEO</button></div><label>Статус публикации<select value={entry.status} onChange={e => update('status', e.target.value)}><option value="draft">Черновик</option><option value="published">Опубликован</option></select></label><label>Проверка информации<select value={entry.verification_status} onChange={e => update('verification_status', e.target.value)}><option value="unverified">Не проверено</option><option value="preliminary">Предварительно</option><option value="verified">Проверено</option></select></label>{field('source_url', 'Ссылка на источник', { type: 'url', wide: true })}<details className="admin-advanced admin-field-wide"><summary>Адрес и SEO</summary><div className="admin-fields">{field('slug', 'Адрес латиницей', { required: true, maxLength: 160, wide: true, hint: 'Создаётся из названия. Можно изменить вручную.' })}{field('seo_title', 'SEO-заголовок', { maxLength: 255, wide: true })}{field('seo_description', 'SEO-описание', { multiline: true, wide: true })}</div></details></div></form> : <div className="admin-editor admin-placeholder"><h2>Выберите материал</h2><p>Или добавьте новый материал в этот раздел.</p></div>}</div></>}</div></div></main>;
}

createRoot(document.getElementById('admin')).render(<Admin />);
