/* ============================================================
   МИЛБРУК ЕЛИКСИРИ — статични данни (ефекти, съставки, доставчици,
   клиенти, рангове, модули). Нищо тук не се променя по време на игра.
   ============================================================ */
window.G = window.G || {};

G.EFFECTS = {
  refreshing:  { name: 'Освежаващо',      adj: 'Освежаващ',     color: '#4fc3f7', value: 1.6, want: 'нещо освежаващо' },
  energizing:  { name: 'Енергизиращо',    adj: 'Енергиен',      color: '#ffd54a', value: 2.6, want: 'нещо, което да ме държи буден' },
  relaxing:   { name: 'Релаксиращо',     adj: 'Успокояващ',    color: '#9b8cff', value: 2.4, want: 'нещо, което да ме успокои' },
  focusing:   { name: 'Съсредоточаващо', adj: 'Фокусиращ',      color: '#ff9a3c', value: 2.4, want: 'нещо, което да ми помогне да се концентрирам' },
  warming:    { name: 'Затоплящо',       adj: 'Затоплящ',      color: '#ff6b57', value: 1.9, want: 'нещо затоплящо' },
  recovering: { name: 'Възстановяващо',  adj: 'Възстановяващ', color: '#ff7fb0', value: 2.8, want: 'нещо, което да ме възстанови' },
  strengthening:{ name: 'Укрепващо',     adj: 'Укрепващ',      color: '#5fd36b', value: 2.6, want: 'нещо, което да ме укрепне' }
};

G.TIERS = [
  { name: 'Стандарт',   mult: 1.0,  color: '#c3cad3', minIng: 1 },
  { name: 'Премиум',    mult: 1.25, color: '#4fa3ff', minIng: 2 },
  { name: 'Сигнатурен', mult: 1.5,  color: '#b26cff', minIng: 4 },
  { name: 'Ексклузивен',mult: 1.75, color: '#ffb347', minIng: 6 }
];

/* type: ingredient | product(динамични в state.products) */
G.INGREDIENTS = {
  lemon:     { name: 'Лимон',            effects: { refreshing: 3 },                      price: 3,  icon: 'fruit',  color: '#f7d13e', supplier: 'martin', desc: 'Кисел и свеж.' },
  mint:      { name: 'Мента',            effects: { refreshing: 2, relaxing: 1 },         price: 3,  icon: 'leaf',   color: '#3fbf6a', supplier: 'martin', desc: 'Студена и уханна.' },
  sugar:     { name: 'Захар',            effects: { energizing: 1, warming: 1 },          price: 2,  icon: 'powder', color: '#f4f1ea', supplier: 'martin', desc: 'Бърза енергия.' },
  coffee:    { name: 'Кафени зърна',     effects: { energizing: 3 },                      price: 5,  icon: 'bean',   color: '#6b3e26', supplier: 'martin', desc: 'Силно кафеине.' },
  ginger:    { name: 'Джинджифил',       effects: { warming: 3, energizing: 1 },          price: 4,  icon: 'root',   color: '#d9a86c', supplier: 'teddy',  desc: 'Печи приятно.' },
  chamomile: { name: 'Лайка',            effects: { relaxing: 3 },                        price: 4,  icon: 'flower', color: '#fff3b0', supplier: 'teddy',  desc: 'Успокоява.' },
  honey:     { name: 'Мед',              effects: { recovering: 2, relaxing: 1, warming: 1 }, price: 6, icon: 'jar', color: '#f0a020', supplier: 'teddy', desc: 'Лековит и сладък.' },
  chili:     { name: 'Люта чушка',       effects: { warming: 2, energizing: 2 },          price: 5,  icon: 'fruit',  color: '#e8352a', supplier: 'teddy',  desc: 'Остра на вкус.' },
  turmeric:  { name: 'Куркума',          effects: { strengthening: 3, recovering: 1 },     price: 7,  icon: 'powder', color: '#f08a1d', supplier: 'petrov', desc: 'Златен прах.' },
  acai:      { name: 'Асаи',            effects: { recovering: 3, energizing: 1 },        price: 8,  icon: 'fruit',  color: '#5a2d82', supplier: 'petrov', desc: 'Горски плод.' },
  spirulina: { name: 'Спирулина',        effects: { strengthening: 2, focusing: 1 },       price: 7,  icon: 'powder', color: '#2e9e5b', supplier: 'petrov', desc: 'Зелена водорасъл.' },
  ginkgo:    { name: 'Гинко билоба',     effects: { focusing: 3 },                        price: 8,  icon: 'leaf',   color: '#9ac44a', supplier: 'petrov', desc: 'За ясна глава.' },
  ginseng:   { name: 'Женшен',           effects: { strengthening: 2, energizing: 2, recovering: 1 }, price: 10, icon: 'root', color: '#e6c9a3', supplier: 'victor', desc: 'Източна сила.' },
  lavender:  { name: 'Лавандула',        effects: { relaxing: 3, focusing: 1 },           price: 9,  icon: 'flower', color: '#b48cff', supplier: 'victor', desc: 'Ароматна и нежна.' },
  cocoa:     { name: 'Какао',            effects: { energizing: 2, focusing: 1, warming: 1 }, price: 9, icon: 'bean', color: '#4a2a1a', supplier: 'victor', desc: 'Горчив шоколад.' },
  guarana:   { name: 'Гуарана',          effects: { energizing: 4 },                      price: 11, icon: 'fruit',  color: '#d8262b', supplier: 'victor', desc: 'Чист кофеин.' }
};
for (const k in G.INGREDIENTS) G.INGREDIENTS[k].id = 'i_' + k;

