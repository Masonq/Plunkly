import './style.css';
import { gsap } from 'gsap';
import { MAP, ROAD, SLOTS, HEROES, HERO_ORDER, MAX_STAR, FOES, WAVES, START_GOLD, LIVES, SUMMON_BASE, SUMMON_STEP, UPGRADE_COST, HP_GROWTH, waveList } from './data.js';
import { Background } from './bg.js';
import { sfx } from './audio.js';

const $ = s => document.querySelector(s);
const tg = window.Telegram?.WebApp;
try { tg?.ready(); tg?.expand(); tg?.disableVerticalSwipes?.(); tg?.setHeaderColor?.('#0b0a0e'); tg?.setBackgroundColor?.('#0b0a0e'); } catch (e) { }
const haptic = (k = 'light') => { if (!tg?.initData) return; try { k === 'ok' ? tg?.HapticFeedback?.notificationOccurred('success') : k === 'err' ? tg?.HapticFeedback?.notificationOccurred('error') : tg?.HapticFeedback?.impactOccurred(k); } catch (e) { } };
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

// ---------- assets ----------
const IMG = {}; const AV = '4';
function load(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = '/art/' + src + '?v=' + AV; }); }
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
function posAt(d) {
  if (d <= 0) return { x: path[0][0], y: path[0][1], dx: 0 };
  if (d >= PATH_LEN) { const p = path[path.length - 1]; return { x: p[0], y: p[1], dx: 0 }; }
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < d) lo = m; else hi = m; }
  const k = (d - cum[lo]) / (cum[hi] - cum[lo]), a = path[lo], b = path[hi];
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx: b[0] - a[0] };
}

// ---------- layout ----------
const field = $('#field'), cv = $('#game'), g = cv.getContext('2d'), bg = new Background($('#bg'));
let F = { x: 0, y: 0, w: 390, h: 585, s: .38 }, DPR = 1;
function layout() {
  const W = innerWidth, H = innerHeight;
  const top = 54 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0);
  const dockH = $('#dock').offsetHeight || 170;
  const availH = H - top - dockH + 8, availW = Math.min(W, 620);
  const s = Math.min(availW / MAP.w, availH / MAP.h);
  F = { w: Math.round(MAP.w * s), h: Math.round(MAP.h * s), s };
  F.x = Math.round((W - F.w) / 2); F.y = Math.round(top + 2 + Math.max(0, (availH - F.h) / 2));
  Object.assign(field.style, { left: F.x + 'px', top: F.y + 'px', width: F.w + 'px', height: F.h + 'px' });
  DPR = Math.min(3, devicePixelRatio || 1);
  cv.width = F.w * DPR; cv.height = F.h * DPR;
  const BD = Math.min(DPR, 2.5); bg.resize(Math.round(F.w * BD), Math.round(F.h * BD));
  const dock = $('#dock'); dock.style.left = Math.max(0, (W - Math.min(W, 560)) / 2) + 'px'; dock.style.right = dock.style.left;
  const hud = $('#hud'); hud.style.left = dock.style.left; hud.style.right = dock.style.left;
}
addEventListener('resize', () => setTimeout(() => { layout(); SC.clear(); }, 30));
tg?.onEvent?.('viewportChanged', () => setTimeout(layout, 30));

// ---------- state ----------
let S = null;
function newGame() {
  S = {
    wave: 0, lives: LIVES, gold: START_GOLD, summons: 0, lvl: Object.fromEntries(HERO_ORDER.map(k => [k, 0])),
    heroes: SLOTS.map(() => null), foes: [], proj: [], bolts: [], fx: [], texts: [], rings: [],
    spawnQ: [], spawnT: 0, phase: 'prep', breakT: 0, speed: 1, paused: false, over: false,
    kills: 0, leaks: 0, dmg: 0, t: 0, boss: null, sel: -1, drag: null, mergeFx: [],
  };
  bg.boss = 0; $('#bossbar').classList.remove('show');
  renderDeck(); renderHud(); updateNext();
}

const heroStat = (h) => {
  const B = HEROES[h.type], st = h.star - 1, L = S.lvl[h.type];
  return {
    dmg: B.dmg * Math.pow(1.85, st) * (1 + .25 * L), rate: B.rate * Math.pow(1.08, st), range: B.range * (1 + .06 * st),
    splash: (B.splash || 0) * (1 + .08 * st), chain: (B.chain || 0) + st, slow: B.slow ? Math.min(.6, B.slow + .04 * st) : 0,
  };
};
const summonCost = () => SUMMON_BASE + SUMMON_STEP * S.summons;

