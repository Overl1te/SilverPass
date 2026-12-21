import React from 'react';

const decimal = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1});
const percent = value => value === null ? '—' : decimal.format(value) + '%';

function Meter({label, value}) {
    const known = Number.isFinite(value);
    const width = known ? Math.max(0, Math.min(100, value)) : 0;
    return <div className="luck-meter" {...(known ? {
        role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': width,
    } : {'aria-hidden': true})}><span style={{width: width + '%'}} /></div>;
}

export default function TrackerLuckPanel({luck, total, bannerKey}) {
    return <section className="panel tracker-luck luck-panel" aria-label="Удача по сохранённой истории">
        <header className="luck-panel-heading"><h2>Удача</h2></header>
        <div className="luck-cards" key={bannerKey}>
            {[5, 4].map(rarity => {
                const stats = luck.rarities[rarity];
                const known = stats.featured + stats.standard;
                const featured = known ? stats.featured * 100 / known : null;
                return <article className={'luck-card luck-card--' + rarity} key={rarity} aria-label={'Редкость: ' + rarity + ' звёзд'}>
                    <h3 className="luck-rarity">{rarity}★</h3>
                    <div className="luck-card-primary"><strong>{percent(stats.rate)}</strong><span>{total ? decimal.format(stats.count) + ' из ' + decimal.format(total) : 'Нет записей'}</span></div>
                    <Meter label={'Доля ' + rarity + '★ в истории'} value={stats.rate} />
                    <details className="luck-details">
                        <summary aria-label={'Подробности о ' + rarity + '★'} title="Подробности"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></summary>
                        <dl className="luck-details-body">
                            <div><dt>В среднем на выпадение</dt><dd>{stats.average === null ? '—' : decimal.format(stats.average)}</dd></div>
                            {luck.limited && <>
                                <div><dt>Ивентовых среди известных</dt><dd>{known ? stats.featured + ' из ' + known + ' · ' + percent(featured) : '—'}</dd></div>
                                {stats.unknown > 0 && <div><dt>Не определено</dt><dd>{stats.unknown}</dd></div>}
                            </>}
                        </dl>
                    </details>
                </article>;
            })}
        </div>
    </section>;
}