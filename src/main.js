import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './style.css';
import { t, setLang, getLang } from './i18n.js';
import { CARDS, RELICS, ENEMIES, MAX_CARDS, AFTER_FIGHT_HEAL, MILL_MAX, MILL_DMG } from './data.js';
import * as E from './engine.js';
import { DiceTable } from './dice3d.js';
import { FX } from './fx.js';
import { sfx, setSound, soundOn } from './audio.js';
import { glyphSVG, ICON, SYM_COLOR } from './glyphs.js';

const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tg = window.Telegram?.WebApp;
const isTG = !!(tg && tg.initData);
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } },
  del(k) { try { localStorage.removeItem(k); } catch { } },
};
const haptic = (type = 'light') => { if (!isTG) return; try { if (type === 'success' || type === 'error' || type === 'warning') tg?.HapticFeedback?.notificationOccurred(type); else tg?.HapticFeedback?.impactOccurred(type); } catch { } };
let shakeOn = LS.get('nd_shake', true);

// ---------- Telegram ----------
if (isTG) {
  try {
    tg.ready(); tg.expand(); tg.disableVerticalSwipes?.();
    tg.setHeaderColor?.('#05070c'); tg.setBackgroundColor?.('#05070c'); tg.setBottomBarColor?.('#05070c');
  } catch { }
}
document.documentElement.classList.toggle('tg', isTG);

// ---------- layout helpers ----------
function setVH() {
  const h = (tg && tg.viewportStableHeight) || innerHeight;
  document.documentElement.style.setProperty('--vh', h + 'px');
  const land = innerWidth > innerHeight * 1.15 && innerWidth >= 760;
  document.documentElement.classList.toggle('land', land);
  document.documentElement.classList.toggle('port', !land);
}
setVH(); addEventListener('resize', setVH); tg?.onEvent?.('viewportChanged', setVH);

// ---------- art ----------
const ART = n => `/art/${n}.webp`;
['menu', 'karak', 'vampir', 'roga', 'ala'].forEach(n => { const i = new Image(); i.src = ART(n); });
let curArt = null;
function setBg(name, focus) {
  const a = $('#bgImg'), b = $('#bgNext');
  if (curArt === name) { a.style.backgroundPosition = focus; return Promise.resolve(); }
  curArt = name;
  return new Promise(res => {
    const img = new Image(); img.src = ART(name);
    const go = () => {
      b.style.backgroundImage = `url(${ART(name)})`; b.style.backgroundPosition = focus;
      b.classList.add('show');
      setTimeout(() => { a.style.backgroundImage = b.style.backgroundImage; a.style.backgroundPosition = focus; a.className = 'bg-img'; b.classList.remove('show'); res(); }, 900);
    };
    img.complete ? go() : (img.onload = go, img.onerror = go);
  });
}
const focusFor = en => document.documentElement.classList.contains('land') ? en.focus : en.mobileFocus;

// ---------- i18n DOM ----------
function applyI18n() {
  document.title = t.title;
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t[el.dataset.t]; });
  document.querySelectorAll('.lang').forEach(b => b.classList.toggle('on', b.dataset.lang === getLang()));
  $('#btnExit').style.display = isTG ? '' : 'none';
  renderMenu();
  if (S.fight) renderAll();
}

// ---------- state ----------
const S = { run: null, fight: null, busy: false, keptOrder: [], history: [], screen: 'menu' };
const fx = new FX($('#fx'));
let table = null;

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  S.screen = id;
}

// ---------- menu ----------
function renderMenu() {
  const saved = LS.get('nd_run', null);
  const c = $('#btnContinue'), s = $('#btnStart');
  c.style.display = saved ? '' : 'none';
  c.innerHTML = `<i>◆</i>${t.continue}<i>◆</i>`;
  s.innerHTML = saved ? t.newRun : `<i>◆</i>${t.start}<i>◆</i>`;
  s.classList.toggle('secondary', !!saved);
  const best = LS.get('nd_best', 0);
  $('#best').textContent = best ? `${t.best}: ${best}/4` : '';
}
function goMenu() {
  closeSheet(); closeModal();
  showScreen('menu'); setBg('menu', '50% 60%'); fx.setMood(true); renderMenu();
  S.fight = null;
}

$('#btnStart').onclick = () => { sfx.unlock(); sfx.click(); LS.del('nd_run'); S.run = E.newRun(); maybeTutorial(() => beginFight(true)); };
$('#btnContinue').onclick = () => { sfx.unlock(); sfx.click(); S.run = LS.get('nd_run', null) || E.newRun(); beginFight(true); };
$('#btnSettings').onclick = () => { sfx.unlock(); openSettings(); };
$('#btnHowto').onclick = () => { sfx.unlock(); openHowto(); };
$('#btnExit').onclick = () => { try { tg?.close(); } catch { } };
document.querySelectorAll('.lang').forEach(b => b.onclick = () => { setLang(b.dataset.lang); applyI18n(); });

