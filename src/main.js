import './style.css';
import { gsap } from 'gsap';
import { LANG, setLang, startI18n } from './i18n.js';
startI18n();
import { MAP, ROAD, SLOTS, HEROES, HERO_ORDER, RARITY, RAR_NAME, RAR_COL, MAX_STAR, FOES, LIVES, LEVELS, CHAPTERS, bossName, WTYPES, MECH, waveType, SUMMON_BASE, SUMMON_STEP, UPGRADE_COST, HP_GROWTH, waveList } from './data.js';
import { Background } from './bg.js';
import ANIM from './anim.json';
import WMAP from './wmap.json';
import QRCode from 'qrcode';
import { WHO, INTRO, BEFORE, AFTER, brief, BOSS_LINE } from './story.js';
import { meta, FORT, HERO_MAX, HERO_BONUS, reward, CHESTS, CHEST_ORDER, CARDS_NEED, COIN_COST, rollChest, SHOP, PACKS } from './meta.js';
import { sfx } from './audio.js';
import { MUTATORS, RULES, DAILY_TXT, weekMutator, weekKey, dayKey, endlessLevel, dailyLevel, bossLevel, draftPool } from './modes.js';

const $ = s => document.querySelector(s);
const tg = window.Telegram?.WebApp;
// the game is built for a phone screen: outside Telegram on a wide screen show a "play on your phone / in Telegram" gate
const inTG = !!(tg && tg.initData);
const wideGate = () => !inTG && !/[?&]desktop=1/.test(location.search) && innerWidth > 760 && matchMedia('(pointer: fine)').matches;
try { tg?.ready(); tg?.expand(); tg?.disableVerticalSwipes?.(); tg?.setHeaderColor?.('#0b0a0e'); tg?.setBackgroundColor?.('#0b0a0e'); if (tg?.initData && tg.requestFullscreen && !/macos|tdesktop|web/i.test(tg.platform || '')) tg.requestFullscreen(); } catch (e) { }
// Telegram fullscreen: keep the HUD below the system bar and Telegram's own buttons
function tgInsets() { try { const a = tg?.safeAreaInset?.top || 0, b = tg?.contentSafeAreaInset?.top || 0; document.documentElement.style.setProperty('--tg-top', (tg?.isFullscreen ? a + b : 0) + 'px'); } catch (e) { } }
['fullscreenChanged', 'safeAreaChanged', 'contentSafeAreaChanged', 'viewportChanged'].forEach(ev => tg?.onEvent?.(ev, () => { tgInsets(); setTimeout(() => window.layout?.(), 40); }));
tgInsets();
const haptic = (k = 'light') => { if (!tg?.initData) return; try { k === 'ok' ? tg?.HapticFeedback?.notificationOccurred('success') : k === 'err' ? tg?.HapticFeedback?.notificationOccurred('error') : tg?.HapticFeedback?.impactOccurred(k); } catch (e) { } };
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

// ---------- assets ----------
const IMG = {}; const AV = '62';
const VFX = ['vfx_slashb', 'vfx_slash', 'vfx_impact', 'vfx_boom', 'vfx_rune', 'vfx_bolt'];
const LD = { n: 0, done: 0, k: 0 };
const TIPS = ['Перетащи двух одинаковых героев друг на друга — получишь одного, почти вдвое сильнее.', 'Карточку героя можно перетащить прямо на нужную площадку.', 'Лучница и дракон бьют летающих. Рыцарь — только наземных.', 'Некромант снимает броню — лучший помощник против боссов.', 'Метеор бросай в толпу, заморозку — когда враги у ворот.', 'Кристаллы за победы тратятся на героев и крепость в «Арсенале».'];
let tipI = 0; const tipT = setInterval(() => { const el = document.getElementById('ldTip'); if (!el) return clearInterval(tipT); tipI = (tipI + 1) % TIPS.length; el.textContent = TIPS[tipI]; }, 2600);
function ldTick() { LD.done++; const k = LD.k = Math.max(LD.k, Math.min(.98, LD.done / Math.max(1, LD.total || LD.n))); const b = document.getElementById('ldBar'); if (b) { b.style.width = Math.max(3, k * 100) + '%'; document.getElementById('ldPct').textContent = Math.round(k * 100) + '%'; } }
function load(src) { LD.n++; return new Promise(r => { const i = new Image(); const fin = v => { ldTick(); r(v); }; i.onload = () => (i.decode ? i.decode().catch(() => { }) : Promise.resolve()).then(() => fin(i)); i.onerror = () => fin(null); i.src = '/art/' + src + '?v=' + AV; }); }
function silhouette(img, color) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
  g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); return c;
}

// ---------- road ----------
const path = [], cum = [0];
(function buildPath() {
  const Q = [ROAD[0], ...ROAD, ROAD[ROAD.length - 1]];
  const cr = (a, b, c, d, t) => { const t2 = t * t, t3 = t2 * t; return [0, 1].map(i => .5 * (2 * b[i] + (-a[i] + c[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t2 + (-a[i] + 3 * b[i] - 3 * c[i] + d[i]) * t3)); };
  for (let i = 1; i < Q.length - 2; i++) for (let k = 0; k < 14; k++) path.push(cr(Q[i - 1], Q[i], Q[i + 1], Q[i + 2], k / 14));
  path.push(ROAD[ROAD.length - 1]);
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
})();
const PATH_LEN = cum[cum.length - 1];
function nearestD(x, y) { let bi = 0, bd = 1e9; path.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; bi = i; } }); return cum[bi]; }
function posAt(d) {
  if (d <= 0) return { x: path[0][0], y: path[0][1], dx: 0 };
  if (d >= PATH_LEN) { const p = path[path.length - 1]; return { x: p[0], y: p[1], dx: 0 }; }
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < d) lo = m; else hi = m; }
  const k = (d - cum[lo]) / (cum[hi] - cum[lo]), a = path[lo], b = path[hi];
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx: b[0] - a[0], dy: b[1] - a[1] };
}

// ---------- layout ----------
const field = $('#field'), cv = $('#game'), g = cv.getContext('2d'), bg = new Background($('#bg'));
let F = { x: 0, y: 0, w: 390, h: 585, s: .38 }, DPR = 1;
window.layout = () => layout();
function layout() {
  const W = innerWidth, H = innerHeight;
  const hudH = $('#hud').offsetHeight || 54, dockH = $('#dock').offsetHeight || 170;
  // the playable band is map y 36..1440 (top row of heroes .. castle gate); the decorative edges may hide under HUD / dock
  const maxW = Math.min(W, 560), dockTop = H - dockH + 6, Y0 = 36, Y1 = 1440;
  const phone = W <= 640;
  // phones: edge to edge by width; the castle may tuck slightly under the dock gradient
  // phones: cover the whole screen down to the dock (sides may crop a little; the road and platforms stay inside)
  // phones: the map starts right under the Telegram header; the HUD pills float over its top edge (the spawn gate stays visible between them)
  const inset = Math.max(0, hudH - 54), top0 = phone ? inset + 30 : hudH;
  const s = phone ? Math.min(W * 1.2 / MAP.w, Math.max(W / MAP.w, (dockTop + 24 - top0) / (MAP.h - Y0))) : Math.min(maxW / MAP.w, (dockTop - hudH) / (Y1 - Y0));
  F = { w: Math.round(MAP.w * s), h: Math.round(MAP.h * s), s };
  F.x = Math.round((W - F.w) / 2);
  const room = dockTop - hudH - (Y1 - Y0) * s;                      // spare height, if any
  F.y = Math.round(hudH - Y0 * s + Math.max(0, room) / 2);
  if (phone) F.y = Math.round(top0 - Y0 * s);
  // above the map: its own top edge mirrored, so the HUD band is part of the scene, not an empty strip
  const tf = $('#topfill'); Object.assign(tf.style, { left: F.x + 'px', width: F.w + 'px', height: Math.max(0, (phone ? inset : F.y) + 26) + 'px' });
  if (F.h <= dockTop + 24 - top0) F.y = Math.round(top0 + (dockTop + 24 - top0 - F.h) / 2);
  Object.assign(field.style, { left: F.x + 'px', top: F.y + 'px', width: F.w + 'px', height: F.h + 'px' });
  field.classList.toggle('full', F.w >= W - 2);
  DPR = Math.min(3, devicePixelRatio || 1);
  cv.width = F.w * DPR; cv.height = F.h * DPR;
  const BD = Math.min(DPR, 2.5); bg.resize(Math.round(F.w * BD), Math.round(F.h * BD));
  const dock = $('#dock'); dock.style.left = Math.max(0, (W - maxW) / 2) + 'px'; dock.style.right = dock.style.left;
  const hud = $('#hud'); hud.style.left = dock.style.left; hud.style.right = dock.style.left;
  document.documentElement.style.setProperty('--dock-h', dockH + 'px');
}
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
addEventListener('resize', () => setTimeout(() => { layout(); SC.clear(); }, 30));
tg?.onEvent?.('viewportChanged', () => setTimeout(layout, 30));

// ---------- state ----------
let S = null;
function newGame(li = S?.li ?? 0, mode = null) {
  mode = mode || (S && S.li === li ? S.mode : null) || { id: 'campaign' };
  const L = mode.id === 'endless' ? endlessLevel() : mode.id === 'daily' ? dailyLevel() : mode.id === 'boss' ? bossLevel() : LEVELS[li];
  const rule = mode.rule || (mode.id === 'daily' ? L.rule : null), mut = mode.id === 'endless' ? weekMutator() : (rule === 'greed' || rule === 'fast') ? rule : null;
  const lives = rule === 'hard' ? 1 : LIVES + 2 * meta.fort('walls');
  S = {
    mode: { ...mode, rule, mut },
    li: mode.id === 'campaign' ? li : L.liv, L, wave: 0, lives, maxLives: lives, gold: (L.gold + 20 * meta.fort('gold')) * (mut === 'rich' ? 2 : 1),
    allowed: (() => { const d = meta.deck(), lim = mode.allowed || (rule === 'magic' ? ['pyro', 'storm', 'necro', 'icewitch', 'alchemist'] : rule === 'melee' ? ['knight', 'archer', 'halberd', 'bomber', 'dragon', 'golem'] : null); const a = lim ? d.filter(k => lim.includes(k)) : d; return a.length ? a : d; })(),
    M: { forge: meta.fort('forge'), guild: meta.fort('guild'), magic: meta.fort('magic'), nest: meta.fort('nest') }, HL: Object.fromEntries(HERO_ORDER.map(k => [k, Math.max(1, meta.hero(k))])), summons: 0, lvl: Object.fromEntries(HERO_ORDER.map(k => [k, 0])),
    heroes: SLOTS.map(() => null), foes: [], proj: [], bolts: [], fx: [], texts: [], rings: [],
    spawnQ: [], spawnT: 0, phase: 'prep', breakT: 0, speed: 1, paused: false, over: false,
    kills: 0, leaks: 0, dmg: 0, t: 0, boss: null, sel: -1, pick: -1, drag: null, mergeFx: [],
    later: [], sprites: [], decals: [], corpses: [], flashA: 0, wx: [],
    wt: '', fog: false, blizT: 0, blizCD: 20, eruptCD: 12, graveCD: 5, warns: [], meteors: [], pools: [], clouds: [], aim: null, sp: { meteor: 0, freeze: 0 }, wscale: 1,
    graves: L.mech === 'graves' ? [[470, 463], [560, 972]].map(([x, y]) => ({ d: nearestD(x, y), x, y: y + 34, flash: 0 })) : [],
    ice: L.mech === 'ice' ? [PATH_LEN * .3, PATH_LEN * .54] : null,
  };
  bg.boss = 0; bg.theme = CHAPTERS[L.ch].theme; bg.grade = CHAPTERS[L.ch].grade; initWeather();
  
  const mk = ['green', 'snow', 'lava'][CHAPTERS[L.ch].theme], mp = IMG['map_' + mk] || IMG.map_green; if (mp && bg.img !== mp) bg.setImage(mp); IMG.map = mp; $('#bossbar').classList.remove('show');
  renderDeck(); renderHud(); updateNext(); renderSpells();
  const mc = $('#hMech'); if (L.mech) { mc.innerHTML = `<img src="/art/ui/i_${L.mech}.webp?v=${AV}" alt=""><span>${MECH_NAME[L.mech]}</span>`; mc.classList.add('show'); mc.onclick = () => toast(MECH[L.mech]); } else mc.classList.remove('show');
}

const heroStat = (h) => {
  const B = HEROES[h.type], st = h.star - 1, L = S.lvl[h.type];
  return {
    dmg: B.dmg * Math.pow(1.85, st) * (1 + .25 * L) * (h.aura ? 1.15 : 1) * (1 + HERO_BONUS * ((S.HL?.[h.type] || 1) - 1)) * (1 + .05 * (S.M?.forge || 0)), rate: B.rate * Math.pow(1.08, st) * (S.blizT > 0 ? .65 : 1), range: B.range * (1 + .06 * st) * (S.fog ? .8 : 1),
    splash: (B.splash || 0) * (1 + .08 * st), chain: (B.chain || 0) + st, slow: B.slow ? Math.min(.6, B.slow + .04 * st) : 0,
  };
};
const costOf = (type) => { const g = S ? S.M.guild : meta.fort('guild'), n = S ? S.M.nest : meta.fort('nest'); return Math.max(10, Math.round((HEROES[type].cost + 5 * (S ? S.summons : 0)) * (1 - .05 * g) - (type === 'dragon' ? 15 * n : 0))); };

// ---------- spawning ----------
function startWave() {
  if (S.over || S.phase === 'wave') return;
  S.wave++; S.phase = 'wave';
  const W = waveList(S.wave, S.L, S.li), q = [];
  const scale = S.wscale = S.L.hp * Math.pow(S.L.growth || HP_GROWTH, S.wave - 1) * (S.mode.mut === 'rich' ? 1.25 : 1);
  S.wt = W.type; S.gap = W.gap; S.fog = W.type === 'haunt';
  const pools = W.list.map(([t, n, o]) => ({ t, n, o: o || {} }));
  while (pools.some(p => p.n > 0)) for (const p of pools) if (p.n > 0) { q.push({ t: p.t, scale, ...p.o }); p.n--; }
  S.spawnQ = q; S.spawnT = 0;
  const boss = W.list.find(([t]) => FOES[t].boss);
  if (boss) { banner(bossName(boss[0], S.L.ch).toUpperCase(), `ВОЛНА ${S.wave} · БОСС`, true); sfx.boss(); haptic('heavy'); bg.boss = 1; }
  else { const T = WTYPES[W.type]; banner(T.name.toUpperCase(), `ВОЛНА ${S.wave} · ${T.desc}`); sfx.wave(); }
  renderHud(); updateNext();
}
function waveDesc(list) { return list.map(([t, n]) => `${FOES[t].name} ×${n}`).join(' · '); }
function spawn(item) {
  const D = FOES[item.t], hpScale = (D.boss ? (S.L.growth ? S.wscale * .5 : 1) * (S.mode.mut === 'bosshp' ? 1.5 : 1) * S.L.hp * (S.L.ch ? .6 : .8) * (item.t === 'ashqueen' && S.L.ch === 1 ? .6 : 1) : (item.scale || S.wscale)) * (item.elite ? 3 : 1), hp = item.hpAbs || D.hp * hpScale;
  const f = { type: item.t, D, hp, max: hp, d: item.d ?? -10, speed: D.speed * (1 + .05 * Math.min(3, S.L.ch)) * (S.mode.mut === 'fast' ? 1.2 : 1) * (0.94 + Math.random() * .12) * (item.fast ? 1.35 : 1), elite: item.elite, revive: item.revive, revived: item.revived, size: D.size * (item.elite ? 1.18 : 1), leapT: 1.5 + Math.random() * 2.5, phaseT: 1 + Math.random() * 3, ghost: 0, jumpT: 0, abT: 6, slowT: 0, slowK: 0, burnT: 0, burnDps: 0, stunT: 0, curseT: 0, flash: 0, ph: Math.random() * 6, off: D.boss ? 0 : (Math.random() - .5) * 56, dead: false, x: 0, y: 0, flip: 1, faceV: 1, hitT: 0 };
  S.foes.push(f);
  if (D.boss) { S.boss = f; shake(); const bl = BOSS_LINE[item.t === 'ashqueen' && S.L.ch >= 3 ? 'shade' : item.t]; if (bl) say(bl.who, bl.text); }
}

// ---------- combat ----------
function armorOf(f) { return (f.D.armor + (S.mode.mut === 'armor' ? 3 : 0)) * (f.curseT > 0 ? .4 : 1); }
function hurt(f, dmg, src, color) {
  if (f.dead) return 0;
  if (f.ghost > 0) return 0;
  if (f.D.dodge && src !== 'chain' && src !== 'fire' && src !== 'breath' && Math.random() < f.D.dodge) { text(f.x, f.y - f.D.size * .9, 'промах', '#cfc6ff', 15); return 0; }
  const real = Math.max(dmg * .2, dmg - armorOf(f));
  f.hp -= real; f.flash = Math.max(f.flash, .12); S.dmg += real;
  if (real >= 8 || Math.random() < .35) text(f.x + (Math.random() - .5) * 16, f.y - f.D.size * .85, Math.round(real), color || '#fff3d6', real > 120 ? 26 : real > 40 ? 21 : 17);
  if (f.hp <= 0) kill(f);
  return real;
}
function kill(f) {
  f.dead = true; S.kills++;
  S.corpses.push({ fr: foeFrame(f), type: f.type, D: f.D, x: f.x, y: f.y, face: f.faceV || f.flip, t: 0, life: f.D.boss ? 1.4 : .7 });
  const gold = Math.round((f.D.boss ? f.D.gold : f.D.gold * (1 + Math.min(40, S.wave) * .04) * (f.elite ? 3 : 1) * (f.revived ? .5 : 1)) * (S.mode.mut === 'greed' ? .5 : 1));
  if (f.revive && !f.revived) { const d = f.d, mx = f.max; S.corpses[S.corpses.length - 1].life = 1.9; S.later.push({ t: 1.8, fn: () => { if (S.over) return; spawn({ t: f.type, hpAbs: mx * .5, d, revived: 1 }); const p = posAt(d); burst(p.x, p.y - 30, 14, '#e8e0c8', 160, 2.4, false); text(p.x, p.y - 120, 'встал!', '#e8e0c8', 16); } }); }
  if (gold) { S.gold += gold; text(f.x, f.y - 20, '+' + gold, '#f5cf7a', 16, true); sfx.coin(); }
  burst(f.x, f.y - f.D.size * .35, f.D.boss ? 90 : 16, f.type === 'wraith' ? '#a98bff' : f.type === 'bat' ? '#c04040' : '#cfc0a8', f.D.boss ? 420 : 160, 3, false);
  if (f.D.boss) { S.bossKills = (S.bossKills || 0) + 1; ring(f.x, f.y, 30, 380, '#ff7a3c', .9); shake(); S.boss = null; $('#bossbar').classList.remove('show'); bg.boss = 0; sfx.win(); haptic('ok'); }
  else sfx.die();
  renderHud();
}
function inRange(i, f, r) { const p = SLOTS[i]; return Math.hypot(f.x - p[0], (f.y - p[1]) * 1.15) <= r; }
function pickTarget(i, r, ground) {
  let best = null;
  for (const f of S.foes) if (!f.dead && f.d > 0 && !(f.ghost > 0) && !(ground && f.D.fly) && inRange(i, f, r) && (!best || f.d > best.d)) best = f;
  return best;
}
const WIND = { melee: .58, arrow: .2, fire: .3, chain: .28, curse: .26, breath: .26, pierce: .5, bomb: .34, frost: .26, poison: .3, holy: .5, assassin: .22, dash: .3, quake: .62 };
function heroAttack(h, i) {
  const B = HEROES[h.type], st = heroStat(h), p = SLOTS[i];
  let tgt = pickTarget(i, st.range, B.ground); if (!tgt) return false;
  if (B.kind === 'assassin') { let best = tgt; for (const f of S.foes) if (!f.dead && f.d > 0 && !(f.ghost > 0) && inRange(i, f, st.range) && f.hp > best.hp) best = f; tgt = best; }
  h.atk = 0; if (Math.abs(tgt.x - p[0]) > 24) h.face = tgt.x < p[0] ? -1 : 1; h.tx = tgt.x; h.ty = tgt.y;
  const C = ANIM[h.type]?.clips?.attack; let wind = WIND[B.kind];
  if (C) { const dur = Math.min(C.n / C.fps, .95 / st.rate); h.afps = C.n / dur; wind = (C.hit ?? C.n / 2) / h.afps; }
  S.later.push({ t: wind, fn: () => strike(h, i, tgt) });
  if (B.kind === 'chain') for (let k = 0; k < 6; k++) S.fx.push({ x: p[0] + h.face * 42, y: p[1] - 150, vx: (Math.random() - .5) * 160, vy: (Math.random() - .5) * 160, life: .22, t: 0, r: 4, c: '#bff0ff', add: true });
  return true;
}
const handPos = (h, i) => { const p = SLOTS[i], hg = heroH(h); if (h.type === 'dragon') return [p[0] + (h.face || 1) * hg * .4, p[1] - 40 - hg * .02]; return [p[0] + (h.face || 1) * hg * .26, p[1] - hg * .72]; };
function strike(h, i, tgt) {
  if (S.heroes[i] !== h) return;
  const B = HEROES[h.type], st = heroStat(h);
  if (tgt.dead) { tgt = pickTarget(i, st.range * 1.1, B.ground); if (!tgt) return; }
  const [hx, hy] = handPos(h, i), ty = tgt.y - tgt.D.size * .45;
  if (B.kind === 'melee') {
    hurt(tgt, st.dmg, 'melee', '#dfe9ff'); knock(tgt, 14);
    vspr('vfx_slashb', tgt.x - h.face * 10, ty, 230 + h.star * 22, { flip: h.face, rot: h.face * -.25, life: .3, s0: .75, s1: 1.12 });
    vspr('vfx_impact', tgt.x, ty, 120, { life: .32, s0: .3, s1: 1.15 });
    burst(tgt.x, ty, 10, '#eaf4ff', 260, 2.2, true); sfx.slash();
    if (Math.random() < .25) tgt.stunT = .45;
  } else if (B.kind === 'arrow') { proj({ k: 'arrow', x: hx, y: hy, t: tgt, sp: 1500, arc: 70, dmg: st.dmg, col: B.color }); sfx.arrow(); }
  else if (B.kind === 'fire') { proj({ k: 'fire', x: hx, y: hy, t: tgt, sp: 760, arc: 110, dmg: st.dmg, splash: st.splash, burn: 3 * h.star, col: B.color }); sfx.fire(); }
  else if (B.kind === 'curse') {
    proj({ k: 'curse', x: hx, y: hy, t: tgt, sp: 640, arc: 50, dmg: st.dmg, slow: st.slow, col: B.color }); sfx.curse();
    vspr('vfx_rune', tgt.x, tgt.y, 210, { ground: true, life: 1.1, s0: .4, s1: 1, aspect: 2 / 3, fadeIn: .15 });
  } else if (B.kind === 'chain') {
    let cur = tgt, from = [hx, hy], dmg = st.dmg; const hit = new Set();
    vspr('vfx_bolt', tgt.x, tgt.y + 6, 520, { anchor: 'b', life: .45, s0: 1, s1: 1, aspect: 2 / 3 });
    for (let k = 0; k < st.chain && cur; k++) {
      const cy = cur.y - cur.D.size * .45;
      S.bolts.push({ a: from, b: [cur.x, cy], t: .3, w: k ? 2.2 : 3.4, j: Array.from({ length: 6 }, () => [(Math.random() - .5) * 26, (Math.random() - .5) * 26]) });
      hurt(cur, dmg, 'chain', '#bfeaff'); knock(cur, 4); hit.add(cur);
      vspr('vfx_impact', cur.x, cy, 90, { life: .3, s0: .3, s1: 1, tint: 'b' });
      burst(cur.x, cy, 8, '#9fe6ff', 180, 2, true);
      from = [cur.x, cy]; dmg *= .85;
      let nx = null, nd = 170; for (const f of S.foes) if (!f.dead && !hit.has(f)) { const dd = Math.hypot(f.x - cur.x, f.y - cur.y); if (dd < nd) { nd = dd; nx = f; } }
      cur = nx;
    }
    sfx.zap();
  } else if (B.kind === 'pierce') {
    const hits = [tgt]; let nx = null, nd = 110; for (const f of S.foes) if (!f.dead && f !== tgt && !f.D.fly && Math.abs(f.d - tgt.d) < nd) { nd = Math.abs(f.d - tgt.d); nx = f; } if (nx) hits.push(nx);
    for (const f of hits) { hurt(f, st.dmg, 'melee', '#ffd0c8'); knock(f, 10); vspr('vfx_impact', f.x, f.y - f.D.size * .45, 110, { life: .3, s0: .3, s1: 1.1 }); }
    vspr('vfx_slashb', tgt.x - h.face * 10, ty, 240 + h.star * 22, { flip: h.face, rot: h.face * .35, life: .3, s0: .75, s1: 1.15 }); sfx.slash();
  } else if (B.kind === 'bomb') { proj({ k: 'bomb', x: hx, y: hy, t: tgt, sp: 620, arc: 170, dmg: st.dmg, splash: st.splash, col: '#ffb347' }); sfx.arrow(); }
  else if (B.kind === 'frost') { proj({ k: 'frost', x: hx, y: hy, t: tgt, sp: 820, arc: 40, dmg: st.dmg, slow: Math.min(.7, B.slow + .04 * (h.star - 1)), col: '#9fe8ff' }); sfx.zap(); }
  else if (B.kind === 'poison') { proj({ k: 'poison', x: hx, y: hy, t: tgt, sp: 600, arc: 140, dmg: st.dmg, splash: st.splash, col: '#a6ff4a', star: h.star }); sfx.curse(); }
  else if (B.kind === 'holy') {
    hurt(tgt, st.dmg * (tgt.D.boss ? 2 : 1), 'melee', '#fff3b0'); knock(tgt, 12);
    vspr('vfx_impact', tgt.x, ty, 150, { life: .35, s0: .3, s1: 1.2, tint: 'y' }); ring(tgt.x, tgt.y, 10, 90, '#ffe27a', .35); burst(tgt.x, ty, 14, '#fff3b0', 240, 2.4, true); sfx.slash();
  } else if (B.kind === 'assassin') {
    h.combo = (h.combo || 0) + 1; const crit = h.combo % 3 === 0;
    hurt(tgt, st.dmg * (crit ? 3 : 1), 'melee', crit ? '#ff9af0' : '#e6d0ff'); if (crit) text(tgt.x, ty - 30, 'КРИТ!', '#ff9af0', 22, true);
    vspr('vfx_slashb', tgt.x, ty, crit ? 260 : 190, { flip: -h.face, rot: h.face * .5, life: .25, s0: .7, s1: 1.1 }); burst(tgt.x, ty, crit ? 16 : 8, '#c79bff', 220, 2.2, true); sfx.slash();
  } else if (B.kind === 'dash') {
    const ax = hx, ay = hy, bx = tgt.x, by = tgt.y, L2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    for (const f of S.foes) { if (f.dead) continue; const u = Math.max(0, Math.min(1.25, ((f.x - ax) * (bx - ax) + (f.y - ay) * (by - ay)) / L2)), px = ax + (bx - ax) * u, py = ay + (by - ay) * u; if (Math.hypot(f.x - px, f.y - py) < 70) { hurt(f, st.dmg, 'breath', '#ffd28a'); f.burnT = 2.2; f.burnDps = 5 * h.star; } }
    for (let k = 0; k < 40; k++) { const u = k / 40; S.fx.push({ x: ax + (bx - ax) * u, y: ay + (by - ay) * u, vx: (Math.random() - .5) * 60, vy: -40 - Math.random() * 60, life: .45 + Math.random() * .3, t: 0, r: 6 + Math.random() * 6, c: Math.random() < .5 ? '#ffd060' : '#ff7a1c', add: true, grow: 1.4, delay: u * .18 }); }
    sfx.breath();
  } else if (B.kind === 'quake') {
    const cx = tgt.x, cy = tgt.y;
    for (const f of S.foes) if (!f.dead && !f.D.fly && Math.hypot(f.x - cx, (f.y - cy) * 1.2) < st.splash) { hurt(f, st.dmg * (f === tgt ? 1 : .75), 'melee', '#cfe9e4'); f.stunT = Math.max(f.stunT || 0, f.D.boss ? .3 : .7); knock(f, 6); }
    ring(cx, cy, 20, st.splash, '#9ff0dc', .45); scorch(cx, cy, st.splash * .7); shake(); vspr('vfx_impact', cx, cy - 20, 220, { life: .35, s0: .4, s1: 1.2 }); sfx.slash();
  } else if (B.kind === 'breath') {
    const ang = Math.atan2(ty - hy, tgt.x - hx), dist = Math.hypot(tgt.x - hx, ty - hy);
    for (let k = 0; k < 46; k++) {
      const a = ang + (Math.random() - .5) * .22, sp = dist / .42 * (.75 + Math.random() * .4), q = Math.random();
      S.fx.push({ x: hx, y: hy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: .3 + Math.random() * .16, t: 0, r: 4 + Math.random() * 5, c: q < .3 ? '#fff4b0' : q < .7 ? '#ffb030' : '#ff5a1c', add: true, grow: 3.2, delay: k * .004 });
    }
    const tx = tgt.x, tyy = tgt.y;
    S.later.push({ t: .22, fn: () => {
      for (const f of S.foes) if (!f.dead && Math.hypot(f.x - tx, f.y - tyy) < st.splash) { hurt(f, st.dmg, 'breath', '#ffcf9a'); f.burnT = 2; f.burnDps = 5 * h.star; knock(f, 10); }
      vspr('vfx_boom', tx, tyy - 40, st.splash * 2.6, { life: .45, s0: .3, s1: 1.1 }); ring(tx, tyy, 10, st.splash, '#ff8a3c', .4); scorch(tx, tyy, st.splash * .8);
    } });
    sfx.breath();
  }
}
function proj(o) { o.x0 = o.x; o.y0 = o.y; o.u = 0; o.d0 = Math.max(90, Math.hypot(o.t.x - o.x, o.t.y - o.t.D.size * .45 - o.y)); o.trail = []; S.proj.push(o); }
function knock(f, px) { if (f.D.boss) { f.hitT = .1; return; } f.d = Math.max(-10, f.d - px); f.hitT = .16; }
function vspr(img, x, y, w, o = {}) { S.sprites.push({ img, x, y, w, t: 0, life: .3, s0: .6, s1: 1, flip: 1, rot: 0, ...o }); }
function scorch(x, y, r) { S.decals.push({ x, y, r, t: 0, life: 2.6 }); }
function projHit(p) {
  const f = p.t;
  if (p.k === 'arrow') { hurt(f, p.dmg, 'arrow'); knock(f, 5); burst(p.x, p.y, 7, '#eaffd8', 160, 1.8, true); vspr('vfx_impact', p.x, p.y, 70, { life: .28, s0: .3, s1: 1, tint: 'g' }); }
  else if (p.k === 'fire') {
    for (const o of S.foes) if (!o.dead && Math.hypot(o.x - p.x, o.y - p.y) < p.splash) { hurt(o, o === f ? p.dmg : p.dmg * .7, 'fire', '#ffd0a0'); o.burnT = 2; o.burnDps = p.burn; }
    burst(p.x, p.y, 22, '#ff9a3c', 300, 3.2, true); ring(p.x, p.y + 20, 8, p.splash, '#ffb060', .35);
    vspr('vfx_boom', p.x, p.y, p.splash * 2.7, { life: .42, s0: .25, s1: 1.1 }); scorch(p.x, f.y, p.splash * .7);
    for (const o of S.foes) if (!o.dead && Math.hypot(o.x - p.x, o.y - p.y) < p.splash) knock(o, 8);
  } else if (p.k === 'bomb') {
    for (const o of S.foes) if (!o.dead && !o.D.fly && Math.hypot(o.x - p.x, o.y - p.y) < p.splash) { hurt(o, o === f ? p.dmg : p.dmg * .75, 'fire', '#ffd0a0'); knock(o, 18); }
    burst(p.x, p.y, 18, '#ffb347', 280, 3, true); vspr('vfx_boom', p.x, p.y, p.splash * 2.4, { life: .4, s0: .25, s1: 1.1 }); scorch(p.x, f.y, p.splash * .6); sfx.fire();
  } else if (p.k === 'frost') {
    hurt(f, p.dmg, 'curse', '#d8f6ff'); f.slowT = 2.4; f.slowK = Math.max(f.slowK || 0, p.slow);
    if (!f.D.boss && Math.random() < .14) { f.stunT = 1.1; f.frozen = 1.1; }
    burst(p.x, p.y, 12, '#cff4ff', 180, 2.4, true);
  } else if (p.k === 'poison') {
    S.clouds.push({ x: p.x, y: f.y, r: p.splash, t: 0, life: 3.2, dps: p.dmg * 1.4 }); hurt(f, p.dmg, 'curse', '#d8ffa8'); burst(p.x, p.y, 14, '#a6ff4a', 160, 2.6, true);
  } else if (p.k === 'curse') {
    hurt(f, p.dmg, 'curse', '#b6ffc8'); f.slowT = 2.2; f.slowK = p.slow; f.curseT = 3; burst(p.x, p.y, 14, '#7dff9a', 160, 2.6, true);
    for (let k = 0; k < 5; k++) S.fx.push({ x: p.x + (Math.random() - .5) * 40, y: p.y, vx: (Math.random() - .5) * 20, vy: -90 - Math.random() * 60, life: .7, t: 0, r: 7, c: '#9dffb4', add: true });
  }
}