// ---------- spawning ----------
function startWave() {
  if (S.over || S.phase === 'wave') return;
  S.wave++; S.phase = 'wave';
  const list = waveList(S.wave), q = [];
  const scale = Math.pow(HP_GROWTH, S.wave - 1);
  // interleave groups
  const pools = list.map(([t, n]) => ({ t, n }));
  while (pools.some(p => p.n > 0)) for (const p of pools) if (p.n > 0) { q.push(p.t); p.n--; }
  S.spawnQ = q.map(t => ({ t, scale })); S.spawnT = 0;
  const boss = list.find(([t]) => FOES[t].boss);
  if (boss) { banner(FOES[boss[0]].name.toUpperCase(), `ВОЛНА ${S.wave} · БОСС`, true); sfx.boss(); haptic('heavy'); bg.boss = 1; }
  else { banner(`ВОЛНА ${S.wave}`, waveDesc(list)); sfx.wave(); }
  renderHud(); updateNext();
}
function waveDesc(list) { return list.map(([t, n]) => `${FOES[t].name} ×${n}`).join(' · '); }
function spawn(item) {
  const D = FOES[item.t], hpScale = D.boss ? (S.wave >= 20 ? 1 : 1) : item.scale;
  const f = { type: item.t, D, hp: D.hp * hpScale, max: D.hp * hpScale, d: -10, speed: D.speed * (0.94 + Math.random() * .12), slowT: 0, slowK: 0, burnT: 0, burnDps: 0, stunT: 0, curseT: 0, flash: 0, ph: Math.random() * 6, off: (Math.random() - .5) * 22, dead: false, x: 0, y: 0, flip: 1 };
  S.foes.push(f);
  if (D.boss) { S.boss = f; $('#bossbar').classList.add('show'); $('#bossName').textContent = D.name; shake(); }
}

