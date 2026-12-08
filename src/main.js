import '@fontsource/alegreya/500.css';
import '@fontsource/alegreya/700.css';
import '@fontsource/alegreya/800.css';
import '@fontsource/alegreya/500-italic.css';
import './style.css';
import { t, setLang, getLang } from './i18n.js';
import { CARDS, CARD_UP, RELICS, ENEMIES, MAX_CARDS, AFTER_FIGHT_HEAL, MILL_MAX, MILL_DMG, ZAGAD_MISS_PENALTY, PATHS, PATH_ORDER, SKILLS, META, FACES } from './data.js';
import * as E from './engine.js';
import { DiceTable } from './dice3d.js';
import { FX } from './fx.js';
import { sfx, setSound, soundOn } from './audio.js';
import { glyphSVG, ICON, SYM_COLOR } from './glyphs.js';
import * as P from './progress.js';
import { GATES } from './data.js';

const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tg = window.Telegram?.WebApp;
const isTG = !!(tg && tg.initData);
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } },
  del(k) { try { localStorage.removeItem(k); } catch { } },
};
const haptic = (type = 'light') => { if (!isTG) return; try { if (['success', 'error', 'warning'].includes(type)) tg.HapticFeedback.notificationOccurred(type); else tg.HapticFeedback.impactOccurred(type); } catch { } };
let shakeOn = LS.get('nd_shake', true);
const dec = v => String(v).replace('.', getLang() === 'ru' ? ',' : '.');

if (isTG) {
  try {
    tg.ready(); tg.expand(); tg.disableVerticalSwipes?.();
    tg.setHeaderColor?.('#05070c'); tg.setBackgroundColor?.('#05070c'); tg.setBottomBarColor?.('#05070c');
    if (/iPhone|Android/i.test(navigator.userAgent) && tg.isVersionAtLeast?.('8.0')) tg.requestFullscreen?.();
  } catch { }
}

// ---------- layout: fixed-design stage, rotated to landscape on portrait screens ----------
const L = { portrait: false, sw: 0, sh: 0, s: 1, W: 1320, H: 742, ox: 0 };
let table = null, fx = null;
function layout() {
  const sw = innerWidth, sh = innerHeight;
  const vert = sh > sw * 1.05;
  let s, W, H, ox = 0;
  if (vert) { W = 430; s = sw / W; H = sh / s; }
  else { s = Math.max(sh / 742, Math.min(1, sh / 490)); H = sh / s; W = Math.min(sw / s, H * 2.3); ox = (sw - W * s) / 2; }
  Object.assign(L, { vert, portrait: false, sw, sh, s, W, H, ox });
  const rot = $('#rot');
  rot.style.width = sw + 'px'; rot.style.height = sh + 'px'; rot.style.transform = 'none';
  const st = $('#stage');
  st.classList.toggle('vert', vert);
  st.style.width = W + 'px'; st.style.height = H + 'px';
  st.style.transform = `translate(${ox}px,0) scale(${s})`;
  document.documentElement.style.setProperty('--W', W + 'px');
  document.documentElement.style.setProperty('--H', H + 'px');
  layoutCards();
  const b = $('#board'), und = $('#btnThread'), fc = $('#forecast'), pl = $('.player');
  let bw, bh, top;
  if (vert) {
    // stack from the bottom: action bar, two card rows, player row; board above; enemy on top
    const r = S.run, per = r ? Math.max(r.deck.filter(c => CARDS[c].kind === 'strike').length, r.deck.filter(c => CARDS[c].kind === 'trick').length) : 3;
    const BAR = 12 + 52, PLAYER = 50, HUD = 132;
    let cwMax = Math.min(96, (W - 24 - (per - 1) * 8) / per), cw = cwMax;
    bw = Math.round(W * 1.42);
    const fit = () => { bh = Math.round(bw / 1.5); const cardsH = cw * 1.5 * 2 + 46; top = Math.round(H - BAR - 10 - cardsH - 6 - PLAYER - bh * 0.43); return top - bh * 0.2; };
    while (fit() < HUD && bw > W * 1.1) bw -= 8;
    while (fit() < HUD && cw > 64) cw -= 2;
    fit();
    top = Math.min(top, Math.round(H * 0.34));
    document.documentElement.style.setProperty('--cw', cw + 'px');
    document.documentElement.style.setProperty('--cg', Math.min(8, (W - 24 - per * cw) / Math.max(1, per - 1)) + 'px');
    L.cardsBottom = BAR + 10;
    pl.style.top = Math.round(top + bh * 0.43) + 'px';
    und.style.left = ''; und.style.top = '';
    fc.style.top = Math.round(top - bh * 0.2 - 30) + 'px';
  } else {
    bw = Math.round(Math.min(820, H * 1.06)); bh = Math.round(bw / 1.5); top = Math.round(H * 0.395);
    pl.style.top = '';
    und.style.left = Math.round((W - bw) / 2 + bw * 0.06) + 'px'; und.style.top = Math.round(top + bh * 0.24) + 'px';
    fc.style.top = '';
  }
  b.style.width = bw + 'px'; b.style.height = bh + 'px';
  b.style.left = Math.round((W - bw) / 2) + 'px'; b.style.top = top + 'px';
  L.board = { x: (W - bw) / 2, y: top, w: bw, h: bh };
  const bg = $('#bgImg'); if (S.fight) bg.style.backgroundPosition = '50% 0%';
  fx && fx.resize(W, H, s);
  table && table.setScale(s);
  S.fight && renderHint();
}
function toStage(X, Y) { return { x: (X - L.ox) / L.s, y: Y / L.s }; }
function stageRect(el) {
  const r = el.getBoundingClientRect();
  const a = toStage(r.left, r.top), b = toStage(r.right, r.bottom);
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y), cx: x + Math.abs(a.x - b.x) / 2, cy: y + Math.abs(a.y - b.y) / 2 };
}
addEventListener('resize', () => setTimeout(layout, 50));
addEventListener('orientationchange', () => setTimeout(layout, 250));
tg?.onEvent?.('viewportChanged', () => setTimeout(layout, 50));
tg?.onEvent?.('fullscreenChanged', () => setTimeout(layout, 50));

// ---------- art ----------
const ART = n => `/art/${n}.webp`;
['menu', 'mummy', 'sobek', 'apep', 'anubis'].forEach(n => { const i = new Image(); i.src = ART(n); });
let curArt = null;
function setBg(name, pos = '50% 30%') {
  const a = $('#bgImg'), b = $('#bgNext');
  const size = name === 'menu' && !L.vert ? 'max(130%, 195vh) auto' : 'cover';
  if (curArt === name) return Promise.resolve();
  curArt = name;
  return new Promise(res => {
    const img = new Image(); img.src = ART(name);
    const go = () => {
      b.style.backgroundImage = `url(${ART(name)})`; b.style.backgroundPosition = pos; b.style.backgroundSize = size; b.classList.add('show');
      setTimeout(() => { a.style.backgroundImage = b.style.backgroundImage; a.style.backgroundPosition = pos; a.style.backgroundSize = size; a.className = 'bg-img'; b.classList.remove('show'); res(); }, 800);
    };
    img.complete ? go() : (img.onload = go, img.onerror = go);
  });
}

// ---------- state ----------
const META_KEY = 'ad_meta';
const loadMeta = () => P.ensure(Object.assign({ ka: 0, lv: {}, maxCircle: 0, kaTotal: 0 }, LS.get(META_KEY, {})));
let M = loadMeta();
const saveMeta = () => LS.set(META_KEY, M);
const metaLv = id => M.lv[id] || 0;
const pathUnlocked = p => p === 'sekhmet' || metaLv('p_' + p) > 0;
const S = { stats: { dmg: 0, max: 0, zag: 0, gates: 0 }, xpRun: 0, run: null, fight: null, busy: false, keptOrder: [], history: [], sel: [], screen: 'menu', tipFor: null };

function applyI18n() {
  document.title = t.title;
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t[el.dataset.t]; });
  document.querySelectorAll('.lang').forEach(b => b.classList.toggle('on', b.dataset.lang === getLang()));
  $('#btnExit').style.display = isTG ? '' : 'none';
  renderMenu();
  if (S.fight) renderAll();
}
function showScreen(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); S.screen = id; }

// ---------- menu ----------
function renderMenu() {
  M = loadMeta();
  const qc = P.questsClaimable(M);
  $('#btnQuests').innerHTML = `${t.quests}${qc ? `<i class="dot">${qc}</i>` : ''}`;
  $('#btnProfile').innerHTML = `${t.profile}`;
  $('#soul').innerHTML = `<span class="soul-lv">${M.level}</span><span class="soul-b"><b>${t.soul(M.level)}</b><span class="xpbar"><i style="width:${Math.round(M.xp / P.xpNeed(M.level) * 100)}%"></i></span><small>${t.xp(M.xp, P.xpNeed(M.level))}</small></span>`;
  const saved = LS.get('ad_run', null);
  const c = $('#btnContinue'), s = $('#btnStart');
  c.style.display = saved ? '' : 'none';
  c.innerHTML = `<i>◆</i>${t.continue}<i>◆</i>`;
  s.innerHTML = saved ? t.newRun : `<i>◆</i>${t.start}<i>◆</i>`;
  s.classList.toggle('sub', !!saved);
  const best = LS.get('ad_best', 0);
  $('#best').innerHTML = `<b class="ka">${t.kaTotal(M.ka)}</b>${best ? ` · ${t.best}: ${best}/${GATES}` : ''}`;
}
function goMenu() { closeTip(); closeModal(); showScreen('menu'); setBg('menu', L.vert ? '42% 50%' : '88% 62%'); fx.setMood('sand'); renderMenu(); S.fight = null; }
$('#btnStart').onclick = () => { sfx.unlock(); sfx.click(); openPathSelect(); };
$('#btnHall').onclick = () => { sfx.unlock(); sfx.click(); openHall(); };
$('#btnQuests').onclick = () => { sfx.unlock(); sfx.click(); openQuests(); };
$('#btnProfile').onclick = () => { sfx.unlock(); sfx.click(); openProfile(); };
$('#btnContinue').onclick = () => { sfx.unlock(); sfx.click(); S.run = LS.get('ad_run', null); if (!S.run || !S.run.path) return openPathSelect(); S.stats = S.stats || { dmg: 0, max: 0, zag: 0, gates: 0 }; S.xpRun = S.xpRun || 0; beginFight(true); };
$('#btnSettings').onclick = () => { sfx.unlock(); openSettings(); };
$('#btnHowto').onclick = () => { sfx.unlock(); openHowto(); };
$('#btnExit').onclick = () => { try { tg?.close(); } catch { } };
document.querySelectorAll('.lang').forEach(b => b.onclick = () => { setLang(b.dataset.lang); applyI18n(); });
function maybeTutorial(next) { if (LS.get('nd_tut', false)) return next(); LS.set('nd_tut', true); openHowto(next); }

