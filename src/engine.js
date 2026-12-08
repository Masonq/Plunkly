import { CARDS, CARD_UP, CARD_MAX_LV, RELICS, ENEMIES, FACES, PATHS, SKILLS, PLAYER_HP, BASE_ROLLS, BASE_THREADS, BASE_DICE, MILL_MAX, MILL_DMG, ZAGAD_MISS_PENALTY, CIRCLE_SCALE, START_DECK, DIFF } from './data.js';

export const rndFace = () => FACES[(Math.random() * 6) | 0];
export const has = (run, id) => run.skills.includes(id);
export const relicSum = (run, key) => run.relics.reduce((s, r) => s + (RELICS[r][key] || 0), 0);
export const diceCount = () => BASE_DICE;
const ml = (run, id) => (run.meta && run.meta[id]) || 0;

export const cardLv = (run, id) => (run.cardLv && run.cardLv[id]) || 1;
// card stat with upgrade levels
export function stat(run, id, key) {
  const base = CARDS[id][key] || 0;
  if (!base || !run) return base;
  return base + (CARD_UP[id][key] || 0) * (cardLv(run, id) - 1);
}
export function upgradeCard(run, id) { if (cardLv(run, id) < CARD_MAX_LV) { run.cardLv = run.cardLv || {}; run.cardLv[id] = cardLv(run, id) + 1; return true; } return false; }

export function newRun(path = 'sekhmet', circle = 0, meta = {}) {
  const P = PATHS[path];
  const maxHp = PLAYER_HP + P.maxHp + 5 * (meta.m_heart || 0);
  const threads = BASE_THREADS + (meta.m_feather || 0);
  const run = { path, circle, meta: { ...meta }, skills: [], hp: maxHp, maxHp, deck: [...START_DECK], relics: [], threads, threadsMax: threads, night: 0, mill: 0, revive: false, ka: 0 };
  run.cardLv = {};
  const forge = { f_axe: ['slash', 'whirl'], f_sun: ['storm', 'perun'], f_ankh: ['ward', 'wall'], f_eye: ['bind', 'cut'] };
  for (const [k, ids] of Object.entries(forge)) if (meta[k]) ids.forEach(id => { run.cardLv[id] = 2; });
  if (meta.m_chest) {
    const pool = Object.keys(RELICS);
    addRelic(run, pool[(Math.random() * pool.length) | 0]);
  }
  return run;
}
export function addRelic(run, id) {
  run.relics.push(id);
  const rl = RELICS[id];
  if (rl.maxHp) { run.maxHp += rl.maxHp; run.hp += rl.maxHp; }
  if (rl.threads) { run.threads += rl.threads; run.threadsMax += rl.threads; }
}

export function newFight(run) {
  const e = ENEMIES[run.night];
  const sc = (1 + CIRCLE_SCALE * run.circle) * DIFF.hp * (1 + DIFF.ramp * run.night);
  const hp = Math.round(e.hp * sc * (1 - relicSum(run, 'enemyHpPct') / 100));
  run.mill = Math.min(MILL_MAX, run.mill + 2 * ml(run, 'm_scarab') + relicSum(run, 'millStart'));
  return {
    enemy: { id: e.id, hp, maxHp: hp, shield: 0, str: 0, moveIdx: 0, curse: run.path === 'thoth' && ml(run, 'x_thoth') ? 4 : 0, atkScale: (1 + 0.25 * run.circle) * DIFF.atk * (1 + DIFF.ramp * run.night) },
    poison: 0, sealed: null, sealNext: false, phase2: false,
    turn: 0, rollsLeft: 0, rolled: false, dice: [], played: [], block: 0, nextStrike: 0, weaken: 0, zagad: null, cursed: false, over: false,
    fury: has(run, 's_roar') ? 6 : 0, bonusRolls: 0, flawless: true, zagadHits: 0, papyrusUsed: false, reviveFight: false, strikesThisTurn: 0,
  };
}

