import { GLYPH } from './glyphs.js';
// 2D overlay effects: ambient embers/snow, bursts, projectiles, slashes.
const SPR = {};
for (const n of ['slash', 'impact', 'claw']) { const i = new Image(); i.src = `/art/vfx/${n}.webp`; SPR[n] = i; }
export class FX {
  constructor(canvas, noAmb = false) {
    this.noAmb = noAmb; this.c = canvas; this.g = canvas.getContext('2d');
    this.p = []; this.v = []; this.amb = []; this.snow = true; this.flashes = [];
    this.resize(innerWidth, innerHeight, 1);
    this.last = performance.now(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  resize(w, h, k) {
    this.dpr = Math.min(3, (devicePixelRatio || 1) * k);
    this.w = w; this.h = h;
    this.c.style.width = w + 'px'; this.c.style.height = h + 'px';
    this.c.width = this.w * this.dpr; this.c.height = this.h * this.dpr;
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const target = this.noAmb ? 0 : Math.round(Math.min(70, this.w * this.h / 16000));
    while (this.amb.length < target) this.amb.push(this._ambient(true));
    this.amb.length = target;
  }
  _ambient(init) {
    if (this.sand) {
      const ember = Math.random() < 0.3;
      return ember
        ? { ember: true, x: Math.random() * this.w, y: init ? Math.random() * this.h : this.h + 10, vx: (Math.random() - .5) * 14, vy: -(12 + Math.random() * 24), r: 0.8 + Math.random() * 1.6, ph: Math.random() * 6.28, a: 0.3 + Math.random() * 0.6 }
        : { grain: true, x: init ? Math.random() * this.w : -10, y: Math.random() * this.h, vx: 28 + Math.random() * 50, vy: (Math.random() - .3) * 8, r: 0.5 + Math.random() * 1.3, ph: Math.random() * 6.28, a: 0.15 + Math.random() * 0.35 };
    }
    const ember = Math.random() < (this.snow ? 0.45 : 0.85);
    return {
      ember, x: Math.random() * this.w, y: init ? Math.random() * this.h : (ember ? this.h + 10 : -10),
      vx: (Math.random() - .5) * (ember ? 14 : 18), vy: ember ? -(12 + Math.random() * 26) : (14 + Math.random() * 22),
      r: ember ? 0.8 + Math.random() * 1.8 : 0.8 + Math.random() * 1.6, ph: Math.random() * 6.28, a: 0.3 + Math.random() * 0.6,
    };
  }
  setMood(m) { this.sand = m === 'sand'; this.snow = m === true; this.amb = this.amb.map(() => this._ambient(true)); }
  dissolve(cx, cy, w, h) {
    for (let i = 0; i < 260; i++) {
      const x = cx + (Math.random() - .5) * w, y = cy + (Math.random() - .5) * h;
      this.p.push({ x, y, vx: 30 + Math.random() * 90, vy: -20 - Math.random() * 70, life: 1.2 + Math.random() * 1.4, t: -Math.random() * 0.8, r: 1 + Math.random() * 2.4, color: Math.random() < .7 ? '#e9c27a' : '#ffefc4', drag: 0.4, grav: -10 });
    }
  }

  burst(x, y, color = '#ffb347', n = 40, speed = 260, size = 3) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.9);
      this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.7 + Math.random() * 0.6, t: 0, r: size * (0.5 + Math.random()), color, drag: 2.2, grav: 220 });
    }
  }
  // projectile from (x0,y0) to (x1,y1), returns promise when it lands
  bolt(x0, y0, x1, y1, color = '#ffb347', dur = 0.45) {
    return new Promise(res => {
      const cx = (x0 + x1) / 2 + (Math.random() - .5) * 220, cy = Math.min(y0, y1) - 80 - Math.random() * 120;
      this.p.push({ bolt: true, x0, y0, x1, y1, cx, cy, t: 0, life: dur, color, res, trail: [] });
    });
  }
  slash(x, y, color = '#ff3b2f') {
    for (let i = 0; i < 3; i++) this.flashes.push({ t: -i * 0.06, life: 0.42, x: x + (i - 1) * 46, y, color });
  }
  // ---------- big VFX ----------
  sprite(name, x, y, w, rot = 0, dur = 0.45, flip = false, delay = 0) {
    const img = SPR[name]; if (!img || !img.complete) return;
    this.v.push({ k: 'spr', img, x, y, w, rot, life: dur, t: -delay, flip });
  }
  sparks(x, y, color = '#ffd36a', n = 30, speed = 520, dir = null, spread = Math.PI * 2) {
    for (let i = 0; i < n; i++) {
      const a = dir == null ? Math.random() * Math.PI * 2 : dir + (Math.random() - .5) * spread, s = speed * (0.35 + Math.random() * 0.9);
      this.p.push({ streak: true, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.45, t: 0, r: 1.2 + Math.random() * 1.8, color, drag: 3.2, grav: 380 });
    }
  }
  crescent(x, y, R, a0, sweep, color = '#ffb36a', dur = 0.3, w = 22) { this.v.push({ k: 'cres', x, y, R, a0, sweep, color, life: dur + 0.35, dur, w, t: 0 }); }
  ring(x, y, r0, r1, color = '#ffd36a', dur = 0.5, w = 10, delay = 0) { this.v.push({ k: 'ring', x, y, r0, r1, color, life: dur, w, t: -delay }); }
  pillar(x, y, color = '#ffd36a', dur = 0.75, w = 110) { this.v.push({ k: 'pill', x, y, color, life: dur, w, t: 0 }); }
  sigil(x, y, sym, color = '#ffd36a', size = 200, dur = 0.9, spin = 0) { this.v.push({ k: 'sig', x, y, path: new Path2D(GLYPH[sym]), color, size, life: dur, t: 0, spin }); }
  claws(x, y, color = '#ff3b2f', len = 300, ang = 0.95, n = 3) { for (let i = 0; i < n; i++) this.v.push({ k: 'claw', x: x + (i - (n - 1) / 2) * len * 0.17, y: y + (i - (n - 1) / 2) * len * 0.05, len, ang, color, life: 0.55, dur: 0.16, t: -i * 0.045 }); }
  flash(color = '#fff', a = 0.5, dur = 0.35) { this.v.push({ k: 'flash', color, a, life: dur, t: 0 }); }
  rays(x, y, color = '#ffd36a', n = 14, dur = 1.2, R = 420) { this.v.push({ k: 'rays', x, y, color, n, life: dur, R, t: 0, rot: Math.random() * 6 }); }
  _drawV(g, f, dt) {
    f.t += dt; if (f.t < 0) return true;
    const k = f.t / f.life; if (k >= 1) return false;
    const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
    g.save();
    if (f.k === 'flash') { g.globalAlpha = f.a * (1 - k); g.fillStyle = f.color; g.fillRect(0, 0, this.w, this.h); }
    else if (f.k === 'cres') {
      const head = ease(f.t / f.dur), tail = ease((f.t - f.dur * 0.45) / (f.dur * 0.9));
      const fade = f.t > f.dur ? 1 - (f.t - f.dur) / (f.life - f.dur) : 1;
      const N = 36; g.lineCap = 'round';
      for (let i = 0; i < N; i++) {
        const u0 = tail + (head - tail) * i / N, u1 = tail + (head - tail) * (i + 1) / N; if (u1 <= u0) continue;
        const q = (i + 1) / N, wdt = f.w * Math.sin(q * Math.PI * 0.92 + 0.1) * (0.35 + 0.65 * q);
        const a0 = f.a0 + f.sweep * u0, a1 = f.a0 + f.sweep * u1;
        g.globalAlpha = fade * (0.25 + 0.75 * q);
        g.strokeStyle = f.color; g.shadowColor = f.color; g.shadowBlur = 30; g.lineWidth = wdt * 1.6;
        g.beginPath(); g.arc(f.x, f.y, f.R, Math.min(a0, a1), Math.max(a0, a1)); g.stroke();
        g.shadowBlur = 0; g.strokeStyle = '#fff8ec'; g.lineWidth = wdt * 0.45;
        g.beginPath(); g.arc(f.x, f.y, f.R, Math.min(a0, a1), Math.max(a0, a1)); g.stroke();
      }
    }
    else if (f.k === 'spr') {
      const a = k < .12 ? k / .12 : Math.pow(1 - (k - .12) / .88, 1.4), sc = 0.72 + 0.45 * ease(k * 1.6);
      const w = f.w * sc, h = w * f.img.height / f.img.width;
      g.globalAlpha = a; g.translate(f.x, f.y); g.rotate(f.rot + k * 0.12 * (f.flip ? -1 : 1)); if (f.flip) g.scale(-1, 1);
      g.drawImage(f.img, -w / 2, -h / 2, w, h);
    }
    else if (f.k === 'claw') {
      const head = ease(f.t / f.dur), fade = f.t > f.dur ? 1 - (f.t - f.dur) / (f.life - f.dur) : 1;
      g.translate(f.x, f.y); g.rotate(f.ang); g.globalAlpha = fade;
      const L = f.len * head, x0 = -f.len / 2;
      g.fillStyle = f.color; g.shadowColor = f.color; g.shadowBlur = 26;
      g.beginPath(); g.moveTo(x0, 0); g.quadraticCurveTo(x0 + L * .5, -9, x0 + L, 0); g.quadraticCurveTo(x0 + L * .5, 9, x0, 0); g.fill();
      g.shadowBlur = 0; g.fillStyle = '#ffe8e0';
      g.beginPath(); g.moveTo(x0 + L * .1, 0); g.quadraticCurveTo(x0 + L * .5, -3, x0 + L * .95, 0); g.quadraticCurveTo(x0 + L * .5, 3, x0 + L * .1, 0); g.fill();
    }
    else if (f.k === 'ring') {
      const r = f.r0 + (f.r1 - f.r0) * ease(k);
      g.globalAlpha = (1 - k) * 0.95; g.strokeStyle = f.color; g.shadowColor = f.color; g.shadowBlur = 24; g.lineWidth = f.w * (1 - k * .7);
      g.beginPath(); g.arc(f.x, f.y, r, 0, 6.283); g.stroke();
      g.globalAlpha = (1 - k) * 0.5; g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(f.x, f.y, r * 0.86, 0, 6.283); g.stroke();
    }
    else if (f.k === 'pill') {
      const grow = ease(k * 4), shrink = k < .35 ? 1 : 1 - (k - .35) / .65;
      const w = f.w * grow * shrink * (1 + Math.sin(f.t * 60) * 0.04);
      const grd = g.createLinearGradient(f.x - w, 0, f.x + w, 0);
      grd.addColorStop(0, 'rgba(255,200,80,0)'); grd.addColorStop(0.3, f.color); grd.addColorStop(0.5, '#fffdf2'); grd.addColorStop(0.7, f.color); grd.addColorStop(1, 'rgba(255,200,80,0)');
      g.globalAlpha = 0.95 * shrink; g.fillStyle = grd; g.fillRect(f.x - w, -20, w * 2, f.y + 20);
      const rg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.w * 2.4 * grow);
      rg.addColorStop(0, '#fffdf2'); rg.addColorStop(0.25, f.color); rg.addColorStop(1, 'rgba(255,160,40,0)');
      g.globalAlpha = 0.85 * shrink; g.fillStyle = rg; g.beginPath(); g.ellipse(f.x, f.y, f.w * 2.4 * grow, f.w * 0.9 * grow, 0, 0, 6.283); g.fill();
    }
    else if (f.k === 'sig') {
      const sc = f.size / 100 * (0.55 + 0.75 * ease(k * 1.8)), a = k < .2 ? k / .2 : 1 - (k - .2) / .8;
      g.translate(f.x, f.y); g.rotate(f.spin * k); g.scale(sc, sc); g.translate(-50, -50);
      g.globalAlpha = a * .32; g.fillStyle = f.color; g.shadowColor = f.color; g.shadowBlur = 50; g.fill(f.path);
      g.globalAlpha = a; g.strokeStyle = f.color; g.lineWidth = 6 / sc * 1.2; g.lineJoin = 'round'; g.shadowBlur = 30; g.stroke(f.path);
      g.shadowBlur = 0; g.strokeStyle = '#fffbe8'; g.lineWidth = 1.6 / sc * 1.2; g.stroke(f.path);
    }
    else if (f.k === 'rays') {
      const a = k < .15 ? k / .15 : 1 - (k - .15) / .85;
      g.translate(f.x, f.y); g.rotate(f.rot + k * 0.8);
      for (let i = 0; i < f.n; i++) {
        g.rotate(Math.PI * 2 / f.n);
        const grd = g.createLinearGradient(0, 0, f.R, 0); grd.addColorStop(0, f.color); grd.addColorStop(1, 'rgba(255,200,80,0)');
        g.globalAlpha = a * (i % 2 ? .35 : .6); g.fillStyle = grd;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(f.R, -f.R * 0.06); g.lineTo(f.R, f.R * 0.06); g.closePath(); g.fill();
      }
    }
    g.restore();
    return true;
  }
  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (document.hidden) return;
    const g = this.g; g.clearRect(0, 0, this.w, this.h);
    // ambient
    for (let i = 0; i < this.amb.length; i++) {
      const a = this.amb[i]; a.ph += dt * 2;
      a.x += (a.vx + Math.sin(a.ph) * 8) * dt; a.y += a.vy * dt;
      if (a.y < -20 || a.y > this.h + 20 || a.x < -20 || a.x > this.w + 20) { this.amb[i] = this._ambient(false); continue; }
      if (a.grain) { g.shadowBlur = 0; g.fillStyle = `rgba(232,205,160,${a.a})`; g.beginPath(); g.ellipse(a.x, a.y, a.r * 2.2, a.r * .7, 0, 0, 6.283); g.fill(); continue; }
      if (a.ember) {
        const fl = 0.6 + 0.4 * Math.sin(a.ph * 3);
        g.fillStyle = `rgba(255,${140 + (fl * 60) | 0},60,${a.a * fl})`;
        g.shadowColor = '#ff8a30'; g.shadowBlur = 8;
      } else { g.fillStyle = `rgba(220,232,255,${a.a * 0.7})`; g.shadowBlur = 0; }
      g.beginPath(); g.arc(a.x, a.y, a.r, 0, 6.283); g.fill();
    }
    g.shadowBlur = 0;
    g.globalCompositeOperation = 'lighter';
    this.p = this.p.filter(p => {
      p.t += dt;
      if (p.bolt) {
        const k = Math.min(1, p.t / p.life), e = k * k * (3 - 2 * k), u = 1 - e;
        const x = u * u * p.x0 + 2 * u * e * p.cx + e * e * p.x1, y = u * u * p.y0 + 2 * u * e * p.cy + e * e * p.y1;
        p.trail.push([x, y]); if (p.trail.length > 16) p.trail.shift();
        for (let i = 1; i < p.trail.length; i++) {
          const q = i / p.trail.length; g.strokeStyle = p.color; g.globalAlpha = q * 0.9; g.lineWidth = 1 + q * 7; g.lineCap = 'round';
          g.beginPath(); g.moveTo(...p.trail[i - 1]); g.lineTo(...p.trail[i]); g.stroke();
        }
        g.globalAlpha = 1; g.fillStyle = '#fff'; g.shadowColor = p.color; g.shadowBlur = 24;
        g.beginPath(); g.arc(x, y, 6, 0, 6.283); g.fill(); g.shadowBlur = 0;
        if (k >= 1) { this.burst(p.x1, p.y1, p.color, 34, 300, 3); p.res && p.res(); return false; }
        return true;
      }
      if (p.t < 0) return true;
      p.vx -= p.vx * p.drag * dt; p.vy -= p.vy * p.drag * dt; p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const k = p.t / p.life; if (k >= 1) return false;
      if (p.streak) { g.globalAlpha = 1 - k; g.strokeStyle = p.color; g.lineWidth = p.r * (1 - k * .5); g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.lineTo(p.x, p.y); g.stroke(); return true; }
      g.globalAlpha = 1 - k; g.fillStyle = p.color;
      g.beginPath(); g.arc(p.x, p.y, p.r * (1 - k * 0.5), 0, 6.283); g.fill();
      return true;
    });
    g.globalAlpha = 1;
    this.flashes = this.flashes.filter(f => {
      f.t += dt; if (f.t < 0) return true;
      const k = f.t / f.life; if (k >= 1) return false;
      const len = Math.min(this.w, this.h) * 0.42, grow = Math.min(1, k * 3.5);
      g.save(); g.translate(f.x, f.y); g.rotate(-0.9);
      const grd = g.createLinearGradient(-len / 2, 0, len / 2, 0);
      grd.addColorStop(0, 'rgba(255,60,40,0)'); grd.addColorStop(0.5, f.color); grd.addColorStop(1, 'rgba(255,200,180,0)');
      g.globalAlpha = 1 - k; g.fillStyle = grd; g.shadowColor = f.color; g.shadowBlur = 20;
      g.beginPath(); g.ellipse(0, 0, len / 2 * grow, 5 * (1 - k) + 1, 0, 0, 6.283); g.fill();
      g.restore();
      return true;
    });
    this.v = this.v.filter(f => this._drawV(g, f, dt));
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
}