// ---------- fx ----------
function burst(x, y, n, c, sp, r, add) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (.3 + Math.random() * .7); S.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: .35 + Math.random() * .35, t: 0, r: r * (.6 + Math.random() * .8), c, add, grav: 300 }); } }
function ring(x, y, r0, r1, c, life) { S.rings.push({ x, y, r0, r1, c, life, t: 0 }); }
function slash(x, y, star) { S.rings.push({ x, y, slash: true, a: Math.random() * 3, life: .22, t: 0, r1: 44 + star * 6, c: '#e8f1ff' }); }
function text(x, y, s, c, size, coin) { S.texts.push({ x, y, s: String(s), c, size, t: 0, life: coin ? 1 : .8, vy: coin ? -50 : -70 }); }
function shake() { field.classList.remove('shake'); void field.offsetWidth; field.classList.add('shake'); }

// ---------- update ----------
let last = performance.now();
function frame(now) {
  const rdt = Math.min(.05, (now - last) / 1000); last = now;
  const dt = S && !S.paused && !S.over ? rdt * S.speed : 0;
  requestAnimationFrame(frame);
  try { if (S) { S.t += dt; update(dt); } bg.draw(now / 1000); draw(now / 1000); } catch (e) { console.error(e); }
}
function update(dt) {
  if (!dt) return;
  if (S.phase === 'wave') {
    if (S.spawnQ.length) { S.spawnT -= dt; if (S.spawnT <= 0) { const it = S.spawnQ.shift(); spawn(it); S.spawnT = FOES[it.t].boss ? 2.2 : it.t === 'ogre' ? Math.max(1, S.gap) : S.gap || .6; } }
    else if (S.mode.rule === 'apoc' && S.wave < S.L.waves) { S.gold += 10 + S.wave * 3; S.phase = 'break'; startWave(); }
    else if (!S.foes.some(f => !f.dead)) waveCleared();
  } else if (S.phase === 'break') { S.breakT -= dt; updateNext(); if (S.breakT <= 0) startWave(); }
  // foes
  for (const f of S.foes) {
    if (f.dead) continue;
    f.flash = Math.max(0, f.flash - dt); f.stunT -= dt; if (f.frozen > 0) f.frozen -= dt; f.slowT -= dt; f.curseT -= dt;
    if (f.burnT > 0) { f.burnT -= dt; f.hp -= f.burnDps * dt; S.dmg += f.burnDps * dt; if (Math.random() < dt * 12) S.fx.push({ x: f.x + (Math.random() - .5) * 24, y: f.y - f.D.size * (.2 + Math.random() * .5), vx: 0, vy: -60, life: .4, t: 0, r: 5, c: '#ff8a3c', add: true }); if (f.hp <= 0) { kill(f); continue; } }
    if (f.ghost > 0) f.ghost -= dt;
    if (f.type === 'wraith') { f.phaseT -= dt; if (f.phaseT <= 0) { f.ghost = 1.3; f.phaseT = 3.5 + Math.random() * 2; } }
    if (f.type === 'ghoul' && f.d > 60) { f.leapT -= dt; if (f.leapT <= 0 && f.stunT <= 0) { f.jumpT = .4; f.leapT = 2.5 + Math.random() * 2.5; } }
    if (f.jumpT > 0) f.jumpT -= dt;
    if (f.type === 'ogre' && !f.rage && f.hp < f.max * .4) { f.rage = true; text(f.x, f.y - f.size * .95, 'ЯРОСТЬ!', '#ff6a4a', 20); }
    if (f.D.boss) bossAI(f, dt);
    let sp = f.stunT > 0 ? 0 : f.speed * (f.slowT > 0 ? 1 - f.slowK : 1);
    if (f.rage) sp *= 1.6; if (f.jumpT > 0) sp += 260; if (S.blizT > 0) sp *= .8;
    if (S.ice && !f.D.fly && f.d > S.ice[0] && f.d < S.ice[1]) sp *= 1.5;
    f.d += sp * dt; f.ph += dt * (sp / 18);
    const p = posAt(f.d), dl = Math.hypot(p.dx, p.dy || 0) || 1; f.x = p.x - (p.dy || 0) / dl * f.off * .55; f.y = p.y + 8 + p.dx / dl * f.off * .45; if (Math.abs(p.dx) > .5) f.flip = p.dx < 0 ? -1 : 1;
    if (f.d >= PATH_LEN) {
      f.dead = true;
      if (f.type === 'bat') { const st = Math.min(S.gold, 15); S.gold -= st; text(757, 1330, `−${st} золота`, '#f5cf7a', 26, true); sfx.deny(); renderHud(); continue; }
      const l = (f.D.lives || 1) * (f.elite ? 2 : 1); S.lives = Math.max(0, S.lives - l); S.leaks++;
      sfx.leak(); haptic('heavy'); shake(); text(757, 1330, `−${l}`, '#ff6a5a', 34);
      if (f.D.boss) { S.boss = null; $('#bossbar').classList.remove('show'); bg.boss = 0; }
      renderHud();
      if (S.lives <= 0) return gameOver(false);
    }
  }
  levelMech(dt);
  for (const w of S.warns) { w.t += dt; if (w.kind === 'erupt' && Math.random() < dt * 30 * (w.t / w.life)) S.fx.push({ x: w.x + (Math.random() - .5) * 90, y: w.y + (Math.random() - .5) * 40, vx: (Math.random() - .5) * 20, vy: -60 - Math.random() * 80, life: .6 + Math.random() * .4, t: 0, r: 3 + Math.random() * 3, c: Math.random() < .5 ? '#ffb030' : '#ff6a1c', add: true });
    if (w.t >= w.life) { w.done = true; w.fn(); } } S.warns = S.warns.filter(w => !w.done);
  for (const L of S.pools) { L.t += dt; for (const f of S.foes) if (!f.dead && !f.D.fly && Math.hypot(f.x - L.x, (f.y - L.y) * 2) < L.r * 1.2) { f.burnT = Math.max(f.burnT, .6); f.burnDps = Math.max(f.burnDps, 10 + 2 * S.wave); } } S.pools = S.pools.filter(L => L.t < L.life);
  for (const c of S.clouds) { c.t += dt; for (const f of S.foes) if (!f.dead && !f.D.fly && Math.hypot(f.x - c.x, (f.y - c.y) * 1.3) < c.r) { f.hp -= c.dps * dt; S.dmg += c.dps * dt; f.curseT = Math.max(f.curseT || 0, .3); if (f.hp <= 0) hurt(f, 0, 'curse'); } } S.clouds = S.clouds.filter(c => c.t < c.life);
  for (const m of S.meteors) m.t += dt; S.meteors = S.meteors.filter(m => m.t < m.life);
  for (const k in S.sp) S.sp[k] = Math.max(0, S.sp[k] - dt);
  if (S.blizT > 0) S.blizT -= dt;
  for (const gv of S.graves) gv.flash = Math.max(0, gv.flash - dt);
  for (const l of S.later) { l.t -= dt; if (l.t <= 0) { l.done = true; l.fn(); } } S.later = S.later.filter(l => !l.done);
  for (const f of S.foes) { f.hitT = Math.max(0, f.hitT - dt); f.faceV = f.flip; const sp = f.stunT > 0 ? 0 : f.speed * (f.slowT > 0 ? 1 - f.slowK : 1); const W = ANIM[f.type]?.clips?.walk; f.wf = (f.wf || 0) + dt * (W ? W.fps * (f.D.fly || f.type === 'wraith' || f.type === 'ashqueen' ? 1 : Math.max(.35, sp / f.D.speed)) : 9); }
  for (const c of S.corpses) c.t += dt; S.corpses = S.corpses.filter(c => c.t < c.life);
  for (const v of S.sprites) v.t += dt; S.sprites = S.sprites.filter(v => v.t < v.life);
  for (const d of S.decals) d.t += dt; S.decals = S.decals.filter(d => d.t < d.life);
  S.flashA = Math.max(0, S.flashA - dt * 1.6);
  // heroes
  S.heroes.forEach((h, i) => {
    if (!h) return; h.aura = h.type !== 'paladin' && S.heroes.some((o, j) => o && o.type === 'paladin' && Math.hypot(SLOTS[j][0] - SLOTS[i][0], SLOTS[j][1] - SLOTS[i][1]) < 340); if (h.stunT > 0) { h.stunT -= dt; h.faceV = h.face || 1; return; } h.cd -= dt; if (h.atk >= 0) { h.atk += dt; if (h.atk > 2) h.atk = -1; } h.faceV = h.face || 1; h.spawnA = Math.min(1, (h.spawnA ?? 1) + dt * 3);
    if (h.cd <= 0 && S.drag?.from !== i) { if (heroAttack(h, i)) h.cd = 1 / heroStat(h).rate; else h.cd = .1; }
  });
  // projectiles
  for (const p of S.proj) {
    if (p.t.dead) { p.done = true; continue; }
    const tx = p.t.x, ty = p.t.y - p.t.D.size * .45;
    p.u = Math.min(1, p.u + p.sp * dt / p.d0);
    const nx = p.x0 + (tx - p.x0) * p.u, ny = p.y0 + (ty - p.y0) * p.u - p.arc * 4 * p.u * (1 - p.u);
    p.a = Math.atan2(ny - p.y, nx - p.x); p.x = nx; p.y = ny; p.trail.push([nx, ny]); if (p.trail.length > 9) p.trail.shift();
    if (p.u >= 1) { projHit(p); p.done = true; continue; }
    if (p.k !== 'arrow' && Math.random() < .9) S.fx.push({ x: p.x, y: p.y, vx: (Math.random() - .5) * 40, vy: (Math.random() - .5) * 40 - 20, life: .35, t: 0, r: p.k === 'fire' ? 11 : 8, c: p.k === 'fire' ? (Math.random() < .5 ? '#ffb040' : '#ff5a1c') : p.col, add: true });
  }
  S.proj = S.proj.filter(p => !p.done);
  for (const b of S.bolts) b.t -= dt; S.bolts = S.bolts.filter(b => b.t > 0);
  for (const p of S.fx) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.grav || 0) * dt; p.vx *= .96; } S.fx = S.fx.filter(p => p.t < p.life);
  for (const r of S.rings) r.t += dt; S.rings = S.rings.filter(r => r.t < r.life);
  for (const tx of S.texts) { tx.t += dt; tx.y += tx.vy * dt; } S.texts = S.texts.filter(t => t.t < t.life);
  S.foes = S.foes.filter(f => !f.dead);
  if (S.mergeFx.length) S.mergeFx = S.mergeFx.filter(m => (m.t += dt) < m.life);
  renderHudGold();
}
// ---------- bosses ----------
function bossAI(f, dt) {
  f.abT -= dt; if (f.d < 80) return;
  if (f.type === 'colossus' && f.abT <= 0) {
    f.abT = 7; f.stomp = (f.stomp || 0) + 1;
    ring(f.x, f.y, 20, 270, '#ffd27a', .6); shake(); text(f.x, f.y - f.size * .9, 'ТОПОТ!', '#ffd27a', 24); sfx.boss();
    S.heroes.forEach((h, i) => { if (h && Math.hypot(SLOTS[i][0] - f.x, (SLOTS[i][1] - f.y) * 1.15) < 270) h.stunT = 1.6; });
    if (f.stomp % 2 === 0) for (let k = 0; k < 2; k++) spawn({ t: 'skeleton', d: Math.max(0, f.d - 50 - k * 35) });
  }
  if (f.type === 'ashqueen') {
    if (!f.half && f.hp < f.max * .5) { f.half = 1; f.speed *= 1.25; say('queen', 'Вставайте, мои слуги!'); for (let k = 0; k < 4; k++) spawn({ t: 'ghoul', d: Math.max(0, f.d - 40 - k * 40) }); }
    if (f.abT <= 0) {
      f.abT = f.half ? 4.5 : 6.5;
      const hs = S.heroes.map((h, i) => h ? i : -1).filter(i => i >= 0); if (!hs.length) return;
      const i = hs[(Math.random() * hs.length) | 0], [x, y] = SLOTS[i];
      S.warns.push({ x, y, r: 70, t: 0, life: 1, col: '#ff5a1c', fn: () => { if (S.heroes[i]) S.heroes[i].stunT = 2.5; vspr('vfx_boom', x, y - 50, 220, { life: .45, s0: .3, s1: 1.1 }); scorch(x, y, 60); sfx.fire(); } });
    }
  }
}
// ---------- level twists ----------
function levelMech(dt) {
  const M = S.L.mech; if (S.phase !== 'wave') return;
  if (M === 'graves' && S.spawnQ.length) { S.graveCD -= dt; if (S.graveCD <= 0) { S.graveCD = 11; for (const gv of S.graves) { for (let k = 0; k < 1; k++) spawn({ t: 'skeleton', d: gv.d + k * 30 }); gv.flash = 1.4; burst(gv.x, gv.y - 40, 18, '#7dff9a', 180, 2.6, true); } } }
  if (M === 'blizzard') { S.blizCD -= dt; if (S.blizCD <= 0) { S.blizT = 7; S.blizCD = 24; banner('МЕТЕЛЬ', 'Герои бьют медленнее, враги вязнут в снегу'); } }
  if (M === 'eruption') { S.eruptCD -= dt; if (S.eruptCD <= 0) { S.eruptCD = 12 + Math.random() * 6; const p = posAt(PATH_LEN * (.15 + Math.random() * .75)); S.warns.push({ x: p.x, y: p.y + RY, r: 130, t: 0, life: 1.6, col: '#ff5a1c', kind: 'erupt', seed: Math.random() * 100, fn: () => eruption(p.x, p.y) }); } }
}
function eruption(x, y) {
  for (const f of S.foes) if (!f.dead && Math.hypot(f.x - x, (f.y - y) * 1.15) < 130) { hurt(f, (140 + 30 * S.wave) * S.L.hp, 'fire', '#ffb070'); f.burnT = 2.5; f.burnDps = 8 + S.wave; }
  S.heroes.forEach((h, i) => { if (h && Math.hypot(SLOTS[i][0] - x, (SLOTS[i][1] - y) * 1.15) < 150) h.stunT = 2; });
  S.pools.push({ x, y, r: 64, t: 0, life: 5.5, seed: Math.random() * 100 });       // molten pool stays on the road and burns whoever walks through
  for (let k = 0; k < 46; k++) { const a = -Math.PI / 2 + (Math.random() - .5) * .7, v = 420 + Math.random() * 520;     // lava fountain falling back down
    S.fx.push({ x: x + (Math.random() - .5) * 26, y, vx: Math.cos(a) * v * .55, vy: Math.sin(a) * v, life: .9 + Math.random() * .5, t: 0, r: 7 + Math.random() * 8, c: Math.random() < .35 ? '#ffe070' : Math.random() < .6 ? '#ff9a26' : '#e2420e', grav: 1100, shrink: true }); }
  for (let k = 0; k < 18; k++) S.fx.push({ x: x + (Math.random() - .5) * 60, y: y - 10 - Math.random() * 40, vx: (Math.random() - .5) * 40, vy: -50 - Math.random() * 60, life: 1.6 + Math.random() * .8, t: 0, r: 14 + Math.random() * 12, c: 'rgba(70,56,52,.28)', grow: 2.2, smoke: true });
  shake(); sfx.fire();
}
function drawCracks(w, k, t) {                                     // telegraph: the road cracks open and glows before the lava bursts out
  g.save(); g.translate(w.x, w.y); g.scale(1, .62); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
  const gl = g.createRadialGradient(0, 0, 0, 0, 0, 120 * (.4 + .6 * k)); gl.addColorStop(0, `rgba(255,140,40,${.55 * k})`); gl.addColorStop(1, 'rgba(255,60,10,0)');
  g.fillStyle = gl; g.beginPath(); g.arc(0, 0, 120 * (.4 + .6 * k), 0, 6.283); g.fill();
  let sd = w.seed; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  for (let r = 0; r < 9; r++) {
    const a0 = r / 9 * 6.283 + rnd() * .5, L = (34 + rnd() * 40) * Math.min(1, k * 1.3); let px = 0, py = 0;
    const pts = [[0, 0]]; for (let s2 = 1; s2 <= 4; s2++) { const d = L * s2 / 4, a = a0 + (rnd() - .5) * .35; px = Math.cos(a) * d; py = Math.sin(a) * d; pts.push([px, py]); }
    g.globalCompositeOperation = 'source-over'; g.lineWidth = 6; g.strokeStyle = `rgba(28,10,4,${.75 * Math.min(1, k * 2)})`; g.beginPath(); pts.forEach(([x, y], q) => q ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.globalCompositeOperation = 'lighter';
    for (const [lw, col] of [[7, `rgba(255,80,16,${.18 + .25 * k})`], [2.4, `rgba(255,150,50,${.45 + .4 * k})`], [1, `rgba(255,225,150,${.3 + .5 * k})`]]) {
      g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); pts.forEach(([x, y], q) => q ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
  }
  g.restore();
}
// ---------- spells ----------
const SPELLS = { meteor: { cd: 35, lvl: 1, icon: '☄️', name: 'Метеор' }, freeze: { cd: 50, lvl: 3, icon: '❄️', name: 'Заморозка' } };
const spellCd = k => SPELLS[k].cd * (1 - .1 * (S?.M?.magic || 0));
function renderSpells() {
  const box = $('#spells'); if (!box) return;
  if (!S) { box.innerHTML = ''; return; }
  const ks = S.mode.rule === 'hard' ? [] : Object.keys(SPELLS).filter(k => S.li >= SPELLS[k].lvl);
  if (box.dataset.ks !== ks.join()) {
    box.dataset.ks = ks.join();
    box.innerHTML = ks.map(k => `<button class="sp" data-k="${k}" aria-label="${SPELLS[k].name}"><img src="/art/ui/i_${k}.webp?v=${AV}" alt=""><b></b></button>`).join('');
    box.querySelectorAll('.sp').forEach(b => b.onclick = () => castSpell(b.dataset.k));
  }
  box.querySelectorAll('.sp').forEach(b => { const k = b.dataset.k, r = S.sp[k]; b.style.setProperty('--p', (r / spellCd(k) * 100).toFixed(1) + '%'); b.classList.toggle('cd', r > 0); b.classList.toggle('aim', S.aim === k); b.querySelector('b').textContent = r > 0 ? Math.ceil(r) : ''; });
}
function castSpell(k) {
  sfx.unlock(); if (!S || S.over) return;
  if (S.sp[k] > 0) { toast(`${SPELLS[k].name} будет готов через ${Math.ceil(S.sp[k])} с`); sfx.deny(); return; }
  S.spells = (S.spells || 0) + 1;
  if (k === 'meteor') { S.aim = S.aim === 'meteor' ? null : 'meteor'; if (S.aim) toast('Нажми на дорогу — туда упадёт метеор'); sfx.click(); }
  if (k === 'freeze') {
    S.sp.freeze = spellCd('freeze');
    for (const f of S.foes) if (!f.dead) { f.stunT = f.D.boss ? 1.5 : 3; f.frozen = f.stunT; }
    S.rings.push({ x: 512, y: 760, r0: 30, r1: 900, c: '#bff0ff', life: .7, t: 0 }); sfx.zap(); haptic('medium'); toast('Заморозка! Враги стоят 3 секунды');
  }
  renderSpells();
}
function castMeteor(x, y) {
  S.aim = null; S.sp.meteor = spellCd('meteor'); S.meteors.push({ x, y, t: 0, life: .7 });
  S.later.push({ t: .7, fn: () => {
    for (const f of S.foes) if (!f.dead && Math.hypot(f.x - x, (f.y - y) * 1.15) < 150) { hurt(f, (100 + 35 * S.wave) * S.L.hp, 'fire', '#ffb070'); f.burnT = 3; f.burnDps = 6 + S.wave; knock(f, 25); }
    vspr('vfx_boom', x, y - 40, 360, { life: .55, s0: .3, s1: 1.15 }); scorch(x, y, 130); ring(x, y, 10, 160, '#ffb060', .5); shake(); sfx.fire(); haptic('heavy');
  } });
  renderSpells();
}
setInterval(() => S && renderSpells(), 250);
function waveCleared() {
  const bonus = 15 + S.wave * 4; S.gold += bonus; text(512, 700, `+${bonus} за волну`, '#f5cf7a', 26, true);
  if (S.wave >= S.L.waves) return gameOver(true);
  S.phase = 'break'; S.breakT = AUTO ? 1.2 : 6; if (AUTO) S.gold += 5; renderHud(); updateNext();
  const best = LS.get('rb_best', 0); if (S.wave > best) LS.set('rb_best', S.wave);
}

// ---------- draw ----------
// sprites are pre-resampled to the exact on-screen size (Safari/Telegram downscale with jaggies otherwise)
const SC = new Map();
// v: '' normal, 'w'/'g'/'h' flat tints; oc: outline style ('hero' | 'foe')
function scaled(key, v, hDev, oc = '') {
  const src = IMG[key]; if (!src) return null;
  const H = Math.max(16, Math.min(src.height, Math.round(hDev / 10) * 10)), id = key + v + oc + H;
  let c = SC.get(id); if (c) return c;
  let cur = src, ch = src.height, cw = src.width;
  while (ch / 2 > H) { const t = document.createElement('canvas'); ch = Math.round(ch / 2); cw = Math.round(cw / 2); t.width = cw; t.height = ch; const x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, cw, ch); cur = t; }
  const W = Math.round(H * src.width / src.height), pad = Math.max(3, Math.round(H * .03));
  const base = document.createElement('canvas'); base.width = W; base.height = H;
  const bx = base.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(cur, 0, 0, W, H);
  c = document.createElement('canvas'); c.width = W + pad * 2; c.height = H + pad * 2; c.core = H; c.pad = pad;
  const x = c.getContext('2d');
  if (oc && !v) {
    const sil = document.createElement('canvas'); sil.width = W; sil.height = H; const sx = sil.getContext('2d');
    sx.drawImage(base, 0, 0); sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = oc === 'hero' ? '#0b0806' : '#1c0303'; sx.fillRect(0, 0, W, H);
    x.save(); if (oc === 'foe') { x.shadowColor = 'rgba(255,40,24,.55)'; x.shadowBlur = pad * .7; }
    const r = Math.max(1.2, pad * (oc === 'hero' ? .42 : .55));
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; x.drawImage(sil, pad + Math.cos(a) * r, pad + Math.sin(a) * r); }
    x.restore();
  }
  x.drawImage(base, pad, pad);
  if (v) { x.globalCompositeOperation = 'source-in'; x.fillStyle = v === 'w' ? '#ffffff' : v === 'g' ? '#5fffa0' : v === 'k' ? '#000000' : v === 'b' ? '#a8ecff' : v === 'r' ? '#ff3a24' : v === 'y' ? '#ffd23a' : (HEROES[key.split('@')[0]]?.color || '#fff'); x.fillRect(0, 0, c.width, c.height); }
  if (SC.size > 500) SC.clear();
  SC.set(id, c); return c;
}
// Sprite drawn in horizontal strips: lean tilts the body from the feet, bend sways the top (cape/robe/wings).
function drawRig(key, x, y, h, o = {}) {
  const img = scaled(key, o.v || '', h * F.s * DPR, o.oc || ''); if (!img) return;
  const k = h / img.core, Wd = img.width * k, Hd = img.height * k, pad = img.pad * k;
  const face = o.face ?? 1, lean = o.lean || 0, bend = o.bend || 0;
  g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); g.scale(face * (o.sx ?? 1), o.sy ?? 1); g.globalAlpha *= (o.alpha ?? 1);
  const top = -Hd + pad;
  if (Math.abs(lean) + Math.abs(bend) < .002) g.drawImage(img, -Wd / 2, top, Wd, Hd);
  else {
    const N = 14, sh = img.height / N, dh = Hd / N, ov = o.v || (o.alpha ?? 1) < 1 || g.globalAlpha < 1 ? 0 : 1.5 / (F.s * DPR);
    for (let j = 0; j < N; j++) {
      const yy = top + j * dh, f = Math.max(0, Math.min(1.1, -(yy + dh / 2) / h)), off = (lean * f + bend * f * f) * h;
      g.drawImage(img, 0, j * sh, img.width, Math.min(sh + 1, img.height - j * sh), -Wd / 2 + off, yy, Wd, dh + ov);
    }
  }
  g.restore();
}
// frame-animated unit: h = body height; sheet cell is taller (raised weapons) and fliers are anchored at the body centre
function drawUnit(type, key, x, y, h, o) {
  const A = ANIM[type]; if (!A || !IMG[key]) return drawRig(type, x, y, h, o);
  const hc = h * A.k; drawRig(key, x, y + A.by * hc, hc, o);
}
const CLIP_FPS = 25;
function heroFrame(h, t) {
  const A = ANIM[h.type];
  if (A?.clips) {
    const a = h.atk ?? -1, C = A.clips;
    if (h.type !== 'dragon' && a >= 0 && a < C.attack.n / (h.afps || C.attack.fps)) return `${h.type}:attack@${Math.min(C.attack.n - 1, Math.floor(a * (h.afps || C.attack.fps)))}`;
    return `${h.type}:idle@${Math.floor(t * 12 + (h.ph || 0) * 7) % C.idle.n}`;
  }
  return `${h.type}@${heroFrame4(h, t)}`;
}
function heroFrame4(h, t) {
  const W = WIND[HEROES[h.type].kind], a = h.atk ?? -1;
  if (h.type === 'dragon') { if (a >= 0 && a < W) return 1; if (a >= W && a < W + .22) return 2; return [0, 1, 3, 1][Math.floor(t * 7 + (h.ph || 0)) % 4]; }
  if (a < 0) return 0; if (a < W) return 1; if (a < W + .16) return 2; if (a < W + .36) return 3; return 0;
}
function foeFrame(f) { const W = ANIM[f.type]?.clips?.walk; return W ? `${f.type}:walk@${Math.floor(f.wf || 0) % W.n}` : `${f.type}@${Math.floor(f.wf || 0) % 4}`; }
function drawSprite(key, x, y, h, flip = 1, alpha = 1, rot = 0, sq = 1, v = '') { drawRig(key, x, y, h, { face: flip, alpha, rot, sy: sq, v }); }
const heroH = h => (h.type === 'dragon' ? 128 : h.type === 'phoenix' ? 126 : h.type === 'golem' ? 138 : 134) + h.star * 5;
function draw(t) {
  g.setTransform(DPR * F.s, 0, 0, DPR * F.s, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.clearRect(0, 0, MAP.w, MAP.h);
  if (!bg.ok && IMG.map) g.drawImage(IMG.map, 0, 0, MAP.w, MAP.h);
  if (!S) return;
  // ground decals: scorch marks + rune circles
  for (const d of S.decals) { const k = d.t / d.life; const gr = g.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r); gr.addColorStop(0, `rgba(10,4,2,${.55 * (1 - k)})`); gr.addColorStop(.7, `rgba(30,10,4,${.3 * (1 - k)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(d.x, d.y); g.scale(1, .45); g.translate(-d.x, -d.y); g.fillStyle = gr; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.283); g.fill(); g.restore(); }
  drawVfx(true);
  drawRoadFx(t);
  for (const c of S.clouds) { const k = c.t / c.life, a = (k < .15 ? k / .15 : 1 - Math.max(0, (k - .6) / .4)) * .5; for (let j = 0; j < 5; j++) { const ox = Math.cos(j * 1.3 + t * .8) * c.r * .35, oy = Math.sin(j * 1.9 + t) * c.r * .18, r = c.r * (.55 + .1 * Math.sin(t * 2 + j)); const gr = g.createRadialGradient(c.x + ox, c.y + oy, 0, c.x + ox, c.y + oy, r); gr.addColorStop(0, `rgba(170,255,90,${a})`); gr.addColorStop(1, 'rgba(90,160,40,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(c.x + ox, c.y + oy, r, r * .55, 0, 0, 6.283); g.fill(); } }
  for (const gv of S.graves) { const im = gv.flash > 0 ? IMG.grave_open : IMG.grave; if (!im) continue; const h = 96, w = h * im.width / im.height; if (gv.flash > 0) { g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(gv.x, gv.y - 40, 4, gv.x, gv.y - 40, 90); gr.addColorStop(0, `rgba(125,255,154,${.5 * gv.flash})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(gv.x, gv.y - 40, 90, 0, 6.283); g.fill(); g.restore(); } g.drawImage(im, gv.x - w / 2, gv.y - h, w, h); }
  for (const w of S.warns) { const k = w.t / w.life; if (w.kind === 'erupt') { drawCracks(w, k, t); continue; } g.save(); g.globalAlpha = .25 + .35 * k; g.fillStyle = w.col; g.beginPath(); g.ellipse(w.x, w.y, w.r * (.4 + .6 * k), w.r * (.4 + .6 * k) / 1.6, 0, 0, 6.283); g.fill(); g.globalAlpha = .9; g.strokeStyle = w.col; g.lineWidth = 4; g.beginPath(); g.ellipse(w.x, w.y, w.r, w.r / 1.6, 0, 0, 6.283); g.stroke(); g.restore(); }
  // pick-target slot
  if (S.pick >= 0 && !S.heroes[S.pick]) { const [x, y] = SLOTS[S.pick]; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .6 + .15 * Math.sin(t * 2.5); g.strokeStyle = '#ffe08a'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y, 56, 29, 0, 0, 6.283); g.stroke(); g.restore(); }
  // slots
  const dragging = S.drag?.moved ? S.heroes[S.drag.from] : null;
  SLOTS.forEach(([x, y], i) => {
    const h = S.heroes[i];
    if (!h) {
      g.save(); g.globalAlpha = .35 + .2 * Math.sin(t * 2 + i); g.strokeStyle = '#f5cf7a'; g.lineWidth = 2; g.setLineDash([6, 8]);
      g.beginPath(); g.ellipse(x, y, 50, 26, 0, 0, 6.283); g.stroke(); g.restore();
    }
    if (dragging && h && i !== S.drag.from && h.type === dragging.type && h.star === dragging.star && h.star < MAX_STAR) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55 + .15 * Math.sin(t * 2.5); g.fillStyle = '#f5cf7a';
      g.beginPath(); g.ellipse(x, y, 60, 32, 0, 0, 6.283); g.fill(); g.restore();
    }
  });
  if (S.bd) SLOTS.forEach(([x, y], i) => { const h = S.heroes[i], ok = !h || (h.type === S.bd.type && h.star === 1); if (!ok) return; const on = S.bd.slot === i;
    g.save(); const c = h ? '255,211,106' : '157,255,122', pu = .5 + .5 * Math.sin(t * 5); g.fillStyle = `rgba(${c},${on ? .38 : .14 + .08 * pu})`; g.strokeStyle = `rgba(${c},${on ? 1 : .7})`; g.lineWidth = on ? 6 : 4; g.beginPath(); g.ellipse(x, y, on ? 64 : 54, on ? 33 : 28, 0, 0, 6.283); g.fill(); g.stroke(); g.restore(); });
  // range of selected
  if (S.sel >= 0 && S.heroes[S.sel]) {
    const [x, y] = SLOTS[S.sel], r = heroStat(S.heroes[S.sel]).range;
    g.save(); g.fillStyle = 'rgba(245,207,122,.08)'; g.strokeStyle = 'rgba(245,207,122,.7)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y, r, r / 1.15, 0, 0, 6.283); g.fill(); g.stroke(); g.restore();
  }
  // shadows + sorted actors
  const actors = [];
  S.heroes.forEach((h, i) => h && actors.push({ y: SLOTS[i][1], h, i }));
  for (const f of S.foes) actors.push({ y: f.y, f });
  for (const c of S.corpses) actors.push({ y: c.y - 1, c });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.h ? drawHero(a.h, a.i, t) : a.f ? drawFoe(a.f, t) : drawCorpse(a.c);
  // projectiles
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const p of S.proj) {
    if (p.k === 'arrow') {
      if (p.trail.length > 1) { const [ax, ay] = p.trail[0]; const gr = g.createLinearGradient(ax, ay, p.x, p.y); gr.addColorStop(0, 'rgba(180,255,150,0)'); gr.addColorStop(1, 'rgba(220,255,200,.9)'); g.strokeStyle = gr; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); for (const q of p.trail) g.lineTo(q[0], q[1]); g.stroke(); }
      g.save(); g.translate(p.x, p.y); g.rotate(p.a || 0); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#5a3a1c'; g.lineWidth = 4; g.beginPath(); g.moveTo(-34, 0); g.lineTo(4, 0); g.stroke();
      g.fillStyle = '#e8f0ff'; g.beginPath(); g.moveTo(14, 0); g.lineTo(2, -6); g.lineTo(2, 6); g.fill(); g.fillStyle = '#9dff7a'; g.fillRect(-36, -5, 9, 3); g.fillRect(-36, 2, 9, 3); g.restore();
    } else {
      if (p.k === 'bomb') { g.save(); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#2a2a30'; g.beginPath(); g.arc(p.x, p.y, 13, 0, 6.283); g.fill(); g.fillStyle = '#ffd060'; g.beginPath(); g.arc(p.x + 7, p.y - 11, 4 + Math.random() * 2, 0, 6.283); g.fill(); g.restore(); continue; }
      const r = p.k === 'fire' ? 20 : 14, gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.4); gr.addColorStop(0, '#fff'); gr.addColorStop(.3, p.k === 'fire' ? '#ffd060' : p.k === 'curse' ? '#c8ffd4' : p.col); gr.addColorStop(.55, p.col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r * 2.4, 0, 6.283); g.fill();
    }
  }
  // bolts
  for (const b of S.bolts) {
    const k = b.t / .3; g.strokeStyle = `rgba(170,230,255,${k})`; g.lineWidth = b.w * 2; g.shadowColor = '#7fd8ff'; g.shadowBlur = 18;
    g.beginPath(); g.moveTo(b.a[0], b.a[1]); const n = 7;
    for (let i = 1; i < n; i++) { const q = i / n; g.lineTo(b.a[0] + (b.b[0] - b.a[0]) * q + b.j[i - 1][0], b.a[1] + (b.b[1] - b.a[1]) * q + b.j[i - 1][1]); }
    g.lineTo(b.b[0], b.b[1]); g.stroke(); g.lineWidth = b.w * .7; g.strokeStyle = `rgba(255,255,255,${k})`; g.stroke();
  }
  g.shadowBlur = 0;
  // particles
  for (const p of S.fx) {
    const k = p.t / p.life, r = p.r * (p.grow ? 1 + k * p.grow : 1 - k * .6);
    g.globalCompositeOperation = p.add ? 'lighter' : 'source-over'; g.globalAlpha = 1 - k; g.fillStyle = p.c;
    g.beginPath(); g.arc(p.x, p.y, r, 0, 6.283); g.fill();
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'lighter';
  for (const r of S.rings) {
    const k = r.t / r.life;
    if (r.slash) { g.save(); g.translate(r.x, r.y); g.rotate(r.a); g.strokeStyle = r.c; g.globalAlpha = 1 - k; g.lineWidth = 7 * (1 - k) + 1; g.shadowColor = '#9fc8ff'; g.shadowBlur = 16; g.beginPath(); g.arc(0, 0, r.r1, -1.2 + k * 1.6, .2 + k * 1.6); g.stroke(); g.restore(); continue; }
    const rr = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - k, 3)); g.globalAlpha = 1 - k; g.strokeStyle = r.c; g.lineWidth = 6 * (1 - k) + 1;
    g.beginPath(); g.ellipse(r.x, r.y, rr, rr / 1.6, 0, 0, 6.283); g.stroke();
  }
  drawVfx(false);
  // merge flashes
  for (const m of S.mergeFx) {
    const k = m.t / m.life; g.globalAlpha = 1 - k;
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + k; const gr = g.createLinearGradient(m.x, m.y, m.x + Math.cos(a) * 160, m.y + Math.sin(a) * 160); gr.addColorStop(0, 'rgba(255,220,140,.9)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x + Math.cos(a - .06) * 170, m.y + Math.sin(a - .06) * 170); g.lineTo(m.x + Math.cos(a + .06) * 170, m.y + Math.sin(a + .06) * 170); g.fill(); }
  }
  g.restore();
  for (const m of S.meteors) { const k = m.t / m.life, x = m.x + 260 * (1 - k), y = m.y - 700 * (1 - k); g.save(); g.globalCompositeOperation = 'lighter'; for (let j = 0; j < 6; j++) { const q = j / 6, r = 34 * (1 - q * .7); const gr = g.createRadialGradient(x + 260 * q * .12, y - 700 * q * .12, 0, x + 260 * q * .12, y - 700 * q * .12, r); gr.addColorStop(0, j ? 'rgba(255,170,60,.5)' : '#fff'); gr.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x + 260 * q * .12, y - 700 * q * .12, r, 0, 6.283); g.fill(); } g.restore(); g.save(); g.globalAlpha = .5 * k; g.strokeStyle = '#ff7a3c'; g.lineWidth = 4; g.beginPath(); g.ellipse(m.x, m.y, 150, 94, 0, 0, 6.283); g.stroke(); g.restore(); }
  if (S.aim === 'meteor') { g.save(); g.fillStyle = 'rgba(255,120,40,.08)'; g.fillRect(0, 0, MAP.w, MAP.h); g.restore(); }
  drawWeather(t);
  // texts
  for (const tx of S.texts) {
    const k = tx.t / tx.life, sc = k < .15 ? .6 + k / .15 * .6 : 1.2 - (k - .15) * .25;
    g.save(); g.globalAlpha = k > .7 ? (1 - k) / .3 : 1; g.translate(tx.x, tx.y); g.scale(sc, sc);
    g.font = `700 ${Math.round(tx.size * 1.7)}px Oswald, sans-serif`; g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(tx.s, 0, 0); g.fillStyle = tx.c; g.fillText(tx.s, 0, 0); g.restore();
  }
  // dragged hero
  if (S.drag?.moved) { const h = S.heroes[S.drag.from]; drawUnit(h.type, heroFrame({ ...h, atk: -1 }, 0), S.drag.x, S.drag.y + 70, heroH(h), { alpha: .9, oc: '' }); }
}
const easeOut = k => 1 - (1 - k) * (1 - k);
function heroPose(h, i, t) {
  const B = HEROES[h.type], W = WIND[B.kind], P = { lean: 0, bend: .022 * Math.sin(t * 1.7 + i * 1.3), sx: 1, sy: 1 + .022 * Math.sin(t * 2.4 + i), dx: 0, dy: 0, charge: 0 };
  P.bend = .012 * Math.sin(t * 1.7 + i * 1.3); P.sy = 1 + .012 * Math.sin(t * 2.4 + i);
  if (h.type === 'dragon') { P.dy = Math.sin(t * 3 + i) * 9 - 70; P.sy = 1; P.bend = 0; }
  if (B.fly) { P.dy = Math.sin(t * 3 + i) * 8 - 42; P.sy = 1 + .03 * Math.sin(t * 6 + i); }
  const a = h.atk ?? -1;
  if (ANIM[h.type]?.clips) return { lean: 0, bend: 0, sx: 1, sy: 1, dx: 0, dy: h.type === 'dragon' ? -40 + Math.sin(t * 2.6 + i) * 6 : 0, charge: 0 };
  if (a >= 0) {
    if (a < W) { const k = a / W; P.lean = -.03 * easeOut(k); P.charge = k; }
    else {
      const k = Math.min(1, (a - W) / .34), e = (1 - k) * (1 - k);
      P.lean = .05 * e;
      if (B.kind === 'melee') { const dist = Math.min(56, Math.abs((h.tx ?? 0) - SLOTS[i][0]) * .4 + 20), j = Math.sin(Math.PI * Math.min(1, (a - W) / .3)); P.dx = (h.face || 1) * dist * j; P.dy -= 22 * j; }
      if (h.type === 'dragon') P.dy -= 20 * e;
    }
  }
  return P;
}
function drawHero(h, i, t) {
  const [x, y] = SLOTS[i], B = HEROES[h.type];
  if (S.drag?.moved && S.drag.from === i) return;
  const hgt = heroH(h), sa = h.spawnA ?? 1, P = heroPose(h, i, t), face = h.faceV ?? 1;
  // glowing base: makes the unit pop off the painted map
  g.save(); g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(x + P.dx, y + 2, 32 * (1 + P.dy / 300), 11, 0, 0, 6.283); g.fill(); g.restore();
  const yy = y + 4 + P.dy - (1 - sa) * 40, hh = hgt * (sa < 1 ? .6 + sa * .4 : 1);
  const fr = heroFrame(h, t);
  drawUnit(h.type, fr, x + P.dx, yy, hh, { face, lean: P.lean, bend: P.bend, sx: P.sx, sy: P.sy, alpha: sa, oc: '' });
  if (!ANIM[h.type]?.clips && (P.charge > 0 || (h.atk >= 0 && h.atk < WIND[B.kind] + .12))) {
    const k = Math.min(1, (h.atk || 0) / WIND[B.kind]), hit = h.atk > WIND[B.kind];
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = hit ? Math.max(0, 1 - (h.atk - WIND[B.kind]) / .2) * .14 : k * .12;
    drawUnit(h.type, fr, x + P.dx, yy, hh, { face, lean: P.lean, bend: P.bend, sx: P.sx, sy: P.sy, v: 'h' }); g.restore();
    if (!hit && B.kind !== 'melee' && B.kind !== 'arrow') {
      const [hx, hy] = handPos(h, i), r = 8 + 22 * k, o = g.createRadialGradient(hx, hy, 0, hx, hy, r * 2);
      o.addColorStop(0, '#fff'); o.addColorStop(.35, B.color); o.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = o; g.beginPath(); g.arc(hx, hy, r * 2, 0, 6.283); g.fill(); g.restore();
    }
  }
  if (S.blizT > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .22 * Math.min(1, S.blizT); drawUnit(h.type, fr, x + P.dx, yy, hh, { face, v: 'b' }); g.restore(); }
  if (h.stunT > 0) { g.save(); g.globalAlpha = .4; drawUnit(h.type, heroFrame(h, t), x + P.dx, yy, hh, { face, v: 'k' }); g.restore(); g.save(); g.fillStyle = '#ffe27a'; for (let k = 0; k < 3; k++) { const a = t * 5 + k * 2.1; g.beginPath(); g.arc(x + Math.cos(a) * 26, y - hh - 4 + Math.sin(a) * 7, 6, 0, 6.283); g.fill(); } g.restore(); }
  // stars + squad level badge
  drawBadge(h, x, y + 22, B);
}
// star pill under a hero: gold star icons, plus a ▲N chip for the in-battle «Усилить вид» level
function drawBadge(h, x, y, B) {
  const n = h.star, sz = 26, gap = 19, L = S.lvl[h.type], w = (n - 1) * gap + sz + 12 + (L ? 38 : 0), x0 = x - w / 2;
  g.save();
  g.fillStyle = 'rgba(12,9,16,.82)'; g.strokeStyle = n >= 4 ? '#ffd36a' : n >= 2 ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.18)'; g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(x0, y - 16, w, 32, 16); g.fill(); g.stroke();
  let cx = x0 + 7 + sz / 2;
  if (L) { g.fillStyle = B.color; g.beginPath(); g.roundRect(x0 + 4, y - 14, 34, 28, 14); g.fill(); g.fillStyle = '#10080a'; g.font = '800 19px Rubik, Inter, sans-serif'; g.textAlign = 'center'; g.fillText('▲' + L, x0 + 21, y + 7); cx += 40; }
  const st = IMG.star;
  for (let k = 0; k < n; k++) { if (st) g.drawImage(st, cx - sz / 2 + k * gap, y - sz / 2, sz, sz); }
  g.restore();
}
function drawFoe(f, t) {
  const D = f.D, h = f.size || D.size, bob = f.jumpT > 0 ? Math.sin(Math.PI * (1 - f.jumpT / .4)) * 46 : 0, fly = D.fly ? 60 + Math.sin(t * 3 + f.ph) * 6 : f.type === 'wraith' ? 14 + Math.sin(t * 2 + f.ph) * 6 : 0;
  if (f.elite) { g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(f.x, f.y, 4, f.x, f.y, h * .5); gr.addColorStop(0, 'rgba(255,210,60,.55)'); gr.addColorStop(1, 'rgba(255,210,60,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(f.x, f.y, h * .5, h * .2, 0, 0, 6.283); g.fill(); g.restore(); }
  g.save(); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(f.x, f.y + 2, h * .28, h * .09, 0, 0, 6.283); g.fill(); g.restore();
  const yy = f.y - bob - fly, hk = f.hitT / .16;
  const o = { face: f.faceV, oc: '', lean: -hk * .14, sx: 1 + hk * .05, sy: 1 - hk * .06 }, fr = foeFrame(f);
  if (f.type === 'wraith') o.alpha = f.ghost > 0 ? .3 : .85 + .1 * Math.sin(t * 2 + f.ph);
  if (D.boss) o.lean = -hk * .05;
  drawUnit(f.type, fr, f.x, yy, h, o);
  if (f.slowT > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .35; drawUnit(f.type, fr, f.x, yy, h, { ...o, oc: '', v: 'g', alpha: 1 }); g.restore(); }
  if (f.flash > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = f.flash / .12 * .16; drawUnit(f.type, fr, f.x, yy, h, { ...o, oc: '', v: 'w', alpha: 1 }); g.restore(); }
  if (f.frozen > 0 && f.stunT > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .45; drawUnit(f.type, fr, f.x, yy, h, { ...o, v: 'b', alpha: 1 }); g.restore(); }
  if (f.rage) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .22 + .08 * Math.sin(t * 4); drawUnit(f.type, fr, f.x, yy, h, { ...o, v: 'r', alpha: 1 }); g.restore(); }
  if (f.elite) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .16; drawUnit(f.type, fr, f.x, yy, h, { ...o, v: 'y', alpha: 1 }); g.restore(); }
  if (f.burnT > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .14; drawUnit(f.type, fr, f.x, yy, h, { ...o, oc: '', v: 'w', alpha: 1 }); g.restore(); }
  if (f.stunT > 0) { g.save(); g.fillStyle = '#ffe27a'; for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; g.beginPath(); g.arc(f.x + Math.cos(a) * 18, yy - h - 6 + Math.sin(a) * 5, 4, 0, 6.283); g.fill(); } g.restore(); }
  if (D.boss) {                                                     // boss: a bigger bar right above its head, same style as the mobs
    const w = 150, x0 = f.x - w / 2, y0 = yy - h * .92 - 14, k = Math.max(0, f.hp / f.max);
    g.fillStyle = 'rgba(0,0,0,.82)'; g.beginPath(); g.roundRect(x0 - 3, y0 - 3, w + 6, 16, 6); g.fill();
    g.fillStyle = f.curseT > 0 ? '#7dff9a' : '#ff4a3a'; g.beginPath(); g.roundRect(x0, y0, w * k, 10, 4); g.fill();
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x0, y0, w * k, 3);
  } else if (f.hp < f.max) {
    const w = Math.max(48, h * .6), x0 = f.x - w / 2, y0 = yy - h - 10;
    g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(x0 - 2, y0 - 2, w + 4, 9); g.fillStyle = f.elite ? '#ffd23a' : f.curseT > 0 ? '#7dff9a' : '#ff4a3a'; g.fillRect(x0, y0, w * Math.max(0, f.hp / f.max), 5);
  }
}
function drawCorpse(c) {
  const k = c.t / c.life, fall = easeOut(Math.min(1, k * 2.2)), h = c.D.size;
  const a = k < .55 ? 1 : 1 - (k - .55) / .45;
  drawUnit(c.type, c.fr, c.x, c.y + (c.D.fly ? -60 + fall * 60 : 0), h, { face: c.face, rot: -c.face * 1.3 * fall * (c.D.boss ? .6 : 1), sy: 1 - .2 * fall, alpha: a * .95, oc: '' });
}
function drawVfx(ground) {
  for (const v of S.sprites) {
    if (!!v.ground !== ground) continue;
    const img = IMG[v.img]; if (!img) continue;
    const k = v.t / v.life, sc = v.s0 + (v.s1 - v.s0) * easeOut(Math.min(1, k * 1.6));
    let al = k < (v.fadeIn || 0) ? k / v.fadeIn : 1 - Math.max(0, (k - .45) / .55);
    const w = v.w * sc, hgt = w * (v.aspect ?? img.height / img.width);
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0, al); g.translate(v.x, v.y); g.rotate(v.rot); g.scale(v.flip, 1);
    if (v.tint) g.filter = v.tint === 'b' ? 'hue-rotate(170deg) saturate(1.4)' : 'hue-rotate(70deg)';
    if (v.ground) g.scale(1, .8);
    g.drawImage(img, -w / 2, v.anchor === 'b' ? -hgt : -hgt / 2, w, hgt); g.restore();
  }
}
// ---------- road-only effects (ice, fog, blizzard drifts, lava pools): drawn into a layer and cut to the road shape ----------
const RK = .5, RW = 62, RY = 8;                                     // layer scale, road surface width, road centre below the path line
const mkC = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const RL = mkC(MAP.w * RK, MAP.h * RK), rl = RL.getContext('2d');
function roadMask(d0 = 0, d1 = PATH_LEN, w = RW) {
  const c = mkC(MAP.w * RK, MAP.h * RK), x = c.getContext('2d'); x.scale(RK, RK); x.lineCap = 'round'; x.lineJoin = 'round';
  const line = () => { x.beginPath(); for (let d = d0; d <= d1; d += 10) { const p = posAt(d); d === d0 ? x.moveTo(p.x, p.y + RY) : x.lineTo(p.x, p.y + RY); } x.stroke(); };
  x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = w + 8; line(); x.strokeStyle = '#000'; x.lineWidth = w - 4; line(); return c;
}
let MASK_ALL = null; const maskAll = () => MASK_ALL || (MASK_ALL = roadMask());
// frozen road: pale ice with cracks and a glossy streak, built once per section
function iceLayer(d0, d1) {
  const c = mkC(MAP.w * RK, MAP.h * RK), x = c.getContext('2d'); x.scale(RK, RK);
  x.lineCap = 'round'; x.lineJoin = 'round';
  const line = (w, col, off = 0) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (let d = d0; d <= d1; d += 10) { const p = posAt(d); d === d0 ? x.moveTo(p.x, p.y + RY + off) : x.lineTo(p.x, p.y + RY + off); } x.stroke(); };
  line(RW + 6, 'rgba(96,184,246,.72)'); line(RW - 16, 'rgba(176,228,255,.7)', -3); line(8, 'rgba(255,255,255,.7)', -12);
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  x.lineWidth = 2;
  for (let d = d0 + 20; d < d1 - 10; d += 26 + rnd() * 30) {
    const p = posAt(d); let px = p.x + (rnd() - .5) * 40, py = p.y + RY + (rnd() - .5) * 30; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 3; k++) { px += (rnd() - .5) * 34; py += (rnd() - .5) * 22; x.lineTo(px, py); } x.strokeStyle = 'rgba(30,90,150,.5)'; x.translate(0, 1.5); x.stroke(); x.translate(0, -1.5); x.strokeStyle = 'rgba(255,255,255,.9)'; x.stroke();
  }
  x.globalCompositeOperation = 'destination-in'; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(roadMask(d0, d1), 0, 0);
  return c;
}
function drawRoadFx(t) {
  if (S.ice) {
    if (!S.iceC) S.iceC = iceLayer(S.ice[0], S.ice[1]);
    g.drawImage(S.iceC, 0, 0, MAP.w, MAP.h);
    g.save(); g.globalCompositeOperation = 'lighter';                // slow glints running over the ice
    for (let k = 0; k < 7; k++) { const q = ((t * .08 + k / 7) % 1), p = posAt(S.ice[0] + (S.ice[1] - S.ice[0]) * q), a = Math.sin(q * Math.PI) * .6;
      const gr = g.createRadialGradient(p.x, p.y + RY - 6, 0, p.x, p.y + RY - 6, 16); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(p.x - 16, p.y + RY - 22, 32, 32); }
    g.restore();
  }
  const fogA = S.fog ? 1 : 0, bl = S.blizT > 0 ? Math.min(1, S.blizT, (7 - S.blizT) * 2) : 0;
  S.fogK = (S.fogK || 0) + ((fogA ? 1 : 0) - (S.fogK || 0)) * .03;
  if (S.fogK < .02 && !bl && !S.pools?.length) return;
  rl.setTransform(1, 0, 0, 1, 0, 0); rl.clearRect(0, 0, RL.width, RL.height); rl.setTransform(RK, 0, 0, RK, 0, 0);
  // ghost fog: soft puffs drifting along the road
  if (S.fogK > .02) for (let k = 0; k < 110; k++) {
    const d = (k / 110 * PATH_LEN + t * 26 * (k % 2 ? 1 : .6)) % PATH_LEN, p = posAt(d), r = 62 + 26 * Math.sin(k * 1.7 + t * .6), a = S.fogK * (.6 + .2 * Math.sin(k * 2.3 + t * .8));
    const gr = rl.createRadialGradient(p.x, p.y + RY, 0, p.x, p.y + RY, r); const c = k % 3 ? '206,200,236' : '168,160,214'; gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(.6, `rgba(${c},${a * .55})`); gr.addColorStop(1, `rgba(${c},0)`); rl.fillStyle = gr; rl.fillRect(p.x - r, p.y + RY - r, r * 2, r * 2);
  }
  // blizzard: snow piling on the road and wind streaks racing along it
  if (bl) {
    rl.fillStyle = `rgba(236,246,255,${.5 * bl})`; rl.fillRect(0, 0, MAP.w, MAP.h);
    for (let k = 0; k < 14; k++) { const d = (k / 14 * PATH_LEN + t * 260) % PATH_LEN, p = posAt(d), r = 90;      // gusts of powder rolling along the road
      const gr = rl.createRadialGradient(p.x, p.y + RY, 0, p.x, p.y + RY, r); gr.addColorStop(0, `rgba(255,255,255,${.75 * bl})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); rl.fillStyle = gr; rl.fillRect(p.x - r, p.y + RY - r, r * 2, r * 2); }
    rl.lineCap = 'round';
    for (let k = 0; k < 120; k++) { const d = (k * 54.1 + t * (420 + (k % 4) * 90)) % PATH_LEN, p = posAt(d), q = posAt(d + 26 + (k % 3) * 10), o = ((k * 37) % 46) - 23;
      rl.lineWidth = 2 + (k % 3); rl.strokeStyle = `rgba(90,140,190,${.35 * bl})`; rl.beginPath(); rl.moveTo(p.x, p.y + RY + o + 3); rl.lineTo(q.x, q.y + RY + o + 3); rl.stroke();
      rl.strokeStyle = `rgba(255,255,255,${.95 * bl})`; rl.beginPath(); rl.moveTo(p.x, p.y + RY + o); rl.lineTo(q.x, q.y + RY + o); rl.stroke(); }
  }
  // lava pools left by eruptions
  for (const L of S.pools || []) {
    const k = L.t / L.life, a = k < .06 ? k / .06 : 1 - Math.max(0, (k - .7) / .3), hot = Math.max(0, 1 - k * 1.25), R = L.r * (k < .08 ? .5 + k / .16 : 1);
    let sd = L.seed || 1; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    const blob = (rr, col) => { rl.fillStyle = col; rl.beginPath(); for (let j = 0; j <= 20; j++) { const an = j / 20 * 6.283, w = rr * (.82 + .22 * Math.sin(an * 3 + (L.seed || 0)) + .08 * Math.sin(an * 7 + t * 1.3)); const x = L.x + Math.cos(an) * w * 1.35, y = L.y + Math.sin(an) * w * .4; j ? rl.lineTo(x, y) : rl.moveTo(x, y); } rl.fill(); };
    blob(R * 1.08, `rgba(40,14,8,${.85 * a})`);                                                    // cooled crust rim
    blob(R * .9, `rgba(${150 + 80 * hot | 0},${30 + 40 * hot | 0},10,${a})`);                     // molten body
    const gr = rl.createRadialGradient(L.x, L.y, 0, L.x, L.y, R * .8); gr.addColorStop(0, `rgba(255,236,140,${a * (.3 + .7 * hot)})`); gr.addColorStop(.55, `rgba(255,140,30,${a * (.2 + .6 * hot)})`); gr.addColorStop(1, 'rgba(255,90,20,0)');
    rl.fillStyle = gr; rl.beginPath(); rl.ellipse(L.x, L.y, R * 1.15, R * .36, 0, 0, 6.283); rl.fill();
    rl.fillStyle = `rgba(35,12,6,${a * (.35 + .5 * (1 - hot))})`;                                // crust plates forming as it cools
    for (let j = 0; j < 9; j++) { const an = rnd() * 6.283, d = (.25 + rnd() * .55) * R; rl.beginPath(); rl.ellipse(L.x + Math.cos(an) * d * 1.25, L.y + Math.sin(an) * d * .32, 5 + rnd() * 8 * (1.2 - hot), 2.5 + rnd() * 3, rnd() * .6, 0, 6.283); rl.fill(); }
    for (let j = 0; j < 6; j++) { const ph = (t * .9 + j / 6 + (L.seed || 0)) % 1, an = j * 2.1 + (L.seed || 0), d = (.15 + (j % 3) * .2) * R;  // bubbles popping
      rl.strokeStyle = `rgba(255,230,150,${a * hot * (1 - ph)})`; rl.lineWidth = 2; rl.beginPath(); rl.ellipse(L.x + Math.cos(an) * d * 1.2, L.y + Math.sin(an) * d * .3, 3 + ph * 7, 1.5 + ph * 3, 0, 0, 6.283); rl.stroke(); }
  }
  rl.setTransform(1, 0, 0, 1, 0, 0); rl.globalCompositeOperation = 'destination-in'; rl.drawImage(maskAll(), 0, 0); rl.globalCompositeOperation = 'source-over';
  g.drawImage(RL, 0, 0, MAP.w, MAP.h);
}
// ---------- weather (per chapter) ----------
function initWeather() {
  const th = CHAPTERS[S.L.ch].theme, n = th === 1 ? 140 : th === 2 ? 90 : 30;
  S.wx = Array.from({ length: n }, () => ({ x: Math.random() * MAP.w, y: Math.random() * MAP.h, z: .5 + Math.random(), p: Math.random() * 6.28 }));
}
let wxLast = 0;
function drawWeather(t) {
  const dt = Math.min(.05, t - wxLast); wxLast = t; const th = CHAPTERS[S.L.ch].theme;
  g.save(); g.globalCompositeOperation = th === 1 ? 'source-over' : 'lighter';
  for (const q of S.wx) {
    if (th === 1) { q.y += (40 + 50 * q.z) * dt; q.x += Math.sin(t * .8 + q.p) * 20 * dt + 12 * dt; g.fillStyle = `rgba(240,248,255,${.45 + .4 * q.z})`; g.beginPath(); g.arc(q.x, q.y, 2.2 * q.z + .8, 0, 6.283); g.fill(); }
    else if (th === 2) { q.y -= (30 + 50 * q.z) * dt; q.x += Math.sin(t * 1.3 + q.p) * 26 * dt; const fl = .5 + .5 * Math.sin(t * 1.5 + q.p * 3); g.fillStyle = `rgba(255,${120 + 80 * fl | 0},40,${.35 + .45 * fl})`; g.beginPath(); g.arc(q.x, q.y, 2.4 * q.z, 0, 6.283); g.fill(); }
    else { q.x += Math.cos(t * .5 + q.p) * 14 * dt; q.y += Math.sin(t * .7 + q.p * 2) * 10 * dt; const tw = Math.max(0, Math.sin(t * 2 + q.p * 5)); g.fillStyle = `rgba(200,255,140,${.6 * tw})`; g.beginPath(); g.arc(q.x, q.y, 3 * q.z, 0, 6.283); g.fill(); }
    if (q.y > MAP.h + 10) { q.y = -10; q.x = Math.random() * MAP.w; } if (q.y < -10) { q.y = MAP.h + 10; q.x = Math.random() * MAP.w; } if (q.x > MAP.w + 10) q.x = -10; if (q.x < -10) q.x = MAP.w + 10;
  }
  g.restore();
}
const SIL = {}, SILG = {}, SILH = {};
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

// ---------- player actions ----------
function emptySlots() { return S.heroes.map((h, i) => h ? -1 : i).filter(i => i >= 0); }
function buy(type, at = -1) {
  if (!S || S.over) return false;
  const cost = costOf(type), free = emptySlots(), card = document.querySelector(`.card[data-k="${type}"]`);
  const mergeTo = at >= 0 && S.heroes[at] && S.heroes[at].type === type && S.heroes[at].star === 1 ? at : -1;
  if (!free.length) { toast('Все площадки заняты — сливай одинаковых или продай'); sfx.deny(); deny(card); return false; }
  if (S.gold < cost) { toast(`Нужно ${cost} золота`); sfx.deny(); deny(card); haptic('err'); return false; }
  const i = at >= 0 && free.includes(at) ? at : S.pick >= 0 && free.includes(S.pick) ? S.pick : free[0];
  S.gold -= cost; S.summons++; S.pick = -1;
  S.heroes[i] = { type, star: 1, cd: .4, spawnA: 0, paid: cost, atk: -1, face: 1, faceV: 1, ph: Math.random() * 6 };
  const [x, y] = SLOTS[i]; burst(x, y - 60, 30, HEROES[type].color, 260, 3.2, true); ring(x, y, 10, 100, HEROES[type].color, .5);
  vspr('vfx_impact', x, y - 70, 200, { life: .3, s0: .3, s1: 1.2 });
  sfx.summon(); haptic('medium');
  if (card) gsap.fromTo(card, { scale: .9 }, { scale: 1, duration: .35, ease: 'back.out(3)' });
  if (mergeTo >= 0) merge(i, mergeTo);
  renderHud(); return true;
}
function merge(from, to) {
  const a = S.heroes[from], b = S.heroes[to];
  if (!a || !b || a === b || a.type !== b.type || a.star !== b.star || b.star >= MAX_STAR) return false;
  S.heroes[from] = null; b.star++; S.merges = (S.merges || 0) + 1; b.spawnA = .3; b.cd = .2; b.paid = (b.paid || 0) + (a.paid || 0);
  const [x, y] = SLOTS[to]; S.mergeFx.push({ x, y: y - 50, t: 0, life: .7 });
  burst(x, y - 50, 40, '#ffe08a', 300, 3.5, true); ring(x, y, 10, 130, '#f5cf7a', .55); text(x, y - 150, '★'.repeat(b.star), '#ffd36a', 34);
  sfx.merge(); haptic('heavy'); S.sel = -1; hideInfo();
  return true;
}
function sell(i) {
  const h = S.heroes[i]; if (!h) return;
  const v = Math.round((h.paid || 30) * .5);
  S.heroes[i] = null; S.gold += v; S.sel = -1; hideInfo(); sfx.coin(); text(SLOTS[i][0], SLOTS[i][1] - 60, '+' + v, '#f5cf7a', 22, true); renderHud();
}
function upgrade(type) {
  const L = S.lvl[type]; if (L >= UPGRADE_COST.length) return;
  const c = UPGRADE_COST[L]; if (S.gold < c) { toast('Не хватает золота'); sfx.deny(); haptic('err'); return; }
  S.gold -= c; S.lvl[type]++; sfx.upgrade(); haptic('medium');
  S.heroes.forEach((h, i) => { if (h && h.type === type) { const [x, y] = SLOTS[i]; burst(x, y - 60, 14, HEROES[type].color, 160, 2.5, true); } });
  toast(`${HEROES[type].name} — уровень ${S.lvl[type]}: урон всех +${S.lvl[type] * 25}%`); renderHud();
  if (S.sel >= 0 && S.heroes[S.sel]) showInfo(S.sel);
}

// ---------- input ----------
function toMap(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / F.s, y: (e.clientY - r.top) / F.s }; }
function slotAt(p) { let best = -1, bd = 88; SLOTS.forEach(([x, y], i) => { const d = Math.hypot(p.x - x, (p.y - (y - 55)) * .7); if (d < bd) { bd = d; best = i; } }); return best; }
cv.addEventListener('pointerdown', e => {
  if (!S || S.over) return; sfx.unlock();
  const p = toMap(e), i = slotAt(p);
  if (S.aim === 'meteor') { castMeteor(p.x, p.y); return; }
  if (i >= 0 && S.heroes[i]) { S.drag = { from: i, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false }; cv.setPointerCapture(e.pointerId); }
  else if (i >= 0) { hideInfo(); S.sel = -1; S.pick = S.pick === i ? -1 : i; sfx.click(); if (S.pick >= 0) toast('Выбери героя внизу — он встанет сюда'); }
  else { S.sel = -1; S.pick = -1; hideInfo(); }
});
cv.addEventListener('pointermove', e => {
  if (!S?.drag) return; const p = toMap(e); S.drag.x = p.x; S.drag.y = p.y;
  if (!S.drag.moved && Math.hypot(p.x - S.drag.sx, p.y - S.drag.sy) > 18) { S.drag.moved = true; hideInfo(); S.sel = -1; haptic('light'); }
});
cv.addEventListener('pointerup', e => {
  if (!S?.drag) return; const d = S.drag; S.drag = null;
  if (!d.moved) { S.sel = S.sel === d.from ? -1 : d.from; S.sel >= 0 ? showInfo(d.from) : hideInfo(); sfx.click(); return; }
  const to = slotAt({ x: d.x, y: d.y });
  if (to >= 0 && to !== d.from) {
    if (S.heroes[to]) { if (!merge(d.from, to)) { toast('Сливаются только одинаковые герои с равными звёздами'); sfx.deny(); } }
    else { S.heroes[to] = S.heroes[d.from]; S.heroes[d.from] = null; sfx.click(); }
  }
});
cv.addEventListener('pointercancel', () => { if (S) S.drag = null; });

// ---------- UI ----------
function renderHud() {
  if (!S) return;
  $('#hWave').textContent = S.L.waves > 999 ? `${S.wave}` : `${S.wave}/${S.L.waves}`; $('#hLives').textContent = S.lives; renderHudGold();
  renderDeck();
}
let lastGold = -1;
function renderHudGold() {
  if (!S || S.gold === lastGold) return; lastGold = S.gold;
  $('#hGold').textContent = S.gold;
  document.querySelectorAll('.card').forEach(c => c.classList.toggle('no', S.gold < costOf(c.dataset.k)));
  const up = document.querySelector('#info .upg'); if (up) up.classList.toggle('no', S.gold < +up.dataset.c);
}
const SHORT = LANG === 'en' ? { pyro: 'Pyro', storm: 'Storm', icewitch: 'Witch', golem: 'Titan', necro: 'Necro', alchemist: 'Alchemist', assassin: 'Shade', halberd: 'Halberd' } : { icewitch: 'Колдунья', golem: 'Титан', halberd: 'Алебарда', alchemist: 'Алхимик' };
let deckSig = '';
function renderDeck() {
  const ks = HERO_ORDER.filter(k => !S?.allowed || S.allowed.includes(k)), sig = ks.map(k => k + (S ? S.heroes.filter(h => h && h.type === k).length + '.' + S.lvl[k] + '.' + costOf(k) : '') + meta.hero(k)).join('|');
  if (sig === deckSig && $('#deck').children.length) { lastGold = -1; renderHudGold(); return; }   // same cards: don't rebuild (rebuilding blanked the live portraits for a frame)
  deckSig = sig;
  $('#deck').innerHTML = ks.map(k => {
    const H = HEROES[k], n = S ? S.heroes.filter(h => h && h.type === k).length : 0, L = S ? S.lvl[k] : 0;
    return `<button class="card" data-k="${k}" style="--c:${H.color}"><i class="bar"></i><span class="hl">${Math.max(1, meta.hero(k))}</span>${n ? `<span class="cnt">×${n}</span>` : ''}${ani(k)}<span class="nm">${SHORT[k] || H.name}</span><span class="rl">${H.role}</span><span class="up"><i class="coin"></i>${costOf(k)}</span></button>`;
  }).join('');
  document.querySelectorAll('.card').forEach(c => c.onpointerdown = e => cardDown(e, c));
  lastGold = -1; renderHudGold(); requestAnimationFrame(() => drawAni());
}
// cards: tap = hire onto the chosen/first free platform; drag = drop the hero exactly where you want (onto a ★1 twin = instant merge)
function buyTarget(p) {
  let best = -1, bd = 120;
  SLOTS.forEach(([x, y], i) => { const h = S.heroes[i]; if (h && !(h.type === S.bd.type && h.star === 1)) return; const d = Math.hypot(p.x - x, (p.y - (y - 50)) * .75); if (d < bd) { bd = d; best = i; } });
  return best;
}
function cardDown(e, c) {
  sfx.unlock(); if (!S || S.over) return;
  const type = c.dataset.k, sx = e.clientX, sy = e.clientY; let moved = false;
  const gh = $('#ghost'); gh.innerHTML = `<img src="/art/${HEROES[type].img}?v=${AV}" alt="">`; gh.style.setProperty('--c', HEROES[type].color);
  c.classList.add('press');
  const mv = ev => {
    if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 12) { moved = true; S.bd = { type, slot: -1 }; gh.classList.add('show'); haptic('light'); hideInfo(); S.sel = -1; }
    if (!moved) return;
    gh.style.transform = `translate(${ev.clientX}px, ${ev.clientY - 46}px) translate(-50%, -50%)`;
    const p = toMap({ clientX: ev.clientX, clientY: ev.clientY - 46 }), t = buyTarget(p);
    if (t !== S.bd.slot) { S.bd.slot = t; if (t >= 0) haptic('light'); }
    gh.classList.toggle('ok', t >= 0);
  };
  const up = ev => {
    removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    c.classList.remove('press'); gh.classList.remove('show', 'ok');
    if (!moved) { buy(type); return; }
    const t = S?.bd?.slot ?? -1; if (S) S.bd = null;
    if (t >= 0) buy(type, t); else sfx.click();
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function updateNext() {
  const b = $('#bNext'); if (!S) return;
  if (S.phase === 'prep') { $('#nextT').textContent = 'НАЧАТЬ'; $('#nextS').textContent = 'волну 1'; b.classList.add('hot'); }
  else if (S.phase === 'break') { $('#nextT').textContent = 'ДАЛЬШЕ'; const nt = waveType(S.wave + 1, S.L); $('#nextS').textContent = `${AUTO ? 'авто' : `через ${Math.ceil(S.breakT)} с`} · далее: ${nt === 'boss' ? 'БОСС' : WTYPES[nt].name}`; b.classList.add('hot'); }
  else { $('#nextT').textContent = 'ВОЛНА ' + S.wave; $('#nextS').textContent = S.spawnQ.length ? `ещё ${S.spawnQ.length + S.foes.length}` : `осталось ${S.foes.filter(f => !f.dead).length}`; b.classList.remove('hot'); }
}
setInterval(() => S && S.phase === 'wave' && updateNext(), 400);
function showInfo(i) {
  const h = S.heroes[i], H = HEROES[h.type], st = heroStat(h), box = $('#info');
  const v = Math.round((h.paid || 30) * .5), L = S.lvl[h.type], max = L >= UPGRADE_COST.length, uc = UPGRADE_COST[L];
  const same = S.heroes.some((o, j) => o && j !== i && o.type === h.type && o.star === h.star);
  const st2 = h.star < MAX_STAR ? Math.round(st.dmg * 1.85) : 0, star = n => `<img src="/art/ui/star.webp?v=${AV}" alt="">`.repeat(n);
  const merge = h.star >= MAX_STAR ? 'Максимум звёзд' : same ? `Перетащи на второго ${'★'.repeat(h.star)} — станет ${'★'.repeat(h.star + 1)}, урон ${st2}` : `Найми ещё одного ${'★'.repeat(h.star)} и слей — урон станет ${st2}`;
  box.style.setProperty('--c', H.color);
  box.innerHTML = `<button class="i-x" aria-label="Закрыть">×</button>
    <div class="i-head"><div class="i-ava">${ani(h.type)}<span class="lvl">${S.HL[h.type]}</span></div>
      <div class="i-ttl"><b>${H.name}</b><small>${H.desc}</small><div class="i-stars">${Array.from({ length: MAX_STAR }, (_, j) => `<img class="${j < h.star ? 'on' : ''}" src="/art/ui/star.webp?v=${AV}" alt="">`).join('')}</div></div></div>
    <div class="i-stats"><div><img src="/art/ui/s_dmg.webp?v=${AV}" alt=""><b>${Math.round(st.dmg)}</b><small>урон</small></div><div><img src="/art/ui/s_speed.webp?v=${AV}" alt=""><b>${st.rate.toFixed(1)}</b><small>удары / с</small></div><div><img src="/art/ui/s_range.webp?v=${AV}" alt=""><b>${Math.round(st.range)}</b><small>дальность</small></div></div>
    <div class="i-merge ${same ? 'ok' : ''}"><img src="/art/ui/s_merge.webp?v=${AV}" alt=""><span>${merge}</span></div>
    <div class="i-acts">${max ? `<div class="upg max">Усиление вида: максимум</div>` : `<button class="upg ${S.gold < uc ? 'no' : ''}" data-c="${uc}"><img src="/art/ui/s_up.webp?v=${AV}" alt=""><span><b>Усилить · ур. ${L + 1}</b><small>+25% урона всем таким героям</small></span><em><i class="coin"></i>${uc}</em></button>`}
      <button class="sell"><img src="/art/ui/s_sell.webp?v=${AV}" alt=""><span>Продать</span><em>+${v}</em></button></div>`;
  const [x, y] = SLOTS[i], fx = F.x + x * F.s, fy = F.y + y * F.s;
  box.classList.add('show');
  const bw = box.offsetWidth, bh = box.offsetHeight, headTop = fy - heroH(h) * F.s;
  let top = headTop - bh - 14, below = false;
  if (top < 60) { top = fy + 34 * F.s + 14; below = true; }
  top = Math.min(top, innerHeight - bh - 8);
  const left = Math.max(8, Math.min(innerWidth - bw - 8, fx - bw / 2));
  box.classList.toggle('below', below); box.style.setProperty('--ax', Math.max(24, Math.min(bw - 24, fx - left)) + 'px');
  Object.assign(box.style, { left: left + 'px', top: top + 'px' });
  gsap.fromTo(box, { scale: .9, opacity: 0, y: below ? -10 : 10 }, { scale: 1, opacity: 1, y: 0, duration: .28, ease: 'back.out(2)' });
  box.querySelector('.sell').onclick = () => sell(i);
  box.querySelector('.i-x').onclick = () => { S.sel = -1; hideInfo(); };
  const ub = box.querySelector('button.upg'); if (ub) ub.onclick = () => upgrade(h.type);
}
function hideInfo() { $('#info').classList.remove('show'); }
function banner(big, small, boss) {
  const el = $('#banner'); el.querySelector('b').textContent = big; el.querySelector('small').textContent = small || ''; el.classList.toggle('boss', !!boss);
  gsap.killTweensOf(el); gsap.fromTo(el, { opacity: 0, scale: 1.6, y: 0 }, { opacity: 1, scale: 1, duration: .45, ease: 'back.out(1.6)' });
  gsap.to(el, { opacity: 0, y: -24, duration: .5, delay: boss ? 3.6 : 2.2, ease: 'power2.in' });
}
let toastT;
function toast(s) { const el = $('#toast'); el.textContent = s; clearTimeout(toastT); gsap.killTweensOf(el); gsap.fromTo(el, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: .2 }); toastT = setTimeout(() => gsap.to(el, { opacity: 0, duration: .3 }), 1800); }
function deny(el) { gsap.fromTo(el, { x: 0 }, { x: 6, duration: .06, repeat: 5, yoyo: true, clearProps: 'x' }); }
function modal(html) { $('#mdBox').className = 'md'; $('#mdBox').innerHTML = html; $('#modal').classList.add('show'); gsap.fromTo('#mdBox', { scale: .7, opacity: 0, y: 30 }, { scale: 1, opacity: 1, y: 0, duration: .5, ease: 'back.out(2)' }); gsap.fromTo('#modal', { backgroundColor: 'rgba(4,3,6,0)' }, { backgroundColor: 'rgba(4,3,6,.72)', duration: .25 }); }
function closeModal() { const M = $('#modal'); if (!M.classList.contains('show')) return; gsap.to('#mdBox', { scale: .85, opacity: 0, duration: .16, ease: 'power2.in', onComplete: () => { M.classList.remove('show'); gsap.set('#mdBox', { clearProps: 'all' }); } }); }

const prog = () => LS.get('rb_prog', {});
function gameOver(win) {
  if (S.over) return;
  if (S.mode.id !== 'campaign' || S.mode.rule) return modeOver(win);
  S.over = true;
  const share = S.lives / S.maxLives, stars = win ? (share >= .9 ? 3 : share >= .5 ? 2 : 1) : 0, P = prog();
  const gems = reward(win, S.li, stars, S.wave, P[S.li] || 0); meta.add(gems);
  if (stars > (P[S.li] || 0)) { P[S.li] = stars; LS.set('rb_prog', P); }
  if (win) { const tot = Object.values(P).reduce((a, b) => a + b, 0), top = Math.max(...Object.keys(P).map(Number)) + 1; lbSend('campaign', 'all', tot * 1000 + top, `${top}`); }
  const after3 = afterBattle(win, stars);
  const chestT = win ? (meta.get().firstWin ? rollChest(stars) : 'silver') : null, chestRes = chestT ? meta.giveChest(chestT) : null;
  if (win && !meta.get().firstWin) { const mm = meta.get(); mm.firstWin = true; meta.save(mm); }
  win ? (sfx.win(), haptic('ok')) : (sfx.lose(), haptic('err'));
  const next = win && S.li < LEVELS.length - 1;
  const seen = LS.get('rb_seen', {}), after = win && AFTER[S.li] && !seen['a' + S.li];
  if (after) { seen['a' + S.li] = 1; LS.set('rb_seen', seen); }
  setTimeout(() => after ? playStory(AFTER[S.li], show) : show(), 700);
  function show() {
    modal(`<div class="res-top ${win ? 'win' : 'lose'}"><img src="/art/ui/crest.webp?v=${AV}" alt=""><span class="md-kick">УРОВЕНЬ ${S.li + 1} · ${S.L.name.toUpperCase()}</span></div>
    <h2 class="${win ? 'win' : 'lose'}">${win ? 'ПОБЕДА!' : 'ЗАМОК ПАЛ'}</h2>
    ${win ? `<div class="bigstars">${[0, 1, 2].map(j => `<img class="${j < stars ? 'on' : ''}" src="/art/ui/star.webp?v=${AV}" alt="">`).join('')}</div>` : `<p>Нежить прорвалась на ${S.wave}-й волне из ${S.L.waves}.</p>`}
    <div class="rw-row"><div class="reward"><img src="/art/ui/coin.webp?v=${AV}" alt=""><b id="rwN">+0</b><small>монет</small></div>${chestT ? `<div class="reward ch"><img src="/art/ui/${CHESTS[chestT].img}.webp?v=${AV}" alt=""><b>${chestRes.lost ? '+' + chestRes.coins : 'Сундук'}</b><small>${chestRes.lost ? 'ячейки заняты' : CHESTS[chestT].name.toLowerCase()}</small></div>` : ''}</div>${after3}
    <div class="stats"><div><small>ЖИЗНИ</small><b>${S.lives}</b></div><div><small>УБИТО</small><b>${S.kills}</b></div><div><small>УРОН</small><b>${fmt(S.dmg)}</b></div></div>
    ${next ? `<button class="big btn-y" id="bNextLvl">ДАЛЕЕ · УРОВЕНЬ ${S.li + 2}</button>` : `<button class="big btn-y" id="bAgain">${win ? 'СЫГРАТЬ ЕЩЁ' : 'ЕЩЁ РАЗ'}</button>`}
    <div class="m-row">${next ? '<button class="btn-b" id="bAgain">Ещё раз</button>' : ''}<button class="btn-b" id="bUpgM">Арсенал</button></div>
    <button class="ghost" id="bLevels" style="width:100%">К карте</button>`);
    $('#mdBox').classList.add('result');
    if (win) gsap.fromTo('.bigstars img.on', { scale: 0, rotate: -40 }, { scale: 1, rotate: 0, stagger: .2, duration: .5, ease: 'back.out(3)', delay: .3 });
    const o = { v: 0 }; gsap.to(o, { v: gems, duration: 1, delay: .6, ease: 'power2.out', onUpdate: () => { const el = $('#rwN'); if (el) el.textContent = '+' + Math.round(o.v); } });
  }
}
// ---------- story ----------
function startLevel(li, mode = { id: 'campaign' }) {
  const seen = LS.get('rb_seen', {}), slides = [];
  if (li === 0 && !seen.intro) { slides.push(...INTRO); seen.intro = 1; }
  if (BEFORE[li] && !seen['b' + li]) { slides.push(...BEFORE[li]); seen['b' + li] = 1; }
  LS.set('rb_seen', seen);
  const B = brief(li, LEVELS[li]), bosses = [...new Set(Object.values(LEVELS[li].bosses))];
  slides.push({ brief: true, who: B.who, text: B.text, tip: B.tip, warn: MECH[LEVELS[li].mech] || '', mech: LEVELS[li].mech, lvl: li + 1, title: LEVELS[li].name, ch: LEVELS[li].ch, waves: LEVELS[li].waves, bosses: bosses.map(b => bossName(b, LEVELS[li].ch)) });
  newGame(li, mode); S.paused = true;
  playStory(slides, () => { if (S) S.paused = false; if (li === 0 && !LS.get('rb_tut3', 0)) setTimeout(coachStart, 400); });
}
let storyQ = null;
function playStory(slides, done) {
  storyQ = { slides, i: -1, done, typing: null };
  $('#story').classList.add('show'); gsap.fromTo('#story', { opacity: 0 }, { opacity: 1, duration: .3 });
  nextSlide();
}
function nextSlide() {
  const Q = storyQ; if (!Q) return;
  if (Q.typing) { clearInterval(Q.typing); Q.typing = null; $('#stText').textContent = Q.full; return; }
  Q.i++;
  if (Q.i >= Q.slides.length) return endStory();
  const sl = Q.slides[Q.i], W = sl.who ? WHO[sl.who] : null, box = $('#stCard');
  box.classList.toggle('brief', !!sl.brief); box.classList.toggle('narr', !W);
  box.style.setProperty('--cc', CHAPTERS[sl.ch ?? 0].color);
  $('#stImg').style.backgroundImage = sl.img ? `url(/art/story/${sl.img}.webp?v=${AV})` : 'none';
  $('#stImg').classList.toggle('none', !sl.img);
  $('#stWho').innerHTML = W ? `<img src="/art/${W.img}?v=${AV}" alt="">` : '';
  $('#stWho').classList.toggle('none', !W); $('#stName').textContent = W ? W.name : ''; $('#stName').classList.toggle('none', !W);
  $('#stTitle').innerHTML = sl.brief ? `<small>Уровень ${sl.lvl} · ${CHAPTERS[sl.ch].name}</small><b>${sl.title}</b>` : '<b>История</b>';
  $('#stChips').innerHTML = sl.brief ? `<span><img src="/art/ui/s_dmg.webp?v=${AV}" alt="">${sl.waves} волн</span>${sl.bosses.map(b => `<span class="boss"><img src="/art/ui/i_raid.webp?v=${AV}" alt="">${b}</span>`).join('')}` : '';
  $('#stChips').classList.toggle('none', !sl.brief);
  $('#stTip').innerHTML = sl.tip ? `<img src="/art/ui/s_merge.webp?v=${AV}" alt=""><div><i>Совет</i>${sl.tip}</div>` : ''; $('#stTip').classList.toggle('none', !sl.tip);
  $('#stWarn').innerHTML = sl.warn ? `<img src="/art/ui/i_${sl.mech}.webp?v=${AV}" alt=""><div><i>Особенность уровня</i>${sl.warn}</div>` : ''; $('#stWarn').classList.toggle('none', !sl.warn);
  $('#stNext').innerHTML = sl.brief ? '<svg viewBox="0 0 24 24"><path d="M14.5 3.5l6 6-9 9-2.5-.5-.5-2.5zM4 20l3.5-3.5M3 15l6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>В БОЙ!' : 'Дальше';
  $('#stNext').classList.toggle('go', !!sl.brief);
  $('#stSkip').style.visibility = sl.brief ? 'hidden' : 'visible';
  gsap.fromTo(box, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: .35, ease: 'power3.out' });
  if (sl.img) gsap.fromTo('#stImg', { scale: 1.08 }, { scale: 1, duration: 6, ease: 'none' });
  const el = $('#stText'); Q.full = sl.text; el.textContent = ''; let k = 0;
  Q.typing = setInterval(() => { k += 2; el.textContent = Q.full.slice(0, k); if (k >= Q.full.length) { clearInterval(Q.typing); Q.typing = null; } }, 22);
}
function endStory() {
  const Q = storyQ; storyQ = null; if (Q?.typing) clearInterval(Q.typing);
  gsap.to('#story', { opacity: 0, duration: .25, onComplete: () => { $('#story').classList.remove('show'); $('#story').style.opacity = ''; } });
  Q?.done && Q.done();
}
$('#stNext').onclick = e => { e.stopPropagation(); sfx.click(); nextSlide(); };
$('#stCard').onclick = () => nextSlide();
$('#stSkip').onclick = e => { e.stopPropagation(); const Q = storyQ; if (!Q) return; if (Q.typing) { clearInterval(Q.typing); Q.typing = null; } const bi = Q.slides.findIndex(x => x.brief); Q.i = bi >= 0 ? bi - 1 : Q.slides.length; nextSlide(); };
// in-battle speech bubble (boss taunts)
let sayT;
function say(who, text) {
  const W = who ? WHO[who] : null, el = $('#say');
  el.innerHTML = `${W ? `<img src="/art/${W.img}?v=${AV}" alt="">` : ''}<span>${W ? `<b>${W.name}</b>` : ''}${text}</span>`;
  clearTimeout(sayT); gsap.killTweensOf(el); gsap.fromTo(el, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: .3 });
  sayT = setTimeout(() => gsap.to(el, { opacity: 0, duration: .4 }), 3200);
}
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : Math.round(n);
$('#modal').addEventListener('click', e => {
  if (e.target.id === 'bAgain') { closeModal(); newGame(S.li); }
  if (e.target.id === 'bNextLvl') { closeModal(); const n = S.li + 1; S = null; startLevel(n); }
  if (e.target.id === 'bLevels') { closeModal(); S = null; showLevels(); }
  if (e.target.id === 'bUpgM') { closeModal(); S = null; showUpg('levels'); }
  if (e.target.id === 'bMenu') { closeModal(); S = null; showMenu(); }
  if (e.target.id === 'bOk') { closeModal(); if (S) S.paused = false; }
});

let AUTO = LS.get('rb_auto', false);
function paintAuto() { $('#bAuto').classList.toggle('on', AUTO); }
paintAuto();
$('#bAuto').onclick = () => {
  AUTO = !AUTO; LS.set('rb_auto', AUTO); paintAuto(); sfx.click(); haptic('light');
  toast(AUTO ? 'Авто-волны включены: следующая волна стартует сразу' : 'Авто-волны выключены');
  if (AUTO && S && S.phase === 'break') S.breakT = Math.min(S.breakT, 1.2);
};
$('#bNext').onclick = () => {
  sfx.unlock(); if (!S) return;
  if (S.phase === 'prep') startWave();
  else if (S.phase === 'break') { S.gold += 5; startWave(); }
};
$('#bSpeed').onclick = () => { if (!S) return; S.speed = S.speed === 1 ? 2 : 1; $('#bSpeed').textContent = '×' + S.speed; $('#bSpeed').classList.toggle('on', S.speed === 2); sfx.click(); };
$('#bPause').onclick = () => { if (!S || S.over) return; S.paused = true; sfx.click(); modal(`<h2>ПАУЗА</h2><button class="big" id="bOk">ПРОДОЛЖИТЬ</button><button class="ghost" id="bLevels" style="width:100%">Выйти к уровням</button>`); };

function progText() { const P = prog(), done = Object.keys(P).length, st = Object.values(P).reduce((a, b) => a + b, 0); return done ? `Пройдено ${done}/${LEVELS.length} · ★ ${st}/${LEVELS.length * 3}` : ''; }
const starSum = () => Object.values(prog()).reduce((a, b) => a + b, 0);
const nextLevel = () => { const P = prog(); let i = 0; while (i < LEVELS.length - 1 && P[i] > 0) i++; return i; };
function resBar() { document.querySelectorAll('.r-stars').forEach(e => e.textContent = `${starSum()}/${LEVELS.length * 3}`); document.querySelectorAll('.r-gems').forEach(e => e.textContent = fmt(meta.gems())); document.querySelectorAll('.r-coins').forEach(e => e.textContent = fmt(meta.coins())); document.querySelectorAll('.r-keys').forEach(e => e.textContent = meta.keys()); $('#upgDot')?.classList.toggle('on', meta.canBuyAny()); }
function showMenu() {
  resBar();
  const n = nextLevel(); $('#mCont').innerHTML = `<small>${prog()[n] ? 'ПЕРЕИГРАТЬ' : 'СЛЕДУЮЩИЙ БОЙ'}</small><b>Уровень ${n + 1} · ${LEVELS[n].name}</b>`;
  $('#bSound').classList.toggle('off', sfx.muted); renderChests();
  $('#menu').classList.add('show');
  gsap.fromTo('.m-logo', { y: -30, opacity: 0, scale: .9 }, { y: 0, opacity: 1, scale: 1, duration: .7, ease: 'back.out(1.6)' });
  gsap.fromTo('.m-bottom > *', { y: 30, opacity: 0 }, { y: 0, opacity: 1, stagger: .08, duration: .5, ease: 'power3.out', delay: .15 });
  gsap.fromTo('.m-bg', { scale: 1.12 }, { scale: 1, duration: 8, ease: 'none' });
}
// world map: three painted chapter maps stacked bottom→top, 10 levels each placed on the road centre line (coords in map-width units)
let lvSel = -1;
function showLevels() {
  resBar();
  const P = prog(), cur = nextLevel();
  $('#levels').classList.add('show');
  const sc = $('#lvScroll'), mapEl = $('#lvMap');
  const W = Math.min(sc.clientWidth, 560), H = Math.round(WMAP.h * W), u = v => Math.round(v * W);
  Object.assign(mapEl.style, { width: W + 'px', height: H + 'px', left: Math.round((sc.clientWidth - W) / 2) + 'px', top: 0 });
  const tiles = Array.from({ length: WMAP.n }, (_, ch) => `<img class="wt" loading="${Math.abs(ch - LEVELS[cur].ch) <= 1 ? 'eager' : 'lazy'}" decoding="async" src="/art/ui/wm${ch}.webp?v=${AV}" style="top:${u((WMAP.n - 1 - ch) * WMAP.step)}px;height:${u(WMAP.tile) + 1}px;z-index:${ch}" alt="">`).join('');
  const lock = '<svg viewBox="0 0 24 24"><path d="M7 10V8a5 5 0 0 1 10 0v2" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><rect x="4.5" y="10" width="15" height="11" rx="3" fill="currentColor"/><circle cx="12" cy="15.5" r="1.8" fill="#4a4652"/></svg>';
  mapEl.innerHTML = tiles + WMAP.nodes.map(([x, yy], i) => {
    const open = i === 0 || P[i - 1] > 0, st = P[i] || 0, boss = Object.keys(LEVELS[i].bosses).length > 0;
    return `<button class="node ${open ? '' : 'lock'} ${st ? 'done' : ''} ${i === cur ? 'cur' : ''} ${boss ? 'boss' : ''} ch${LEVELS[i].ch}" data-i="${i}" style="left:${u(x)}px;top:${u(yy)}px">
      <span class="nm">${open ? i + 1 : lock}</span>${boss ? `<img class="bs" src="/art/ui/i_raid.webp?v=${AV}" alt="">` : ''}${open ? `<span class="st">${[0, 1, 2].map(j => `<img class="${j < st ? 'on' : ''}" src="/art/ui/star.webp?v=${AV}" alt="">`).join('')}</span>` : ''}</button>`;
  }).join('') + CHAPTERS.map((C, ci) => `<div class="chl ch${ci}" style="top:${u(WMAP.seams[ci])}px;--cc:${C.color}"><small>ГЛАВА ${ci + 1}</small><b>${C.name}</b></div>`).join('');
  hideSheet();
  mapEl.querySelectorAll('.node').forEach(b => b.onclick = () => {
    const i = +b.dataset.i;
    if (b.classList.contains('lock')) { toast('Сначала пройди предыдущий уровень'); sfx.deny(); deny(b); return; }
    sfx.click(); openSheet(i);
  });
  sc.scrollTop = Math.max(0, u(WMAP.nodes[cur][1]) - sc.clientHeight * .6);
  gsap.fromTo(mapEl, { opacity: 0 }, { opacity: 1, duration: .3 });
}
const MECH_NAME = { fog: 'Туман', graves: 'Могилы', blizzard: 'Метель', ice: 'Лёд', eruption: 'Извержения' };
function openSheet(i) {
  lvSel = i; const L = LEVELS[i], P = prog(), bosses = [...new Set(Object.values(L.bosses))];
  $('#lvSheet').innerHTML = `<div class="sh-h"><div><small>ГЛАВА ${L.ch + 1} · УРОВЕНЬ ${i + 1}</small><b>${L.name}</b></div><span class="st">${[0, 1, 2].map(j => `<img class="${j < (P[i] || 0) ? 'on' : ''}" src="/art/ui/star.webp?v=${AV}" alt="">`).join('')}</span></div>
    <div class="sh-tags"><span>⚔ ${L.waves} волн</span>${bosses.map(b => `<span class="boss">☠ ${bossName(b, L.ch)}</span>`).join('')}${L.mech ? `<span class="mech"><img src="/art/ui/i_${L.mech}.webp?v=${AV}" alt="">${MECH_NAME[L.mech]}</span>` : ''}</div>
    <p>${brief(i, L).text}</p>
    <button class="big btn-y" id="shGo">В БОЙ!</button>
    <div class="sh-ch">${Object.entries(RULES).map(([k, r]) => { const md = (LS.get('rb_medal', {})[i] || {})[k], ok = (P[i] || 0) >= r.need;
      return `<button class="shc ${md ? 'done' : ''} ${ok ? '' : 'lock'}" data-r="${k}"><img src="/art/ui/${r.icon}.webp?v=${AV}" alt=""><b>${r.short}</b><small>${md ? 'медаль ✓' : ok ? '+' + (20 + 2 * i) + ' 💎' : r.need === 3 ? 'нужно ★★★' : 'пройди уровень'}</small></button>`; }).join('')}</div>`;
  $('#lvSheet').querySelectorAll('.shc').forEach(b => b.onclick = () => {
    const r = RULES[b.dataset.r]; if (b.classList.contains('lock')) { toast(r.need === 3 ? 'Сначала пройди уровень на 3 звезды' : 'Сначала пройди уровень'); sfx.deny(); deny(b); return; }
    sfx.click(); $('#levels').classList.remove('show'); hideSheet(); startMode('campaign', i, b.dataset.r);
  });
  $('#lvSheet').classList.add('show'); gsap.fromTo('#lvSheet', { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: .35, ease: 'power3.out' });
  $('#shGo').onclick = () => { sfx.click(); $('#levels').classList.remove('show'); startLevel(i); };
}
function hideSheet() { $('#lvSheet').classList.remove('show'); lvSel = -1; }
$('#lvScroll').addEventListener('click', e => { if (!e.target.closest('.node') && !e.target.closest('#lvSheet')) hideSheet(); });
$('#lvBack').onclick = () => { sfx.click(); $('#levels').classList.remove('show'); showMenu(); };
$('#bPlay').onclick = () => {
  sfx.unlock(); sfx.click(); gsap.to('#menu', { opacity: 0, duration: .3, onComplete: () => { $('#menu').classList.remove('show'); $('#menu').style.opacity = ''; } });
  showLevels();
};
// upgrades: hero levels + fortress
let upgTab = 'hero', upgSel = null, swapK = null;
const RAR = { knight: ['Обычный', '#3d8bff'], archer: ['Обычный', '#3d8bff'], pyro: ['Редкий', '#ff8a1c'], storm: ['Редкий', '#ff8a1c'], necro: ['Эпический', '#b45cff'], dragon: ['Легендарный', '#ffbe2e'] };
const FORT_COL = { gold: '#ffbe2e', walls: '#3d8bff', forge: '#ff8a1c', guild: '#3fc46a', magic: '#3ec8ff', nest: '#ff5a4a' };
const plu = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
let upgFrom = 'menu', lbFrom = 'menu', drFrom = 'menu';
function openShop(from = 'menu') { upgTab = 'shop'; showUpg(from); }
function showUpg(from = 'menu') { swapK = null; upgFrom = from; document.querySelectorAll('.screen.show').forEach(x => x.id !== 'upg' && x.classList.remove('show'));
  $('#menu').classList.remove('show'); $('#upg').classList.add('show'); upgSel = null; renderUpg();
  gsap.fromTo('#upgList > *', { y: 24, opacity: 0 }, { y: 0, opacity: 1, stagger: .04, duration: .35, ease: 'power3.out' });
}
const COIN = `<img src="/art/ui/coin.webp?v=${AV}" alt="">`;
function upgItems() {
  const m = meta.get(), deck = meta.deck();
  if (upgTab === 'hero') return HERO_ORDER.map(k => { const H = HEROES[k], l = m.hero[k] || 0, r = RARITY[k], need = l ? (l >= HERO_MAX ? null : CARDS_NEED[r][l - 1]) : null;
    return { id: 'h:' + k, k, kind: 'hero', name: H.name, l, own: l > 0, max: l >= HERO_MAX, need, have: m.cards[k] || 0, c: l && l < HERO_MAX ? COIN_COST[l - 1] : 0, col: RAR_COL[r], rar: RAR_NAME[r], inDeck: deck.includes(k),
      art: `<img class="sx-hero ${k}" src="/art/card/${k}.webp?v=${AV}" alt="">`, H }; });
  return FORT.map(F => { const l = m.fort[F.k] || 0, max = l >= F.max, c = F.cost[l];
    return { id: 'f:' + F.k, k: F.k, kind: 'fort', name: F.name, l, own: true, max, c, col: FORT_COL[F.k] || '#3d8bff', rar: `Уровень ${l} из ${F.max}`, art: `<img class="sx-ic" src="/art/ui/${F.icon}.webp?v=${AV}" alt="">`, F }; });
}
function renderShop() {
  const m = meta.get(); $('#upg').classList.add('shop');
  $('#upgList').innerHTML = `<h3 class="sh-h">Сундуки <small>открываются сразу</small></h3><div class="sh-g">${SHOP.map(o => { const C = CHESTS[o.t];
      return `<button class="sh-c cs-${o.t} ${m.gems >= o.gems ? '' : 'no'}" data-t="${o.t}"><img src="/art/ui/${C.img}.webp?v=${AV}" alt=""><b>${C.name}</b><small>${C.cards} карт${C.sure != null ? ' · ' + RAR_NAME[C.sure].toLowerCase() + ' гарант.' : ''}</small><span class="sh-p"><img src="/art/ui/gem.webp?v=${AV}" alt="">${o.gems}</span></button>`; }).join('')}</div>
    <h3 class="sh-h">Ключи и монеты</h3><div class="sh-g">${PACKS.map(o => `<button class="sh-c pk ${m.gems >= o.gems ? '' : 'no'}" data-p="${o.id}">${o.tag ? `<i class="sh-tag">${o.tag}</i>` : ''}<img src="/art/ui/${o.img}.webp?v=${AV}" alt=""><b>${o.txt}</b><span class="sh-p"><img src="/art/ui/gem.webp?v=${AV}" alt="">${o.gems}</span></button>`).join('')}</div>
    <h3 class="sh-h">Промокод</h3><div class="pc"><input id="pcIn" placeholder="Введи код" autocomplete="off" autocapitalize="characters"><button id="pcGo">ОК</button></div>`;
  $('#upgPanel').innerHTML = '';
  const no = () => { toast('Не хватает кристаллов'); sfx.deny(); haptic('err'); };
  $('#upgList').querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
    const o = SHOP.find(x => x.t === b.dataset.t), C = CHESTS[o.t]; if (meta.gems() < o.gems) return no(); sfx.click();
    modal(`<div class="res-top win"><img class="chest-big" src="/art/ui/${C.img}.webp?v=${AV}" alt=""><span class="md-kick">ЛАВКА</span></div><h2 class="win ch-t">${C.name.toUpperCase()}</h2>
      <div class="ch-in"><span>${COIN}${C.coins[0]}${C.coins[1] !== C.coins[0] ? '–' + C.coins[1] : ''}</span><span><img src="/art/ui/cardback.webp?v=${AV}" alt="">${C.cards} карт</span></div>
      <div class="ch-odds">${C.odds.map((v, r) => v ? `<span style="--rc:${RAR_COL[r]}">${RAR_NAME[r]} ${v}%</span>` : '').join('')}</div>
      <button class="big btn-y" id="shBuy"><img src="/art/ui/gem.webp?v=${AV}" alt="">${o.gems} · КУПИТЬ</button><button class="ghost" id="shNo" style="width:100%">Отмена</button>`);
    $('#mdBox').classList.add('result'); $('#shNo').onclick = closeModal;
    $('#shBuy').onclick = () => { const loot = meta.buyChest(o.t, o.gems); if (!loot) return no(); meta.track('chest'); ev('buy', { item: o.t, gems: o.gems, fresh: loot.fresh }); closeModal(); resBar(); renderShop(); chestOpenFx(loot); };
  });
  $('#pcGo').onclick = async () => {
    const code = $('#pcIn').value.trim(); if (!code) return;
    if (!initData()) { toast('Промокоды работают в Telegram'); return; }
    const r = await api('promo', { init: initData(), code }); if (!r) { toast('Нет связи'); return; }
    if (!r.ok) { toast(r.err); sfx.deny(); return; }
    const g = r.reward || {}; if (g.gems) meta.addGems(g.gems); if (g.coins) meta.add(g.coins); if (g.keys) meta.addKeys(g.keys); if (g.chest && CHESTS[g.chest]) meta.giveChest(g.chest);
    sfx.upgrade(); haptic('medium'); toast(`Код активирован: ${[g.gems && '💎' + g.gems, g.coins && '🪙' + g.coins, g.keys && '🔑' + g.keys, g.chest && 'сундук'].filter(Boolean).join(' ')}`); syncNow(); resBar(); renderShop();
  };
  $('#upgList').querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
    const o = PACKS.find(x => x.id === b.dataset.p); if (!meta.buyPack(o.gems, o)) return no(); ev('buy', { item: o.id, gems: o.gems });
    sfx.coin(); haptic('medium'); resBar(); renderShop(); const el = $(`#upgList [data-p="${o.id}"]`); if (el) sparks(el); toast(`+${o.txt}`);
  });
}
function renderUpg() {
  document.querySelectorAll('.u-tab').forEach(t => t.classList.toggle('on', t.dataset.t === upgTab));
  closeSheet(true);
  if (upgTab === 'shop') { resBar(); return renderShop(); }
  $('#upg').classList.remove('shop');
  resBar(); const m = meta.get(), items = upgItems();
  const ready = it => it.kind === 'hero' ? it.own && !it.max && it.have >= it.need && m.coins >= it.c : !it.max && m.coins >= it.c;
  const foot = it => {
    if (it.kind === 'fort') return it.max ? '<span class="hc-f max">МАКС</span>' : `<span class="hc-f ${m.coins >= it.c ? 'go' : ''}">${COIN}${fmt(it.c)}</span>`;
    if (!it.own) return `<span class="hc-f lk"><i></i>${CARDS_NEED[RARITY[it.k]][0]} ${plu(CARDS_NEED[RARITY[it.k]][0], 'карта', 'карты', 'карт')}</span>`;
    if (it.max) return '<span class="hc-f max">МАКС</span>';
    const k = Math.min(1, it.have / it.need); return `<span class="hc-p ${k >= 1 ? 'full' : ''}"><i style="width:${k * 100}%"></i><em>${it.have}/${it.need}</em></span>`;
  };
  const deck = meta.deck(), deckRow = upgTab === 'hero' ? `<div class="dk ${swapK ? 'swap' : ''}"><div class="dk-h"><b>Отряд</b><small>${swapK ? `Кого заменить на «${HEROES[swapK].name}»?` : `${deck.length}/6 · только они будут в бою`}</small>${swapK ? '<button class="dk-x">Отмена</button>' : ''}</div><div class="dk-r">${deck.map(k => `<span class="dk-s" style="--rc:${RAR_COL[RARITY[k]]}" data-k="${k}"><img src="/art/card/${k}.webp?v=${AV}" alt=""><i>${meta.hero(k)}</i></span>`).join('')}${'<span class="em" data-e="1"></span>'.repeat(Math.max(0, 6 - deck.length))}</div></div>` : '';
  $('#upgList').innerHTML = deckRow + `<div class="hc-g ${upgTab}">` + items.map(it => `<button class="hc ${it.own ? '' : 'locked'} ${ready(it) ? 'can' : ''} ${it.max ? 'max' : ''}" data-id="${it.id}" style="--rc:${it.col}">
      <div class="hc-c"><div class="hc-a">${it.art}</div>${it.own && it.kind === 'hero' ? `<span class="hc-l">${it.l}</span>` : it.kind === 'fort' ? (it.l ? `<span class="hc-l">${it.l}</span>` : '') : '<span class="hc-lock"></span>'}${it.inDeck ? '<span class="hc-d"></span>' : ''}</div>
      ${it.kind === 'fort' ? `<span class="hc-n">${it.name}</span>` : ''}${foot(it)}</button>`).join('') + '</div>';
  $('#upgList').querySelectorAll('.hc[data-id]').forEach(b => b.onclick = () => {
    sfx.click(); haptic('light');
    if (swapK) { const k = b.dataset.id.slice(2); if (b.dataset.id.startsWith('h:') && meta.hero(k) && !meta.deck().includes(k)) { swapK = k; renderUpg(); return; } swapK = null; renderUpg(); return; }
    upgSel = b.dataset.id; heroSheet();
  });
  $('#upgList').querySelectorAll('.dk-s').forEach(b => b.onclick = () => {
    const k = b.dataset.k; sfx.click(); haptic('light');
    if (swapK) { const d = meta.deck(), i = d.indexOf(k); d[i] = swapK; meta.setDeck(d); toast(`${HEROES[swapK].name} в отряде вместо «${HEROES[k].name}»`); swapK = null; sfx.upgrade(); renderUpg(); const el = $(`#upgList .dk-s[data-k="${d[i]}"]`); if (el) { gsap.fromTo(el, { scale: 1.35 }, { scale: 1, duration: .45, ease: 'back.out(3)' }); sparks(el, 10); } return; }
    upgSel = 'h:' + k; heroSheet();
  });
  $('#upgList').querySelectorAll('.dk-r .em').forEach(b => b.onclick = () => toast('Нажми на героя ниже и выбери «В отряд»'));
  const dx = $('#upgList .dk-x'); if (dx) dx.onclick = () => { swapK = null; sfx.click(); renderUpg(); };
}
function closeSheet(now) { const P = $('#upgPanel'); if (!P.classList.contains('open')) return; if (now) { P.classList.remove('open'); $('#upgDim').classList.remove('open'); return; } gsap.to('#upgPanel .us', { y: '100%', duration: .2, ease: 'power2.in', onComplete: () => { P.classList.remove('open'); $('#upgDim').classList.remove('open'); } }); }
function heroSheet(keep) {
  const m = meta.get(), items = upgItems(), it = items.find(x => x.id === upgSel); if (!it) return;
  const can = it.kind === 'hero' ? it.own && !it.max && it.have >= it.need && m.coins >= it.c : !it.max && m.coins >= it.c, P = $('#upgPanel');
  let rows;
  if (it.kind === 'hero') { const H = it.H, L = Math.max(1, it.l), d0 = Math.round(H.dmg * (1 + HERO_BONUS * (L - 1))), d1 = Math.round(H.dmg * (1 + HERO_BONUS * L));
    rows = [['s_dmg', 'Урон', d0, it.max || !it.own ? '' : '+' + (d1 - d0)], ['s_speed', 'Удар/сек', H.rate.toFixed(1), ''], ['s_range', 'Дальность', H.range, ''], ['coin', 'Цена найма', H.cost, '']]; }
  else rows = [['s_up', 'Сейчас', it.l ? it.F.txt(it.l) : 'без бонуса', ''], ['s_up', 'Дальше', it.max ? '—' : it.F.txt(it.l + 1), '']];
  let btn;
  if (it.kind === 'hero' && !it.own) btn = `<button class="us-go shop">Найти в сундуках</button>`;
  else if (it.max) btn = '<div class="us-go max">МАКСИМУМ</div>';
  else if (it.kind === 'hero' && it.have < it.need) btn = `<button class="us-go no shop">Нужно карт: ${it.have}/${it.need} · в Лавку</button>`;
  else btn = `<button class="us-go up ${can ? '' : 'no'}"><span>${can ? 'УЛУЧШИТЬ' : 'НЕ ХВАТАЕТ'}</span><span class="pr">${COIN}${fmt(it.c)}</span></button>`;
  P.style.setProperty('--rc', it.col);
  P.innerHTML = `<div class="us"><button class="us-x" aria-label="Закрыть"></button>
    <div class="us-top"><div class="hc-c big ${it.own ? '' : 'locked'}"><div class="hc-a">${it.art}</div>${it.l ? `<span class="hc-l">${it.l}</span>` : ''}</div>
      <div class="us-h"><b>${it.name}</b><span class="rar">${it.kind === 'hero' ? it.rar + (it.own ? ' · ур. ' + it.l : ' · не найден') : it.rar}</span>${it.kind === 'hero' ? `<p>${it.H.desc}</p>` : ''}</div></div>
    <div class="us-st">${rows.map(r => `<div><img src="/art/ui/${r[0]}.webp?v=${AV}" alt=""><span>${r[1]}</span><b>${r[2]}${r[3] ? `<em>${r[3]}</em>` : ''}</b></div>`).join('')}</div>
    <div class="us-b">${it.kind === 'hero' && it.own ? `<button class="dk-t ${it.inDeck ? 'on' : ''}">${it.inDeck ? 'Из отряда' : meta.deck().length >= 6 ? 'Заменить' : 'В отряд'}</button>` : ''}${btn}</div></div>`;
  P.classList.add('open'); $('#upgDim').classList.add('open');
  if (!keep) gsap.fromTo('#upgPanel .us', { y: '100%' }, { y: 0, duration: .3, ease: 'power3.out' });
  P.querySelector('.us-x').onclick = () => { sfx.click(); closeSheet(); };
  const dt = P.querySelector('.dk-t');
  if (dt) dt.onclick = () => {
    let d = meta.deck(); if (d.includes(it.k)) { if (d.length <= 1) { toast('В отряде должен быть хотя бы один герой'); sfx.deny(); return; } d = d.filter(x => x !== it.k); meta.setDeck(d); sfx.click(); renderUpg(); heroSheet(true); return; }
    if (d.length < 6) { d.push(it.k); meta.setDeck(d); sfx.upgrade(); renderUpg(); heroSheet(true); toast(`${it.name} в отряде`); return; }
    swapK = it.k; sfx.click(); closeSheet(true); renderUpg(); $('#upgList').scrollTo({ top: 0, behavior: 'smooth' });
  };
  const sh = P.querySelector('.us-go.shop'); if (sh) sh.onclick = () => { sfx.click(); upgTab = 'shop'; renderUpg(); };
  const go = P.querySelector('.us-go.up');
  if (go) go.onclick = () => {
    const ok = it.kind === 'hero' ? meta.levelHero(it.k) : meta.buyFort(it.k);
    if (!ok) { toast(`Нужно ещё ${fmt(it.c - meta.get().coins)} монет`); sfx.deny(); deny(go); haptic('err'); return; }
    sfx.upgrade(); haptic('medium'); renderUpg(); heroSheet(true);
    const big = $('#upgPanel .hc-c'); if (big) { gsap.fromTo(big, { scale: 1.15, filter: 'brightness(1.6)' }, { scale: 1, filter: 'brightness(1)', duration: .55, ease: 'back.out(3)' }); sparks(big); }
    toast(it.kind === 'hero' ? `${it.name}: уровень ${it.l + 1}!` : `${it.name}: улучшено!`);
  };
}
function sparks(el, n = 16) { const r = el.getBoundingClientRect(); for (let q = 0; q < n; q++) { const sp = document.createElement('i'); sp.className = 'spark'; sp.style.left = r.left + r.width / 2 + 'px'; sp.style.top = r.top + r.height * .4 + 'px'; document.body.appendChild(sp); const a = Math.random() * 6.28, d = 50 + Math.random() * 70; gsap.to(sp, { x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: .3, duration: .7, ease: 'power2.out', onComplete: () => sp.remove() }); } }
document.querySelectorAll('.u-tab').forEach(t => t.onclick = () => { upgTab = t.dataset.t; upgSel = null; sfx.click(); renderUpg(); gsap.fromTo('#upgList > *', { y: 16, opacity: 0 }, { y: 0, opacity: 1, stagger: .03, duration: .3 }); });
$('#upgBack').onclick = () => { sfx.click(); closeSheet(true); $('#upg').classList.remove('show'); upgFrom === 'modes' ? showModes() : upgFrom === 'levels' ? showLevels() : showMenu(); };
$('#bUpg').onclick = () => { sfx.unlock(); sfx.click(); if (upgTab === 'shop') upgTab = 'hero'; showUpg(); };
document.querySelectorAll('.gem-buy').forEach(b => b.onclick = () => { sfx.unlock(); sfx.click(); if (b.closest('#upg')) { upgTab = 'shop'; renderUpg(); return; } openShop(b.closest('#modes') ? 'modes' : 'menu'); });
$('#upgDim').onclick = () => closeSheet();
$('#bSound').onclick = () => { sfx.toggle(); $('#bSound').classList.toggle('off', sfx.muted); };
$('#bLang').textContent = LANG === 'ru' ? 'EN' : 'RU';
$('#bLang').onclick = () => { sfx.click(); setLang(LANG === 'ru' ? 'en' : 'ru'); };
function howTo() {
  if (S) S.paused = true;
  modal(`<h2>КАК ИГРАТЬ</h2><ol>
    <li><b>Покупай героев</b> в карточках внизу — сам выбираешь кого. Нажми пустую площадку, чтобы поставить героя именно туда.</li>
    <li><b>Перетащи</b> героя на такого же с теми же звёздами — сольются в одного, почти вдвое сильнее.</li>
    <li><b>Нажми на героя</b> — там «Усилить всех»: урон всех героев этого вида +25% до конца боя. И продажа.</li>
    <li>Не пускай нежить к замку. Чем больше жизней осталось — тем больше звёзд за уровень.</li></ol>
    <button class="big" id="bOk">ПОНЯТНО</button>`);
}
// ---------- juicy UI: springy presses + screen transitions ----------
const PRESS = 'button, .hc, .cs, .mc2, .sh-c, .dk-s, .lv, .sx, .res.gem-buy, .pl.gem-buy';
let pressEl = null;
document.addEventListener('pointerdown', e => { const el = e.target.closest(PRESS); if (!el || el.closest('#game, #dock, #hud') || el.disabled) return; pressEl = el; gsap.to(el, { scale: .92, duration: .09, ease: 'power2.out', overwrite: 'auto' }); }, { passive: true });
const release = () => { if (!pressEl) return; gsap.to(pressEl, { scale: 1, duration: .5, ease: 'elastic.out(1.15,.4)', overwrite: 'auto' }); pressEl = null; };
document.addEventListener('pointerup', release, { passive: true }); document.addEventListener('pointercancel', release, { passive: true });
const SCR = ['menu', 'upg', 'modes', 'lb', 'levels', 'draft'];
const BACKS = [['draft', '#drBack'], ['upg', '#upgBack'], ['lb', '#lbBack'], ['modes', '#modesBack'], ['levels', '#lvBack']];
function syncTgBack() { const bb = tg?.BackButton; if (!bb) return; const on = BACKS.some(([id]) => $('#' + id)?.classList.contains('show')); try { on ? bb.show() : bb.hide(); } catch (e) { } }
try { tg?.BackButton?.onClick(() => {
  if ($('#upgPanel').classList.contains('open')) return closeSheet();
  if ($('#modal').classList.contains('show') || $('#chestOpen').classList.contains('show')) return;
  const hit = BACKS.find(([id]) => $('#' + id)?.classList.contains('show')); if (hit) $(hit[1]).click();
}); } catch (e) { }
new MutationObserver(ms => ms.forEach(m => { const el = m.target; if (!SCR.includes(el.id)) return; const on = el.classList.contains('show'); if (on && !el._on) gsap.fromTo(el, { opacity: 0, y: 14, scale: .985 }, { opacity: 1, y: 0, scale: 1, duration: .3, ease: 'power3.out', clearProps: 'transform' }); el._on = on; syncTgBack(); }))
  .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
// ---------- secret code: 5 taps on the crest -> full reset + crystals ----------
let crestN = 0, crestT = 0;
$('.m-crest').onclick = () => { const t = Date.now(); crestN = t - crestT < 900 ? crestN + 1 : 1; crestT = t; if (crestN >= 5) { crestN = 0; codeModal(); } };
function codeModal() {
  modal(`<h2>Код</h2><input id="cdIn" class="cd-in" autocomplete="off" autocapitalize="characters" placeholder="Введи код"><button class="big btn-y" id="cdOk">ОК</button><button class="ghost" id="cdNo" style="width:100%">Отмена</button>`);
  $('#cdNo').onclick = closeModal;
  $('#cdOk').onclick = async () => {
    const v = $('#cdIn').value.trim().toUpperCase(), buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)), h = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (h !== '3cfdbaa98f4a552ab128507917fcf65bdf78cb1d9d82d8dee044a037d96b399c') { toast('Неверный код'); sfx.deny(); return; }
    Object.keys(localStorage).filter(k => k.startsWith('rb_') && k !== 'rb_mute').forEach(k => localStorage.removeItem(k));
    const m = meta.get(); m.gems = 500000; m.coins = 500000; meta.save(m); location.reload();
  };
}
$('#bHow').onclick = () => { sfx.unlock(); sfx.click(); startTutorial(); };

