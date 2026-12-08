// 2D overlay effects: ambient embers/snow, bursts, projectiles, slashes.
export class FX {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.p = []; this.amb = []; this.snow = true; this.flashes = [];
    this.resize(innerWidth, innerHeight, 1);
    this.last = performance.now(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  resize(w, h, k) {
    this.dpr = Math.min(3, (devicePixelRatio || 1) * k);
    this.w = w; this.h = h;
    this.c.style.width = w + 'px'; this.c.style.height = h + 'px';
    this.c.width = this.w * this.dpr; this.c.height = this.h * this.dpr;
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const target = Math.round(Math.min(70, this.w * this.h / 16000));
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
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
}