function maybeTutorial(next) {
  if (LS.get('nd_tut', false)) return next();
  LS.set('nd_tut', true); openHowto(next);
}

// ---------- modals ----------
function openModal(html, onClose) {
  $('#modalBox').innerHTML = html; $('#modal').classList.add('open');
  $('#modal').onclick = e => { if (e.target.id === 'modal') { closeModal(); onClose && onClose(); } };
}
function closeModal() { $('#modal').classList.remove('open'); }
function openSettings() {
  const row = (label, id, val) => `<div class="set-row"><span>${label}</span><button class="toggle ${val ? 'on' : ''}" id="${id}"><i></i></button></div>`;
  openModal(`<h2>${t.settings}</h2>
    ${row(t.sound, 'setSound', soundOn())}
    ${row(t.shake, 'setShake', shakeOn)}
    <div class="set-row"><span>${t.lang}</span><div class="seg"><button data-l="ru" class="${getLang() === 'ru' ? 'on' : ''}">RU</button><button data-l="en" class="${getLang() === 'en' ? 'on' : ''}">EN</button></div></div>
    <button class="btn-main small" id="setBack">${t.back}</button>`);
  $('#setSound').onclick = e => { setSound(!soundOn()); e.currentTarget.classList.toggle('on', soundOn()); renderTopbar(); };
  $('#setShake').onclick = e => { shakeOn = !shakeOn; LS.set('nd_shake', shakeOn); e.currentTarget.classList.toggle('on', shakeOn); };
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { setLang(b.dataset.l); applyI18n(); openSettings(); });
  $('#setBack').onclick = closeModal;
}
function openHowto(next) {
  const syms = ['axe', 'spark', 'shield', 'moon'].map(s => `<span class="sym-chip">${glyphSVG(s)}${t.sym[s]}</span>`).join('');
  openModal(`<h2>${t.howto}</h2><div class="sym-row">${syms}</div><ol class="howto">${t.howtoText.map(x => `<li>${x}</li>`).join('')}</ol>
    <button class="btn-main small" id="howOk">${next ? t.start : t.close}</button>`, next);
  $('#howOk').onclick = () => { closeModal(); next && next(); };
}
function openPause() {
  openModal(`<h2>${t.night(S.run.night + 1, 4)}</h2>
    <button class="btn-main small" id="pContinue">${t.continue}</button>
    <button class="btn-link" id="pHow">${t.howto}</button>
    <button class="btn-link" id="pSet">${t.settings}</button>
    <button class="btn-link" id="pMenu">${t.toMenu}</button>`);
  $('#pContinue').onclick = closeModal;
  $('#pHow').onclick = () => openHowto();
  $('#pSet').onclick = openSettings;
  $('#pMenu').onclick = goMenu;
}

// ---------- toast / hint ----------
let toastT;
function toast(msg, cls = '') {
  const el = $('#toast'); el.textContent = msg; el.className = 'toast show ' + cls;
  clearTimeout(toastT); toastT = setTimeout(() => el.className = 'toast', 2200);
}

// ---------- battle setup ----------
async function beginFight(fromMenu) {
  const run = S.run;
  LS.set('nd_run', run);
  const en = ENEMIES[run.night];
  S.fight = E.newFight(run);
  S.keptOrder = []; S.history = [];
  // curtain
  const cur = $('#curtain');
  $('#curtainT').textContent = t.enemies[en.id][0];
  $('#curtainS').textContent = t.night(run.night + 1, 4) + ' · ' + t.enemies[en.id][1];
  cur.classList.add('show');
  await sleep(fromMenu ? 650 : 400);
  showScreen('battle');
  if (!table) {
    table = new DiceTable($('#tray'), { onClack: v => sfx.clack(v) });
    $('#tray').addEventListener('pointerdown', onTrayTap);
  }
  table.setCount(E.diceCount(run)); table.hideAll(); table.setMill(run.mill, MILL_MAX);
  fx.setMood(en.snow);
  $('#bgImg').classList.remove('dead');
  await setBg(en.art, focusFor(en));
  E.startTurn(run, S.fight);
  renderAll(true);
  await sleep(900);
  cur.classList.remove('show');
  if (S.fight.wasCursed) toast(t.cursed, 'bad');
}

