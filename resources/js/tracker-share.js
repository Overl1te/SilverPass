import {featuredRecord, guaranteeProgress, luckStatistics} from './tracker-data.js';

const BANNER_LABELS = {
    limited_character: 'Ивентовый персонаж',
    limited_weapon: 'Ивентовый мотив',
    standard: 'Стандартный баннер',
    standard_weapon: 'Стандартный мотив',
    beginner: 'Новичковый баннер',
    other: 'Другие баннеры',
};

const decimal = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1});

function formatPercent(value) {
    return value === null || value === undefined ? '—' : `${decimal.format(value)}%`;
}

function formatAverage(value) {
    return value === null || value === undefined ? '—' : decimal.format(value);
}

function guaranteeLabel(progress) {
    if (!progress || progress.status === 'empty') return 'Нет данных';
    if (progress.status === 'complete') return 'Гарант получен';
    if (progress.status === 'unknown') return 'Неизвестен';
    if (progress.status === 'lower-bound') return `от ${progress.min}/${progress.limit}`;
    if (progress.status === 'range') return `${progress.min === progress.max ? progress.min : `${progress.min}–${progress.max}`}/${progress.limit}`;
    return 'Нет данных';
}

export function buildShareSummary({entries = [], banner, schedule = [], aliases = {}, now = new Date()}) {
    const relevant = entries.filter(item => item.banner === banner);
    const luck = luckStatistics(relevant, banner, schedule, aliases);
    const featured = featuredRecord(relevant, banner, schedule, aliases);
    const progress = guaranteeProgress(relevant, banner, schedule, aliases);
    const five = luck.rarities[5];
    const four = luck.rarities[4];
    return {
        banner,
        bannerLabel: BANNER_LABELS[banner] ?? banner,
        total: relevant.length,
        five: {count: five.count, rate: five.rate, average: five.average},
        four: {count: four.count, rate: four.rate, average: four.average},
        featured: {wins: featured.wins, losses: featured.losses, unknown: featured.unknown, nextGuaranteed: featured.nextGuaranteed, supported: featured.supported},
        guarantee: progress,
        guaranteeText: guaranteeLabel(progress),
        generatedAt: now.toISOString().slice(0, 10),
    };
}

export function shareSummaryLines(summary) {
    const lines = [
        summary.bannerLabel,
        `Всего откровений: ${summary.total}`,
        `5★: ${summary.five.count} (${formatPercent(summary.five.rate)}), в среднем за ${formatAverage(summary.five.average)}`,
        `4★: ${summary.four.count} (${formatPercent(summary.four.rate)}), в среднем за ${formatAverage(summary.four.average)}`,
    ];
    if (summary.featured.supported) {
        const status = summary.featured.nextGuaranteed === true ? 'следующее откровение гарантировано' : summary.featured.nextGuaranteed === false ? 'гарантия ещё не достигнута' : 'точный остаток неизвестен';
        lines.push(`Награды 5★: экскл. ${summary.featured.wins}, стандарт. ${summary.featured.losses}, не определено ${summary.featured.unknown} · ${status}`);
    }
    lines.push(`Гарант: ${summary.guaranteeText}`);
    return lines;
}

function roundedRect(context, x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.quadraticCurveTo(x + width, y, x + width, y + radius);
    context.lineTo(x + width, y + height - radius);
    context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    context.lineTo(x + radius, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - radius);
    context.lineTo(x, y + radius);
    context.quadraticCurveTo(x, y, x + radius, y);
    context.closePath();
}

