import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as CANNON from 'cannon-es';
import { FACES } from './data.js';
import { GLYPH } from './glyphs.js';
import { TableVFX } from './vfx3d.js';

// Camera fitted to the painted stump (stump.webp, 1536x1024).
const IMG_W = 1536, IMG_H = 1024;
const CAM = { fov: 22.7068, pos: [0, 17.59, 14.846], u0: 848.375, v0: 264.755 };
const RIM = 0.25;
const FLOOR = { x0: -3.95, x1: 3.95, z0: -0.84, z1: 0.84 };
const NOTCH_X = [-3.315, -1.847, -0.37, 1.107, 2.592];
const NOTCH_Z = 1.644;
const DIE = 0.9, HALF = DIE / 2;
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];

export const SKINS = {
  ivory:    { bg: ['#fbf1da', '#ecdcb8', '#cbb68c'], grain: 'rgba(140,110,60,', vig: 'rgba(90,65,25,.4)', glyph: '#16244d', edge: '#0b1530', hl: 'rgba(255,240,205,.85)' },
  gold:     { bg: ['#fff0b8', '#e6b84e', '#a8741c'], grain: 'rgba(120,70,10,', vig: 'rgba(90,50,0,.45)', glyph: '#3a1a02', edge: '#1e0c00', hl: 'rgba(255,245,200,.9)' },
  obsidian: { bg: ['#4a4a56', '#24242c', '#0c0c10'], grain: 'rgba(140,140,170,', vig: 'rgba(0,0,0,.5)', glyph: '#ffcf6a', edge: '#5a3a00', hl: 'rgba(0,0,0,.6)' },
  lapis:    { bg: ['#4b72d4', '#26479b', '#132659'], grain: 'rgba(255,215,120,', vig: 'rgba(5,10,40,.5)', glyph: '#ffd770', edge: '#5a3a00', hl: 'rgba(0,0,30,.6)' },
};
let SKIN = SKINS.ivory;
function faceCanvas(sym, emissive) {
  const s = 256, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  if (emissive) {
    // used only for highlight: soft warm glow over the whole face, strongest on the symbol
    g.fillStyle = '#3a1a05'; g.fillRect(0, 0, s, s);
    g.save(); g.translate(s * .14, s * .14); g.scale(s * .72 / 100, s * .72 / 100);
    g.shadowColor = '#ffb050'; g.shadowBlur = 12; g.fillStyle = '#ffc060'; g.fill(new Path2D(GLYPH[sym]), 'evenodd'); g.restore();
  } else {
    const grd = g.createLinearGradient(0, 0, s, s);
    grd.addColorStop(0, SKIN.bg[0]); grd.addColorStop(.55, SKIN.bg[1]); grd.addColorStop(1, SKIN.bg[2]);
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `${SKIN.grain}${.04 + Math.random() * .08})`;
      g.lineWidth = 1 + Math.random() * 2; g.beginPath();
      const y = Math.random() * s; g.moveTo(0, y);
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x / 30 + i) * 2.5);
      g.stroke();
    }
    const v = g.createRadialGradient(s / 2, s / 2, s * .34, s / 2, s / 2, s * .74);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, SKIN.vig);
    g.fillStyle = v; g.fillRect(0, 0, s, s);
    const p = new Path2D(GLYPH[sym]);
    g.save(); g.translate(s * .14, s * .14); g.scale(s * .72 / 100, s * .72 / 100);
    // engraved: light lower-right edge, dark fill, thin dark outline
    g.save(); g.translate(1.6, 1.6); g.fillStyle = SKIN.hl; g.fill(p, 'evenodd'); g.restore();
    g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = SKIN.edge; g.stroke(p);
    g.fillStyle = SKIN.glyph; g.fill(p, 'evenodd');
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