// ---------- combat ----------
function armorOf(f) { return f.D.armor * (f.curseT > 0 ? .4 : 1); }
function hurt(f, dmg, src, color) {
  if (f.dead) return 0;
  if (f.D.dodge && src !== 'chain' && src !== 'fire' && src !== 'breath' && Math.random() < f.D.dodge) { text(f.x, f.y - f.D.size * .9, 'промах', '#cfc6ff', 15); return 0; }
  const real = Math.max(dmg * .2, dmg - armorOf(f));
  f.hp -= real; f.flash = .12; S.dmg += real;
  if (real >= 8 || Math.random() < .35) text(f.x + (Math.random() - .5) * 16, f.y - f.D.size * .85, Math.round(real), color || '#fff3d6', real > 120 ? 26 : real > 40 ? 21 : 17);
  if (f.hp <= 0) kill(f);
  return real;
}
function kill(f) {
  f.dead = true; S.kills++;
  const gold = f.D.boss ? f.D.gold : Math.round(f.D.gold * (1 + S.wave * .04));
  if (gold) { S.gold += gold; text(f.x, f.y - 20, '+' + gold, '#f5cf7a', 16, true); sfx.coin(); }
  burst(f.x, f.y - f.D.size * .35, f.D.boss ? 90 : 16, f.type === 'wraith' ? '#a98bff' : f.type === 'bat' ? '#c04040' : '#cfc0a8', f.D.boss ? 420 : 160, 3, false);
  if (f.D.boss) { ring(f.x, f.y, 30, 380, '#ff7a3c', .9); shake(); S.boss = null; $('#bossbar').classList.remove('show'); bg.boss = 0; sfx.win(); haptic('ok'); }
  else sfx.die();
  renderHud();
}
function inRange(i, f, r) { const p = SLOTS[i]; return Math.hypot(f.x - p[0], (f.y - p[1]) * 1.15) <= r; }
function pickTarget(i, r, ground) {
  let best = null;
  for (const f of S.foes) if (!f.dead && f.d > 0 && !(ground && f.D.fly) && inRange(i, f, r) && (!best || f.d > best.d)) best = f;
  return best;
}
function heroAttack(h, i) {
  const B = HEROES[h.type], st = heroStat(h), p = SLOTS[i];
  const tgt = pickTarget(i, st.range, B.ground); if (!tgt) return false;
  h.lunge = 1; h.face = tgt.x < p[0] ? -1 : 1;
  const hx = p[0], hy = p[1] - 60;
  if (B.kind === 'melee') {
    hurt(tgt, st.dmg, 'melee', '#dfe9ff'); slash(tgt.x, tgt.y - tgt.D.size * .45, h.star); sfx.slash();
    if (Math.random() < .25) tgt.stunT = .45;
  } else if (B.kind === 'arrow') { S.proj.push({ k: 'arrow', x: hx, y: hy, t: tgt, sp: 1100, dmg: st.dmg, col: B.color }); sfx.arrow(); }
  else if (B.kind === 'fire') { S.proj.push({ k: 'fire', x: hx, y: hy, t: tgt, sp: 620, dmg: st.dmg, splash: st.splash, burn: 3 * h.star, col: B.color }); sfx.fire(); }
  else if (B.kind === 'curse') { S.proj.push({ k: 'curse', x: hx, y: hy, t: tgt, sp: 560, dmg: st.dmg, slow: st.slow, col: B.color }); sfx.curse(); }
  else if (B.kind === 'chain') {
    let cur = tgt, from = [hx, hy], dmg = st.dmg; const hit = new Set();
    for (let k = 0; k < st.chain && cur; k++) {
      S.bolts.push({ a: from, b: [cur.x, cur.y - cur.D.size * .45], t: .18, w: k ? 2 : 3 });
      hurt(cur, dmg, 'chain', '#bfeaff'); hit.add(cur); burst(cur.x, cur.y - cur.D.size * .45, 6, '#9fe6ff', 140, 2, true);
      from = [cur.x, cur.y - cur.D.size * .45]; dmg *= .85;
      let nx = null, nd = 160; for (const f of S.foes) if (!f.dead && !hit.has(f)) { const dd = Math.hypot(f.x - cur.x, f.y - cur.y); if (dd < nd) { nd = dd; nx = f; } }
      cur = nx;
    }
    sfx.zap();
  } else if (B.kind === 'breath') {
    for (let k = 0; k < 26; k++) {
      const a = Math.atan2(tgt.y - 40 - hy, tgt.x - hx) + (Math.random() - .5) * .35, sp = 500 + Math.random() * 300;
      S.fx.push({ x: hx, y: hy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: .35 + Math.random() * .2, t: 0, r: 8 + Math.random() * 10, c: Math.random() < .5 ? '#ffb040' : '#ff5a1c', add: true, grow: 2.2 });
    }
    setTimeout(() => { for (const f of S.foes) if (!f.dead && Math.hypot(f.x - tgt.x, f.y - tgt.y) < st.splash) { hurt(f, st.dmg, 'breath', '#ffcf9a'); f.burnT = 2; f.burnDps = 5 * h.star; } ring(tgt.x, tgt.y - 30, 10, st.splash, '#ff8a3c', .4); }, 220);
    sfx.breath();
  }
  return true;
}
function projHit(p) {
  const f = p.t;
  if (p.k === 'arrow') { hurt(f, p.dmg, 'arrow'); burst(p.x, p.y, 5, p.col, 120, 1.6, true); }
  else if (p.k === 'fire') {
    for (const o of S.foes) if (!o.dead && Math.hypot(o.x - p.x, o.y - p.y) < p.splash) { hurt(o, o === f ? p.dmg : p.dmg * .7, 'fire', '#ffd0a0'); o.burnT = 2; o.burnDps = p.burn; }
    burst(p.x, p.y, 26, '#ff9a3c', 260, 3.2, true); burst(p.x, p.y, 10, '#ffe0a0', 120, 2.5, true); ring(p.x, p.y, 8, p.splash, '#ffb060', .35);
  } else if (p.k === 'curse') {
    hurt(f, p.dmg, 'curse', '#b6ffc8'); f.slowT = 2.2; f.slowK = p.slow; f.curseT = 3; burst(p.x, p.y, 12, '#7dff9a', 140, 2.4, true);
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
    if (S.spawnQ.length) { S.spawnT -= dt; if (S.spawnT <= 0) { const it = S.spawnQ.shift(); spawn(it); S.spawnT = FOES[it.t].boss ? 2.2 : it.t === 'ogre' ? 1.3 : .62; } }
    else if (!S.foes.some(f => !f.dead)) waveCleared();
  } else if (S.phase === 'break') { S.breakT -= dt; updateNext(); if (S.breakT <= 0) startWave(); }
  // foes
  for (const f of S.foes) {
    if (f.dead) continue;
    f.flash = Math.max(0, f.flash - dt); f.stunT -= dt; f.slowT -= dt; f.curseT -= dt;
    if (f.burnT > 0) { f.burnT -= dt; f.hp -= f.burnDps * dt; S.dmg += f.burnDps * dt; if (Math.random() < dt * 12) S.fx.push({ x: f.x + (Math.random() - .5) * 24, y: f.y - f.D.size * (.2 + Math.random() * .5), vx: 0, vy: -60, life: .4, t: 0, r: 5, c: '#ff8a3c', add: true }); if (f.hp <= 0) { kill(f); continue; } }
    const sp = f.stunT > 0 ? 0 : f.speed * (f.slowT > 0 ? 1 - f.slowK : 1);
    f.d += sp * dt; f.ph += dt * (sp / 18);
    const p = posAt(f.d); f.x = p.x; f.y = p.y + f.off * .4; if (Math.abs(p.dx) > .5) f.flip = p.dx < 0 ? -1 : 1;
    if (f.d >= PATH_LEN) {
      f.dead = true; const l = f.D.lives || 1; S.lives = Math.max(0, S.lives - l); S.leaks++;
      sfx.leak(); haptic('heavy'); shake(); text(757, 1330, `−${l}`, '#ff6a5a', 34);
      if (f.D.boss) { S.boss = null; $('#bossbar').classList.remove('show'); bg.boss = 0; }
      renderHud();
      if (S.lives <= 0) return gameOver(false);
    }
  }
  if (S.boss) $('#bossFill').style.width = Math.max(0, S.boss.hp / S.boss.max * 100) + '%';
  // heroes
  S.heroes.forEach((h, i) => {
    if (!h) return; h.cd -= dt; h.lunge = Math.max(0, (h.lunge || 0) - dt * 5); h.spawnA = Math.min(1, (h.spawnA ?? 1) + dt * 3);
    if (h.cd <= 0 && S.drag?.from !== i) { if (heroAttack(h, i)) h.cd = 1 / heroStat(h).rate; else h.cd = .1; }
  });
  // projectiles
  for (const p of S.proj) {
    const tx = p.t.x, ty = p.t.y - p.t.D.size * .45, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), step = p.sp * dt;
    if (p.t.dead && !p.hitDead) { p.done = true; continue; }
    if (d <= step + 6) { p.x = tx; p.y = ty; projHit(p); p.done = true; continue; }
    p.x += dx / d * step; p.y += dy / d * step; p.a = Math.atan2(dy, dx);
    if (p.k !== 'arrow' && Math.random() < .8) S.fx.push({ x: p.x, y: p.y, vx: (Math.random() - .5) * 30, vy: (Math.random() - .5) * 30, life: .3, t: 0, r: p.k === 'fire' ? 9 : 7, c: p.col, add: true });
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
function waveCleared() {
  const bonus = 15 + S.wave * 4; S.gold += bonus; text(512, 700, `+${bonus} за волну`, '#f5cf7a', 26, true);
  if (S.wave >= WAVES) return gameOver(true);
  S.phase = 'break'; S.breakT = 6; renderHud(); updateNext();
  const best = LS.get('rb_best', 0); if (S.wave > best) LS.set('rb_best', S.wave);
}

// ---------- draw ----------
// sprites are pre-resampled to the exact on-screen size (Safari/Telegram downscale with jaggies otherwise)
const SC = new Map();
function scaled(key, v, hDev) {
  const src = IMG[key]; if (!src) return null;
  const H = Math.max(16, Math.min(src.height, Math.round(hDev / 10) * 10)), id = key + v + H;
  let c = SC.get(id); if (c) return c;
  let cur = src, ch = src.height, cw = src.width;
  while (ch / 2 > H) { const t = document.createElement('canvas'); ch = Math.round(ch / 2); cw = Math.round(cw / 2); t.width = cw; t.height = ch; const x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, cw, ch); cur = t; }
  c = document.createElement('canvas'); c.height = H; c.width = Math.round(H * src.width / src.height);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, c.width, c.height);
  if (v) { x.globalCompositeOperation = 'source-in'; x.fillStyle = v === 'w' ? '#ffffff' : v === 'g' ? '#5fffa0' : (HEROES[key]?.color || '#fff'); x.fillRect(0, 0, c.width, c.height); }
  if (SC.size > 400) SC.clear();
  SC.set(id, c); return c;
}
function drawSprite(key, x, y, h, flip = 1, alpha = 1, rot = 0, sq = 1, v = '') {
  const img = scaled(key, v, h * F.s * DPR); if (!img) return; const w = h * img.width / img.height;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(flip, sq); g.globalAlpha = alpha; g.drawImage(img, -w / 2, -h, w, h); g.restore();
}
function draw(t) {
  g.setTransform(DPR * F.s, 0, 0, DPR * F.s, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.clearRect(0, 0, MAP.w, MAP.h);
  if (!bg.ok && IMG.map) g.drawImage(IMG.map, 0, 0, MAP.w, MAP.h);
  if (!S) return;
  // slots
  const dragging = S.drag?.moved ? S.heroes[S.drag.from] : null;
  SLOTS.forEach(([x, y], i) => {
    const h = S.heroes[i];
    if (!h) {
      g.save(); g.globalAlpha = .35 + .2 * Math.sin(t * 2 + i); g.strokeStyle = '#f5cf7a'; g.lineWidth = 2; g.setLineDash([6, 8]);
      g.beginPath(); g.ellipse(x, y, 50, 26, 0, 0, 6.283); g.stroke(); g.restore();
    }
    if (dragging && h && i !== S.drag.from && h.type === dragging.type && h.star === dragging.star && h.star < MAX_STAR) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55 + .3 * Math.sin(t * 10); g.fillStyle = '#f5cf7a';
      g.beginPath(); g.ellipse(x, y, 60, 32, 0, 0, 6.283); g.fill(); g.restore();
    }
  });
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
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.h ? drawHero(a.h, a.i, t) : drawFoe(a.f, t);
  // projectiles
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const p of S.proj) {
    if (p.k === 'arrow') { g.save(); g.translate(p.x, p.y); g.rotate(p.a || 0); g.strokeStyle = p.col; g.lineWidth = 4; g.shadowColor = p.col; g.shadowBlur = 12; g.beginPath(); g.moveTo(-26, 0); g.lineTo(6, 0); g.stroke(); g.restore(); }
    else { const r = p.k === 'fire' ? 13 : 10; const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2); gr.addColorStop(0, '#fff'); gr.addColorStop(.35, p.col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r * 2.2, 0, 6.283); g.fill(); }
  }
  // bolts
  for (const b of S.bolts) {
    const k = b.t / .18; g.strokeStyle = `rgba(170,230,255,${k})`; g.lineWidth = b.w * 2; g.shadowColor = '#7fd8ff'; g.shadowBlur = 18;
    g.beginPath(); g.moveTo(b.a[0], b.a[1]); const n = 7;
    for (let i = 1; i < n; i++) { const q = i / n; g.lineTo(b.a[0] + (b.b[0] - b.a[0]) * q + (Math.random() - .5) * 26, b.a[1] + (b.b[1] - b.a[1]) * q + (Math.random() - .5) * 26); }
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
  // merge flashes
  for (const m of S.mergeFx) {
    const k = m.t / m.life; g.globalAlpha = 1 - k;
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + k; const gr = g.createLinearGradient(m.x, m.y, m.x + Math.cos(a) * 160, m.y + Math.sin(a) * 160); gr.addColorStop(0, 'rgba(255,220,140,.9)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x + Math.cos(a - .06) * 170, m.y + Math.sin(a - .06) * 170); g.lineTo(m.x + Math.cos(a + .06) * 170, m.y + Math.sin(a + .06) * 170); g.fill(); }
  }
  g.restore();
  // texts
  for (const tx of S.texts) {
    const k = tx.t / tx.life, sc = k < .15 ? .6 + k / .15 * .6 : 1.2 - (k - .15) * .25;
    g.save(); g.globalAlpha = k > .7 ? (1 - k) / .3 : 1; g.translate(tx.x, tx.y); g.scale(sc, sc);
    g.font = `700 ${Math.round(tx.size * 1.7)}px Oswald, sans-serif`; g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(tx.s, 0, 0); g.fillStyle = tx.c; g.fillText(tx.s, 0, 0); g.restore();
  }
  // dragged hero
  if (S.drag?.moved) { const h = S.heroes[S.drag.from]; drawSprite(h.type, S.drag.x, S.drag.y + 70, 158 + h.star * 8, 1, .9); }
}
function drawHero(h, i, t) {
  const [x, y] = SLOTS[i], B = HEROES[h.type];
  if (S.drag?.moved && S.drag.from === i) return;
  const big = h.type === 'dragon', hgt = (big ? 150 : 158) + h.star * 8;
  // aura by star
  if (h.star >= 2) {
    g.save(); g.globalCompositeOperation = 'lighter'; const a = .18 + .06 * h.star + .08 * Math.sin(t * 3 + i);
    const gr = g.createRadialGradient(x, y - 10, 4, x, y - 10, 80); gr.addColorStop(0, hexA(B.color, a)); gr.addColorStop(1, hexA(B.color, 0));
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y - 10, 70, 40, 0, 0, 6.283); g.fill(); g.restore();
  }
  g.save(); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(x, y + 2, 34, 12, 0, 0, 6.283); g.fill(); g.restore();
  const breathe = 1 + Math.sin(t * 2.4 + i) * .02, lunge = h.lunge || 0, sa = h.spawnA ?? 1;
  const fly = big ? Math.sin(t * 3 + i) * 8 - 18 : 0;
  const lx = (h.face || 1) * lunge * 8;
  drawSprite(h.type, x + lx, y + 4 + fly - (1 - sa) * 40, hgt * breathe * (sa < 1 ? .6 + sa * .4 : 1), h.face === -1 ? -1 : 1, sa, 0, 1 / breathe);
  if (lunge > .5) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (lunge - .5) * .45; drawSprite(h.type, x + lx, y + 4 + fly, hgt * breathe, h.face === -1 ? -1 : 1, 1, 0, 1, 'h'); g.restore(); }
  // stars
  g.save(); g.font = '700 32px Oswald, sans-serif'; g.textAlign = 'center';
  const stars = '★'.repeat(h.star); g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(stars, x, y + 34); g.fillStyle = h.star >= 4 ? '#ffd36a' : h.star >= 3 ? '#e1b0ff' : h.star >= 2 ? '#9fd0ff' : '#f3ead9'; g.fillText(stars, x, y + 34);
  g.restore();
}
function drawFoe(f, t) {
  const D = f.D, h = D.size, bob = Math.abs(Math.sin(f.ph)) * (D.fly ? 0 : 5), fly = D.fly ? 30 + Math.sin(t * 8 + f.ph) * 8 : 0;
  g.save(); g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(f.x, f.y + 2, h * .28, h * .09, 0, 0, 6.283); g.fill(); g.restore();
  const rot = D.fly ? 0 : Math.sin(f.ph) * .06, sq = D.boss ? 1 + Math.sin(f.ph) * .02 : 1;
  const yy = f.y - bob - fly;
  drawSprite(f.type, f.x, yy, h, f.flip, 1, rot, sq);
  if (f.slowT > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .35; drawSprite(f.type, f.x, yy, h, f.flip, 1, rot, sq, 'g'); g.restore(); }
  if (f.flash > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = f.flash / .12 * .45; drawSprite(f.type, f.x, yy, h, f.flip, 1, rot, sq, 'w'); g.restore(); }
  if (f.stunT > 0) { g.save(); g.fillStyle = '#ffe27a'; for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; g.beginPath(); g.arc(f.x + Math.cos(a) * 18, yy - h - 6 + Math.sin(a) * 5, 4, 0, 6.283); g.fill(); } g.restore(); }
  if (!D.boss && f.hp < f.max) {
    const w = Math.max(44, h * .6), x0 = f.x - w / 2, y0 = yy - h - 8;
    g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(x0 - 1, y0 - 1, w + 2, 7); g.fillStyle = f.curseT > 0 ? '#7dff9a' : '#ff4a3a'; g.fillRect(x0, y0, w * Math.max(0, f.hp / f.max), 5);
  }
}
const SIL = {}, SILG = {}, SILH = {};
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

