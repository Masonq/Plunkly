// Tiny WebAudio synth — no files, instant.
let ac = null, master = null, muted = false;
try { muted = localStorage.getItem('rb_mute') === '1'; } catch (e) { }
function ctx() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); master = ac.createGain(); master.gain.value = .5; master.connect(ac.destination); }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function noise(dur) { const a = ctx(), b = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(); s.buffer = b; return s; }
function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
function tone(type, f0, f1, dur, vol = .3, delay = 0) {
  const a = ctx(); if (!a || muted) return; const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, .005, vol, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .05);
}
function hiss(dur, vol, fq = 1200, q = 1, delay = 0, type = 'bandpass') {
  const a = ctx(); if (!a || muted) return; const t = a.currentTime + delay;
  const s = noise(dur), f = a.createBiquadFilter(), g = a.createGain(); f.type = type; f.frequency.value = fq; f.Q.value = q;
  env(g, t, .004, vol, dur); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + .05);
}
let last = {};
const gate = (k, ms) => { const n = performance.now(); if (n - (last[k] || 0) < ms) return false; last[k] = n; return true; };
export const sfx = {
  get muted() { return muted; },
  toggle() { muted = !muted; try { localStorage.setItem('rb_mute', muted ? '1' : '0'); } catch (e) { } return muted; },
  unlock() { ctx(); },
  arrow() { if (gate('ar', 60)) hiss(.08, .08, 3000, 2); },
  slash() { if (gate('sl', 70)) { hiss(.12, .18, 1800, .8); tone('square', 220, 90, .08, .05); } },
  fire() { if (gate('fi', 90)) { hiss(.35, .22, 500, .6, 0, 'lowpass'); tone('sine', 90, 40, .3, .25); } },
  zap() { if (gate('zp', 90)) { tone('sawtooth', 1400, 200, .12, .08); hiss(.1, .1, 4000, 3); } },
  curse() { if (gate('cu', 120)) tone('triangle', 300, 120, .25, .1); },
  breath() { if (gate('br', 150)) hiss(.5, .25, 700, .5, 0, 'lowpass'); },
  die() { if (gate('di', 50)) tone('triangle', 180, 60, .12, .08); },
  coin() { if (gate('co', 70)) { tone('sine', 1500, 1500, .05, .06); tone('sine', 2000, 2000, .07, .05, .04); } },
  summon() { [523, 659, 784].forEach((f, i) => tone('triangle', f, f, .18, .12, i * .05)); hiss(.3, .06, 6000, 1, 0, 'highpass'); },
  merge() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f * 1.01, .22, .13, i * .05)); hiss(.4, .1, 5000, 1, .1, 'highpass'); },
  upgrade() { [392, 523, 659].forEach((f, i) => tone('square', f, f, .12, .06, i * .06)); },
  leak() { tone('sawtooth', 160, 70, .4, .18); },
  wave() { tone('sawtooth', 110, 110, .5, .1); tone('sawtooth', 165, 165, .5, .08, .1); hiss(.6, .05, 300, 1, 0, 'lowpass'); },
  boss() { tone('sawtooth', 70, 35, 1.4, .3); hiss(1.2, .25, 200, .5, 0, 'lowpass'); tone('square', 55, 40, 1.2, .1, .2); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, .4, .15, i * .12)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone('sawtooth', f, f * .98, .45, .1, i * .18)); },
  click() { tone('sine', 700, 500, .05, .05); },
  deny() { tone('square', 140, 110, .12, .07); },
};
