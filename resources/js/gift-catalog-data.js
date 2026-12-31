const normalize = value => String(value ?? '').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
export function matchesGift(card, {query='',character='',rarity=''} = {}) {
    return (!query || normalize(card.text).includes(normalize(query)))
        && (!character || card.universal || card.slugs.includes(character))
        && (!rarity || card.rarity === rarity);
}
