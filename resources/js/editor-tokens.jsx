import React, { useEffect, useState } from 'react';
import { request } from './admin-api';

export default function EditorTokens() {
    const [tokens, setTokens] = useState([]);
    const [name, setName] = useState('');
    const [expiresAt, setExpiresAt] = useState('');
    const [publish, setPublish] = useState(false);
    const [remove, setRemove] = useState(false);
    const [issued, setIssued] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const secure = window.location.protocol === 'https:';
    const load = async () => setTokens(await request('/admin/editor-tokens'));
    useEffect(() => { load().catch(error => setMessage(error.message)); }, []);
    const issue = async event => {
        event.preventDefault();
        setBusy(true);
        setMessage('');
        setIssued('');
        try {
            const scopes = ['read', 'write', 'media'];
            if (publish) scopes.push('publish');
            if (remove) scopes.push('delete');
            const result = await request('/admin/editor-tokens', 'POST', { name, expires_at: new Date(expiresAt).toISOString(), scopes });
            setIssued(result.token);
            setName('');
            await load();
        } catch (error) {
            setMessage(error.message);
        } finally {
            setBusy(false);
        }
    };
    const revoke = async token => {
        if (!window.confirm(`Отозвать токен «${token.name}»? Доступ редактора прекратится.`)) return;
        setBusy(true);
        setMessage('');
        try {
            await request(`/admin/editor-tokens/${token.id}`, 'DELETE');
            await load();
        } catch (error) {
            setMessage(error.message);
        } finally {
            setBusy(false);
        }
    };
    return <section className="admin-tokens">
        <div className="admin-title"><div><h1>Токены редакторов</h1><p>Выдавайте и отзывайте доступ к редактору.</p></div></div>
        {!secure && <p className="admin-message" role="alert">Для выпуска токена откройте админку по HTTPS. На локальном сайте нужен HTTPS-сервер с доверенным сертификатом.</p>}
        {message && <p className="admin-message" role="alert">{message}</p>}
        {issued && <div className="admin-token-secret" role="status"><strong>Скопируйте токен сейчас</strong><p>После закрытия раздела он больше не отобразится.</p><div><input aria-label="Новый токен" readOnly value={issued} onFocus={e => e.target.select()} /><button type="button" className="admin-quiet" onClick={() => navigator.clipboard.writeText(issued).then(() => setMessage('Токен скопирован.')).catch(() => setMessage('Выделите токен и скопируйте вручную.'))}>Копировать</button></div></div>}
        <form className="admin-token-form" onSubmit={issue}>
            <h2>Новый токен</h2>
            <div className="admin-fields"><label>Название<input value={name} onChange={e => setName(e.target.value)} required maxLength={100} placeholder="Например, Киви" /></label><label>Действует до<input type="datetime-local" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} required /></label></div>
            <p className="admin-token-note">По умолчанию: чтение, черновики и загрузка медиа.</p>
            <fieldset className="admin-token-permissions"><legend>Дополнительные права</legend><label><input type="checkbox" checked={publish} onChange={e => setPublish(e.target.checked)} /> Публикация и согласование</label><label><input type="checkbox" checked={remove} onChange={e => setRemove(e.target.checked)} /> Удаление материалов</label><small>Публикация также разрешает сразу изменять тексты интерфейса и тир-лист.</small></fieldset>
            <button className="admin-primary" disabled={busy || !secure}>{busy ? 'Сохранение…' : 'Выпустить токен'}</button>
        </form>
        <div className="admin-token-list"><h2>Выданные токены</h2>{tokens.length === 0 ? <p className="admin-empty">Токенов пока нет.</p> : tokens.map(token => {
            const scopes = typeof token.scopes === 'string' ? JSON.parse(token.scopes) : token.scopes;
            const expired = new Date(token.expires_at.replace(' ', 'T') + (token.expires_at.includes('T') ? '' : 'Z')) <= new Date();
            return <article key={token.id} className="admin-token-row"><div><strong>{token.name}</strong><p>{token.revoked_at ? 'Отозван' : expired ? 'Срок истёк' : 'Действует'} · до {new Date(token.expires_at.replace(' ', 'T') + (token.expires_at.includes('T') ? '' : 'Z')).toLocaleString('ru-RU')}</p><small>{scopes.includes('publish') ? 'Публикация разрешена' : 'Без публикации'}{scopes.includes('delete') ? ', удаление разрешено' : ''}</small></div>{!token.revoked_at && <button type="button" className="admin-quiet" disabled={busy} onClick={() => revoke(token)}>Отозвать</button>}</article>;
        })}</div>
    </section>;
}