// ---------- interactive tutorial: Captain Bram walks a newcomer through the first battle ----------
const CO = { on: false, i: -1, T: null };
const m2s = (x, y) => [F.x + x * F.s, F.y + y * F.s];
const slotRect = i => { const [x, y] = m2s(SLOTS[i][0], SLOTS[i][1] - 50); const r = 70 * F.s; return { x: x - r, y: y - r * 1.2, w: r * 2, h: r * 2.1 }; };
const elRect = sel => { const e = $(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left - 6, y: r.top - 6, w: r.width + 12, h: r.height + 12 }; };
const heroSlots = (f = () => true) => S.heroes.map((h, i) => h && f(h) ? i : -1).filter(i => i >= 0);
const CSTEPS = [
  { text: 'Капитан, беда! Нежить выходит из этих ворот и идёт по дороге вниз, к нашему замку. Каждый враг, дошедший до замка, — минус жизнь.', rect: () => { const [x, y] = m2s(380, 70); return { x: x - 110 * F.s, y: y - 90 * F.s, w: 220 * F.s, h: 170 * F.s }; }, tap: true },
  { text: 'Наймём защитника. Возьми карточку «Рыцарь» и перетащи её на каменную площадку у дороги.', rect: () => elRect('.card[data-k="knight"]'), drag: () => [elRect('.card[data-k="knight"]'), slotRect(2)], done: () => heroSlots().length >= 1 },
  { text: 'Отлично! Найми ещё одного Рыцаря. Можно просто нажать на карточку — он встанет на свободное место.', rect: () => elRect('.card[data-k="knight"]'), tapHint: () => elRect('.card[data-k="knight"]'), done: () => heroSlots(h => h.type === 'knight').length >= 2 || heroSlots(h => h.star >= 2).length },
  { text: 'Главный секрет: перетащи одного Рыцаря на другого. Два одинаковых героя сливаются в одного — почти вдвое сильнее!', rect: () => { const a = heroSlots(h => h.type === 'knight'); return a.length ? slotRect(a[a.length - 1]) : null; }, drag: () => { const a = heroSlots(h => h.type === 'knight'); return a.length >= 2 ? [slotRect(a[1]), slotRect(a[0])] : null; }, done: () => heroSlots(h => h.star >= 2).length > 0 },
  { text: 'Видишь две звезды под героем? Это его сила. Теперь жми «Начать» — пойдёт первая волна!', rect: () => elRect('#bNext'), tapHint: () => elRect('#bNext'), done: () => S.phase === 'wave' },
  { text: 'Герои бьют сами. За каждого убитого — золото. Нанимай и сливай героев прямо во время боя.', auto: 5 },
  { text: 'Нажми на своего героя — откроется карточка: там его урон, усиление и продажа.', rect: () => { const a = heroSlots(); return a.length ? slotRect(a[0]) : null; }, tapHint: () => { const a = heroSlots(); return a.length ? slotRect(a[0]) : null; }, done: () => $('#info').classList.contains('show') },
  { text: '«Усилить» добавляет урон всем героям этого вида до конца боя. Держи замок — чем больше жизней сохранишь, тем больше звёзд!', tap: true, last: true },
];
function coachStart() { CO.on = true; CO.i = -1; $('#coach').classList.add('show'); coachNext(); }
function coachEnd() { CO.on = false; clearInterval(CO.T); $('#coach').classList.remove('show'); LS.set('rb_tut3', 1); if (S) S.paused = false; }
function coachNext() {
  CO.i++; const st = CSTEPS[CO.i]; if (!st || !S) return coachEnd();
  const box = $('#coach'); box.classList.toggle('tap', !!st.tap);
  $('#coTxt').textContent = st.text; $('#coNext').textContent = st.last ? 'В бой!' : st.tap ? 'Дальше' : 'Пропустить обучение';
  gsap.fromTo('#coBub', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: .35, ease: 'back.out(2)' });
  clearInterval(CO.T); let t0 = performance.now();
  CO.T = setInterval(() => {
    if (!CO.on) return clearInterval(CO.T);
    const r = st.rect?.(), hole = $('#coHole');
    if (r) { hole.style.display = 'block'; Object.assign(hole.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); } else hole.style.display = 'none';
    box.classList.toggle('dim', !!r);
    const bub = $('#coBub'), dockTop = $('#dock').getBoundingClientRect().top, low = r && r.y < dockTop - 10 && r.y + r.h / 2 > innerHeight * .45; bub.classList.toggle('low', !!low);
    const hand = $('#coHand'), k = ((performance.now() - t0) / 1600) % 1;
    const dr = st.drag?.(), th = st.tapHint?.();
    if (dr && dr[0] && dr[1]) { const e = Math.min(1, Math.max(0, (k - .15) / .6)), q = e * e * (3 - 2 * e), a = dr[0], b = dr[1];
      const x = a.x + a.w / 2 + (b.x + b.w / 2 - a.x - a.w / 2) * q, y = a.y + a.h / 2 + (b.y + b.h / 2 - a.y - a.h / 2) * q;
      hand.style.display = 'block'; hand.style.opacity = k > .85 ? (1 - k) / .15 : 1; hand.style.transform = `translate(${x - 18}px, ${y - 6}px) scale(${k < .15 ? 1.1 - k : .95})`; }
    else if (th) { hand.style.display = 'block'; hand.style.opacity = 1; const p = Math.sin(k * Math.PI * 2); hand.style.transform = `translate(${th.x + th.w / 2 - 18}px, ${th.y + th.h * .55 + 8 * p}px) scale(${1 - .06 * p})`; }
    else hand.style.display = 'none';
    if (st.done?.()) coachNext();
    else if (st.auto && performance.now() - t0 > st.auto * 1000) coachNext();
  }, 1000 / 30);
}
$('#coNext').onclick = e => { e.stopPropagation(); sfx.click(); const st = CSTEPS[CO.i]; if (st?.tap) coachNext(); else coachEnd(); };
$('#coach').addEventListener('click', () => { const st = CSTEPS[CO.i]; if (CO.on && st?.tap) { sfx.click(); coachNext(); } });
function startTutorial() { $('#menu').classList.remove('show'); newGame(0, { id: 'campaign' }); setTimeout(coachStart, 350); }
// ---------- chests, keys, daily quests ----------
function afterBattle(win, stars) {                                   // quests + win streak; returns a small html line for the result modal
  if (!S) return '';
  ev(win ? 'win' : 'lose', { lv: S.li + 1, stars, wave: S.wave, kills: S.kills });
  meta.track('kill', S.kills); if (S.merges) meta.track('merge', S.merges); if (S.spells) meta.track('spell', S.spells); if (S.bossKills) meta.track('boss', S.bossKills);
  if (win) { meta.track('win'); if (stars >= 3) meta.track('star3'); }
  const st = meta.streak(win);
  return st.key ? `<p class="md-key"><img src="/art/ui/key.webp?v=${AV}" alt="">Серия из ${st.streak} побед — +1 ключ!</p>` : win && st.streak > 1 ? `<p class="md-key dim">Серия побед: ${st.streak} · каждые 3 подряд — ключ</p>` : '';
}
const fmtLeft = ms => { const m = Math.ceil(ms / 6e4); return m >= 60 ? `${Math.floor(m / 60)} ч ${m % 60 ? (m % 60) + ' мин' : ''}` : `${m} мин`; };
let chestSig = '';
function renderChests() {
  const m = meta.get(), row = $('#chestRow'); if (!row) return;
  const sig = [0, 1, 2, 3].map(i => { const c = m.chests[i]; return c ? `${c.t}:${c.u ? (c.u <= Date.now() ? 'R' : 'G' + fmtLeft(c.u - Date.now())) : 'N'}:${meta.canMerge(i) >= 0}` : '-'; }).join('|') + LANG;
  { const q = meta.quests(), qn = q.list.filter(x => x.prog >= x.goal && !x.claimed).length; $('#questDot')?.classList.toggle('on', qn > 0); }
  if (sig === chestSig && row.children.length) return; chestSig = sig;
  row.innerHTML = [0, 1, 2, 3].map(i => {
    const c = m.chests[i]; if (!c) return `<button class="cs empty" data-i="${i}"><span>Пусто</span><small>побеждай</small></button>`;
    const C = CHESTS[c.t], ready = c.u && c.u <= Date.now(), going = c.u && !ready, mg = meta.canMerge(i) >= 0;
    return `<button class="cs ${ready ? 'ready' : ''} ${going ? 'going' : ''} cs-${c.t}" data-i="${i}"><img src="/art/ui/${C.img}.webp?v=${AV}" alt="">${mg ? '<i class="mg">×2</i>' : ''}<b>${ready ? 'ОТКРЫТЬ' : going ? fmtLeft(c.u - Date.now()) : C.name}</b></button>`;
  }).join('');
  row.querySelectorAll('.cs:not(.empty)').forEach(b => b.onclick = () => { sfx.click(); chestModal(+b.dataset.i); });
  row.querySelectorAll('.cs.empty').forEach(b => b.onclick = () => { sfx.click(); openShop(); });
}
setInterval(() => { if ($('#menu').classList.contains('show')) renderChests(); }, 15000);
function chestModal(i) {
  const m = meta.get(), c = m.chests[i]; if (!c) return; const C = CHESTS[c.t], ready = c.u && c.u <= Date.now(), going = c.u && !ready, j = meta.canMerge(i), busy = m.chests.some(o => o && o.u && o.u > Date.now());
  const odds = C.odds.map((v, r) => v ? `<span style="--rc:${RAR_COL[r]}">${RAR_NAME[r]} ${v}%</span>` : '').join('');
  modal(`<div class="res-top win"><img class="chest-big" src="/art/ui/${C.img}.webp?v=${AV}" alt=""><span class="md-kick">СУНДУК</span></div><h2 class="win ch-t">${C.name.toUpperCase()}</h2>
    <div class="ch-in"><span>${COIN}${C.coins[0]}${C.coins[1] !== C.coins[0] ? '–' + C.coins[1] : ''}</span><span><img src="/art/ui/cardback.webp?v=${AV}" alt="">${C.cards} карт</span></div>
    <div class="ch-odds">${odds}</div>${C.sure != null ? `<p class="md-line">Гарантированно: ${RAR_NAME[C.sure].toLowerCase()} герой</p>` : ''}
    ${ready ? '<button class="big btn-y" id="chOpen">ОТКРЫТЬ!</button>' : `
      <button class="big btn-y" id="chKey" ${m.keys ? '' : 'disabled'}><img src="/art/ui/key.webp?v=${AV}" alt="">КЛЮЧОМ <small>×${m.keys}</small></button>
      <div class="m-row">${going ? `<button class="btn-b" disabled>Осталось ${fmtLeft(c.u - Date.now())}</button>` : `<button class="btn-b" id="chTime" ${busy ? 'disabled' : ''}>${busy ? 'Другой уже открывается' : 'Таймер · ' + fmtLeft(C.min * 6e4)}</button>`}<button class="btn-b" id="chGems"><img src="/art/ui/gem.webp?v=${AV}" alt="">${meta.speedCost(i)}</button></div>`}
    ${j >= 0 ? `<button class="btn-g" id="chMerge">Слить два сундука → ${CHESTS[C.next].name}</button>` : C.next ? `<p class="md-line dim">Получи второй такой же — сможешь слить их в ${CHESTS[C.next].name.toLowerCase()}</p>` : ''}
    <button class="ghost" id="chClose" style="width:100%">Закрыть</button>`);
  $('#mdBox').classList.add('result');
  const bind = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  bind('chClose', () => { closeModal(); renderChests(); });
  bind('chOpen', () => doOpen(i, 'time'));
  bind('chKey', () => doOpen(i, 'key'));
  bind('chGems', () => { if (meta.gems() < meta.speedCost(i)) { toast('Не хватает кристаллов'); sfx.deny(); return; } doOpen(i, 'gems'); });
  bind('chTime', () => { if (meta.startUnlock(i)) { sfx.click(); toast(`Сундук откроется через ${fmtLeft(C.min * 6e4)}`); closeModal(); renderChests(); } });
  bind('chMerge', () => { if (meta.merge(i)) { sfx.upgrade(); haptic('medium'); closeModal(); renderChests(); const el = $(`#chestRow .cs[data-i="${i}"]`); if (el) { gsap.fromTo(el, { scale: 1.3 }, { scale: 1, duration: .5, ease: 'back.out(3)' }); sparks(el); } toast(`Слияние! Теперь это ${CHESTS[C.next].name.toLowerCase()} сундук`); } });
}
function doOpen(i, how) {
  const loot = meta.open(i, how); if (!loot) { toast(how === 'key' ? 'Нет ключей — выполняй задания дня' : 'Пока нельзя открыть'); sfx.deny(); return; }
  meta.track('chest'); ev('chest', { t: loot.t, from: loot.from, how, fresh: loot.fresh }); closeModal(); resBar(); renderChests(); chestOpenFx(loot);
}
function chestOpenFx(loot) {
  const C = CHESTS[loot.t], box = $('#chestOpen'), items = Object.entries(loot.cards), total = items.reduce((a, [, n]) => a + n, 0);
  box.classList.add('show'); box.classList.remove('sum'); let step = -1, busy = true, remain = total;
  gsap.fromTo(box, { opacity: 0 }, { opacity: 1, duration: .25 });
  $('#coStage').innerHTML = `<div class="co-rays"></div><div class="co-glow"></div><div class="co-show"></div>
    <div class="co-spin"><b class="co-tier">${CHESTS[loot.from || loot.t].name}</b><div class="co-pips"><i></i><i></i><i></i></div><small>Нажимай — сундук может улучшиться!</small></div>
    <div class="co-base"><div class="co-shine"></div><img class="co-chest" src="/art/ui/${CHESTS[loot.from || loot.t].img}.webp?v=${AV}" alt=""><span class="co-cnt">${total}</span></div><button class="co-skip">Пропустить »</button>`;
  $('#coTap').textContent = 'Нажми на сундук';
  let sp = loot.path ? 0 : 3;
  $('#coStage .co-skip').onclick = e => { e.stopPropagation(); if (box.classList.contains('sum')) return; gsap.globalTimeline.getChildren(true, true, true).forEach(t => t.progress && t.progress(1)); sp = 3; busy = false; step = items.length; summary(); };
  const cnt = () => { const c = $('#coStage .co-cnt'); if (!c) return; c.textContent = remain; c.classList.toggle('z', remain <= 0); gsap.fromTo(c, { scale: 1.5 }, { scale: 1, duration: .35, ease: 'back.out(3)' }); };
  const bump = (k = 1) => gsap.timeline().to('.co-chest', { scaleY: 1 - .12 * k, scaleX: 1 + .1 * k, duration: .07 }).to('.co-chest', { scaleY: 1, scaleX: 1, duration: .45, ease: 'elastic.out(1.2,.35)' });
  const flash = (o = .9) => { const f = document.createElement('div'); f.className = 'co-flash'; box.appendChild(f); gsap.fromTo(f, { opacity: o }, { opacity: 0, duration: .45, ease: 'power2.out', onComplete: () => f.remove() }); };
  const away = () => { const old = $('#coStage .co-show > *'); if (old) gsap.to(old, { x: -window.innerWidth * .7, y: -80, rotation: -18, opacity: 0, duration: .32, ease: 'power2.in', onComplete: () => old.remove() }); };
  gsap.timeline({ onComplete: () => { busy = false; gsap.to('.co-chest', { y: -6, duration: .9, yoyo: true, repeat: -1, ease: 'sine.inOut' }); } })
    .fromTo('.co-base', { y: -window.innerHeight }, { y: 0, duration: .45, ease: 'power2.in' })
    .add(() => { haptic('medium'); bump(1.4); }).fromTo('.co-glow', { scale: .3, opacity: 0 }, { scale: 1, opacity: 1, duration: .5 });
  const pop = html => {                                       // a reward flies out of the chest and lands in the middle
    away(); const el = document.createElement('div'); el.className = 'co-item'; el.innerHTML = html; $('#coStage .co-show').appendChild(el);
    const cb = $('#coStage .co-chest').getBoundingClientRect(), sb = $('#coStage .co-show').getBoundingClientRect();
    return gsap.timeline().fromTo(el, { x: 0, y: cb.top - sb.top - sb.height * .35, scale: .15, rotation: 0, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .5, ease: 'back.out(1.5)' });
  };
  const summary = () => {
    busy = true; away(); box.classList.add('sum'); const sk = $('#coStage .co-skip'); if (sk) sk.remove(); gsap.to('.co-spin', { opacity: 0, duration: .2 });
    gsap.killTweensOf('.co-chest'); gsap.to('#coStage .co-base', { y: 260, opacity: 0, duration: .3, ease: 'power2.in' });
    const tiles = [].concat(items.map(([k, n]) => { const r = RARITY[k], cv = loot.conv && loot.conv[k];
      return `<div class="cs-t" style="--rc:${RAR_COL[r]}"><div class="hc-c"><div class="hc-a"><img class="sx-hero ${k}" src="/art/card/${k}.webp?v=${AV}" alt=""></div></div><b>×${n}</b>${loot.fresh.includes(k) ? '<i>NEW</i>' : cv ? '<i class="cv">→ награда</i>' : ''}</div>`; }));
    const conv = Object.values(loot.conv || {}).reduce((a, c) => (a.c += c.coins, a.g += c.gems, a.k += c.keys, a), { c: 0, g: 0, k: 0 });
    $('#coTap').textContent = '';
    const S2 = document.createElement('div'); S2.className = 'co-sum';
    S2.innerHTML = `<h3>${C.name} сундук</h3><p class="cs-coins">${COIN}<b>+${fmt(loot.coins)}</b> монет</p><div class="cs-g">${tiles.join('')}</div>${conv.c ? `<p class="cs-cv">За лишние карты: ${COIN}+${fmt(conv.c)}${conv.g ? ` <img src="/art/ui/gem.webp?v=${AV}" alt="">+${conv.g}` : ''}${conv.k ? ` <img src="/art/ui/key.webp?v=${AV}" alt="">+${conv.k}` : ''}</p>` : ''}<button class="big btn-y" id="coOk">ОК</button>`;
    box.appendChild(S2);
    gsap.fromTo(S2, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .35, ease: 'power3.out' });
    gsap.fromTo(S2.querySelectorAll('.cs-t'), { scale: .3, opacity: 0 }, { scale: 1, opacity: 1, duration: .4, stagger: .06, ease: 'back.out(2)', delay: .15 });
    $('#coOk').onclick = e => { e.stopPropagation(); sfx.click(); gsap.to(box, { opacity: 0, duration: .25, onComplete: () => { box.classList.remove('show', 'sum'); box.style.opacity = ''; S2.remove(); box.onclick = null; renderChests(); resBar(); } }); if (loot.fresh.length) toast(`Новый герой: ${loot.fresh.map(k => HEROES[k].name).join(', ')}!`); };
  };
  const spin = () => {                                   // one lucky spin: may lift the chest a tier
    busy = true; const from = loot.path[sp], to = loot.path[sp + 1]; sp++;
    const pip = document.querySelectorAll('.co-pips i')[sp - 1]; gsap.killTweensOf('.co-chest');
    const tl = gsap.timeline({ onComplete: () => { busy = false; if (sp >= 3) { gsap.to('.co-spin', { opacity: 0, y: -20, duration: .25 }); $('#coTap').textContent = 'Открыть!'; } } });
    tl.to('.co-chest', { y: -40, scale: 1.08, duration: .16, ease: 'power2.out' }).to('.co-chest', { rotation: 360, duration: .32, ease: 'power2.inOut' }, '<')
      .to('.co-chest', { y: 0, scale: 1, duration: .22, ease: 'bounce.out' }).set('.co-chest', { rotation: 0 });
    if (to !== from) {
      tl.add(() => { flash(.85); haptic('heavy'); sfx.win(); pip.classList.add('up'); const img = $('#coStage .co-chest'); img.src = `/art/ui/${CHESTS[to].img}.webp?v=${AV}`; $('.co-tier').textContent = CHESTS[to].name; sparks($('#coStage .co-base'), 22);
        const t = document.createElement('div'); t.className = 'co-up'; t.textContent = 'УЛУЧШЕНО!'; $('#coStage').appendChild(t); gsap.fromTo(t, { scale: 2.4, opacity: 0 }, { scale: 1, opacity: 1, duration: .35, ease: 'back.out(3)' }); gsap.to(t, { opacity: 0, y: -30, delay: .9, duration: .3, onComplete: () => t.remove() }); }, '-=.2')
        .fromTo('.co-tier', { scale: 1.6 }, { scale: 1, duration: .4, ease: 'back.out(3)' });
    } else tl.add(() => { pip.classList.add('no'); sfx.click(); }, '-=.2');
  };
  const next = () => {
    if (busy) return;
    if (sp < 3) { haptic('light'); spin(); return; }
    step++; haptic('light');
    if (step === 0) {                                       // shake, burst open, coins pour out
      busy = true; sfx.click(); gsap.killTweensOf('.co-chest');
      gsap.timeline({ onComplete: () => {
        flash(); haptic('heavy'); sfx.coin(); bump(1.6); $('.co-rays').classList.add('on'); $('.co-glow').classList.add('on'); $('#coStage .co-base').classList.add('open');
        pop(`<div class="co-coin">${COIN}<b>+0</b><small>монет</small></div>`).add(() => { busy = false; });
        const o = { v: 0 }; gsap.to(o, { v: loot.coins, duration: .8, ease: 'power2.out', onUpdate: () => { const b = $('.co-coin b'); if (b) b.textContent = '+' + Math.round(o.v); } });
        for (let q = 0; q < 10; q++) { const c = document.createElement('img'); c.src = `/art/ui/coin.webp?v=${AV}`; c.className = 'co-fly'; $('#coStage').appendChild(c);
          gsap.fromTo(c, { x: 0, y: 0, scale: .4 }, { x: (Math.random() - .5) * 260, y: -120 - Math.random() * 160, rotation: Math.random() * 360, duration: .5, ease: 'power2.out', delay: q * .02 });
          gsap.to(c, { y: '+=320', opacity: 0, duration: .5, ease: 'power2.in', delay: .5 + q * .02, onComplete: () => c.remove() }); }
        $('#coTap').textContent = 'Дальше';
      } })
        .to('.co-chest', { rotation: -7, duration: .04 }).to('.co-chest', { rotation: 7, duration: .04, yoyo: true, repeat: 5 })
        .to('.co-chest', { rotation: 0, scale: 1.18, duration: .16, ease: 'power2.in' }).to('.co-chest', { scale: 1, duration: .01 });
      return;
    }
    if (step <= items.length) {
      busy = true;
      const [k, n] = items[step - 1], r = RARITY[k], fresh = loot.fresh.includes(k), H = HEROES[k], m = meta.get(), l = m.hero[k], need = l < HERO_MAX ? CARDS_NEED[r][l - 1] : 0, cv = loot.conv && loot.conv[k];
      remain -= n; cnt(); bump(); $('.co-rays').className = `co-rays on r${r}`; $('.co-glow').className = `co-glow on r${r}`;
      if (r >= 2) { flash(.7); haptic('heavy'); }
      const t = pop(`<div class="co-card" style="--rc:${RAR_COL[r]}">${r >= 2 ? `<div class="co-pillar r${r}"></div>` : ''}<div class="hc-c co-hc"><div class="hc-a"><img class="sx-hero ${k}" src="/art/card/${k}.webp?v=${AV}" alt=""></div><span class="hc-l">${l}</span><b class="co-n">×${n}</b></div>
        <span class="co-nm">${H.name}</span><span class="co-r">${RAR_NAME[r]}</span>${cv ? `<span class="co-cv"><b>МАКС. УРОВЕНЬ</b><span>${cv.cards} карт → ${COIN}+${cv.coins}${cv.gems ? ` <img src="/art/ui/gem.webp?v=${AV}" alt="">+${cv.gems}` : ''}${cv.keys ? ` <img src="/art/ui/key.webp?v=${AV}" alt="">+${cv.keys}` : ''}</span></span>` : fresh ? '<span class="co-new">НОВЫЙ ГЕРОЙ!</span>' : need ? `<span class="co-p"><i style="width:${Math.min(100, (m.cards[k] || 0) / need * 100)}%"></i><em>${m.cards[k] || 0}/${need}</em></span>` : ''}</div>`);
      t.fromTo('.co-item:last-child .co-hc', { scaleX: 0 }, { scaleX: 1, duration: .32, ease: 'back.out(2)' }, .12)
        .fromTo('.co-item:last-child .co-card > :not(.co-hc):not(.co-pillar)', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: .25, stagger: .05 }, '-=.15')
        .add(() => { busy = false; });
      if (fresh) t.fromTo('.co-item:last-child .co-new', { scale: 2.2 }, { scale: 1, duration: .4, ease: 'back.out(3)' }, '-=.1');
      if (fresh || r >= 2) { setTimeout(() => { const c = $('.co-item:last-child .hc-c'); if (c) sparks(c, 26); }, 450); sfx.win(); } else sfx.upgrade();
      $('#coTap').textContent = step < items.length ? 'Дальше' : 'Итог'; return;
    }
    summary();
  };
  box.onclick = next;
}
const Q_IC = { win: 'crest', kill: 's_dmg', merge: 'u_forge', star3: 'star', endless: 'm_endless', chest: 'c_wood', boss: 'm_boss', spell: 'i_meteor' };
function questsHtml() {
  const q = meta.quests();
  return `<div class="qb"><div class="qb-h"><img src="/art/ui/key.webp?v=${AV}" alt=""><b>Задания дня</b><small>за каждое: ключ + 60 монет</small></div>
    ${q.list.map((x, i) => { const ok = x.prog >= x.goal; return `<div class="qr ${x.claimed ? 'done' : ''}"><img src="/art/ui/${Q_IC[x.id] || 'crest'}.webp?v=${AV}" alt=""><div class="qt"><span>${x.txt}</span><i><em style="width:${Math.min(100, x.prog / x.goal * 100)}%"></em></i></div><s>${Math.min(x.prog, x.goal)}/${x.goal}</s>${x.claimed ? '<b class="ok"></b>' : `<button class="qc ${ok ? 'can' : ''}" data-q="${i}">${ok ? 'ЗАБРАТЬ' : '<img src="/art/ui/key.webp?v=' + AV + '" alt="">'}</button>`}</div>`; }).join('')}</div>`;
}
// ---------- modes: results, records, leaderboard API, screens ----------
const BOT = 'LastBastion_app';
const initData = () => tg?.initData || '';
async function api(path, body) {
  try { const r = await fetch('/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return r.ok ? await r.json() : null; } catch (e) { return null; }
}
function lbSend(kind, period, value, extra = '') { if (initData()) api('score', { init: initData(), kind, period, value: Math.round(value), extra }); }
// ---------- server sync: progress snapshot, events, gifts from the admin panel ----------
const EVQ = []; let syncT = null;
function ev(t, d = {}) { if (!initData()) return; EVQ.push({ t, d, ts: Math.floor(Date.now() / 1000) }); clearTimeout(syncT); syncT = setTimeout(syncNow, 4000); }
function snap() { const m = meta.get(), P = prog(); return { coins: m.coins, gems: m.gems, keys: m.keys, heroes: meta.owned().length, hero: m.hero, fort: m.fort, level: Object.keys(P).length, stars: starSum(), opened: m.opened || 0, deck: meta.deck(), endless: REC().endless || 0, streak: m.streak || 0, lang: LANG }; }
function syncNow(extra = {}) { if (!initData()) return Promise.resolve(); const events = EVQ.splice(0); return api('sync', { init: initData(), snap: snap(), events, ...extra }); }
function applyGrants(list) {
  if (!list || !list.length) return; const ack = []; let txt = [];
  for (const g of list) { if (g.gems) { meta.addGems(g.gems); txt.push(`💎 ${g.gems}`); } if (g.coins) { meta.add(g.coins); txt.push(`🪙 ${g.coins}`); } if (g.keys) { meta.addKeys(g.keys); txt.push(`🔑 ${g.keys}`); } if (g.chest && CHESTS[g.chest]) { meta.giveChest(g.chest); txt.push(`сундук «${CHESTS[g.chest].name}»`); } ack.push(g.id); }
  resBar(); renderChests(); syncNow({ ack });
  modal(`<div class="res-top win"><img class="chest-big" src="/art/ui/c_gold.webp?v=${AV}" alt=""><span class="md-kick">ПОДАРОК</span></div><h2 class="win">Тебе подарок!</h2>${list.find(g => g.note) ? `<p class="md-line">${list.find(g => g.note).note.replace(/</g, '&lt;')}</p>` : ''}<p class="md-line"><b>${txt.join(' · ')}</b></p><button class="big btn-y" id="gfOk">ЗАБРАТЬ</button>`);
  $('#mdBox').classList.add('result'); $('#gfOk').onclick = () => { sfx.upgrade(); closeModal(); };
}
async function hello() {
  if (!initData()) return; const d = await api('hello', { init: initData() }); if (!d) return;
  if (d.reset) { Object.keys(localStorage).filter(k => k.startsWith('rb_') && k !== 'rb_mute').forEach(k => localStorage.removeItem(k)); await syncNow({ reset_done: true }); location.reload(); return; }
  syncNow(); setTimeout(() => applyGrants(d.grants), 1500);
}
hello(); setInterval(hello, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden) syncNow(); else hello(); });
const REC = () => LS.get('rb_rec', {}); const setRec = (k, v) => { const r = REC(); r[k] = v; LS.set('rb_rec', r); };
const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function modeOver(win) {
  S.over = true; const M = S.mode, R = REC(); let title, kick, line, gems = 0, best = '', big = '';
  if (M.id === 'endless') {
    const w = win ? S.wave : S.wave - 1, rec = Math.max(R.endless || 0, w), wk = R['e' + weekKey()] || 0; setRec('endless', rec); if (w > wk) setRec('e' + weekKey(), w);
    gems = Math.min(80, Math.floor(w * 1.2)); kick = `БЕСКОНЕЧНЫЙ · ${MUTATORS[M.mut].name.toUpperCase()}`; title = `${w} ${w % 10 === 1 && w % 100 !== 11 ? 'ВОЛНА' : w % 10 >= 2 && w % 10 <= 4 && (w % 100 < 10 || w % 100 >= 20) ? 'ВОЛНЫ' : 'ВОЛН'}`;
    line = w >= rec && w > 0 ? 'Новый рекорд!' : `Рекорд: ${rec}`; big = 'ЕЩЁ РАЗ'; lbSend('endless', 'all', w); lbSend('endless', weekKey(), w);
  } else if (M.id === 'daily') {
    const key = dayKey(), sc = S.wave * 1000 + (win ? 5000 + S.lives * 60 : 0) + S.kills, first = !R['d' + key];
    if (first) gems = 40; if (sc > (R['d' + key] || 0)) setRec('d' + key, sc);
    kick = 'ИСПЫТАНИЕ ДНЯ'; title = win ? 'ПРОЙДЕНО!' : `ВОЛНА ${S.wave}`; line = `Очки: ${sc.toLocaleString('ru')}${first ? '' : ` · лучший: ${Math.max(sc, R['d' + key] || 0).toLocaleString('ru')}`}`; big = 'ЕЩЁ РАЗ'; lbSend('daily', key, sc);
  } else if (M.id === 'boss') {
    const t = Math.round(S.t), wk = 'b' + weekKey();
    if (win) { if (!R[wk]) gems = 60; if (!R.boss || t < R.boss) setRec('boss', t); setRec(wk, 1); }
    kick = 'БОСС-РАШ'; title = win ? fmtT(t) : `${S.wave - 1} из 8`; line = win ? (R.boss && R.boss < t ? `Лучшее время: ${fmtT(R.boss)}` : 'Лучшее время!') : 'боссов повержено'; big = 'ЕЩЁ РАЗ';
  } else {
    const med = LS.get('rb_medal', {}), m = med[S.li] || {}, rr = RULES[M.rule];
    if (win && !m[M.rule]) { m[M.rule] = 1; med[S.li] = m; LS.set('rb_medal', med); gems = 20 + 2 * S.li; }
    kick = `УРОВЕНЬ ${S.li + 1} · ${rr.name.toUpperCase()}`; title = win ? 'МЕДАЛЬ!' : 'НЕ ВЫШЛО'; line = win ? (gems ? 'Медаль получена впервые' : 'Медаль уже была') : `Прорыв на ${S.wave}-й волне`; big = 'ЕЩЁ РАЗ';
  }
  let chestT = null;
  if (M.id === 'endless') { meta.track('endless', win ? S.wave : S.wave - 1); const w = win ? S.wave : S.wave - 1; chestT = w >= 30 ? 'gold' : w >= 15 ? 'silver' : w >= 8 ? 'wood' : null; meta.add(gems * 3); gems = 0; }
  else if (M.id === 'daily') { if (gems) { chestT = 'gold'; meta.addGems(20); gems = 20; } }
  else if (M.id === 'boss') { if (gems) { chestT = 'magic'; meta.addGems(30); gems = 30; } }
  else if (gems) { meta.addGems(10); meta.add(gems * 2); gems = 10; }
  const after3 = afterBattle(win || M.id === 'endless', 0), chestRes = chestT ? meta.giveChest(chestT) : null;
  win || M.id === 'endless' ? (sfx.win(), haptic('ok')) : (sfx.lose(), haptic('err'));
  const icon = M.id === 'endless' ? 'm_endless' : M.id === 'daily' ? 'm_daily' : M.id === 'boss' ? 'm_boss' : RULES[M.rule].icon;
  setTimeout(() => {
    modal(`<div class="res-top ${win || M.id === 'endless' ? 'win' : 'lose'}"><img src="/art/ui/${icon}.webp?v=${AV}" alt=""><span class="md-kick">${kick}</span></div>
      <h2 class="${win || M.id === 'endless' ? 'win' : 'lose'}">${title}</h2><p class="md-line">${line}</p>
      <div class="rw-row">${gems ? `<div class="reward"><img src="/art/ui/gem.webp?v=${AV}" alt=""><b>+${gems}</b><small>кристаллов</small></div>` : ''}${chestT ? `<div class="reward ch"><img src="/art/ui/${CHESTS[chestT].img}.webp?v=${AV}" alt=""><b>${chestRes.lost ? '+' + chestRes.coins : 'Сундук'}</b><small>${chestRes.lost ? 'ячейки заняты' : CHESTS[chestT].name.toLowerCase()}</small></div>` : ''}</div>${after3}
      <div class="stats"><div><small>ВОЛНА</small><b>${S.wave}</b></div><div><small>УБИТО</small><b>${S.kills}</b></div><div><small>УРОН</small><b>${fmt(S.dmg)}</b></div></div>
      <button class="big btn-y" id="bAgain">${big}</button>
      <div class="m-row">${M.id !== 'campaign' ? '<button class="btn-b" id="bLbM">Рейтинг</button>' : ''}<button class="btn-b" id="bModesM">Режимы</button></div>
      <button class="ghost" id="bMenuM" style="width:100%">В меню</button>`);
    $('#mdBox').classList.add('result');
  }, 700);
}
document.addEventListener('click', e => {
  const id = e.target.closest('button')?.id; if (!id) return;
  if (id === 'bLbM') { const k = S?.mode?.id === 'daily' ? 'daily' : 'endless'; closeModal(); S = null; showLB(k, 'modes'); }
  if (id === 'bModesM') { closeModal(); S = null; showModes(); }
  if (id === 'bMenuM') { closeModal(); S = null; showMenu(); }
});

