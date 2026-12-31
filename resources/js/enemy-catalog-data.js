const normalize=value=>String(value??'').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
export function matchesEnemy(item,{query='',kind='',element='',mode='',showStory=false}={}) {
    return (showStory || !item.story || kind==='Сюжетный босс')
        && (!query || normalize(item.text).includes(normalize(query)))
        && (!kind || item.kind===kind)
        && (!element || item.element===element)
        && (!mode || item.modes.includes(mode));
}
