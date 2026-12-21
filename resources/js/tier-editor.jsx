import React, { useEffect, useRef, useState } from 'react';
import { request } from './admin-api';

const tierRoles = { dps: 'Основной урон', breaker: 'Пробитие', support: 'Поддержка', survival: 'Выживание' };
export default function TierEditor({ entries, setMessage, setTierDirty, displayTitle }) {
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