// ---------- rendering ----------
function renderTopbar() {
  $('#nightLabel').innerHTML = `<i>◆</i> ${t.night(S.run.night + 1, 4)}`;
  $('#tbSound').innerHTML = soundOn() ? ICON.sound : ICON.mute;
  $('#tbInfo').innerHTML = ICON.info; $('#tbPause').innerHTML = ICON.pause;
}
$('#tbSound').onclick = () => { setSound(!soundOn()); renderTopbar(); };
$('#tbInfo').onclick = () => openHowto();
$('#tbPause').onclick = openPause;

function intentHTML(move, small) {
  return move.map(it => {
    const ic = it.t === 'atk' ? ICON.claw : it.t === 'buff' ? ICON.rage : it.t === 'shield' ? ICON.block : it.t === 'heal' ? ICON.heal : ICON.curse;
    const f = S.fight; let txt;
    if (it.t === 'atk') {
      const v = Math.max(0, it.v + (small ? 0 : f.enemy.str) - (small ? 0 : f.weaken));
      txt = t.intents.atk(v, it.n || 1);
    } else if (it.t === 'curse') txt = t.intents.curse; else txt = t.intents[it.t](it.v);
    return `<span class="it it-${it.t}">${ic}${txt}</span>`;
  }).join('');
}

function setBar(fill, ghost, v, max, instant) {
  const p = Math.max(0, v / max * 100);
  fill.style.width = p + '%';
  if (instant) { ghost.style.transition = 'none'; ghost.style.width = p + '%'; ghost.offsetWidth; ghost.style.transition = ''; }
  else setTimeout(() => ghost.style.width = p + '%', 450);
}

function renderEnemy(instant) {
  const f = S.fight, e = f.enemy;
  $('#eName').textContent = t.enemies[e.id][0];
  $('#eHpText').textContent = e.hp;
  setBar($('#eFill'), $('#eGhost'), e.hp, e.maxHp, instant);
  const b = [];
  if (e.shield > 0) b.push(`<span class="badge shield">${ICON.block}${e.shield}</span>`);
  if (e.str > 0) b.push(`<span class="badge rage">${ICON.rage}+${e.str}</span>`);
  $('#eBadges').innerHTML = b.join('');
  $('#intent').innerHTML = intentHTML(E.currentIntent(f)) + (f.weaken > 0 ? `<span class="it-mod">−${f.weaken}</span>` : '') + (f.zagad && !f.zagad.hit ? `<span class="it-mod bad">${t.zagad}: +4</span>` : '');
  $('#intentNext').innerHTML = `${t.next}: ${intentHTML(E.nextIntent(f), true)}`;
}

function renderPlayer(instant) {
  const r = S.run, f = S.fight;
  $('#pHpText').textContent = `${r.hp}/${r.maxHp}`;
  setBar($('#pFill'), $('#pGhost'), r.hp, r.maxHp, instant);
  const b = [];
  if (f.block > 0) b.push(`<span class="badge shield">${ICON.block}${f.block}</span>`);
  if (f.nextStrike > 0) b.push(`<span class="badge buff">${ICON.rage}+${f.nextStrike}</span>`);
  b.push(`<span class="badge thread" title="${t.thread}">${ICON.thread}${r.threads}</span>`);
  r.relics.forEach(id => b.push(`<button class="badge relic" data-relic="${id}" title="${t.relics[id][0]}">${relicIcon(id)}</button>`));
  $('#pBadges').innerHTML = b.join('');
  $('#pBadges').querySelectorAll('.relic').forEach(el => el.onclick = () => toast(`${t.relics[el.dataset.relic][0]} — ${t.relics[el.dataset.relic][1]}`));
}
function relicIcon(id) {
  const m = { horseshoe: 'shield', candle: 'spark', tooth: 'axe', towel: 'moon', amulet: 'shield', sixth: 'spark' };
  return glyphSVG(m[id], 'glyph rg-' + id);
}

function cardEffectText(id, withZagad = true) {
  const c = CARDS[id], f = S.fight, r = S.run, parts = [];
  if (c.dmg) parts.push(t.dmg(f ? E.strikeDamage(r, f, id, withZagad) : c.dmg));
  if (c.block) parts.push(t.block(c.block));
  if (c.heal) parts.push(t.heal(c.heal));
  if (c.nextStrike) parts.push(t.nextStrike(c.nextStrike));
  if (c.weaken) parts.push(t.weaken(c.weaken));
  if (c.pierce) parts.push(t.pierce);
  return parts.join(', ');
}
function reqHTML(id) {
  const out = [];
  for (const [s, n] of Object.entries(CARDS[id].req)) for (let i = 0; i < n; i++) out.push(glyphSVG(s, 'glyph req'));
  return out.join('');
}

