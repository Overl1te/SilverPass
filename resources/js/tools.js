export function initializeTools(signal) {
const calculator = document.querySelector('[data-pull-calculator]');

if (calculator) {
    calculator.addEventListener('submit', (event) => {
        event.preventDefault();
        const { pulls, tickets, crystals, cost } = calculator.elements;
        const total = Math.max(0, pulls.valueAsNumber - tickets.valueAsNumber) * cost.valueAsNumber;
        const needed = Math.max(0, total - crystals.valueAsNumber);
        calculator.querySelector('output').textContent = needed === 0
            ? 'У вас хватает ресурсов для запланированных круток.'
            : `Нужно ещё ${needed.toLocaleString('ru-RU')} Reactor Crystals.`;
    });
}

}
