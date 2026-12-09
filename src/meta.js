// Permanent progression between battles: crystals earned in levels buy hero levels and fortress upgrades.
const KEY = 'rb_meta';
export const HERO_MAX = 20;
export const HERO_COST = [40, 75, 120, 180, 255, 345, 450, 570, 705, 855, 1020, 1200, 1395, 1605, 1830, 2070, 2325, 2595, 2880];   // to reach level 2..20
export const HERO_BONUS = .12;                              // +12% damage per hero level
export const FORT = [
  { k: 'gold', name: 'Казна', icon: 'u_gold', max: 10, cost: [45, 90, 150, 225, 330, 450, 600, 780, 990, 1230], txt: l => `+${20 * l} золота на старте`, step: '+20 золота на старте боя' },
  { k: 'walls', name: 'Стены', icon: 'u_walls', max: 5, cost: [60, 135, 240, 390, 600], txt: l => `+${2 * l} жизней`, step: '+2 жизни замку' },
  { k: 'forge', name: 'Кузница', icon: 'u_forge', max: 10, cost: [60, 120, 195, 285, 390, 525, 690, 900, 1170, 1500], txt: l => `+${5 * l}% урона всем`, step: '+5% урона всем героям' },
  { k: 'guild', name: 'Гильдия', icon: 'u_discount', max: 5, cost: [75, 165, 270, 450, 690], txt: l => `−${5 * l}% цена найма`, step: 'найм героев на 5% дешевле' },
  { k: 'magic', name: 'Магия', icon: 'u_spell', max: 5, cost: [60, 135, 225, 375, 570], txt: l => `заклинания на ${10 * l}% быстрее`, step: 'заклинания на 10% быстрее' },
  { k: 'nest', name: 'Гнездо', icon: 'u_dragon', max: 3, cost: [90, 210, 390], txt: l => `дракон −${15 * l} золота`, step: 'дракон дешевле на 15 золота' },
];
function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function write(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { } }
export const meta = {
  get() { const m = read(); m.gems = m.gems || 0; m.fort = m.fort || {}; m.hero = m.hero || {}; return m; },
  gems() { return this.get().gems; },
  fort(k) { return this.get().fort[k] || 0; },
  hero(k) { return this.get().hero[k] || 1; },
  add(n) { const m = this.get(); m.gems += n; write(m); return m.gems; },
  buyFort(k) {
    const m = this.get(), F = FORT.find(f => f.k === k), l = m.fort[k] || 0;
    if (!F || l >= F.max || m.gems < F.cost[l]) return false;
    m.gems -= F.cost[l]; m.fort[k] = l + 1; write(m); return true;
  },
  buyHero(k) {
    const m = this.get(), l = m.hero[k] || 1;
    if (l >= HERO_MAX || m.gems < HERO_COST[l - 1]) return false;
    m.gems -= HERO_COST[l - 1]; m.hero[k] = l + 1; write(m); return true;
  },
  canBuyAny() {
    const m = this.get();
    return FORT.some(F => (m.fort[F.k] || 0) < F.max && m.gems >= F.cost[m.fort[F.k] || 0]) ||
      ['knight', 'archer', 'pyro', 'storm', 'necro', 'dragon'].some(k => (m.hero[k] || 1) < HERO_MAX && m.gems >= HERO_COST[(m.hero[k] || 1) - 1]);
  },
};
// crystals for a finished battle
// crystals: full reward for the first clear, 30% for replays; every NEW star adds a bonus; a loss pays a little per wave
export function reward(win, li, stars, wave, best = 0) {
  if (!win) return Math.max(1, Math.floor(wave * (.6 + li * .02)));
  const base = 12 + 3 * li, newStars = Math.max(0, stars - best);
  return Math.round(best ? base * .3 : base) + newStars * (6 + Math.floor(li / 5));
}
