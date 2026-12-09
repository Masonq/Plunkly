// Map 1 — «Змеиный перевал». All coordinates are in map space (1024 × 1536).
export const MAP = { w: 1024, h: 1536, img: '/art/map1.webp' };

// Road control points (Catmull-Rom spline through them).
export const ROAD = [[365, 40], [368, 95], [400, 130], [460, 137], [860, 137], [915, 152], [940, 210], [915, 272], [860, 290], [170, 290], [115, 312], [93, 375], [115, 440], [170, 463], [830, 463], [885, 485], [908, 545], [885, 605], [830, 625], [200, 625], [140, 648], [118, 712], [140, 780], [200, 805], [820, 805], [875, 830], [898, 890], [875, 950], [820, 972], [170, 972], [115, 995], [93, 1060], [115, 1112], [170, 1135], [640, 1135], [720, 1160], [765, 1215], [778, 1290], [772, 1360], [770, 1400]];

// Stone platforms for heroes.
export const SLOTS = [[435, 220], [730, 222], [255, 383], [690, 395], [345, 545], [720, 557], [295, 705], [765, 735], [372, 884], [718, 901], [270, 1056], [683, 1076], [560, 1228]];

// Ambient animation hot-spots (map space) — used to paint the animation mask.
export const AMBIENT = {
  // ellipses [cx, cy, rx, ry]
  water: [[870, 400, 30, 58], [567, 558, 22, 44], [935, 705, 26, 62], [594, 905, 22, 46], [834, 1092, 28, 62], [165, 1280, 30, 60], [240, 1292, 28, 58]],
  pool: [[240, 1430, 160, 75]],
  trees: [[60, 110, 70, 90], [975, 60, 55, 70], [985, 465, 45, 60], [40, 650, 50, 70], [960, 1215, 70, 85], [45, 400, 30, 50]],
  torches: [[300, 75], [423, 75], [605, 90], [980, 265], [925, 305], [37, 390], [150, 505], [498, 360], [613, 400], [663, 680], [512, 700], [78, 725], [945, 912], [53, 1027], [373, 1004], [208, 1176], [390, 1190], [654, 1275], [855, 1275], [660, 1420], [846, 1410]],
  gate: [368, 55],
  chapel: [80, 230],
};