let chanceCache = {};
function computeChances() {
  chanceCache = {};
  for (const id of S.run.deck) chanceCache[id] = E.chance(S.run, S.fight, id);
}

function renderCards() {
  const f = S.fight, r = S.run;
  const strikes = r.deck.filter(c => CARDS[c].kind === 'strike'), tricks = r.deck.filter(c => CARDS[c].kind === 'trick');
  const card = id => {
    const c = CARDS[id];
    const played = f.played.includes(id), can = E.canPlay(f, id), ch = chanceCache[id] ?? 0;
    const z = f.zagad && f.zagad.card === id;
    const num = c.dmg ? E.strikeDamage(r, f, id) : c.block || c.weaken || c.nextStrike || '';
    const cls = ['card', c.kind, played ? 'played' : '', can ? 'can' : '', z ? 'zag' : '', !can && !played && ch === 0 && f.rolled ? 'dead' : ''].join(' ');
    const chip = played ? '✓' : can ? t.ready : (f.played.length ? '' : `${ch}%`);
    return `<button class="${cls}" data-card="${id}">
      ${chip ? `<span class="c-chance">${chip}</span>` : ''}
      ${num !== '' ? `<span class="c-num">${c.kind === 'trick' && c.weaken ? '−' : ''}${c.kind === 'trick' && c.nextStrike ? '+' : ''}${num}</span>` : ''}
      <span class="c-req">${reqHTML(id)}</span>
      <span class="c-name">${t.cards[id]}</span>
      ${z ? `<span class="c-zag">${t.zagadBadge(String(f.zagad.mult).replace('.', getLang() === 'ru' ? ',' : '.'))}</span>` : ''}
    </button>`;
  };
  const n = r.deck.length;
  $('#cards').style.setProperty('--cols', Math.ceil(n / 2));
  $('#cards').style.setProperty('--n', n);
  $('#cards').innerHTML = `<div class="c-group strikes"><div class="c-label">${t.strikes}</div><div class="c-row">${strikes.map(card).join('')}</div></div>
    <div class="c-sep"></div>
    <div class="c-group tricks"><div class="c-label">${t.tricks}</div><div class="c-row">${tricks.map(card).join('')}</div></div>`;
  $('#cards').querySelectorAll('.card').forEach(el => {
    el.onclick = () => onCardTap(el.dataset.card);
    el.onpointerenter = e => { if (e.pointerType === 'mouse') hintDiceFor(el.dataset.card); };
    el.onpointerleave = e => { if (e.pointerType === 'mouse') table && table.setHint([]); };
  });
}

function renderActions() {
  const f = S.fight, r = S.run;
  const canR = E.canRoll(f) && !S.busy;
  $('#btnRoll').disabled = !canR;
  $('#btnRoll').innerHTML = `${ICON.dice}<span><b>${f.rollsLeft > 0 && !f.played.length ? t.roll : t.noRolls}</b><small>${f.rollsLeft > 0 && !f.played.length ? t.rollsLeft(f.rollsLeft) : ''}</small></span>`;
  const thr = r.threads > 0 && S.history.length > 0 && !f.played.length && !S.busy;
  $('#btnThread').disabled = !thr;
  $('#btnThread').innerHTML = `${ICON.thread}<span><b>${t.thread}</b><small>${r.threads}</small></span>`;
  $('#btnThread').title = t.threadHint(r.threads);
  $('#btnEnd').disabled = S.busy || !f.rolled;
  $('#btnEnd').innerHTML = `<span><b>${t.endTurn}</b><small>${t.endTurnHint}</small></span>`;
  $('#btnEnd').classList.toggle('pulse', f.rolled && !E.canRoll(f) && !r.deck.some(id => E.canPlay(f, id)));
  const g = $('#btnGrind');
  g.classList.toggle('show', r.mill >= MILL_MAX && !f.over);
  g.innerHTML = `${t.millReady}<small>${MILL_DMG}</small>`;
  $('#millPill').innerHTML = `${t.mill} <b>${r.mill}/${MILL_MAX}</b>`;
  $('#millPill').onclick = () => toast(t.millHint(r.mill, MILL_MAX, MILL_DMG));
}

function renderHint() {
  const f = S.fight; let h = '';
  if (!f.rolled) h = t.firstRoll;
  else if (E.canRoll(f) && S.keptOrder.length === 0) h = t.tapToKeep;
  const el = $('#hint'); if (h) el.textContent = h;
  el.className = 'hint ' + (!f.rolled ? 'center' : 'bottom') + (h && !S.busy ? ' show' : '');
}