// modes screen
function untilMidnight() { const n = new Date(), m = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1)); const s = (m - n) / 1000; return `${Math.floor(s / 3600)} ч ${Math.floor(s % 3600 / 60)} мин`; }
function showModes() {
  $('#menu').classList.remove('show'); resBar(); const R = REC(), mut = MUTATORS[weekMutator()], D = dailyLevel(), dk = R['d' + dayKey()];
  const P = prog(), done = Object.keys(P).length;
  const card = (id, col, img, title, sub, chip, rec, lock) => `<button class="mc2 ${lock ? 'lock' : ''}" data-m="${id}" style="--rc:${col}"><span class="mc-i"><img src="/art/ui/${img}.webp?v=${AV}" alt=""></span><div class="mc-t"><b>${title}</b><span>${sub}</span>${chip ? `<em>${chip}</em>` : ''}</div><div class="mc-r">${rec ? `<span class="mc-best"><small>${rec[0]}</small><b>${rec[1]}</b></span>` : ''}${lock ? '<span class="mc-lock">ур. 10</span>' : '<span class="mc-go">ИГРАТЬ</span>'}</div></button>`;
  $('#modeList').innerHTML = questsHtml()
    + card('endless', '#8a4cff', 'm_endless', 'Бесконечный', 'Сколько волн продержишься?', `${mut.name}: ${mut.desc}`, R.endless ? ['рекорд', 'волна ' + R.endless] : null)
    + card('daily', '#2f9bff', 'm_daily', 'Испытание дня', `${CHAPTERS[D.ch].name} · новое через ${untilMidnight()}`, DAILY_TXT[D.rule], dk ? ['сегодня', Math.round(dk / 100) / 10 + 'k'] : ['награда', '+40 💎'])
    + card('boss', '#e0452f', 'm_boss', 'Босс-раш', done < 10 ? 'Откроется после 10 уровней' : '8 боссов подряд на время', done < 10 ? '' : (R['b' + weekKey()] ? 'награда недели получена' : '+60 💎 раз в неделю'), R.boss ? ['лучшее', fmtT(R.boss)] : null, done < 10)
    + `<div class="mi2"><div class="qb-h"><img src="/art/ui/s_dmg.webp?v=${AV}" alt=""><b>Испытания уровней</b><small>в меню уровня на карте</small></div>
      <div class="mi-g">${Object.values(RULES).map((r, i) => `<span style="--rc:${['#e0452f', '#ff8a1c', '#8a4cff'][i % 3]}"><img src="/art/ui/${r.icon}.webp?v=${AV}" alt=""><b>${r.short}</b><small>${r.desc}</small></span>`).join('')}</div></div>`;
  $('#modes').classList.add('show');
  gsap.fromTo('#modeList > *', { y: 20, opacity: 0 }, { y: 0, opacity: 1, stagger: .06, duration: .35, ease: 'power3.out' });
  $('#modeList').querySelectorAll('.qc').forEach(b => b.onclick = () => { if (meta.claim(+b.dataset.q)) { sfx.upgrade(); haptic('medium'); toast('+1 ключ и 60 монет'); showModes(); } else { toast('Сначала выполни задание'); sfx.deny(); } });
  $('#modeList').querySelectorAll('.mc2').forEach(b => b.onclick = () => {
    if (b.classList.contains('lock')) { toast('Пройди 10 уровней кампании'); sfx.deny(); deny(b); return; }
    sfx.click(); $('#modes').classList.remove('show'); startMode(b.dataset.m);
  });
}
function startMode(id, li = 0, rule = null) {
  ev('mode', { id, li, rule });
  const go = allowed => { newGame(id === 'campaign' ? li : 0, { id, rule, allowed }); const L = S.L;
    const sub = id === 'endless' ? `Неделя: ${MUTATORS[S.mode.mut].desc}` : id === 'daily' ? DAILY_TXT[L.rule] : id === 'boss' ? '8 боссов подряд — на время' : RULES[rule].desc;
    banner(id === 'campaign' ? RULES[rule].name.toUpperCase() : L.name.toUpperCase(), sub, false); };
  const draft = rule === 'draft' || (id === 'daily' && dailyLevel().rule === 'draft');
  drFrom = id === 'campaign' ? 'levels' : 'modes';
  draft ? showDraft(id === 'daily' ? dailyLevel().seed : 0, go) : go(null);
}
function showDraft(seed, done) {
  const own = meta.owned(); if (own.length <= 3) return done(own);
  const pool = draftPool(seed).filter(k => own.includes(k)), pick = new Set(); for (const k of own) if (pool.length < 5 && !pool.includes(k)) pool.push(k);
  const box = $('#draft'); box.classList.add('show');
  const render = () => {
    $('#drList').innerHTML = pool.map(k => `<button class="sx ${pick.has(k) ? 'sel' : ''}" data-k="${k}" style="--rc:${RAR_COL[RARITY[k]]}"><div class="sx-card"><div class="sx-art"><img class="sx-hero ${k}" src="/art/card/${k}.webp?v=${AV}" alt=""></div><span class="sx-nm">${HEROES[k].name}</span></div><span class="sx-bar">${HEROES[k].role}</span></button>`).join('');
    $('#drGo').disabled = pick.size !== 3; $('#drGo').textContent = pick.size === 3 ? 'В БОЙ!' : `Выбрано ${pick.size} из 3`;
    $('#drList').querySelectorAll('.sx').forEach(b => b.onclick = () => { const k = b.dataset.k; pick.has(k) ? pick.delete(k) : pick.size < 3 && pick.add(k); sfx.click(); haptic('light'); render(); });
  };
  render(); gsap.fromTo('#draft .dr-card', { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: .35, ease: 'back.out(1.6)' });
  $('#drGo').onclick = () => { if (pick.size !== 3) return; box.classList.remove('show'); sfx.click(); done([...pick]); };
  $('#drBack').onclick = () => { box.classList.remove('show'); sfx.click(); drFrom === 'levels' ? showLevels() : drFrom === 'modes' ? showModes() : showMenu(); };
}

