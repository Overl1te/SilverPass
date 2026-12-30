import test from 'node:test';
import assert from 'node:assert/strict';
import {featuredRecord, luckStatistics} from '../resources/js/tracker-data.js';
import {planGoal, pullOdds, quickCost, parsePlanner, serializePlanner, resolveTargetDate} from '../resources/js/planner-data.js';
import {buildShareSummary, shareSummaryLines} from '../resources/js/tracker-share.js';

const pull = (name, rarity, date, banner = 'limited_character') => ({id: `${name}-${date}-${rarity}`, name, account: 'main', rarity, date, banner});
const schedule = [{banner: 'limited_character', name: 'Cinderella', start: '2026-12-14', end: '2027-01-04'}];

test('featuredRecord counts exclusive and standard rewards without falsely guaranteeing the next five star', () => {
    const rows = [
        pull('Cinderella', 5, '2026-12-15T10:00'),
        pull('Rex', 5, '2026-12-20T10:00'),
    ];
    const record = featuredRecord(rows, 'limited_character', schedule);
    assert.equal(record.supported, true);
    assert.equal(record.wins, 1);
    assert.equal(record.losses, 1);
    assert.equal(record.unknown, 0);
    assert.equal(record.nextGuaranteed, false);
    assert.equal(record.last.outcome, 'standard');

    const afterWin = featuredRecord([...rows, pull('Cinderella', 5, '2026-12-25T10:00')], 'limited_character', schedule);
    assert.equal(afterWin.nextGuaranteed, false);
    assert.equal(afterWin.wins, 2);
});

test('next revelation is guaranteed at exactly 99 confirmed character pulls', () => {
    const start = pull('Cinderella', 5, '2026-12-15T10:00:00');
    const rows = Array.from({length: 99}, (_, index) => pull('Motive', 3, new Date(Date.UTC(2026, 11, 16, 12, index)).toISOString().slice(0, 19)));
    assert.equal(featuredRecord([start, ...rows.slice(0, 98)], 'limited_character', schedule).nextGuaranteed, false);
    assert.equal(featuredRecord([start, ...rows], 'limited_character', schedule).nextGuaranteed, true);
});

test('featuredRecord keeps unknown outcomes uncertain and does not apply to standard banners', () => {
    const unknown = featuredRecord([pull('Unknown Hero', 5, '2026-12-15T10:00')], 'limited_character', schedule);
    assert.equal(unknown.unknown, 1);
    assert.equal(unknown.nextGuaranteed, null);
    assert.equal(featuredRecord([pull('Rex', 5, '2026-12-15T10:00', 'standard')], 'standard').supported, false);
    assert.equal(featuredRecord([], 'limited_character').nextGuaranteed, null);
});

test('planGoal converts guarantee progress into remaining pulls, crystals and daily income', () => {
    const now = new Date('2026-12-20T12:00:00');
    const plan = planGoal({
        banner: 'limited_character',
        progress: {limit: 100, status: 'range', min: 40, max: 60},
        crystals: 2000,
        tickets: 5,
        costPerPull: 160,
        dailyIncome: 1500,
        targetDate: '2026-12-25',
        now,
    });
    assert.equal(plan.limit, 100);
    assert.equal(plan.remainingMin, 40);
    assert.equal(plan.remainingMax, 60);
    assert.equal(plan.crystalsNeededMin, 5600);
    assert.equal(plan.crystalsNeededMax, 8800);
    assert.equal(plan.shortfallMin, 3600);
    assert.equal(plan.shortfallMax, 6800);
    assert.equal(plan.daysLeft, 5);
    assert.equal(plan.dailyNeededMax, 1360);
    assert.equal(plan.feasible, true);
});

test('planGoal handles empty history, uncertain progress and infeasible deadlines', () => {
    const empty = planGoal({banner: 'limited_character', progress: null, costPerPull: 160, targetDate: '2026-12-21', now: new Date('2026-12-20T12:00:00')});
    assert.equal(empty.remainingMax, 100);
    assert.equal(empty.known, false);
    assert.match(empty.note, /полного гаранта/);

    const lower = planGoal({banner: 'limited_weapon', progress: {limit: 80, status: 'lower-bound', min: 30}});
    assert.equal(lower.remainingMax, 50);
    assert.equal(lower.remainingMin, 1);

    const infeasible = planGoal({banner: 'limited_character', progress: {limit: 100, status: 'range', min: 90, max: 95}, crystals: 0, tickets: 0, costPerPull: 160, dailyIncome: 0, targetDate: '2026-12-21', now: new Date('2026-12-20T12:00:00')});
    assert.equal(infeasible.feasible, false);
    assert.equal(quickCost({pulls: 10, tickets: 2, crystals: 500, costPerPull: 160}).needed, 780);
});