// ---------- player actions ----------
function emptySlots() { return S.heroes.map((h, i) => h ? -1 : i).filter(i => i >= 0); }
function rollType() { const tot = HERO_ORDER.reduce((s, k) => s + HEROES[k].weight, 0); let r = Math.random() * tot; for (const k of HERO_ORDER) { r -= HEROES[k].weight; if (r <= 0) return k; } return 'knight'; }
function summon(slot) {
  if (!S || S.over) return;
  const cost = summonCost(), free = emptySlots();
  if (!free.length) { toast('Все площадки заняты — сливай одинаковых героев'); sfx.deny(); deny($('#bSummon')); return; }
  if (S.gold < cost) { toast('Не хватает золота'); sfx.deny(); deny($('#bSummon')); haptic('err'); return; }
  const i = slot != null && free.includes(slot) ? slot : free[(Math.random() * free.length) | 0];
  S.gold -= cost; S.summons++;
  const type = rollType();
  S.heroes[i] = { type, star: 1, cd: .4, spawnA: 0 };
  const [x, y] = SLOTS[i]; burst(x, y - 50, 24, HEROES[type].color, 220, 3, true); ring(x, y, 10, 90, HEROES[type].color, .45);
  sfx.summon(); haptic('medium');
  if (type === 'dragon') { toast('Легенда! Дракон присоединился'); haptic('ok'); }
  renderHud(); renderDeck();
}
function merge(from, to) {
  const a = S.heroes[from], b = S.heroes[to];
  if (!a || !b || a === b || a.type !== b.type || a.star !== b.star || b.star >= MAX_STAR) return false;
  S.heroes[from] = null; b.star++; b.spawnA = .3; b.cd = .2;
  const [x, y] = SLOTS[to]; S.mergeFx.push({ x, y: y - 50, t: 0, life: .7 });
  burst(x, y - 50, 40, '#ffe08a', 300, 3.5, true); ring(x, y, 10, 130, '#f5cf7a', .55); text(x, y - 150, '★'.repeat(b.star), '#ffd36a', 34);
  sfx.merge(); haptic('heavy'); S.sel = -1; hideInfo();
  return true;
}
function sell(i) {
  const h = S.heroes[i]; if (!h) return;
  const v = Math.round(summonCost() * .4 * h.star);
  S.heroes[i] = null; S.gold += v; S.sel = -1; hideInfo(); sfx.coin(); text(SLOTS[i][0], SLOTS[i][1] - 60, '+' + v, '#f5cf7a', 22, true); renderHud();
}
function upgrade(type) {
  const L = S.lvl[type]; if (L >= UPGRADE_COST.length) return;
  const c = UPGRADE_COST[L]; if (S.gold < c) { toast('Не хватает золота'); sfx.deny(); haptic('err'); return; }
  S.gold -= c; S.lvl[type]++; sfx.upgrade(); haptic('medium');
  S.heroes.forEach((h, i) => { if (h && h.type === type) { const [x, y] = SLOTS[i]; burst(x, y - 60, 14, HEROES[type].color, 160, 2.5, true); } });
  toast(`${HEROES[type].name}: урон +25%`); renderDeck(); renderHud();
}

