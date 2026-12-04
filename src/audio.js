// Procedural Web Audio: dice clacks, hits, whooshes, ambient wind + drone.
let ctx = null, master = null, amb = null, enabled = true;
try { enabled = localStorage.getItem('nd_sound') !== '0'; } catch { }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = enabled ? 0.8 : 0; master.connect(ctx.destination);
  startAmbient();
  return ctx;
}
function noiseBuf(sec = 1) {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
let nb = null;
function noise(dur, freq, q, gain, type = 'bandpass', at = 0) {
  if (!ensure()) return;
  nb = nb || noiseBuf(2);
  const s = ctx.createBufferSource(); s.buffer = nb;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); const t = ctx.currentTime + at;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  return { f, t };
}
function tone(freq, dur, gain, type = 'sine', at = 0, slide = 0) {
  if (!ensure()) return;
  const o = ctx.createOscillator(), g = ctx.createGain(); const t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function startAmbient() {
  if (amb) return;
  nb = nb || noiseBuf(2);
  const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.7;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 260; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  s.connect(f); f.connect(g); g.connect(master); s.start();
  const d1 = ctx.createOscillator(), d2 = ctx.createOscillator(), dg = ctx.createGain();
  d1.frequency.value = 55; d2.frequency.value = 82.6; d1.type = d2.type = 'sine'; dg.gain.value = 0.025;
  d1.connect(dg); d2.connect(dg); dg.connect(master); d1.start(); d2.start();
  amb = { g, dg };
}

export const sfx = {
  unlock() { ensure(); },
  clack(v = 0.5) { noise(0.06, 1800 + Math.random() * 1600, 4, 0.25 * v + 0.05); tone(520 + Math.random() * 300, 0.05, 0.05 * v, 'triangle'); },
  shake() { for (let i = 0; i < 5; i++) noise(0.05, 2200 + Math.random() * 800, 5, 0.08, 'bandpass', i * 0.045); },
  keep() { tone(660, 0.08, 0.08, 'triangle'); noise(0.04, 3000, 6, 0.06); },
  unkeep() { tone(440, 0.08, 0.06, 'triangle'); },
  card() { noise(0.35, 900, 0.8, 0.18, 'bandpass'); tone(220, 0.4, 0.06, 'sawtooth', 0, 3); },
  hit(big = false) { tone(big ? 70 : 95, 0.35, 0.35, 'sine', 0, 0.4); noise(0.25, 600, 0.7, big ? 0.5 : 0.3, 'lowpass'); },
  storm() { noise(0.9, 2400, 0.5, 0.35, 'highpass'); tone(60, 0.8, 0.3, 'sawtooth', 0.05, 0.5); },
  block() { tone(880, 0.18, 0.08, 'triangle'); tone(1320, 0.25, 0.05, 'sine', 0.03); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.35, 0.06, 'sine', i * 0.07)); },
  hurt() { noise(0.3, 300, 0.8, 0.45, 'lowpass'); tone(110, 0.3, 0.2, 'square', 0, 0.5); },
  roar() { noise(0.8, 180, 1.2, 0.35, 'bandpass'); tone(65, 0.8, 0.18, 'sawtooth', 0, 0.7); },
  zagad() { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5, 0.05, 'sine', i * 0.06)); },
  fail() { tone(300, 0.5, 0.08, 'triangle', 0, 0.5); },
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.9, 0.07, 'sine', i * 0.12)); },
  lose() { [330, 262, 196, 131].forEach((f, i) => tone(f, 0.9, 0.08, 'triangle', i * 0.22)); },
  click() { tone(1200, 0.04, 0.04, 'square'); },
};
export function setSound(on) {
  enabled = on; try { localStorage.setItem('nd_sound', on ? '1' : '0'); } catch { }
  if (master) master.gain.value = on ? 0.8 : 0;
}
export const soundOn = () => enabled;
