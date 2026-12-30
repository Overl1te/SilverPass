export const DAY_MS = 86400000;
export const GAME_TIME_ZONE = 'Asia/Shanghai';

export const CATEGORIES = {
    version: 'Обновления', banner: 'Баннеры', banner_motive: 'Баннеры',
    event: 'Игровые события', story: 'Сюжет', reward: 'Подарки и награды',
    redeem_code: 'Промокоды', announcement: 'Архив', release: 'Архив', test: 'Архив',
    livestream: 'Архив', preload: 'Архив',
};
export const TYPE_NAMES = { ...CATEGORIES, banner: 'Баннер персонажа', banner_motive: 'Баннер мотива', event: 'Событие', reward: 'Награды', redeem_code: 'Промокод', version: 'Обновление' };
const dayOnly = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '');
export const isCalendarDate = dayOnly;
export function calendarDay(now, timeZone) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
    return Date.UTC(+parts.year,+parts.month-1,+parts.day) / DAY_MS;
}
export function eventDay(value, event, timeZone) {
    if (!value) return null;
    if (dayOnly(value) || event.server_time) return Date.parse(value.slice(0,10))/DAY_MS;
    const timestamp=Date.parse(value);
    return Number.isFinite(timestamp) ? calendarDay(timestamp,timeZone) : null;
}
export function eventState(event, now, timeZone) {
    const reference=event.server_time || dayOnly(event.start) || dayOnly(event.end);
    const day=calendarDay(now,GAME_TIME_ZONE);
    const from = reference ? (eventDay(event.start,event,GAME_TIME_ZONE) ?? Infinity) * DAY_MS : Date.parse(event.start);
    const until = event.end ? (reference ? (eventDay(event.end,event,GAME_TIME_ZONE)+1)*DAY_MS : Date.parse(event.end)) : null;
    const current = reference ? day * DAY_MS : now;
    if(current < from) return 'upcoming';
    if(until !== null) return current >= until ? 'ended' : 'active';
    if(event.availability === 'permanent' || event.type === 'story') return 'permanent';
    if(event.availability === 'milestone' || CATEGORIES[event.type]==='Архив') return current === from && reference ? 'active' : 'ended';
    return 'unknown';
}
export function countdownTarget(event, state) {
    if(event.server_time) return null;
    const value=state==='active' ? event.end : state==='upcoming' ? event.start : null;
    return value && !dayOnly(value) ? Date.parse(value) : null;
}
export function formatDate(value,event,timeZone) {
    if(!value) return '';
    const calendar=dayOnly(value);
    const date=event.server_time ? Date.parse(value.slice(0,10)) : Date.parse(value);
    if(!Number.isFinite(date)) return '';
    const formatted=new Intl.DateTimeFormat('ru-RU',{timeZone:calendar||event.server_time?'UTC':timeZone,dateStyle:'medium',...(!calendar&&!event.server_time?{timeStyle:'short'}:{})}).format(date);
    return event.server_time&&!calendar ? formatted+', '+value.slice(11,16)+' (сервер)' : formatted;
}
export function dateRange(event,timeZone) {
    const start=formatDate(event.start,event,timeZone);
    const end=formatDate(event.end,event,timeZone);
    return end ? start+' — '+end : event.availability==='milestone'||CATEGORIES[event.type]==='Архив' ? start : 'С '+start;
}
export function compactDuration(ms) {
    const sec=Math.max(0,Math.ceil(ms/1000)), hours=Math.floor(sec/3600);
    if(hours>=24) return Math.floor(hours/24)+' д '+hours%24+' ч';
    return hours+' ч '+Math.floor(sec/60)%60+' мин';
}
