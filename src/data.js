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
};
export const HERO_ORDER = ['knight', 'archer', 'pyro', 'storm', 'necro', 'dragon'];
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
  ashqueen: { name: 'Королева пепла', img: I + 'ashqueen.webp', hp: 10000, speed: 66, armor: 10, size: 290, gold: 0, lives: 20, boss: true },
};

export const WAVES = 20;
export const START_GOLD = 120;
export const LIVES = 20;
export const SUMMON_BASE = 20, SUMMON_STEP = 8;
export const UPGRADE_COST = [80, 160, 280, 420];
export const HP_GROWTH = 1.125;

// Levels: 3 chapters × 3 levels on the serpentine pass, each chapter in its own season (shader grade + weather).
export const CHAPTERS = [
  { name: 'Сумеречный перевал', theme: 0, color: '#f5cf7a' },
  { name: 'Ледяной перевал', theme: 1, color: '#9fd8ff' },
  { name: 'Пепельный перевал', theme: 2, color: '#ff7a4a' },
];
// 30 levels: 3 chapters × 10. Difficulty, wave pool and twists grow along the campaign.
const NAMES = [
  'Тропа мертвецов', 'Старый тракт', 'Туманная лощина', 'Мельница на холме', 'Змеиный перевал', 'Кладбище у реки', 'Сторожевая башня', 'Курганы предков', 'Чёрный лес', 'Кладбище королей',
  'Белая тишина', 'Заснеженный мост', 'Ледяное озеро', 'Хребет ветров', 'Замёрзшие склепы', 'Ледник', 'Вьюжный перевал', 'Застывший водопад', 'Ледяные пещеры', 'Ледяная корона',
  'Пепельные врата', 'Выжженная долина', 'Огненная река', 'Каменный мост', 'Кратер', 'Пепельный лес', 'Лавовые копи', 'Башни пламени', 'Мост над бездной', 'Трон пепла',
];
const MECHS = [null, null, 'fog', null, 'fog', 'graves', null, 'graves', 'fog', 'graves',
  'blizzard', null, 'ice', 'blizzard', 'ice', null, 'blizzard', 'ice', 'blizzard', 'ice',
  'eruption', null, 'eruption', 'graves', 'eruption', 'fog', 'eruption', 'graves', 'eruption', 'eruption'];
const UNLOCK = [['horde', 0], ['raid', 1], ['march', 2], ['haunt', 3], ['giants', 4], ['rush', 6], ['risen', 8], ['elite', 11]];
function bossesOf(i) {
  const k = i % 10, ch = Math.floor(i / 10), w = 8 + Math.floor(i * .42);
  if (i === 29) return { 10: 'colossus', [w]: 'ashqueen' };
  if (k === 4) return { [w]: ch === 0 ? 'colossus' : 'ashqueen' };
  if (k === 9) return ch === 0 ? { [w]: 'colossus' } : { [Math.ceil(w / 2)]: 'colossus', [w]: 'ashqueen' };
  if (k === 7 && ch > 0) return { [w]: 'colossus' };
  return {};
}
export const LEVELS = NAMES.map((name, i) => {
  const pool = UNLOCK.filter(([, at]) => i >= at).map(([t]) => t);
  for (let r = 0; r < i % pool.length; r++) pool.push(pool.shift());
  return { name, ch: Math.floor(i / 10), waves: Math.min(20, 8 + Math.floor(i * .42)), hp: +(i < 10 ? .72 + i * .07 : i < 20 ? 1.38 + (i - 10) * .065 : 1.78 + (i - 20) * .06).toFixed(3), gold: 140 - Math.min(20, i), bosses: bossesOf(i), mech: MECHS[i], pool };
});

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
  const type = waveType(w, L), e = w + Math.floor(li / 6), n = 7 + Math.floor(e * 1.1);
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
