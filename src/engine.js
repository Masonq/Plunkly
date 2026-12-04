import { CARDS, RELICS, ENEMIES, FACES, PLAYER_HP, BASE_ROLLS, BASE_THREADS, BASE_DICE, MILL_MAX, MILL_DMG, ZAGAD_MISS_PENALTY } from './data.js';

export const rndFace = () => FACES[(Math.random() * 6) | 0];

export function newRun() {
  return { hp: PLAYER_HP, maxHp: PLAYER_HP, deck: ['slash', 'whirl', 'storm', 'ward', 'cut', 'bind'], relics: [], threads: BASE_THREADS, threadsMax: BASE_THREADS, night: 0, mill: 0 };
}

export const relicSum = (run, key) => run.relics.reduce((s, r) => s + (RELICS[r][key] || 0), 0);
export const diceCount = run => BASE_DICE + relicSum(run, 'dice');

export function newFight(run) {
  const e = ENEMIES[run.night];
  const hp = Math.round(e.hp * (1 - relicSum(run, 'enemyHpPct') / 100));
  return {
    enemy: { id: e.id, hp, maxHp: hp, shield: 0, str: 0, moveIdx: 0 },
    turn: 0, rollsLeft: 0, rolled: false, dice: [], played: [], block: 0,
    nextStrike: 0, weaken: 0, zagad: null, cursed: false, over: false,
  };
}

export function startTurn(run, f) {
  f.turn++;
  f.rollsLeft = BASE_ROLLS + relicSum(run, 'rolls') - (f.cursed ? 1 : 0);
  f.rollsMax = f.rollsLeft;
  f.wasCursed = f.cursed; f.cursed = false;
  f.rolled = false; f.played = []; f.nextStrike = 0; f.weaken = 0; f.zagad = null;
  f.block = relicSum(run, 'startBlock');
  f.dice = Array.from({ length: diceCount(run) }, (_, i) => ({ id: i, value: null, kept: false, used: false }));
}

export const enemyMove = f => ENEMIES.find(e => e.id === f.enemy.id).moves;
export const currentIntent = f => { const m = enemyMove(f); return m[f.enemy.moveIdx % m.length]; };
export const nextIntent = f => { const m = enemyMove(f); return m[(f.enemy.moveIdx + 1) % m.length]; };

export const canRoll = f => !f.over && f.rollsLeft > 0 && f.played.length === 0 && f.dice.some(d => !d.kept && !d.used);

export function countAvail(f) {
  const c = { axe: 0, spark: 0, shield: 0, moon: 0 };
  for (const d of f.dice) if (!d.used && d.value) c[d.value]++;
  return c;
}
export function canPlay(f, id) {
  if (!f.rolled || f.over || f.played.includes(id)) return false;
  const c = countAvail(f), req = CARDS[id].req;
  return Object.keys(req).every(k => c[k] >= req[k]);
}
// choose dice to spend: kept first
export function pickDice(f, id) {
  const req = { ...CARDS[id].req }, out = [];
  const order = [...f.dice].filter(d => !d.used).sort((a, b) => (b.kept - a.kept));
  for (const d of order) if (req[d.value] > 0) { req[d.value]--; out.push(d); }
  return out;
}

export function zagadMult(f) { return f.rolled ? 1.25 : 1.5; }

export function strikeDamage(run, f, id, withZagad = true) {
  const c = CARDS[id];
  if (!c.dmg) return 0;
  let d = c.dmg + relicSum(run, 'strikeBonus') + f.nextStrike;
  if (withZagad && f.zagad && f.zagad.card === id) d = Math.round(d * f.zagad.mult);
  return d;
}

// Apply a played card. Returns result events for the renderer.
export function playCard(run, f, id) {
  const c = CARDS[id];
  const used = pickDice(f, id);
  used.forEach(d => { d.used = true; });
  f.played.push(id);
  const ev = { id, dice: used.map(d => d.id), dmg: 0, blocked: 0, block: 0, heal: 0, zagadHit: false };
  if (c.dmg) {
    const dmg = strikeDamage(run, f, id);
    if (f.zagad && f.zagad.card === id) { ev.zagadHit = true; f.zagad.hit = true; }
    f.nextStrike = 0;
    Object.assign(ev, damageEnemy(f, dmg, c.pierce));
  }
  if (c.block) { f.block += c.block; ev.block = c.block; }
  if (c.heal) { const h = Math.min(c.heal, run.maxHp - run.hp); run.hp += h; ev.heal = h; }
  if (c.nextStrike) f.nextStrike += c.nextStrike;
  if (c.weaken) f.weaken += c.weaken;
  run.mill = Math.min(MILL_MAX, run.mill + used.length);
  if (f.enemy.hp <= 0) f.over = 'win';
  return ev;
}

