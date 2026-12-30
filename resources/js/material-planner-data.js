export const MATERIAL_PLANNER_KEY = 'silver-palace.material-planner.v1';

export const MATERIAL_GROUPS = [
    {id: 'ounce', label: 'Унции'},
    {id: 'concentrate', label: 'Концентраты атрибутов'},
    {id: 'break', label: 'Прочие материалы прорыва'},
    {id: 'methods', label: 'Материалы методов'},
    {id: 'skill', label: 'Прочие материалы навыков'},
];

export const SKILL_LABELS = ['Базовая атака', 'Навык', 'Сверхспособность', 'Тактическая атака'];

// Rows are Potential Break levels 1-6; columns: Ounce, attribute concentrate,
// shared break material, then four character break materials.
export const BREAK_COSTS = [
    [6000, 1, 3, 3, 0, 0, 0],
    [18000, 2, 5, 0, 3, 0, 0],
    [30000, 4, 10, 0, 5, 0, 0],
    [60000, 8, 15, 0, 0, 5, 0],
    [96000, 12, 25, 0, 0, 8, 0],
    [144000, 20, 35, 0, 0, 0, 5],
];

// Rows are skill upgrades 2-10; the same columns as BREAK_COSTS.
export const SKILL_COSTS = [
    [3750, 3, 0, 0, 0, 0, 0],
    [7500, 5, 0, 0, 0, 0, 0],
    [14000, 0, 3, 0, 0, 0, 0],
    [20000, 0, 5, 0, 0, 0, 0],
    [30000, 0, 0, 3, 0, 1, 0],
    [37500, 0, 0, 5, 0, 1, 0],
    [47500, 0, 0, 0, 3, 2, 0],
    [65000, 0, 0, 0, 4, 2, 0],
    [75000, 0, 0, 0, 6, 3, 1],
];

// Client 1.0.1.5: passive unlock and all 12 Method stat nodes have distinct costs.
// See https://silverpalace.hanthienhai.com/characters/detective/materials/
// Columns match the skill material mapping; the boss material is column 5.
export const PASSIVE_COSTS = [3750, 3, 0, 0, 0, 0, 0];
export const METHOD_NODE_COSTS = [335750, 6, 6, 14, 14, 14, 0];

