import React, {useState} from 'react';

const rarities = [5, 4, 3];
const percentage = new Intl.NumberFormat('ru-RU', {style: 'percent', maximumFractionDigits: 1});
const number = new Intl.NumberFormat('ru-RU');
const radius = 48;

export default function TrackerRarityChart({total, counts, selected, onSelect}) {
    const [preview, setPreview] = useState(null);
    const current = preview ?? selected;
    let offset = 0;
    const slices = rarities.map(rarity => {
        const count = counts[rarity] ?? 0;
        const portion = total ? count / total : 0;
        const slice = {rarity, count, portion, offset};
        offset += portion * 100;
        return slice;
    });
    const active = slices.find(slice => slice.rarity === current);
    const centerLabel = active ? active.rarity + '★ · ' + percentage.format(active.portion) : 'Всего откровений';
    return <section className="rarity-chart" aria-label="Распределение по редкости">
        <div className="rarity-chart-layout">
            <div className="rarity-chart-figure" aria-hidden="true">
                <svg viewBox="0 0 120 120" focusable="false">
                    <circle className="rarity-chart-track" cx="60" cy="60" r={radius} />
                    {slices.filter(slice => slice.count > 0).map(({rarity, portion, offset: start}) => <circle
                        className={'rarity-chart-segment rarity-chart-tone-' + rarity + (current !== null && current !== rarity ? ' is-muted' : '') + (current === rarity ? ' is-current' : '')}
                        key={rarity} cx="60" cy="60" r={radius} pathLength="100" transform="rotate(-90 60 60)"
                        strokeDasharray={portion * 100 + ' ' + (100 - portion * 100)} strokeDashoffset={-start}
                        style={{'--tracker-ring-slice': portion * 100 + ' ' + (100 - portion * 100),
                            '--tracker-ring-delay': start * 3.2 + 'ms',
                            '--tracker-ring-duration': 160 + portion * 320 + 'ms'}}
                        onPointerEnter={() => setPreview(rarity)} onPointerLeave={() => setPreview(null)}
                        onClick={() => onSelect(rarity)} />)}
                </svg>
                <div className="rarity-chart-center"><strong>{number.format(active?.count ?? total)}</strong><span>{centerLabel}</span></div>
            </div>
            <div className="rarity-chart-legend">
                <div className="rarity-chart-total"><span>Всего откровений</span><strong>{number.format(total)}</strong></div>
                {slices.map(({rarity, count, portion}) => <button type="button" key={rarity}
                    className={'rarity-chart-row rarity-chart-tone-' + rarity + (current === rarity ? ' is-current' : '')}
                    aria-pressed={selected === rarity} aria-label={rarity + ' звёзд: ' + count + ', ' + percentage.format(portion)}
                    disabled={!count} onClick={() => onSelect(rarity)}
                    onPointerEnter={event => { if (event.pointerType === 'mouse') setPreview(rarity); }}
                    onPointerLeave={() => setPreview(null)} onFocus={() => setPreview(rarity)} onBlur={() => setPreview(null)}>
                    <span className="rarity-chart-row-name"><i />Получено {rarity}★</span>
                    <strong>{number.format(count)}</strong><span className="rarity-chart-percent">{percentage.format(portion)}</span>
                    <span className="rarity-chart-meter" aria-hidden="true"><span style={{width: portion * 100 + '%'}} /></span>
                </button>)}
                {total > 0 && <div className="rarity-chart-hint"><span>Выбери редкость, чтобы отфильтровать историю.</span>{selected !== null && <button type="button" onClick={() => { setPreview(null); onSelect(null); }}>Сбросить</button>}</div>}
            </div>
        </div>
    </section>;
}