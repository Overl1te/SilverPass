import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planGoal, quickCost, validatePlannerGoal} from '../resources/js/planner-data.js';
import {clampRewardPlan, readRewardPlan, rewardLimits, saveRewardPlan} from '../resources/js/planner-reward-data.js';

test('one-time rewards affect only projected values, not the current balance or saved goal', () => {
    const goal = {banner: 'limited_character', manualPity: 90, crystals: 160, tickets: 0, dailyIncome: 100, targetDate: '2027-01-03', now: new Date(2027, 0, 1)};
    const value = planGoal({...goal, oneTimeIncome: 400});
    assert.equal(value.ownedCrystals, 160);
    assert.equal(value.available, 1);
    assert.equal(value.projectedCrystals, 760);
    assert.equal(value.projectedAvailable, 4);
    assert.equal(value.shortfallMax, 1440);
    assert.equal(value.projectedShortfallMax, 840);
    assert.equal(value.dailyNeededMax, 520);
    assert.equal(quickCost({pulls: 10, crystals: 160}).needed, 1440);
    assert.equal(validatePlannerGoal({...goal, oneTimeIncome: 400}).oneTimeIncome, undefined);
    assert.equal(planGoal({...goal, targetDate: null, oneTimeIncome: 400}).projectedCrystals, 560);
    assert.equal(planGoal({...goal, oneTimeIncome: 1400}).feasible, true);
});

test('reward limits respect completed entries, map duplicates, uncertain rewards and event deadline', () => {
    const map = {markers: {a: {sourceId:'one', kind:'chest'}, b: {sourceId:'one',kind:'chest'}, c: {sourceId:'two',kind:'chest'}}, kinds:{chest:{gives:[['770002',20]]}}};
    const achievements = [{id:'a', crystals: 10},{id:'b',crystals:20},{id:'c',crystals:50,unconfirmed:true}];
    const quests = [{id:'q', crystals:30}];
    const event = {id:'jaunts-first',crystals:120,startsAt:'2026-12-31T04:00:00+08:00',expiresAt:'2027-01-07T04:00:00+08:00'};
    const values = new Map([['silverpass-map-found','["a"]'],['silverpass-achievements-v1','["a","unknown"]']]);
    const storage = {getItem: key => values.get(key), setItem:(key,value)=>values.set(key,value)};
    const data = {map,achievements,quests,event};
    const limits = rewardLimits(data,storage,new Date('2027-01-06T00:00:00Z'));
    assert.deepEqual(limits,{map:20,achievements:20,quests:30,'jaunts-first':120});
    const amounts = clampRewardPlan({map:100,achievements:3.7,quests:-2,'jaunts-first':200,other:99},limits);
    assert.deepEqual(amounts,{map:20,achievements:3,quests:0,'jaunts-first':120});
    assert.equal(rewardLimits(data,storage,new Date('2027-01-06T20:00:00Z'))['jaunts-first'],0);
    assert.deepEqual(clampRewardPlan({},limits),{map:0,achievements:0,quests:0,'jaunts-first':0});
    saveRewardPlan(storage,'one',amounts);
    assert.deepEqual(readRewardPlan(storage,'one'),amounts);
    assert.deepEqual(readRewardPlan(storage,'two'),{});
});