const I = 'spr/';
// Heroes. dmg/rate at ★1; every star: dmg ×1.85, rate ×1.08, range +6%.
export const HEROES = {
  knight: { name: 'Рыцарь', cost: 30, role: 'Ближний', img: I + 'knight.webp', color: '#7fb2ff', dmg: 26, rate: 0.9, range: 165, kind: 'melee', ground: true, desc: 'Рубит вблизи, оглушает. Не достаёт летающих.', weight: 22 },
  archer: { name: 'Лучница', cost: 30, role: 'Стрелы', img: I + 'archer.webp', color: '#9dff7a', dmg: 9, rate: 2.4, range: 270, kind: 'arrow', desc: 'Быстрые стрелы, бьёт и по летающим.', weight: 22 },
  pyro: { name: 'Пиромант', cost: 45, role: 'Огонь', img: I + 'pyro.webp', color: '#ff8a3c', dmg: 16, rate: 0.75, range: 220, kind: 'fire', splash: 75, desc: 'Огненный шар по площади, поджигает.', weight: 20 },
  storm: { name: 'Маг бури', cost: 50, role: 'Молния', img: I + 'storm.webp', color: '#7fd8ff', dmg: 13, rate: 0.85, range: 235, kind: 'chain', chain: 3, desc: 'Молния прыгает по врагам.', weight: 18 },
  necro: { name: 'Некромант', cost: 45, role: 'Проклятие', img: I + 'necro.webp', color: '#7dff9a', dmg: 9, rate: 1.0, range: 210, kind: 'curse', slow: 0.35, desc: 'Проклятие замедляет и ослабляет броню.', weight: 13 },
  dragon: { name: 'Дракон', cost: 150, role: 'Легенда', img: I + 'dragon.webp', color: '#ff5a3c', dmg: 34, rate: 0.6, range: 330, kind: 'breath', splash: 95, desc: 'Легенда. Огненное дыхание по площади.', weight: 5 },
  halberd: { name: 'Алебардщик', cost: 35, role: 'Пронзание', img: I + 'halberd.webp', color: '#ff8a7a', dmg: 20, rate: 0.85, range: 195, kind: 'pierce', ground: true, desc: 'Длинной алебардой бьёт сразу двоих на дороге.' },
  bomber: { name: 'Подрывник', cost: 40, role: 'Бомбы', img: I + 'bomber.webp', color: '#ffb347', dmg: 22, rate: 0.6, range: 230, kind: 'bomb', splash: 72, ground: true, desc: 'Кидает бомбы: урон по площади и отбрасывание. По летающим не попадает.' },
  icewitch: { name: 'Снежная колдунья', cost: 50, role: 'Лёд', img: I + 'icewitch.webp', color: '#9fe8ff', dmg: 11, rate: 0.9, range: 235, kind: 'frost', slow: 0.45, desc: 'Ледяные осколки сильно замедляют, иногда врага сковывает льдом.' },
  alchemist: { name: 'Алхимик', cost: 50, role: 'Яд', img: I + 'alchemist.webp', color: '#a6ff4a', dmg: 9, rate: 0.7, range: 225, kind: 'poison', splash: 80, desc: 'Колба оставляет ядовитое облако на дороге — оно травит всех, кто идёт сквозь.' },
  paladin: { name: 'Паладин', cost: 70, role: 'Аура', img: I + 'paladin.webp', color: '#ffe27a', dmg: 30, rate: 0.8, range: 180, kind: 'holy', ground: true, desc: 'Святой молот: двойной урон боссам. Соседние герои бьют на 15% сильнее.' },
  assassin: { name: 'Тень', cost: 70, role: 'Убийца', img: I + 'assassin.webp', color: '#c79bff', dmg: 24, rate: 1.3, range: 205, kind: 'assassin', desc: 'Выбирает самого крепкого врага. Каждый третий удар — тройной.' },
  phoenix: { name: 'Феникс', cost: 160, role: 'Легенда', img: I + 'phoenix.webp', color: '#ffb02e', dmg: 30, rate: 0.7, range: 320, kind: 'dash', fly: true, desc: 'Легенда. Огненным рывком прожигает целую линию врагов.' },
  golem: { name: 'Каменный титан', cost: 170, role: 'Легенда', img: I + 'golem.webp', color: '#7fd8c8', dmg: 46, rate: 0.45, range: 185, kind: 'quake', splash: 140, ground: true, desc: 'Легенда. Удар о землю: урон всем вокруг и оглушение.' },
};
export const HERO_ORDER = ['knight', 'archer', 'halberd', 'bomber', 'pyro', 'storm', 'icewitch', 'alchemist', 'necro', 'paladin', 'assassin', 'dragon', 'phoenix', 'golem'];
// rarity drives chest drops and card requirements
export const RARITY = { knight: 0, archer: 0, halberd: 0, bomber: 0, pyro: 1, storm: 1, icewitch: 1, alchemist: 1, necro: 2, paladin: 2, assassin: 2, dragon: 3, phoenix: 3, golem: 3 };
export const RAR_NAME = ['Обычный', 'Редкий', 'Эпический', 'Легендарный'];
export const RAR_COL = ['#3d8bff', '#ff8a1c', '#b45cff', '#ffbe2e'];
export const MAX_STAR = 5;

// Enemies. speed in map px / s.
export const FOES = {
  ghoul: { name: 'Гуль', img: I + 'ghoul.webp', hp: 42, speed: 150, armor: 0, size: 124, gold: 4 },
  skeleton: { name: 'Скелет', img: I + 'skeleton.webp', hp: 64, speed: 132, armor: 2, size: 122, gold: 5 },
  shieldskel: { name: 'Щитоносец', img: I + 'shieldskel.webp', hp: 120, speed: 108, armor: 7, size: 128, gold: 7 },
  bat: { name: 'Нетопырь', img: I + 'bat.webp', hp: 36, speed: 205, armor: 0, size: 112, gold: 4, fly: true },
  ogre: { name: 'Огр', img: I + 'ogre.webp', hp: 420, speed: 84, armor: 3, size: 176, gold: 22, lives: 3 },
  wraith: { name: 'Призрак', img: I + 'wraith.webp', hp: 88, speed: 168, armor: 0, size: 128, gold: 6, dodge: 0.25 },
  colossus: { name: 'Костяной колосс', img: I + 'colossus.webp', hp: 3600, speed: 58, armor: 8, size: 280, gold: 200, lives: 10, boss: true },
  ashqueen: { name: 'Королева пепла', img: I + 'ashqueen.webp', hp: 10000, speed: 66, armor: 6, size: 290, gold: 0, lives: 14, boss: true },
};

