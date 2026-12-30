import test from 'node:test';
import assert from 'node:assert/strict';
import {eventState,eventDay,countdownTarget,formatDate,calendarDay,GAME_TIME_ZONE} from '../resources/js/timeline-model.mjs';
const ms = value=>Date.parse(value);
const local = 'Europe/Moscow';
test('exact global deadlines convert using local timezone and are exclusive at end',()=>{
    const event={type:'reward',start:'2026-12-14T11:00:00+08:00',end:'2027-01-04T12:00:00+08:00'};
    assert.equal(eventState(event,ms('2026-12-30T12:00:00Z'),local),'active');
    assert.equal(eventState(event,ms('2027-01-04T04:00:00Z'),local),'ended');
    assert.equal(countdownTarget(event,'active'),ms(event.end));
    assert.match(formatDate(event.end,event,local),/07:00/);
});
test('server-relative events keep announced clocks and never claim an exact countdown',()=>{
    const event={type:'event',server_time:true,start:'2026-12-31T04:00:00+08:00',end:'2027-01-14T03:59:59+08:00'};
    assert.equal(eventState(event,ms('2026-12-30T12:00:00Z'),local),'upcoming');
    assert.equal(countdownTarget(event,'upcoming'),null);
    assert.match(formatDate(event.start,event,local),/04:00 \(сервер\)/);
    assert.equal(eventDay(event.start,event,local),calendarDay(ms('2026-12-31T01:00:00Z'),GAME_TIME_ZONE));
    assert.equal(eventState(event,ms('2027-01-13T23:00:00Z'),local),'active');
    assert.equal(eventState(event,ms('2027-01-14T16:00:00Z'),local),'ended');
});
test('permanent content is distinct from events with unknown deadlines and archive',()=>{
    const now=ms('2026-12-30T12:00:00Z'), start='2026-12-14';
    assert.equal(eventState({type:'event',start,availability:'permanent'},now,local),'permanent');
    assert.equal(eventState({type:'event',start},now,local),'unknown');
    assert.equal(eventState({type:'announcement',start},now,local),'ended');
    assert.equal(eventState({type:'event',start:'2027-01-25',availability:'permanent'},now,local),'upcoming');
});
test('date-only event includes the final calendar day without artificial countdown',()=>{
    const event={type:'event',start:'2027-01-17',end:'2027-01-24'};
    assert.equal(eventState(event,ms('2027-01-24T11:00:00Z'),local),'active');
    assert.equal(eventState(event,ms('2027-01-24T16:00:00Z'),local),'ended');
    assert.equal(countdownTarget(event,'active'),null);
});