G.SUPPLIERS = {
  martin: { id: 'martin', name: 'Мартин', rank: 0, hours: [6, 20], pos: [-9, -40], face: -Math.PI / 2,
            greeting: 'Хей, новак! Аз съм Мартин. Имам свежи неща за начинаещи — лимони, мента, захар, кафе. Пък после ще видим.',
            stock: { lemon: 20, mint: 20, sugar: 20, coffee: 15 }, shirt: '#e9e4d8', hat: '#2f3b4d', skin: '#e8b58f' },
  teddy:   { id: 'teddy', name: 'Теди', rank: 1, hours: [10, 26], pos: [84, -22], face: 0,
            greeting: 'Теди е. Търся ги зад сградите, където не се виждаме много. Джинджифил, лайка, мед, люти чушки — какво ти трябва?',
            stock: { ginger: 15, chamomile: 15, honey: 12, chili: 12 }, shirt: '#7b3fa0', hat: null, skin: '#c98a62' },
  petrov:  { id: 'petrov', name: 'Д-р Петров', rank: 2, hours: [18, 30], pos: [70, 38], face: Math.PI,
            greeting: 'Тшш… Работя само нощем. Куркума, асаи, спирулина, гинко — екзотика за сериозни смеси. Не казвай на никого.',
            stock: { turmeric: 10, acai: 10, spirulina: 10, ginkgo: 8 }, shirt: '#dfe6ee', hat: null, skin: '#f0c8a8' },
  victor:  { id: 'victor', name: 'Виктор', rank: 3, hours: [4, 12], pos: [40, 138], face: Math.PI,
            greeting: 'Току-що разтоварих. Женшен, лавандула, какао, гуарана — най-доброто пристига с първия кораб. Плащаш и носиш.',
            stock: { ginseng: 8, lavender: 8, cocoa: 8, guarana: 6 }, shirt: '#2b4f8f', hat: '#f2c230', skin: '#b87a52' }
};