function renderAll(instant = false) {
  if (!S.fight) return;
  computeChances();
  renderTopbar(); renderEnemy(instant); renderPlayer(instant); renderCards(); renderActions(); renderHint();
  table && table.setMill(S.run.mill, MILL_MAX);
}

// ---------- interactions ----------
function hintDiceFor(id) {
  if (!table || !S.fight.rolled) return;
  table.setHint(E.keepPlan(S.fight, id));
}

function onTrayTap(e) {
  if (S.busy || !S.fight || !S.fight.rolled) return;
  const id = table.pick(e.clientX, e.clientY);
  if (id == null) return;
  toggleKeep(id);
}
function toggleKeep(id) {
  const f = S.fight, d = f.dice[id];
  if (d.used || f.played.length || f.rollsLeft <= 0) return;
  const n = f.dice.length;
  if (d.kept) {
    d.kept = false; S.keptOrder = S.keptOrder.filter(x => x !== id);
    table.unkeep(id); table.relayoutSlots(S.keptOrder, n); sfx.unkeep();
  } else {
    d.kept = true; S.keptOrder.push(id);
    table.keep(id, S.keptOrder.length - 1, n); sfx.keep();
  }
  haptic('light');
  renderAll();
}

async function doRoll() {
  const f = S.fight, r = S.run;
  if (!E.canRoll(f) || S.busy) return;
  S.busy = true; sfx.unlock(); closeSheet();
  S.history.push({ dice: f.dice.map(d => ({ ...d })), rollsLeft: f.rollsLeft, rolled: f.rolled, kept: [...S.keptOrder], snap: table.snapshot() });
  const ids = f.dice.filter(d => !d.kept && !d.used).map(d => d.id);
  sfx.shake(); haptic('medium');
  renderActions(); renderHint();
  const res = await table.roll(ids);
  for (const id of ids) f.dice[id].value = res[id];
  f.rolled = true; f.rollsLeft--;
  S.busy = false;
  table.setHint([]);
  renderAll();
}
$('#btnRoll').onclick = doRoll;

function doThread() {
  const f = S.fight, r = S.run;
  if (S.busy || r.threads <= 0 || !S.history.length || f.played.length) return;
  const h = S.history.pop();
  r.threads--;
  f.dice = h.dice; f.rollsLeft = h.rollsLeft; f.rolled = h.rolled; S.keptOrder = h.kept;
  table.restore(h.snap);
  sfx.unkeep(); haptic('light');
  fx.burst(innerWidth / 2, $('#stage').getBoundingClientRect().top + $('#stage').clientHeight / 2, '#c8b6ff', 30, 200, 2.5);
  renderAll();
}
$('#btnThread').onclick = doThread;

function onCardTap(id) {
  if (S.busy) return;
  sfx.unlock();
  const f = S.fight;
  if (E.canPlay(f, id)) return doPlay(id);
  openSheet(id);
}

function canZagad(id) {
  const f = S.fight;
  return CARDS[id].kind === 'strike' && !f.played.length && f.rollsLeft > 0 && !E.canPlay(f, id) && !(f.zagad && f.zagad.card === id);
}

function openSheet(id) {
  const f = S.fight, c = CARDS[id];
  const ch = chanceCache[id] ?? 0;
  const z = canZagad(id), m = E.zagadMult(f);
  const keepable = f.rolled && E.canRoll(f) && E.keepPlan(f, id).length > 0;
  const mStr = String(m).replace('.', getLang() === 'ru' ? ',' : '.');
  $('#sheet').innerHTML = `
    <button class="sh-x" id="shX">×</button>
    <div class="sh-head ${c.kind}"><div class="sh-name">${t.cards[id]}</div><div class="sh-kind">${c.kind === 'strike' ? t.strikes : t.tricks}</div></div>
    <div class="sh-req"><span>${t.need}:</span>${reqHTML(id)}</div>
    <div class="sh-eff">${cardEffectText(id)}</div>
    ${f.played.includes(id) ? '' : `<div class="sh-chance"><div class="sh-bar"><i style="width:${ch}%"></i></div><span>${t.chance(ch)}</span></div>`}
    ${z ? `<div class="sh-zag">${t.zagadHint(mStr)}</div>` : ''}
    <div class="sh-btns">
      ${keepable ? `<button class="btn-sm" id="shKeep">${t.keepFor}</button>` : ''}
      ${z ? `<button class="btn-sm gold" id="shZag">${t.zagad} ×${mStr}</button>` : ''}
      ${E.canPlay(f, id) ? `<button class="btn-sm gold" id="shPlay">${t.play}</button>` : ''}
    </div>`;
  $('#sheetWrap').classList.add('open');
  hintDiceFor(id);
  $('#shX').onclick = closeSheet;
  $('#sheetWrap').onclick = e => { if (e.target.id === 'sheetWrap') closeSheet(); };
  if (keepable) $('#shKeep').onclick = () => {
    const plan = new Set(E.keepPlan(f, id));
    // unkeep dice not in plan, keep the ones in plan
    for (const d of f.dice) { if (d.used) continue; if (d.kept && !plan.has(d.id)) toggleKeep(d.id); }
    for (const did of plan) if (!f.dice[did].kept) toggleKeep(did);
    closeSheet();
  };
  if (z) $('#shZag').onclick = () => {
    f.zagad = { card: id, mult: E.zagadMult(f) };
    sfx.zagad(); haptic('medium'); closeSheet();
    const el = document.querySelector(`.card[data-card="${id}"]`);
    if (el) { const rc = el.getBoundingClientRect(); fx.burst(rc.left + rc.width / 2, rc.top + rc.height / 2, '#ffd36a', 36, 220, 2.5); }
    toast(t.zagadSet, 'gold'); renderAll();
  };
  if (E.canPlay(f, id)) $('#shPlay').onclick = () => { closeSheet(); doPlay(id); };
}
function closeSheet() { $('#sheetWrap').classList.remove('open'); table && table.setHint([]); }

