import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as CANNON from 'cannon-es';
import { FACES } from './data.js';
import { GLYPH, SYM_COLOR } from './glyphs.js';

const R = 3.8;            // millstone radius
const SLOT_Z = R + 1.55;  // slot row
const SLOT_GAP = 1.32;
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];

function faceCanvas(sym, emissive) {
  const s = 256, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  if (!emissive) {
    const grd = g.createRadialGradient(s * .4, s * .35, 10, s / 2, s / 2, s * .75);
    grd.addColorStop(0, '#f3dcb2'); grd.addColorStop(.55, '#d7ae73'); grd.addColorStop(1, '#8a5a2c');
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    // bone grain
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${90 + Math.random() * 40},${50 + Math.random() * 30},20,${Math.random() * .08})`;
      g.fillRect(Math.random() * s, Math.random() * s, Math.random() * 60, 1 + Math.random() * 2);
    }
    // carved frame
    g.strokeStyle = 'rgba(70,35,12,.55)'; g.lineWidth = 6; g.strokeRect(20, 20, s - 40, s - 40);
  } else { g.fillStyle = '#000'; g.fillRect(0, 0, s, s); }
  g.save(); g.translate(s * .2, s * .2); g.scale(s * .6 / 100, s * .6 / 100);
  const p = new Path2D(GLYPH[sym]);
  if (!emissive) {
    g.fillStyle = '#3b1a08'; g.fill(p, 'evenodd');
    g.translate(-1.2, -1.2); g.fillStyle = '#5a2a0e'; g.fill(p, 'evenodd');
  } else {
    g.shadowColor = SYM_COLOR[sym]; g.shadowBlur = 18; g.fillStyle = SYM_COLOR[sym]; g.fill(p, 'evenodd');
  }
  g.restore();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

function woodTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#3a2416'; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(${20 + Math.random() * 40},${10 + Math.random() * 20},5,${.2 + Math.random() * .3})`;
    g.lineWidth = 1 + Math.random() * 2; g.beginPath();
    const y = Math.random() * 128; g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 3);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export class DiceTable {
  constructor(container, { onSettle, onClack } = {}) {
    this.el = container; this.onClack = onClack || (() => { });
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    this.dice = []; this.tweens = []; this.rolling = false; this.highlightIds = new Set(); this.hintIds = new Set();
    this.time = 0;
    this._lights(); this._table(); this._physics();
    this.textures = {}; this.emissive = {};
    for (const s of ['axe', 'spark', 'shield', 'moon']) { this.textures[s] = faceCanvas(s, false); this.emissive[s] = faceCanvas(s, true); }
    this.geo = new RoundedBoxGeometry(1, 1, 1, 4, 0.14);
    this.raycaster = new THREE.Raycaster();
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this._loop = this._loop.bind(this); this.last = performance.now();
    requestAnimationFrame(this._loop);
  }

  _lights() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0x7f9cc9, 0x1a0f08, 0.75));
    const moon = new THREE.DirectionalLight(0xbfd4ff, 1.0); moon.position.set(-6, 14, -4);
    moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024);
    Object.assign(moon.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
    moon.shadow.radius = 4; moon.shadow.bias = -0.0008; s.add(moon);
    this.fire = new THREE.PointLight(0xff8a3a, 45, 26, 1.6); this.fire.position.set(5, 5, 4); this.fire.castShadow = false; s.add(this.fire);
    const rim = new THREE.PointLight(0xffb070, 18, 18, 1.8); rim.position.set(-4, 3, 7); s.add(rim);
  }

  _table() {
    const loader = new THREE.TextureLoader();
    const stone = loader.load('/art/stone.webp'); stone.colorSpace = THREE.SRGBColorSpace; stone.anisotropy = 8;
    const side = loader.load('/art/stone.webp'); side.colorSpace = THREE.SRGBColorSpace; side.wrapS = side.wrapT = THREE.RepeatWrapping; side.repeat.set(6, 0.4);
    const sideM = new THREE.MeshStandardMaterial({ map: side, color: 0x8c8a86, roughness: 0.95 });
    const topM = new THREE.MeshStandardMaterial({ map: stone, roughness: 0.9, color: 0xd8d2c8 });
    const mill = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.03, 1.0, 72, 1), [sideM, topM, sideM]);
    mill.position.y = -0.5; mill.receiveShadow = true; this.scene.add(mill); this.mill = mill;
    // ground shadow blob
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 10, 64, 64, 64); grd.addColorStop(0, 'rgba(0,0,0,.85)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(R * 3.4, R * 3.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = -1.0; this.scene.add(blob);
    // mill ring meter
    this.ringBase = new THREE.Mesh(new THREE.TorusGeometry(R + 0.12, 0.07, 8, 120), new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.6, metalness: 0.4 }));
    this.ringBase.rotation.x = Math.PI / 2; this.ringBase.position.y = -0.02; this.scene.add(this.ringBase);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.95 });
    this.ring = null; this.setMill(0, 8);
    // plank with slots
    const wood = woodTexture();
    const plank = new THREE.Mesh(new RoundedBoxGeometry(9.2, 0.5, 1.75, 3, 0.12), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.85 }));
    plank.position.set(0, -0.62, SLOT_Z); plank.receiveShadow = true; this.scene.add(plank); this.plank = plank;
    this.slotMeshes = [];
  }

  _buildSlots(n) {
    this.slotMeshes.forEach(m => this.scene.remove(m)); this.slotMeshes = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(1.14, 0.06, 1.14, 2, 0.08), new THREE.MeshStandardMaterial({ color: 0x0e0805, roughness: 1 }));
      m.position.set(this.slotX(i, n), -0.36, SLOT_Z); m.receiveShadow = true; this.scene.add(m); this.slotMeshes.push(m);
    }
    this.plank.scale.x = Math.max(1, (n * SLOT_GAP + 0.6) / 9.2 * 1.0);
  }
  slotX(i, n) { return (i - (n - 1) / 2) * SLOT_GAP; }

  setMill(v, max) {
    if (this.ring) { this.scene.remove(this.ring); this.ring.geometry.dispose(); }
    if (v <= 0) { this.ring = null; return; }
    const arc = Math.PI * 2 * Math.min(1, v / max);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.12, 0.1, 8, 120, arc), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2; this.ring.rotation.z = Math.PI / 2; this.ring.position.y = 0.0;
    this.ringMat.color.set(v >= max ? 0xffe27a : 0xff8a30);
    this.scene.add(this.ring);
  }

  _physics() {
    const w = this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -42, 0) });
    w.allowSleep = true;
    w.defaultContactMaterial.friction = 0.32; w.defaultContactMaterial.restitution = 0.32;
    const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); w.addBody(ground);
    const N = 28, rr = R - 0.15;
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2;
      const b = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(0.3, 4, (Math.PI * rr / N) + 0.15)) });
      b.position.set(Math.cos(a) * (rr + 0.3), 4, Math.sin(a) * (rr + 0.3));
      b.quaternion.setFromEuler(0, -a, 0); w.addBody(b);
    }
    const lid = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    lid.quaternion.setFromEuler(Math.PI / 2, 0, 0); lid.position.set(0, 9, 0); w.addBody(lid);
  }

  setCount(n) {
    for (const d of this.dice) { this.scene.remove(d.mesh); this.world.removeBody(d.body); }
    this.dice = [];
    for (let i = 0; i < n; i++) {
      const mats = FACES.map(s => new THREE.MeshStandardMaterial({ map: this.textures[s], emissiveMap: this.emissive[s], emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.55, roughness: 0.45, metalness: 0.05 }));
      const mesh = new THREE.Mesh(this.geo, mats); mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.userData.id = i; mesh.visible = false; this.scene.add(mesh);
      const body = new CANNON.Body({ mass: 1, shape: new CANNON.Box(new CANNON.Vec3(0.5, 0.5, 0.5)), linearDamping: 0.12, angularDamping: 0.12, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.25 });
      body.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 2.5 && this.rolling) this.onClack(Math.min(1, v / 14)); });
      this.dice.push({ id: i, mesh, body, mats, inWorld: false, state: 'hidden', value: null, slot: -1 });
    }
    this._buildSlots(n);
    this.fit();
  }

  hideAll() { for (const d of this.dice) { this._out(d); d.mesh.visible = false; d.state = 'hidden'; d.slot = -1; d.mesh.scale.setScalar(1); } }
  _in(d) { if (!d.inWorld) { this.world.addBody(d.body); d.inWorld = true; } }
  _out(d) { if (d.inWorld) { this.world.removeBody(d.body); d.inWorld = false; } }

  // Throw given dice ids. Resolves with {id: value}
  roll(ids) {
    return new Promise(resolve => {
      this.rolling = true; this.rollStart = this.time; this.rollIds = ids; this.rollResolve = resolve;
      const side = Math.random() < 0.5 ? -1 : 1;
      ids.forEach((id, k) => {
        const d = this.dice[id]; this._in(d); d.state = 'tray'; d.slot = -1; d.mesh.visible = true; d.mesh.scale.setScalar(1);
        const b = d.body; b.wakeUp();
        b.position.set(side * (1.6 + Math.random() * 0.6) + (k - ids.length / 2) * 0.3, 2.6 + k * 0.6, 1.6 + Math.random() * 0.7);
        b.quaternion.setFromEuler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
        b.velocity.set(-side * (8 + Math.random() * 6), -2 - Math.random() * 3, -10 - Math.random() * 6);
        b.angularVelocity.set((Math.random() - .5) * 30, (Math.random() - .5) * 30, (Math.random() - .5) * 30);
      });
    });
  }

  _readValue(d) {
    const q = d.mesh.quaternion; let best = 0, by = -2;
    AXES.forEach((a, i) => { const y = a.clone().applyQuaternion(q).y; if (y > by) { by = y; best = i; } });
    return FACES[best];
  }

  _settleCheck() {
    if (!this.rolling) return;
    const ids = this.rollIds;
    const el = this.time - this.rollStart;
    const still = ids.every(id => { const b = this.dice[id].body; return b.sleepState === CANNON.Body.SLEEPING || (b.velocity.length() < 0.08 && b.angularVelocity.length() < 0.12); });
    if ((still && el > 0.6) || el > 4.5) {
      // fix tilted dice: snap to nearest face up
      const res = {};
      for (const id of ids) {
        const d = this.dice[id];
        const v = this._readValue(d);
        const up = AXES[this._faceIndex(d)];
        const cur = up.clone().applyQuaternion(d.mesh.quaternion);
        if (cur.y < 0.97) {
          const fixQ = new THREE.Quaternion().setFromUnitVectors(cur, new THREE.Vector3(0, 1, 0));
          const target = fixQ.multiply(d.mesh.quaternion.clone());
          const p = d.mesh.position.clone(); p.y = 0.5;
          this._out(d);
          this.tween(d.mesh, p, target, 0.25, () => { d.body.position.copy(d.mesh.position); d.body.quaternion.copy(d.mesh.quaternion); this._in(d); d.body.velocity.setZero(); d.body.angularVelocity.setZero(); });
        }
        d.value = v; res[id] = v;
      }
      this.rolling = false;
      const r = this.rollResolve; this.rollResolve = null; r && r(res);
    }
  }
  _faceIndex(d) {
    const q = d.mesh.quaternion; let best = 0, by = -2;
    AXES.forEach((a, i) => { const y = a.clone().applyQuaternion(q).y; if (y > by) { by = y; best = i; } });
    return best;
  }

  // keep die into slot
  keep(id, slot, n) {
    const d = this.dice[id]; this._out(d); d.state = 'kept'; d.slot = slot;
    const fi = this._faceIndex(d);
    const q = new THREE.Quaternion().setFromUnitVectors(AXES[fi], new THREE.Vector3(0, 1, 0));
    const p = new THREE.Vector3(this.slotX(slot, n), 0.14, SLOT_Z);
    this.tween(d.mesh, p, q, 0.32, null, 1.4);
  }
  // return die to tray
  unkeep(id) {
    const d = this.dice[id]; d.state = 'tray'; d.slot = -1;
    const fi = this._faceIndex(d);
    let p;
    for (let tries = 0; tries < 30; tries++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * (R - 1.4);
      p = new THREE.Vector3(Math.cos(a) * r, 0.5, Math.sin(a) * r);
      if (this.dice.every(o => o === d || o.state !== 'tray' || o.mesh.position.distanceTo(p) > 1.3)) break;
    }
    const q = new THREE.Quaternion().setFromUnitVectors(AXES[fi], new THREE.Vector3(0, 1, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.28));
    this.tween(d.mesh, p, q, 0.32, () => { d.body.position.copy(d.mesh.position); d.body.quaternion.copy(d.mesh.quaternion); d.body.velocity.setZero(); d.body.angularVelocity.setZero(); this._in(d); }, 1.4);
  }
  relayoutSlots(order, n) { order.forEach((id, i) => { const d = this.dice[id]; if (d.slot !== i) { d.slot = i; this.tween(d.mesh, new THREE.Vector3(this.slotX(i, n), 0.14, SLOT_Z), d.mesh.quaternion.clone(), 0.22); } }); }

  // spend dice: fly upwards and vanish. returns screen positions
  spend(ids) {
    const pts = ids.map(id => this.screenPos(id));
    ids.forEach((id, k) => {
      const d = this.dice[id]; this._out(d); d.state = 'used';
      const p = d.mesh.position.clone(); p.y += 2.5; p.z -= 1.5;
      setTimeout(() => this.tween(d.mesh, p, d.mesh.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2, 0.8, 0))), 0.35, () => { d.mesh.visible = false; }, 0, 0.01), k * 60);
    });
    return pts;
  }

  snapshot() { return this.dice.map(d => ({ state: d.state, slot: d.slot, value: d.value, p: d.mesh.position.clone(), q: d.mesh.quaternion.clone(), vis: d.mesh.visible })); }
  restore(snap) {
    snap.forEach((s, i) => {
      const d = this.dice[i]; this._out(d);
      Object.assign(d, { state: s.state, slot: s.slot, value: s.value }); d.mesh.visible = s.vis; d.mesh.scale.setScalar(1);
      this.tween(d.mesh, s.p, s.q, 0.35, () => { if (s.state === 'tray') { d.body.position.copy(s.p); d.body.quaternion.copy(s.q); d.body.velocity.setZero(); d.body.angularVelocity.setZero(); this._in(d); } });
    });
  }

  setHighlight(ids) { this.highlightIds = new Set(ids); }
  setHint(ids) { this.hintIds = new Set(ids); }

  tween(obj, pos, quat, dur, done, arc = 0, scaleTo = null) {
    this.tweens = this.tweens.filter(t => t.obj !== obj);
    this.tweens.push({ obj, p0: obj.position.clone(), p1: pos.clone(), q0: obj.quaternion.clone(), q1: quat.clone(), s0: obj.scale.x, s1: scaleTo ?? obj.scale.x, t: 0, dur, done, arc });
  }

  pick(clientX, clientY) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(v, this.camera);
    const hits = this.raycaster.intersectObjects(this.dice.filter(d => d.mesh.visible && d.state !== 'used').map(d => d.mesh));
    if (hits.length) return hits[0].object.userData.id;
    // forgiving pick: nearest die within 34px
    let best = null, bd = 34;
    for (const d of this.dice) {
      if (!d.mesh.visible || d.state === 'used') continue;
      const s = this.screenPos(d.id), dd = Math.hypot(s.x - clientX, s.y - clientY);
      if (dd < bd) { bd = dd; best = d.id; }
    }
    return best;
  }

  screenPos(id) {
    const d = this.dice[id]; const v = d.mesh.position.clone().project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = w + 'px'; this.renderer.domElement.style.height = h + 'px';
    this.camera.aspect = w / h; this.fit();
  }

  fit() {
    const cam = this.camera; cam.updateProjectionMatrix();
    const n = Math.max(5, this.dice.length);
    const half = Math.max(R + 0.3, (n * SLOT_GAP) / 2 + 0.4);
    const pts = [[-half, 0, -R - 0.3], [half, 0, -R - 0.3], [-half, 0, SLOT_Z + 0.9], [half, 0, SLOT_Z + 0.9], [0, 1.8, -R], [-R, 0, 0], [R, 0, 0]].map(p => new THREE.Vector3(...p));
    const target = new THREE.Vector3(0, 0, 0.9);
    const dir = new THREE.Vector3(0, 1.45, 1).normalize();
    let lo = 5, hi = 80;
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) / 2;
      cam.position.copy(target).addScaledVector(dir, mid); cam.lookAt(target); cam.updateMatrixWorld();
      const ok = pts.every(p => { const v = p.clone().project(cam); return Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.94; });
      if (ok) hi = mid; else lo = mid;
    }
    cam.position.copy(target).addScaledVector(dir, hi); cam.lookAt(target);
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.time += dt;
    if (document.hidden) return;
    this.world.step(1 / 90, dt, 5);
    for (const d of this.dice) {
      if (d.inWorld && !this.tweens.some(t => t.obj === d.mesh)) { d.mesh.position.copy(d.body.position); d.mesh.quaternion.copy(d.body.quaternion); }
    }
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
      const ei = hl ? 1.2 + pulse * 0.9 : hint ? 0.9 + pulse * 0.5 : 0.5;
      for (const m of d.mats) { m.emissiveIntensity = ei; m.color.setScalar(hl ? 1.12 : 1); }
    }
    this.fire.intensity = 42 + Math.sin(this.time * 7.3) * 6 + Math.sin(this.time * 13.1) * 4;
    if (this.ring) this.ringMat.opacity = 0.75 + 0.25 * Math.sin(this.time * 3);
    this.renderer.render(this.scene, this.camera);
  }
}