test('planner backup round trip validates malformed data', () => {
    const goal = {banner: 'limited_weapon', name: 'Клинок', account: 'main', crystals: 1600, tickets: 3, costPerPull: 160, dailyIncome: 100, targetDate: '2027-01-04'};
    assert.deepEqual(parsePlanner(serializePlanner(goal, '2026-12-20T00:00:00.000Z')), goal);
    assert.equal(parsePlanner('{'), null);
    assert.equal(parsePlanner(JSON.stringify({format: 'other', version: 1, goal})), null);
    assert.equal(parsePlanner(JSON.stringify({format: 'silver-palace-planner', version: 1, goal: {banner: 'unknown'}})), null);
});

test('resolveTargetDate picks the active or upcoming banner period', () => {
    const events = [
        {banner: 'limited_character', name: 'Old', start: '2026-11-01', end: '2026-11-20'},
        {banner: 'limited_character', name: 'Current', start: '2026-12-14', end: '2027-01-04'},
        {banner: 'limited_weapon', name: 'Weapon', start: '2026-12-14', end: '2027-01-04'},
    ];
    assert.equal(resolveTargetDate(events, 'limited_character', new Date('2026-12-20T12:00:00')), '2027-01-04');
    assert.equal(resolveTargetDate(events, 'limited_character', new Date('2027-02-01T12:00:00')), '2027-01-04');
    assert.equal(resolveTargetDate(events, 'standard', new Date('2026-12-20T12:00:00')), null);
});

test('buildShareSummary combines luck, exclusive rewards and guarantee data for the card', () => {
    const rows = [pull('Cinderella', 5, '2026-12-15T10:00'), pull('Rex', 5, '2026-12-20T10:00'), pull('Motive', 4, '2026-12-20T10:01'), pull('Motive', 3, '2026-12-20T10:02')];
    const summary = buildShareSummary({entries: rows, banner: 'limited_character', schedule, aliases: {}, now: new Date('2026-12-29T00:00:00Z')});
    assert.equal(summary.total, 4);
    assert.equal(summary.five.count, 2);
    assert.equal(summary.four.count, 1);
    assert.equal(summary.featured.wins, 1);
    assert.equal(summary.featured.losses, 1);
    assert.equal(summary.featured.nextGuaranteed, false);
    assert.match(summary.guaranteeText, /\/100/);
    const lines = shareSummaryLines(summary).join('\n');
    assert.match(lines, /Всего откровений: 4/);
    assert.match(lines, /Награды 5★: экскл\. 1, стандарт\. 1/);
    assert.equal(luckStatistics(rows, 'limited_character', schedule).rarities[5].count, 2);
});

test('manual guarantee, full pull rounding, budget and projected income use separate counters', () => {
    const now = new Date(2026, 11, 20, 12);
    const plan = planGoal({banner: 'limited_character', manualPity: 70, tickets: 5, crystals: 519, dailyIncome: 163, targetDate: '2026-12-25', now});
    assert.equal(plan.remainingMin, 30);
    assert.equal(plan.remainingMax, 30);
    assert.equal(plan.progressMin, 70);
    assert.equal(plan.available, 8);
    assert.equal(plan.crystalRemainder, 39);
    assert.equal(plan.projectedAvailable, 13);
    assert.equal(plan.projectedRemainder, 54);
    assert.equal(plan.projectedShortfallMax, 2666);
    assert.equal(plan.missingPullsMax, 17);
    assert.equal(plan.sparePulls, 0);
});

test('manual zero is explicit, auto uncertainty stays uncertain, and hard ceiling is bounded', () => {
    for (const [banner, limit] of [['limited_character', 100], ['limited_weapon', 80], ['standard', 80], ['standard_weapon', 80], ['beginner', 50]]) {
        const auto = planGoal({banner});
        assert.equal(auto.remainingMin, 1);
        assert.equal(auto.remainingMax, limit);
        assert.equal(auto.known, false);
        assert.equal(planGoal({banner, manualPity: 0}).remainingMin, limit);
        assert.equal(planGoal({banner, manualPity: limit + 100}).remainingMax, 1);
        assert.equal(planGoal({banner, manualPity: limit - 1, crystals: 159}).missingPullsMax, 1);
        assert.equal(planGoal({banner, manualPity: limit - 1, crystals: 159}).projectedShortfallMax, 1);
        assert.equal(planGoal({banner, manualPity: limit - 1, crystals: 320}).sparePulls, 1);
    }
    const completed = planGoal({banner: 'beginner', progress: {status: 'complete'}});
    assert.equal(completed.remainingMax, 0);
    assert.equal(completed.projectedShortfallMax, 0);
});