// ---------- input ----------
function toMap(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / F.s, y: (e.clientY - r.top) / F.s }; }
function slotAt(p) { let best = -1, bd = 88; SLOTS.forEach(([x, y], i) => { const d = Math.hypot(p.x - x, (p.y - (y - 55)) * .7); if (d < bd) { bd = d; best = i; } }); return best; }
cv.addEventListener('pointerdown', e => {
  if (!S || S.over) return; sfx.unlock();
  const p = toMap(e), i = slotAt(p);
  if (i >= 0 && S.heroes[i]) { S.drag = { from: i, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false }; cv.setPointerCapture(e.pointerId); }
  else if (i >= 0) { hideInfo(); S.sel = -1; summon(i); }
  else { S.sel = -1; hideInfo(); }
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
  $('#hWave').textContent = `${S.wave}/${WAVES}`; $('#hLives').textContent = S.lives; renderHudGold();
  $('#sumCost').textContent = summonCost();
  renderDeck();
}
let lastGold = -1;
function renderHudGold() {
  if (!S || S.gold === lastGold) return; lastGold = S.gold;
  $('#hGold').textContent = S.gold; $('#bSummon').classList.toggle('no', S.gold < summonCost());
  document.querySelectorAll('.card').forEach(c => { const k = c.dataset.k, L = S.lvl[k]; c.classList.toggle('can', L < UPGRADE_COST.length && S.gold >= UPGRADE_COST[L]); });
}
function renderDeck() {
  const lvl = S ? S.lvl : {}, gold = S ? S.gold : 0;
  $('#deck').innerHTML = HERO_ORDER.map(k => {
    const H = HEROES[k], L = lvl[k] || 0, max = L >= UPGRADE_COST.length;
    return `<button class="card ${max ? 'max' : ''} ${!max && gold >= UPGRADE_COST[L] ? 'can' : ''}" data-k="${k}" style="--c:${H.color}"><i class="bar"></i><img src="/art/${H.img}?v=${AV}" alt=""><span class="nm">${H.name}</span><span class="lv">${[0, 1, 2, 3].map(j => `<i class="${j < L ? 'on' : ''}"></i>`).join('')}</span><span class="up">${max ? 'МАКС' : `<i class="coin"></i>${UPGRADE_COST[L]}`}</span></button>`;
  }).join('');
  document.querySelectorAll('.card').forEach(c => c.onclick = () => { sfx.unlock(); upgrade(c.dataset.k); });
  lastGold = -1; renderHudGold();
}
function updateNext() {
  const b = $('#bNext'); if (!S) return;
  if (S.phase === 'prep') { $('#nextT').textContent = 'НАЧАТЬ'; $('#nextS').textContent = 'волну 1'; b.classList.add('hot'); }
  else if (S.phase === 'break') { $('#nextT').textContent = 'ДАЛЬШЕ'; $('#nextS').textContent = `через ${Math.ceil(S.breakT)} с · +5`; b.classList.add('hot'); }
  else { $('#nextT').textContent = 'ВОЛНА ' + S.wave; $('#nextS').textContent = S.spawnQ.length ? `ещё ${S.spawnQ.length + S.foes.length}` : `осталось ${S.foes.filter(f => !f.dead).length}`; b.classList.remove('hot'); }
}
setInterval(() => S && S.phase === 'wave' && updateNext(), 400);
function showInfo(i) {
  const h = S.heroes[i], H = HEROES[h.type], st = heroStat(h), box = $('#info');
  const v = Math.round(summonCost() * .4 * h.star);
  const same = S.heroes.some((o, j) => o && j !== i && o.type === h.type && o.star === h.star);
  box.innerHTML = `<h3>${H.name}<span>${'★'.repeat(h.star)}</span></h3><p>${H.desc}</p>
    <div class="st"><div><small>УРОН</small><b>${Math.round(st.dmg)}</b></div><div><small>СКОР.</small><b>${st.rate.toFixed(1)}</b></div><div><small>ДАЛЬН.</small><b>${Math.round(st.range)}</b></div></div>
    ${h.star < MAX_STAR ? `<span class="hint">${same ? 'Перетащи на такого же героя ★ — получишь ' + '★'.repeat(h.star + 1) : 'Найди второго такого же ' + '★'.repeat(h.star) + ' для слияния'}</span>` : '<span class="hint">Максимум звёзд</span>'}
    <button class="sell">Продать +${v}</button>`;
  const [x, y] = SLOTS[i], fx = F.x + x * F.s, fy = F.y + y * F.s;
  box.classList.add('show');
  const bw = box.offsetWidth, bh = box.offsetHeight;
  let left = fx - bw / 2, top = fy - bh - 70 * F.s;
  if (top < 60) top = fy + 30 * F.s;
  left = Math.max(8, Math.min(innerWidth - bw - 8, left));
  Object.assign(box.style, { left: left + 'px', top: top + 'px' });
  gsap.fromTo(box, { scale: .9, opacity: 0 }, { scale: 1, opacity: 1, duration: .25, ease: 'back.out(2)' });
  box.querySelector('.sell').onclick = () => sell(i);
}
function hideInfo() { $('#info').classList.remove('show'); }
function banner(big, small, boss) {
  const el = $('#banner'); el.querySelector('b').textContent = big; el.querySelector('small').textContent = small || ''; el.classList.toggle('boss', !!boss);
  gsap.killTweensOf(el); gsap.fromTo(el, { opacity: 0, scale: 1.6, y: 0 }, { opacity: 1, scale: 1, duration: .45, ease: 'back.out(1.6)' });
  gsap.to(el, { opacity: 0, y: -24, duration: .5, delay: boss ? 2.2 : 1.4, ease: 'power2.in' });
}
let toastT;
function toast(s) { const el = $('#toast'); el.textContent = s; clearTimeout(toastT); gsap.killTweensOf(el); gsap.fromTo(el, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: .2 }); toastT = setTimeout(() => gsap.to(el, { opacity: 0, duration: .3 }), 1800); }
function deny(el) { gsap.fromTo(el, { x: 0 }, { x: 6, duration: .06, repeat: 5, yoyo: true, clearProps: 'x' }); }
function modal(html) { $('#mdBox').innerHTML = html; $('#modal').classList.add('show'); gsap.fromTo('#mdBox', { scale: .85, opacity: 0, y: 20 }, { scale: 1, opacity: 1, y: 0, duration: .45, ease: 'back.out(1.6)' }); }
function closeModal() { $('#modal').classList.remove('show'); }