export function startTurn(run, f) {
  f.turn++;
  const rolls = BASE_ROLLS + PATHS[run.path].rollsMod + relicSum(run, 'rolls') - (f.cursed ? 1 : 0) + f.bonusRolls + (f.turn === 1 ? (ml(run, 'm_dice') ? 1 : 0) + relicSum(run, 'firstRoll') : 0);
  f.rollsLeft = Math.max(1, rolls); f.rollsMax = f.rollsLeft;
  f.wasCursed = f.cursed; f.cursed = false; f.bonusRolls = 0;
  f.rolled = false; f.played = []; f.nextStrike = 0; f.weaken = 0; f.zagad = null; f.strikesThisTurn = 0;
  let keep = 0;
  if (run.path === 'osiris') keep = has(run, 'o_lord') ? f.block : Math.floor(f.block * 0.4);
  f.block = keep + relicSum(run, 'startBlock') + (has(run, 'o_bandage') ? 3 : 0) + (f.turn === 1 && run.path === 'osiris' && ml(run, 'x_osiris') ? 6 : 0);
  f.turnHeal = 0; f.poisonDmg = 0;
  if (f.poison > 0) { const d = Math.min(f.poison, run.hp - 1); run.hp -= d; f.poisonDmg = d; f.poison--; if (d > 0) f.flawless = false; }
  f.sealed = f.sealNext ? ['axe', 'spark', 'shield', 'moon'][(Math.random() * 4) | 0] : null; f.sealNext = false;
  if (has(run, 'o_green') && run.hp < run.maxHp) { const h = Math.min(2, run.maxHp - run.hp); run.hp += h; f.turnHeal = h; }
  if (has(run, 't_scroll')) run.mill = Math.min(MILL_MAX, run.mill + 1);
  f.dice = Array.from({ length: diceCount(run) }, (_, i) => ({ id: i, value: null, kept: false, used: false }));
}

export const enemyDef = f => ENEMIES.find(e => e.id === f.enemy.id);
export const enemyMove = f => { const d = enemyDef(f); return f.phase2 && d.phase2 ? d.phase2.moves : d.moves; };
export function checkPhase(f) {
  const d = enemyDef(f), e = f.enemy;
  if (d.phase2 && !f.phase2 && e.hp > 0 && e.hp <= e.maxHp * d.phase2.at) { f.phase2 = true; e.moveIdx = 0; e.str += d.phase2.str; return true; }
  return false;
}
export const currentIntent = f => { const m = enemyMove(f); return m[f.enemy.moveIdx % m.length]; };
export const nextIntent = f => { const m = enemyMove(f); return m[(f.enemy.moveIdx + 1) % m.length]; };
export const atkValue = (run, f, v) => Math.round(v * f.enemy.atkScale);

export const canRoll = f => !f.over && f.rollsLeft > 0 && f.played.length === 0 && f.dice.some(d => !d.kept && !d.used);
export function countAvail(f) {
  const c = { axe: 0, spark: 0, shield: 0, moon: 0 };
  for (const d of f.dice) if (!d.used && d.value && d.value !== f.sealed) c[d.value]++;
  return c;
}
export function canPlay(f, id) {
  if (!f.rolled || f.over || f.played.includes(id)) return false;
  const c = countAvail(f), req = CARDS[id].req;
  return Object.keys(req).every(k => c[k] >= req[k]);
}
export function pickDice(f, id) {
  const req = { ...CARDS[id].req }, out = [];
  const order = [...f.dice].filter(d => !d.used && d.value !== f.sealed).sort((a, b) => (b.kept - a.kept));
  for (const d of order) if (req[d.value] > 0) { req[d.value]--; out.push(d); }
  return out;
}
export function zagadMult(run, f) { return PATHS[run.path].zagad[f.rolled && !has(run, 't_book') ? 1 : 0]; }

// ctx: { nextStrike, fury } override for previews
export function strikeDamage(run, f, id, withZagad = true, ctx = null) {
  const c = CARDS[id];
  if (!c.dmg) return 0;
  const ns = ctx ? ctx.nextStrike : f.nextStrike, fury = ctx ? ctx.fury : (run.path === 'sekhmet' ? f.fury : 0);
  let d = stat(run, id, 'dmg') + relicSum(run, 'strikeBonus') + PATHS[run.path].strike + (run.path === 'sekhmet' && ml(run, 'x_sekhmet') ? 1 : 0)
    + (has(run, 's_claws') && (id === 'slash' || id === 'whirl') ? 4 : 0) + ns + fury;
  if (has(run, 's_madness') && run.hp < run.maxHp * 0.4) d = Math.round(d * 1.5);
  if (!f.firstStrikeDone) d += relicSum(run, 'firstStrike');
  if (withZagad && f.zagad && f.zagad.card === id) d = Math.round(d * f.zagad.mult);
  return d;
}
export function cardBlock(run, id) { return stat(run, id, 'block') + (has(run, 'o_ankh') && id === 'ward' ? 5 : 0); }

