// Living background: the painted map rendered through a WebGL shader.
// A hand-made mask tells the shader where water flows, where trees sway and where torches flicker;
// drifting fog, gate glow and chapel glow are procedural on top.
import { AMBIENT, MAP } from './data.js';

const VS = `attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;
const FS = `precision mediump float;
varying vec2 v; uniform sampler2D uMap, uMask; uniform float uT; uniform vec2 uGate, uChapel; uniform float uBoss; uniform float uTheme; uniform vec4 uGrade; uniform vec2 uSB;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
void main(){
  vec4 m = texture2D(uMask, v);
  vec2 uv = v;
  // trees sway (stronger towards the crown)
  uv.x += sin(uT*1.3 + v.y*38. + v.x*9.) * .0032 * m.g;
  uv.y += cos(uT*1.1 + v.x*30.) * .0012 * m.g;
  // water: falling ripple distortion
  uv.x += sin(v.y*260. - uT*9.) * .0009 * m.r;
  // pool ripples
  vec2 pd = (v - vec2(.234,.931)) / vec2(.16,.05);
  float pool = smoothstep(1., .6, length(pd));
  uv += vec2(sin(v.y*400. + uT*2.), cos(v.x*300. - uT*1.7)) * .0011 * pool;
  vec3 c = texture2D(uMap, uv).rgb;
  float lum = dot(c, vec3(.299,.587,.114));
  // calmer backdrop so the units read clearly
  c *= .97;
  vec3 waterC = vec3(.75,.85,.95), fogC = vec3(.8,.86,.92);
  if (uTheme > .5 && uTheme < 1.5) { waterC = vec3(.85,.95,1.); fogC = vec3(.9,.94,1.); }
  else if (uTheme > 1.5) { waterC = vec3(1.,.5,.15); fogC = vec3(.34,.17,.12); }
  // waterfall streaks + foam
  float st = n(vec2(v.x*220., v.y*26. - uT*5.5)) * n(vec2(v.x*90., v.y*12. - uT*3.));
  c += m.r * (st*.55 + .05) * waterC;
  c += pool * pow(n(vec2(v.x*80. + uT*.6, v.y*160. - uT*.4)), 3.) * .35 * waterC;
  // torches flicker
  float fl = .7 + .3*n(vec2(uT*2., v.x*40. + v.y*13.));
  c += m.b * fl * vec3(1., .5, .16) * .55;
  c *= 1. + m.b * (fl-.55) * .25;
  // demonic gate pulse
  float gd = length((v - uGate) * vec2(1., 1.5));
  c += vec3(1., .18, .06) * smoothstep(.16, 0., gd) * (.2 + .06*sin(uT*1.2) + uBoss*.2);
  // chapel glow
  float cd = length((v - uChapel) * vec2(1., 1.5));
  c += vec3(.2, 1., .45) * smoothstep(.09, 0., cd) * (.10 + .07*sin(uT*1.7 + 1.));
  // drifting fog: two layers, thicker at the bottom and at the sides
  float f1 = fbm(vec2(v.x*3. + uT*.025, v.y*5. + uT*.01));
  float f2 = fbm(vec2(v.x*5. - uT*.04, v.y*7. - uT*.015) + 7.3);
  float side = smoothstep(.25, 0., v.x) + smoothstep(.75, 1., v.x);
  float fogA = smoothstep(.45, .85, f1*.6 + f2*.5) * (.20 + .30*smoothstep(.65, 1., v.y) + .25*side);
  c = mix(c, fogC, fogA*.32);
  // chapter colour grade
  float lg = dot(c, vec3(.299,.587,.114)); c = mix(vec3(lg), c, uSB.x); vec3 tg = mix(vec3(1.), uGrade.rgb, uGrade.a * 1.6); c *= tg / max(max(tg.r, tg.g), tg.b) * uSB.y; c = (c - .5) * (1. + uGrade.a * .25) + .5;
  // vignette
  float vg = smoothstep(1.15, .45, length((v-.5)*vec2(1.2,1.)));
  c *= mix(.8, 1., vg);
  gl_FragColor = vec4(c, 1.);
}`;

function paintMask() {
  const S = 0.5, c = document.createElement('canvas'); c.width = MAP.w * S; c.height = MAP.h * S;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'lighter';
  const blob = (x, y, rx, ry, col) => {
    g.save(); g.translate(x * S, y * S); g.scale(1, ry / rx);
    const r = g.createRadialGradient(0, 0, 0, 0, 0, rx * S);
    r.addColorStop(0, col); r.addColorStop(.6, col); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.beginPath(); g.arc(0, 0, rx * S, 0, 6.283); g.fill(); g.restore();
  };
  for (const [x, y, rx, ry] of AMBIENT.water) blob(x, y, rx, ry, 'rgb(255,0,0)');
  for (const [x, y, rx, ry] of AMBIENT.trees) blob(x, y, rx, ry, 'rgb(0,255,0)');
  for (const [x, y] of AMBIENT.torches) blob(x, y, 26, 30, 'rgb(0,0,255)');
  return c;
}

export class Background {
  constructor(canvas) {
    this.c = canvas;
    const gl = this.gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
    this.ok = !!gl; this.boss = 0; this.theme = 0;
    if (!gl) return;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; };
    const pr = this.pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {}; for (const k of ['uMap', 'uMask', 'uT', 'uGate', 'uChapel', 'uBoss', 'uTheme', 'uGrade', 'uSB']) this.u[k] = gl.getUniformLocation(pr, k);
    gl.uniform1i(this.u.uMap, 0); gl.uniform1i(this.u.uMask, 1);
    gl.uniform2f(this.u.uGate, AMBIENT.gate[0] / MAP.w, AMBIENT.gate[1] / MAP.h);
    gl.uniform2f(this.u.uChapel, AMBIENT.chapel[0] / MAP.w, AMBIENT.chapel[1] / MAP.h);
    this.tex(1, paintMask());
  }
  tex(unit, src) {
    const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  // upload the map at exactly the canvas resolution so it is sampled 1:1 (no blur, no shimmer)
  setImage(img) { this.img = img; this.upload(); }
  upload() {
    if (!this.ok || !this.img || !this.c.width) return;
    const w = this.c.width, h = this.c.height, img = this.img;
    let src = img;
    if (img.width > w * 1.05) {
      // step-down resampling for a sharp downscale
      let cw = img.width, ch = img.height, cur = img;
      while (cw / 2 > w) { const c = document.createElement('canvas'); cw = Math.round(cw / 2); ch = Math.round(ch / 2); c.width = cw; c.height = ch; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, cw, ch); cur = c; }
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, w, h); src = c;
    }
    this.tex(0, src); this.ready = true;
  }
  resize(w, h) {
    if (this.c.width === w && this.c.height === h) return;
    this.c.width = w; this.c.height = h; if (this.ok) this.gl.viewport(0, 0, w, h);
    clearTimeout(this._t); this._t = setTimeout(() => this.upload(), 60);
  }
  draw(t) {
    if (!this.ok || !this.ready) return;
    const gl = this.gl; gl.uniform1f(this.u.uT, t); gl.uniform1f(this.u.uBoss, this.boss); gl.uniform1f(this.u.uTheme, this.theme); const G = this.grade || [1, 1, 1, 0, 1, 1]; gl.uniform4f(this.u.uGrade, G[0], G[1], G[2], G[3]); gl.uniform2f(this.u.uSB, G[4], G[5]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