test('manual choice survives existing version 1 goal backup and invalid dates cannot create income', () => {
    const goal = {banner: 'limited_weapon', manualPity: 0};
    assert.equal(parsePlanner(serializePlanner(goal)).manualPity, 0);
    assert.equal(parsePlanner(serializePlanner({...goal, manualPity: 100})).manualPity, 79);
    const now = new Date(2026, 11, 20, 12);
    assert.equal(planGoal({banner: 'beginner', targetDate: '2026-02-31', dailyIncome: 1000, now}).daysLeft, null);
    assert.equal(planGoal({banner: 'beginner', targetDate: '2026-12-19', dailyIncome: 1000, now}).projectedCrystals, 0);
});

test('pullOdds matches official reference anchors and hard pity', () => {
    const lc = pulls => pullOdds({banner: 'limited_character', pity: 0, pulls});
    assert.ok(Math.abs(lc(10).any - 0.0772) < 0.001);
    assert.ok(Math.abs(lc(10).featured - 0.0393) < 0.001);
    assert.ok(Math.abs(lc(70).featured - 0.3389) < 0.001);
    assert.ok(Math.abs(lc(80).featured - 0.7584) < 0.001);
    assert.ok(Math.abs(lc(90).featured - 0.9679) < 0.001);
    assert.equal(lc(100).featured, 1);
    assert.equal(lc(100).any, 1);
    assert.equal(lc(100).guaranteed, true);
    assert.ok(lc(70).any > lc(70).featured);

    const lm = pulls => pullOdds({banner: 'limited_weapon', pity: 0, pulls});
    assert.ok(Math.abs(lm(70).featured - 0.3521) < 0.001);
    assert.ok(Math.abs(lm(75).featured - 0.5824) < 0.001);
    assert.equal(lm(80).featured, 1);

    const standard = pulls => pullOdds({banner: 'standard', pity: 0, pulls});
    assert.ok(Math.abs(standard(70).any - 0.6167) < 0.001);
    assert.ok(Math.abs(standard(75).any - 0.8812) < 0.001);
    assert.equal(standard(80).any, 1);
    assert.equal(standard(70).featured, standard(70).any);
    assert.equal(standard(70).hasFeatured, false);
});

test('pullOdds accounts for current pity, horizon, disabled soft pity and custom soft pity', () => {
    const fromPity = pullOdds({banner: 'limited_character', pity: 90, pulls: 5});
    assert.ok(Math.abs(fromPity.featured - 0.7593) < 0.001);
    assert.ok(fromPity.featured > pullOdds({banner: 'limited_character', pity: 0, pulls: 5}).featured);
    assert.equal(pullOdds({banner: 'limited_character', pity: 90, pulls: 10}).featured, 1);
    assert.equal(pullOdds({banner: 'limited_character', pity: 99, pulls: 1}).guaranteed, true);
    assert.equal(pullOdds({banner: 'limited_character', pity: 99, pulls: 0}).featured, 0);
    assert.equal(pullOdds({banner: 'limited_character', pity: 0, pulls: 0}).any, 0);
    assert.equal(pullOdds({banner: 'limited_character', pity: 0, pulls: 150}).pulls, 100);
    assert.equal(pullOdds({banner: 'beginner', pulls: 10}), null);

    const disabled = pullOdds({banner: 'limited_character', pulls: 70, softPity: null});
    const custom = pullOdds({banner: 'limited_character', pulls: 70, softPity: 50});
    assert.ok(Math.abs(disabled.featured - 0.2446) < 0.001);
    assert.ok(Math.abs(disabled.any - 0.4301) < 0.001);
    assert.ok(custom.featured > pullOdds({banner: 'limited_character', pulls: 70}).featured);
    assert.equal(disabled.softPity, null);
    assert.equal(custom.softPity, 50);
});

test('pullOdds separates any five star from featured on limited and standard banners', () => {
    const limited = pullOdds({banner: 'limited_character', pulls: 1});
    assert.ok(Math.abs(limited.any - 0.008) < 1e-9);
    assert.ok(Math.abs(limited.featured - 0.004) < 1e-9);
    assert.equal(limited.hasFeatured, true);
    const standard = pullOdds({banner: 'standard_weapon', pulls: 1});
    assert.ok(Math.abs(standard.any - 0.008) < 1e-9);
    assert.equal(standard.featured, standard.any);
    assert.equal(standard.hasFeatured, false);
});