export const WAVES = 20;
export const START_GOLD = 120;
export const LIVES = 20;
export const SUMMON_BASE = 20, SUMMON_STEP = 8;
export const UPGRADE_COST = [80, 160, 280, 420];
export const HP_GROWTH = 1.125;

// Campaign: 10 chapters × 10 levels. Each chapter plays on one of the three painted battle maps (theme),
// re-graded by the shader (grade: tint rgb, tint amount, saturation, brightness) so every region looks its own.
export const CHAPTERS = [
  { name: 'Сумеречный перевал', theme: 0, color: '#f5cf7a', grade: [1, 1, 1, 0, 1, 1], css: '' },
  { name: 'Ледяной перевал', theme: 1, color: '#9fd8ff', grade: [1, 1, 1, 0, 1, 1], css: '' },
  { name: 'Пепельный перевал', theme: 2, color: '#ff7a4a', grade: [1, 1, 1, 0, 1, 1], css: '' },
  { name: 'Гнилые топи', theme: 0, color: '#8fdc7a', grade: [.55, .85, .45, .32, .78, .86], css: 'saturate(.8) brightness(.86) sepia(.25) hue-rotate(40deg)' },
  { name: 'Костяные пески', theme: 0, color: '#ffc56a', grade: [1.25, .95, .55, .42, .9, 1.04], css: 'sepia(.55) saturate(1.3) hue-rotate(-12deg)' },
  { name: 'Сумрачный лес', theme: 0, color: '#c79bff', grade: [.62, .5, 1, .38, .85, .78], css: 'brightness(.78) hue-rotate(200deg) saturate(.9)' },
  { name: 'Хрустальные копи', theme: 1, color: '#d69bff', grade: [.85, .6, 1.2, .4, 1.1, .82], css: 'hue-rotate(40deg) brightness(.82) saturate(1.2)' },
  { name: 'Грозовые пики', theme: 1, color: '#8fb4ff', grade: [.6, .72, .95, .35, .7, .76], css: 'brightness(.76) saturate(.7)' },
  { name: 'Город призраков', theme: 0, color: '#7fe8d8', grade: [.45, .85, .85, .42, .45, .72], css: 'grayscale(.5) brightness(.72) hue-rotate(130deg)' },
  { name: 'Цитадель Пустоты', theme: 2, color: '#c07aff', grade: [.75, .4, 1.15, .5, .95, .82], css: 'hue-rotate(250deg) brightness(.82)' },
];
const NAMES = [
  'Тропа мертвецов', 'Старый тракт', 'Туманная лощина', 'Мельница на холме', 'Змеиный перевал', 'Кладбище у реки', 'Сторожевая башня', 'Курганы предков', 'Чёрный лес', 'Кладбище королей',
  'Белая тишина', 'Заснеженный мост', 'Ледяное озеро', 'Хребет ветров', 'Замёрзшие склепы', 'Ледник', 'Вьюжный перевал', 'Застывший водопад', 'Ледяные пещеры', 'Ледяная корона',
  'Пепельные врата', 'Выжженная долина', 'Огненная река', 'Каменный мост', 'Кратер', 'Пепельный лес', 'Лавовые копи', 'Башни пламени', 'Мост над бездной', 'Трон пепла',
  'Гнилая гать', 'Тинная заводь', 'Камыши шёпота', 'Утопленная деревня', 'Болотные огни', 'Мангровый лабиринт', 'Жабий брод', 'Ведьмина топь', 'Чёрная трясина', 'Сердце болот',
  'Край песков', 'Оазис миражей', 'Рёбра великана', 'Барханы', 'Колоннада солнца', 'Драконье кладбище', 'Песчаная буря', 'Затерянный храм', 'Череп пустыни', 'Костяной трон',
  'Опушка сумрака', 'Светлячковая тропа', 'Кривые дубы', 'Ручей теней', 'Хижина ведьмы', 'Грибная поляна', 'Лунная роща', 'Терновник', 'Чаща без солнца', 'Древо-исполин',
  'Вход в копи', 'Аметистовый грот', 'Подземное озеро', 'Брошенная шахта', 'Сияющие своды', 'Кристальный мост', 'Глубинные жилы', 'Эхо пещер', 'Сердце кристалла', 'Хрустальный зал',
  'Подножие гор', 'Верёвочный мост', 'Громовой утёс', 'Орлиное гнездо', 'Башня громоотвода', 'Перевал бурь', 'Ледяной ветер', 'Рокочущие водопады', 'Пик молний', 'Око бури',
  'Ворота города', 'Пустая площадь', 'Колокольня', 'Квартал теней', 'Старое кладбище', 'Ратуша', 'Призрачный рынок', 'Собор', 'Королевский мост', 'Тронный дворец',
  'Обсидиановая тропа', 'Разлом', 'Парящие камни', 'Фиолетовое пламя', 'Башни Пустоты', 'Мост через бездну', 'Внешние стены', 'Внутренний двор', 'Врата цитадели', 'Трон Пустого короля',
];
// twist of each level: chapters 1–3 hand-placed, later chapters cycle the chapter's own pair of twists
const MECHS_1_3 = [null, null, 'fog', null, 'fog', 'graves', null, 'graves', 'fog', 'graves',
  'blizzard', null, 'ice', 'blizzard', 'ice', null, 'blizzard', 'ice', 'blizzard', 'ice',
  'eruption', null, 'eruption', 'graves', 'eruption', 'fog', 'eruption', 'graves', 'eruption', 'eruption'];
