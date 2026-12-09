// Extra game modes: endless, daily challenge, boss rush, per-level rules (hard / apocalypse / draft) and the weekly mutator.
import { LEVELS, CHAPTERS, HERO_ORDER } from './data.js';

const DAY = 864e5;
export const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
export const weekNo = (t = Date.now()) => Math.floor((t / DAY + 3) / 7);                 // weeks start on Monday
export const weekKey = () => 'w' + weekNo();
const rng = seed => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7);

export const MUTATORS = {
  fast: { name: 'Спешка', desc: 'Все враги на 20% быстрее', icon: 'i_raid' },
  armor: { name: 'Латы', desc: 'У всех врагов +3 брони', icon: 's_range' },
  bosshp: { name: 'Титаны', desc: 'Боссы крепче в полтора раза', icon: 'm_boss' },
  greed: { name: 'Скупость', desc: 'За врагов вдвое меньше золота', icon: 'u_gold' },
  rich: { name: 'Казна полна', desc: 'Двойное золото на старте, но враги на 25% крепче', icon: 'u_gold' },
};
export const RULES = {
  hard: { name: 'Без права на ошибку', short: 'Без ошибки', desc: 'Одна жизнь, заклинания запрещены. Нужно 3 звезды на уровне.', icon: 'm_hard', need: 3 },
  apoc: { name: 'Апокалипсис', short: 'Апокалипсис', desc: 'Волны идут без пауз — следующая начинается, как только вышла предыдущая.', icon: 'm_apoc', need: 1 },
  draft: { name: 'Драфт героев', short: 'Драфт', desc: 'Перед боем выбираешь 3 вида героев из 5 случайных — только они будут в найме.', icon: 'm_draft', need: 1 },
};
const MUT_ORDER = ['fast', 'armor', 'bosshp', 'greed', 'rich'];
export const weekMutator = () => MUT_ORDER[weekNo() % MUT_ORDER.length];

// endless: rotating chapter each week, a boss every 10 waves, enemies grow ~9% per wave
export function endlessLevel() {
  const ch = weekNo() % CHAPTERS.length, mechs = ['fog', 'graves', 'blizzard', 'ice', 'eruption'];
  return { name: 'Бесконечный', ch, waves: 9999, hp: .62, gold: 170, mech: mechs[weekNo() % mechs.length],
    bosses: new Proxy({}, { get: (o, w) => (+w % 10 === 0 ? (+w % 20 === 0 ? 'ashqueen' : 'colossus') : undefined), ownKeys: () => [], getOwnPropertyDescriptor: () => undefined }),
    pool: ['horde', 'raid', 'march', 'haunt', 'giants', 'rush', 'risen', 'elite'], growth: 1.085, liv: 12 };
}
// daily: everyone gets the same chapter, twist and rule for the day
const DAILY_RULES = ['apoc', 'draft', 'magic', 'melee', 'greed', 'fast'];
export const DAILY_TXT = { apoc: 'Апокалипсис: волны без пауз', draft: 'Драфт: 3 вида героев из 5', magic: 'Только маги: Пиромант, Маг бури, Некромант', melee: 'Только Рыцарь, Лучница и Дракон', greed: 'Скупость: вдвое меньше золота за врагов', fast: 'Спешка: враги на 20% быстрее' };
export function dailyLevel(key = dayKey()) {
  const r = rng(hash(key)), ch = Math.floor(r() * CHAPTERS.length), mechs = [null, 'fog', 'graves', 'blizzard', 'ice', 'eruption'];
  const rule = DAILY_RULES[Math.floor(r() * DAILY_RULES.length)], base = LEVELS[20 + Math.floor(r() * 20)];
  return { name: 'Испытание дня', ch, waves: 15, hp: 1.55, gold: 160, mech: mechs[Math.floor(r() * mechs.length)], bosses: { 8: 'colossus', 15: 'ashqueen' }, pool: base.pool, rule, seed: hash(key), liv: 30 };
}
export function bossLevel() {
  return { name: 'Босс-раш', ch: 2, waves: 8, hp: 1.15, gold: 420, mech: null, growth: 1.16, liv: 30,
    bosses: { 1: 'colossus', 2: 'colossus', 3: 'ashqueen', 4: 'colossus', 5: 'ashqueen', 6: 'colossus', 7: 'ashqueen', 8: 'ashqueen' }, pool: ['mixed'] };
}
export function draftPool(seed) { const r = rng(seed || Math.floor(Math.random() * 1e9)), a = [...HERO_ORDER]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, 5); }
