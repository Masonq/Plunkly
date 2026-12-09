// Permanent progression: coins, crystals, keys, chests, hero cards and fortress upgrades.
const KEY = 'rb_meta';
export const HERO_MAX = 14;
export const HERO_BONUS = .12;                              // +12% damage per hero level
export const FORT = [
  { k: 'gold', name: 'Казна', icon: 'u_gold', max: 10, cost: [45, 90, 150, 225, 330, 450, 600, 780, 990, 1230], txt: l => `+${20 * l} золота на старте`, step: '+20 золота на старте боя' },
  { k: 'walls', name: 'Стены', icon: 'u_walls', max: 5, cost: [60, 135, 240, 390, 600], txt: l => `+${2 * l} жизней`, step: '+2 жизни замку' },
  { k: 'forge', name: 'Кузница', icon: 'u_forge', max: 10, cost: [60, 120, 195, 285, 390, 525, 690, 900, 1170, 1500], txt: l => `+${5 * l}% урона всем`, step: '+5% урона всем героям' },
  { k: 'guild', name: 'Гильдия', icon: 'u_discount', max: 5, cost: [75, 165, 270, 450, 690], txt: l => `−${5 * l}% цена найма`, step: 'найм героев на 5% дешевле' },
  { k: 'magic', name: 'Магия', icon: 'u_spell', max: 5, cost: [60, 135, 225, 375, 570], txt: l => `заклинания на ${10 * l}% быстрее`, step: 'заклинания на 10% быстрее' },
  { k: 'nest', name: 'Гнездо', icon: 'u_dragon', max: 3, cost: [90, 210, 390], txt: l => `дракон −${15 * l} золота`, step: 'дракон дешевле на 15 золота' },
];
import { HEROES, HERO_ORDER, RARITY } from './data.js';
// ---- economy: coins (soft) for upgrades, crystals (hard) for chests/speed-ups, keys open chests, cards unlock and level heroes ----
export const COIN_COST = [20, 50, 100, 200, 400, 700, 1100, 1600, 2300, 3200, 4300, 5600, 7200];            // level L -> L+1
export const CARDS_NEED = [
  [2, 4, 10, 20, 40, 80, 150, 250, 400, 600, 800, 1000, 1300],
  [1, 2, 4, 8, 16, 32, 60, 100, 160, 240, 320, 400, 520],
  [1, 1, 2, 4, 6, 10, 16, 26, 40, 60, 80, 100, 130],
  [1, 1, 1, 2, 3, 4, 6, 8, 10, 14, 18, 22, 26],
];
export const CHESTS = {
  wood: { name: 'Деревянный', img: 'c_wood', min: 15, coins: [20, 40], cards: 3, odds: [85, 15, 0, 0], sure: null, next: 'silver' },
  silver: { name: 'Серебряный', img: 'c_silver', min: 60, coins: [50, 90], cards: 6, odds: [75, 22, 3, 0], sure: null, next: 'gold' },
  gold: { name: 'Золотой', img: 'c_gold', min: 180, coins: [150, 250], cards: 12, odds: [65, 28, 6, 1], sure: 1, next: 'magic' },
  magic: { name: 'Магический', img: 'c_magic', min: 360, coins: [400, 400], cards: 25, odds: [55, 30, 13, 2], sure: 2, next: 'legend' },
  legend: { name: 'Легендарный', img: 'c_legend', min: 600, coins: [800, 800], cards: 40, odds: [0, 0, 0, 100], sure: 3, next: null },
};
export const CHEST_ORDER = ['wood', 'silver', 'gold', 'magic', 'legend'];
const DROP = { 1: [70, 25, 5, 0, 0], 2: [45, 40, 13, 2, 0], 3: [20, 45, 27, 7, 1] };
export const SLOTS_N = 4;
const pickW = w => { let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { if ((r -= w[i]) < 0) return i; } return w.length - 1; };
export const SPIN_UP = { wood: .2, silver: .14, gold: .08, magic: .035, legend: 0 };
export const CONV = [[5, 0, 0], [15, 0, 0], [60, 1, 0], [200, 4, .1]];   // per spare card: coins, crystals, keys
export const SHOP = [
  { t: 'silver', gems: 60 }, { t: 'gold', gems: 160 }, { t: 'magic', gems: 400 }, { t: 'legend', gems: 1000 },
];
export const PACKS = [
  { id: 'k1', keys: 1, gems: 40, img: 'key', txt: '1 ключ' }, { id: 'k5', keys: 5, gems: 170, img: 'key', txt: '5 ключей', tag: '−15%' },
  { id: 'c1', coins: 500, gems: 50, img: 'coin', txt: '500 монет' }, { id: 'c2', coins: 3000, gems: 250, img: 'coin', txt: '3000 монет', tag: '+20%' },
];
export const rollChest = stars => CHEST_ORDER[pickW(DROP[Math.max(1, Math.min(3, stars))])];
const QUESTS = [
  { id: 'win', txt: 'Выиграй 2 боя', goal: 2 }, { id: 'kill', txt: 'Убей 400 врагов', goal: 400 }, { id: 'merge', txt: 'Слей героев 15 раз', goal: 15 },
  { id: 'star3', txt: 'Пройди уровень на 3 звезды', goal: 1 }, { id: 'endless', txt: 'Продержись 15 волн в «Бесконечном»', goal: 15 }, { id: 'chest', txt: 'Открой 2 сундука', goal: 2 },
  { id: 'boss', txt: 'Победи 2 боссов', goal: 2 }, { id: 'spell', txt: 'Примени заклинания 5 раз', goal: 5 },
];
const today = () => new Date().toISOString().slice(0, 10);