const CH_MECH = { 3: ['fog', 'graves'], 4: ['eruption', 'graves'], 5: ['fog', 'graves'], 6: ['ice', 'fog'], 7: ['blizzard', 'ice'], 8: ['graves', 'fog'], 9: ['eruption', 'fog'] };
const mechOf = i => i < 30 ? MECHS_1_3[i] : (i % 10 === 0 ? null : CH_MECH[Math.floor(i / 10)][i % 2]);
const UNLOCK = [['horde', 0], ['raid', 1], ['march', 2], ['haunt', 3], ['giants', 4], ['rush', 6], ['risen', 8], ['elite', 11]];
export const wavesOf = i => i < 30 ? Math.min(20, 8 + Math.floor(i * .42)) : 16 + Math.min(6, Math.floor((i - 30) / 12)) + (i % 10 === 9 ? 2 : 0);
// enemy HP multiplier: tuned with the balance bot against the expected meta progression
export const hpOf = i => (i < 10 ? 1 : i < 30 ? .93 : .87) * (i < 10 ? .72 + i * .06 : i < 30 ? 1.3 + (i - 10) * .025 : 1.8 + (i - 30) * .016) * (i % 10 === 9 ? (i < 30 ? .82 : .87) : i % 10 === 4 ? .9 : 1);
function bossesOf(i) {
  const k = i % 10, ch = Math.floor(i / 10), w = wavesOf(i);
  if (i === 29) return { 10: 'colossus', [w]: 'ashqueen' };
  if (i === 99) return { 8: 'colossus', 16: 'ashqueen', [w]: 'colossus' };
  if (ch >= 3) {
    if (k === 4) return { [w]: ch % 2 ? 'colossus' : 'ashqueen' };
    if (k === 9) return { [Math.ceil(w / 2)]: 'colossus', [w]: 'ashqueen' };
    if (k === 7) return { [w]: 'colossus' };
    return {};
  }
  if (k === 4) return { [w]: ch === 0 ? 'colossus' : 'ashqueen' };
  if (k === 9) return ch === 0 ? { [w]: 'colossus' } : { [Math.ceil(w / 2)]: 'colossus', [w]: 'ashqueen' };
  if (k === 7 && ch > 0) return { [w]: 'colossus' };
  return {};
}
export const LEVELS = NAMES.map((name, i) => {
  const pool = UNLOCK.filter(([, at]) => i >= at).map(([t]) => t);
  for (let r = 0; r < i % pool.length; r++) pool.push(pool.shift());
  return { name, ch: Math.floor(i / 10), waves: wavesOf(i), hp: +hpOf(i).toFixed(3), gold: 140 - Math.min(20, i), bosses: bossesOf(i), mech: mechOf(i), pool };
});
// after chapter 3 the queen is free; her bosses are shades raised by the Hollow King
export const bossName = (t, ch) => t === 'ashqueen' && ch >= 3 ? 'Тень королевы' : FOES[t].name;