export const MATERIALS = {
    'ounce': {id: 'ounce', name: 'Унции', icon: '/images/materials/ounce.webp', group: 'ounce'},
    'rectified-high-temp-concentrate': {id: 'rectified-high-temp-concentrate', name: 'Очищенный высокотемпературный концентрат', icon: '/images/materials/rectified-high-temp-concentrate.webp', group: 'concentrate'},
    'ephemeral-electrified-core': {id: 'ephemeral-electrified-core', name: 'Недолговечное электрифицированное ядро', icon: '/images/materials/ephemeral-electrified-core.webp', group: 'break'},
    'crude-metal-blooded-claw': {id: 'crude-metal-blooded-claw', name: 'Простой коготь металлокровного', icon: '/images/materials/crude-metal-blooded-claw.webp', group: 'break'},
    'intact-metal-blooded-claw': {id: 'intact-metal-blooded-claw', name: 'Целый коготь металлокровного', icon: '/images/materials/intact-metal-blooded-claw.webp', group: 'break'},
    'rare-metal-blooded-claw': {id: 'rare-metal-blooded-claw', name: 'Редкий коготь металлокровного', icon: '/images/materials/rare-metal-blooded-claw.webp', group: 'break'},
    'heirloom-metal-blooded-claw': {id: 'heirloom-metal-blooded-claw', name: 'Фамильный коготь металлокровного', icon: '/images/materials/heirloom-metal-blooded-claw.webp', group: 'break'},
    'heros-instinct': {id: 'heros-instinct', name: 'Чутье Героя', icon: '/images/materials/heros-instinct.webp', group: 'methods'},
    'heros-insight': {id: 'heros-insight', name: 'Проницательность Героя', icon: '/images/materials/heros-insight.webp', group: 'methods'},
    'heros-gauntlet': {id: 'heros-gauntlet', name: 'Испытание Героя', icon: '/images/materials/heros-gauntlet.webp', group: 'methods'},
    'heros-legacy': {id: 'heros-legacy', name: 'Наследие Героя', icon: '/images/materials/heros-legacy.webp', group: 'methods'},
    'everburning-chainsword': {id: 'everburning-chainsword', name: 'Пылающий цепной меч', icon: '/images/materials/everburning-chainsword.webp', group: 'skill'},
    'twin-argent-strands': {id: 'twin-argent-strands', name: 'Двойной Серебряный путь', icon: '/images/materials/twin-argent-strands.webp', group: 'skill'},
    'rectified-condensate-concentrate': {id: 'rectified-condensate-concentrate', name: 'Очищенный конденсированный концентрат', icon: '/images/materials/rectified-condensate-concentrate.webp', group: 'concentrate'},
    'can-conch': {id: 'can-conch', name: 'Жестяной моллюск', icon: '/images/materials/can-conch.webp', group: 'break'},
    'damaged-power-core': {id: 'damaged-power-core', name: 'Поврежденное энергоядро', icon: '/images/materials/damaged-power-core.webp', group: 'break'},
    'short-circuited-power-core': {id: 'short-circuited-power-core', name: 'Закоротившее энергоядро', icon: '/images/materials/short-circuited-power-core.webp', group: 'break'},
    'complete-power-core': {id: 'complete-power-core', name: 'Полноценное энергоядро', icon: '/images/materials/complete-power-core.webp', group: 'break'},
    'custom-power-core': {id: 'custom-power-core', name: 'Энергоядро на заказ', icon: '/images/materials/custom-power-core.webp', group: 'break'},
    'witnesss-instinct': {id: 'witnesss-instinct', name: 'Чутье Свидетеля', icon: '/images/materials/witnesss-instinct.webp', group: 'methods'},
    'witnesss-insight': {id: 'witnesss-insight', name: 'Проницательность Свидетеля', icon: '/images/materials/witnesss-insight.webp', group: 'methods'},
    'witnesss-gauntlet': {id: 'witnesss-gauntlet', name: 'Испытание Свидетеля', icon: '/images/materials/witnesss-gauntlet.webp', group: 'methods'},
    'witnesss-legacy': {id: 'witnesss-legacy', name: 'Наследие Свидетеля', icon: '/images/materials/witnesss-legacy.webp', group: 'methods'},
    'embryo-in-a-bottle': {id: 'embryo-in-a-bottle', name: 'Протогомункул', icon: '/images/materials/embryo-in-a-bottle.webp', group: 'skill'},
    'outlaws-instinct': {id: 'outlaws-instinct', name: 'Чутье Отступника', icon: '/images/materials/outlaws-instinct.webp', group: 'methods'},
    'outlaws-insight': {id: 'outlaws-insight', name: 'Проницательность Отступника', icon: '/images/materials/outlaws-insight.webp', group: 'methods'},
    'outlaws-gauntlet': {id: 'outlaws-gauntlet', name: 'Испытание Отступника', icon: '/images/materials/outlaws-gauntlet.webp', group: 'methods'},
    'outlaws-legacy': {id: 'outlaws-legacy', name: 'Наследие Отступника', icon: '/images/materials/outlaws-legacy.webp', group: 'methods'},
    'rectified-decay-concentrate': {id: 'rectified-decay-concentrate', name: 'Очищенный концентрат распада', icon: '/images/materials/rectified-decay-concentrate.webp', group: 'concentrate'},
    'recyclable-whitesand': {id: 'recyclable-whitesand', name: 'Перерабатываемый белый песок', icon: '/images/materials/recyclable-whitesand.webp', group: 'break'},
    'old-chains': {id: 'old-chains', name: 'Старые цепи', icon: '/images/materials/old-chains.webp', group: 'break'},
    'mass-produced-chains': {id: 'mass-produced-chains', name: 'Цепи массового производства', icon: '/images/materials/mass-produced-chains.webp', group: 'break'},
    'newly-forged-chains': {id: 'newly-forged-chains', name: 'Новые кованые цепи', icon: '/images/materials/newly-forged-chains.webp', group: 'break'},
    'artificed-chains': {id: 'artificed-chains', name: 'Цепи тонкой работы', icon: '/images/materials/artificed-chains.webp', group: 'break'},
    'saviours-instinct': {id: 'saviours-instinct', name: 'Чутье Спасителя', icon: '/images/materials/saviours-instinct.webp', group: 'methods'},
    'saviours-insight': {id: 'saviours-insight', name: 'Проницательность Спасителя', icon: '/images/materials/saviours-insight.webp', group: 'methods'},
    'saviours-gauntlet': {id: 'saviours-gauntlet', name: 'Испытание Спасителя', icon: '/images/materials/saviours-gauntlet.webp', group: 'methods'},
    'saviours-legacy': {id: 'saviours-legacy', name: 'Наследие Спасителя', icon: '/images/materials/saviours-legacy.webp', group: 'methods'},
    'golden-bough-mistletoe': {id: 'golden-bough-mistletoe', name: 'Серебряная омела', icon: '/images/materials/golden-bough-mistletoe.webp', group: 'break'},
    'broken-signal-receiver': {id: 'broken-signal-receiver', name: 'Сломанный приемник', icon: '/images/materials/broken-signal-receiver.webp', group: 'break'},
    'intact-signal-receiver': {id: 'intact-signal-receiver', name: 'Целый приемник', icon: '/images/materials/intact-signal-receiver.webp', group: 'break'},
    'special-signal-receiver': {id: 'special-signal-receiver', name: 'Особый приемник', icon: '/images/materials/special-signal-receiver.webp', group: 'break'},
    'customised-signal-receiver': {id: 'customised-signal-receiver', name: 'Приемник на заказ', icon: '/images/materials/customised-signal-receiver.webp', group: 'break'},
    'victims-instinct': {id: 'victims-instinct', name: 'Чутье Жертвы', icon: '/images/materials/victims-instinct.webp', group: 'methods'},
    'victims-insight': {id: 'victims-insight', name: 'Проницательность Жертвы', icon: '/images/materials/victims-insight.webp', group: 'methods'},
    'victims-gauntlet': {id: 'victims-gauntlet', name: 'Испытание Жертвы', icon: '/images/materials/victims-gauntlet.webp', group: 'methods'},
    'victims-legacy': {id: 'victims-legacy', name: 'Наследие Жертвы', icon: '/images/materials/victims-legacy.webp', group: 'methods'},
    'rectified-essence-concentrate': {id: 'rectified-essence-concentrate', name: 'Очищенный основной концентрат', icon: '/images/materials/rectified-essence-concentrate.webp', group: 'concentrate'},
    'intern-maid-name-tag': {id: 'intern-maid-name-tag', name: 'Значок служанки-стажерки', icon: '/images/materials/intern-maid-name-tag.webp', group: 'break'},
    'official-maid-name-tag': {id: 'official-maid-name-tag', name: 'Значок действующей служанки', icon: '/images/materials/official-maid-name-tag.webp', group: 'break'},
    'advanced-maid-name-tag': {id: 'advanced-maid-name-tag', name: 'Значок продвинутой служанки', icon: '/images/materials/advanced-maid-name-tag.webp', group: 'break'},
    'royal-maid-name-tag': {id: 'royal-maid-name-tag', name: 'Значок королевской служанки', icon: '/images/materials/royal-maid-name-tag.webp', group: 'break'},
    'rectified-darkmatter-concentrate': {id: 'rectified-darkmatter-concentrate', name: 'Очищенный концентрат темной материи', icon: '/images/materials/rectified-darkmatter-concentrate.webp', group: 'concentrate'},
    'guardians-instinct': {id: 'guardians-instinct', name: 'Чутье Стража', icon: '/images/materials/guardians-instinct.webp', group: 'methods'},
    'guardians-insight': {id: 'guardians-insight', name: 'Проницательность Стража', icon: '/images/materials/guardians-insight.webp', group: 'methods'},
    'guardians-gauntlet': {id: 'guardians-gauntlet', name: 'Испытание Стража', icon: '/images/materials/guardians-gauntlet.webp', group: 'methods'},
    'guardians-legacy': {id: 'guardians-legacy', name: 'Наследие Стража', icon: '/images/materials/guardians-legacy.webp', group: 'methods'},
    'rectified-conductive-concentrate': {id: 'rectified-conductive-concentrate', name: 'Очищенный проводящий концентрат', icon: '/images/materials/rectified-conductive-concentrate.webp', group: 'concentrate'},
    'rectified-ferrugo-concentrate': {id: 'rectified-ferrugo-concentrate', name: 'Очищенный коррозионный концентрат', icon: '/images/materials/rectified-ferrugo-concentrate.webp', group: 'concentrate'},
};