// ---------- modals ----------
function openModal(html, onClose) {
  $('#modalBox').classList.remove('wide');
  $('#modalBox').innerHTML = html; $('#modal').classList.add('open');
  $('#modal').onclick = e => { if (e.target.id === 'modal' && onClose !== false) { closeModal(); onClose && onClose(); } };
}
function closeModal() { $('#modal').classList.remove('open'); }
function openSettings() {
  const row = (label, id, val) => `<div class="set-row"><span>${label}</span><button class="toggle ${val ? 'on' : ''}" id="${id}"><i></i></button></div>`;
  openModal(`<h2>${t.settings}</h2>
    ${row(t.sound, 'setSound', soundOn())}${row(t.shake, 'setShake', shakeOn)}
    <div class="set-row"><span>${t.lang}</span><div class="seg"><button data-l="ru" class="${getLang() === 'ru' ? 'on' : ''}">RU</button><button data-l="en" class="${getLang() === 'en' ? 'on' : ''}">EN</button></div></div>
    <button class="m-btn" id="setBack">${t.back}</button>`);
  $('#setSound').onclick = e => { setSound(!soundOn()); e.currentTarget.classList.toggle('on', soundOn()); renderTopbar(); };
  $('#setShake').onclick = e => { shakeOn = !shakeOn; LS.set('nd_shake', shakeOn); e.currentTarget.classList.toggle('on', shakeOn); };
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { setLang(b.dataset.l); applyI18n(); openSettings(); });
  $('#setBack').onclick = closeModal;
}
function openHowto(next) {
  const syms = ['axe', 'spark', 'shield', 'moon'].map(s => `<span class="sym-chip">${glyphSVG(s)}${t.sym[s]}</span>`).join('');
  openModal(`<h2>${t.howto}</h2><div class="sym-row">${syms}</div><ol class="howto">${t.howtoText.map(x => `<li>${x}</li>`).join('')}</ol>
    <button class="m-btn" id="howOk">${next ? t.start : t.close}</button>`, next);
  $('#howOk').onclick = () => { closeModal(); next && next(); };
}
function openPause() {
  openModal(`<h2>${t.night(S.run.night + 1, GATES)}</h2>
    <button class="m-btn" id="pContinue">${t.continue}</button><button class="m-link" id="pTree">${t.pathTree}</button>
    <button class="m-link" id="pHow">${t.howto}</button><button class="m-link" id="pSet">${t.settings}</button><button class="m-link" id="pMenu">${t.toMenu}</button>`);
  $('#pContinue').onclick = closeModal; $('#pTree').onclick = openTree; $('#pHow').onclick = () => openHowto(); $('#pSet').onclick = openSettings; $('#pMenu').onclick = goMenu;
}
let toastT;
function toast(msg, cls = '') { const el = $('#toast'); el.textContent = msg; el.className = 'toast show ' + cls; clearTimeout(toastT); toastT = setTimeout(() => el.className = 'toast', 2300); }

// ---------- fight ----------
async function beginFight(fromMenu) {
  const run = S.run;
  LS.set('ad_run', run);
  const en = ENEMIES[run.night];
  S.fight = E.newFight(run); S.keptOrder = []; S.history = []; S.sel = [];
  $('#curtainT').textContent = t.enemies[en.id][0];
  if (S.actBreak) { S.actBreak = false; $('#curtainT').textContent = `${t.act2} · ${t.enemies[en.id][0]}`; toast(t.act2Sub, 'gold'); }
  $('#curtainS').textContent = t.night(run.night + 1, GATES) + ' · ' + t.enemies[en.id][1];
  $('#curtain').classList.toggle('boss', !!en.boss);
  $('#curtain').style.setProperty('--art', `url(/art/${en.art}.webp)`);
  $('#curtain').classList.add('show');
  await sleep(fromMenu ? 650 : 400);
  showScreen('battle');
  if (!table) {
    table = new DiceTable($('#tray'), { onClack: v => sfx.clack(v) });
    table.setSkin(M.skin);
    table.setScale(L.s);
    $('#tray').addEventListener('pointerdown', onTrayTap);
  }
  table.setCount(E.diceCount(run)); table.hideAll(); layout();
  fx.setMood('sand');
  $('#bgImg').classList.remove('dead');
  await setBg(en.art, '50% 0%');
  E.startTurn(run, S.fight);
  renderAll(true);
  await sleep(800);
  $('#curtain').classList.remove('show');
  setTimeout(() => { banner(t.yourTurn, 'you'); dealCards(); }, 500);
  if (S.fight.wasCursed) toast(t.cursed, 'bad');
}

// ---------- preview math ----------
function selInfo() {
  const f = S.fight, r = S.run;
  let bonus = 0, block = 0, weaken = 0, dmg = 0, real = 0, first = true, zagadIn = false;
  const ordered = [...S.sel].sort((a, b) => (CARDS[a].kind === 'trick' ? 0 : 1) - (CARDS[b].kind === 'trick' ? 0 : 1));
  let shield = f.enemy.shield, fury = r.path === 'sekhmet' ? f.fury : 0;
  for (const id of ordered) {
    const c = CARDS[id];
    if (c.nextStrike) bonus += E.stat(r, id, 'nextStrike');
    block += E.cardBlock(r, id);
    if (c.weaken) weaken += E.stat(r, id, 'weaken');
    if (c.dmg) {
      const d = E.strikeDamage(r, f, id, true, { nextStrike: first ? f.nextStrike + bonus : 0, fury: first ? fury : (E.has(r, 's_eyera') ? Math.floor(fury / 2) : 0) });
      if (f.zagad && f.zagad.card === id) zagadIn = true;
      if (first && E.has(r, 's_eyera')) fury = Math.floor(fury / 2); else if (first) fury = 0;
      first = false; dmg += d;
      if (c.pierce) real += d; else { const ab = Math.min(shield, d); shield -= ab; real += d - ab; }
      if (E.has(r, 's_flame')) real += 3;
    }
  }
  return { dmg, real: Math.min(real, f.enemy.hp), block, weaken, zagadIn, ordered };
}
function incoming(info) {
  const f = S.fight, e = f.enemy;
  const r = S.run, pen = f.zagad && !info.zagadIn && !E.has(r, 't_foresee') ? ZAGAD_MISS_PENALTY : 0;
  let atk = 0, blk = f.block + info.block, real = 0, firstHit = true;
  for (const it of E.currentIntent(f)) if (it.t === 'atk') for (let i = 0; i < (it.n || 1); i++) {
    const v = Math.max(0, E.atkValue(r, f, it.v) + e.str + (firstHit ? pen : 0) - f.weaken - info.weaken - (E.has(r, 't_stars') ? 2 : 0)); firstHit = false;
    atk += v; const ab = Math.min(blk, v); blk -= ab; real += v - ab;
  }
  return { atk, block: f.block + info.block, real };
}
function availCounts(extraSel = []) {
  const c = E.countAvail(S.fight);
  for (const id of [...S.sel, ...extraSel]) for (const [k, n] of Object.entries(CARDS[id].req)) c[k] -= n;
  return c;
}
function canSelect(id) {
  const f = S.fight;
  if (!f.rolled || f.over || S.sel.includes(id)) return false;
  const c = availCounts([id]);
  return Object.values(c).every(v => v >= 0);
}

// ---------- rendering ----------
function renderTopbar() {
  $('#nightLabel').innerHTML = `<i>◆</i>${t.night(S.run.night + 1, GATES)}`;
  $('#tbSound').innerHTML = soundOn() ? ICON.sound : ICON.mute;
  $('#tbInfo').innerHTML = ICON.info; $('#tbPause').innerHTML = ICON.pause;
}
$('#tbSound').onclick = () => { setSound(!soundOn()); renderTopbar(); };
$('#tbInfo').onclick = () => openHowto();
$('#tbPause').onclick = openPause;

function intentText(it, f, plain) {
  if (it.t === 'atk') { const v = Math.max(0, E.atkValue(S.run, f, it.v) + (plain ? 0 : f.enemy.str - f.weaken - (E.has(S.run, 't_stars') ? 2 : 0))); return [t.intents.atk(1, 1).replace(/\d+/, '').trim(), v, it.n > 1 ? `×${it.n}` : '']; }
  if (it.t === 'curse' || it.t === 'seal' || it.t === 'devour') return [t.intents[it.t], '', ''];
  if (it.t === 'poison') return [t.intents.poison(0).replace(/\d+/, '').trim(), Math.round(it.v * f.enemy.atkScale), ''];
  const s = t.intents[it.t](Math.round(it.v * f.enemy.atkScale)); const m = s.match(/^(.*?)(\d+)$/); return m ? [m[1].trim(), m[2], ''] : [s, '', ''];
}
const INT_ICON = { atk: ICON.claw, buff: ICON.rage, shield: ICON.block, heal: ICON.heal, curse: ICON.curse, poison: ICON.curse, seal: ICON.info, devour: ICON.block };

function renderEnemy() {
  const f = S.fight, e = f.enemy, info = selInfo();
  $('#eName').textContent = t.enemies[e.id][0];
  $('#eHpText').innerHTML = info.real > 0 ? `${e.hp} <b>→ ${e.hp - info.real}</b>` : `${e.hp}`;
  $('#eFill').style.width = (e.hp - info.real) / e.maxHp * 100 + '%';
  $('#ePred').style.left = (e.hp - info.real) / e.maxHp * 100 + '%';
  $('#ePred').style.width = info.real / e.maxHp * 100 + '%';
  const b = [];
  if (e.shield > 0) b.push(`<span class="chip blue">${ICON.block}${e.shield}</span>`);
  if (e.str > 0) b.push(`<span class="chip red">${ICON.rage}+${e.str}</span>`);
  if (e.curse > 0) b.push(`<span class="chip violet" title="${t.curseRes}">${glyphSVG('moon', 'glyph')}${e.curse}</span>`);
  $('#eBadges').innerHTML = b.join('');
  const pen = f.zagad && !info.zagadIn && !E.has(S.run, 't_foresee') ? ZAGAD_MISS_PENALTY : 0;
  $('#intent').innerHTML = E.currentIntent(f).map(it => {
    const [txt, v, n] = intentText(it, f);
    const vv = it.t === 'atk' ? Math.max(0, v - info.weaken) : v;
    return `<span class="it it-${it.t}">${INT_ICON[it.t]}<span>${txt}</span>${vv !== '' ? `<b>${vv}${n}</b>` : ''}</span>`;
  }).join('') + (pen ? `<span class="it-pen">+${pen}</span>` : '');
  $('#intentNext').textContent = `${t.next}: ` + E.nextIntent(f).map(it => { const [a, v, n] = intentText(it, f, true); return `${a} ${v}${n}`.trim(); }).join(', ');
}