// leaderboard
let lbKind = 'campaign', lbFriends = false;
function showLB(k0, from) {
  if (from) lbFrom = from;
  if (k0) lbKind = k0; $('#menu').classList.remove('show'); $('#lb').classList.add('show');
  document.querySelectorAll('.lb-tab').forEach(t => t.classList.toggle('on', t.dataset.k === lbKind)); $('#lbFr').classList.toggle('on', lbFriends);
  const list = $('#lbList'), me = $('#lbMe');
  if (!initData()) {
    list.innerHTML = `<div class="lb-empty"><img src="/art/ui/m_trophy.webp?v=${AV}" alt=""><b>Рейтинг работает в Telegram</b><p>Открой игру через бота — там тебя узнают по аккаунту Telegram, и твои результаты попадут в таблицу.</p><a class="btn-y big" href="https://t.me/${BOT}" target="_blank">Открыть в Telegram</a></div>`; me.innerHTML = ''; return;
  }
  list.innerHTML = '<div class="lb-load">Загрузка…</div>'; me.innerHTML = '';
  const period = lbKind === 'daily' ? dayKey() : lbKind === 'week' ? weekKey() : 'all', kind = lbKind === 'week' ? 'endless' : lbKind;
  api('top', { init: initData(), kind, period, friends: lbFriends }).then(d => {
    if (!d) { list.innerHTML = '<div class="lb-load">Рейтинг временно недоступен</div>'; return; }
    const val = r => kind === 'campaign' ? `<b>${Math.floor(r.value / 1000)}</b><img src="/art/ui/star.webp?v=${AV}" alt="">` : kind === 'daily' ? `<b>${r.value.toLocaleString('ru')}</b>` : `<b>${r.value}</b><small>волн</small>`;
    const ava = r => r.photo ? `<img class="av" src="${r.photo}" alt="" referrerpolicy="no-referrer">` : `<span class="av">${(r.name || '?')[0]}</span>`;
    list.innerHTML = d.rows.length ? d.rows.map((r, i) => `<div class="lr ${r.uid === d.me ? 'me' : ''} ${i < 3 ? 't' + (i + 1) : ''}"><span class="rk">${i + 1}</span>${ava(r)}<span class="nm">${esc(r.name)}${kind === 'campaign' && r.extra ? `<small>уровень ${r.extra}</small>` : ''}</span><span class="vl">${val(r)}</span></div>`).join('')
      : `<div class="lb-load">${lbFriends ? 'Пока никого из друзей — пригласи их кнопкой ниже' : 'Пока пусто — стань первым!'}</div>`;
    me.innerHTML = d.mine ? `<div class="lr me"><span class="rk">${d.mine.rank}</span><span class="av">Я</span><span class="nm">Твоё место</span><span class="vl">${val({ value: d.mine.value })}</span></div>` : '<div class="lb-load">Сыграй, чтобы попасть в рейтинг</div>';
    gsap.fromTo('#lbList .lr', { x: -12, opacity: 0 }, { x: 0, opacity: 1, stagger: .02, duration: .25 });
  });
}
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
document.querySelectorAll('.lb-tab').forEach(t => t.onclick = () => { sfx.click(); showLB(t.dataset.k); });
$('#lbFr').onclick = () => { sfx.click(); lbFriends = !lbFriends; showLB(); };
$('#lbInv').onclick = () => {
  sfx.click(); const uid = tg?.initDataUnsafe?.user?.id, link = `https://t.me/${BOT}?startapp=${uid ? 'ref_' + uid : 'play'}`, text = 'Защищай бастион вместе со мной! Посмотрим, кто продержится больше волн 🏰';
  const share = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
  tg?.openTelegramLink ? tg.openTelegramLink(share) : open(share, '_blank');
};
$('#lbBack').onclick = () => { sfx.click(); $('#lb').classList.remove('show'); lbFrom === 'modes' ? showModes() : showMenu(); };
$('#modesBack').onclick = () => { sfx.click(); $('#modes').classList.remove('show'); showMenu(); };
$('#bModes').onclick = () => { sfx.unlock(); sfx.click(); showModes(); };
$('#bLb').onclick = () => { sfx.unlock(); sfx.click(); showLB(null, 'menu'); };
// ---------- living portraits: hero cards, upgrade list and the info card play the same idle clip as on the field ----------
const ani = k => `<canvas class="ani" data-u="${k}"></canvas>`;
let aniT = 0;
setInterval(() => { aniT++; drawAni(); }, 1000 / 12);
function drawAni() {
  document.querySelectorAll('canvas.ani').forEach((c, j) => {
    if (!c.offsetParent) return;
    const k = c.dataset.u, A = ANIM[k], dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
    if (!W || !H) return; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const x = c.getContext('2d'); x.clearRect(0, 0, W, H); x.imageSmoothingQuality = 'high';
    const fr = A?.clips?.idle ? IMG[`${k}:idle@${(aniT + j * 5) % A.clips.idle.n}`] : null;
    if (fr && A.k && k === 'dragon') { const r = Math.min(W / fr.width, H / fr.height) * 1.5, w = fr.width * r, h = fr.height * r; x.drawImage(fr, (W - w) / 2, (H - h) / 2 + H * .02, w, h); }
    else if (fr) {
      const body = H * .9, ch = body * A.k, cw = ch * fr.width / fr.height, feet = H * .98, bottom = feet + A.by * ch;
      x.drawImage(fr, (W - cw) / 2, bottom - ch, cw, ch);
    } else if (IMG[k]) { const im = IMG[k], r = Math.min(W / im.width, H / im.height); x.drawImage(im, (W - im.width * r) / 2, H - im.height * r, im.width * r, im.height * r); }
  });
}
// ---------- boot ----------
gsap.set('#say', { xPercent: -50 });
// keep every small UI picture loaded and decoded, so re-rendered lists never flash empty boxes
const UI_ART = ["ui/bg_screen.webp", "ui/c_gold.webp", "ui/c_legend.webp", "ui/c_magic.webp", "ui/c_silver.webp", "ui/c_wood.webp", "ui/cardback.webp", "ui/coin.webp", "ui/crest.webp", "ui/gem.webp", "ui/grave.webp", "ui/grave_open.webp", "ui/hand.webp", "ui/i_blizzard.webp", "ui/i_eruption.webp", "ui/i_fog.webp", "ui/i_freeze.webp", "ui/i_graves.webp", "ui/i_ice.webp", "ui/i_meteor.webp", "ui/i_raid.webp", "ui/key.webp", "ui/m_apoc.webp", "ui/m_boss.webp", "ui/m_daily.webp", "ui/m_draft.webp", "ui/m_endless.webp", "ui/m_hard.webp", "ui/m_trophy.webp", "ui/m_week.webp", "ui/s_dmg.webp", "ui/s_merge.webp", "ui/s_range.webp", "ui/s_sell.webp", "ui/s_speed.webp", "ui/s_up.webp", "ui/star.webp", "ui/u_discount.webp", "ui/u_dragon.webp", "ui/u_forge.webp", "ui/u_gold.webp", "ui/u_spell.webp", "ui/u_walls.webp", "card/alchemist.webp", "card/archer.webp", "card/ashqueen.webp", "card/assassin.webp", "card/bat.webp", "card/bomber.webp", "card/colossus.webp", "card/dragon.webp", "card/ghoul.webp", "card/golem.webp", "card/halberd.webp", "card/icewitch.webp", "card/knight.webp", "card/necro.webp", "card/ogre.webp", "card/paladin.webp", "card/phoenix.webp", "card/pyro.webp", "card/shieldskel.webp", "card/skeleton.webp", "card/storm.webp", "card/wraith.webp"], ART_KEEP = [];
function warmArt() { setTimeout(() => { const ch = LEVELS[nextLevel()]?.ch || 0; for (const c of [ch, ch + 1, ch - 1]) if (c >= 0 && c < WMAP.n) { const im = new Image(); im.src = `/art/ui/wm${c}.webp?v=${AV}`; im.decode?.().catch(() => { }); ART_KEEP.push(im); } }, 2500); for (const n of UI_ART) { const im = new Image(); im.decoding = 'async'; im.src = `/art/${n}?v=${AV}`; im.decode?.().catch(() => { }); ART_KEEP.push(im); } }
(async function boot() {
  warmArt(); renderDeck(); layout();
  const names = [...new Set([...Object.values(HEROES).map(h => h.img), ...Object.values(FOES).map(f => f.img)])];
  LD.total = names.length + 1 + VFX.length + 3 + Object.values(ANIM).reduce((a, A) => a + (A.clips ? Object.keys(A.clips).length : 1), 0) + 2 + 14;
  $('#ldTxt').textContent = 'Загрузка героев…';
  const [map, ...imgs] = await Promise.all([load('map_green.webp'), ...names.map(load)]);
  const vf = await Promise.all(VFX.map(n => load(n + '.webp'))); VFX.forEach((n, j) => IMG[n] = vf[j]);
  [IMG.star, IMG.grave, IMG.grave_open] = await Promise.all(['ui/star.webp', 'ui/grave.webp', 'ui/grave_open.webp'].map(load));
  // sprite sheets: legacy 4-frame strips (type@i) and video clips in grids (type:clip@i)
  const jobs = [];
  for (const [n, A] of Object.entries(ANIM)) {
    if (A.clips) for (const [c, C] of Object.entries(A.clips)) jobs.push({ src: `anim/${n}_${c}.webp`, pre: `${n}:${c}@`, cnt: C.n, cols: C.cols, w: A.w, h: A.h });
    else jobs.push({ src: `anim/${n}.webp`, pre: `${n}@`, cnt: A.n, cols: A.n });
  }
  const sh = await Promise.all(jobs.map(j => load(j.src)));
  jobs.forEach((j, k) => { const im = sh[k]; if (!im) return; const cw = j.w || im.width / j.cols, ch = j.h || im.height;
    for (let f = 0; f < j.cnt; f++) { const c = document.createElement('canvas'); c.width = Math.round(cw); c.height = Math.round(ch); c.getContext('2d').drawImage(im, -(f % j.cols) * cw, -Math.floor(f / j.cols) * ch); IMG[j.pre + f] = c; } });
  IMG.map_green = IMG.map = map; if (map) bg.setImage(map);
  $('#ldTxt').textContent = 'Готовим карты…';
  [IMG.map_snow, IMG.map_lava] = await Promise.all(['snow', 'lava'].map(m => load(`map_${m}.webp`)));
  await Promise.all(['ui/keyart.webp', 'ui/bg_screen.webp', 'ui/crest.webp', 'ui/gem.webp', 'ui/i_meteor.webp', 'ui/i_freeze.webp', 'ui/wm0.webp', 'ui/s_dmg.webp', 'ui/s_speed.webp', 'ui/s_range.webp', 'ui/s_merge.webp', 'ui/s_up.webp', 'ui/s_sell.webp'].map(load));
  try { await document.fonts?.ready; } catch (e) { }
  Object.entries(HEROES).forEach(([k, h]) => { IMG[k] = imgs[names.indexOf(h.img)]; });
  Object.entries(FOES).forEach(([k, f]) => { IMG[k] = imgs[names.indexOf(f.img)]; });
  if (wideGate()) {                                                // desktop browser: point to the phone / Telegram instead of a stretched game
    const L = $('#loader'); L.classList.add('hide'); setTimeout(() => L.remove(), 500);
    const url = location.origin + '/', G = $('#gate'); G.classList.add('show');
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#2a1406', light: '#fffaf0' } }).then(d => { $('#gateQR').src = d; }).catch(() => { });
    $('#gateUrl').textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    return;
  }
  renderDeck(); layout(); requestAnimationFrame(frame);
  $('#ldTxt').textContent = 'Готово!'; $('#ldBar').style.width = '100%'; $('#ldPct').textContent = '100%';
  setTimeout(() => { showMenu(); const L = $('#loader'); L.classList.add('hide'); setTimeout(() => L.remove(), 500); }, 250);
})();
window.__rb = { get S() { return S; }, meta, rollChest, reward, CHESTS, FORT, renderChests, chestModal, showMenu, startWave, buy, newGame, merge, upgrade, posAt, PATH_LEN, SLOTS, step(n, dt = .05) { for (let k = 0; k < n && S && !S.over; k++) { S.t += dt; update(dt); } } };