// level twists, shown in the briefing
export const MECH = {
  fog: 'Туман: в волнах «Призрачный туман» дорогу заволакивает — дальность героев −20%.',
  graves: 'Могилы у дороги: во время волны из них лезут скелеты прямо посреди пути.',
  blizzard: 'Метель: время от времени дорогу заметает — враги вязнут в снегу, но и герои бьют на треть медленнее.',
  ice: 'Ледяной участок дороги: на нём враги скользят почти вдвое быстрее. Ставь героев рядом.',
  eruption: 'Извержения: лава бьёт в дорогу — обжигает врагов и оставляет горящую лужу на несколько секунд. Героев рядом оглушает.',
};
// wave types — every wave has a name and a twist
export const WTYPES = {
  mixed: { name: 'Отряд нежити', desc: 'Гули, скелеты и кто покрепче' },
  horde: { name: 'Орда', desc: 'Толпа быстрых гулей — они прыгают вперёд' },
  march: { name: 'Стальной строй', desc: 'Щитоносцы плотным строем — их пробивает магия' },
  raid: { name: 'Налёт', desc: 'Нетопыри не отнимают жизни, а крадут золото' },
  haunt: { name: 'Призрачный туман', desc: 'Призраки становятся неуязвимы на пару секунд' },
  giants: { name: 'Поступь великанов', desc: 'Раненый огр впадает в ярость и бежит' },
  elite: { name: 'Элита', desc: 'Мало врагов, но каждый втрое крепче. Золото ×3' },
  risen: { name: 'Восставшие', desc: 'Убитые скелеты встают ещё раз' },
  rush: { name: 'Бросок', desc: 'Враги бегут на треть быстрее' },
  boss: { name: 'Босс', desc: '' },
};
export function waveType(w, L) {
  if (L.bosses[w]) return 'boss';
  if (w === 1) return 'mixed';
  const P = L.pool; return P[(w - 2 + L.waves) % P.length];
}


// wave composition: { type, list: [[foe, count, opts]], gap }
export function waveList(w, L = LEVELS[8], li = 8) {
  const type = waveType(w, L), e = w + Math.min(9, Math.floor(li / 6)), n = 7 + Math.floor(e * 1.1);
  const boss = L.bosses[w];
  if (boss) return { type, gap: .7, list: [[boss === 'ashqueen' ? 'shieldskel' : 'skeleton', 6 + Math.floor(w / 4)], [boss, 1]] };
  const C = Math.ceil, F = Math.floor;
  switch (type) {
    case 'horde': return { type, gap: .34, list: [['ghoul', C(n * 1.5)]] };
    case 'march': return { type, gap: .42, list: e < 5 ? [['skeleton', C(n * .9)]] : [['shieldskel', C(n * .5)], ['skeleton', C(n * .45)]] };
    case 'raid': return { type, gap: .38, list: [['bat', C(n * 1.1)]] };
    case 'haunt': return { type, gap: .5, list: [['wraith', C(n * .7)], ['ghoul', C(n * .3)]] };
    case 'giants': return { type, gap: .75, list: [['ogre', 2 + F(e / 6)], ['skeleton', C(n * .5)]] };
    case 'elite': return { type, gap: .9, list: [[e % 2 ? 'skeleton' : 'ghoul', C(n * .28), { elite: 1 }], ...(e >= 5 ? [['shieldskel', C(n * .12), { elite: 1 }]] : [])] };
    case 'risen': return { type, gap: .5, list: [['skeleton', C(n * .85), { revive: 1 }]] };
    case 'rush': return { type, gap: .4, list: [['ghoul', C(n * .5), { fast: 1 }], ['skeleton', C(n * .4), { fast: 1 }]] };
  }
  const list = [];
  list.push([e < 3 ? 'ghoul' : e % 2 ? 'skeleton' : 'ghoul', Math.ceil(n * 0.55)]);
  if (e >= 3) list.push([e % 3 === 0 ? 'bat' : 'wraith', Math.ceil(n * 0.3)]);
  if (e >= 5) list.push(['shieldskel', Math.floor(n * 0.25)]);
  if (e >= 7 && e % 2 === 1) list.push(['ogre', 1 + Math.floor(e / 8)]);
  return { type: 'mixed', gap: .6, list };
}