export function playCard(run, f, id) {
  const c = CARDS[id], e = f.enemy;
  const used = pickDice(f, id);
  used.forEach(d => { d.used = true; });
  f.played.push(id);
  const ev = { id, dice: used.map(d => d.id), dmg: 0, real: 0, absorbed: 0, block: 0, heal: 0, zagadHit: false, curse: 0, extra: 0 };
  if (run.path === 'osiris') {
    const n = used.filter(d => d.value === 'shield').length, h = Math.min(n, run.maxHp - run.hp);
    if (h > 0) { run.hp += h; ev.heal += h; }
  }
  if (run.path === 'thoth') {
    let cu = 2 * used.filter(d => d.value === 'moon').length;
    if (has(run, 't_ink') && (id === 'bind' || id === 'eclipse')) cu += 4;
    if (cu) { e.curse += cu; ev.curse = cu; }
  }
  if (c.dmg) {
    const dmg = strikeDamage(run, f, id);
    if (f.zagad && f.zagad.card === id) {
      ev.zagadHit = true; f.zagad.hit = true; f.zagadHits++;
      if (has(run, 't_papyrus') && !f.papyrusUsed) { f.papyrusUsed = true; run.threads++; ev.feather = true; }
    }
    f.nextStrike = 0;
    if (run.path === 'sekhmet') f.fury = has(run, 's_eyera') ? Math.floor(f.fury / 2) : 0;
    Object.assign(ev, damageEnemy(f, dmg, c.pierce));
    if (has(run, 's_flame') && e.hp > 0) { const r = damageEnemy(f, 3, true); ev.extra = r.real; ev.real += r.real; }
    if (has(run, 's_execute') && e.hp > 0 && e.hp < e.maxHp * 0.15) { ev.real += e.hp; e.hp = 0; ev.execute = true; }
    if (has(run, 's_blood')) { const h = Math.min(2, run.maxHp - run.hp); run.hp += h; ev.heal += h; }
    f.strikesThisTurn++; f.firstStrikeDone = true;
  }
  const blk = cardBlock(run, id);
  if (blk) { f.block += blk; ev.block = blk; }
  if (c.heal) { const h = Math.min(stat(run, id, 'heal'), run.maxHp - run.hp); run.hp += h; ev.heal += h; }
  if (c.nextStrike) f.nextStrike += stat(run, id, 'nextStrike');
  if (c.weaken) f.weaken += stat(run, id, 'weaken');
  run.mill = Math.min(MILL_MAX, run.mill + used.length);
  if (has(run, 't_weigh') && e.hp > 0 && e.curse >= e.hp) { ev.real += e.hp; e.hp = 0; ev.weigh = true; }
  if (e.hp <= 0) f.over = 'win';
  return ev;
}

export function damageEnemy(f, dmg, pierce = false) {
  const e = f.enemy;
  let absorbed = 0;
  if (!pierce && e.shield > 0) { absorbed = Math.min(e.shield, dmg); e.shield -= absorbed; }
  const before = e.hp;
  e.hp = Math.max(0, e.hp - (dmg - absorbed));
  return { dmg, absorbed, real: before - e.hp, hpBefore: before };
}

export function grind(run, f) {
  if (run.mill < MILL_MAX) return null;
  run.mill = 0;
  const r = damageEnemy(f, MILL_DMG, true);
  if (f.enemy.hp <= 0) f.over = 'win';
  return r;
}

// called after a roll resolves with the ids that were rolled
export function afterRoll(run, f, ids) {
  const out = {};
  if (has(run, 's_lionsun')) {
    const n = ids.filter(id => f.dice[id].value === 'axe').length;
    if (n) { f.fury = Math.min(30, f.fury + n); out.fury = n; }
  }
  return out;
}

// effects at the end of the player's turn, before the enemy acts
export function endOfPlayerTurn(run, f) {
  const steps = [], e = f.enemy;
  if (has(run, 's_onslaught') && f.strikesThisTurn >= 2) { f.bonusRolls = 1; steps.push({ t: 'onslaught' }); }
  if (has(run, 'o_weight')) {
    const n = f.dice.filter(d => !d.used && d.value === 'shield').length;
    const b = Math.floor(n / 2) * 4;
    if (b) { f.block += b; steps.push({ t: 'weight', v: b }); }
  }
  if (has(run, 'o_judge') && f.block > 1) {
    const r = damageEnemy(f, Math.floor(f.block / 3), true);
    if (r.real) steps.push({ t: 'judge', v: r.real });
  }
  if (e.curse > 0 && e.hp > 0) {
    const r = damageEnemy(f, e.curse, true);
    steps.push({ t: 'curseTick', v: r.real });
    if (!has(run, 't_word')) e.curse -= Math.ceil(e.curse / 3);
  }
  if (e.hp <= 0) f.over = 'win';
  return steps;
}