export function renderShareCard(summary, {width = 1200, height = 630} = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    const background = context.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, '#0c1219');
    background.addColorStop(0.55, '#141d27');
    background.addColorStop(1, '#1b1713');
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    const glow = context.createRadialGradient(width * 0.82, height * 0.18, 10, width * 0.82, height * 0.18, 420);
    glow.addColorStop(0, 'rgba(222, 192, 140, 0.22)');
    glow.addColorStop(1, 'rgba(222, 192, 140, 0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    context.strokeStyle = 'rgba(222, 192, 140, 0.45)';
    context.lineWidth = 2;
    roundedRect(context, 34, 34, width - 68, height - 68, 18);
    context.stroke();

    context.fillStyle = '#dec08c';
    context.font = '600 26px Manrope, Arial, sans-serif';
    context.fillText('SILVERPASS', 78, 96);
    context.fillStyle = 'rgba(242, 233, 215, 0.72)';
    context.font = '500 17px Manrope, Arial, sans-serif';
    context.fillText('АРХИВ ОТКРОВЕНИЙ · SILVER PALACE', 78, 126);

    context.fillStyle = '#f2e9d7';
    context.font = '700 58px "Cormorant Garamond", Georgia, serif';
    context.fillText(summary.bannerLabel, 78, 208);

    context.fillStyle = '#dec08c';
    context.font = '700 112px "Cormorant Garamond", Georgia, serif';
    context.fillText(String(summary.total), 78, 348);
    const totalWidth = context.measureText(String(summary.total)).width;
    context.fillStyle = 'rgba(242, 233, 215, 0.78)';
    context.font = '500 24px Manrope, Arial, sans-serif';
    context.fillText('всего откровений', 78 + totalWidth + 22, 330);

    const cards = [
        ['5★', `${summary.five.count}`, `${formatPercent(summary.five.rate)} · в среднем ${formatAverage(summary.five.average)}`],
        ['4★', `${summary.four.count}`, `${formatPercent(summary.four.rate)} · в среднем ${formatAverage(summary.four.average)}`],
        ['Гарант', summary.guaranteeText, summary.featured.supported ? `5★: ${summary.featured.wins} экскл. / ${summary.featured.losses} станд.` : 'Прогресс по сохранённой истории'],
    ];
    const cardWidth = 318;
    const cardGap = 20;
    cards.forEach(([title, value, caption], index) => {
        const x = 78 + index * (cardWidth + cardGap);
        const y = 402;
        context.fillStyle = 'rgba(12, 18, 25, 0.62)';
        roundedRect(context, x, y, cardWidth, 128, 14);
        context.fill();
        context.strokeStyle = 'rgba(222, 192, 140, 0.3)';
        context.lineWidth = 1;
        context.stroke();
        context.fillStyle = '#dec08c';
        context.font = '700 17px Manrope, Arial, sans-serif';
        context.fillText(title, x + 22, y + 34);
        context.fillStyle = '#f2e9d7';
        context.font = '700 34px "Cormorant Garamond", Georgia, serif';
        context.fillText(String(value), x + 22, y + 78);
        context.fillStyle = 'rgba(242, 233, 215, 0.66)';
        context.font = '500 15px Manrope, Arial, sans-serif';
        context.fillText(caption, x + 22, y + 106);
    });

    context.fillStyle = 'rgba(242, 233, 215, 0.6)';
    context.font = '500 16px Manrope, Arial, sans-serif';
    context.fillText(`silverpass.site · ${summary.generatedAt}`, 78, height - 66);
    context.textAlign = 'right';
    context.fillStyle = 'rgba(222, 192, 140, 0.85)';
    context.fillText('✦ SilverPass', width - 78, height - 66);
    context.textAlign = 'left';
    return canvas;
}

export async function createShareBlob(summary) {
    if (document.fonts?.ready) {
        try { await document.fonts.ready; } catch { /* fall back to available fonts */ }
    }
    const canvas = renderShareCard(summary);
    return await new Promise((resolve, reject) => {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Не удалось создать изображение.')), 'image/png');
    });
}

export async function shareOrDownloadCard(summary) {
    const blob = await createShareBlob(summary);
    const file = new File([blob], 'silverpass-stats.png', {type: 'image/png'});
    if (navigator.canShare?.({files: [file]})) {
        try {
            await navigator.share({files: [file], title: 'Статистика SilverPass'});
            return 'shared';
        } catch (error) {
            if (error?.name === 'AbortError') return 'cancelled';
        }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'silverpass-stats.png';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
}
