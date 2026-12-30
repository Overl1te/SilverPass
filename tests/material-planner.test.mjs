import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
    BREAK_COSTS,
    MATERIALS,
    MATERIAL_GROUPS,
    MATERIAL_PLANNER_CHARACTERS,
    MATERIAL_PLANNER_KEY,
    PASSIVE_COSTS,
    SKILL_COSTS,
    SKILL_LABELS,
    characterCosts,
    characterOunceTotal,
    defaultPick,
    loadPlannerState,
    mergePlanMaterials,
    normalizePick,
    parsePlannerState,
    planProgress,
    savePlannerState,
} from '../resources/js/material-planner-data.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicFile = urlPath => path.join(root, 'public', urlPath.replace(/^\//, ''));
const bySlug = slug => MATERIAL_PLANNER_CHARACTERS.find(character => character.slug === slug);
const findCost = (character, pick, id) => characterCosts(character, pick).filter(item => item.id === id);

test('material planner covers all 20 released characters with local portraits and icons', () => {
    assert.equal(MATERIAL_PLANNER_CHARACTERS.length, 20);
    const slugs = MATERIAL_PLANNER_CHARACTERS.map(character => character.slug);
    assert.equal(new Set(slugs).size, 20);
    assert.ok(slugs.includes('lorin'));
    assert.ok(slugs.includes('detective'));
    assert.ok(!slugs.includes('chief-inspector-lorin'));
    assert.ok(!slugs.includes('bunsen'));

    for (const character of MATERIAL_PLANNER_CHARACTERS) {
        assert.match(character.accent, /^#[0-9A-F]{6}$/i);
        assert.ok(character.name.length > 0);
        assert.ok(character.element.length > 0);
        assert.ok(character.identity.length > 0);
        assert.ok(fs.existsSync(publicFile(character.portrait)), `missing portrait ${character.portrait}`);
        assert.deepEqual(character.ascension.map(material => material.col), [0, 1, 2, 3, 4, 5, 6]);
        assert.ok(character.skills.some(material => material.col === 0));
        for (const material of [...character.ascension, ...character.skills]) {
            assert.ok(MATERIALS[material.id], `missing material ${material.id}`);
        }
    }

    assert.equal(Object.keys(MATERIALS).length, 59);
    for (const material of Object.values(MATERIALS)) {
        assert.ok(material.name.length > 0);
        assert.ok(MATERIAL_GROUPS.some(group => group.id === material.group));
        assert.ok(fs.existsSync(publicFile(material.icon)), `missing icon ${material.icon}`);
    }
    assert.ok(fs.existsSync(publicFile('/images/characters/alf.webp')));
});

test('full upgrade costs add up to 1,558,750 Ounce and the shared 1.0 material totals', () => {
    assert.equal(BREAK_COSTS.length, 6);
    assert.equal(SKILL_COSTS.length, 9);
    assert.equal(SKILL_LABELS.length, 4);
    assert.equal(PASSIVE_COSTS[0], 3750);
    assert.deepEqual(BREAK_COSTS[0], [6000, 1, 3, 3, 0, 0, 0]);
    assert.deepEqual(SKILL_COSTS[0], [3750, 3, 0, 0, 0, 0, 0]);

    const ascensionTotals = [354000, 47, 93, 3, 8, 13, 5];
    const skillTotals = [1204750, 35, 32, 32, 52, 36, 4];

    for (const character of MATERIAL_PLANNER_CHARACTERS) {
        const costs = characterCosts(character, defaultPick());
        const ascension = costs.slice(0, character.ascension.length);
        const skills = costs.slice(character.ascension.length);
        assert.equal(ascension.length, 7, `${character.slug} ascension count`);
        assert.equal(skills.length, character.skills.length, `${character.slug} skills count`);
        for (const material of character.ascension) {
            const matches = ascension.filter(item => item.id === material.id && item.col === material.col);
            assert.equal(matches.length, 1, `${character.slug} ascension ${material.id}`);
            assert.equal(matches[0].qty, ascensionTotals[material.col], `${character.slug} ascension ${material.id}`);
        }
        for (const material of character.skills) {
            const matches = skills.filter(item => item.id === material.id && item.col === material.col);
            assert.equal(matches.length, 1, `${character.slug} skill ${material.id}`);
            assert.equal(matches[0].qty, skillTotals[material.col], `${character.slug} skill ${material.id}`);
        }
        assert.equal(characterOunceTotal(character, defaultPick()), 1558750);
    }

    const cordelia = bySlug('cordelia');
    assert.ok(!cordelia.skills.some(material => material.col === 5));
    assert.equal(cordelia.skills.length, 6);
    assert.equal(characterCosts(cordelia, defaultPick()).filter(item => item.group === 'skill').length, 1);
});

test('partial upgrades add only the selected break and skill rows and the passive when enabled', () => {
    const alf = bySlug('alf');
    const firstBreak = characterCosts(alf, {breakFrom: 0, breakTo: 1, skills: SKILL_LABELS.map(() => [1, 1]), extras: false});
    assert.deepEqual(
        Object.fromEntries(firstBreak.map(item => [item.id, item.qty])),
        {
            ounce: 6000,
            'rectified-high-temp-concentrate': 1,
            'ephemeral-electrified-core': 3,
            'crude-metal-blooded-claw': 3,
        },
    );

    const middleBreaks = characterCosts(alf, {breakFrom: 2, breakTo: 4, skills: SKILL_LABELS.map(() => [1, 1]), extras: false});
    assert.deepEqual(
        Object.fromEntries(middleBreaks.map(item => [item.id, item.qty])),
        {
            ounce: 90000,
            'rectified-high-temp-concentrate': 12,
            'ephemeral-electrified-core': 25,
            'intact-metal-blooded-claw': 5,
            'rare-metal-blooded-claw': 5,
        },
    );

    const oneSkill = characterCosts(alf, {breakFrom: 0, breakTo: 0, skills: [[1, 2], [1, 1], [1, 1], [1, 1]], extras: false});
    assert.deepEqual(
        Object.fromEntries(oneSkill.map(item => [item.id, item.qty])),
        {ounce: 3750, 'heros-instinct': 3},
    );

    const withPassive = characterCosts(alf, {breakFrom: 0, breakTo: 0, skills: [[1, 2], [1, 1], [1, 1], [1, 1]], extras: true});
    assert.deepEqual(
        Object.fromEntries(withPassive.map(item => [item.id, item.qty])),
        {ounce: 7500, 'heros-instinct': 6},
    );

    const maxedSkills = characterCosts(alf, {breakFrom: 0, breakTo: 0, skills: SKILL_LABELS.map(() => [1, 10]), extras: true});
    assert.deepEqual(
        Object.fromEntries(maxedSkills.map(item => [item.id, item.qty])),
        {
            ounce: 1204750,
            'heros-instinct': 35,
            'heros-insight': 32,
            'heros-gauntlet': 32,
            'heros-legacy': 52,
            'everburning-chainsword': 36,
            'twin-argent-strands': 4,
        },
    );
});

test('normalizePick clamps malformed values and keeps legacy boolean picks working', () => {
    const clamped = normalizePick({breakFrom: 9, breakTo: -2, skills: [[0, 99], [5, 2], null], extras: false});
    assert.equal(clamped.breakFrom, 6);
    assert.equal(clamped.breakTo, 6);
    assert.deepEqual(clamped.skills, [[1, 10], [5, 5], [1, 1], [1, 1]]);
    assert.equal(clamped.extras, false);

    assert.deepEqual(normalizePick({ascension: true, skills: true}), {
        breakFrom: 0,
        breakTo: 6,
        skills: SKILL_LABELS.map(() => [1, 10]),
        extras: true,
    });
    assert.deepEqual(normalizePick({ascension: false, skills: false}), {
        breakFrom: 0,
        breakTo: 0,
        skills: SKILL_LABELS.map(() => [1, 1]),
        extras: false,
    });
    assert.deepEqual(normalizePick(undefined), {
        breakFrom: 0,
        breakTo: 0,
        skills: SKILL_LABELS.map(() => [1, 1]),
        extras: true,
    });
    assert.deepEqual(normalizePick({breakFrom: 3}), {
        breakFrom: 3,
        breakTo: 3,
        skills: SKILL_LABELS.map(() => [1, 1]),
        extras: true,
    });
});

test('mergePlanMaterials combines shared materials across characters and subtracts owned stock', () => {
    const picks = {alf: defaultPick(), detective: defaultPick()};
    const owned = {ounce: 100000, 'heros-instinct': 50, 'crude-metal-blooded-claw': 99};
    const items = mergePlanMaterials(MATERIAL_PLANNER_CHARACTERS, picks, owned);
    const quantities = Object.fromEntries(items.map(item => [item.id, item.qty]));
    const left = Object.fromEntries(items.map(item => [item.id, item.left]));

    assert.equal(quantities.ounce, 3117500);
    assert.equal(left.ounce, 3017500);
    assert.equal(quantities['heros-instinct'], 70);
    assert.equal(left['heros-instinct'], 20);
    assert.equal(quantities['heros-insight'], 64);
    assert.equal(quantities['heros-gauntlet'], 64);
    assert.equal(quantities['heros-legacy'], 104);
    assert.equal(quantities['everburning-chainsword'], 72);
    assert.equal(quantities['twin-argent-strands'], 8);
    assert.equal(quantities['crude-metal-blooded-claw'], 6);
    assert.equal(left['crude-metal-blooded-claw'], 0);
    assert.equal(quantities['intact-metal-blooded-claw'], 16);
    assert.equal(quantities['rare-metal-blooded-claw'], 26);
    assert.equal(quantities['heirloom-metal-blooded-claw'], 10);
    assert.equal(quantities['rectified-high-temp-concentrate'], 47);
    assert.equal(quantities['rectified-darkmatter-concentrate'], 47);
    assert.equal(quantities['ephemeral-electrified-core'], 93);
    assert.equal(quantities['golden-bough-mistletoe'], 93);

    const groupOrder = MATERIAL_GROUPS.map(group => group.id);
    const positions = items.map(item => groupOrder.indexOf(item.group));
    assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
    assert.equal(items[0].id, 'ounce');
});

test('planProgress excludes Ounce and reports rounded collected share', () => {
    const alf = bySlug('alf');
    const picks = {alf: defaultPick()};
    const empty = mergePlanMaterials([alf], picks, {});
    assert.deepEqual(planProgress(empty), {totalQty: 360, totalLeft: 360, collected: 0, percent: 0, ounceLeft: 1558750});

    const fullOwned = Object.fromEntries(empty.filter(item => item.group !== 'ounce').map(item => [item.id, item.qty]));
    const complete = mergePlanMaterials([alf], picks, fullOwned);
    assert.deepEqual(planProgress(complete), {totalQty: 360, totalLeft: 0, collected: 360, percent: 100, ounceLeft: 1558750});

    const partial = mergePlanMaterials([alf], picks, {...fullOwned, 'heros-legacy': 26});
    assert.deepEqual(planProgress(partial), {totalQty: 360, totalLeft: 26, collected: 334, percent: 93, ounceLeft: 1558750});

    assert.deepEqual(planProgress([]), {totalQty: 0, totalLeft: 0, collected: 0, percent: 0, ounceLeft: 0});
});

test('planner state is saved, sanitized and can preselect a character from the query string', () => {
    const store = new Map();
    const storage = {
        getItem: key => (store.has(key) ? store.get(key) : null),
        setItem: (key, value) => store.set(key, String(value)),
    };
    const saved = {picks: {alf: normalizePick({breakFrom: 1, breakTo: 3, skills: [[1, 5], [1, 1], [1, 1], [1, 1]], extras: false})}, owned: {'heros-instinct': 12}};
    savePlannerState(storage, saved);
    assert.equal(JSON.parse(store.get(MATERIAL_PLANNER_KEY)).picks.alf.breakTo, 3);
    assert.deepEqual(loadPlannerState(storage, ''), saved);

    const loadedWithCharacter = loadPlannerState(storage, '?character=cinderella');
    assert.deepEqual(loadedWithCharacter.picks.alf, saved.picks.alf);
    assert.deepEqual(loadedWithCharacter.picks['cinderella'], defaultPick());
    assert.deepEqual(loadedWithCharacter.owned, saved.owned);

    const alreadyPicked = loadPlannerState(storage, '?character=alf');
    assert.deepEqual(alreadyPicked.picks.alf, saved.picks.alf);
    assert.deepEqual(loadPlannerState(storage, '?character=unknown').picks, saved.picks);

    storage.setItem(MATERIAL_PLANNER_KEY, JSON.stringify({
        picks: {alf: {breakFrom: 2, breakTo: 4}, unknown: defaultPick()},
        owned: {'heros-instinct': '12.9', 'bad-material': 5, ounce: -3, 'twin-argent-strands': 0, 'heros-legacy': null},
    }));
    const sanitized = parsePlannerState(JSON.parse(storage.getItem(MATERIAL_PLANNER_KEY)));
    assert.deepEqual(Object.keys(sanitized.picks), ['alf']);
    assert.deepEqual(sanitized.picks.alf, normalizePick({breakFrom: 2, breakTo: 4}));
    assert.deepEqual(sanitized.owned, {'heros-instinct': 12});

    storage.setItem(MATERIAL_PLANNER_KEY, '{not json');
    assert.deepEqual(loadPlannerState(storage, ''), {picks: {}, owned: {}});
    assert.deepEqual(loadPlannerState({getItem: () => { throw new Error('blocked'); }}, ''), {picks: {}, owned: {}});
});
