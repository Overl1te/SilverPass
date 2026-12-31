import {matchesEnemy} from './enemy-catalog-data.js';
import '../css/enemy-catalog.css';

export function initializeEnemyCatalog(signal) {
    const catalogue=document.querySelector('[data-enemy-catalog]'),filters=document.querySelector('[data-enemy-filters]');
    if(!catalogue||!filters)return;
    const search=filters.querySelector('#enemy-query'),kind=filters.querySelector('#enemy-kind'),element=filters.querySelector('#enemy-element'),mode=filters.querySelector('#enemy-mode'),story=filters.querySelector('[data-enemy-spoilers]');
    const count=filters.querySelector('[data-enemy-count]'),empty=document.querySelector('[data-enemy-empty]');
    const cards=[...catalogue.querySelectorAll('[data-enemy-card]')];
    const render=()=>{
        let visible=0;
        for(const card of cards){
            const match=matchesEnemy({text:card.textContent,kind:card.dataset.enemyKind,element:card.dataset.enemyElement,modes:card.dataset.enemyModes.split(' '),story:card.dataset.enemyStory==='true'},
                {query:search.value,kind:kind.value,element:element.value,mode:mode.value,showStory:story.checked});
            card.hidden=!match;if(match)visible++;
        }
        count.textContent=`Показано ${visible} из ${cards.length}`;
        empty.hidden=visible>0||cards.length===0;
    };
    search.addEventListener('input',render,{signal});
    for(const input of [kind,element,mode,story])input.addEventListener('change',render,{signal});
    filters.hidden=false;render();
}
