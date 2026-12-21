import React, { useEffect, useState } from 'react';
import { request } from './admin-api';

export default function SourceEvents({ banners = false }) {
    const [items, setItems] = useState([]);
    const [selected, setSelected] = useState('');
    const [fields, setFields] = useState({});
    const [message, setMessage] = useState('');
    const endpoint = banners ? '/admin/source-banners' : '/admin/source-events';
    const load = async () => setItems(await request(endpoint));
    useEffect(() => { load().catch(error => setMessage(error.message)); }, []);
    const item = items.find(row => row.id === selected);
    const choose = id => { setSelected(id); setFields(items.find(row => row.id === id)?.fields || {}); setMessage(''); };
    const run = async action => { try { await action(); await load(); } catch (error) { setMessage(error.message); } };
    return <section><h1>{banners ? 'Баннеры расписания' : 'События'}</h1><label>Исходная запись<select value={selected} onChange={e => choose(e.target.value)}><option value="">Выберите событие</option>{items.map(row => <option key={row.id} value={row.id}>{row.original.name}</option>)}</select></label>{message && <p role="status">{message}</p>}{item && <form onSubmit={e => { e.preventDefault(); run(async () => { await request(`${endpoint}/${item.id}`, 'PUT', fields); setMessage('Черновик сохранён.'); }); }}><div className="admin-fields">{(banners ? Object.keys(item.original).map(key => [key, ({ name: 'Название', image: 'Путь изображения', alt: 'Описание изображения', subtitle: 'Подпись', suffix: 'Дополнение подписи', rarity: 'Редкость', description: 'Описание', start: 'Начало периода', end: 'Окончание периода', period: 'Подпись периода', phase: 'Название периода', update: 'Подпись обновления' })[key]]) : [['name', 'Название'], ['start', 'Начало'], ['end', 'Окончание'], ['description', 'Описание']]).map(([key, label]) => <label key={key}>{label}<input value={fields[key] ?? ''} onChange={e => setFields({ ...fields, [key]: e.target.value || (['end', 'description', 'image', 'alt', 'subtitle', 'suffix', 'rarity'].includes(key) ? null : '') })} /></label>)}</div><button type="submit">Сохранить черновик</button>{item.entry_id && (item.status === 'draft' || item.revision_id) && <button type="button" onClick={() => run(async () => { await request(item.revision_id ? `/admin/revisions/${item.revision_id}/approve` : `/admin/entries/${item.entry_id}/publish`, 'POST'); setMessage('Опубликовано.'); })}>Опубликовать сохранённое</button>}</form>}</section>;
}