export const MATERIAL_PLANNER_CHARACTERS = [
    {
        slug: 'alf',
        name: 'Альф',
        element: 'Игнис',
        identity: 'Герой',
        accent: '#FF7A4A',
        portrait: '/images/characters/thumbs/alf.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-high-temp-concentrate', col: 1}, {id: 'ephemeral-electrified-core', col: 2}, {id: 'crude-metal-blooded-claw', col: 3}, {id: 'intact-metal-blooded-claw', col: 4}, {id: 'rare-metal-blooded-claw', col: 5}, {id: 'heirloom-metal-blooded-claw', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'heros-instinct', col: 1}, {id: 'heros-insight', col: 2}, {id: 'heros-gauntlet', col: 3}, {id: 'heros-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'argos',
        name: 'Аргос',
        element: 'Гляцио',
        identity: 'Свидетель',
        accent: '#5DC2F2',
        portrait: '/images/characters/thumbs/argos.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-condensate-concentrate', col: 1}, {id: 'can-conch', col: 2}, {id: 'damaged-power-core', col: 3}, {id: 'short-circuited-power-core', col: 4}, {id: 'complete-power-core', col: 5}, {id: 'custom-power-core', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'witnesss-instinct', col: 1}, {id: 'witnesss-insight', col: 2}, {id: 'witnesss-gauntlet', col: 3}, {id: 'witnesss-legacy', col: 4}, {id: 'embryo-in-a-bottle', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'bentham',
        name: 'Бентам',
        element: 'Гляцио',
        identity: 'Отступник',
        accent: '#5DC2F2',
        portrait: '/images/characters/thumbs/bentham.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-condensate-concentrate', col: 1}, {id: 'ephemeral-electrified-core', col: 2}, {id: 'crude-metal-blooded-claw', col: 3}, {id: 'intact-metal-blooded-claw', col: 4}, {id: 'rare-metal-blooded-claw', col: 5}, {id: 'heirloom-metal-blooded-claw', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'outlaws-instinct', col: 1}, {id: 'outlaws-insight', col: 2}, {id: 'outlaws-gauntlet', col: 3}, {id: 'outlaws-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'captain-kaboom',
        name: 'Капитан Бабах',
        element: 'Радиацио',
        identity: 'Спаситель',
        accent: '#5CD08A',
        portrait: '/images/characters/thumbs/captain-kaboom.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-decay-concentrate', col: 1}, {id: 'recyclable-whitesand', col: 2}, {id: 'old-chains', col: 3}, {id: 'mass-produced-chains', col: 4}, {id: 'newly-forged-chains', col: 5}, {id: 'artificed-chains', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'saviours-instinct', col: 1}, {id: 'saviours-insight', col: 2}, {id: 'saviours-gauntlet', col: 3}, {id: 'saviours-legacy', col: 4}, {id: 'embryo-in-a-bottle', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'cinderella',
        name: 'Золушка',
        element: 'Игнис',
        identity: 'Отступник',
        accent: '#FF7A4A',
        portrait: '/images/characters/thumbs/cinderella.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-high-temp-concentrate', col: 1}, {id: 'golden-bough-mistletoe', col: 2}, {id: 'crude-metal-blooded-claw', col: 3}, {id: 'intact-metal-blooded-claw', col: 4}, {id: 'rare-metal-blooded-claw', col: 5}, {id: 'heirloom-metal-blooded-claw', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'outlaws-instinct', col: 1}, {id: 'outlaws-insight', col: 2}, {id: 'outlaws-gauntlet', col: 3}, {id: 'outlaws-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'cordelia',
        name: 'Корделия',
        element: 'Игнис',
        identity: 'Жертва',
        accent: '#FF7A4A',
        portrait: '/images/characters/thumbs/cordelia.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-high-temp-concentrate', col: 1}, {id: 'recyclable-whitesand', col: 2}, {id: 'broken-signal-receiver', col: 3}, {id: 'intact-signal-receiver', col: 4}, {id: 'special-signal-receiver', col: 5}, {id: 'customised-signal-receiver', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'victims-instinct', col: 1}, {id: 'victims-insight', col: 2}, {id: 'victims-gauntlet', col: 3}, {id: 'victims-legacy', col: 4}, {id: 'embryo-in-a-bottle', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'cynthia-ii',
        name: 'Синтия II',
        element: 'Альба',
        identity: 'Свидетель',
        accent: '#ECE6D8',
        portrait: '/images/characters/thumbs/cynthia-ii.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-essence-concentrate', col: 1}, {id: 'can-conch', col: 2}, {id: 'intern-maid-name-tag', col: 3}, {id: 'official-maid-name-tag', col: 4}, {id: 'advanced-maid-name-tag', col: 5}, {id: 'royal-maid-name-tag', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'witnesss-instinct', col: 1}, {id: 'witnesss-insight', col: 2}, {id: 'witnesss-gauntlet', col: 3}, {id: 'witnesss-legacy', col: 4}, {id: 'embryo-in-a-bottle', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'detective',
        name: 'Детектив',
        element: 'Гравитас',
        identity: 'Герой',
        accent: '#A57BFF',
        portrait: '/images/characters/thumbs/detective.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-darkmatter-concentrate', col: 1}, {id: 'golden-bough-mistletoe', col: 2}, {id: 'crude-metal-blooded-claw', col: 3}, {id: 'intact-metal-blooded-claw', col: 4}, {id: 'rare-metal-blooded-claw', col: 5}, {id: 'heirloom-metal-blooded-claw', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'heros-instinct', col: 1}, {id: 'heros-insight', col: 2}, {id: 'heros-gauntlet', col: 3}, {id: 'heros-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'feys',
        name: 'Фэй',
        element: 'Гравитас',
        identity: 'Страж',
        accent: '#A57BFF',
        portrait: '/images/characters/thumbs/feys.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-darkmatter-concentrate', col: 1}, {id: 'ephemeral-electrified-core', col: 2}, {id: 'old-chains', col: 3}, {id: 'mass-produced-chains', col: 4}, {id: 'newly-forged-chains', col: 5}, {id: 'artificed-chains', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'guardians-instinct', col: 1}, {id: 'guardians-insight', col: 2}, {id: 'guardians-gauntlet', col: 3}, {id: 'guardians-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'firtho',
        name: 'Фирто',
        element: 'Радиацио',
        identity: 'Страж',
        accent: '#5CD08A',
        portrait: '/images/characters/thumbs/firtho.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-decay-concentrate', col: 1}, {id: 'ephemeral-electrified-core', col: 2}, {id: 'old-chains', col: 3}, {id: 'mass-produced-chains', col: 4}, {id: 'newly-forged-chains', col: 5}, {id: 'artificed-chains', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'guardians-instinct', col: 1}, {id: 'guardians-insight', col: 2}, {id: 'guardians-gauntlet', col: 3}, {id: 'guardians-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'gratia',
        name: 'Грация',
        element: 'Гляцио',
        identity: 'Страж',
        accent: '#5DC2F2',
        portrait: '/images/characters/thumbs/gratia.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-condensate-concentrate', col: 1}, {id: 'ephemeral-electrified-core', col: 2}, {id: 'old-chains', col: 3}, {id: 'mass-produced-chains', col: 4}, {id: 'newly-forged-chains', col: 5}, {id: 'artificed-chains', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'guardians-instinct', col: 1}, {id: 'guardians-insight', col: 2}, {id: 'guardians-gauntlet', col: 3}, {id: 'guardians-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'grimm',
        name: 'Гримм',
        element: 'Фульмен',
        identity: 'Свидетель',
        accent: '#F5CF45',
        portrait: '/images/characters/thumbs/grimm.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-conductive-concentrate', col: 1}, {id: 'can-conch', col: 2}, {id: 'intern-maid-name-tag', col: 3}, {id: 'official-maid-name-tag', col: 4}, {id: 'advanced-maid-name-tag', col: 5}, {id: 'royal-maid-name-tag', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'witnesss-instinct', col: 1}, {id: 'witnesss-insight', col: 2}, {id: 'witnesss-gauntlet', col: 3}, {id: 'witnesss-legacy', col: 4}, {id: 'embryo-in-a-bottle', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'gucia',
        name: 'Гуча',
        element: 'Альба',
        identity: 'Спаситель',
        accent: '#ECE6D8',
        portrait: '/images/characters/thumbs/gucia.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-essence-concentrate', col: 1}, {id: 'can-conch', col: 2}, {id: 'damaged-power-core', col: 3}, {id: 'short-circuited-power-core', col: 4}, {id: 'complete-power-core', col: 5}, {id: 'custom-power-core', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'saviours-instinct', col: 1}, {id: 'saviours-insight', col: 2}, {id: 'saviours-gauntlet', col: 3}, {id: 'saviours-legacy', col: 4}, {id: 'embryo-in-a-bottle', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'lorin',
        name: 'Лорин',
        element: 'Фульмен',
        identity: 'Страж',
        accent: '#F5CF45',
        portrait: '/images/characters/thumbs/lorin.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-conductive-concentrate', col: 1}, {id: 'recyclable-whitesand', col: 2}, {id: 'broken-signal-receiver', col: 3}, {id: 'intact-signal-receiver', col: 4}, {id: 'special-signal-receiver', col: 5}, {id: 'customised-signal-receiver', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'guardians-instinct', col: 1}, {id: 'guardians-insight', col: 2}, {id: 'guardians-gauntlet', col: 3}, {id: 'guardians-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'morgane',
        name: 'Моргейн',
        element: 'Ферруго',
        identity: 'Жертва',
        accent: '#C98A55',
        portrait: '/images/characters/thumbs/morgane.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-ferrugo-concentrate', col: 1}, {id: 'can-conch', col: 2}, {id: 'intern-maid-name-tag', col: 3}, {id: 'official-maid-name-tag', col: 4}, {id: 'advanced-maid-name-tag', col: 5}, {id: 'royal-maid-name-tag', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'victims-instinct', col: 1}, {id: 'victims-insight', col: 2}, {id: 'victims-gauntlet', col: 3}, {id: 'victims-legacy', col: 4}, {id: 'embryo-in-a-bottle', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'red-rose',
        name: 'Алая Роза',
        element: 'Игнис',
        identity: 'Спаситель',
        accent: '#FF7A4A',
        portrait: '/images/characters/thumbs/red-rose.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-high-temp-concentrate', col: 1}, {id: 'can-conch', col: 2}, {id: 'intern-maid-name-tag', col: 3}, {id: 'official-maid-name-tag', col: 4}, {id: 'advanced-maid-name-tag', col: 5}, {id: 'royal-maid-name-tag', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'saviours-instinct', col: 1}, {id: 'saviours-insight', col: 2}, {id: 'saviours-gauntlet', col: 3}, {id: 'saviours-legacy', col: 4}, {id: 'embryo-in-a-bottle', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'rex',
        name: 'Рекс',
        element: 'Фульмен',
        identity: 'Герой',
        accent: '#F5CF45',
        portrait: '/images/characters/thumbs/rex.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-conductive-concentrate', col: 1}, {id: 'golden-bough-mistletoe', col: 2}, {id: 'crude-metal-blooded-claw', col: 3}, {id: 'intact-metal-blooded-claw', col: 4}, {id: 'rare-metal-blooded-claw', col: 5}, {id: 'heirloom-metal-blooded-claw', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'heros-instinct', col: 1}, {id: 'heros-insight', col: 2}, {id: 'heros-gauntlet', col: 3}, {id: 'heros-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'skink',
        name: 'Сцинк',
        element: 'Радиацио',
        identity: 'Отступник',
        accent: '#5CD08A',
        portrait: '/images/characters/thumbs/skink.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-decay-concentrate', col: 1}, {id: 'can-conch', col: 2}, {id: 'intern-maid-name-tag', col: 3}, {id: 'official-maid-name-tag', col: 4}, {id: 'advanced-maid-name-tag', col: 5}, {id: 'royal-maid-name-tag', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'outlaws-instinct', col: 1}, {id: 'outlaws-insight', col: 2}, {id: 'outlaws-gauntlet', col: 3}, {id: 'outlaws-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'susan',
        name: 'Сьюзен',
        element: 'Гравитас',
        identity: 'Страж',
        accent: '#A57BFF',
        portrait: '/images/characters/thumbs/susan.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-darkmatter-concentrate', col: 1}, {id: 'ephemeral-electrified-core', col: 2}, {id: 'old-chains', col: 3}, {id: 'mass-produced-chains', col: 4}, {id: 'newly-forged-chains', col: 5}, {id: 'artificed-chains', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'guardians-instinct', col: 1}, {id: 'guardians-insight', col: 2}, {id: 'guardians-gauntlet', col: 3}, {id: 'guardians-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
    {
        slug: 'tinsley',
        name: 'Тинсли',
        element: 'Альба',
        identity: 'Страж',
        accent: '#ECE6D8',
        portrait: '/images/characters/thumbs/tinsley.webp',
        ascension: [{id: 'ounce', col: 0}, {id: 'rectified-essence-concentrate', col: 1}, {id: 'recyclable-whitesand', col: 2}, {id: 'broken-signal-receiver', col: 3}, {id: 'intact-signal-receiver', col: 4}, {id: 'special-signal-receiver', col: 5}, {id: 'customised-signal-receiver', col: 6}],
        skills: [{id: 'ounce', col: 0}, {id: 'guardians-instinct', col: 1}, {id: 'guardians-insight', col: 2}, {id: 'guardians-gauntlet', col: 3}, {id: 'guardians-legacy', col: 4}, {id: 'everburning-chainsword', col: 5}, {id: 'twin-argent-strands', col: 6}],
    },
];

const GROUP_ORDER = new Map(MATERIAL_GROUPS.map((group, index) => [group.id, index]));

function clamp(value, min, max, fallback) {
    const number = Math.floor(Number(value));
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

function ownedCount(value) {
    const number = Math.floor(Number(value));
    return Number.isFinite(number) && number > 0 ? number : 0;
}

function addVector(target, source) {
    source.forEach((value, index) => {
        target[index] += value ?? 0;
    });
}

export function defaultPick() {
    return {breakFrom: 0, breakTo: 6, skills: SKILL_LABELS.map(() => [1, 10]), extras: true};
}

export function normalizePick(value) {
    const pick = value && typeof value === 'object' ? value : {};
    if (typeof pick.ascension === 'boolean' || typeof pick.skills === 'boolean') {
        return {
            breakFrom: 0,
            breakTo: pick.ascension ? 6 : 0,
            skills: SKILL_LABELS.map(() => [1, pick.skills ? 10 : 1]),
            extras: Boolean(pick.skills),
        };
    }
    const breakFrom = clamp(pick.breakFrom, 0, 6, 0);
    const breakTo = clamp(pick.breakTo, breakFrom, 6, breakFrom);
    const savedSkills = Array.isArray(pick.skills) ? pick.skills : [];
    return {
        breakFrom,
        breakTo,
        skills: SKILL_LABELS.map((_, index) => {
            const pair = Array.isArray(savedSkills[index]) ? savedSkills[index] : [];
            const from = clamp(pair[0], 1, 10, 1);
            return [from, clamp(pair[1], from, 10, from)];
        }),
        extras: pick.extras !== false,
    };
}

export function characterCosts(character, pickValue) {
    const pick = normalizePick(pickValue);
    const ascensionTotals = new Array(BREAK_COSTS[0].length).fill(0);
    for (let level = pick.breakFrom; level < pick.breakTo; level += 1) {
        addVector(ascensionTotals, BREAK_COSTS[level]);
    }
    const skillTotals = new Array(SKILL_COSTS[0].length).fill(0);
    for (const [from, to] of pick.skills) {
        for (let level = from; level < to; level += 1) {
            addVector(skillTotals, SKILL_COSTS[level - 1]);
        }
    }
    if (pick.extras) {
        addVector(skillTotals, PASSIVE_COSTS);
        addVector(skillTotals, METHOD_NODE_COSTS);
    }
    return [
        ...character.ascension.map(material => ({...MATERIALS[material.id], col: material.col, qty: ascensionTotals[material.col] ?? 0})),
        ...character.skills.map(material => ({...MATERIALS[material.id], col: material.col, qty: skillTotals[material.col] ?? 0})),
    ].filter(item => item.qty > 0);
}

export function characterOunceTotal(character, pickValue) {
    return characterCosts(character, pickValue)
        .filter(item => item.id === 'ounce')
        .reduce((total, item) => total + item.qty, 0);
}

export function mergePlanMaterials(characters, picks, owned = {}) {
    const totals = new Map();
    for (const character of characters) {
        const pick = picks?.[character.slug];
        if (!pick) continue;
        for (const item of characterCosts(character, pick)) {
            const existing = totals.get(item.id);
            if (existing) existing.qty += item.qty;
            else totals.set(item.id, {...item});
        }
    }
    return [...totals.values()].map(item => {
        const ownedQty = ownedCount(owned[item.id]);
        return {...item, owned: ownedQty, left: Math.max(0, item.qty - ownedQty)};
    }).sort((a, b) => (GROUP_ORDER.get(a.group) ?? 0) - (GROUP_ORDER.get(b.group) ?? 0));
}

export function planProgress(items) {
    const countable = items.filter(item => item.group !== 'ounce');
    const totalQty = countable.reduce((total, item) => total + item.qty, 0);
    const totalLeft = countable.reduce((total, item) => total + item.left, 0);
    const collected = totalQty - totalLeft;
    const percent = totalQty > 0 ? Math.round((collected / totalQty) * 100) : 0;
    const ounce = items.find(item => item.id === 'ounce');
    return {totalQty, totalLeft, collected, percent, ounceLeft: ounce?.left ?? 0};
}

export function parsePlannerState(raw, characters = MATERIAL_PLANNER_CHARACTERS) {
    const known = new Set(characters.map(character => character.slug));
    const picks = {};
    const owned = {};
    if (!raw || typeof raw !== 'object') return {picks, owned};
    if (raw.picks && typeof raw.picks === 'object') {
        for (const [slug, value] of Object.entries(raw.picks)) {
            if (known.has(slug)) picks[slug] = normalizePick(value);
        }
    }
    if (raw.owned && typeof raw.owned === 'object') {
        for (const [id, value] of Object.entries(raw.owned)) {
            if (!MATERIALS[id]) continue;
            const count = ownedCount(value);
            if (count > 0) owned[id] = count;
        }
    }
    return {picks, owned};
}

export function loadPlannerState(storage, search, characters = MATERIAL_PLANNER_CHARACTERS) {
    let store = storage;
    if (store === undefined) {
        try {
            store = globalThis.localStorage;
        } catch {
            store = null;
        }
    }
    let query = search;
    if (query === undefined) {
        try {
            query = globalThis.location?.search ?? '';
        } catch {
            query = '';
        }
    }
    let state = {picks: {}, owned: {}};
    try {
        const saved = store?.getItem(MATERIAL_PLANNER_KEY);
        if (saved !== null && saved !== undefined) {
            state = parsePlannerState(JSON.parse(saved), characters);
        }
    } catch {
        state = {picks: {}, owned: {}};
    }
    const requested = new URLSearchParams(query).get('character');
    if (requested && characters.some(character => character.slug === requested) && !state.picks[requested]) {
        state = {...state, picks: {...state.picks, [requested]: defaultPick()}};
    }
    return state;
}

export function savePlannerState(storage, state) {
    try {
        storage?.setItem(MATERIAL_PLANNER_KEY, JSON.stringify({picks: state?.picks ?? {}, owned: state?.owned ?? {}}));
    } catch {
        // Storage can be unavailable in private mode; the plan simply stays in memory.
    }
}