function renderPlayer() {
  const r = S.run, f = S.fight, info = selInfo(), inc = incoming(info);
  const after = Math.max(0, r.hp - inc.real);
  $('#pHp').innerHTML = inc.real > 0 ? `${r.hp} <b>→ ${after}</b>` : `${r.hp}`;
  const N = 14, unit = r.maxHp / N, full = Math.ceil(r.hp / unit - 1e-6), keep = Math.ceil(after / unit - 1e-6);
  let sq = '';
  for (let i = 0; i < N; i++) sq += `<i class="${i < keep ? 'on' : i < full ? 'lose' : ''}${i === 6 ? ' gap' : ''}"></i>`;
  $('#pSq').innerHTML = sq;
  $('#pCalc').innerHTML = inc.atk > 0
    ? (inc.block > 0 ? `${ICON.claw}<span>${t.calc(inc.atk, `${ICON.block}${inc.block}`, inc.real)}</span>` : `${ICON.claw}<span>${t.calcNo(inc.atk)}</span>`)
    : (f.block > 0 ? `${ICON.block}<span>${f.block}</span>` : '');
  let res = '';
  if (r.path === 'sekhmet') res += `<span class="chip fury" title="${t.fury}">${ICON.rage}${t.fury} ${f.fury}</span>`;
  if (E.has(r, 'o_rebirth')) res += `<span class="chip green ${r.reviveUsed ? 'off' : ''}">${ICON.heal}${r.reviveUsed ? t.reviveDone : t.revive}</span>`;
  if (r.path === 'osiris' && f.block > 0) res += `<span class="chip blue">${ICON.block}${f.block}</span>`;
  if (f.poison > 0) res += `<span class="chip poison">${ICON.curse}${t.intents.poison(f.poison)}</span>`;
  if (f.sealed) res += `<span class="chip seal">${glyphSVG(f.sealed, 'glyph')}${t.sealedChip(t.sym[f.sealed])}</span>`;
  $('#pRelics').innerHTML = res + r.relics.map(id => `<button class="relic" data-relic="${id}">${relicIcon(id)}</button>`).join('');
  $('#pRelics').querySelectorAll('.relic').forEach(el => el.onclick = () => toast(`${t.relics[el.dataset.relic][0]} — ${t.relics[el.dataset.relic][1]}`));
}
function relicIcon(id) { const m = { horseshoe: 'axe', candle: 'moon', tooth: 'axe', towel: 'shield', amulet: 'shield', salt: 'spark' }; return glyphSVG(m[id], 'glyph rg-' + id); }

function cardEffectText(id) {
  const c = CARDS[id], parts = [];
  if (c.dmg) parts.push(t.dmg(S.fight ? E.strikeDamage(S.run, S.fight, id) : E.stat(S.run, id, 'dmg')));
  if (c.block) parts.push(t.block(S.run ? E.cardBlock(S.run, id) : c.block));
  if (c.heal) parts.push(t.heal(E.stat(S.run, id, 'heal')));
  if (c.nextStrike) parts.push(t.nextStrike(E.stat(S.run, id, 'nextStrike')));
  if (c.weaken) parts.push(t.weaken(E.stat(S.run, id, 'weaken')));
  if (c.pierce) parts.push(t.pierce);
  return parts.join(', ');
}
function shortEff(id) {
  const c = CARDS[id];
  if (c.nextStrike) return (getLang() === 'ru' ? 'след. удар +' : 'next hit +') + E.stat(S.run, id, 'nextStrike');
  if (c.weaken) return (getLang() === 'ru' ? 'удар −' : 'hit −') + E.stat(S.run, id, 'weaken');
  if (c.block && !c.dmg) return t.block(S.run ? E.cardBlock(S.run, id) : c.block);
  return '';
}
function reqHTML(id, lit) {
  const c = lit ? { ...lit } : null, out = [];
  for (const [s, n] of Object.entries(CARDS[id].req)) for (let i = 0; i < n; i++) {
    const on = c ? (c[s]-- > 0) : true;
    out.push(glyphSVG(s, 'glyph req' + (on ? ' on' : '')));
  }
  return out.join('');
}
const MAIN_SYM = id => { const r = CARDS[id].req; return Object.keys(r).sort((a, b) => r[b] - r[a])[0]; };
let chanceCache = {};

function layoutCards() {
  if (!S.run) return;
  const r = S.run, n = r.deck.length, W = L.W;
  if (L.vert) { $('#stage').classList.remove('compact'); return; }
  const normalSide = Math.max(W * 0.094 + 240, W * 0.08 + 250) + 12;
  const need = n * 88 + (n - 1) * 8 + 27;
  const compact = W - 2 * normalSide < need;
  $('#stage').classList.toggle('compact', compact);
  const side = compact ? W * 0.025 + 236 : normalSide;
  const avail = W - 2 * side;
  const cw = Math.max(60, Math.min(90, (avail - 27 - (n - 1) * 8) / n));
  const gap = Math.min(8, (avail - 27 - n * cw) / Math.max(1, n - 1));
  document.documentElement.style.setProperty('--cw', cw + 'px');
  document.documentElement.style.setProperty('--cg', gap + 'px');
}

function renderCards() {
  const f = S.fight, r = S.run;
  const strikes = r.deck.filter(c => CARDS[c].kind === 'strike'), tricks = r.deck.filter(c => CARDS[c].kind === 'trick');
  const counts = E.countAvail(f);
  const card = id => {
    const c = CARDS[id], sel = S.sel.includes(id), can = canSelect(id), ch = chanceCache[id] ?? 0;
    const z = f.zagad && f.zagad.card === id;
    const lit = f.rolled ? counts : null;
    const cls = ['card', 'lv' + E.cardLv(r, id), c.kind, sel ? 'sel' : '', can ? 'can' : '', z ? 'zag' : '', f.played.includes(id) ? 'played' : ''].join(' ');
    const num = c.dmg ? E.strikeDamage(r, f, id) : '';
    let sub = c.kind === 'strike' ? (z ? `${t.zagad} ×${dec(f.zagad.mult)}` : (f.rolled && can ? cardEffectText(id) : t.chanceSub(ch))) : shortEff(id);
    const tag = c.kind === 'strike' && !z && !f.rolled ? `<span class="c-tag">${ch}% <b>×${dec(E.zagadMult(S.run, f))}</b></span>` : (z ? `<span class="c-tag gold">×${dec(f.zagad.mult)}</span>` : '');
    return `<button class="${cls}" data-card="${id}">${tag}
      ${c.kind === 'strike' ? `<span class="c-ribbon"><i></i>${num}</span>` : `<span class="c-gem g-${MAIN_SYM(id)}">${glyphSVG(MAIN_SYM(id))}</span>`}
      <img class="c-art" src="/art/ic/${id}.webp" alt="" draggable="false" />
      <span class="c-req">${reqHTML(id, lit)}</span>
      <span class="c-name">${t.cards[id]}</span>${E.cardLv(r, id) > 1 ? `<span class="c-stars s${E.cardLv(r, id)}">${t.stars(E.cardLv(r, id))}</span>` : ''}
      <span class="c-sub">${sub}</span>
    </button>`;
  };
  $('#cards').innerHTML = `<div class="c-group"><div class="c-label">${t.strikes}</div><div class="c-row">${strikes.map(card).join('')}</div></div>
    <i class="c-dia"></i>
    <div class="c-group"><div class="c-label">${t.tricks}</div><div class="c-row">${tricks.map(card).join('')}</div></div>`;
  $('#cards').querySelectorAll('.card').forEach(el => {
    el.onclick = e => { e.stopPropagation(); onCardTap(el.dataset.card); };
    el.onpointerenter = e => { if (e.pointerType === 'mouse' && !S.busy) { showTip(el.dataset.card, false); hintDiceFor(el.dataset.card); } };
    el.onpointerleave = e => { if (e.pointerType === 'mouse' && !S.tipPinned) { closeTip(); } };
  });
}

function renderActions() {
  const f = S.fight, r = S.run;
  const rb = $('#btnRoll'), eb = $('#btnEnd');
  const canR = E.canRoll(f) && !S.busy;
  rb.disabled = !canR;
  const used = f.rollsMax - f.rollsLeft;
  const dots = Array.from({ length: f.rollsMax }, (_, i) => `<i class="${i < used ? 'u' : ''}"></i>`).join('');
  const lbl = f.rollsLeft > 0 ? (f.rolled ? t.more(f.rollsLeft) : t.roll) : t.noRolls;
  rb.innerHTML = `<b>${lbl}</b><span class="dots">${dots}</span>`;
  const info = selInfo();
  eb.disabled = S.busy;
  eb.classList.toggle('hot', S.sel.length > 0);
  eb.innerHTML = `<b>${S.sel.length ? `${t.endTurn}${info.dmg ? ' ' + info.dmg : ''}` : t.skip}</b>${info.zagadIn ? `<em>×${dec(f.zagad.mult)}</em>` : ''}`;
  // thread
  const th = $('#btnThread');
  const thr = r.threads > 0 && S.history.length > 0 && !S.busy;
  th.classList.toggle('show', thr || L.vert); th.disabled = !thr;
  th.classList.toggle('empty', r.threads <= 0);
  th.innerHTML = `<span class="u-ico">${ICON.thread}<i>${r.threads}</i></span><span class="u-t"><b>${t.undo}</b><small>${t.undoLeft(r.threads)}</small></span>`;
  $('#threadLbl').textContent = t.threadsOf(r.threads, r.threadsMax || r.threads);
  const cl = $('#coil'), ready = r.mill >= MILL_MAX && !f.over;
  cl.classList.toggle('ready', ready);
  let arcs = '';
  for (let i = 0; i < MILL_MAX; i++) {
    const a0 = -Math.PI / 2 + i * Math.PI * 2 / MILL_MAX + 0.07, a1 = a0 + Math.PI * 2 / MILL_MAX - 0.14, R = 46;
    const p = (a) => `${(50 + R * Math.cos(a)).toFixed(2)} ${(50 + R * Math.sin(a)).toFixed(2)}`;
    arcs += `<path d="M${p(a0)} A${R} ${R} 0 0 1 ${p(a1)}" class="${i < r.mill ? 'on' : ''}${i === r.mill - 1 && S.lastMill !== r.mill ? ' new' : ''}"/>`;
  }
  S.lastMill = r.mill;
  cl.innerHTML = `<svg class="w-ring" viewBox="0 0 100 100">${arcs}</svg><img class="w-disc" src="/art/scarab.webp" alt="" draggable="false"/>
    <span class="w-lbl">${ready ? `${t.millReady} <b>${MILL_DMG}</b>` : `${t.mill} <b>${r.mill}/${MILL_MAX}</b>`}</span>`;
  // forecast
  const fc = $('#forecast'); let ftxt = '';
  if (f.zagad && !info.zagadIn && !f.zagad.hit) ftxt = t.forecastZ(t.cards[f.zagad.card], ZAGAD_MISS_PENALTY);
  fc.innerHTML = ftxt ? `<span>${ftxt}</span>` : ''; fc.classList.toggle('show', !!ftxt);
}

