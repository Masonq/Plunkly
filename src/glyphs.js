// Folk-style symbol glyphs (viewBox 0 0 100 100), used both in DOM (SVG) and in canvas (Path2D) for dice faces.
function star(cx, cy, r1, r2, n) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1, a = -Math.PI / 2 + i * Math.PI / n;
    d += (i ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy + r * Math.sin(a)).toFixed(2);
  }
  return d + 'Z';
}
export const GLYPH = {
  spark: star(50, 50, 44, 17, 8) + 'M50 40 A10 10 0 1 0 50.01 40 Z',
  axe: 'M27 90 L35 94 L63 36 L55 32 Z M46 20 C56 6 80 6 90 22 C82 28 75 38 73 52 C64 43 55 39 43 39 C46 32 47 26 46 20 Z',
  shield: 'M50 8 L86 20 C86 56 74 78 50 93 C26 78 14 56 14 20 Z M50 22 L44 22 L44 44 L26 44 L26 52 L44 52 L44 78 L50 82 L56 78 L56 52 L74 52 L74 44 L56 44 L56 22 Z',
  moon: 'M64 8 A44 44 0 1 0 64 92 A35 35 0 1 1 64 8 Z M76 30 L79 38 L87 41 L79 44 L76 52 L73 44 L65 41 L73 38 Z',
};
export const SYM_COLOR = { axe: '#ff7a4d', spark: '#ffc35c', shield: '#a9d4ec', moon: '#c8b6ff' };

export function glyphSVG(sym, cls = 'glyph') {
  return `<svg class="${cls} g-${sym}" viewBox="0 0 100 100" aria-hidden="true"><path fill-rule="evenodd" d="${GLYPH[sym]}"/></svg>`;
}

export const ICON = {
  heart: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.2 1.8-2 3.3-3.2 5.4-3.2 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z"/></svg>',
  block: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z"/></svg>',
  claw: '<svg viewBox="0 0 24 24" class="ic"><path d="M5 21c3-5 4-10 3-17 2 4 3 9 2 16zm5 0c3-5 4-10 3-17 2 4 3 9 2 16zm5 0c3-5 4-10 3-17 2 4 3 9 2 16z"/></svg>',
  rage: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 2-5 3-7 0 2 1 3 2 3 0-3-1-5 1-8z"/></svg>',
  heal: '<svg viewBox="0 0 24 24" class="ic"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg>',
  curse: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 3a7 7 0 016.3 10.1L8.9 5.7A7 7 0 0112 5zm-6.3 3.9l9.4 9.4A7 7 0 015.7 8.9z"/></svg>',
  thread: '<svg viewBox="0 0 24 24" class="ic"><path d="M9 14L4 9l5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  dice: '<svg viewBox="0 0 24 24" class="ic"><path d="M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8" r="1.6"/><circle cx="16" cy="16" r="1.6"/><circle cx="12" cy="12" r="1.6"/></svg>',
  sound: '<svg viewBox="0 0 24 24" class="ic"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  mute: '<svg viewBox="0 0 24 24" class="ic"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  pause: '<svg viewBox="0 0 24 24" class="ic"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg>',
  info: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 2a10 10 0 110 20 10 10 0 010-20zm-1 8v7h2v-7zm0-4v2h2V6z"/></svg>',
  relic: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 2l3 6 6 .9-4.5 4.3 1 6.3L12 16.6 6.5 19.5l1-6.3L3 8.9 9 8z"/></svg>',
};
