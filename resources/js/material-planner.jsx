import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    MATERIALS,
    MATERIAL_GROUPS,
    MATERIAL_PLANNER_CHARACTERS,
    SKILL_LABELS,
    characterOunceTotal,
    defaultPick,
    loadPlannerState,
    mergePlanMaterials,
    normalizePick,
    planProgress,
    savePlannerState,
} from './material-planner-data.js';

const numberFormat = new Intl.NumberFormat('ru-RU');

function formatNumber(value) {
    return numberFormat.format(value);
}

function plural(count, one, few, many) {
    const mod10 = Math.abs(count) % 10;
    const mod100 = Math.abs(count) % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
}

function Icon({children, className = ''}) {
    return (
        <svg className={`mp-icon ${className}`.trim()} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {children}
        </svg>
    );
}

const CheckIcon = () => <Icon><path d="M20 6 9 17l-5-5" /></Icon>;
const PlusIcon = () => <Icon><path d="M12 5v14M5 12h14" /></Icon>;
const MinusIcon = () => <Icon><path d="M5 12h14" /></Icon>;
const CloseIcon = () => <Icon><path d="M6 6l12 12M18 6 6 18" /></Icon>;
const ArrowRightIcon = () => <Icon><path d="M5 12h14M12 5l7 7-7 7" /></Icon>;
const ResetIcon = () => <Icon><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></Icon>;

const RESONANCE_ICONS = {
    'Альба': 'alba',
    'Гляцио': 'glacies',
    'Гравитас': 'gravitas',
    'Игнис': 'ignis',
    'Радиацио': 'radiatio',
    'Ферруго': 'ferrugo',
    'Фульмен': 'fulmen',
};

function RangeSelect({name, label, hint, prefix, min, max, value, onChange, field}) {
    const [from, to] = value;
    const optionsFrom = start => Array.from({length: max - start + 1}, (_, index) => start + index);
    const optionLabel = option => (prefix ? `${prefix} ${option}` : String(option));
    return (
        <div className="mp-range">
            <span className="mp-range-label">
                <span className="mp-range-name">{label}</span>
                {hint && <span className="mp-range-hint">{hint}</span>}
            </span>
            <span className="mp-range-selects">
                <select
                    aria-label={`${name}: ${label}, сейчас`}
                    data-field={`${field}-from`}
                    value={from}
                    onChange={event => {
                        const next = Number(event.target.value);
                        onChange([next, Math.max(next, to)]);
                    }}
                >
                    {optionsFrom(min).map(option => <option key={option} value={option}>{optionLabel(option)}</option>)}
                </select>
                <ArrowRightIcon />
                <select
                    aria-label={`${name}: ${label}, цель`}
                    data-field={`${field}-to`}
                    className="mp-range-goal"
                    value={to}
                    onChange={event => onChange([from, Number(event.target.value)])}
                >
                    {optionsFrom(from).map(option => <option key={option} value={option}>{optionLabel(option)}</option>)}
                </select>
            </span>
        </div>
    );
}

function ProgressRing({percent, children}) {
    const radius = 54;
    const circumference = 2 * Math.PI * radius;
    const clamped = Math.max(0, Math.min(100, percent));
    const complete = clamped >= 100;
    return (
        <div className={`mp-gauge${complete ? ' is-complete' : ''}`}>
            <svg viewBox="0 0 128 128" aria-hidden="true">
                <defs>
                    <linearGradient id="mp-gauge-gradient" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor={complete ? '#c6f6da' : '#f3d8a7'} />
                        <stop offset="100%" stopColor={complete ? '#8fdcb0' : '#c9a26c'} />
                    </linearGradient>
                </defs>
                <circle cx="64" cy="64" r={radius} className="mp-gauge-track" />
                <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    className="mp-gauge-arc"
                    stroke="url(#mp-gauge-gradient)"
                    strokeDasharray={`${circumference} ${circumference}`}
                    strokeDashoffset={circumference * (1 - clamped / 100)}
                />
            </svg>
            <div className="mp-gauge-copy">{children}</div>
        </div>
    );
}