/* Клиенти: want = желания ефект(и); tol = толерантност към надценка; qty = максимум бройки */
G.CUSTOMERS = [
  { id: 'ivo',    name: 'Иво',    rank: 0, hours: [8, 22],  home: [-64, -49],  want: ['refreshing'],                 tol: 1.35, qty: 3, shirt: '#d94b3a' },
  { id: 'mira',   name: 'Мира',   rank: 0, hours: [9, 21],  home: [-28, -20],  want: ['relaxing'],                   tol: 1.25, qty: 2, shirt: '#e6a8c8' },
  { id: 'gosho',  name: 'Гошо',   rank: 0, hours: [7, 18],  home: [-16, 78],   want: ['energizing'],                 tol: 1.45, qty: 3, shirt: '#3d6fb8' },
  { id: 'lili',   name: 'Лили',   rank: 0, hours: [10, 23], home: [-62.5, -14],   want: ['refreshing', 'energizing'],   tol: 1.15, qty: 2, shirt: '#f0e6a0' },
  { id: 'rado',   name: 'Радо',   rank: 1, hours: [8, 20],  home: [49, -8],    want: ['focusing'],                   tol: 1.3,  qty: 2, shirt: '#2f8f5b' },
  { id: 'sia',    name: 'Сия',    rank: 1, hours: [12, 26], home: [92, -50],   want: ['relaxing', 'recovering'],     tol: 1.2,  qty: 2, shirt: '#8e5bd6' },
  { id: 'dani',   name: 'Дани',   rank: 1, hours: [16, 28], home: [-28, -49.5],  want: ['energizing', 'focusing'],      tol: 1.4,  qty: 3, shirt: '#f08a2a' },
  { id: 'pepi',   name: 'Пепи',   rank: 1, hours: [9, 21],  home: [-48, 28],   want: ['warming'],                    tol: 1.25, qty: 3, shirt: '#c44b8a' },
  { id: 'niki',   name: 'Ники',   rank: 2, hours: [14, 26], home: [62.5, 30],    want: ['energizing', 'recovering'],    tol: 1.3,  qty: 3, shirt: '#5a5f6b' },
  { id: 'vyara',  name: 'Вяра',   rank: 2, hours: [5, 15],  home: [-10, 136],  want: ['recovering', 'strengthening'], tol: 1.3,  qty: 2, shirt: '#f3f3f3' },
  { id: 'stef',   name: 'Стеф',   rank: 2, hours: [8, 22],  home: [-64, 84],   want: ['strengthening'],              tol: 1.2,  qty: 3, shirt: '#3fa7c9' },
  { id: 'aleks',  name: 'Алекс',  rank: 3, hours: [18, 32], home: [40, 132],   want: ['energizing', 'strengthening'], tol: 1.35, qty: 3, shirt: '#1f1f26' },
  { id: 'bogdan', name: 'Богдан', rank: 3, hours: [6, 20],  home: [62.5, 62.5],    want: ['focusing', 'strengthening'],   tol: 1.3,  qty: 4, shirt: '#f2c230' },
  { id: 'ema',    name: 'Ема',    rank: 3, hours: [11, 25], home: [64, 8],     want: ['relaxing', 'focusing', 'warming'], tol: 1.2, qty: 2, shirt: '#ff6f91' }
];

G.REL_TIERS = [
  { min: 75, name: 'Близък',    color: '#ffb347' },
  { min: 50, name: 'Приятел',   color: '#4fa3ff' },
  { min: 25, name: 'Запознат',  color: '#5fd36b' },
  { min: 0,  name: 'Непознат',  color: '#9aa3ad' }
];

/* Изисквания за следващ ранг: [ключ, цел, (extra)] */
G.RANKS = [
  { name: 'Новак',            reqs: [['soldDistinct', 3], ['earned', 150]],   unlock: 'Доставчик: Теди · Нови клиенти' },
  { name: 'Уличен търговец', reqs: [['soldDistinct', 5], ['relAtLeast', 3, 25], ['earned', 600]], unlock: 'Доставчик: Д-р Петров · Подобрения за миксера' },
  { name: 'Търговец',         reqs: [['relAtLeast', 5, 50], ['earned', 2000], ['bigMix', 1]], unlock: 'Доставчик: Виктор · Подсилвател' },
  { name: 'Дистрибутор',      reqs: [['relAtLeast', 8, 50], ['earned', 6000]], unlock: '—' },
  { name: 'Магнат',           reqs: null, unlock: 'Максимален ранг!' }
];