export function damageEnemy(f, dmg, pierce = false) {
  const e = f.enemy;
  let absorbed = 0;
  if (!pierce && e.shield > 0) { absorbed = Math.min(e.shield, dmg); e.shield -= absorbed; }
  const real = dmg - absorbed;
  const before = e.hp;
  e.hp = Math.max(0, e.hp - real);
  return { dmg, absorbed, real: before - e.hp, hpBefore: before };
}

export function grind(run, f) {
  if (run.mill < MILL_MAX) return null;
  run.mill = 0;
  const r = damageEnemy(f, MILL_DMG, true);
  if (f.enemy.hp <= 0) f.over = 'win';
  return r;
}

// Enemy turn. Returns list of steps for animation.
export function enemyTurn(run, f) {
  const steps = [];
  const e = f.enemy;
  const pen = f.zagad && !f.zagad.hit ? ZAGAD_MISS_PENALTY : 0;
  if (pen) steps.push({ t: 'zagadMiss' });
  e.shield = 0;
  for (const it of currentIntent(f)) {
    if (it.t === 'atk') {
      const n = it.n || 1;
      for (let i = 0; i < n; i++) {
        let v = Math.max(0, it.v + e.str + (i === 0 ? pen : 0) - f.weaken);
        const absorbed = Math.min(f.block, v); f.block -= absorbed;
        const real = v - absorbed;
        run.hp = Math.max(0, run.hp - real);
        steps.push({ t: 'atk', v, absorbed, real, hp: run.hp });
        if (run.hp <= 0) { f.over = 'lose'; return steps; }
      }
    } else if (it.t === 'buff') { e.str += it.v; steps.push({ t: 'buff', v: it.v }); }
    else if (it.t === 'shield') { e.shield += it.v; steps.push({ t: 'shield', v: it.v }); }
    else if (it.t === 'heal') { const h = Math.min(it.v, e.maxHp - e.hp); e.hp += h; steps.push({ t: 'heal', v: h }); }
    else if (it.t === 'curse') { f.cursed = true; steps.push({ t: 'curse' }); }
  }
  e.moveIdx++;
  return steps;
}

// Monte-Carlo chance to be able to play card `id` this turn with optimal keeping.
export function chance(run, f, id, trials = 700) {
  if (f.over || f.played.includes(id)) return 0;
  const req = CARDS[id].req;
  const avail = f.dice.filter(d => !d.used);
  if (f.rolled && canPlay(f, id)) return 100;
  if (f.played.length > 0) return 0;
  const n = avail.length;
  let rolls = f.rollsLeft;
  if (rolls <= 0) return 0;
  const need = Object.entries(req);
  let ok = 0;
  const base = avail.map(d => f.rolled ? d.value : null);
  const vals = new Array(n);
  for (let t = 0; t < trials; t++) {
    for (let i = 0; i < n; i++) vals[i] = base[i] || rndFace();
    let r = f.rolled ? rolls : rolls - 1;
    while (true) {
      const keep = new Array(n).fill(false);
      let done = true;
      for (const [sym, cnt] of need) {
        let c = 0;
        for (let i = 0; i < n && c < cnt; i++) if (!keep[i] && vals[i] === sym) { keep[i] = true; c++; }
        if (c < cnt) done = false;
      }
      if (done) { ok++; break; }
      if (r <= 0) break;
      r--;
      for (let i = 0; i < n; i++) if (!keep[i]) vals[i] = rndFace();
    }
  }
  return Math.round(ok / trials * 100);
}

// which dice to keep for a card: returns ids
export function keepPlan(f, id) {
  const req = { ...CARDS[id].req }, ids = [];
  const order = [...f.dice].filter(d => !d.used && d.value).sort((a, b) => b.kept - a.kept);
  for (const d of order) if (req[d.value] > 0) { req[d.value]--; ids.push(d.id); }
  return ids;
}

export { MILL_MAX, MILL_DMG };
