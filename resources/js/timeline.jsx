import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DAY_MS, GAME_TIME_ZONE, CATEGORIES, TYPE_NAMES, calendarDay, eventDay, eventState, countdownTarget, dateRange, compactDuration } from './timeline-model.mjs';
import '../css/timeline.css';

const LOCAL_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || GAME_TIME_ZONE;
const LABELS = {active:'Идёт сейчас', upcoming:'Скоро', permanent:'Постоянно', unknown:'Срок уточняется', ended:'Завершено'};
const GROUPS = [
    ['active','Сейчас в игре','Не пропустите награды и сроки окончания.'],
    ['upcoming','Предстоящие события','Что запланировано дальше.'],
    ['permanent','Постоянный контент','Доступен после выполнения условий, без общего срока завершения.'],
    ['unknown','Срок уточняется','Проверьте доступность и срок получения в игре.'],
    ['ended','Архив','Прошедшие события, обновления и анонсы.'],
];
const dateLabel = day => new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'}).format(day*DAY_MS);
const daysInView=35;
const safeLink = value => typeof value==='string' && (/^https:\/\//.test(value)||/^\/(?!\/)/.test(value));
const imagePath = event => typeof event.image==='string' && /^\/(?:images\/|editor-media\/)/.test(event.image) ? event.image : null;
function timing(row, now) {
    const target=countdownTarget(row.event,row.state);
    if(target===null || !Number.isFinite(target)) return null;
    if(target<=now) return null;
    return (row.state==='upcoming'?'Начнётся через ':'Осталось ')+compactDuration(target-now);
}
function Badge({row}) {
    return <span className={'timeline-badge timeline-badge--'+row.state}><span aria-hidden="true"/>{LABELS[row.state]}</span>;
}
function Card({row,now,timeZone,onSelect}) {
    const e=row.event, image=imagePath(e), remaining=timing(row,now);
    return <article className={'timeline-card timeline-card--'+e.type}>
        {image&&<div className="timeline-card-art"><img src={image} alt="" loading="lazy" decoding="async"/></div>}
        <div className="timeline-card-copy">
            <div className="timeline-card-label"><span>{TYPE_NAMES[e.type]||'Событие'}</span><Badge row={row}/></div>
            <h3>{e.name}</h3>
            <p className="timeline-card-date">{dateRange(e,timeZone)}</p>
            {remaining&&<p className="timeline-card-timer">{remaining}</p>}
            {e.reward_summary&&<p className="timeline-card-reward"><span aria-hidden="true">◇</span> {e.reward_summary}</p>}
            <button type="button" className="timeline-details" onClick={()=>onSelect(row)} aria-label={'Подробнее: '+e.name}>Подробнее <span aria-hidden="true">↗</span></button>
        </div>
    </article>;
}
function Calendar({rows,now,timeZone,onSelect}) {
    const today=calendarDay(now,timeZone);
    const [offset,setOffset]=useState(0);
    const scroller=useRef(null);
    const first=today-7+offset,last=first+daysInView;
    const days=Array.from({length:daysInView},(_,index)=>first+index);
    useEffect(()=>{const viewport=scroller.current;if(viewport){const width=viewport.querySelector('.timeline-day')?.getBoundingClientRect().width||0;viewport.scrollLeft=offset===0?7*width:0}},[offset]);
    const inRange=rows.map(row=>{
        const start=eventDay(row.event.start,row.event,timeZone), end=eventDay(row.event.end,row.event,timeZone);
        return {...row,start,end:end===null?(row.event.availability==='permanent'?last:start+1):end+1};
    }).filter(row=>row.start!==null&&row.start<last&&row.end>first);
    const groups=Object.entries(CATEGORIES).map(([,name])=>name).filter((name,index,all)=>all.indexOf(name)===index);
    return <section className="timeline-calendar" aria-label="Календарь событий">
        <div className="timeline-calendar-head">
            <div><h2>{dateLabel(first)} — {dateLabel(last-1)}</h2><p>Полосы показывают дни события, точные сроки — в подробностях.</p></div>
            <div className="timeline-controls-actions"><button type="button" aria-label="На две недели назад" onClick={()=>setOffset(n=>n-14)}>←</button><button type="button" onClick={()=>setOffset(0)}>Сегодня</button><button type="button" aria-label="На две недели вперёд" onClick={()=>setOffset(n=>n+14)}>→</button></div>
        </div>
        <div className="timeline-scroll" ref={scroller} tabIndex={0} role="region" aria-label="Календарь, прокрутка по горизонтали">
            <div className="timeline-chart" style={{'--day-count':daysInView}}>
                <div className="timeline-days"><span className="timeline-calendar-label">Категория</span>{days.map(day=><span className={'timeline-day'+(day===today?' timeline-day--today':'')} key={day}>{dateLabel(day)}</span>)}</div>
                {groups.map(group=>{
                    const groupRows=inRange.filter(row=>CATEGORIES[row.event.type]===group).sort((a,b)=>a.start-b.start);
                    if(!groupRows.length)return null;
                    return <section className="timeline-calendar-group" key={group}>
                        <h3>{group}</h3>
                        {groupRows.map(row=><div className="timeline-calendar-row" key={row.id}>
                            <button type="button" className="timeline-calendar-label timeline-calendar-name" title={row.event.name} onClick={()=>onSelect(row)}>{row.event.name}</button>
                            <div className="timeline-calendar-cells">
                                {days.map((day,index)=><i key={day} aria-hidden="true" style={{gridColumn:index+1}} className={day===today?'timeline-day--today':''}/>)}
                                <div className={'timeline-slot timeline-slot--'+row.event.type} style={{gridColumn:(Math.max(first,row.start)-first+1)+' / '+(Math.min(last,row.end)-first+1)}}>
                                    <button type="button" className={'timeline-event timeline-event--'+row.state} onClick={()=>onSelect(row)} aria-label={row.event.name+', '+dateRange(row.event,timeZone)} title={row.event.name}>{row.event.name}</button>
                                </div>
                            </div>
                        </div>)}
                    </section>;
                })}
                {!inRange.length&&<p className="timeline-empty">Нет событий в этом периоде.</p>}
            </div>
        </div>
    </section>;
}

export default function Timeline({events}) {
    const [now,setNow]=useState(()=>Date.now());
    const [local,setLocal]=useState(true);
    const [view,setView]=useState('cards');
    const [category,setCategory]=useState('all');
    const [status,setStatus]=useState('current');
    const [query,setQuery]=useState('');
    const [selected,setSelected]=useState(null);
    const dialog=useRef(null);
    const returnFocus=useRef(null);
    const timeZone=local?LOCAL_TIME_ZONE:GAME_TIME_ZONE;
    useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),15000);return()=>clearInterval(timer)},[]);
    const rows=useMemo(()=>events.filter(e=>e.start&&Number.isFinite(Date.parse(e.start))).map((event,id)=>({event,id,state:eventState(event,now,timeZone)})),[events,now,timeZone]);
    const counts=Object.fromEntries(GROUPS.map(([key])=>[key,rows.filter(r=>r.state===key).length]));
    const categories=[...new Set(rows.map(r=>CATEGORIES[r.event.type]||'Архив'))];
    const visible=rows.filter(({event,state})=>(category==='all'||CATEGORIES[event.type]===category)&&(status==='all'||(status==='current'?state!=='ended':status===state))&&(!query.trim()||[event.name,event.description,event.reward_summary].filter(Boolean).join(' ').toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'))));
    const ordered=(arr,key)=>arr.sort((a,b)=>{
        const get=r=>key==='active'?(r.event.end||'9999'):(r.event.start||'9999');
        return key==='ended'?get(b).localeCompare(get(a)):get(a).localeCompare(get(b));
    });
    function open(row){returnFocus.current=document.activeElement;setSelected(row)}
    useEffect(()=>{if(selected&&dialog.current&&!dialog.current.open)dialog.current.showModal()},[selected]);
    function close(){setSelected(null);returnFocus.current?.focus()}
    const e=selected?.event;
    return <>
        <div className="timeline-summary">
            {[['active','Идёт сейчас'],['upcoming','Предстоит'],['permanent','Постоянные']].map(([key,label])=><button type="button" key={key} className={'timeline-summary-item'+(status===key?' is-selected':'')} onClick={()=>{setStatus(status===key?'current':key);setView('cards')}}><span>{label}</span><strong>{counts[key]}</strong><span aria-hidden="true">↗</span></button>)}
        </div>
        <div className="timeline-controls">
            <div className="timeline-controls-row">
                <div className="timeline-view-switch" role="group" aria-label="Вид ленты"><button type="button" aria-pressed={view==='cards'} onClick={()=>setView('cards')}>Карточки</button><button type="button" aria-pressed={view==='calendar'} onClick={()=>setView('calendar')}>Календарь</button></div>
                <label className="timeline-timezone"><input type="checkbox" checked={local} onChange={event=>setLocal(event.target.checked)}/> Местное время <small>({local?LOCAL_TIME_ZONE:'UTC+8'})</small></label>
            </div>
            <div className="timeline-filter-row">
                <label>Поиск<input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Название или награда"/></label>
                <label>Категория<select value={category} onChange={event=>setCategory(event.target.value)}><option value="all">Все категории</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
                <label>Статус<select value={status} onChange={event=>setStatus(event.target.value)}><option value="current">Актуальные и будущие</option><option value="all">Все события</option>{GROUPS.map(([key])=><option key={key} value={key}>{LABELS[key]}</option>)}</select></label>
                <button className="timeline-reset" type="button" onClick={()=>{setQuery('');setCategory('all');setStatus('current')}}>Сбросить</button>
            </div>
            <div className="timeline-filter-note"><span>Найдено: {visible.length}</span><span>Время сервера и даты без времени не переводятся автоматически. Проверьте сроки в игре.</span></div>
        </div>
        {view==='calendar'?<Calendar rows={visible} now={now} timeZone={timeZone} onSelect={open}/>:<div className="timeline-card-groups">
            {GROUPS.map(([key,title,description])=>{
                const members=ordered(visible.filter(r=>r.state===key),key);
                return members.length>0&&<section className="timeline-card-group" key={key}><header><div><h2>{title} <small>{members.length}</small></h2><p>{description}</p></div></header><div className="timeline-card-grid">{members.map(row=><Card row={row} key={row.id} now={now} timeZone={timeZone} onSelect={open}/>)}</div></section>;
            })}
            {!visible.length&&<p className="timeline-empty">Ничего не найдено. Измените фильтры.</p>}
        </div>}
        <dialog className="cookie-dialog timeline-dialog" ref={dialog} onClose={close} aria-labelledby="timeline-event-title">
            {e&&<>
                <div className="timeline-dialog-top"><Badge row={selected}/><form method="dialog"><button className="timeline-dialog-close" aria-label="Закрыть" type="submit">×</button></form></div>
                {imagePath(e)&&<img className="timeline-dialog-art" src={imagePath(e)} alt=""/>}
                <p className="eyebrow">{TYPE_NAMES[e.type]||'Событие'}</p><h2 id="timeline-event-title">{e.name}</h2>
                <p className="timeline-card-date">{dateRange(e,timeZone)}</p>
                {e.server_time&&<p className="tool-note">Указано время игрового сервера. Для разных регионов сверяйте часы в игре.</p>}
                {!e.end&&selected.state==='unknown'&&<p className="tool-note">Общий срок окончания не объявлен.</p>}
                <p>{e.description||'Подробности пока не опубликованы.'}</p>
                {e.reward_summary&&<div className="timeline-dialog-info"><strong>{e.type.startsWith('banner')?'На баннере':'Награды'}</strong><p>{e.reward_summary}</p></div>}
                {e.conditions&&<div className="timeline-dialog-info"><strong>Условия участия</strong><p>{e.conditions}</p></div>}
                {e.status&&<p className="tool-note">{e.status}</p>}
                <div className="timeline-dialog-links">
                    {safeLink(e.link)&&<a href={e.link}>Открыть подробности ↗</a>}
                    {safeLink(e.source_url)&&<a href={e.source_url} target="_blank" rel="noopener noreferrer">Источник ↗</a>}
                </div>
                <form method="dialog"><button className="archive-button" type="submit">Закрыть</button></form>
            </>}
        </dialog>
    </>;
}