export class DiceTable {
  constructor(container, { onClack } = {}) {
    this.el = container; this.onClack = onClack || (() => { });
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(0x000000, 0);
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CAM.fov, IMG_W / IMG_H, 1, 120);
    this.camera.position.set(...CAM.pos); this.camera.lookAt(0, 0, 0);
    this.camera.setViewOffset(IMG_W, IMG_H, IMG_W / 2 - CAM.u0, IMG_H / 2 - CAM.v0, IMG_W, IMG_H);
    this.dice = []; this.tweens = []; this.rolling = false; this.highlightIds = new Set(); this.hintIds = new Set();
    this.time = 0; this.scale = 1;
    this._lights(); this._occluders(); this._physics();
    this.vfx = new TableVFX(this.renderer, this.scene, this.camera);
    this.textures = {}; this.emissive = {};
    for (const s of ['axe', 'spark', 'shield', 'moon']) { this.textures[s] = faceCanvas(s, false); this.emissive[s] = faceCanvas(s, true); }
    this.geo = new RoundedBoxGeometry(DIE, DIE, DIE, 4, 0.1);
    this.raycaster = new THREE.Raycaster();
    this._loop = this._loop.bind(this); this.last = performance.now();
    requestAnimationFrame(this._loop);
  }

  _lights() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0x9fb6dd, 0x2a1a10, 0.9));
    const moon = new THREE.DirectionalLight(0xd7e2ff, 1.6); moon.position.set(-5, 16, 4);
    moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024);
    Object.assign(moon.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
    moon.shadow.bias = -0.001; s.add(moon);
    this.warm = new THREE.PointLight(0xff9a4a, 14, 16, 1.5); this.warm.position.set(4, 3, 4); s.add(this.warm);
  }

  _occluders() {
    const mat = new THREE.MeshBasicMaterial({ colorWrite: false });
    const add = (x0, x1, y0, y1, z0, z1) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.renderOrder = -1; this.scene.add(m);
    };
    add(-4.8, 4.8, -2, RIM, FLOOR.z1 + 0.02, NOTCH_Z - 0.38);
    add(-4.8, 4.8, -2, RIM, NOTCH_Z + 0.36, NOTCH_Z + 1.4);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR.x1 - FLOOR.x0, FLOOR.z1 - FLOOR.z0), new THREE.ShadowMaterial({ opacity: 0.55 }));
    sc.rotation.x = -Math.PI / 2; sc.position.set((FLOOR.x0 + FLOOR.x1) / 2, 0.002, (FLOOR.z0 + FLOOR.z1) / 2); sc.receiveShadow = true; this.scene.add(sc);
  }

  _physics() {
    const w = this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -58, 0) });
    w.solver.iterations = 14;
    w.allowSleep = true;
    w.defaultContactMaterial.friction = 0.38; w.defaultContactMaterial.restitution = 0.34;
    w.defaultContactMaterial.contactEquationStiffness = 5e7; w.defaultContactMaterial.contactEquationRelaxation = 3;
    const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); w.addBody(ground);
    const box = (cx, cy, cz, hx, hy, hz) => { const b = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)) }); b.position.set(cx, cy, cz); w.addBody(b); };
    const { x0, x1, z0, z1 } = FLOOR, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
    box(x0 - 0.5, 6, cz, 0.5, 7, hz + 1); box(x1 + 0.5, 6, cz, 0.5, 7, hz + 1);
    box(cx, 6, z0 - 0.5, hx + 1, 7, 0.5); box(cx, 6, z1 + 0.5, hx + 1, 7, 0.5);
    box(cx, 13, cz, hx + 1, 0.5, hz + 1);
  }

  setScale(s) { this.scale = s; this.resize(); }

  setCount(n) {
    for (const d of this.dice) { this.scene.remove(d.mesh); this._out(d); }
    this.dice = [];
    for (let i = 0; i < n; i++) {
      const mats = FACES.map(s => new THREE.MeshStandardMaterial({ map: this.textures[s], emissiveMap: this.emissive[s], emissive: new THREE.Color(0xffffff), emissiveIntensity: 0, roughness: 0.5, metalness: 0.0 }));
      const mesh = new THREE.Mesh(this.geo, mats); mesh.castShadow = true;
      mesh.userData.id = i; mesh.visible = false; this.scene.add(mesh);
      const body = new CANNON.Body({ mass: 1, shape: new CANNON.Box(new CANNON.Vec3(HALF, HALF, HALF)), linearDamping: 0.04, angularDamping: 0.06, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.2 });
      body.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 1.5 && this.rolling) { const k = Math.min(1, v / 14); this.onClack(k); const now = performance.now(); if (v > 3 && now - (body._lastFx || 0) > 140) { body._lastFx = now; this.vfx.land(body.position, k); } } });
      this.dice.push({ id: i, mesh, body, mats, inWorld: false, state: 'hidden', value: null, slot: -1 });
    }
  }
  slotCount() { return NOTCH_X.length; }

  hideAll() { for (const d of this.dice) { this._out(d); d.mesh.visible = false; d.state = 'hidden'; d.slot = -1; d.mesh.scale.setScalar(1); } this.tweens = []; }
  _in(d) { if (!d.inWorld) { this.world.addBody(d.body); d.inWorld = true; } }
  _out(d) { if (d.inWorld) { this.world.removeBody(d.body); d.inWorld = false; } }

  roll(ids) {
    return new Promise(resolve => {
      this.rolling = true; this.rollStart = this.time; this.rollIds = ids; this.rollResolve = resolve;
      const n = ids.length, dir = Math.random() < 0.5 ? 1 : -1;
      ids.forEach((id, k) => {
        const d = this.dice[id]; this._in(d); d.state = 'tray'; d.slot = -1; d.mesh.visible = true; d.mesh.scale.setScalar(1);
        const b = d.body; b.wakeUp();
        // tossed from the front edge, slightly from one side, tumbling down into the tray
        const x = (k - (n - 1) / 2) * 1.15 - dir * 1.2 + (Math.random() - .5) * 0.4;
        b.position.set(Math.max(FLOOR.x0 + 0.6, Math.min(FLOOR.x1 - 0.6, x)), 2.6 + k * 0.5 + Math.random() * 0.8, 0.3 + (Math.random() - .5) * 0.3);
        b.quaternion.setFromEuler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
        b.velocity.set(dir * (4 + Math.random() * 5), -6 - Math.random() * 4, -1.5 - Math.random() * 1.5);
        b.angularVelocity.set((Math.random() - .5) * 40, (Math.random() - .5) * 40, (Math.random() - .5) * 40);
      });
    });
  }

  _faceIndex(d) {
    const q = d.mesh.quaternion; let best = 0, by = -2;
    AXES.forEach((a, i) => { const y = a.clone().applyQuaternion(q).y; if (y > by) { by = y; best = i; } });
    return best;
  }

  _settleCheck() {
    if (!this.rolling) return;
    const ids = this.rollIds, el = this.time - this.rollStart;
    const still = ids.every(id => { const b = this.dice[id].body; return b.sleepState === CANNON.Body.SLEEPING || (b.velocity.length() < 0.08 && b.angularVelocity.length() < 0.12); });
    if ((still && el > 0.45) || el > 4.5) {
      const res = {};
      for (const id of ids) {
        const d = this.dice[id], fi = this._faceIndex(d);
        const cur = AXES[fi].clone().applyQuaternion(d.mesh.quaternion);
        const p = d.mesh.position.clone();
        p.x = Math.min(FLOOR.x1 - HALF, Math.max(FLOOR.x0 + HALF, p.x)); p.z = Math.min(FLOOR.z1 - HALF, Math.max(FLOOR.z0 + HALF, p.z));
        if (cur.y < 0.985) {
          const target = new THREE.Quaternion().setFromUnitVectors(cur, new THREE.Vector3(0, 1, 0)).multiply(d.mesh.quaternion.clone());
          p.y = Math.max(HALF, p.y); this._out(d);
          this.tween(d.mesh, p, target, 0.22, () => this._resync(d));
        }
        d.value = FACES[fi]; res[id] = d.value;
      }
      this.rolling = false;
      const r = this.rollResolve; this.rollResolve = null; r && r(res);
    }
  }
  _resync(d) { d.body.position.copy(d.mesh.position); d.body.quaternion.copy(d.mesh.quaternion); d.body.velocity.setZero(); d.body.angularVelocity.setZero(); this._in(d); }

  _upQuat(d, yaw = 0) {
    const fi = this._faceIndex(d);
    return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromUnitVectors(AXES[fi], new THREE.Vector3(0, 1, 0)));
  }
  forceFace(id, fi) {
    const d = this.dice[id]; this._out(d);
    const q = new THREE.Quaternion().setFromUnitVectors(AXES[fi], new THREE.Vector3(0, 1, 0));
    const p = d.mesh.position.clone(); p.y = HALF;
    this.tween(d.mesh, p, q, 0.35, () => this._resync(d), 0.6);
  }
  keep(id, slot) {
    const d = this.dice[id]; this._out(d); d.state = 'kept'; d.slot = slot;
    this.tween(d.mesh, new THREE.Vector3(NOTCH_X[slot], RIM + 0.05, NOTCH_Z), this._upQuat(d), 0.3, null, 1.0, 0.78);
  }
  unkeep(id) {
    const d = this.dice[id]; d.state = 'tray'; d.slot = -1;
    let p;
    for (let tries = 0; tries < 40; tries++) {
      p = new THREE.Vector3(FLOOR.x0 + HALF + 0.1 + Math.random() * (FLOOR.x1 - FLOOR.x0 - DIE - 0.2), HALF, FLOOR.z0 + HALF + 0.05 + Math.random() * (FLOOR.z1 - FLOOR.z0 - DIE - 0.1));
      if (this.dice.every(o => o === d || o.state !== 'tray' || o.mesh.position.distanceTo(p) > DIE * 1.25)) break;
    }
    this.tween(d.mesh, p, this._upQuat(d, (Math.random() - .5) * 0.8), 0.3, () => this._resync(d), 1.0, 1);
  }
  relayoutSlots(order) { order.forEach((id, i) => { const d = this.dice[id]; if (d.slot !== i) { d.slot = i; this.tween(d.mesh, new THREE.Vector3(NOTCH_X[i], RIM + 0.05, NOTCH_Z), d.mesh.quaternion.clone(), 0.22, null, 0.4); } }); }

  spend(ids) {
    const pts = ids.map(id => this.screenPos(id));
    ids.forEach((id, k) => {
      const d = this.dice[id]; this._out(d); d.state = 'used';
      const p = d.mesh.position.clone(); p.y += 2.2; p.z -= 0.8;
      setTimeout(() => { this.vfx.burst(d.mesh.position.clone(), [1, .72, .28], 14); this.vfx.glow(d.mesh.position, [1, .8, .35]); }, k * 50);
      setTimeout(() => this.tween(d.mesh, p, d.mesh.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2, 0.8, 0))), 0.3, () => { d.mesh.visible = false; }, 0, 0.01), k * 50);
    });
    return pts;
  }

  snapshot() { return this.dice.map(d => ({ state: d.state, slot: d.slot, value: d.value, p: d.mesh.position.clone(), q: d.mesh.quaternion.clone(), vis: d.mesh.visible })); }
  restore(snap) {
    snap.forEach((s, i) => {
      const d = this.dice[i]; this._out(d);
      Object.assign(d, { state: s.state, slot: s.slot, value: s.value }); d.mesh.visible = s.vis; d.mesh.scale.setScalar(s.state === "kept" ? 0.78 : 1);
      this.tween(d.mesh, s.p, s.q, 0.3, () => { if (s.state === 'tray') this._resync(d); });
    });
  }

  setSkin(name) {
    SKIN = SKINS[name] || SKINS.ivory;
    for (const sy of ['axe', 'spark', 'shield', 'moon']) { this.textures[sy].dispose(); this.textures[sy] = faceCanvas(sy, false); }
    for (const d of this.dice) d.mats.forEach((m, i) => { m.map = this.textures[FACES[i]]; m.needsUpdate = true; });
  }
  fxGlow(ids, color, big) { for (const id of ids) { const d = this.dice[id]; if (d && d.mesh.visible) this.vfx.glow(d.mesh.position, color, big); } }
  fxBurst(ids, color, n) { for (const id of ids) { const d = this.dice[id]; if (d && d.mesh.visible) this.vfx.burst(d.mesh.position.clone(), color, n); } }
  impact(k) { this.vfx.impact(k); }
  setSealed(sym) { this.sealed = sym; }
  dicePositions(ids) { return ids.map(id => this.screenPos(id)); }
  setHighlight(ids) { this.highlightIds = new Set(ids); }
  setHint(ids) { this.hintIds = new Set(ids); }

  tween(obj, pos, quat, dur, done, arc = 0, scaleTo = null) {
    this.tweens = this.tweens.filter(t => t.obj !== obj);
    this.tweens.push({ obj, p0: obj.position.clone(), p1: pos.clone(), q0: obj.quaternion.clone(), q1: quat.clone(), s0: obj.scale.x, s1: scaleTo ?? obj.scale.x, t: 0, dur, done, arc });
  }

  // lx, ly: board-local CSS px
  pick(lx, ly) {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    const v = new THREE.Vector2(lx / w * 2 - 1, -(ly / h) * 2 + 1);
    this.raycaster.setFromCamera(v, this.camera);
    const live = this.dice.filter(d => d.mesh.visible && d.state !== 'used');
    const hits = this.raycaster.intersectObjects(live.map(d => d.mesh));
    if (hits.length) return hits[0].object.userData.id;
    let best = null, bd = 30;
    for (const d of live) { const s = this.screenPos(d.id), dd = Math.hypot(s.x - lx, s.y - ly); if (dd < bd) { bd = dd; best = d.id; } }
    return best;
  }
  screenPos(id) {
    const v = this.dice[id].mesh.position.clone().project(this.camera);
    return { x: (v.x + 1) / 2 * this.el.clientWidth, y: (1 - v.y) / 2 * this.el.clientHeight };
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(3, (devicePixelRatio || 1) * this.scale));
    this.renderer.setSize(w, h, false);
    this.vfx && this.vfx.setSize(w, h);
    this.renderer.domElement.style.width = w + 'px'; this.renderer.domElement.style.height = h + 'px';
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.time += dt;
    if (document.hidden) return;
    this.world.step(1 / 120, dt, 8);
    for (const d of this.dice) if (d.inWorld && !this.tweens.some(t => t.obj === d.mesh)) { d.mesh.position.copy(d.body.position); d.mesh.quaternion.copy(d.body.quaternion); }
    this.tweens = this.tweens.filter(tw => {
      tw.t += dt / tw.dur; const k = Math.min(1, tw.t); const e = 1 - Math.pow(1 - k, 3);
      tw.obj.position.lerpVectors(tw.p0, tw.p1, e); tw.obj.position.y += Math.sin(k * Math.PI) * tw.arc;
      tw.obj.quaternion.slerpQuaternions(tw.q0, tw.q1, e);
      tw.obj.scale.setScalar(tw.s0 + (tw.s1 - tw.s0) * e);
      if (k >= 1) { tw.done && tw.done(); return false; }
      return true;
    });
    this._settleCheck();
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
    for (const d of this.dice) {
      const hl = this.highlightIds.has(d.id), hint = this.hintIds.has(d.id);
      const ei = hl ? 0.45 + pulse * 0.45 : hint ? 0.3 + pulse * 0.35 : 0;
      const dim = this.sealed && d.value === this.sealed && d.state !== 'hidden';
      for (const m of d.mats) { m.emissiveIntensity = ei; m.color.setScalar(dim ? 0.32 : 1); }
    }
    this.warm.intensity = 13 + Math.sin(this.time * 6.3) * 1.5;
    this.vfx.render(dt);
  }
}