function renderHint() {
  const f = S.fight; let h = '';
  if (!f.rolled) h = t.firstRoll; else if (!L.vert && E.canRoll(f) && !S.keptOrder.length && !S.sel.length) h = t.tapToKeep;
  const el = $('#hint'); if (h) el.textContent = h;
  el.className = 'hint ' + (!f.rolled ? 'center' : 'low') + (h && !S.busy ? ' show' : '');
  const B = L.board; if (B) el.style.top = Math.round(B.y + B.h * (!f.rolled ? 0.17 : 0.425)) + 'px';
}

function renderAll() {
  if (!S.fight) return;
  chanceCache = {}; for (const id of S.run.deck) chanceCache[id] = E.chance(S.run, S.fight, id);
  layoutCards();
  renderTopbar(); renderEnemy(); renderPlayer(); renderCards(); renderActions(); renderHint();
}

// ---------- tooltip ----------
function showTip(id, pinned) {
  const f = S.fight, c = CARDS[id], ch = chanceCache[id] ?? 0;
  const el = document.querySelector(`.card[data-card="${id}"]`); if (!el) return;
  const z = canZagad(id), m = E.zagadMult(S.run, f);
  const keepable = f.rolled && E.canRoll(f) && E.keepPlan(f, id).length > 0 && !canSelect(id);
  const head = c.kind === 'strike' && !f.rolled ? `${t.zagad} — ${t.cards[id]}, ${t.chance(ch)}` : `${t.cards[id]}${f.played.includes(id) ? '' : ` · ${t.chance(ch)}`}`;
  const need = Object.entries(c.req).map(([s, n]) => `${n}× ${t.sym[s]}`).join(', ');
  const tip = $('#tip');
  tip.innerHTML = `<div class="tp-h">${head}</div><div class="tp-e">${cardEffectText(id)}</div>
    <div class="tp-d">${t.need}: ${need}.${z ? ' ' + t.zagadHint(dec(m)) : ''}</div>
    ${pinned && (z || keepable) ? `<div class="tp-b">${keepable ? `<button id="tpKeep">${t.keepFor}</button>` : ''}${z ? `<button class="gold" id="tpZag">${t.zagad} ×${dec(m)}</button>` : ''}</div>` : (z ? `<div class="tp-g">${getLang() === 'ru' ? 'Нажми на карту: поставить Загад перед броском' : 'Tap the card: cast an Omen before rolling'}</div>` : '')}`;
  const r = stageRect(el);
  tip.classList.add('show');
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(L.W - tw - 8, r.cx - tw / 2)) + 'px';
  tip.style.top = (r.y - th - 14) + 'px';
  S.tipFor = id; S.tipPinned = pinned;
  if (pinned) {
    if (keepable) $('#tpKeep').onclick = e => { e.stopPropagation(); keepFor(id); closeTip(); };
    if (z) $('#tpZag').onclick = e => { e.stopPropagation(); setZagad(id); };
  }
}
function closeTip() { $('#tip').classList.remove('show'); S.tipFor = null; S.tipPinned = false; table && table.setHint([]); }
document.addEventListener('pointerdown', e => { if (S.tipPinned && !e.target.closest('#tip') && !e.target.closest('.card')) closeTip(); });

function canZagad(id) {
  const f = S.fight;
  return CARDS[id].kind === 'strike' && !f.played.length && f.rollsLeft > 0 && !E.canPlay(f, id) && !(f.zagad && f.zagad.card === id);
}
function setZagad(id) {
  const f = S.fight;
  f.zagad = { card: id, mult: E.zagadMult(S.run, f) };
  sfx.zagad(); haptic('medium'); closeTip();
  const el = document.querySelector(`.card[data-card="${id}"]`);
  if (el) { const r = stageRect(el); fx.burst(r.cx, r.cy, '#ffd36a', 36, 200, 2.4); }
  renderAll();
}
function keepFor(id) {
  const f = S.fight, plan = new Set(E.keepPlan(f, id));
  for (const d of f.dice) { if (!d.used && d.kept && !plan.has(d.id)) toggleKeep(d.id); }
  for (const did of plan) if (!f.dice[did].kept) toggleKeep(did);
}
function hintDiceFor(id) { if (table && S.fight.rolled) table.setHint(E.keepPlan(S.fight, id)); }

// ---------- interactions ----------
function onTrayTap(e) {
  if (S.busy || !S.fight || !S.fight.rolled) return;
  const p = toStage(e.clientX, e.clientY), b = $('#board');
  const id = table.pick(p.x - b.offsetLeft, p.y - b.offsetTop);
  if (id != null) toggleKeep(id);
}
function toggleKeep(id) {
  const f = S.fight, d = f.dice[id];
  if (d.used || f.rollsLeft <= 0) return;
  if (d.kept) {
    d.kept = false; S.keptOrder = S.keptOrder.filter(x => x !== id);
    table.unkeep(id); table.relayoutSlots(S.keptOrder); sfx.unkeep();
  } else {
    if (S.keptOrder.length >= table.slotCount()) return;
    d.kept = true; S.keptOrder.push(id); table.keep(id, S.keptOrder.length - 1); sfx.keep();
  }
  haptic('light'); renderAll();
}
function onCardTap(id) {
  if (S.busy) return;
  sfx.unlock();
  if (S.sel.includes(id)) { S.sel = S.sel.filter(x => x !== id); sfx.unkeep(); closeTip(); table.setHighlight(selDice()); return renderAll(); }
  if (canSelect(id)) { S.sel.push(id); sfx.keep(); haptic('light'); closeTip(); table.setHighlight(selDice()); return renderAll(); }
  if (!S.fight.rolled && S.fight.zagad && S.fight.zagad.card === id) { S.fight.zagad = null; sfx.unkeep(); return renderAll(); }
  if (canZagad(id) && !S.fight.rolled) return setZagad(id);
  showTip(id, true); hintDiceFor(id);
}
function selDice() {
  const f = S.fight, ids = [], used = new Set();
  for (const id of S.sel) { const req = { ...CARDS[id].req }; for (const d of [...f.dice].sort((a, b) => b.kept - a.kept)) if (!d.used && !used.has(d.id) && req[d.value] > 0) { req[d.value]--; used.add(d.id); ids.push(d.id); } }
  return ids;
}

async function doRoll() {
  const f = S.fight;
  if (!E.canRoll(f) || S.busy) return;
  S.busy = true; sfx.unlock(); closeTip();
  S.history.push({ dice: f.dice.map(d => ({ ...d })), rollsLeft: f.rollsLeft, rolled: f.rolled, kept: [...S.keptOrder], snap: table.snapshot() });
  S.sel = []; table.setHighlight([]);
  const ids = f.dice.filter(d => !d.kept && !d.used).map(d => d.id);
  sfx.shake(); haptic('medium'); renderActions(); renderHint();
  const firstRoll = !f.rolled;
  const res = await table.roll(ids);
  for (const id of ids) f.dice[id].value = res[id];
  if (firstRoll && E.has(S.run, 't_ibis') && ids.length && !ids.some(id => f.dice[id].value === 'moon')) {
    const id = ids[0]; f.dice[id].value = 'moon'; table.forceFace(id, FACES.indexOf('moon'));
  }
  f.rolled = true; f.rollsLeft--;
  const ar = E.afterRoll(S.run, f, ids);
  { const bd = $('#board'); table.dicePositions(ids).forEach(p => fx.burst(p.x + bd.offsetLeft, p.y + bd.offsetTop + 8, '#d9c39a', 8, 60, 1.6)); }
  const vals = f.dice.filter(d => !d.used).map(d => d.value);
  if (vals.length >= 5 && vals.every(v => v === vals[0])) { spellTitle(t.perfect, 'win'); sfx.win(); M.ka += 10; achieve('perfect'); fx.burst(L.W / 2, L.H * .45, '#ffd36a', 120, 420, 3.4); }
  table.setSealed(f.sealed);
  if (ar.fury) { const pp = playerPoint(); dmgNumber(pp.x, pp.y - 30, `+${ar.fury} ${t.fury}`, 'rage'); }
  S.busy = false; table.setHint([]);
  autoSelect();
  renderAll();
}
// select the best strike automatically when it becomes available (like original: highlights the ready strike)
function autoSelect() {
  const f = S.fight;
  if (f.zagad && canSelect(f.zagad.card)) S.sel = [f.zagad.card];
  table.setHighlight(selDice());
}
$('#btnRoll').onclick = doRoll;

function doThread() {
  const f = S.fight, r = S.run;
  if (S.busy || r.threads <= 0 || !S.history.length) return;
  const h = S.history.pop(); r.threads--;
  f.dice = h.dice; f.rollsLeft = h.rollsLeft; f.rolled = h.rolled; S.keptOrder = h.kept; S.sel = [];
  table.restore(h.snap); table.setHighlight([]);
  sfx.unkeep(); haptic('light');
  const b = stageRect($('#btnThread')); fx.burst(b.cx, b.cy, '#c8b6ff', 26, 160, 2.2);
  renderAll();
}
$('#btnThread').onclick = doThread;