function enemyPoint() {
  const en = ENEMIES[S.run.night];
  const fpos = focusFor(en).split(' ').map(parseFloat);
  const land = document.documentElement.classList.contains('land');
  const bg = $('#bg').getBoundingClientRect();
  return { x: bg.left + bg.width * (land ? fpos[0] / 100 : 0.5), y: bg.top + bg.height * (land ? 0.3 : 0.2) };
}
function playerPoint() { const r = $('#pFill').parentElement.getBoundingClientRect(); return { x: r.left + r.width * 0.3, y: r.top + r.height / 2 }; }

function dmgNumber(x, y, text, cls = '') {
  const el = document.createElement('div'); el.className = 'dmg ' + cls; el.textContent = text;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  $('#dmgLayer').appendChild(el); setTimeout(() => el.remove(), 1400);
}
function spellTitle(text, cls = '') {
  const el = $('#spellTitle'); el.textContent = text; el.className = 'spell-title ' + cls;
  void el.offsetWidth; el.classList.add('show');
}
function shake(power = 1) {
  if (!shakeOn) return;
  const app = $('#app'); app.style.setProperty('--sh', power * 8 + 'px');
  app.classList.remove('shake'); void app.offsetWidth; app.classList.add('shake');
}
function enemyHitFlash() { const b = $('#bgImg'); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }

const KIND_COLOR = id => {
  const c = CARDS[id], s = Object.keys(c.req)[0];
  if (c.block) return SYM_COLOR.shield;
  if (c.weaken) return SYM_COLOR.moon;
  return SYM_COLOR[s] || '#ffb347';
};

async function doPlay(id) {
  const f = S.fight, r = S.run;
  if (S.busy || !E.canPlay(f, id)) return;
  S.busy = true; closeSheet();
  const z = f.zagad && f.zagad.card === id;
  const ev = E.playCard(r, f, id);
  S.keptOrder = S.keptOrder.filter(x => !ev.dice.includes(x));
  const pts = table.spend(ev.dice);
  table.setHint([]);
  sfx.card(); haptic('medium');
  spellTitle(t.cards[id], (z ? 'zag ' : '') + CARDS[id].kind);
  renderCards(); renderActions();
  const color = KIND_COLOR(id);
  const target = CARDS[id].dmg || CARDS[id].weaken ? enemyPoint() : playerPoint();
  await sleep(180);
  if (id === 'storm' || id === 'perun') sfx.storm();
  await Promise.all(pts.map((p, i) => sleep(i * 70).then(() => fx.bolt(p.x, p.y, target.x + (Math.random() - .5) * 60, target.y + (Math.random() - .5) * 40, color, 0.42 + i * 0.03))));
  if (ev.dmg) {
    enemyHitFlash(); sfx.hit(ev.dmg >= 20); shake(ev.dmg >= 20 ? 1.6 : 1); haptic(ev.dmg >= 20 ? 'heavy' : 'medium');
    fx.burst(target.x, target.y, color, 70, 420, 3.5);
    if (ev.absorbed) dmgNumber(target.x + 50, target.y - 30, `${ICON_TXT.block}${ev.absorbed}`, 'blocked');
    dmgNumber(target.x, target.y, `−${ev.real}`, ev.real >= 20 ? 'big' : '');
    if (ev.zagadHit) { sfx.zagad(); toast(t.zagadHit, 'gold'); }
    $('#eHpText').textContent = `${ev.hpBefore} → ${f.enemy.hp}`;
  }
  if (ev.block) { sfx.block(); dmgNumber(target.x, target.y - 20, `+${ev.block}`, 'blockgain'); }
  if (ev.heal) { sfx.heal(); dmgNumber(target.x + 30, target.y - 40, `+${ev.heal}`, 'healgain'); }
  if (CARDS[id].weaken) { sfx.block(); dmgNumber(target.x, target.y, `−${CARDS[id].weaken}`, 'weak'); }
  if (CARDS[id].nextStrike) { sfx.zagad(); }
  renderEnemy(); renderPlayer(); table.setMill(r.mill, MILL_MAX);
  await sleep(500);
  S.busy = false;
  if (f.over === 'win') return victory();
  renderAll();
}
const ICON_TXT = { block: '◈ ' };