function gameOver(win) {
  if (S.over) return; S.over = true;
  const best = Math.max(LS.get('rb_best', 0), win ? WAVES : S.wave - 1); LS.set('rb_best', best);
  win ? (sfx.win(), haptic('ok')) : (sfx.lose(), haptic('err'));
  setTimeout(() => modal(`<h2 class="${win ? 'win' : 'lose'}">${win ? 'РУБЕЖ ВЫСТОЯЛ' : 'ЗАМОК ПАЛ'}</h2>
    <p>${win ? 'Королева пепла повержена. Перевал снова твой.' : `Нежить прорвалась на ${S.wave}-й волне.`}</p>
    <div class="stats"><div><small>ВОЛНА</small><b>${win ? WAVES : S.wave}</b></div><div><small>УБИТО</small><b>${S.kills}</b></div><div><small>УРОН</small><b>${fmt(S.dmg)}</b></div></div>
    <p style="font-size:13px;color:#b4a690">Рекорд: ${best} ${best >= WAVES ? '— перевал пройден' : 'волн'}</p>
    <button class="big" id="bAgain">ЕЩЁ РАЗ</button><button class="ghost" id="bMenu" style="width:100%">В меню</button>`), 700);
}
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : Math.round(n);
$('#modal').addEventListener('click', e => {
  if (e.target.id === 'bAgain') { closeModal(); newGame(); }
  if (e.target.id === 'bMenu') { closeModal(); S = null; showMenu(); }
  if (e.target.id === 'bOk') { closeModal(); if (S) S.paused = false; }
});