function enemyPoint() { return { x: L.W / 2, y: L.vert ? Math.max(90, L.board.y * 0.55) : L.H * 0.2 }; }
function playerPoint() { const r = stageRect($('#pSq')); return { x: r.cx, y: r.cy }; }
function dmgNumber(x, y, text, cls = '') {
  const el = document.createElement('div'); el.className = 'dmg ' + cls; el.textContent = text;
  el.style.left = x + 'px'; el.style.top = y + 'px'; $('#dmgLayer').appendChild(el); setTimeout(() => el.remove(), 1400);
}
function spellTitle(text, cls = '') { const el = $('#spellTitle'); el.textContent = text; el.className = 'spell-title ' + cls; void el.offsetWidth; el.classList.add('show'); }
function shake(p = 1) { if (!shakeOn) return; const a = $('#stage'); a.style.setProperty('--sh', p * 7 + 'px'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); }
function enemyHitFlash() {
  const b = $('#bgImg'); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
  const e = $('.ebar'); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit');
}
function lunge() { const b = $('#bgImg'); b.classList.remove('lunge'); void b.offsetWidth; b.classList.add('lunge'); }
let bannerT;
function banner(text, cls) {
  const el = $('#banner'); el.innerHTML = `<i></i><span>${text}</span><i></i>`; el.className = 'banner ' + cls;
  void el.offsetWidth; el.classList.add('show'); clearTimeout(bannerT); bannerT = setTimeout(() => el.classList.remove('show'), 1100);
}
function flyCard(id) {
  const src = document.querySelector(`.card[data-card="${id}"]`); if (!src) return;
  const r = stageRect(src), clone = src.cloneNode(true);
  clone.classList.add('fly'); clone.classList.remove('sel', 'can');
  Object.assign(clone.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
  $('#stage').appendChild(clone);
  const tx = L.W / 2 - r.cx, ty = L.H * 0.42 - r.cy;
  requestAnimationFrame(() => requestAnimationFrame(() => { clone.style.transform = `translate(${tx}px, ${ty}px) scale(1.6) rotateY(360deg)`; }));
  setTimeout(() => { clone.classList.add('burn'); fx.burst(L.W / 2, L.H * 0.42, KIND_COLOR(id), 60, 320, 3); }, 420);
  setTimeout(() => clone.remove(), 900);
}
const KIND_COLOR = id => { const c = CARDS[id]; if (c.block) return SYM_COLOR.shield; if (c.weaken) return SYM_COLOR.moon; return SYM_COLOR[MAIN_SYM(id)]; };

async function playOne(id) {
  const f = S.fight, r = S.run;
  if (!E.canPlay(f, id)) return;
  const z = f.zagad && f.zagad.card === id;
  const ev = E.playCard(r, f, id);
  S.keptOrder = S.keptOrder.filter(x => !ev.dice.includes(x));
  const b = $('#board');
  const pts = table.spend(ev.dice).map(p => ({ x: p.x + b.offsetLeft, y: p.y + b.offsetTop }));
  sfx.card(); haptic('medium');
  flyCard(id);
  spellTitle(t.cards[id], (z ? 'zag ' : '') + CARDS[id].kind);
  const color = KIND_COLOR(id);
  const target = CARDS[id].dmg || CARDS[id].weaken ? enemyPoint() : playerPoint();
  await sleep(160);
  if (MAIN_SYM(id) === 'spark' && CARDS[id].dmg >= 18) sfx.storm();
  await Promise.all(pts.map((p, i) => sleep(i * 70).then(() => fx.bolt(p.x, p.y, target.x + (Math.random() - .5) * 60, target.y + (Math.random() - .5) * 40, color, 0.42 + i * 0.03))));
  if (ev.dmg) {
    const crit = ev.real >= 25, kill = f.over === 'win';
    if (crit || kill) await hitStop(kill);
    enemyHitFlash(); sfx.hit(ev.dmg >= 20); shake(ev.dmg >= 20 ? 1.6 : 1); haptic(ev.dmg >= 20 ? 'heavy' : 'medium');
    fx.burst(target.x, target.y, color, crit ? 120 : 70, crit ? 520 : 380, crit ? 4 : 3.2);
    if (ev.absorbed) dmgNumber(target.x + 70, target.y - 20, `◈${ev.absorbed}`, 'blocked');
    dmgNumber(target.x, target.y, `${ev.real}`, crit ? 'big crit' : ev.real >= 20 ? 'big' : '');
    if (crit) dmgNumber(target.x, target.y - 54, t.crit, 'critlbl');
    S.stats.dmg += ev.real; S.stats.max = Math.max(S.stats.max, ev.real);
    quest('big', ev.real); if (ev.real >= 50) achieve('hit50');
    if (id === 'storm') quest('ra', 1);
    if (ev.zagadHit) { S.stats.zag++; M.stats.zagads++; quest('zagad', 1); if (M.stats.zagads >= 10) achieve('zagad10'); }
    if (ev.zagadHit) { sfx.zagad(); toast(t.zagadHit, 'gold'); }
  }
  if (ev.block) { sfx.block(); dmgNumber(target.x, target.y - 20, `+${ev.block}`, 'blockgain'); }
  if (ev.heal) { sfx.heal(); dmgNumber(target.x + 30, target.y - 40, `+${ev.heal}`, 'healgain'); }
  if (CARDS[id].weaken) { sfx.block(); dmgNumber(target.x, target.y, `−${CARDS[id].weaken}`, 'weak'); }
  if (ev.curse) { const ep = enemyPoint(); dmgNumber(ep.x - 70, ep.y + 30, `+${ev.curse} ${t.curseRes}`, 'weak'); }
  if (ev.execute) toast(t.executed, 'gold');
  if (ev.weigh) toast(t.weighed, 'gold');
  if (ev.feather) toast('+1 ' + (getLang() === 'ru' ? 'перо' : 'feather'), 'gold');
  S.sel = S.sel.filter(x => x !== id);
  renderEnemy(); renderPlayer(); renderActions();
  await sleep(450);
  await maybePhase();
}
async function maybePhase() {
  if (!E.checkPhase(S.fight)) return;
  sfx.roar(); sfx.storm(); haptic('heavy'); shake(2.2);
  $('#bgImg').classList.add('phase2');
  banner(t.phase2, 'enemy'); spellTitle(t.phase2, 'phase');
  fx.burst(enemyPoint().x, enemyPoint().y, '#ff3020', 160, 520, 4);
  renderAll(); await sleep(1300);
}
async function hitStop(kill) {
  const st = $('#stage'); st.classList.add('hitstop'); if (kill) st.classList.add('killcam');
  await sleep(kill ? 260 : 110); st.classList.remove('hitstop');
  if (kill) setTimeout(() => st.classList.remove('killcam'), 900);
}
function quest(id, v) {
  const done = P.questEvent(M, id, v); saveMeta();
  done.forEach(q => toast(`✓ ${t.q[q.id](q.goal)}`, 'gold'));
}
function achieve(id) {
  const a = P.unlockAch(M, id); saveMeta();
  if (a) { setTimeout(() => toast(`${t.achGot(t.a[id][0])} · ${t.kaGot(a.ka)}`, 'gold'), 600); sfx.zagad(); }
}

async function onEnd() {
  const f = S.fight;
  if (S.busy || f.over) return;
  S.busy = true; closeTip(); renderActions();
  if (S.sel.length) {
    const order = selInfo().ordered;
    table.setHighlight([]);
    for (const id of order) { await playOne(id); if (f.over === 'win') break; }
    renderCards();
    if (f.over === 'win') { S.busy = false; return victory(); }
  }
  await enemyTurn();
}
$('#btnEnd').onclick = onEnd;

async function doKnot() {
  const f = S.fight, r = S.run;
  if (S.busy || r.mill < MILL_MAX) return;
  S.busy = true;
  const ev = E.grind(r, f);
  quest('knot', 1); M.stats.knots++; if (M.stats.knots >= 10) achieve('knot10');
  spellTitle(t.millReady, 'mill'); sfx.storm(); haptic('heavy');
  const c = stageRect($('#coil')), tp = enemyPoint();
  await Promise.all([0, 1, 2, 3, 4, 5].map(i => sleep(i * 60).then(() => { const a = i / 6 * Math.PI * 2; return fx.bolt(c.cx + Math.cos(a) * c.w * .45, c.cy + Math.sin(a) * c.h * .45, tp.x, tp.y, '#ffd36a', 0.5); })));
  enemyHitFlash(); sfx.hit(true); shake(1.4); fx.burst(tp.x, tp.y, '#ffd36a', 80, 400, 3.2);
  dmgNumber(tp.x, tp.y, `${ev.real}`, 'big'); S.stats.dmg += ev.real;
  await maybePhase();
  S.busy = false;
  if (f.over === 'win') return victory();
  renderAll();
}
$('#coil').onclick = () => { if (S.run && S.run.mill >= MILL_MAX) doKnot(); else if (S.run) toast(t.millHint(S.run.mill, MILL_MAX, MILL_DMG)); };

async function enemyTurn() {
  const f = S.fight, r = S.run;
  const pre = E.endOfPlayerTurn(r, f), ep0 = enemyPoint(), pp0 = playerPoint();
  for (const s of pre) {
    if (s.t === 'curseTick') { sfx.hit(false); enemyHitFlash(); fx.burst(ep0.x, ep0.y, '#86a8ff', 50, 260, 3); dmgNumber(ep0.x, ep0.y, `${s.v}`, 'weak'); }
    if (s.t === 'judge') { sfx.hit(false); enemyHitFlash(); fx.burst(ep0.x, ep0.y, '#5fd8c8', 50, 260, 3); dmgNumber(ep0.x, ep0.y, `${s.v}`, 'blockgain'); }
    if (s.t === 'weight') { sfx.block(); dmgNumber(pp0.x, pp0.y - 30, `+${s.v}`, 'blockgain'); }
    if (s.t === 'onslaught') toast((getLang() === 'ru' ? 'Натиск: +1 бросок в следующем ходу' : 'Onslaught: +1 roll next turn'), 'gold');
    renderEnemy(); renderPlayer(); await sleep(520);
  }
  if (f.over === 'win') { S.busy = false; return victory(); }
  await maybePhase();
  const steps = E.enemyTurn(r, f);
  const pp = playerPoint();
  $('#intent').classList.add('acting'); sfx.roar(); banner(t.enemyTurnB, 'enemy');
  await sleep(380);
  for (const s of steps) {
    if (s.t === 'zagadMiss') { sfx.fail(); toast(t.zagadMiss, 'bad'); await sleep(450); continue; }
    if (s.t === 'atk') {
      lunge();
      fx.slash(L.W / 2, L.H * 0.55, '#ff3b2f');
      await sleep(150);
      if (s.absorbed) { sfx.block(); dmgNumber(pp.x + 60, pp.y - 30, `◈${s.absorbed}`, 'blocked'); }
      if (s.real > 0) { sfx.hurt(); haptic('heavy'); shake(1.3); const h = $('#hurt'); h.classList.remove('show'); void h.offsetWidth; h.classList.add('show'); dmgNumber(pp.x, pp.y - 30, `−${s.real}`, 'pdmg'); }
      S.sel = []; renderPlayer();
      await sleep(400);
      if (f.over === 'lose') break;
    } else {
      const ep = enemyPoint();
      if (s.t === 'heal') { sfx.heal(); dmgNumber(ep.x, ep.y, `+${s.v}`, 'healgain'); fx.burst(ep.x, ep.y, '#7dffb0', 40, 200, 3); }
      if (s.t === 'shield') { sfx.block(); dmgNumber(ep.x, ep.y, `◈${s.v}`, 'blockgain'); fx.burst(ep.x, ep.y, '#a9d4ec', 40, 200, 3); }
      if (s.t === 'buff') { sfx.roar(); dmgNumber(ep.x, ep.y, `+${s.v}`, 'rage'); fx.burst(ep.x, ep.y, '#ff5a3a', 40, 240, 3); }
      if (s.t === 'curse') { sfx.fail(); dmgNumber(ep.x, ep.y, t.intents.curse, 'weak'); fx.burst(ep.x, ep.y, '#9a7dff', 50, 240, 3); }
      if (s.t === 'thorns') { sfx.hit(false); enemyHitFlash(); dmgNumber(ep.x, ep.y, `${s.v}`, 'blockgain'); }
      if (s.t === 'poison') { sfx.fail(); fx.burst(pp.x, pp.y, '#7dff5a', 50, 220, 3); dmgNumber(pp.x, pp.y - 30, s.v ? `${t.intents.poison(s.v)}` : '✕', 'poison'); renderPlayer(); }
      if (s.t === 'seal') { sfx.zagad(); fx.burst(ep.x, ep.y, '#bcd0ff', 60, 260, 3); dmgNumber(ep.x, ep.y, t.intents.seal, 'weak'); }
      if (s.t === 'devour') { sfx.roar(); lunge(); if (s.v) { dmgNumber(pp.x, pp.y - 30, t.devoured(s.v), 'pdmg'); dmgNumber(ep.x, ep.y, `+${s.h}`, 'healgain'); } renderPlayer(); }
      if (s.t === 'revive') { sfx.heal(); sfx.win(); fx.burst(pp.x, pp.y, '#ffd36a', 90, 360, 3.4); toast(t.revived, 'gold'); renderPlayer(); }
      renderEnemy(); await sleep(480);
    }
  }
  $('#intent').classList.remove('acting');
  if (f.over === 'lose') { S.busy = false; return defeat(); }
  if (f.over === 'win') { S.busy = false; return victory(); }
  table.hideAll(); S.keptOrder = []; S.history = []; S.sel = []; table.setHighlight([]);
  E.startTurn(r, f);
  S.busy = false; renderAll(); banner(t.yourTurn, 'you'); dealCards();
  table.setSealed(f.sealed);
  if (f.poisonDmg) { const p0 = playerPoint(); dmgNumber(p0.x, p0.y - 30, t.poisoned(f.poisonDmg), 'poison'); sfx.hurt(); }
  if (f.sealed) toast(t.sealedChip(t.sym[f.sealed]), 'bad');
  if (f.wasCursed) toast(t.cursed, 'bad');
}

// ---------- end of fight ----------
async function victory() {
  const r = S.run, f = S.fight;
  S.busy = true; f.over = 'win'; renderAll();
  const ep = enemyPoint();
  sfx.win(); haptic('success'); $('#bgImg').classList.add('dead'); fx.dissolve(L.W / 2, L.vert ? L.board.y * 0.5 : L.H * 0.28, L.vert ? 260 : 420, L.vert ? 300 : 360);
  for (let i = 0; i < 5; i++) { fx.burst(ep.x + (Math.random() - .5) * 220, ep.y + (Math.random() - .5) * 140, i % 2 ? '#ffd36a' : '#ff8a30', 50, 360, 3.2); await sleep(130); }
  spellTitle(t.victory, 'win');
  const ka = E.kaReward(r, f); r.ka += ka; M.ka += ka; M.kaTotal += ka; M.stats.kaAll += ka;
  S.stats.gates++; M.stats.wins++; quest('wins', 1); quest('gate', r.night + 2); if (f.flawless) quest('flawless', 1);
  achieve('first'); if (M.stats.wins >= 50) achieve('wins50'); if (r.hp === 1) achieve('hp1');
  const enDef = ENEMIES[r.night]; if (enDef.id === 'anubis') achieve('anubis'); if (enDef.id === 'set') achieve('set'); if (enDef.boss && f.flawless) achieve('flawlessBoss');
  if (M.stats.kaAll >= 1000) achieve('ka1000');
  S.xpRun += 10 + r.night * 4 + (enDef.boss ? 30 : 0);
  saveMeta();
  await sleep(1300);
  table.hideAll();
  const heal = Math.min(AFTER_FIGHT_HEAL + (E.has(r, 'o_fertile') ? 10 : 0) + E.relicSum(r, 'afterHeal'), r.maxHp - r.hp); r.hp += heal;
  r.night++; S.busy = false;
  if (r.night >= GATES) {
    LS.set('ad_best', GATES); LS.del('ad_run');
    M.maxCircle = Math.max(M.maxCircle, r.circle + 1); saveMeta();
    return endScreen(true, ka);
  }
  LS.set('ad_best', Math.max(LS.get('ad_best', 0), r.night));
  if (r.night === 4) { const h2 = Math.round((r.maxHp - r.hp) / 2); r.hp += h2; S.actBreak = true; }
  showLevelUp(() => showReward(heal, ka));
}

function skillTile(id, cls = '') {
  const [n, d] = t.skills[id];
  const tier = SKILLS[S.run ? S.run.path : 'sekhmet'].concat(...Object.values(SKILLS)).find(s => s.id === id)?.tier || 1;
  return `<button class="sk ${cls}" data-sk="${id}"><img src="/art/sk/${id}.webp" alt=""/><span class="sk-t">${t.tier(tier)}</span><span class="sk-n">${n}</span><span class="sk-d">${d}</span></button>`;
}
function showLevelUp(next) {
  const r = S.run, ch = E.skillChoices(r);
  if (!ch.length) return next();
  const god = t.paths[r.path].name;
  openModal(`<div class="lv-god"><img src="/art/gods/${r.path}.webp" alt=""/></div><h2 class="gold">${t.levelUp}</h2><p class="sub">${t.levelSub(god)}</p>
    <div class="sk-row">${ch.map(id => skillTile(id)).join('')}</div>`, false);
  $('#modalBox').querySelectorAll('.sk').forEach(b => b.onclick = () => { sfx.zagad(); r.skills.push(b.dataset.sk); closeModal(); setTimeout(next, 250); });
}

function rewardOptions() {
  const r = S.run, out = [];
  const cardPool = Object.keys(CARDS).filter(k => CARDS[k].reward && !r.deck.includes(k));
  const relicPool = Object.keys(RELICS).filter(k => !r.relics.includes(k));
  const pick = a => a.splice((Math.random() * a.length) | 0, 1)[0];
  if (r.deck.length < MAX_CARDS && cardPool.length) out.push({ type: 'card', id: pick(cardPool) });
  if (relicPool.length) out.push({ type: 'relic', id: pick(relicPool) });
  if (out.length < 2 && relicPool.length) out.push({ type: 'relic', id: pick(relicPool) });
  out.push({ type: 'rest', v: 15 });
  return out;
}
function showReward(heal, ka) {
  const opts = rewardOptions();
  const tile = (o, i) => {
    if (o.type === 'card') return `<button class="rw" data-i="${i}"><span class="rw-k">${t.takeCard}</span><span class="rw-card"><img src="/art/ic/${o.id}.webp" alt="" /></span><span class="c-req">${reqHTML(o.id)}</span><span class="rw-n">${t.cards[o.id]}</span><span class="rw-d">${cardEffectText(o.id)}</span></button>`;
    if (o.type === 'relic') return `<button class="rw" data-i="${i}"><span class="rw-k">${t.takeRelic}</span><span class="rw-ico">${relicIcon(o.id)}</span><span class="rw-n">${t.relics[o.id][0]}</span><span class="rw-d">${t.relics[o.id][1]}</span></button>`;
    return `<button class="rw" data-i="${i}"><span class="rw-k">${t.rest}</span><span class="rw-ico fire">${ICON.heal}</span><span class="rw-n">+${o.v}</span><span class="rw-d">${t.restDesc(o.v)}</span></button>`;
  };
  openModal(`<h2 class="gold">${t.victory}</h2><p class="sub"><b class="ka">${t.kaGot(ka)}</b>${heal ? ' · ' + t.healed(heal) : ''} · ${t.victorySub}</p><div class="rw-row">${opts.map(tile).join('')}</div>`, false);
  $('#modalBox').querySelectorAll('.rw').forEach(b => b.onclick = () => {
    const o = opts[+b.dataset.i], r = S.run; sfx.click();
    if (o.type === 'card') r.deck.push(o.id);
    if (o.type === 'relic') E.addRelic(r, o.id);
    if (o.type === 'rest') r.hp = Math.min(r.maxHp, r.hp + o.v);
    closeModal(); setTimeout(openCrossroads, 250);
  });
}
function defeat() { LS.del('ad_run'); sfx.lose(); haptic('error'); S.xpRun += 5; setTimeout(() => endScreen(false), 900); }
function endScreen(won, ka = 0) {
  const r = S.run;
  openModal(`<h2 class="${won ? 'gold' : 'red'}">${won ? t.win : t.defeat}</h2><p class="sub">${won ? t.winSub : t.defeatSub(r.night)}</p>
    <div class="sum"><div><small>${t.stGates}</small><b>${S.stats.gates}</b></div><div><small>${t.stDmg}</small><b>${S.stats.dmg}</b></div><div><small>${t.stMax}</small><b>${S.stats.max}</b></div><div><small>${t.stZag}</small><b>${S.stats.zag}</b></div></div>
    <p class="sub"><b class="ka" id="kaCount">+0 ${t.ka}</b> · ${t.kaTotal(M.ka)}</p>
    <div class="soul-end"><span class="soul-lv" id="endLv">${M.level}</span><span class="xpbar big"><i id="endXp" style="width:${Math.round(M.xp / P.xpNeed(M.level) * 100)}%"></i></span></div>
    ${nextGoalHTML()}
    <button class="m-btn" id="endHall">${t.hall}</button><button class="m-link" id="endAgain">${t.again}</button><button class="m-link" id="endMenu">${t.toMenu}</button>`, false);
  countUp($('#kaCount'), r.ka, n => `+${n} ${t.ka}`);
  const ups = P.addXp(M, S.xpRun); S.xpRun = 0; saveMeta();
  setTimeout(() => {
    $('#endXp').style.width = Math.round(M.xp / P.xpNeed(M.level) * 100) + '%'; $('#endLv').textContent = M.level;
    ups.forEach((u, i) => setTimeout(() => { toast(`${t.lvUp(u.level)} ${t.lvReward(u.ka)}`, 'gold'); sfx.win(); fx.burst(L.W / 2, L.H * .5, '#ffd36a', 90, 380, 3); }, 300 + i * 1200));
  }, 700);
  $('#endHall').onclick = () => { goMenu(); setTimeout(openHall, 400); };
  $('#endAgain').onclick = () => { closeModal(); openPathSelect(); };
  $('#endMenu').onclick = goMenu;
  if (won) (async () => { for (let i = 0; i < 8; i++) { fx.burst(Math.random() * L.W, Math.random() * L.H * 0.6, i % 2 ? '#ffd36a' : '#ff8a30', 60, 380, 3.2); await sleep(260); } })();
}

// ---------- engagement screens ----------
function countUp(el, to, fmt, dur = 900) {
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - k, 3))); el.textContent = fmt(v); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function nextGoalHTML() {
  const opts = META.map(m => ({ m, lv: metaLv(m.id) })).filter(x => x.lv < x.m.costs.length).map(x => ({ id: x.m.id, cost: x.m.costs[x.lv] })).filter(x => x.cost > M.ka).sort((a, b) => a.cost - b.cost);
  if (!opts.length) return '';
  const g = opts[0];
  return `<div class="goal">${t.nextGoal(g.cost - M.ka, t.meta[g.id][0])}<span class="xpbar"><i style="width:${Math.round(M.ka / g.cost * 100)}%"></i></span></div>`;
}
function dealCards() {
  const cs = document.querySelectorAll('#cards .card');
  cs.forEach((c, i) => { c.style.animationDelay = i * 55 + 'ms'; c.classList.remove('deal'); void c.offsetWidth; c.classList.add('deal'); });
}
function openDaily() {
  M = loadMeta();
  const can = P.dailyAvailable(M), cur = M.daily.day % 7;
  const tiles = P.DAILY_REWARDS.map((k, i) => `<div class="dl ${i < cur ? 'got' : ''} ${i === cur && can ? 'now' : ''} ${i === 6 ? 'big' : ''}">
    <small>${t.day(i + 1)}</small><img src="/art/${i === 6 ? 'sk/m_chest' : 'scarab'}.webp" alt=""/><b>${k}</b><em>${t.ka}</em></div>`).join('');
  openModal(`<h2 class="gold">${t.daily}</h2><p class="sub">${t.dailySub}</p><div class="dl-row">${tiles}</div>
    ${can ? `<button class="m-btn" id="dlTake">${t.take}</button>` : `<button class="m-btn" id="dlClose">${t.close}</button>`}`);
  $('#modalBox').classList.add('wide');
  if ($('#dlTake')) $('#dlTake').onclick = () => {
    const r = P.claimDaily(M); saveMeta(); sfx.win(); haptic('success');
    const tile = document.querySelectorAll('.dl')[r.idx]; tile.classList.add('got', 'pop'); tile.classList.remove('now');
    const rc = stageRect(tile); fx.burst(rc.cx, rc.cy, '#ffd36a', 90, 360, 3.2);
    $('#dlTake').outerHTML = `<p class="sub"><b class="ka">${t.kaGot(r.ka)}</b> · ${t.kaTotal(M.ka)}</p><button class="m-btn" id="dlClose">${t.close}</button>`;
    $('#dlClose').onclick = () => { closeModal(); renderMenu(); };
    renderMenu();
  };
  if ($('#dlClose')) $('#dlClose').onclick = () => { closeModal(); renderMenu(); };
}
function openQuests() {
  M = loadMeta();
  const rows = M.quests.list.map((q, i) => `<div class="qs ${q.claimed ? 'done' : ''}"><div class="qs-b"><b>${t.q[q.id](q.goal)}</b><span class="xpbar"><i style="width:${Math.round(Math.min(1, q.prog / q.goal) * 100)}%"></i></span><small>${q.max ? (q.prog >= q.goal ? q.goal : 0) : q.prog} / ${q.goal}</small></div>
    <button class="mt-buy" data-q="${i}" ${q.prog >= q.goal && !q.claimed ? '' : 'disabled'}>${q.claimed ? t.claimed : `${t.claim} · ${q.ka}`}</button></div>`).join('');
  openModal(`<h2 class="gold">${t.quests}</h2><p class="sub">${t.questsSub} · <b class="ka">${t.kaTotal(M.ka)}</b></p><div class="qs-list">${rows}</div>
    <button class="m-link" id="qDaily">${t.daily}</button><button class="m-btn" id="qBack">${t.back}</button>`);
  $('#modalBox').querySelectorAll('.mt-buy').forEach(b => b.onclick = () => { const k = P.claimQuest(M, +b.dataset.q); if (k) { saveMeta(); sfx.win(); const rc = stageRect(b); fx.burst(rc.cx, rc.cy, '#ffd36a', 60, 260, 3); openQuests(); renderMenu(); } });
  $('#qDaily').onclick = openDaily;
  $('#qBack').onclick = () => { closeModal(); renderMenu(); };
}
function openProfile() {
  M = loadMeta();
  const skins = Object.entries(P.SKIN_LEVELS).map(([k, lv]) => {
    const open = M.level >= lv;
    return `<button class="skn ${M.skin === k ? 'on' : ''} ${open ? '' : 'locked'}" data-s="${k}" ${open ? '' : 'disabled'}><span class="skn-d skn-${k}">${glyphSVG('spark', 'glyph')}</span><b>${t.skin[k]}</b><small>${open ? '' : t.skinLocked(lv)}</small></button>`;
  }).join('');
  const got = P.ACH.filter(a => M.ach[a.id]).length;
  const ach = P.ACH.map(a => { const [n, d] = t.a[a.id]; return `<div class="ac ${M.ach[a.id] ? 'got' : ''}"><span class="ac-i">${M.ach[a.id] ? '✦' : '◇'}</span><span class="ac-b"><b>${n}</b><small>${d}</small></span><em>${a.ka} ${t.ka}</em></div>`; }).join('');
  openModal(`<h2 class="gold">${t.profile}</h2>
    <div class="soul-end"><span class="soul-lv">${M.level}</span><span class="soul-b"><b>${t.soul(M.level)}</b><span class="xpbar big"><i style="width:${Math.round(M.xp / P.xpNeed(M.level) * 100)}%"></i></span><small>${t.xp(M.xp, P.xpNeed(M.level))}</small></span></div>
    <div class="mt-sec">${t.skins}</div><div class="skn-row">${skins}</div>
    <div class="mt-sec">${t.ach} · ${t.achN(got, P.ACH.length)}</div><div class="ac-grid">${ach}</div>
    <button class="m-btn" id="pfBack">${t.back}</button>`);
  $('#modalBox').classList.add('wide');
  $('#modalBox').querySelectorAll('.skn:not(.locked)').forEach(b => b.onclick = () => { M.skin = b.dataset.s; saveMeta(); table && table.setSkin(M.skin); sfx.click(); openProfile(); });
  $('#pfBack').onclick = () => { closeModal(); renderMenu(); };
}