export function enemyTurn(run, f) {
  const steps = [];
  const e = f.enemy;
  const pen = f.zagad && !f.zagad.hit && !has(run, 't_foresee') ? Math.max(0, ZAGAD_MISS_PENALTY - relicSum(run, 'zagadGuard')) : 0;
  if (pen) steps.push({ t: 'zagadMiss' });
  e.shield = 0;
  let thorns = 0;
  for (const it of currentIntent(f)) {
    if (it.t === 'atk') {
      const n = it.n || 1;
      for (let i = 0; i < n; i++) {
        let v = Math.max(0, atkValue(run, f, it.v) + e.str + (i === 0 ? pen : 0) - f.weaken - (has(run, 't_stars') ? 2 : 0));
        const absorbed = Math.min(f.block, v); f.block -= absorbed;
        if (has(run, 'o_thorns')) thorns += Math.floor(absorbed / 2);
        const real = v - absorbed;
        run.hp = Math.max(0, run.hp - real);
        if (real > 0) { f.flawless = false; if (run.path === 'sekhmet') f.fury = Math.min(30, f.fury + real); }
        steps.push({ t: 'atk', v, absorbed, real, hp: run.hp });
        if (run.hp <= 0) {
          if (has(run, 'o_rebirth') && !run.reviveUsed) {
            run.reviveUsed = true;
            run.hp = Math.round(run.maxHp * 0.4);
            steps.push({ t: 'revive', hp: run.hp });
          } else { f.over = 'lose'; return steps; }
        }
      }
    } else if (it.t === 'buff') { e.str += it.v; steps.push({ t: 'buff', v: it.v }); }
    else if (it.t === 'shield') { e.shield += Math.round(it.v * e.atkScale); steps.push({ t: 'shield', v: Math.round(it.v * e.atkScale) }); }
    else if (it.t === 'heal') { const h = Math.min(Math.round(it.v * e.atkScale), e.maxHp - e.hp); e.hp += h; steps.push({ t: 'heal', v: h }); }
    else if (it.t === 'curse') { f.cursed = true; steps.push({ t: 'curse' }); }
    else if (it.t === 'poison') { const v = relicSum(run, 'poisonImmune') ? 0 : Math.round(it.v * e.atkScale); f.poison += v; steps.push({ t: 'poison', v }); }
    else if (it.t === 'seal') { f.sealNext = true; steps.push({ t: 'seal' }); }
    else if (it.t === 'devour') { const v = f.block; f.block = 0; const h = Math.min(v, e.maxHp - e.hp); e.hp += h; steps.push({ t: 'devour', v, h }); }
  }
  if (thorns > 0) { const r = damageEnemy(f, thorns, true); steps.push({ t: 'thorns', v: r.real }); if (e.hp <= 0) f.over = 'win'; }
  e.moveIdx++;
  return steps;
}

export function availableSkills(run) {
  const own = run.skills.filter(s => s[0] === run.path[0]).length;
  return SKILLS[run.path].filter(s => !run.skills.includes(s.id) && (s.tier === 1 || (s.tier === 2 && own >= 1) || (s.tier === 3 && own >= 2)));
}
export function skillChoices(run) {
  const av = availableSkills(run);
  const top = Math.max(...av.map(s => s.tier), 0);
  // favour the newest unlocked tier, fill with the rest
  const pri = av.filter(s => s.tier === top).sort(() => Math.random() - .5);
  const rest = av.filter(s => s.tier !== top).sort(() => Math.random() - .5);
  return [...pri, ...rest].slice(0, 3).map(s => s.id);
}

export function kaReward(run, f) {
  const boss = ENEMIES[run.night].boss;
  let k = boss ? (run.night === 7 ? 45 : 25) : 8 + 2 * run.night;
  if (f.flawless) k += 5;
  k += Math.min(6, f.zagadHits * 2);
  return Math.round(k * (1 + 0.5 * run.circle));
}

// Monte-Carlo chance to be able to play card `id` this turn with optimal keeping.
export function chance(run, f, id, trials = 600) {
  if (f.over || f.played.includes(id)) return 0;
  const req = CARDS[id].req;
  const avail = f.dice.filter(d => !d.used);
  if (f.rolled && canPlay(f, id)) return 100;
  if (f.played.length > 0) return 0;
  const n = avail.length, rolls = f.rollsLeft;
  if (rolls <= 0) return 0;
  const need = Object.entries(req);
  let ok = 0;
  if (f.sealed && req[f.sealed]) return 0;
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
export function keepPlan(f, id) {
  const req = { ...CARDS[id].req }, ids = [];
  const order = [...f.dice].filter(d => !d.used && d.value && d.value !== f.sealed).sort((a, b) => b.kept - a.kept);
  for (const d of order) if (req[d.value] > 0) { req[d.value]--; ids.push(d.id); }
  return ids;
}
export { MILL_MAX, MILL_DMG };