async function doGrind() {
  const f = S.fight, r = S.run;
  if (S.busy || r.mill < MILL_MAX) return;
  S.busy = true;
  const ev = E.grind(r, f);
  table.setMill(0, MILL_MAX);
  spellTitle(t.millReady, 'mill'); sfx.storm(); haptic('heavy');
  const st = $('#stage').getBoundingClientRect(), tp = enemyPoint();
  await Promise.all([0, 1, 2, 3, 4].map(i => sleep(i * 60).then(() => fx.bolt(st.left + st.width / 2 + (i - 2) * 40, st.top + st.height * 0.5, tp.x, tp.y, '#ffd36a', 0.5))));
  enemyHitFlash(); sfx.hit(true); shake(1.4); fx.burst(tp.x, tp.y, '#ffd36a', 80, 420, 3.5);
  dmgNumber(tp.x, tp.y, `−${ev.real}`, 'big');
  renderEnemy(); await sleep(450);
  S.busy = false;
  if (f.over === 'win') return victory();
  renderAll();
}
$('#btnGrind').onclick = doGrind;

async function endTurn() {
  const f = S.fight, r = S.run;
  if (S.busy || !f.rolled) return;
  S.busy = true; closeSheet(); renderActions();
  const steps = E.enemyTurn(r, f);
  const pp = playerPoint();
  $('#intent').classList.add('acting');
  sfx.roar();
  await sleep(380);
  for (const s of steps) {
    if (s.t === 'zagadMiss') { sfx.fail(); toast(t.zagadMiss, 'bad'); await sleep(500); continue; }
    if (s.t === 'atk') {
      fx.slash(innerWidth / 2, innerHeight * 0.55, '#ff3b2f');
      await sleep(150);
      if (s.absorbed) { sfx.block(); dmgNumber(pp.x + 40, pp.y - 30, `${ICON_TXT.block}${s.absorbed}`, 'blocked'); }
      if (s.real > 0) {
        sfx.hurt(); haptic('heavy'); shake(1.3);
        const h = $('#hurt'); h.classList.remove('show'); void h.offsetWidth; h.classList.add('show');
        dmgNumber(pp.x, pp.y - 10, `−${s.real}`, 'pdmg');
      }
      renderPlayer();
      await sleep(420);
      if (f.over === 'lose') break;
    } else {
      const ep = enemyPoint();
      if (s.t === 'heal') { sfx.heal(); dmgNumber(ep.x, ep.y, `+${s.v}`, 'healgain'); fx.burst(ep.x, ep.y, '#7dffb0', 40, 200, 3); }
      if (s.t === 'shield') { sfx.block(); dmgNumber(ep.x, ep.y, `◈ ${s.v}`, 'blockgain'); fx.burst(ep.x, ep.y, '#a9d4ec', 40, 200, 3); }
      if (s.t === 'buff') { sfx.roar(); dmgNumber(ep.x, ep.y, `+${s.v}`, 'rage'); fx.burst(ep.x, ep.y, '#ff5a3a', 40, 240, 3); }
      if (s.t === 'curse') { sfx.fail(); dmgNumber(ep.x, ep.y, t.intents.curse, 'weak'); fx.burst(ep.x, ep.y, '#9a7dff', 50, 240, 3); }
      renderEnemy();
      await sleep(520);
    }
  }
  $('#intent').classList.remove('acting');
  if (f.over === 'lose') { S.busy = false; return defeat(); }
  // new turn
  table.hideAll(); S.keptOrder = []; S.history = [];
  E.startTurn(r, f);
  S.busy = false;
  renderAll();
  if (f.wasCursed) toast(t.cursed, 'bad');
}
$('#btnEnd').onclick = endTurn;

