export const DOSSIER_LEVELS_KEY = 'silverpass-dossier-levels-v1';
export const DOSSIER_LEVELS = [1,10,20,30,40,50,60,70,80];

export function readDossierLevels(storage, slugs) {
    try {
        const value = JSON.parse(storage?.getItem(DOSSIER_LEVELS_KEY) || '{}');
        if (!value || Array.isArray(value) || typeof value !== 'object') return {};
        return Object.fromEntries(Object.entries(value).filter(([slug, level]) => slugs.has(slug) && DOSSIER_LEVELS.includes(level)));
    } catch { return {}; }
}

export function saveDossierLevel(storage, slugs, slug, level) {
    if (!slugs.has(slug) || (level !== null && !DOSSIER_LEVELS.includes(level))) return false;
    const values = readDossierLevels(storage, slugs);
    if (level === null) delete values[slug];
    else values[slug] = level;
    try {
        if (!storage) return false;
        storage.setItem(DOSSIER_LEVELS_KEY, JSON.stringify(values));
        return true;
    } catch { return false; }
}
