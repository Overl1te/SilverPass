import {matchesGift} from './gift-catalog-data.js';
import '../css/gift-catalog.css';

export function initializeGiftCatalog(signal) {
    const catalogue = document.querySelector('[data-gift-catalog]');
    const filters = document.querySelector('[data-gift-filters]');
    if (!catalogue || !filters) return;
    const search = filters.querySelector('#gift-query');
    const character = filters.querySelector('#gift-character');
    const rarity = filters.querySelector('#gift-rarity');
    const count = filters.querySelector('[data-gift-count]');
    const empty = document.querySelector('[data-gift-empty]');
    const cards = [...catalogue.querySelectorAll('[data-gift-card]')];
    const requested = new URLSearchParams(location.search).get('character');
    if ([...character.options].some(option => option.value === requested)) character.value = requested;
    const render = () => {
        let visible = 0;
        for (const card of cards) {
            const match = matchesGift({text:card.textContent,slugs:card.dataset.giftSlugs.split(' '),rarity:card.dataset.giftRarity,universal:card.dataset.giftUniversal === 'true'},
                {query:search.value,character:character.value,rarity:rarity.value});
            card.hidden = !match; if (match) visible++;
        }
        count.textContent = `Показано ${visible} из ${cards.length}`;
        empty.hidden = visible > 0 || cards.length === 0;
    };
    search.addEventListener('input',render,{signal});
    character.addEventListener('change',render,{signal});
    rarity.addEventListener('change',render,{signal});
    filters.hidden = false;
    render();
}