// ---------- crossroads & events ----------
function openCrossroads() {
  const pool = ['forge', 'oasis', 'treasury', 'shrine'].sort(() => Math.random() - .5);
  const opts = pool.slice(0, 2);
  openModal(`<h2 class="gold">${t.cross}</h2><p class="sub">${t.crossSub}</p>
    <div class="ev-row">${opts.map(e => `<button class="ev-card" data-e="${e}"><img src="/art/ev/${e}.webp" alt=""/><span class="ev-shade"></span><b>${t.ev[e][0]}</b><small>${t.ev[e][1]}</small></button>`).join('')}</div>`, false);
  $('#modalBox').classList.add('wide');
  $('#modalBox').querySelectorAll('.ev-card').forEach(b => b.onclick = () => { sfx.click(); openEvent(b.dataset.e); });
}
function evFrame(e, body) {
  openModal(`<div class="ev-hero"><img src="/art/ev/${e}.webp" alt=""/><span class="ev-shade"></span><h2>${t.ev[e][0]}</h2></div><p class="sub">${t.ev[e][1]}</p>${body}`, false);
  $('#modalBox').classList.add('wide', 'ev');
}
function finishEvent() { closeModal(); LS.set('ad_run', S.run); setTimeout(() => beginFight(false), 250); }
function openEvent(e) {
  const r = S.run;
  if (e === 'forge') {
    const list = r.deck.map(id => {
      const lv = E.cardLv(r, id), max = lv >= 3;
      return `<button class="fg ${max ? 'max' : ''}" data-c="${id}" ${max ? 'disabled' : ''}><img src="/art/ic/${id}.webp" alt=""/><b>${t.cards[id]}</b><span class="fg-st"><em>${t.stars(lv)}</em>${max ? ` ${t.maxStar}` : ` → <em class="up">${t.stars(lv + 1)}</em>`}</span><small>${max ? '' : upPreview(id)}</small></button>`;
    }).join('');
    evFrame(e, `<div class="mt-sec">${t.forgePick}</div><div class="fg-grid">${list}</div><button class="m-link" id="evLeave">${t.evOpt.leave}</button>`);
    $('#modalBox').querySelectorAll('.fg:not(.max)').forEach(b => b.onclick = () => {
      E.upgradeCard(r, b.dataset.c); sfx.zagad(); haptic('success'); if (E.cardLv(r, b.dataset.c) >= 3) achieve('star3');
      const rc = stageRect(b); fx.burst(rc.cx, rc.cy, '#ffb040', 70, 300, 3); toast(t.upgraded(t.cards[b.dataset.c]), 'gold');
      b.classList.add('done');
      setTimeout(finishEvent, 750);
    });
  } else if (e === 'oasis') {
    const heal = Math.round(r.maxHp * 0.4);
    evFrame(e, `<div class="ev-opts"><button class="m-btn" id="o1">${t.evOpt.heal(Math.min(heal, r.maxHp - r.hp))}</button><button class="m-btn" id="o2">${t.evOpt.maxhp(6)}</button></div>`);
    $('#o1').onclick = () => { r.hp = Math.min(r.maxHp, r.hp + heal); sfx.heal(); finishEvent(); };
    $('#o2').onclick = () => { r.maxHp += 6; r.hp += 6; sfx.heal(); finishEvent(); };
  } else if (e === 'treasury') {
    const pool = Object.keys(RELICS).filter(k => !r.relics.includes(k)).sort(() => Math.random() - .5).slice(0, 2);
    const tiles = pool.map(id => `<button class="rw" data-r="${id}"><span class="rw-k">${t.takeRelic}</span><span class="rw-ico">${relicIcon(id)}</span><span class="rw-n">${t.relics[id][0]}</span><span class="rw-d">${t.relics[id][1]}</span></button>`).join('');
    evFrame(e, pool.length ? `<div class="rw-row two">${tiles}</div>` : `<div class="ev-opts"><button class="m-btn" id="tf">${t.evOpt.feathers(2)}</button></div>`);
    $('#modalBox').querySelectorAll('.rw').forEach(b => b.onclick = () => { E.addRelic(r, b.dataset.r); sfx.zagad(); finishEvent(); });
    if ($('#tf')) $('#tf').onclick = () => { r.threads += 2; r.threadsMax += 2; finishEvent(); };
  } else if (e === 'shrine') {
    const cost = 8, can = E.skillChoices(r).length > 0 && r.hp > cost;
    evFrame(e, `<div class="ev-opts">${can ? `<button class="m-btn" id="s1">${t.evOpt.sacrifice(cost)}</button>` : `<button class="m-btn" id="s2">${t.evOpt.upgradeAny}</button>`}<button class="m-link" id="evLeave">${t.evOpt.leave}</button></div>`);
    if ($('#s1')) $('#s1').onclick = () => { r.hp -= cost; sfx.hurt(); closeModal(); setTimeout(() => showLevelUp(finishEvent), 300); };
    if ($('#s2')) $('#s2').onclick = () => { const c = r.deck.filter(id => E.cardLv(r, id) < 3); if (c.length) { const id = c[(Math.random() * c.length) | 0]; E.upgradeCard(r, id); toast(t.upgraded(t.cards[id]), 'gold'); } finishEvent(); };
  }
  if ($('#evLeave')) $('#evLeave').onclick = finishEvent;
}
function upPreview(id) {
  const u = CARD_UP[id], r = S.run, parts = [];
  if (u.dmg) parts.push(`${E.stat(r, id, 'dmg')} → ${E.stat(r, id, 'dmg') + u.dmg}`);
  if (u.block) parts.push(`+${E.stat(r, id, 'block')} → +${E.stat(r, id, 'block') + u.block}`);
  if (u.weaken) parts.push(`−${E.stat(r, id, 'weaken')} → −${E.stat(r, id, 'weaken') + u.weaken}`);
  if (u.nextStrike) parts.push(`+${E.stat(r, id, 'nextStrike')} → +${E.stat(r, id, 'nextStrike') + u.nextStrike}`);
  if (u.heal) parts.push(`♥${E.stat(r, id, 'heal')} → ${E.stat(r, id, 'heal') + u.heal}`);
  return parts.join(' · ');
}

