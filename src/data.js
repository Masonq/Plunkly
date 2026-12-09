// Map 1 — «Змеиный перевал». All coordinates are in map space (1024 × 1536).
export const MAP = { w: 1024, h: 1536, img: '/art/map1.webp' };

// Road control points (Catmull-Rom spline through them).
export const ROAD = [[368, 40], [370, 110], [400, 160], [460, 175], [870, 175], [918, 190], [940, 248], [918, 306], [870, 322], [180, 322], [126, 345], [102, 400], [126, 455], [180, 477], [830, 477], [882, 500], [905, 560], [882, 620], [830, 642], [220, 642], [163, 665], [138, 725], [163, 785], [220, 807], [800, 807], [860, 835], [888, 906], [860, 977], [800, 1005], [190, 1005], [133, 1028], [110, 1086], [133, 1144], [190, 1167], [630, 1167], [715, 1185], [770, 1235], [785, 1300], [768, 1360], [757, 1400]];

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
  colossus: { name: 'Костяной колосс', img: I + 'colossus.webp', hp: 4200, speed: 58, armor: 8, size: 280, gold: 200, lives: 10, boss: true },
  ashqueen: { name: 'Королева пепла', img: I + 'ashqueen.webp', hp: 13000, speed: 66, armor: 10, size: 290, gold: 0, lives: 20, boss: true },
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
export const LEVELS = [
  { name: 'Тропа мертвецов', ch: 0, waves: 8, hp: .72, gold: 140, bosses: {}, mech: null, pool: ['horde', 'raid', 'march', 'mixed'] },
  { name: 'Змеиный перевал', ch: 0, waves: 12, hp: .82, gold: 130, bosses: { 12: 'colossus' }, mech: 'fog', pool: ['horde', 'haunt', 'raid', 'giants', 'march', 'rush'] },
  { name: 'Кладбище королей', ch: 0, waves: 15, hp: .9, gold: 125, bosses: { 8: 'colossus', 15: 'colossus' }, mech: 'graves', pool: ['risen', 'march', 'horde', 'giants', 'elite', 'haunt'] },
  { name: 'Белая тишина', ch: 1, waves: 12, hp: .95, gold: 125, bosses: { 12: 'colossus' }, mech: 'blizzard', pool: ['raid', 'horde', 'haunt', 'march', 'elite', 'rush'] },
  { name: 'Замёрзшие склепы', ch: 1, waves: 15, hp: 1, gold: 120, bosses: { 15: 'ashqueen' }, mech: 'ice', pool: ['rush', 'march', 'risen', 'raid', 'giants', 'elite'] },
  { name: 'Ледяная корона', ch: 1, waves: 18, hp: 1.05, gold: 120, bosses: { 9: 'colossus', 18: 'ashqueen' }, mech: 'blizzard', pool: ['elite', 'risen', 'giants', 'raid', 'rush', 'haunt', 'march'] },
  { name: 'Пепельные врата', ch: 2, waves: 15, hp: 1.08, gold: 120, bosses: { 15: 'ashqueen' }, mech: 'eruption', pool: ['horde', 'giants', 'haunt', 'rush', 'elite', 'march'] },
  { name: 'Огненная река', ch: 2, waves: 18, hp: 1.12, gold: 120, bosses: { 9: 'colossus', 18: 'ashqueen' }, mech: 'eruption', pool: ['raid', 'rush', 'elite', 'giants', 'risen', 'haunt', 'horde'] },
  { name: 'Трон пепла', ch: 2, waves: 20, hp: 1.16, gold: 120, bosses: { 10: 'colossus', 20: 'ashqueen' }, mech: 'graves', pool: ['elite', 'risen', 'raid', 'giants', 'rush', 'haunt', 'march', 'horde'] },
];
// level twists, shown in the briefing
export const MECH = {
  fog: 'Туман: в волнах «Призрачный туман» дальность героев −20%.',
  graves: 'Могилы у дороги: во время волны из них лезут скелеты прямо посреди пути.',
  blizzard: 'Метель: время от времени герои бьют на треть медленнее, но и враги вязнут в снегу.',
  ice: 'Ледяной участок дороги: на нём враги скользят почти вдвое быстрее. Ставь героев рядом.',
  eruption: 'Извержения: лава бьёт по дороге — сжигает врагов, но оглушает героев рядом.',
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
  const type = waveType(w, L), e = w + Math.floor(li / 2), n = 7 + Math.floor(e * 1.1);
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
