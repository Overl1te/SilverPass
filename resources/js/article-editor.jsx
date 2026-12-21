import React, { useEffect, useRef, useState } from 'react';
import { request } from './admin-api';

export function ArticleEditor({ value, onChange, label = 'Содержание', editorId = 'article-body', tableOfContents = true }) {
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
            const result = await request('/admin/images', 'POST', data);
            if (textarea.current?.isConnected) insert('\n\n![Описание изображения](' + result.url + ')\n\n');
        } catch (err) { setError(err.message); } finally { setUploading(false); }
    };
    return <div className="admin-article admin-field-wide"><div className="admin-article-heading"><label htmlFor={editorId}>{label}</label><div><button type="button" className="admin-quiet" onClick={() => setPreview(null)} aria-pressed={preview === null}>Редактор</button><button type="button" className="admin-quiet" disabled={uploading} onClick={showPreview} aria-pressed={preview !== null}>Предпросмотр</button></div></div><fieldset className="admin-toolbar" aria-label="Форматирование текста" disabled={uploading} hidden={preview !== null}><button type="button" onClick={() => insert('\n\n## ', '\n\n', 'Заголовок')}>Заголовок</button><button type="button" onClick={() => insert('\n\n### ', '\n\n', 'Подзаголовок')}>Подзаголовок</button><button type="button" onClick={() => insert('**', '**', 'Текст')}>Жирный</button><button type="button" onClick={() => insert('*', '*', 'Текст')}>Курсив</button><button type="button" onClick={() => insert('\n\n- ', '\n- Пункт\n', 'Пункт')}>Список</button><button type="button" onClick={() => insert('\n\n1. ', '\n2. Пункт\n', 'Пункт')}>Нумерация</button><button type="button" onClick={() => insert('[', '](https://example.com)', 'Текст ссылки')}>Ссылка</button><button type="button" disabled={uploading} onClick={() => upload.current.click()}>{uploading ? 'Загрузка…' : 'Изображение'}</button><button type="button" onClick={() => { const raw = window.prompt('Ссылка на изображение (https://)'); if (!raw) return; try { const url = new URL(raw); if (url.protocol !== 'https:') throw new Error(); insert('\n\n![Описание изображения](' + url.href.replace(/\)/g, '%29') + ')\n\n'); } catch { setError('Введите корректную ссылку на изображение, начинающуюся с https://.'); } }}>Изображение по ссылке</button><button type="button" onClick={() => { const raw = window.prompt('Ссылка на видео YouTube'); if (!raw) return; try { const url = new URL(raw); let id = ''; if (url.protocol !== 'https:') throw new Error(); if (url.hostname === 'youtu.be') id = url.pathname.slice(1); else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) id = url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:shorts|embed)\/([A-Za-z0-9_-]{11})$/)?.[1]; if (!/^[A-Za-z0-9_-]{11}$/.test(id || '')) throw new Error(); insert('\n\n[Видео](https://youtu.be/' + id + ')\n\n'); } catch { setError('Введите корректную ссылку на видео YouTube.'); } }}>Видео YouTube</button><input ref={upload} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={uploadImage} /></fieldset><div hidden={preview !== null}><textarea id={editorId} ref={textarea} rows="18" disabled={uploading} value={value} onChange={e => onChange(e.target.value)} placeholder="Начните писать статью…" /><p className="admin-article-hint">Выделите текст и выберите форматирование. Изображение добавляется в место курсора.</p></div>{preview !== null && <div className="entry-body admin-article-preview" dangerouslySetInnerHTML={{ __html: preview || '<p>Статья пока пуста.</p>' }} />}{error && <p role="alert">{error}</p>}</div>;
}

export function CoverImageEditor({ value, onChange }) {
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [media, setMedia] = useState([]);
    const active = useRef(true);
    useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
    useEffect(() => { request('/admin/media').then(items => { if (active.current) setMedia(items.filter(item => item.mime.startsWith('image/'))); }).catch(err => { if (active.current) setError(err.message); }); }, []);
    const upload = async (event) => {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        setUploading(true); setError('');
        try {
            const data = new FormData();
            data.append('image', file);
            const result = await request('/admin/images', 'POST', data);
            if (active.current) onChange(result.url);
        } catch (err) {
            if (active.current) setError(err.message);
        } finally {
            if (active.current) setUploading(false);
        }
    };
    return <fieldset className="admin-cover admin-field-wide"><legend>Обложка статьи</legend>{value && <img src={value} alt="Предпросмотр обложки" />}<label>{uploading ? 'Загрузка…' : value ? 'Заменить изображение' : 'Загрузить изображение'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading} onChange={upload} /></label>{media.length > 0 && <label>Выбрать из медиатеки<select value={media.some(item => item.url === value) ? value : ''} onChange={event => onChange(event.target.value)}><option value="">Выберите изображение</option>{media.map(item => <option key={item.id} value={item.url}>{item.title || item.url}</option>)}</select></label>}{value && <button type="button" className="admin-quiet" disabled={uploading} onClick={() => onChange('')}>Убрать обложку</button>}<small>JPEG, PNG, WebP или GIF до 5 МБ. После загрузки сохраните материал.</small>{error && <p role="alert">{error}</p>}</fieldset>;
}

