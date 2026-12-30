import { STORAGE_KEY, parseBackup, serializeBackup } from './tracker-data';

export function initializeTools(signal) {
document.querySelectorAll('.promo-copy[data-code]').forEach(button => {
    button.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(button.dataset.code);
            button.textContent = 'Скопировано';
        } catch {
            button.textContent = 'Не удалось скопировать';
        }
    }, {signal});
});

const exportButton = document.querySelector('[data-history-export]');
if (exportButton) {
    exportButton.addEventListener('click', () => {
        const status = document.querySelector('[data-history-export-status]');
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            const entries = saved === null ? [] : parseBackup(saved);
            const url = URL.createObjectURL(new Blob([serializeBackup(entries)], {type: 'application/json'}));
            const link = document.createElement('a');
            link.href = url;
            link.download = 'silver-palace-history.json';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            status.textContent = `Экспортировано записей: ${entries.length}.`;
        } catch {
            status.textContent = 'Не удалось экспортировать историю. Проверьте доступ к хранилищу браузера.';
        }
    }, {signal});
}

const calculator = document.querySelector('[data-pull-calculator]');

if (calculator && !calculator.matches('[data-planner-form]')) {
    calculator.addEventListener('submit', (event) => {
        event.preventDefault();
        const { pulls, tickets, crystals, cost } = calculator.elements;
        const total = Math.max(0, pulls.valueAsNumber - tickets.valueAsNumber) * cost.valueAsNumber;
        const needed = Math.max(0, total - crystals.valueAsNumber);
        calculator.querySelector('output').textContent = needed === 0
            ? 'У вас хватает ресурсов для запланированных откровений.'
            : `Нужно ещё ${needed.toLocaleString('ru-RU')} кристаллов реактора.`;
    }, {signal});
}

}
