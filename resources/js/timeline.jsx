import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

/*! @license Timeline layout adapted from Paimon.moe
 *
 * MIT License
 *
 * Copyright (c) 2021 Made Baruna
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
const dayMs = 86400000;
const gameZone = 'Asia/Shanghai';
const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const calendarDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', timeZone: 'UTC' });
const month = new Intl.DateTimeFormat('ru-RU', { month: 'long', timeZone: 'UTC' });

function makeClock(zone) {
    return new Intl.DateTimeFormat('ru-RU', {
        timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
}

function getClockPosition(clock, value) {
    const parts = Object.fromEntries(clock.formatToParts(value).map(({ type, value }) => [type, value]));
    const position = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) / dayMs;
    return { position, time: [parts.hour, parts.minute, parts.second].join(':') };
}

function getPosition(value, clock) {
    if (!value) return null;
    const time = Date.parse(value);
    if (!Number.isFinite(time)) return null;
    return value.length === 10 ? time / dayMs : getClockPosition(clock, time).position;
}

function buildTimeline(events, clock, currentDay) {
    const entries = [];
    for (const [id, event] of events.entries()) {
        const start = getPosition(event.start, clock);
        if (start === null) continue;
        const end = getPosition(event.end, clock);
        entries.push({ ...event, id, startDay: start, endDay: end === null ? null : end + Number(event.end.length === 10) });
    }

    const tracks = [];
    for (const type of [['version'], ['banner'], ['banner_motive'], ['redeem_code'], null]) {
        const lanes = [];
        const group = entries.filter((event) => type ? type.includes(event.type) : !['version', 'banner', 'banner_motive', 'redeem_code'].includes(event.type));
        for (const event of group.sort((a, b) => a.startDay - b.startDay)) {
            const firstFree = lanes.find((lane) => lane.end <= event.startDay);
            const end = Math.max(event.endDay ?? event.startDay + 8, event.startDay + 1);
            if (firstFree) {
                firstFree.events.push(event);
                firstFree.end = end;
            } else {
                lanes.push({ events: [event], end });
            }
        }
        tracks.push(...lanes.map((lane) => lane.events));
    }

    const first = Math.floor(Math.min(currentDay - 24, ...entries.map((event) => event.startDay - 10)));
    const last = Math.ceil(Math.max(currentDay + 28, ...entries.map((event) => (event.endDay ?? event.startDay) + 10)));
    return { first, last, tracks };
}

function formatDate(value, zone) {
    if (value.length === 10) return calendarDate.format(Date.parse(value));
    return new Intl.DateTimeFormat('ru-RU', { timeZone: zone, dateStyle: 'long', timeStyle: 'short' }).format(Date.parse(value));
}

function formatRemaining(milliseconds) {
    const total = Math.ceil(milliseconds / 1000);
    const hours = Math.floor(total / 3600);
    if (hours >= 24) return [Math.floor(hours / 24), ' д ', hours % 24, ' ч'].join('');
    return [hours, Math.floor(total / 60) % 60, total % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

export default function Timeline({ events }) {
    const [local, setLocal] = useState(true);
    const [now, setNow] = useState(Date.now);
    const [selected, setSelected] = useState(null);
    const scroll = useRef(null);
    const dialog = useRef(null);
    const zone = local ? browserZone : gameZone;
    const clock = useMemo(() => makeClock(zone), [zone]);
    const current = getClockPosition(clock, now);
    const currentDay = Math.floor(current.position);
    const timeline = useMemo(() => buildTimeline(events, clock, currentDay), [events, clock, currentDay]);
    const days = timeline.last - timeline.first;

    const dayLabels = useMemo(() => Array.from({ length: days }, (_, index) => {
        const date = new Date((timeline.first + index) * dayMs);
        const label = !index || date.getUTCDate() === 1 ? <b>{month.format(date)}</b> : weekday.format(date);
        return <div className="timeline-day" key={index}><span>{label}</span><strong>{date.getUTCDate()}</strong></div>;
    }), [timeline.first, days]);

    function goToToday() {
        const viewport = scroll.current;
        const dayWidth = viewport.querySelector('.timeline-day').offsetWidth;
        viewport.scrollLeft = (getClockPosition(clock, Date.now()).position - timeline.first) * dayWidth - viewport.clientWidth / 2;
    }

    useLayoutEffect(goToToday, [zone]);

    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        const viewport = scroll.current;
        function wheel(event) {
            if (event.ctrlKey || event.shiftKey || !event.deltaY || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
            const previous = viewport.scrollLeft;
            viewport.scrollLeft += event.deltaY * [1, 40, viewport.clientWidth][event.deltaMode];
            if (viewport.scrollLeft !== previous) event.preventDefault();
        }
        viewport.addEventListener('wheel', wheel, { passive: false });
        return () => viewport.removeEventListener('wheel', wheel);
    }, []);

    useLayoutEffect(() => {
        if (selected && !dialog.current.open) dialog.current.showModal();
    }, [selected]);

    return <>
        <div className="timeline-controls">
            <label><input type="checkbox" checked={local} onChange={(event) => setLocal(event.target.checked)} /> Показывать по местному времени <span>({local ? browserZone : 'UTC+8'})</span></label>
            <div className="timeline-controls-actions">
                <button type="button" aria-label="На неделю назад" onClick={() => { scroll.current.scrollLeft -= scroll.current.querySelector('.timeline-day').offsetWidth * 7; }}>←</button>
                <button type="button" onClick={goToToday}>Сегодня</button>
                <button type="button" aria-label="На неделю вперёд" onClick={() => { scroll.current.scrollLeft += scroll.current.querySelector('.timeline-day').offsetWidth * 7; }}>→</button>
            </div>
        </div>
        <div className="timeline-scroll" ref={scroll} tabIndex={0} role="region" aria-label="Календарь событий, прокручивается по горизонтали">
            <div className="timeline-chart" style={{ '--day-count': days, '--track-count': timeline.tracks.length }}>
                <div className="timeline-days" aria-hidden="true">{dayLabels}</div>
                {timeline.tracks.map((track, index) => <div className="timeline-track" key={index} style={{ '--track': index }}>
                    {track.map((event) => {
                        const exactEnd = event.end?.length > 10 ? Date.parse(event.end) : null;
                        const exactStart = event.start.length > 10 ? Date.parse(event.start) : null;
                        const activeEnd = exactEnd && current.position >= event.startDay && now < exactEnd;
                        const timer = activeEnd ? exactEnd - now : exactStart && now < exactStart ? exactStart - now : null;
                        return <div key={event.id} className={`timeline-slot timeline-slot--${event.type}${event.variant ? ` timeline-slot--${event.variant}` : ''}${event.endDay === null ? ' timeline-slot--point' : ''}`} style={{ '--event-offset': event.startDay - timeline.first, '--event-length': (event.endDay ?? event.startDay) - event.startDay, '--event-image': event.image ? `url('${event.image}')` : undefined }}>
                            <button className="timeline-event" type="button" onClick={() => setSelected(event)} aria-label={`${event.name}, ${formatDate(event.start, zone)}`}>
                                {event.endDay === null && <i aria-hidden="true" />}<span className="timeline-event-name">{event.name}</span>
                                {timer !== null && <span className="timeline-countdown" title={activeEnd ? 'До окончания' : 'До начала'}>{formatRemaining(timer)}</span>}
                            </button>
                        </div>;
                    })}
                </div>)}
                <div className="timeline-now" aria-hidden="true" style={{ '--now-offset': current.position - timeline.first }}><time>{current.time}</time></div>
            </div>
        </div>
        <dialog className="cookie-dialog timeline-dialog" ref={dialog} onClose={() => setSelected(null)} aria-labelledby="timeline-event-title">
            {selected && <>
                <h2 id="timeline-event-title">{selected.name}</h2>
                <p>{formatDate(selected.start, zone)}{selected.end && ` — ${formatDate(selected.end, zone)}`}</p>
                {selected.type.startsWith('banner') && selected.start && !selected.end && <p>Дата окончания не объявлена.</p>}
                <p>{selected.description || 'Описание события уточняется.'}</p>
                <p className="tool-note">{selected.status || 'Описание события уточняется.'}</p>
                <form method="dialog"><button className="archive-button">Закрыть</button></form>
            </>}
        </dialog>
    </>;
}
