// Permanent progression between battles: crystals earned in levels buy hero levels and fortress upgrades.
const KEY = 'rb_meta';
export const HERO_MAX = 20;
export const HERO_COST = [25, 50, 80, 120, 170, 230, 300, 380, 470, 570, 680, 800, 930, 1070, 1220, 1380, 1550, 1730, 1920];   // to reach level 2..20
export const HERO_BONUS = .12;                              // +12% damage per hero level
export const FORT = [
  { k: 'gold', name: 'Казна', icon: 'u_gold', max: 10, cost: [30, 60, 100, 150, 220, 300, 400, 520, 660, 820], txt: l => `+${20 * l} золота на старте`, step: '+20 золота на старте боя' },
  { k: 'walls', name: 'Стены', icon: 'u_walls', max: 5, cost: [40, 90, 160, 260, 400], txt: l => `+${2 * l} жизней`, step: '+2 жизни замку' },
  { k: 'forge', name: 'Кузница', icon: 'u_forge', max: 10, cost: [40, 80, 130, 190, 260, 350, 460, 600, 780, 1000], txt: l => `+${5 * l}% урона всем`, step: '+5% урона всем героям' },
  { k: 'guild', name: 'Гильдия', icon: 'u_discount', max: 5, cost: [50, 110, 180, 300, 460], txt: l => `−${5 * l}% цена найма`, step: 'найм героев на 5% дешевле' },
  { k: 'magic', name: 'Магия', icon: 'u_spell', max: 5, cost: [40, 90, 150, 250, 380], txt: l => `−${10 * l}% перезарядка`, step: 'заклинания на 10% быстрее' },
  { k: 'nest', name: 'Гнездо', icon: 'u_dragon', max: 3, cost: [60, 140, 260], txt: l => `дракон −${15 * l} золота`, step: 'дракон дешевле на 15 золота' },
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
export function reward(win, li, stars, wave) { return win ? 20 + 4 * li + 10 * stars : Math.max(2, Math.floor(wave * (1.5 + li * .05))); }
