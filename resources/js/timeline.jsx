import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatDate } from './timeline-model.mjs';

const DAY_MS = 86400000;
const GAME_TIME_ZONE = 'Asia/Shanghai';
const LOCAL_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const TRACK_GROUPS = [['version'], ['banner'], ['banner_motive'], ['redeem_code', 'reward']];
const groupedTypes = new Set(TRACK_GROUPS.flat());
const calendarWeekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', timeZone: 'UTC' });
const calendarMonth = new Intl.DateTimeFormat('ru-RU', { month: 'long', timeZone: 'UTC' });

function createZoneClock(timeZone) {
    return new Intl.DateTimeFormat('ru-RU', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
}

function readZoneClock(clock, timestamp) {
    const fields = {};
    for (const { type, value } of clock.formatToParts(timestamp)) {
        fields[type] = value;
    }
    const dayNumber = Date.UTC(
        Number(fields.year),
        Number(fields.month) - 1,
        Number(fields.day),
        Number(fields.hour),
        Number(fields.minute),
        Number(fields.second),
    ) / DAY_MS;
    return { dayNumber, clockText: `${fields.hour}:${fields.minute}:${fields.second}` };
}

function resolveDayNumber(value, clock, event) {
    if (!value) return null;
    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp)) return null;
    if (event.server_time && value.length > 10) return Date.parse(value.slice(0, 10)) / DAY_MS + Number(value.slice(11, 13)) / 24 + Number(value.slice(14, 16)) / 1440;
    return value.length === 10 ? timestamp / DAY_MS : readZoneClock(clock, timestamp).dayNumber;
}

function arrangeTracks(events, clock, today) {
    const prepared = [];
    events.forEach((event, index) => {
        const fromDay = resolveDayNumber(event.start, clock, event);
        if (fromDay === null) return;
        const endDay = resolveDayNumber(event.end, clock, event);
        prepared.push({
            ...event,
            key: index,
            fromDay,
            toDay: endDay === null ? null : endDay + Number(event.end.length === 10),
        });
    });

    const tracks = [];
    for (const group of [...TRACK_GROUPS, null]) {
        const members = prepared
            .filter((event) => group ? group.includes(event.type) : !groupedTypes.has(event.type))
            .sort((left, right) => left.fromDay - right.fromDay);
        const rows = [];
        for (const event of members) {
            const until = Math.max(event.toDay ?? event.fromDay + 8, event.fromDay + 1);
            const row = rows.find((candidate) => candidate.until <= event.fromDay);
            if (row) {
                row.items.push(event);
                row.until = until;
            } else {
                rows.push({ items: [event], until });
            }
        }
        for (const row of rows) tracks.push(row.items);
    }

    const first = Math.floor(Math.min(today - 24, ...prepared.map((event) => event.fromDay - 10)));
    const last = Math.ceil(Math.max(today + 28, ...prepared.map((event) => (event.toDay ?? event.fromDay) + 10)));
    return { first, last, tracks };
}

function formatEventDate(value, timeZone, event) {
    return formatDate(value, event, timeZone);
}

