import '../css/material-catalog.css';
import {matchesMaterial} from './material-catalog-data.js';

export function initializeMaterialCatalog(signal) {
    const catalog=document.querySelector('[data-material-catalog]');
    const filters=document.querySelector('[data-material-filters]');
    if (!catalog || !filters) return;
    const search=filters.querySelector('#material-query'), character=filters.querySelector('#material-character'), group=filters.querySelector('#material-group'), rarity=filters.querySelector('#material-rarity');
    const cards=[...catalog.querySelectorAll('[data-material-card]')];
    const count=filters.querySelector('[data-material-count]'),empty=document.querySelector('[data-material-empty]');
    const requested=new URLSearchParams(location.search).get('character');
    if ([...character.options].some(option=>option.value===requested)) character.value=requested;
    const render=()=>{
        let visible=0;
        for (const card of cards) {
            const match=matchesMaterial({text:card.textContent+' '+card.dataset.materialNames,characters:card.dataset.materialCharacters.split(' '),group:card.dataset.materialGroup,rarity:card.dataset.materialRarity,universal:card.dataset.materialUniversal==='true'},
                {query:search.value,character:character.value,group:group.value,rarity:rarity.value});
            card.hidden=!match;if(match) visible++;
        }
        count.textContent=`Показано ${visible} из ${cards.length}`;
        empty.hidden=visible>0||cards.length===0;
    };
    search.addEventListener('input',render,{signal});
    for(const input of [character,group,rarity])input.addEventListener('change',render,{signal});
    filters.hidden=false;render();
}
