// RU/EN: the game is written in Russian; in English mode every Russian string that reaches the screen
// (DOM text, placeholders, canvas text) is swapped through a phrase dictionary with {} wildcards.
import DICT from './i18n_en.json';

const CY = /[А-Яа-яЁё]/;
const RU_LANGS = ['ru', 'uk', 'be', 'kk', 'ky', 'uz', 'tg', 'hy', 'az', 'ka'];
function detect() {
  try { const s = localStorage.getItem('rb_lang'); if (s === 'ru' || s === 'en') return s; } catch (e) { }
  const code = (window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code || navigator.language || 'ru').slice(0, 2).toLowerCase();
  return RU_LANGS.includes(code) ? 'ru' : 'en';
}
export const LANG = detect();
export function setLang(l) { try { localStorage.setItem('rb_lang', l); } catch (e) { } location.reload(); }

const exact = new Map(), pats = [];
for (const [ru, en] of Object.entries(DICT)) {
  if (ru.includes('{}')) {
    const lit = ru.replace(/\{\}/g, '').length;
    const re = new RegExp('^' + ru.split('{}').map(p => p.replace(/[.*+?^$()|[\]\\]/g, '\\$&')).join('(.*?)') + '$', 's');
    pats.push({ re, en, lit });
  } else exact.set(ru, en);
}
pats.sort((a, b) => b.lit - a.lit);

const capFirst = s => s.charAt(0).toUpperCase() + s.slice(1), lowFirst = s => s.charAt(0).toLowerCase() + s.slice(1);
function look(s) {
  if (exact.has(s)) return exact.get(s);
  if (exact.has(capFirst(s))) return lowFirst(exact.get(capFirst(s)));
  if (s === s.toUpperCase()) { const k = s.charAt(0) + s.slice(1).toLowerCase(); if (exact.has(k)) return exact.get(k).toUpperCase(); }
  return null;
}
const cache = new Map();
function core(s, depth = 0) {
  if (!CY.test(s)) return s;
  const hit = look(s); if (hit != null) return hit;
  if (depth < 3) for (const p of pats) {
    const m = s.match(p.re); if (!m) continue;
    let i = 1; return p.en.replace(/\{\}/g, () => core(m[i++] || '', depth + 1));
  }
  // composite strings: «A · B», «A: B», «A, B»
  for (const sep of [' · ', ': ', ', ', ' — ']) if (s.includes(sep)) { const parts = s.split(sep), out = parts.map(x => core(x, depth + 1)); if (out.some((x, i) => x !== parts[i])) return out.join(sep); }
  // fallback: translate each Cyrillic run on its own (concatenated labels like «Ур. 5»)
  return s.replace(/[А-Яа-яЁё«][А-Яа-яЁё «»\-—.,!?…]*[А-Яа-яЁё.!?…»]|[А-Яа-яЁё]/g, seg => { const t = seg.trimEnd(), r = look(t); return r != null ? r + seg.slice(t.length) : seg; });
}
export function tr(s) {
  if (LANG === 'ru' || s == null || typeof s !== 'string' || !CY.test(s)) return s;
  let r = cache.get(s); if (r !== undefined) return r;
  const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0], body = s.trim();
  r = lead + core(body) + tail; if (cache.size > 4000) cache.clear(); cache.set(s, r); return r;
}

function walk(node) {
  if (node.nodeType === 3) { const v = node.nodeValue; if (CY.test(v)) { const t = tr(v); if (t !== v) node.nodeValue = t; } return; }
  if (node.nodeType !== 1 || node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
  for (const a of ['placeholder', 'title', 'aria-label']) { const v = node.getAttribute?.(a); if (v && CY.test(v)) { const t = tr(v); if (t !== v) node.setAttribute(a, t); } }
  for (let c = node.firstChild; c; c = c.nextSibling) walk(c);
}
export function startI18n() {
  document.documentElement.lang = LANG;
  if (LANG === 'ru') return;
  document.title = tr(document.title);
  walk(document.body);
  new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') walk(m.target); else if (m.type === 'attributes') walk(m.target); else m.addedNodes.forEach(walk); } })
    .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
  const P = CanvasRenderingContext2D.prototype;
  for (const f of ['fillText', 'strokeText', 'measureText']) { const o = P[f]; P[f] = function (t, ...a) { return o.call(this, typeof t === 'string' ? tr(t) : t, ...a); }; }
}