function formatCountdown(milliseconds) {
    const seconds = Math.ceil(milliseconds / 1000);
    const hours = Math.floor(seconds / 3600);
    if (hours >= 24) return `${Math.floor(hours / 24)} д ${hours % 24} ч`;
    return [hours, Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

export default function Timeline({ events }) {
    const [useLocalTime, setUseLocalTime] = useState(true);
    const [now, setNow] = useState(() => Date.now());
    const [selected, setSelected] = useState(null);
    const scroller = useRef(null);
    const detailDialog = useRef(null);
    const timeZone = useLocalTime ? LOCAL_TIME_ZONE : GAME_TIME_ZONE;
    const clock = useMemo(() => createZoneClock(timeZone), [timeZone]);
    const current = readZoneClock(clock, now);
    const today = Math.floor(current.dayNumber);
    const layout = useMemo(() => arrangeTracks(events, clock, today), [events, clock, today]);
    const dayCount = layout.last - layout.first;

    const dayCells = useMemo(() => Array.from({ length: dayCount }, (_, index) => {
        const date = new Date((layout.first + index) * DAY_MS);
        const label = !index || date.getUTCDate() === 1
            ? <b>{calendarMonth.format(date)}</b>
            : calendarWeekday.format(date);
        return <div className="timeline-day" key={index}><span>{label}</span><strong>{date.getUTCDate()}</strong></div>;
    }), [layout.first, dayCount]);

    const dayWidth = () => scroller.current?.querySelector('.timeline-day')?.offsetWidth ?? 0;

    function goToToday() {
        const viewport = scroller.current;
        if (!viewport) return;
        const position = readZoneClock(clock, Date.now()).dayNumber;
        viewport.scrollLeft = (position - layout.first) * dayWidth() - viewport.clientWidth / 2;
    }

    function moveByDays(days) {
        const viewport = scroller.current;
        if (viewport) viewport.scrollLeft += dayWidth() * days;
    }

    useLayoutEffect(goToToday, [timeZone]);

    useEffect(() => {
        const viewport = scroller.current;
        if (!viewport || !window.ResizeObserver) return;
        let width = viewport.clientWidth;
        let column = dayWidth();
        const observer = new ResizeObserver(() => {
            const nextWidth = viewport.clientWidth;
            const nextColumn = dayWidth();
            if (width && column && nextWidth && nextColumn && (width !== nextWidth || column !== nextColumn)) {
                const center = (viewport.scrollLeft + width / 2) / column;
                viewport.scrollLeft = center * nextColumn - nextWidth / 2;
            }
            width = nextWidth;
            column = nextColumn;
        });
        observer.observe(viewport);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const viewport = scroller.current;
        if (!viewport) return;
        function onWheel(event) {
            if (event.ctrlKey || event.shiftKey || !event.deltaY || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
            // With tall tracks, keep native vertical scrolling. Horizontal touch gestures stay native.
            if (viewport.scrollHeight > viewport.clientHeight + 1) return;
            const before = viewport.scrollLeft;
            const multiplier = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? viewport.clientWidth : 1;
            viewport.scrollLeft += event.deltaY * multiplier;
            if (viewport.scrollLeft !== before) event.preventDefault();
        }
        viewport.addEventListener('wheel', onWheel, { passive: false });
        return () => viewport.removeEventListener('wheel', onWheel);
    }, []);

    useEffect(() => {
        const viewport = scroller.current;
        if (!viewport) return;
        let drag = null;
        let suppressClick = false;

        function finishDrag(event) {
            if (!drag || (event?.pointerId !== undefined && event.pointerId !== drag.id)) return;
            const id = drag.id;
            drag = null;
            viewport.classList.remove('is-dragging');
            if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
        }

        function onPointerDown(event) {
            if (!event.isPrimary) return;
            finishDrag();
            suppressClick = false;
            // Keep native touch scrolling and the scrollbar behaviour unchanged.
            if (event.pointerType !== 'mouse' || event.button !== 0
                || !event.target.closest('.timeline-chart')) return;
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: viewport.scrollLeft, active: false };
        }

        function onPointerMove(event) {
            if (!drag || drag.id !== event.pointerId) return;
            if (!(event.buttons & 1)) {
                finishDrag(event);
                return;
            }
            const dx = event.clientX - drag.x;
            const dy = event.clientY - drag.y;
            if (!drag.active) {
                if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
                if (Math.abs(dx) < Math.abs(dy)) {
                    finishDrag(event);
                    return;
                }
                drag.active = true;
                suppressClick = true;
                viewport.classList.add('is-dragging');
                viewport.setPointerCapture(event.pointerId);
            }
            event.preventDefault();
            viewport.scrollLeft = drag.left - dx;
        }

        function onClick(event) {
            if (!suppressClick || event.detail === 0) return;
            // A drag started on an event button must not open its detail dialog.
            suppressClick = false;
            event.preventDefault();
            event.stopPropagation();
        }

        viewport.addEventListener('pointerdown', onPointerDown);
        viewport.addEventListener('lostpointercapture', finishDrag);
        viewport.addEventListener('click', onClick, true);
        window.addEventListener('pointermove', onPointerMove, { passive: false });
        window.addEventListener('pointerup', finishDrag);
        window.addEventListener('pointercancel', finishDrag);
        window.addEventListener('blur', finishDrag);
        return () => {
            finishDrag();
            viewport.removeEventListener('pointerdown', onPointerDown);
            viewport.removeEventListener('lostpointercapture', finishDrag);
            viewport.removeEventListener('click', onClick, true);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', finishDrag);
            window.removeEventListener('pointercancel', finishDrag);
            window.removeEventListener('blur', finishDrag);
        };
    }, []);

    useLayoutEffect(() => {
        if (selected && detailDialog.current && !detailDialog.current.open) {
            detailDialog.current.showModal();
        }
    }, [selected]);

    return <>
        <div className="timeline-controls">
            <label><input type="checkbox" aria-label="Показывать по местному времени" checked={useLocalTime} onChange={(event) => setUseLocalTime(event.target.checked)} /><span className="timeline-time-long">Показывать по местному времени</span><span className="timeline-time-short" aria-hidden="true">Местное время</span><span className="timeline-time-zone" title={useLocalTime ? LOCAL_TIME_ZONE : 'UTC+8'}>({useLocalTime ? LOCAL_TIME_ZONE : 'UTC+8'})</span></label>
            <div className="timeline-controls-actions">
                <button type="button" aria-label="На неделю назад" onClick={() => moveByDays(-7)}>←</button>
                <button type="button" onClick={goToToday}>Сегодня</button>
                <button type="button" aria-label="На неделю вперёд" onClick={() => moveByDays(7)}>→</button>
            </div>
        </div>
        <div className="timeline-scroll" ref={scroller} tabIndex={0} role="region" aria-label="Календарь событий, прокручивается по горизонтали">
            <div className="timeline-chart" style={{ '--day-count': dayCount, '--track-count': layout.tracks.length }}>
                <div className="timeline-days" aria-hidden="true">{dayCells}</div>
                {layout.tracks.map((track, index) => <div className="timeline-track" key={index} style={{ '--track': index }}>
                    {track.map((event) => {
                        const exactEnd = event.end?.length > 10 ? Date.parse(event.end) : null;
                        const exactStart = event.start.length > 10 ? Date.parse(event.start) : null;
                        const running = exactEnd !== null && (exactStart === null ? current.dayNumber >= event.fromDay : now >= exactStart) && now < exactEnd;
                        const remaining = running ? exactEnd - now : exactStart !== null && now < exactStart ? exactStart - now : null;
                        const countdown = remaining === null ? null : event.server_time ? `≈${remaining >= DAY_MS ? Math.ceil(remaining / DAY_MS) + ' д' : Math.ceil(remaining / 3600000) + ' ч'}` : formatCountdown(remaining);
                        return <div key={event.key} className={`timeline-slot timeline-slot--${event.type}${event.variant ? ` timeline-slot--${event.variant}` : ''}${event.toDay === null ? ' timeline-slot--point' : ''}`} style={{ '--event-offset': event.fromDay - layout.first, '--event-length': (event.toDay ?? event.fromDay) - event.fromDay, '--event-image': event.image ? `url('${event.image}')` : undefined }}>
                            <button className="timeline-event" type="button" onClick={() => setSelected(event)} aria-label={`${event.name}, ${formatEventDate(event.start, timeZone, event)}`}>
                                {event.toDay === null && <i aria-hidden="true" />}<span className="timeline-event-name">{event.name}</span>
                                {countdown !== null && <span className="timeline-countdown" title={event.server_time ? 'Ориентировочно по UTC+8; сверяйте часы в игре' : running ? 'До окончания' : 'До начала'}>{countdown}</span>}
                            </button>
                        </div>;
                    })}
                </div>)}
                <div className="timeline-now" aria-hidden="true" style={{ '--now-offset': current.dayNumber - layout.first }}><time>{current.clockText}</time></div>
            </div>
        </div>
        <dialog className="cookie-dialog timeline-dialog" ref={detailDialog} onClose={() => setSelected(null)} aria-labelledby="timeline-event-title">
            {selected && <>
                <h2 id="timeline-event-title">{selected.name}</h2>
                <p>{formatEventDate(selected.start, timeZone, selected)}{selected.end && ` — ${formatEventDate(selected.end, timeZone, selected)}`}</p>
                {selected.type.startsWith('banner') && selected.start && !selected.end && <p>Дата окончания не объявлена.</p>}
                {selected.server_time && <p className="tool-note">Время игрового сервера. Для разных регионов сверяйте часы в игре.</p>}
                <p>{selected.description || 'Описание события уточняется.'}</p>
                {selected.reward_summary && <p><strong>{selected.type.startsWith('banner') ? 'На баннере' : 'Награды'}:</strong> {selected.reward_summary}</p>}
                {selected.conditions && <p><strong>Условия:</strong> {selected.conditions}</p>}
                {selected.link && /^(?:https:\/\/|\/(?!\/))/.test(selected.link) && <p><a href={selected.link}>Подробнее ↗</a></p>}
                {selected.source_url && /^https:\/\//.test(selected.source_url) && <p><a href={selected.source_url} target="_blank" rel="noopener noreferrer">Источник ↗</a></p>}
                {selected.status && <p className="tool-note">{selected.status}</p>}
                <form method="dialog"><button className="archive-button">Закрыть</button></form>
            </>}
        </dialog>
    </>;
}
