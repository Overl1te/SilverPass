import test from 'node:test';
import assert from 'node:assert/strict';
import {DOSSIER_LEVELS_KEY, readDossierLevels, saveDossierLevel} from '../resources/js/dossier-data.js';

test('dossier levels are explicit, local and use supported ten-level steps', () => {
    const values = new Map([[DOSSIER_LEVELS_KEY,'{"alf":70,"argos":71,"invalid":80}']]);
    const storage = {getItem: key => values.get(key),setItem:(key,value)=>values.set(key,value)};
    const slugs = new Set(['alf','argos']);
    assert.deepEqual(readDossierLevels(storage,slugs),{alf:70});
    assert.equal(saveDossierLevel(storage,slugs,'argos',10),true);
    assert.deepEqual(readDossierLevels(storage,slugs),{alf:70,argos:10});
    assert.equal(saveDossierLevel(storage,slugs,'unknown',80),false);
    assert.equal(saveDossierLevel(storage,slugs,'alf',75),false);
    assert.equal(saveDossierLevel(storage,slugs,'alf',null),true);
    assert.deepEqual(readDossierLevels(storage,slugs),{argos:10});
});
