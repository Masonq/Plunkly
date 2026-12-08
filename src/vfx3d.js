// 3D VFX on the dice table: three.quarks particles + pmndrs postprocessing (bloom, chromatic aberration)
import * as THREE from 'three';
import { BatchedRenderer, ParticleSystem, RenderMode } from 'three.quarks';
import { ConstantValue, IntervalValue, ConstantColor, Vector4, Vector3, Gradient, ColorOverLife, SizeOverLife, PiecewiseBezier, Bezier, ApplyForce, HemisphereEmitter, SphereEmitter, ConeEmitter } from 'quarks.core';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ChromaticAberrationEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, BlendFunction } from 'postprocessing';

function softTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function streakTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 16; const g = c.getContext('2d');
  const r = g.createLinearGradient(0, 0, 64, 0); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(.7, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.beginPath(); g.ellipse(32, 8, 32, 5, 0, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const v3 = (r, g, b) => new Vector3(r, g, b);

export class TableVFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.batch = new BatchedRenderer(); scene.add(this.batch);
    const soft = softTex(), streak = streakTex();
    this.matAdd = new THREE.MeshBasicMaterial({ map: soft, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    this.matDust = new THREE.MeshBasicMaterial({ map: soft, blending: THREE.NormalBlending, transparent: true, depthWrite: false });
    this.matStreak = new THREE.MeshBasicMaterial({ map: streak, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    // postprocessing
    this.ok = false;
    try {
      renderer.toneMapping = THREE.NoToneMapping;
      this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, alpha: true });
      this.composer.addPass(new RenderPass(scene, camera));
      this.bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.62, luminanceSmoothing: 0.25, intensity: 1.25, radius: 0.7 });
      this.chroma = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0, 0), radialModulation: true, modulationOffset: 0.2 });
      this.tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
      this.composer.addPass(new EffectPass(camera, this.bloom, this.tone));
      this.composer.addPass(new EffectPass(camera, this.chroma));
      this.ok = true;
    } catch (e) { console.warn('postprocessing off', e); renderer.toneMapping = THREE.ACESFilmicToneMapping; }
    this.kick = 0;
  }
  setSize(w, h) { if (this.ok) this.composer.setSize(w, h, false); }
  // a short lens punch: chromatic split + bloom swell
  impact(strength = 1) { this.kick = Math.max(this.kick, strength); }
  _sys(o) {
    const ps = new ParticleSystem(Object.assign({ duration: 0.2, looping: false, worldSpace: true, autoDestroy: true, maxParticle: 120, emissionOverTime: new ConstantValue(0), renderMode: RenderMode.BillBoard, renderOrder: 3 }, o));
    return ps;
  }
  _fire(ps, pos, behaviors) {
    behaviors.forEach(b => ps.addBehavior(b));
    ps.emitter.position.copy(pos); this.scene.add(ps.emitter); this.batch.addSystem(ps);
  }
  // die hits the felt: puff of sand + a few sparks
  land(pos, k = 1) {
    const n = Math.round(6 + 10 * k);
    const dust = this._sys({ startLife: new IntervalValue(0.5, 0.9), startSpeed: new IntervalValue(0.6, 1.8), startSize: new IntervalValue(0.18, 0.38),
      startColor: new ConstantColor(new Vector4(0.85, 0.72, 0.5, 0.55)), shape: new HemisphereEmitter({ radius: 0.25 }), material: this.matDust,
      emissionBursts: [{ time: 0, count: new ConstantValue(n), cycle: 1, interval: 0.01, probability: 1 }] });
    this._fire(dust, new THREE.Vector3(pos.x, 0.05, pos.z), [new SizeOverLife(new PiecewiseBezier([[new Bezier(0.6, 1.2, 1.5, 1.7), 0]])), new ColorOverLife(new Gradient([[v3(1, .9, .7), 0], [v3(.8, .65, .45), 1]], [[0.6, 0], [0, 1]])), new ApplyForce(new Vector3(0, -1, 0), new ConstantValue(1.2))]);
    if (k > 0.45) {
      const sp = this._sys({ startLife: new IntervalValue(0.25, 0.5), startSpeed: new IntervalValue(3, 6), startSize: new IntervalValue(0.05, 0.1),
        startColor: new ConstantColor(new Vector4(1, 0.8, 0.4, 1)), shape: new HemisphereEmitter({ radius: 0.1 }), material: this.matAdd,
        emissionBursts: [{ time: 0, count: new ConstantValue(Math.round(6 * k)), cycle: 1, interval: 0.01, probability: 1 }] });
      this._fire(sp, new THREE.Vector3(pos.x, 0.1, pos.z), [new ApplyForce(new Vector3(0, -1, 0), new ConstantValue(14)), new ColorOverLife(new Gradient([[v3(1, 1, .8), 0], [v3(1, .45, .1), 1]], [[1, 0], [0, 1]]))]);
    }
  }
  // golden column rising from a die (kept / counted / perfect roll)
  glow(pos, color = [1, 0.8, 0.35], big = false) {
    const ps = this._sys({ duration: 0.35, startLife: new IntervalValue(0.5, 1.0), startSpeed: new IntervalValue(0.8, 2.4), startSize: new IntervalValue(big ? 0.12 : 0.07, big ? 0.24 : 0.14),
      startColor: new ConstantColor(new Vector4(color[0], color[1], color[2], 1)), shape: new ConeEmitter({ radius: 0.35, angle: 0.25 }), material: this.matAdd,
      emissionOverTime: new ConstantValue(big ? 90 : 40) });
    ps.emitter.rotation.x = -Math.PI / 2;
    this._fire(ps, new THREE.Vector3(pos.x, pos.y + 0.2, pos.z), [new SizeOverLife(new PiecewiseBezier([[new Bezier(1, 0.9, 0.5, 0), 0]])), new ColorOverLife(new Gradient([[v3(1, 1, 1), 0], [v3(...color), 0.4], [v3(...color), 1]], [[1, 0], [0, 1]]))]);
  }
  // radial spark burst (crit / perfect)
  burst(pos, color = [1, 0.75, 0.3], n = 40) {
    const ps = this._sys({ startLife: new IntervalValue(0.35, 0.7), startSpeed: new IntervalValue(4, 9), startSize: new IntervalValue(0.08, 0.16),
      startColor: new ConstantColor(new Vector4(color[0], color[1], color[2], 1)), shape: new SphereEmitter({ radius: 0.2 }), material: this.matStreak,
      renderMode: RenderMode.StretchedBillBoard, speedFactor: 0.06,
      emissionBursts: [{ time: 0, count: new ConstantValue(n), cycle: 1, interval: 0.01, probability: 1 }] });
    this._fire(ps, pos, [new ApplyForce(new Vector3(0, -1, 0), new ConstantValue(6)), new ColorOverLife(new Gradient([[v3(1, 1, .9), 0], [v3(...color), 1]], [[1, 0], [0, 1]]))]);
  }
  render(dt) {
    this.batch.update(dt);
    if (!this.ok) { this.renderer.render(this.scene, this.camera); return; }
    this.kick = Math.max(0, this.kick - dt * 3.2);
    const k = this.kick * this.kick;
    this.chroma.offset.set(0.006 * k, 0.004 * k);
    this.bloom.intensity = 1.25 + 2.2 * k;
    this.composer.render(dt);
  }
}