export default function MaterialPlanner({publishedMaterials = []} = {}) {
    const knownMaterials = new Set(publishedMaterials);
    const [state, setState] = useState(() => loadPlannerState());
    const {picks, owned} = state;
    const rootRef = useRef(null);
    const summaryRef = useRef(null);
    const materialsRef = useRef(null);
    const [rootVisible, setRootVisible] = useState(true);
    const [summaryVisible, setSummaryVisible] = useState(false);
    const [materialsOverflow, setMaterialsOverflow] = useState(false);
    const [materialsAtEnd, setMaterialsAtEnd] = useState(true);

    useEffect(() => {
        let storage = null;
        try {
            storage = window.localStorage;
        } catch {
            storage = null;
        }
        savePlannerState(storage, state);
    }, [state]);

    useEffect(() => {
        if (typeof IntersectionObserver === 'undefined') return undefined;
        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (entry.target === rootRef.current) setRootVisible(entry.isIntersecting);
                else if (entry.target === summaryRef.current) setSummaryVisible(entry.isIntersecting);
            }
        });
        if (rootRef.current) observer.observe(rootRef.current);
        if (summaryRef.current) observer.observe(summaryRef.current);
        return () => observer.disconnect();
    }, []);

    const selected = useMemo(() => MATERIAL_PLANNER_CHARACTERS.filter(character => picks[character.slug]), [picks]);
    const items = useMemo(() => mergePlanMaterials(MATERIAL_PLANNER_CHARACTERS, picks, owned), [picks, owned]);
    const progress = useMemo(() => planProgress(items), [items]);
    const hasPlan = items.length > 0;
    const complete = hasPlan && progress.percent >= 100;
    const showMobileBar = rootVisible && !summaryVisible && hasPlan;
    const ownedCount = Object.keys(owned).length;

    useEffect(() => {
        const node = materialsRef.current;
        if (!node) {
            setMaterialsOverflow(false);
            setMaterialsAtEnd(true);
            return undefined;
        }
        const update = () => {
            const overflow = node.scrollHeight > node.clientHeight + 4;
            setMaterialsOverflow(overflow);
            setMaterialsAtEnd(!overflow || node.scrollTop + node.clientHeight >= node.scrollHeight - 4);
        };
        update();
        node.addEventListener('scroll', update, {passive: true});
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
        observer?.observe(node);
        window.addEventListener('resize', update);
        return () => {
            node.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
            observer?.disconnect();
        };
    }, [hasPlan, items]);

    const toggleCharacter = slug => {
        setState(previous => {
            const nextPicks = {...previous.picks};
            if (nextPicks[slug]) delete nextPicks[slug];
            else nextPicks[slug] = defaultPick();
            return {...previous, picks: nextPicks};
        });
    };

    const updatePick = (slug, patch) => {
        setState(previous => ({
            ...previous,
            picks: {
                ...previous.picks,
                [slug]: normalizePick({...previous.picks[slug], ...patch}),
            },
        }));
    };

    const setOwned = (id, value) => {
        setState(previous => {
            const nextOwned = {...previous.owned};
            const number = Math.floor(Number(value));
            if (Number.isFinite(number) && number > 0) nextOwned[id] = number;
            else delete nextOwned[id];
            return {...previous, owned: nextOwned};
        });
    };

    const clearOwned = () => setState(previous => ({...previous, owned: {}}));
    const resetAll = () => setState({picks: {}, owned: {}});

    const steps = [
        {number: '01', title: 'Выберите персонажей', text: 'Нажмите на портреты.', href: '#planner-pick', done: selected.length > 0},
        {number: '02', title: 'Что повышаем', text: 'От текущей ступени к цели.', href: '#planner-goals', done: selected.length > 0},
        {number: '03', title: 'Что у вас есть', text: 'Заполните в плане.', href: '#planner-total', done: ownedCount > 0},
    ];

    return (
        <div className="mp-shell" ref={rootRef}>
            <ol className="mp-steps" aria-label="Как работает планировщик">
                {steps.map((step, index) => {
                    const current = !step.done && steps.slice(0, index).every(previous => previous.done);
                    return (
                        <li key={step.number}>
                            <a href={step.href} aria-current={current ? 'step' : undefined} className={`mp-step${step.done ? ' is-done' : ''}${current ? ' is-current' : ''}`}>
                                <span className="mp-step-number" aria-hidden="true">{step.number}</span>
                                <span className="mp-step-copy">
                                    <strong>{step.title}{step.done && <CheckIcon />}</strong>
                                    <small>{step.text}</small>
                                </span>
                            </a>
                        </li>
                    );
                })}
            </ol>

            <div className="mp-layout">
                <div className="mp-main">
                    <section id="planner-pick" className="mp-card" aria-labelledby="planner-pick-title">
                        <header className="mp-card-head">
                            <div className="mp-card-title">
                                <span className="mp-card-num" aria-hidden="true">01</span>
                                <div className="mp-card-title-copy">
                                    <h2 id="planner-pick-title">Выберите персонажей</h2>
                                    <p>Можно выбрать нескольких — материалы сложатся автоматически.</p>
                                </div>
                            </div>
                            <span className="mp-count-badge">{selected.length > 0 ? `Выбрано: ${selected.length}` : 'Никого не выбрано'}</span>
                        </header>
                        <ul className="mp-pick-grid">
                            {MATERIAL_PLANNER_CHARACTERS.map((character, index) => {
                                const isSelected = Boolean(picks[character.slug]);
                                return (
                                    <li key={character.slug}>
                                        <button
                                            type="button"
                                            className={`mp-pick${isSelected ? ' is-selected' : ''}`}
                                            aria-pressed={isSelected}
                                            data-character={character.slug}
                                            title={character.name}
                                            onClick={() => toggleCharacter(character.slug)}
                                            style={{'--mp-accent': character.accent, '--mp-i': index}}
                                        >
                                            <span className="mp-pick-art">
                                                <img src={character.portrait} alt="" loading="lazy" width="164" height="192" />
                                                <span className="mp-pick-check" aria-hidden="true">{isSelected && <CheckIcon />}</span>
                                            </span>
                                            <span className="mp-pick-caption">
                                                <strong>{character.name}</strong>
                                                <small>
                                                    <img src={`/images/resonance/${RESONANCE_ICONS[character.element]}.webp`} alt="" width="14" height="14" loading="lazy" />
                                                    {character.element}
                                                </small>
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>

                    <section id="planner-goals" className="mp-card" aria-labelledby="planner-goals-title">
                        <header className="mp-card-head">
                            <div className="mp-card-title">
                                <span className="mp-card-num" aria-hidden="true">02</span>
                                <div className="mp-card-title-copy">
                                    <h2 id="planner-goals-title">Что повышаем</h2>
                                    <p>Укажите, где герой находится сейчас и каким должен стать.</p>
                                </div>
                            </div>
                            {selected.length > 0 && <span className="mp-count-badge">В плане: {selected.length}</span>}
                        </header>
                        {selected.length === 0 ? (
                            <p className="mp-empty-copy">Отметьте персонажей выше, затем укажите, где каждый находится сейчас и каким должен стать.</p>
                        ) : (
                            <ul className="mp-goals">
                                {selected.map(character => {
                                    const pick = picks[character.slug];
                                    const ounceTotal = characterOunceTotal(character, pick);
                                    return (
                                        <li key={character.slug} className="mp-goal" data-goal={character.slug} style={{'--mp-accent': character.accent}}>
                                            <div className="mp-goal-head">
                                                <span className="mp-goal-portrait"><img src={character.portrait} alt="" width="44" height="44" loading="lazy" /></span>
                                                <span className="mp-goal-title">
                                                    <a href={`/library/character/${character.slug}`}>{character.name}</a>
                                                    <span className="mp-goal-meta">
                                                        <span className="mp-goal-element">
                                                            <img src={`/images/resonance/${RESONANCE_ICONS[character.element]}.webp`} alt="" width="15" height="15" loading="lazy" />
                                                            {character.element} · {character.identity}
                                                        </span>
                                                        <span className="mp-goal-ounce">
                                                            <img src={MATERIALS.ounce.icon} alt="" width="16" height="16" />
                                                            {formatNumber(ounceTotal)} {plural(ounceTotal, 'унция', 'унции', 'унций')}
                                                        </span>
                                                    </span>
                                                </span>
                                                <button type="button" className="mp-goal-remove" data-remove={character.slug} aria-label={`Убрать ${character.name}`} onClick={() => toggleCharacter(character.slug)}>
                                                    <CloseIcon />
                                                </button>
                                            </div>
                                            <div className="mp-goal-controls">
                                                <RangeSelect
                                                    name={character.name}
                                                    label="Повышение потенциала"
                                                    hint="на ур. 20, 30 … 70"
                                                    min={0}
                                                    max={6}
                                                    value={[pick.breakFrom, pick.breakTo]}
                                                    field="break"
                                                    onChange={([breakFrom, breakTo]) => updatePick(character.slug, {breakFrom, breakTo})}
                                                />
                                                <div className="mp-skills">
                                                    {SKILL_LABELS.map((label, skillIndex) => (
                                                        <RangeSelect
                                                            key={label}
                                                            name={character.name}
                                                            label={label}
                                                            prefix="Ур."
                                                            min={1}
                                                            max={10}
                                                            value={pick.skills[skillIndex]}
                                                            field={`skill-${skillIndex}`}
                                                            onChange={next => updatePick(character.slug, {skills: pick.skills.map((pair, index) => (index === skillIndex ? next : pair))})}
                                                        />
                                                    ))}
                                                </div>
                                                <label className="mp-checkbox">
                                                    <input type="checkbox" data-field="extras" checked={pick.extras} onChange={event => updatePick(character.slug, {extras: event.target.checked})} />
                                                    <span>Пассивный навык и 12 узлов методов</span>
                                                </label>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        {selected.length > 0 && (
                            <a className="mp-mobile-next" href="#planner-summary">
                                Дальше: что у вас есть
                                <ArrowRightIcon />
                            </a>
                        )}
                    </section>
                </div>

                <aside ref={summaryRef} id="planner-summary" className={`mp-summary${hasPlan ? ' has-plan' : ''}${complete ? ' is-complete' : ''}`} aria-label="Сводка плана">
                    <div className="mp-summary-head">
                        <div className="mp-summary-title">
                            <p className="mp-eyebrow">Смета</p>
                            <h2>Ваш план</h2>
                        </div>
                        {hasPlan && (
                            <p className={`mp-status-badge${complete ? ' is-done' : ''}`} aria-live="polite" data-plan-status>
                                {complete ? 'Всё собрано' : `Осталось: ${formatNumber(progress.totalLeft)} ${plural(progress.totalLeft, 'предмет', 'предмета', 'предметов')}`}
                            </p>
                        )}
                    </div>

                    {!hasPlan ? (
                        <div className="mp-summary-empty">
                            <ProgressRing percent={0}>
                                <img className="mp-gauge-emblem" src="/images/palace-emblem.svg" alt="" width="30" height="30" loading="lazy" />
                                <span className="mp-gauge-label">Собрано</span>
                                <strong className="mp-gauge-value">0%</strong>
                            </ProgressRing>
                            <p className="mp-empty-title">{selected.length > 0 ? 'Нет материалов' : 'План пуст'}</p>
                            <p className="mp-empty-note">
                                {selected.length > 0
                                    ? 'Для выбранных уровней материалы не требуются — проверьте настройки.'
                                    : 'Отметьте героев слева — здесь появится расчёт материалов и унций.'}
                            </p>
                        </div>
                    ) : (
                        <div className="mp-summary-body">
                            <div className="mp-summary-top">
                                <ProgressRing percent={progress.percent}>
                                    <span className="mp-gauge-label">Собрано</span>
                                    <strong key={`percent-${progress.percent}`} className="mp-gauge-value" data-progress-percent>{progress.percent}%</strong>
                                </ProgressRing>
                                <div className="mp-metrics">
                                    <div className="mp-metric">
                                        <span className="mp-metric-label">Предметы</span>
                                        <strong key={`count-${progress.collected}-${progress.totalQty}`} data-progress-count>{formatNumber(progress.collected)} / {formatNumber(progress.totalQty)}</strong>
                                        <small>{plural(progress.totalQty, 'предмет', 'предмета', 'предметов')}</small>
                                    </div>
                                    <div className="mp-metric">
                                        <span className="mp-metric-label">Унции</span>
                                        <strong key={`ounce-${progress.ounceLeft}`} data-ounce-left>{formatNumber(progress.ounceLeft)}</strong>
                                        <small>осталось</small>
                                    </div>
                                </div>
                            </div>
                            <div className="mp-progress-track" role="progressbar" aria-label="Собрано материалов" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress.percent}>
                                <span style={{width: `${progress.percent}%`}} />
                            </div>
                            <div className="mp-summary-meta">
                                <ul className="mp-plan-avatars" aria-label="Персонажи в плане">
                                    {selected.map(character => (
                                        <li key={character.slug} title={character.name}>
                                            <img src={character.portrait} alt={character.name} width="28" height="28" loading="lazy" />
                                        </li>
                                    ))}
                                </ul>
                                <div className="mp-summary-actions">
                                    <button type="button" className="mp-chip-button" onClick={clearOwned}>
                                        <ResetIcon />
                                        Очистить запасы
                                    </button>
                                    <button type="button" className="mp-chip-button" onClick={resetAll}>Начать заново</button>
                                </div>
                            </div>
                            <div ref={materialsRef} id="planner-total" className="mp-materials-wrap">
                                <p className="mp-hint">
                                    Введите, сколько у вас уже есть, или нажмите
                                    <span className="mp-hint-check"><CheckIcon /></span>
                                    , чтобы отметить материал собранным.
                                </p>
                                {MATERIAL_GROUPS.map(group => {
                                    const groupItems = items.filter(item => item.group === group.id);
                                    if (groupItems.length === 0) return null;
                                    return (
                                        <section key={group.id} className="mp-material-group" aria-label={group.label}>
                                            <h3>{group.label}<span aria-hidden="true" /></h3>
                                            <ul className="mp-materials">
                                                {groupItems.map((item, index) => {
                                                    const done = item.left === 0;
                                                    const ratio = Math.min(item.owned, item.qty) / item.qty;
                                                    const tone = done ? 'done' : ratio >= 0.5 ? 'half' : 'low';
                                                    const inputId = `mp-owned-${item.id}`;
                                                    return (
                                                        <li key={item.id} className={`mp-material is-${tone}`} data-material={item.id} style={{'--mp-i': index}}>
                                                            <span className="mp-material-icon">
                                                                <img src={item.icon} alt="" width="34" height="34" loading="lazy" />
                                                            </span>
                                                            <span className="mp-material-main">
                                                                {knownMaterials.has(item.id) ? <a className="mp-material-name" href={`/library/material/${encodeURIComponent(item.id)}`}>{item.name}</a> : <span className="mp-material-name">{item.name}</span>}
                                                                <span className="mp-material-bar-row">
                                                                    <span className="mp-material-bar" aria-hidden="true">
                                                                        <span style={{width: `${Math.min(100, ratio * 100)}%`}} />
                                                                    </span>
                                                                    <span className="mp-material-left">{done ? 'Готово' : `Осталось: ${formatNumber(item.left)}`}</span>
                                                                </span>
                                                            </span>
                                                            <label className="mp-sr-only" htmlFor={inputId}>Сколько есть: {item.name}, нужно {formatNumber(item.qty)}</label>
                                                            <span className="mp-stepper">
                                                                <button type="button" aria-label={`На одну меньше: ${item.name}`} onClick={() => setOwned(item.id, item.owned - 1)}>
                                                                    <MinusIcon />
                                                                </button>
                                                                <input
                                                                    id={inputId}
                                                                    data-owned={item.id}
                                                                    type="number"
                                                                    inputMode="numeric"
                                                                    min="0"
                                                                    step="1"
                                                                    value={owned[item.id] ?? ''}
                                                                    placeholder="0"
                                                                    style={{width: `${Math.max(3, String(owned[item.id] ?? '').length) + 2}ch`}}
                                                                    onChange={event => setOwned(item.id, event.target.valueAsNumber)}
                                                                />
                                                                <button type="button" aria-label={`На одну больше: ${item.name}`} onClick={() => setOwned(item.id, item.owned + 1)}>
                                                                    <PlusIcon />
                                                                </button>
                                                            </span>
                                                            <button
                                                                type="button"
                                                                className={`mp-complete${done ? ' is-done' : ''}`}
                                                                data-complete={item.id}
                                                                aria-label={done ? `Сбросить: ${item.name}` : `Отметить собранным: ${item.name}`}
                                                                aria-pressed={done}
                                                                title={done ? 'Сбросить' : `Отметить собранным: ${formatNumber(item.qty)}`}
                                                                onClick={() => setOwned(item.id, done ? 0 : item.qty)}
                                                            >
                                                                <CheckIcon />
                                                            </button>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        </section>
                                    );
                                })}
                                <p className="mp-note">План сохраняется только в этом браузере.</p>
                            </div>
                            {materialsOverflow && !materialsAtEnd && <span className="mp-scroll-fade" aria-hidden="true" />}
                        </div>
                    )}
                </aside>
            </div>

            <a
                className={`mp-mobile-bar${showMobileBar ? ' is-visible' : ''}`}
                href="#planner-summary"
                aria-hidden={!showMobileBar}
                tabIndex={showMobileBar ? 0 : -1}
            >
                <span className="mp-mobile-percent">{progress.percent}%</span>
                <span className="mp-mobile-copy">
                    <span className="mp-mobile-label">Собрано</span>
                    <span className="mp-mobile-text">
                        Осталось: {formatNumber(progress.ounceLeft)} унций · {formatNumber(progress.totalLeft)} {plural(progress.totalLeft, 'предмет', 'предмета', 'предметов')}
                    </span>
                </span>
                <span className="mp-mobile-plan">План ↑</span>
            </a>
        </div>
    );
}