G.MODULES = {
  filter: { name: 'Филтър',            price: 500,  rank: 1, desc: 'Премахва ефекта с най-малко количество (ако има поне 2 ефекта).' },
  conv1:  { name: 'Трансформатор Е→С', price: 700,  rank: 1, desc: 'Превръща цялото „Енергизиращо“ в „Съсредоточаващо“.' },
  conv2:  { name: 'Трансформатор Р→В', price: 900,  rank: 2, desc: 'Превръща цялото „Релаксиращо“ в „Възстановяващо“.' },
  boost:  { name: 'Подсилвател',       price: 1500, rank: 3, desc: 'Всички ефекти са с +50% количество.' }
};

G.REQ_LABELS = {
  soldDistinct: (n) => `Продай еликсир на ${n} различни клиенти`,
  earned:       (n) => `Спечели общо $${n} от продажби`,
  relAtLeast:   (n, v) => `${n} клиенти с отношение ≥ ${v}`,
  bigMix:       (n) => `Направи микс с ${n >= 1 ? 'поне 4' : ''} различни съставки`
};

G.DAYS_BG = ['Понеделник', 'Вторник', 'Сряда', 'Четвъртък', 'Петък', 'Събота', 'Неделя'];
G.DAYS_SHORT = ['Пон', 'Вт', 'Ср', 'Чет', 'Пет', 'Съб', 'Нед'];

/* Хумор: реплики, поръчки, събития (само текст, без влияние на баланса) */
G.FUN = {
  orderMsgs: [
    'Брат, трябва ми спешно. Котката пак ме гледа осъдително.',
    'Шефът каза „бъди по-продуктивен“. Покажи му кой е шефът.',
    'Спах 3 часа. Три. Часа. Помощ.',
    'Баба ми каза, че твоите еликсири са по-добри от нейната ракия. Не ѝ казвай.',
    'Имам среща след час. Трябва да изглеждам като човек.',
    'Фитнесът ме чака, а аз чакам чудо. Ти си чудото.',
    'Комшията хърка като трактор. Спаси ме.',
    'Понеделник е. Няма нужда от обяснения.'
  ],
  dealOk: [
    '„Ето това е сделка! Ще кажа на всички в кръчмата.“',
    '„Перфектно. Ако работи, ще те кръстя кръстник на котката.“',
    '„Договорихме се! Сега официално си ми любимият търговец.“',
    '„Браво. Баба ще е горда, че не съм дал парите за глупости.“'
  ],
  dealExpensive: [
    '„Толкова?! За тия пари ще си купя собствен миксер и ще те конкурирам!“',
    '„Ау. Портфейлът ми току-що припадна.“',
    '„Приятел, това е еликсир, не апартамент в центъра.“'
  ],
  mito: [
    'Чичо Мито: „Помни — клиентът винаги е прав, освен когато иска отстъпка.“',
    'Чичо Мито: „Навремето продавах лимонада. Сега ти продаваш еликсири. Прогрес!“',
    'Чичо Мито: „Не смесвай люта чушка с всичко. Научих го по трудния начин.“',
    'Чичо Мито: „Парите не растат по дърветата. Но лимоните — да. Използвай това.“'
  ],
  dayEvents: [
    '☀️ Слънчев ден в Милбрук. Гълъбите са в добро настроение.',
    '🌧️ Леко ръми. Клиентите търсят нещо затоплящо и оправдание да не ходят на работа.',
    '🎪 Днес има пазар в центъра. Мирише на скара и амбиции.',
    '🐈 Котката на кмета е избягала пак. Целият град я търси, никой не работи.',
    '⚽ Местният отбор е спечелил. Всички са щастливи и щедри.'
  ],
  elixirSuffix: ['„Бабин лек“', '„Турбо“', '„Не питай“', '„Понеделнишки“', '„Специален“', '„Домашен“']
};
G.FUN.pick = arr => arr[(Math.random() * arr.length) | 0];
