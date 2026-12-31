export const matchesMaterial = (item, {query='',character='',group='',rarity=''} = {}) => {
    const normalize = value => String(value ?? '').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
    return (!query || normalize(item.text).includes(normalize(query)))
        && (!character || item.universal || item.characters.includes(character))
        && (!group || item.group === group)
        && (!rarity || item.rarity === rarity);
};