// ---------- path selection ----------
let pickPath = 'sekhmet', pickCircle = 0;
function openPathSelect() {
  if (!pathUnlocked(pickPath)) pickPath = 'sekhmet';
  pickCircle = Math.min(pickCircle, M.maxCircle);
  const card = p => {
    const P = t.paths[p], open = pathUnlocked(p);
    return `<button class="god ${p === pickPath ? 'on' : ''} ${open ? '' : 'locked'}" data-p="${p}">
      <img src="/art/gods/${p}.webp" alt=""/><span class="god-shade"></span>
      <span class="god-n">${P.name}</span><span class="god-r">${P.role}</span>
      <span class="god-tags"><i>${t.style}: <b>${P.style}</b></i><i>${t.speed}: <b>${P.speed}</b></i><i>${t.diff}: <b>${P.diff}</b></i></span>
      ${open ? '' : `<span class="god-lock">${t.locked(PATHS[p].cost)}</span>`}
    </button>`;
  };
  const P = t.paths[pickPath];
  openModal(`<h2>${t.choosePath}</h2>
    <div class="god-row">${PATH_ORDER.map(card).join('')}</div>
    <div class="god-desc">${P.desc}</div>
    <div class="god-tree">${treeHTML(pickPath, [])}</div>
    ${M.maxCircle > 0 ? `<div class="circle-sel"><button id="cPrev">‹</button><span>${t.circle(pickCircle)}</span><button id="cNext">›</button><small>${t.circleHint}</small></div>` : ''}
    <button class="m-btn" id="goDuat" ${pathUnlocked(pickPath) ? '' : 'disabled'}>${t.go}</button>`);
  $('#modalBox').classList.add('wide');
  $('#modalBox').querySelectorAll('.god').forEach(b => b.onclick = () => { sfx.click(); pickPath = b.dataset.p; openPathSelect(); });
  if ($('#cPrev')) { $('#cPrev').onclick = () => { pickCircle = Math.max(0, pickCircle - 1); openPathSelect(); }; $('#cNext').onclick = () => { pickCircle = Math.min(M.maxCircle, pickCircle + 1); openPathSelect(); }; }
  $('#goDuat').onclick = () => {
    if (!pathUnlocked(pickPath)) return;
    sfx.zagad(); LS.del('ad_run');
    S.run = E.newRun(pickPath, pickCircle, M.lv); S.stats = { dmg: 0, max: 0, zag: 0, gates: 0 }; S.xpRun = 0;
    if (pickCircle >= 1) achieve('circle2');
    closeModal(); maybeTutorial(() => beginFight(true));
  };
}
function treeHTML(path, owned) {
  return [1, 2, 3].map(tier => `<div class="tr-row"><span class="tr-t">${t.tier(tier)}</span>${SKILLS[path].filter(s => s.tier === tier).map(s => {
    const [n, d] = t.skills[s.id]; const o = owned.includes(s.id);
    return `<span class="tr-node ${o ? 'own' : ''}" title="${n}: ${d}"><img src="/art/sk/${s.id}.webp" alt=""/><b>${n}</b><small>${d}</small></span>`;
  }).join('')}</div>`).join('');
}
function openTree() {
  const r = S.run;
  openModal(`<h2>${t.pathTree} · ${t.paths[r.path].name}</h2><p class="sub">${t.paths[r.path].desc}</p><div class="god-tree big">${treeHTML(r.path, r.skills)}</div><button class="m-btn" id="trBack">${t.back}</button>`);
  $('#modalBox').classList.add('wide');
  $('#trBack').onclick = openPause;
}