// ---------- end of fight ----------
async function victory() {
  const r = S.run, f = S.fight;
  S.busy = true; f.over = 'win';
  renderAll();
  const ep = enemyPoint();
  sfx.win(); haptic('success');
  $('#bgImg').classList.add('dead');
  for (let i = 0; i < 5; i++) { fx.burst(ep.x + (Math.random() - .5) * 200, ep.y + (Math.random() - .5) * 160, i % 2 ? '#ffd36a' : '#ff8a30', 50, 380, 3.5); await sleep(140); }
  spellTitle(t.victory, 'win');
  await sleep(1300);
  table.hideAll();
  const heal = Math.min(AFTER_FIGHT_HEAL, r.maxHp - r.hp); r.hp += heal;
  r.night++;
  S.busy = false;
  if (r.night >= 4) {
    LS.set('nd_best', 4); LS.del('nd_run');
    return endScreen(true);
  }
  LS.set('nd_best', Math.max(LS.get('nd_best', 0), r.night));
  showReward(heal);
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

function showReward(heal) {
  const opts = rewardOptions();
  const tile = (o, i) => {
    if (o.type === 'card') return `<button class="rw" data-i="${i}"><span class="rw-k">${t.takeCard}</span>
      <span class="rw-card ${CARDS[o.id].kind}"><span class="c-req">${reqHTML(o.id)}</span></span>
      <span class="rw-n">${t.cards[o.id]}</span><span class="rw-d">${cardEffectText(o.id, false)}</span></button>`;
    if (o.type === 'relic') return `<button class="rw" data-i="${i}"><span class="rw-k">${t.takeRelic}</span>
      <span class="rw-ico">${relicIcon(o.id)}</span><span class="rw-n">${t.relics[o.id][0]}</span><span class="rw-d">${t.relics[o.id][1]}</span></button>`;
    return `<button class="rw" data-i="${i}"><span class="rw-k">${t.rest}</span><span class="rw-ico fire">${ICON.heal}</span>
      <span class="rw-n">+${o.v}</span><span class="rw-d">${t.restDesc(o.v)}</span></button>`;
  };
  openModal(`<h2 class="gold">${t.victory}</h2><p class="sub">${heal ? t.healed(heal) + ' · ' : ''}${t.victorySub}</p>
    <div class="rw-row">${opts.map(tile).join('')}</div>`);
  $('#modal').onclick = null;
  $('#modalBox').querySelectorAll('.rw').forEach(b => b.onclick = () => {
    const o = opts[+b.dataset.i], r = S.run;
    sfx.click();
    if (o.type === 'card') r.deck.push(o.id);
    if (o.type === 'relic') {
      r.relics.push(o.id);
      const rl = RELICS[o.id];
      if (rl.maxHp) { r.maxHp += rl.maxHp; r.hp += rl.maxHp; }
      if (rl.threads) r.threads += rl.threads;
    }
    if (o.type === 'rest') r.hp = Math.min(r.maxHp, r.hp + o.v);
    closeModal();
    beginFight(false);
  });
}

function defeat() {
  const r = S.run;
  LS.del('nd_run');
  sfx.lose(); haptic('error');
  setTimeout(() => endScreen(false), 900);
}
function endScreen(won) {
  const r = S.run;
  openModal(`<h2 class="${won ? 'gold' : 'red'}">${won ? t.win : t.defeat}</h2>
    <p class="sub">${won ? t.winSub : t.defeatSub(r.night)}</p>
    <button class="btn-main small" id="endAgain">${t.again}</button>
    <button class="btn-link" id="endMenu">${t.toMenu}</button>`);
  $('#modal').onclick = null;
  $('#endAgain').onclick = () => { closeModal(); S.run = E.newRun(); beginFight(true); };
  $('#endMenu').onclick = goMenu;
  if (won) { const go = async () => { for (let i = 0; i < 8; i++) { fx.burst(Math.random() * innerWidth, Math.random() * innerHeight * 0.6, i % 2 ? '#ffd36a' : '#ff8a30', 60, 400, 3.5); await sleep(260); } }; go(); }
}

// keyboard (desktop)
addEventListener('keydown', e => {
  if (S.screen !== 'battle' || $('#modal').classList.contains('open')) return;
  if (e.code === 'Space') { e.preventDefault(); doRoll(); }
  if (e.code === 'Enter') endTurn();
  if (e.code === 'KeyZ' || e.code === 'Backspace') doThread();
});
addEventListener('resize', () => { if (S.fight) { const en = ENEMIES[S.run.night]; $('#bgImg').style.backgroundPosition = focusFor(en); } });

// ---------- boot ----------
applyI18n();
setBg('menu', '50% 60%');
window.__nd = { S, get table() { return table; }, E, toggleKeep, openSheet };