$('#bSummon').onclick = () => { sfx.unlock(); summon(); };
$('#bNext').onclick = () => {
  sfx.unlock(); if (!S) return;
  if (S.phase === 'prep') startWave();
  else if (S.phase === 'break') { S.gold += 5; startWave(); }
};
$('#bSpeed').onclick = () => { if (!S) return; S.speed = S.speed === 1 ? 2 : 1; $('#bSpeed').textContent = '×' + S.speed; $('#bSpeed').classList.toggle('on', S.speed === 2); sfx.click(); };
$('#bPause').onclick = () => { if (!S || S.over) return; S.paused = true; sfx.click(); modal(`<h2>ПАУЗА</h2><button class="big" id="bOk">ПРОДОЛЖИТЬ</button><button class="ghost" id="bMenu" style="width:100%">Выйти в меню</button>`); };

function showMenu() {
  const best = LS.get('rb_best', 0);
  $('#best').textContent = best ? `Рекорд: ${best >= WAVES ? 'перевал пройден' : best + ' волн'}` : '';
  $('#bSound').textContent = 'Звук: ' + (sfx.muted ? 'выкл' : 'вкл');
  $('#menu').classList.add('show');
  gsap.fromTo('.m-in > *', { y: 24, opacity: 0 }, { y: 0, opacity: 1, stagger: .07, duration: .55, ease: 'back.out(1.5)' });
}
$('#bPlay').onclick = () => {
  sfx.unlock(); sfx.click(); gsap.to('#menu', { opacity: 0, duration: .35, onComplete: () => { $('#menu').classList.remove('show'); $('#menu').style.opacity = ''; } });
  newGame(); if (!LS.get('rb_tut', 0)) { LS.set('rb_tut', 1); setTimeout(howTo, 500); }
};
$('#bSound').onclick = () => { sfx.toggle(); $('#bSound').textContent = 'Звук: ' + (sfx.muted ? 'выкл' : 'вкл'); };
function howTo() {
  if (S) S.paused = true;
  modal(`<h2>КАК ИГРАТЬ</h2><ol>
    <li><b>Призывай</b> героев за золото — они встают на каменные площадки. Можно нажать на пустую площадку.</li>
    <li><b>Перетащи</b> героя на такого же с теми же звёздами — они сольются в одного, сильнее почти вдвое.</li>
    <li><b>Карточки внизу</b> навсегда усиливают всех героев этого вида до конца боя.</li>
    <li>Нежить идёт по змеиной дороге к замку. 20 волн, боссы на 10-й и 20-й.</li></ol>
    <button class="big" id="bOk">ПОНЯТНО</button>`);
}
$('#bHow').onclick = () => howTo();

// ---------- boot ----------
(async function boot() {
  renderDeck(); layout();
  const names = [...new Set([...Object.values(HEROES).map(h => h.img), ...Object.values(FOES).map(f => f.img)])];
  const [map, ...imgs] = await Promise.all([load('map1.webp'), ...names.map(load)]);
  IMG.map = map; if (map) bg.setImage(map);
  Object.entries(HEROES).forEach(([k, h]) => { IMG[k] = imgs[names.indexOf(h.img)]; });
  Object.entries(FOES).forEach(([k, f]) => { IMG[k] = imgs[names.indexOf(f.img)]; });
  renderDeck(); layout(); showMenu(); requestAnimationFrame(frame);
})();
window.__rb = { get S() { return S; }, startWave, summon, merge, upgrade, posAt, PATH_LEN };