// ---------- Hall of Maat ----------
function openHall() {
  M = loadMeta();
  const node = m => {
    const lv = metaLv(m.id), max = m.costs.length, cost = m.costs[lv];
    const [n, d] = t.meta[m.id];
    const can = lv < max && M.ka >= cost;
    return `<div class="mt ${lv >= max ? 'max' : ''}"><img src="/art/${m.icon}.webp" alt=""/>
      <div class="mt-b"><b>${n}</b><small>${d}</small><span class="mt-lv">${Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span></div>
      <button class="mt-buy" data-m="${m.id}" ${can ? '' : 'disabled'}>${lv >= max ? t.maxed : `${cost} ${t.ka}`}</button></div>`;
  };
  const gen = META.filter(m => m.id.startsWith('m_')), pat = META.filter(m => m.id.startsWith('p_')), mas = META.filter(m => m.id.startsWith('x_')), frg = META.filter(m => m.id.startsWith('f_'));
  openModal(`<h2 class="gold">${t.hall}</h2><p class="sub"><b class="ka">${t.kaTotal(M.ka)}</b> · ${t.hallSub}</p>
    <div class="mt-sec">${t.secGeneral}</div><div class="mt-grid">${gen.map(node).join('')}</div>
    <div class="mt-sec">${t.secPaths}</div><div class="mt-grid">${pat.map(node).join('')}</div>
    <div class="mt-sec">${t.secForge}</div><div class="mt-grid">${frg.map(node).join('')}</div>
    <div class="mt-sec">${t.secMastery}</div><div class="mt-grid">${mas.map(node).join('')}</div>
    <button class="m-btn" id="hallBack">${t.back}</button>`);
  $('#modalBox').classList.add('wide');
  $('#modalBox').querySelectorAll('.mt-buy').forEach(b => b.onclick = () => {
    const m = META.find(x => x.id === b.dataset.m), lv = metaLv(m.id), cost = m.costs[lv];
    if (lv >= m.costs.length || M.ka < cost) return;
    M.ka -= cost; M.lv[m.id] = lv + 1; saveMeta(); sfx.zagad(); haptic('success');
    if (metaLv('p_thoth') && metaLv('p_osiris')) achieve('paths');
    const r = stageRect(b); fx.burst(r.cx, r.cy, '#ffd36a', 40, 200, 2.5);
    openHall(); renderMenu();
  });
  $('#hallBack').onclick = () => { closeModal(); renderMenu(); };
}

addEventListener('keydown', e => {
  if (S.screen !== 'battle' || $('#modal').classList.contains('open')) return;
  if (e.code === 'Space') { e.preventDefault(); doRoll(); }
  if (e.code === 'Enter') onEnd();
  if (e.code === 'KeyZ' || e.code === 'Backspace') doThread();
});

// ---------- boot ----------
fx = new FX($('#fx')); fx.setMood('sand');
layout();
applyI18n();
setBg('menu', L.vert ? '42% 50%' : '88% 62%');
setTimeout(() => { if (P.dailyAvailable(M)) openDaily(); }, 900);
window.__nd = { openEvent, S, get table() { return table; }, E, toggleKeep, L, get M() { return M; } };