function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function write(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { } }
function migrate(m) {
  if (m.v === 2) return m;
  const old = m.gems || 0, had = m.hero && Object.keys(m.hero).length;
  const n = { v: 2, coins: had ? 150 + old * 2 : 120, gems: had ? 40 : 30, keys: 2, hero: {}, cards: {}, fort: m.fort || {}, chests: [], deck: [], streak: 0, quests: null, firstWin: !!had };
  for (const k of HERO_ORDER) n.hero[k] = 0;
  n.hero.knight = Math.min(14, (m.hero || {}).knight || 1);
  if (had) for (const k of ['archer', 'pyro', 'storm', 'necro', 'dragon']) n.hero[k] = Math.min(14, m.hero[k] || 1);
  return n;
}
export const meta = {
  get() { const m = migrate(read()); m.cards = m.cards || {}; m.fort = m.fort || {}; m.chests = m.chests || []; return m; },
  save(m) { write(m); },
  gems() { return this.get().gems; }, coins() { return this.get().coins; }, keys() { return this.get().keys; },
  fort(k) { return this.get().fort[k] || 0; },
  hero(k) { return this.get().hero[k] || 0; },
  owned() { const m = this.get(); return HERO_ORDER.filter(k => m.hero[k] > 0); },
  deck() { const m = this.get(), own = HERO_ORDER.filter(k => m.hero[k] > 0), d = (m.deck || []).filter(k => m.hero[k] > 0); if (!d.length) return own.slice(0, 6); return d.slice(0, 6); },
  setDeck(d) { const m = this.get(); m.deck = d.slice(0, 6); write(m); },
  add(n) { const m = this.get(); m.coins += n; write(m); return m.coins; },
  addGems(n) { const m = this.get(); m.gems += n; write(m); return m.gems; },
  addKeys(n) { const m = this.get(); m.keys += n; write(m); return m.keys; },
  buyFort(k) {
    const m = this.get(), F = FORT.find(f => f.k === k), l = m.fort[k] || 0;
    if (!F || l >= F.max || m.coins < F.cost[l]) return false;
    m.coins -= F.cost[l]; m.fort[k] = l + 1; write(m); return true;
  },
  heroNeed(k) { const m = this.get(), l = m.hero[k] || 0; return l >= HERO_MAX || !l ? null : { cards: CARDS_NEED[RARITY[k]][l - 1], coins: COIN_COST[l - 1] }; },
  canLevel(k) { const m = this.get(), nd = this.heroNeed(k); return !!nd && (m.cards[k] || 0) >= nd.cards && m.coins >= nd.coins; },
  levelHero(k) {
    const m = this.get(), nd = this.heroNeed(k); if (!nd || (m.cards[k] || 0) < nd.cards || m.coins < nd.coins) return false;
    m.cards[k] -= nd.cards; m.coins -= nd.coins; m.hero[k]++; write(m); return true;
  },
  canBuyAny() { const m = this.get(); return HERO_ORDER.some(k => this.canLevel(k)) || FORT.some(F => (m.fort[F.k] || 0) < F.max && m.coins >= F.cost[m.fort[F.k] || 0]) || m.chests.some(c => c && c.u && c.u <= Date.now()); },
  // shop: buy a chest for crystals and open it at once (slot 4 is a hidden temp slot)
  buyChest(t, price) { const m = this.get(); if (m.gems < price) return null; m.gems -= price; m.chests[4] = { t, u: null }; write(m); return this.open(4, 'paid'); },
  buyPack(price, add) { const m = this.get(); if (m.gems < price) return false; m.gems -= price; m.coins += add.coins || 0; m.keys += add.keys || 0; write(m); return true; },
  // chests
  giveChest(t) { const m = this.get(); const i = [0, 1, 2, 3].find(j => !m.chests[j]); if (i === undefined) { const c = Math.round(CHESTS[t].coins[1] * .6); m.coins += c; write(m); return { lost: true, coins: c }; } m.chests[i] = { t, u: null }; write(m); return { slot: i }; },
  startUnlock(i) { const m = this.get(); if (!m.chests[i] || m.chests[i].u || m.chests.some(c => c && c.u && c.u > Date.now())) return false; m.chests[i].u = Date.now() + CHESTS[m.chests[i].t].min * 6e4; write(m); return true; },
  speedCost(i) { const c = this.get().chests[i]; if (!c) return 0; const left = c.u ? Math.max(0, c.u - Date.now()) / 6e4 : CHESTS[c.t].min; return Math.max(1, Math.ceil(left / 10)); },
  canMerge(i) { const m = this.get(), c = m.chests[i]; return c && !c.u && CHESTS[c.t].next ? m.chests.findIndex((o, j) => j !== i && o && !o.u && o.t === c.t) : -1; },
  merge(i) { const m = this.get(), j = this.canMerge(i); if (j < 0) return false; m.chests[i] = { t: CHESTS[m.chests[i].t].next, u: null }; m.chests[j] = null; write(m); return true; },
  // open: pay with a key, crystals or a finished timer; returns the loot
  open(i, how) {
    const m = this.get(), c = m.chests[i]; if (!c) return null;
    if (how === 'key') { if (m.keys < 1) return null; m.keys--; }
    else if (how === 'gems') { const g = this.speedCost(i); if (m.gems < g) return null; m.gems -= g; }
    else if (how === 'paid') { }
    else if (!(c.u && c.u <= Date.now())) return null;
    // current-CR style: three lucky spins before opening, each may lift the chest one tier
    const path = [c.t]; for (let q = 0; q < 3; q++) { const t = path[path.length - 1]; path.push(CHESTS[t].next && Math.random() < SPIN_UP[t] ? CHESTS[t].next : t); }
    const T = path[3];
    const C = CHESTS[T], loot = { t: T, from: c.t, path, coins: C.coins[0] + Math.floor(Math.random() * (C.coins[1] - C.coins[0] + 1)), cards: {} };
    const by = r => HERO_ORDER.filter(k => RARITY[k] === r), add = (k, n) => { loot.cards[k] = (loot.cards[k] || 0) + n; };
    let left = C.cards;
    if (C.sure != null) { const r = C.sure, k = by(r)[Math.floor(Math.random() * by(r).length)], n = Math.max(1, Math.round(C.cards * [0, .3, .12, .06][r])); add(k, n); left -= n; }
    const stacks = Math.min(left, T === 'wood' ? 2 : T === 'silver' ? 3 : 4);
    for (let s = 0; s < stacks && left > 0; s++) { const r = pickW(C.odds), pool = by(r), k = pool[Math.floor(Math.random() * pool.length)], n = s === stacks - 1 ? left : Math.max(1, Math.round(left * (.35 + Math.random() * .3))); add(k, n); left -= n; }
    if (!m.firstChest) { m.firstChest = 1; if (!m.hero.archer && !loot.cards.archer) { loot.cards = { archer: 2, ...loot.cards }; } }
    loot.fresh = [];
    if (!m.deck || !m.deck.length) m.deck = HERO_ORDER.filter(k => m.hero[k] > 0).slice(0, 6);
    for (const [k, n] of Object.entries(loot.cards)) { if (!m.hero[k]) { m.hero[k] = 1; loot.fresh.push(k); if (m.deck.length < 6) m.deck.push(k); m.cards[k] = (m.cards[k] || 0) + n - 1; } else m.cards[k] = (m.cards[k] || 0) + n; }
    // cards beyond what a hero can still use (max level) turn into coins / crystals / keys
    loot.conv = {};
    for (const k of Object.keys(loot.cards)) {
      const r = RARITY[k], l = m.hero[k]; let left = 0; for (let j = l; j < HERO_MAX; j++) left += CARDS_NEED[r][j - 1];
      const ex = Math.max(0, (m.cards[k] || 0) - left); if (!ex) continue;
      m.cards[k] -= ex; const c = { cards: ex, coins: ex * CONV[r][0], gems: ex * CONV[r][1], keys: Math.floor(ex * CONV[r][2]) };
      m.coins += c.coins; m.gems += c.gems; m.keys += c.keys; loot.conv[k] = c;
    }
    m.coins += loot.coins; m.chests[i] = null; m.opened = (m.opened || 0) + 1; write(m);
    return loot;
  },
  // daily quests: three a day, each pays a key + coins
  quests() {
    const m = this.get(), d = today();
    if (!m.quests || m.quests.day !== d) {
      const pool = [...QUESTS].sort(() => Math.random() - .5).slice(0, 3);
      m.quests = { day: d, list: pool.map(q => ({ ...q, prog: 0, claimed: false })) }; write(m);
    }
    return m.quests;
  },
  track(id, n = 1) { const m = this.get(); this.quests(); const q = this.get().quests; let ch = false; for (const x of q.list) if (x.id === id && x.prog < x.goal) { x.prog = id === 'endless' ? Math.max(x.prog, n) : Math.min(x.goal, x.prog + n); ch = true; } if (ch) { const mm = this.get(); mm.quests = q; write(mm); } },
  claim(idx) { const m = this.get(), q = m.quests?.list[idx]; if (!q || q.claimed || q.prog < q.goal) return false; q.claimed = true; m.keys += 1; m.coins += 60; write(m); return true; },
  streak(win) { const m = this.get(); m.streak = win ? (m.streak || 0) + 1 : 0; let key = false; if (win && m.streak % 3 === 0) { m.keys++; key = true; } write(m); return { streak: m.streak, key }; },
};
// coins for a finished battle: full reward for the first clear, 30% for replays; every NEW star adds a bonus; a loss pays a little per wave
export function reward(win, li, stars, wave, best = 0) {
  if (!win) return Math.max(2, Math.floor(wave * (1 + li * .03)));
  const base = 15 + 3 * li, newStars = Math.max(0, stars - best);
  return Math.round(best ? base * .3 : base) + newStars * (6 + Math.floor(li / 5));
}
