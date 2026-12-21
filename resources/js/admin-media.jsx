import React, { useEffect, useState } from 'react';
import { request } from './admin-api';

export default function AdminMedia() {
    const [items, setItems] = useState([]);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const load = async () => setItems(await request('/admin/media'));
    useEffect(() => { load().catch(error => setMessage(error.message)); }, []);
    const upload = async event => {
        event.preventDefault();
        const form = event.currentTarget;
        setBusy(true);
        setMessage('');
        try {
            await request('/admin/media', 'POST', new FormData(form));
            form.reset();
            await load();
            setMessage('Файл добавлен.');
        } catch (error) {
            setMessage(error.message);
        } finally {
            setBusy(false);
        }
    };
    return <section>
        <div className="admin-title"><div><h1>Медиа</h1><p>Файлы, доступные редакторам.</p></div></div>
        {message && <p className="admin-message" role="status">{message}</p>}
        <form className="admin-token-form" onSubmit={upload}>
            <div className="admin-fields"><label>Файл<input type="file" name="file" required /></label><label>Название<input name="title" maxLength={255} /></label><label>Описание изображения<input name="alt" maxLength={255} /></label></div>
            <button className="admin-primary" disabled={busy}>{busy ? 'Загрузка…' : 'Добавить файл'}</button>
        </form>
        <div className="admin-token-list">{items.map(item => <article className="admin-token-row" key={item.id}>
            <div>{item.mime.startsWith('image/') && <img src={item.url} alt={item.alt} width="96" />}<strong>{item.title || item.url}</strong><p>{item.mime} · {Math.ceil(item.size / 1024)} КБ</p><input aria-label="Адрес файла" readOnly value={item.url} onFocus={event => event.target.select()} /></div>
        </article>)}{items.length === 0 && <p className="admin-empty">Файлов пока нет.</p>}</div>
    </section>;
}
