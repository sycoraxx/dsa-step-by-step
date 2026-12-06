// fx3d.js: synthwave 3D effects for "DSA Step by Step" (three.js r180, self-hosted).
// Contract: FX_CONTRACT.md (v3). ONE WebGL context on one fixed, full-viewport canvas that stays
// invisible (opacity 0) except during celebrations. Each view (world / duck / crystals / wardrobe)
// renders into the top-left corner of that canvas at its own resolution (world ≤ 1.5×, small views
// ≤ 2× CSS px) and is copied straight away into a 2D "screen" canvas inside its DOM anchor
// (z-index -1, isolated stacking context): above the anchor's background, below its text, never
// covered by other cards. No network, no dependencies beyond three.
import * as THREE from './vendor/three/three.module.min.js';

// ---------------------------------------------------------------- palette & helpers
const PHASE_COLORS = ['#5fe3ff', '#ff5fc8', '#ffa45c', '#8f7cff', '#ffd86b', '#5ef2c2', '#ff5c8a'];
const THEMES = {
  sunset:   { line: '#ff5fc8', line2: '#ffa45c', fill: '#140b20', haze: '#2b1239', sky: '#0e0a14',
              sunTop: '#ffd86b', sunBot: '#ff4fb8', glow: '#ff5fc8', mtn: '#ff5fc8', pulse: '#5fe3ff' },
  midnight: { line: '#5fe3ff', line2: '#8f7cff', fill: '#0c0c1f', haze: '#15143a', sky: '#0a0914',
              sunTop: '#c4f8ff', sunBot: '#8f7cff', glow: '#5fe3ff', mtn: '#8f7cff', pulse: '#ff5fc8' },
};
const GOLD = { sunTop: '#fff3c4', sunBot: '#ffb03b', glow: '#ffd86b' };
const COSMETICS = ['sunglasses', 'headphones', 'hoodie', 'visor', 'crown', 'party-hat', 'scarf', 'cape', 'pixel-shades'];
const MOODS = ['idle', 'happy', 'sleepy', 'dance', 'think', 'wave'];

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const easeOutBack = t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const C = h => new THREE.Color(h);
const damp = (dt, k) => 1 - Math.exp(-dt * k);
// Damped spring (semi-implicit Euler, sub-stepped so it's stable at low frame rates).
const spring = (s, target, dt, k = 140, c = 13) => {
  const n = dt > 0.017 ? Math.ceil(dt / 0.017) : 1, h = dt / n;
  for (let i = 0; i < n; i++) { s.v += (-k * (s.x - target) - c * s.v) * h; s.x += s.v * h; }
  return s.x;
};
const S = (x = 0) => ({ x, v: 0 });
const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.25, ...o });
const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };

function canvasTexture(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTexture = () => canvasTexture(128, (g, s) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.55)');
  gr.addColorStop(0.5, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
});
const shadowTexture = () => canvasTexture(128, (g, s) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(4,2,8,.75)'); gr.addColorStop(0.45, 'rgba(4,2,8,.35)'); gr.addColorStop(1, 'rgba(4,2,8,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
});
const zTexture = () => canvasTexture(64, (g, s) => {
  g.font = 'bold 46px "JetBrains Mono", ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = '#ff5fc8'; g.shadowBlur = 10; g.fillStyle = '#e9e2f5'; g.fillText('Z', s / 2, s / 2 + 2);
});
const stripeTexture = () => canvasTexture(128, (g, s) => {
  const cols = ['#ff5fc8', '#5fe3ff', '#ffd86b'];
  g.fillStyle = cols[0]; g.fillRect(0, 0, s, s);
  for (let i = -s, k = 0; i < s * 2; i += 22, k++) { g.fillStyle = cols[k % 3]; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 22, 0); g.lineTo(i + 22 - s, s); g.lineTo(i - s, s); g.fill(); }
});

function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) { for (const k in m) { const v = m[k]; if (v && v.isTexture && !v.userData.shared) v.dispose(); } m.dispose(); }
  });
}
// computeVertexNormals leaves hard seams where a sphere's UV seam / poles duplicate vertices.
// Average normals of coincident vertices so deformed spheres stay perfectly smooth.
function smoothNormals(geo) {
  geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal, map = new Map();
  const key = i => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); (map.get(k) || map.set(k, []).get(k)).push(i); }
  const v = new THREE.Vector3();
  for (const ids of map.values()) {
    if (ids.length < 2) continue; v.set(0, 0, 0);
    for (const i of ids) v.x += n.getX(i), v.y += n.getY(i), v.z += n.getZ(i);
    v.normalize(); for (const i of ids) n.setXYZ(i, v.x, v.y, v.z);
  }
  n.needsUpdate = true; return geo;
}
function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
// Soft neon environment: a dusky dome with a warm key softbox, pink and cyan rim panels and a warm
// floor bounce. Pre-filtered once (PMREM) and shared by every PBR view, so the duck, gems and gold
// pick up on-brand reflections.
function makeEnvironment(renderer) {
  const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vP; void main(){ float y = vP.y;
      vec3 top = vec3(0.07, 0.05, 0.12), hor = vec3(0.26, 0.11, 0.28), bot = vec3(0.03, 0.02, 0.05);
      vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.55)) : mix(hor, bot, pow(-y, 0.45)); gl_FragColor = vec4(c, 1.0); }`,
  })));
  const panel = (w, h, col, k, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(6, 4, '#fff1dc', 7, 3, 6, 5); panel(3, 7, '#ff5fc8', 5, -7, 2, -3); panel(3, 7, '#5fe3ff', 4.5, 7, 1, -4);
  panel(12, 2.5, '#ffa45c', 1.3, 0, -3.5, 6); panel(4, 2, '#ffffff', 2.2, -4, 5, 4);
  const tex = pm.fromScene(s, 0.035).texture; tex.userData.shared = true;
  pm.dispose(); disposeTree(s); return tex;
}

// Neon edges as real geometry (WebGL lines are 1 px): instanced 10-sided tubes per edge plus a
// sphere at every corner so joints are round and seamless, and a soft additive halo pass.
function neonEdges(geo, color, r = 0.035, halo = true) {
  const edges = new THREE.EdgesGeometry(geo, 1), p = edges.attributes.position, n = p.count / 2;
  const g = new THREE.Group(), cyl = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), sph = new THREE.SphereGeometry(1, 12, 8);
  const corners = []; const seen = new Set();
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!seen.has(k)) { seen.add(k); corners.push(new THREE.Vector3().fromBufferAttribute(p, i)); } }
  const make = (rad, mat) => {
    const grp = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(), sc = new THREE.Vector3(), d = new THREE.Vector3();
    const tubes = new THREE.InstancedMesh(cyl, mat, n);
    for (let i = 0; i < n; i++) {
      a.fromBufferAttribute(p, i * 2); b.fromBufferAttribute(p, i * 2 + 1); d.subVectors(b, a); const len = d.length();
      q.setFromUnitVectors(up, d.normalize()); mid.addVectors(a, b).multiplyScalar(0.5); sc.set(rad, len, rad);
      tubes.setMatrixAt(i, m.compose(mid, q, sc));
    }
    const joints = new THREE.InstancedMesh(sph, mat, corners.length); q.identity(); sc.setScalar(rad);
    corners.forEach((c, i) => joints.setMatrixAt(i, m.compose(c, q, sc)));
    grp.add(tubes, joints); return grp;
  };
  g.add(make(r, basic(color)));
  if (halo) g.add(make(r * 2.8, basic(color, { ...additive, opacity: 0.18 })));
  edges.dispose(); return g;
}

// Soft additive particles: per-particle size, colour and twinkle; size attenuates with depth.
function burst(n, origin, colors, dir, { size = 0.16, gravity = 6, drag = 0.9 } = {}) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n), vel = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    pos.set([origin.x, origin.y, origin.z], i * 3); dir(v, i); vel.set([v.x, v.y, v.z], i * 3);
    const c = C(colors[i % colors.length]); col.set([c.r, c.g, c.b], i * 3);
    sz[i] = size * (0.5 + Math.random()); ph[i] = Math.random() * 6.283;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1)); geo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uAlpha: { value: 1 }, uProj: { value: 600 }, uTime: { value: 0 } }, ...additive, vertexColors: true,
    vertexShader: `attribute float aSize; attribute float aPhase; uniform float uProj; uniform float uTime; varying vec3 vC; varying float vT;
      void main(){ vC = color; vT = 0.65 + 0.35 * sin(uTime * 14.0 + aPhase * 9.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(aSize * uProj / -mv.z, 1.0, 64.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uAlpha; varying vec3 vC; varying float vT;
      void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.2); float core = smoothstep(0.35, 0.0, r);
        vec3 c = (vC * a + vec3(core * 0.6) * max(vC.r, max(vC.g, vC.b))) * uAlpha * vT; gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0)); }`,
  });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false; let t = 0;
  return { points, mat, step(dt, alpha, proj) {
    t += dt; const dk = 1 - drag * dt;
    for (let i = 0; i < n; i++) { const j = i * 3; vel[j + 1] -= gravity * dt; vel[j] *= dk; vel[j + 1] *= dk; vel[j + 2] *= dk; pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt; }
    geo.attributes.position.needsUpdate = true; mat.uniforms.uAlpha.value = alpha; mat.uniforms.uTime.value = t; if (proj) mat.uniforms.uProj.value = proj;
  } };
}
const randDir = (min, max) => (v) => v.randomDirection().multiplyScalar(lerp(min, max, Math.random()));

const VS_UV = `varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// ---------------------------------------------------------------- view: synthwave world
function buildWorld(ws) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 2, 0.1, 420); camera.rotation.order = 'YXZ';
  const th = THEMES.sunset;
  const U = {
    line: { value: C(th.line) }, line2: { value: C(th.line2) }, fill: { value: C(th.fill) }, haze: { value: C(th.haze) },
    sky: { value: C(th.sky) }, sunTop: { value: C(th.sunTop) }, sunBot: { value: C(th.sunBot) }, glowC: { value: C(th.glow) },
    mtn: { value: C(th.mtn) }, pulseC: { value: C(th.pulse) }, uOffset: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1 },
    uPulseZ: { value: -300 }, uPulseA: { value: 0 }, uScale: { value: 1 },
  };

  // Sky: vertical gradient with a warm haze band at the horizon.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(900, 300), new THREE.ShaderMaterial({
    uniforms: { haze: U.haze, sky: U.sky, glowC: U.glowC }, depthWrite: false,
    vertexShader: `varying float vY; void main(){ vY = (modelMatrix * vec4(position,1.0)).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 haze; uniform vec3 sky; uniform vec3 glowC; varying float vY;
void main(){
  float h = clamp((vY + 6.0) / 80.0, 0.0, 1.0);
  vec3 c = mix(haze, sky, smoothstep(0.0, 1.0, pow(h, 0.55)));
  c += glowC * 0.1 * exp(-pow((vY - 4.0) / 9.0, 2.0));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
  }));
  sky.position.set(0, 70, -160); scene.add(sky);

  // Stars: soft round points that twinkle individually.
  const NS = 240, sp = new Float32Array(NS * 3), sph = new Float32Array(NS), ssz = new Float32Array(NS);
  for (let i = 0; i < NS; i++) { sp.set([(Math.random() - 0.5) * 520, 18 + Math.pow(Math.random(), 0.8) * 150, -150], i * 3); sph[i] = Math.random(); ssz[i] = 1.2 + Math.pow(Math.random(), 3) * 2.4; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('aPhase', new THREE.BufferAttribute(sph, 1)); sg.setAttribute('aSize', new THREE.BufferAttribute(ssz, 1));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uScale: U.uScale }, ...additive,
    vertexShader: `attribute float aPhase; attribute float aSize; uniform float uTime; uniform float uScale; varying float vA;
      void main(){ vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (0.5 + aPhase * 1.6) + aPhase * 40.0));
        gl_PointSize = aSize * uScale; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 1.8) * vA;
      gl_FragColor = vec4(vec3(0.93, 0.89, 0.98) * a, a); }`,
  }));
  stars.frustumCulled = false; scene.add(stars);

  // Sun: gradient disc with horizontal cut-out stripes that drift down; layered glow behind.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), new THREE.ShaderMaterial({
    uniforms: { glowC: U.glowC, uGlow: U.uGlow }, ...additive, vertexShader: VS_UV,
    fragmentShader: `uniform vec3 glowC; uniform float uGlow; varying vec2 vUv;
void main(){ float r = length(vUv * 2.0 - 1.0); float a = (pow(max(0.0, 1.0 - r), 2.6) * 0.55 + pow(max(0.0, 1.0 - r * 1.6), 3.0) * 0.35) * (0.8 + 0.2 * uGlow);
  gl_FragColor = vec4(glowC * a, a);
  #include <colorspace_fragment>
}`,
  }));
  glow.position.set(0, 10, -136); scene.add(glow);
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), new THREE.ShaderMaterial({
    uniforms: { top: U.sunTop, bot: U.sunBot, uTime: U.uTime }, transparent: true, depthWrite: false, vertexShader: VS_UV,
    fragmentShader: `uniform vec3 top; uniform vec3 bot; uniform float uTime; varying vec2 vUv;
void main(){
  vec2 p = vUv * 2.0 - 1.0; float r = length(p); float fw = fwidth(r);
  float y = vUv.y; vec3 c = mix(bot, top, smoothstep(0.12, 0.95, y));
  float a = 1.0 - smoothstep(1.0 - fw * 1.5, 1.0, r);
  float s = 0.58 - y;
  if (s > 0.0) { float ph = fract(y * 11.0 + uTime * 0.22); float fy = fwidth(y * 11.0) * 1.2; float cut = s * 1.25 + 0.05;
    a *= smoothstep(cut - fy, cut + fy, ph); }
  c += vec3(1.0, 0.9, 0.8) * 0.12 * pow(max(0.0, 1.0 - r), 3.0);
  gl_FragColor = vec4(c * 1.1, a);
  #include <colorspace_fragment>
}`,
  }));
  sun.position.set(0, 10, -135); scene.add(sun);

  // Mountains: gradient-filled low-poly ridges with an anti-aliased shader grid and glowing peaks
  // (no 1 px wireframe, so no stair-stepping), gap in the middle for the sun.
  const mg = new THREE.PlaneGeometry(300, 28, 96, 6); mg.rotateX(-Math.PI / 2);
  const mp = mg.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i), z = mp.getZ(i), back = (14 - z) / 28;
    const n = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    mp.setY(i, smooth(10, 34, Math.abs(x)) * back * (5 + 15 * n * n) * (0.65 + 0.35 * Math.sin(x * 0.06)));
  }
  const mgn = mg.toNonIndexed(); mg.dispose();
  const bary = new Float32Array(mgn.attributes.position.count * 3);
  for (let i = 0; i < bary.length; i += 9) { bary[i] = 1; bary[i + 4] = 1; bary[i + 8] = 1; }
  mgn.setAttribute('aBary', new THREE.BufferAttribute(bary, 3));
  const mtn = new THREE.Mesh(mgn, new THREE.ShaderMaterial({
    uniforms: { mtn: U.mtn, haze: U.haze, fill: U.fill, uGlow: U.uGlow },
    vertexShader: `attribute vec3 aBary; varying vec3 vB; varying float vH; void main(){ vB = aBary; vH = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 mtn; uniform vec3 haze; uniform vec3 fill; uniform float uGlow; varying vec3 vB; varying float vH;
void main(){
  float k = clamp(vH / 18.0, 0.0, 1.0);
  vec3 d = fwidth(vB); vec3 e3 = smoothstep(d * 0.4, d * 1.5, vB); float ln = 1.0 - min(min(e3.x, e3.y), e3.z);
  vec3 h3 = smoothstep(vec3(0.0), d * 4.0, vB); float halo = 1.0 - min(min(h3.x, h3.y), h3.z);
  vec3 col = mix(fill * 0.85, mix(fill, mtn, 0.22), k);
  col += mtn * (ln * 0.75 + halo * 0.12) * (0.35 + 0.65 * k) * uGlow * step(0.05, vH + 0.1);
  col += mtn * pow(k, 2.5) * 0.25;
  col = mix(col, haze, 0.28);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  }));
  mtn.position.z = -100; scene.add(mtn);

  // Terrain: shader-drawn anti-aliased grid on a periodic value-noise heightfield (period 256 in z,
  // so the scroll offset wraps seamlessly). Flat "road" in the middle, hills to the sides. Lines
  // fade out before they get thinner than a pixel, so there's no moiré or shimmer.
  const tg = new THREE.PlaneGeometry(110, 100, 110, 100); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -42);
  const terrain = new THREE.Mesh(tg, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `uniform float uOffset; varying vec2 vC; varying float vH; varying float vD; varying float vZ;
float hash(vec2 p, float per){ p.y = mod(p.y, per); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p, float per){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i, per), hash(i + vec2(1.0, 0.0), per), u.x), mix(hash(i + vec2(0.0, 1.0), per), hash(i + vec2(1.0, 1.0), per), u.x), u.y);
}
void main(){
  vec3 p = position; float zz = p.z - uOffset; float ax = abs(p.x);
  float h = (vnoise(vec2(p.x * 0.25, zz * 0.25), 64.0) * 3.4 + vnoise(vec2(p.x * 0.5, zz * 0.5), 128.0) * 1.1)
          * smoothstep(2.4, 9.0, ax) * (0.55 + 0.45 * smoothstep(8.0, 24.0, ax));
  p.y += h; vC = vec2(p.x, zz); vH = h; vZ = p.z;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform vec3 line; uniform vec3 line2; uniform vec3 fill; uniform vec3 haze; uniform vec3 pulseC;
uniform float uGlow; uniform float uPulseZ; uniform float uPulseA;
varying vec2 vC; varying float vH; varying float vD; varying float vZ;
void main(){
  vec2 fw = max(fwidth(vC), vec2(1e-4)); vec2 gd = abs(fract(vC - 0.5) - 0.5);
  vec2 w = fw * 0.75;
  vec2 g = smoothstep(w * 1.6, w * 0.25, gd); float ln = max(g.x, g.y);
  vec2 g2 = smoothstep(fw * 5.0, vec2(0.0), gd); float halo = max(g2.x, g2.y);
  float alias = 1.0 - smoothstep(0.18, 0.55, max(fw.x, fw.y));
  float hc = clamp(vH / 3.4, 0.0, 1.0); vec3 lc = mix(line, line2, hc);
  float nearK = 1.0 - smoothstep(12.0, 85.0, vD);
  vec3 c = fill * (0.85 + 0.5 * hc) + lc * (ln * 1.15 + halo * 0.22) * uGlow * alias * (0.45 + 0.55 * nearK);
  float band = exp(-pow((vZ - uPulseZ) * 0.42, 2.0)) * uPulseA;
  c += pulseC * band * (0.3 + ln * 1.7 * alias);
  c = mix(c, haze, smoothstep(16.0, 92.0, vD));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
  }));
  terrain.renderOrder = 1; scene.add(terrain);

  const tilt = { x: 0, y: 0 }; let t = 0, turboK = 0, speedS = S(2.5);
  const colorKeys = ['line', 'line2', 'fill', 'haze', 'sky', 'sunTop', 'sunBot', 'mtn'];
  const tmp = new THREE.Color();
  return {
    scene, camera, res: 1.5, toneMapping: THREE.NoToneMapping,
    update(dt, r, scale) {
      t += dt; U.uTime.value = t; U.uScale.value = scale;
      const T = THEMES[ws.theme] || THEMES.sunset; const k = damp(dt, 3);
      for (const key of colorKeys) U[key].value.lerp(tmp.set(ws.goldSun && GOLD[key] ? GOLD[key] : T[key]), k);
      U.glowC.value.lerp(tmp.set(ws.goldSun ? GOLD.glow : T.glow), k);
      if (ws.turboUntil > performance.now()) turboK = Math.min(1, turboK + dt * 2); else turboK = Math.max(0, turboK - dt * 1.2);
      const tb = easeInOut(turboK);
      const target = (2.2 + ws.energy * 4.5 + Math.min(ws.combo, 8) * 0.5) * (1 + 5 * tb);
      const speed = spring(speedS, target, dt, 30, 11);                       // speed changes ease in, never jump
      U.uOffset.value = (U.uOffset.value + speed * dt) % 256;
      U.uGlow.value = lerp(U.uGlow.value, 0.85 + ws.energy * 0.35 + tb * 0.6, damp(dt, 3));
      if (ws.pulseT >= 0) {
        ws.pulseT += dt; const p = ws.pulseT / 1.2;
        U.uPulseZ.value = lerp(-95, 12, easeInOut(Math.min(p, 1)));
        U.uPulseA.value = (ws.pulseKind === 'crit' ? 2.0 : 1.2) * smooth(0, 0.12, p) * (1 - smooth(0.7, 1, p));
        U.pulseC.value.set(ws.pulseKind === 'crit' ? '#ffd86b' : T.pulse);
        if (p >= 1) { ws.pulseT = -1; U.uPulseA.value = 0; }
      }
      const aspect = r.width / r.height; tilt.x = lerp(tilt.x, ws.tilt.x, damp(dt, 2.5)); tilt.y = lerp(tilt.y, ws.tilt.y, damp(dt, 2.5));
      let vf = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(38)) / aspect));
      vf = clamp(vf, 24, 58) + tb * 10;
      camera.fov = vf; camera.aspect = aspect; camera.updateProjectionMatrix();
      const f = clamp(0.58 + (aspect - 2) * 0.04, 0.58, 0.72);
      camera.position.set(tilt.x * 0.9, 1.6 + tilt.y * 0.3 + Math.sin(t * 0.35) * 0.04, 6);
      camera.rotation.set(THREE.MathUtils.degToRad(-1 + (f - 0.5) * vf + tilt.y * 1.5), -tilt.x * 0.06, Math.sin(t * 0.27) * 0.004);
    },
  };
}

// ---------------------------------------------------------------- Quack: geometry
function duckBodyGeometry() {
  // A sphere sculpted into the classic rubber-duck body: long, flat-bottomed, chest forward, tail
  // swept up at the back. aTail weights the tail tip so the shader can flick it.
  const g = new THREE.SphereGeometry(1, 64, 44), p = g.attributes.position, tw = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    x *= 1.0; y *= 0.76; z *= 1.17;
    if (z > 0) { y -= z * z * 0.08; x *= 1 - z * 0.06; }                       // chest: rounder, slightly lower
    if (y < -0.46) y = -0.46 + (y + 0.46) * 0.28;                               // flat bottom
    const back = smooth(-0.3, -1.17, z), upper = smooth(-0.35, 0.7, y), w = back * upper;
    y += w * 0.5; z -= w * 0.2; x *= 1 - w * 0.5;                              // tail sweeps up and narrows
    tw[i] = smooth(0.25, 0.9, w);
    p.setXYZ(i, x, y, z);
  }
  smoothNormals(g); g.setAttribute('aTail', new THREE.BufferAttribute(tw, 1)); return g;
}
function wingGeometry(side) {
  const g = new THREE.SphereGeometry(1, 36, 24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 0.19, y = p.getY(i) * 0.42, z = p.getZ(i) * 0.66;
    const tip = smooth(0.1, -0.66, z); y += tip * 0.16 - tip * Math.abs(y) * 0.3; x *= 1 - tip * 0.35;  // feather tip up-back
    x += side * Math.max(0, -y) * 0.08;                                          // tucks in at the bottom
    p.setXYZ(i, x, y, z);
  }
  return smoothNormals(g);
}
function beakGeometry(w, h, d) {
  const g = new THREE.SphereGeometry(1, 32, 18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const front = Math.max(0, z); x *= 1 + front * 0.12; y *= 1 - front * 0.25; z *= 1 + front * 0.25;   // wider, flatter, longer at the front
    p.setXYZ(i, x * w, y * h, z * d);
  }
  return smoothNormals(g);
}
function tailMaterial(base) {
  base.userData.uTail = { value: 0 }; base.userData.uTailX = { value: 0 };
  base.onBeforeCompile = sh => {
    sh.uniforms.uTail = base.userData.uTail; sh.uniforms.uTailX = base.userData.uTailX;
    sh.vertexShader = 'attribute float aTail;\nuniform float uTail;\nuniform float uTailX;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed.y += aTail * uTail * 0.22; transformed.z -= aTail * uTail * 0.06; transformed.x += aTail * uTailX * 0.18;');
  };
  base.customProgramCacheKey = () => 'duck-tail';
  return base;
}

// ---------------------------------------------------------------- Quack: cosmetics
function buildCosmetic(id) {
  switch (id) {
    case 'sunglasses': {
      const g = new THREE.Group();
      const lens = phys('#120a1c', { roughness: 0.06, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.03 });
      const frame = phys('#ff5fc8', { roughness: 0.3, emissive: '#ff5fc8', emissiveIntensity: 0.35, clearcoat: 1 });
      const lg = new THREE.ExtrudeGeometry(roundedRect(0.34, 0.23, 0.08), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 10 });
      lg.center();
      for (const s of [-1, 1]) {
        const l = new THREE.Mesh(lg, lens); l.position.set(0.225 * s, 0.13, 0.585); l.rotation.y = 0.36 * s; g.add(l);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.016, 8, 32), frame); rim.scale.set(1.68, 1.15, 1); rim.position.set(0.225 * s, 0.13, 0.605); rim.rotation.y = 0.36 * s; g.add(rim);
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.42, 4, 8), frame); arm.rotation.x = Math.PI / 2; arm.rotation.y = -0.28 * s; arm.position.set(0.5 * s, 0.17, 0.33); g.add(arm);
      }
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 6, 16, Math.PI), frame); br.position.set(0, 0.17, 0.665); g.add(br);
      return [[g, 'head']];
    }
    case 'pixel-shades': {
      const g = new THREE.Group(), px = 0.058, cube = new THREE.BoxGeometry(px, px, px * 0.8);
      const blk = phys('#07040b', { roughness: 0.25, clearcoat: 1 }), wht = basic('#ffffff');
      const put = (cx, cy, m) => { const c = new THREE.Mesh(cube, m); c.position.set(cx * px, cy * px, 0); g.add(c); };
      for (let x = -5; x <= 5; x++) put(x, 1, blk);
      for (const s of [-1, 1]) for (let x = 1; x <= 4; x++) for (let y = -1; y <= 0; y++) put(s * x, y, (x === 2 && y === 0) || (x === 3 && y === -1) ? wht : blk);
      g.position.set(0, 0.13, 0.665); return [[g, 'head']];
    }
    case 'headphones': {
      const g = new THREE.Group();
      const band = phys('#2a1f3a', { roughness: 0.35, clearcoat: 0.8 }), cupM = phys('#ff5fc8', { roughness: 0.3, clearcoat: 1, emissive: '#ff2fb0', emissiveIntensity: 0.18 });
      const pad = phys('#1a1224', { roughness: 0.85 });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.045, 16, 64, Math.PI), band); arc.position.y = 0.05; g.add(arc);
      for (const s of [-1, 1]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 40), cupM); cup.rotation.z = Math.PI / 2; cup.position.set(0.69 * s, 0.03, 0); g.add(cup);
        const cush = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 12, 32), pad); cush.rotation.y = Math.PI / 2; cush.position.set(0.62 * s, 0.03, 0); g.add(cush);
        const lit = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 8, 40), basic('#5fe3ff')); lit.rotation.y = Math.PI / 2; lit.position.set(0.765 * s, 0.03, 0); g.add(lit);
      }
      return [[g, 'head']];
    }
    case 'hoodie': {
      const cloth = phys('#8f7cff', { roughness: 0.82, clearcoat: 0, sheen: 1, sheenColor: C('#c9bfff'), sheenRoughness: 0.6, side: THREE.DoubleSide });
      const gap = 1.75;
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.75, 64, 40, Math.PI / 2 + gap / 2, Math.PI * 2 - gap, 0, 2.08), cloth);
      hood.position.set(0, 0.05, -0.06);
      const g = new THREE.Group();
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.15, 16, 48), cloth); collar.rotation.x = Math.PI / 2; collar.position.set(0, 1.24, 0.3); g.add(collar);
      for (const s of [-1, 1]) {
        const st = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.3, 4, 8), phys('#e9e2f5', { roughness: 0.6 })); st.position.set(0.13 * s, 1.02, 0.8); g.add(st);
        const tipM = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), phys('#ff5fc8', { clearcoat: 1 })); tipM.position.set(0.13 * s, 0.85, 0.8); g.add(tipM);
      }
      return [[hood, 'head'], [g, 'body']];
    }
    case 'visor': {
      const g = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.685, 0.685, 0.24, 64, 1, true, -1.15, 2.3), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: VS_UV,
        fragmentShader: `varying vec2 vUv; void main(){ float e = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
          vec3 c = mix(vec3(0.37, 0.89, 1.0), vec3(1.0, 0.37, 0.78), vUv.y * 0.6 + vUv.x * 0.3);
          float scan = 0.8 + 0.2 * sin(vUv.y * 60.0); gl_FragColor = vec4(c * 1.05 * e * scan, 0.85 * e); }`,
      }));
      g.add(glass);
      const rimM = phys('#e9f9ff', { metalness: 0.9, roughness: 0.2, emissive: '#5fe3ff', emissiveIntensity: 0.3 });
      for (const y of [0.11, -0.11]) { const e = new THREE.Mesh(new THREE.TorusGeometry(0.685, 0.014, 6, 64, 2.3), rimM); e.rotation.x = Math.PI / 2; e.rotation.z = -Math.PI / 2 - 1.15 + Math.PI; e.position.y = y; g.add(e); }
      for (const s of [-1, 1]) { const pod = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), rimM); pod.position.set(Math.sin(1.15 * s) * 0.69, 0, Math.cos(1.15) * 0.69); g.add(pod); }
      g.position.y = 0.14; return [[g, 'head']];
    }
    case 'crown': {
      const g = new THREE.Group(), gold = phys('#ffc04d', { metalness: 1, roughness: 0.22, clearcoat: 0.6, side: THREE.DoubleSide, emissive: '#3a1c00', emissiveIntensity: 0.4 });
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.2, 48, 1, true), gold));
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.025, 8, 48), gold); band.rotation.x = Math.PI / 2; band.position.y = -0.1; g.add(band);
      const gemCols = ['#ff5fc8', '#5fe3ff', '#ff5fc8', '#5fe3ff', '#ff5fc8'];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 16), gold); sp.position.set(Math.sin(a) * 0.35, 0.2, Math.cos(a) * 0.35); g.add(sp);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 12), phys(gemCols[i], { clearcoat: 1, roughness: 0.1, emissive: gemCols[i], emissiveIntensity: 0.5 }));
        tip.position.set(Math.sin(a) * 0.35, 0.33, Math.cos(a) * 0.35); g.add(tip);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), phys('#5fe3ff', { flatShading: true, roughness: 0.05, clearcoat: 1, emissive: '#5fe3ff', emissiveIntensity: 0.6 }));
      gem.position.set(0, 0, 0.375); g.add(gem);
      g.position.y = 0.66; g.rotation.z = -0.08; return [[g, 'head']];
    }
    case 'party-hat': {
      const tex = stripeTexture(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 1);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 48, 1, true), phys('#ffffff', { map: tex, roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide }));
      const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 3), phys('#ffd86b', { roughness: 0.9, sheen: 1, sheenColor: C('#fff2b0') })); pom.position.y = 0.33; cone.add(pom);
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 40), phys('#5fe3ff', { emissive: '#5fe3ff', emissiveIntensity: 0.3 })); brim.rotation.x = Math.PI / 2; brim.position.y = -0.31; cone.add(brim);
      cone.position.set(0.05, 0.86, 0); cone.rotation.z = -0.18; return [[cone, 'head']];
    }
    case 'scarf': {
      const g = new THREE.Group(), knit = phys('#ff5c8a', { roughness: 0.85, clearcoat: 0, sheen: 1, sheenColor: C('#ffc2d4'), sheenRoughness: 0.5 });
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.12, 20, 64), knit); loop.rotation.x = Math.PI / 2; loop.position.set(0, 1.22, 0.32); g.add(loop);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.03, 8, 64), basic('#5fe3ff')); band.rotation.x = Math.PI / 2; band.position.set(0, 1.29, 0.32); g.add(band);
      const endG = new THREE.ExtrudeGeometry(roundedRect(0.2, 0.52, 0.06), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3 }); endG.center();
      const end = new THREE.Mesh(endG, knit); end.position.set(0.3, 0.97, 0.8); end.rotation.set(-0.25, 0.1, 0.25); g.add(end);
      for (let k = 0; k < 3; k++) { const fr = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.06, 2, 6), basic('#5fe3ff')); fr.position.set(-0.06 + k * 0.06, -0.3, 0); end.add(fr); }
      return [[g, 'body']];
    }
    case 'cape': {
      const geo = new THREE.PlaneGeometry(1.55, 1.4, 20, 20);
      const cape = new THREE.Mesh(geo, phys('#ff5c8a', { side: THREE.DoubleSide, roughness: 0.55, sheen: 1, sheenColor: C('#ffb3cc'), clearcoat: 0.3 }));
      cape.position.set(0, 0.78, -1.0); cape.rotation.x = 0.32;
      const base = Float32Array.from(geo.attributes.position.array);
      const g = new THREE.Group(); g.add(cape);
      const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), phys('#ffd86b', { metalness: 1, roughness: 0.2, emissive: '#5a3000', emissiveIntensity: 0.4 })); clasp.position.set(0, 1.25, 0.66); g.add(clasp);
      g.userData.wave = (t, lift) => {                                               // cloth ripple, cheap CPU (441 verts)
        const p = geo.attributes.position, a = p.array;
        for (let i = 0; i < p.count; i++) {
          const x = base[i * 3], y = base[i * 3 + 1], down = (0.7 - y) / 1.4;
          a[i * 3 + 2] = -0.35 * down * down + 0.18 * x * x - down * (0.05 * Math.sin(t * 2.4 + x * 3 + down * 4) + lift * 0.35);
        }
        p.needsUpdate = true; geo.computeVertexNormals();
      };
      return [[g, 'body']];
    }
  }
  return [];
}

// ---------------------------------------------------------------- view: Quack the rubber duck
// mode: 'main' (corner companion, moods, taps), 'wardrobe' (turntable preview), 'thumb' (static 3/4 pose).
function buildDuck(ds, shared, mode = 'main') {
  const scene = new THREE.Scene(); scene.environment = shared.env;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  if (mode === 'thumb') { camera.position.set(0, 1.8, 6.6); camera.lookAt(0, 1.38, 0); }
  else if (mode === 'wardrobe') { camera.position.set(0, 1.75, 9.4); camera.lookAt(0, 1.5, 0); }   // room above the head for tall hats + hops
  else { camera.position.set(0, 1.45, 8.1); camera.lookAt(0, 1.15, 0); }
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x2a1238, 0.5));
  const key = new THREE.DirectionalLight(0xfff0dd, 2.2); key.position.set(2.5, 4.5, 4); scene.add(key);
  const rimP = new THREE.DirectionalLight(0xff5fc8, 1.3); rimP.position.set(-3, 2, -3); scene.add(rimP);
  const rimC = new THREE.DirectionalLight(0x5fe3ff, 1.6); rimC.position.set(3.2, 1.2, -2.8); scene.add(rimC);

  const BASE_YAW = mode === 'thumb' ? 0.62 : 0.5;
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); root.add(body);
  const yellow = tailMaterial(phys('#ffcf3a', { roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, emissive: '#3d2600', emissiveIntensity: 0.35, envMapIntensity: 1.1 }));
  const wingMat = phys('#ffcf3a', { roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.14, emissive: '#3d2600', emissiveIntensity: 0.35 });
  const orange = phys('#ff8a24', { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, emissive: '#3a1200', emissiveIntensity: 0.3 });
  const orangeD = phys('#e86a10', { roughness: 0.35, clearcoat: 1, emissive: '#2a0c00', emissiveIntensity: 0.3 });
  const eyeMat = phys('#0d0814', { roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02 });
  const torso = new THREE.Mesh(duckBodyGeometry(), yellow); torso.position.set(0, 0.6, -0.05); body.add(torso);
  const wings = [-1, 1].map(s => {
    const pivot = new THREE.Group(); pivot.position.set(0.86 * s, 0.98, -0.12);
    const w = new THREE.Mesh(wingGeometry(s), wingMat); w.position.set(0.04 * s, -0.24, -0.02); w.rotation.x = -0.12;
    pivot.add(w); body.add(pivot); return pivot;
  });
  const neck = new THREE.Group(); neck.position.set(0, 1.27, 0.38); body.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0.46, 0.1); head.scale.setScalar(1.12); neck.add(head);   // big head = cute
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.62, 48, 36), wingMat); skull.scale.set(1, 0.96, 0.98); head.add(skull);
  const beakU = new THREE.Mesh(beakGeometry(0.26, 0.095, 0.24), orange); beakU.position.set(0, -0.07, 0.56); beakU.rotation.x = 0.08; head.add(beakU);
  const beakL = new THREE.Mesh(beakGeometry(0.2, 0.07, 0.18), orangeD); beakL.position.set(0, -0.16, 0.52); beakL.rotation.x = 0.14; head.add(beakL);
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(0.25 * s, 0.13, 0.5); e.rotation.y = 0.35 * s; head.add(e);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 24), eyeMat); ball.scale.set(1, 1.12, 0.62); e.add(ball);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), basic('#ffffff')); hl.position.set(0.03 * -s + 0.02, 0.045, 0.058); e.add(hl);
    const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), basic('#ffffff')); hl2.position.set(-0.03, -0.035, 0.06); e.add(hl2);
    eyes.push(e);
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), basic('#ff7ab8', { map: shared.glow, transparent: true, opacity: 0.55, depthWrite: false }));
    cheek.position.set(0.39 * s, -0.08, 0.45); cheek.rotation.y = 0.78 * s; head.add(cheek);
  }
  // contact shadow + neon pedestal
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.2), new THREE.MeshBasicMaterial({ map: shared.shadow, transparent: true, depthWrite: false, toneMapped: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012; scene.add(shadow);
  let disc = null, ring = null;
  if (mode !== 'thumb') {
    disc = new THREE.Mesh(new THREE.CircleGeometry(1.75, 64), basic('#ff5fc8', { map: shared.glow, ...additive, opacity: 0.4 }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.006; scene.add(disc);
    ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.02, 12, 160), basic('#5fe3ff'));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.03; scene.add(ring);
  }

  const P = { head, body };
  const built = {};
  function applyWear() {
    for (const id of COSMETICS) {
      const on = ds.wear.includes(id);
      if (on && !built[id]) { built[id] = buildCosmetic(id); for (const [o, par] of built[id]) P[par].add(o); }
      if (built[id]) for (const [o] of built[id]) o.visible = on;
    }
  }
  applyWear();

  const zs = mode === 'main' ? [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: shared.z, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.userData.life = -1; scene.add(s); return s; }) : [];
  let zTimer = 0;

  // springs: everything that moves goes through one, so mood changes never pop
  const sq = S(), headX = S(), headZ = S(), headY = S(), wl = S(0.08), wr = S(0.08), tail = S(), tailX = S(), hopS = S(), yawS = S(BASE_YAW), eyeS = S(1);
  let t = Math.random() * 10, blinkIn = 1.5 + Math.random() * 2, blinkT = -1, dbl = false, lookIn = 3, lookTo = 0, flickIn = 4;
  let spin = 0, turn = 0;
  const kick = (s, v) => { s.v += v; };
  return {
    scene, camera, applyWear, res: 2, toneMapping: THREE.NeutralToneMapping, exposure: 1.05,
    tap() { kick(sq, -2.6); kick(tail, 7); },
    onAttach(anchor) {
      if (mode !== 'main') return;
      this._h = () => { kick(sq, -2.6); kick(hopS, 1.6); kick(tail, 7); ds.tapCb && ds.tapCb(); };
      anchor.addEventListener('click', this._h);
    },
    onDetach(anchor) { if (this._h) anchor.removeEventListener('click', this._h); },
    pose() { root.position.y = 0; root.rotation.set(0, BASE_YAW, 0); body.scale.set(1, 1, 1); neck.rotation.set(0, 0, 0); wings[0].rotation.z = -0.08; wings[1].rotation.z = 0.08; for (const e of eyes) e.scale.y = 1; yellow.userData.uTail.value = 0; },
    update(dt, r) {
      t += dt; ds.moodT += dt; camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
      const m = ds.mood, mt = ds.moodT;
      let bob = Math.sin(t * 2.0) * 0.035, yaw = BASE_YAW + Math.sin(t * 0.5) * 0.07, roll = Math.sin(t * 1.1) * 0.025, hop = 0;
      let hx = 0, hz = 0, hy = 0, wlT = 0.06 + Math.sin(t * 2.0) * 0.03, wrT = wlT, eyeY = 1, tailT = Math.sin(t * 1.7) * 0.06, breathe = 1 + Math.sin(t * 2.0) * 0.012;
      if (mode === 'wardrobe') {                                    // drag = direct rotation + a little momentum
        const dragging = performance.now() - (ds.held || 0) < 120;
        turn += (ds.nudge || 0) + (dragging ? 0 : ds.spinV * dt) + (performance.now() - (ds.held || 0) < 1500 ? 0 : dt * 0.55);
        ds.nudge = 0; if (!dragging) ds.spinV *= Math.exp(-dt * 3); yaw = BASE_YAW + turn;
      }
      // idle personality: glance around now and then, flick the tail
      lookIn -= dt; if (lookIn <= 0) { lookTo = (Math.random() - 0.5) * 0.7; lookIn = 2.5 + Math.random() * 3.5; if (Math.random() < 0.35) lookTo = 0; }
      flickIn -= dt; if (flickIn <= 0) { kick(tail, 5 + Math.random() * 3); flickIn = 3 + Math.random() * 5; }
      hy = lookTo;
      if (m === 'happy') {
        const p = mt / 1.2; if (p >= 1) { ds.mood = 'idle'; ds.moodT = 0; kick(sq, -2.2); spin = 0; }
        else { spin = easeInOut(p) * Math.PI * 2; hop = Math.sin(clamp(p * 1.15, 0, 1) * Math.PI) * 0.55; wlT = wrT = 0.35 + Math.abs(Math.sin(p * Math.PI * 6)) * 0.55; tailT = 0.6; hy = 0; if (p < 0.08) sq.x = lerp(sq.x, -0.12, 0.5); }
      } else if (m === 'sleepy') {
        bob *= 0.5; hx = 0.42; hy = 0.15; eyeY = 0.18; wlT = wrT = -0.02; breathe = 1 + Math.sin(t * 1.2) * 0.02; tailT = -0.1;
        zTimer -= dt; if (zTimer <= 0) { zTimer = 0.95; const z = zs.find(s => s.userData.life < 0); if (z) { z.userData.life = 0; z.visible = true; } }
      } else if (m === 'dance') {
        if (mt > 3.2) { ds.mood = 'idle'; ds.moodT = 0; }
        const beat = t * 7; hop = Math.pow(Math.abs(Math.sin(beat)), 1.6) * 0.26; roll = Math.sin(beat) * 0.16; yaw += Math.sin(beat * 0.5) * 0.6;
        wlT = 0.5 + Math.sin(beat * 2) * 0.55; wrT = 0.5 - Math.sin(beat * 2) * 0.55; hz = Math.sin(beat) * 0.18; tailT = Math.sin(beat * 2) * 0.5;
      } else if (m === 'think') {
        hz = 0.3; hx = -0.14; hy = 0.25; roll = Math.sin(t * 0.9) * 0.04; wrT = 0.55;
      } else if (m === 'wave') {
        if (mt > 1.9) { ds.mood = 'idle'; ds.moodT = 0; }
        wrT = (2.3 + Math.sin(mt * 12) * 0.38) * (1 - smooth(1.45, 1.9, mt)); hz = -0.14; hy = -0.15;
      }
      if (mode === 'thumb') { this.pose(); return; }
      // blink: quick, sometimes a double blink (not while sleepy)
      if (m !== 'sleepy') { blinkIn -= dt; if (blinkIn <= 0) { blinkT = 0; dbl = Math.random() < 0.25; blinkIn = 2.2 + Math.random() * 3; }
        if (blinkT >= 0) { blinkT += dt; const L = dbl ? 0.34 : 0.14; eyeY = (blinkT < 0.07 || (dbl && blinkT > 0.2 && blinkT < 0.27)) ? 0.08 : eyeY; if (blinkT > L) blinkT = -1; } }
      spring(sq, 0, dt, 170, 9); spring(hopS, hop, dt, 160, 16);
      spring(headX, hx, dt, 90, 11); spring(headZ, hz, dt, 90, 11); spring(headY, hy, dt, 60, 10);
      spring(wl, wlT, dt, 220, 16); spring(wr, wrT, dt, 220, 16); spring(tail, tailT, dt, 120, 7); spring(tailX, Math.sin(t * 1.3) * 0.15, dt, 60, 8);
      eyeS.x = lerp(eyeS.x, eyeY, damp(dt, eyeY < 0.5 ? 40 : 22));
      const yawTarget = yaw + spin;
      if (m === 'happy' || mode === 'wardrobe') { yawS.x = yawTarget; yawS.v = 0; } else spring(yawS, yawTarget, dt, 40, 11);
      const sqv = clamp(sq.x, -0.3, 0.3);
      root.position.y = bob + Math.max(0, hopS.x); root.rotation.y = yawS.x; root.rotation.z = roll;
      body.scale.set((1 - sqv * 0.5) * (2 - breathe), (1 + sqv) * breathe, (1 - sqv * 0.5) * (2 - breathe));
      neck.rotation.set(headX.x, headY.x, headZ.x);
      wings[0].rotation.z = -wl.x; wings[1].rotation.z = wr.x;
      for (const e of eyes) e.scale.y = Math.max(0.06, eyeS.x);
      yellow.userData.uTail.value = tail.x; yellow.userData.uTailX.value = tailX.x;
      const hk = 1 - clamp(root.position.y, 0, 0.6) * 0.9; shadow.scale.setScalar(hk); shadow.material.opacity = 0.35 + 0.65 * hk;
      if (built.cape) built.cape[0][0].userData.wave(t, Math.max(0, hopS.x));
      for (const z of zs) {
        if (z.userData.life < 0) continue; const L = (z.userData.life += dt) / 2.4;
        if (L >= 1 || (m !== 'sleepy' && L > 0.2)) { z.userData.life = -1; z.visible = false; continue; }
        z.position.set(0.55 + L * 0.5 + Math.sin(L * 6) * 0.08, 2.15 + L * 0.8, 0.2); z.scale.setScalar(0.22 + L * 0.3); z.material.opacity = Math.sin(L * Math.PI) * 0.95;
      }
      if (ring) ring.material.color.setHSL(0.52 + 0.04 * Math.sin(t), 1, 0.66);
      if (disc) disc.material.opacity = 0.32 + 0.08 * Math.sin(t * 1.6);
    },
  };
}

// ---------------------------------------------------------------- view: crystal collection
// Gems ride an elliptical carousel that's sized to the view's aspect, so it fills phones and wide
// desktop panels alike. Proper faceted cuts, env reflections, a soft additive halo, eased states.
function gemGeometry(ph) {
  const L = (pts, seg) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  switch (ph) {
    case 0: return L([[0, -0.42], [0.36, 0.02], [0.36, 0.07], [0.22, 0.2], [0, 0.2]], 8);           // brilliant
    case 1: return new THREE.OctahedronGeometry(0.34).scale(0.85, 1.3, 0.85);                       // spire
    case 2: return L([[0, -0.32], [0.3, -0.1], [0.34, 0.05], [0.26, 0.19], [0, 0.19]], 4).rotateY(Math.PI / 4); // princess
    case 3: return L([[0, -0.38], [0.34, 0.0], [0.34, 0.05], [0.2, 0.18], [0, 0.18]], 3);           // trillion
    case 4: return L([[0, -0.46], [0.22, -0.18], [0.24, 0.16], [0, 0.46]], 6);                      // column crystal
    case 5: return new THREE.IcosahedronGeometry(0.31, 0);
    default: return new THREE.DodecahedronGeometry(0.31, 0);
  }
}
function buildCrystals(cs, shared) {
  const scene = new THREE.Scene(); scene.environment = shared.env;
  const camera = new THREE.PerspectiveCamera(30, 2, 0.1, 120);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1028, 0.5));
  const kl = new THREE.DirectionalLight(0xffffff, 1.4); kl.position.set(2, 5, 6); scene.add(kl);
  const R = 3.3, lay = { rx: R, rz: R, aspect: 0 };
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 64), basic('#8f7cff', { map: shared.glow, ...additive, opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.75; scene.add(floor);
  const pathMat = new THREE.MeshBasicMaterial({ color: '#8f7cff', transparent: true, opacity: 0.22, toneMapped: false, depthWrite: false });
  let path = null;
  // Phase links: glowing beads strung along the carousel between the gems of a fully unlocked phase.
  const MAXB = 420, lb = burst(MAXB, new THREE.Vector3(), ['#ffffff'], v => v.set(0, 0, 0), { size: 0.09 });
  const links = lb.points; links.geometry.setDrawRange(0, 0); scene.add(links); let segs = [];
  const geos = []; for (let i = 0; i < 7; i++) geos.push(gemGeometry(i));
  let gems = [];
  const tmp = new THREE.Color(), white = new THREE.Color('#ffffff');

  function layoutPath() {
    if (path) { scene.remove(path); path.geometry.dispose(); }
    const curve = new THREE.EllipseCurve(0, 0, lay.rx, lay.rz, 0, Math.PI * 2, false, 0);
    const pts = curve.getPoints(160).map(p => new THREE.Vector3(p.x, -0.02, p.y));
    path = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 240, 0.012, 6, true), pathMat); scene.add(path);
    floor.scale.set(lay.rx * 1.5, lay.rz * 1.5, 1);
  }
  function rebuild() {
    for (const g of gems) { scene.remove(g); g.traverse(o => { if (o.material) o.material.dispose(); if (o.geometry && !geos.includes(o.geometry)) o.geometry.dispose(); }); }
    gems = [];
    const items = cs.items, n = items.length;
    if (n) {
      let gaps = 0; for (let i = 1; i < n; i++) if (items[i].phase !== items[i - 1].phase) gaps++;
      const step = (Math.PI * 2) / (n + gaps * 0.9); let a = 0;
      items.forEach((it, i) => {
        if (i > 0 && it.phase !== items[i - 1].phase) a += step * 0.9;
        const ph = clamp(it.phase | 0, 0, 6), col = PHASE_COLORS[ph], geo = geos[ph];
        const g = new THREE.Group();
        const fill = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, flatShading: true, metalness: 0.2, roughness: 0.1,
          emissive: col, emissiveIntensity: 0.4, envMapIntensity: 2, transparent: true, opacity: 0.9 }));
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.5, toneMapped: false }));
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: shared.glow, color: col, ...additive, opacity: 0, toneMapped: false })); glow.scale.setScalar(1.6);
        g.add(glow, fill, edges);
        g.userData = { id: it.id, phase: ph, col, fill, edges, glow, spin: Math.random() * 6, scale: 0.8, a, fo: 0, ei: 0, eo: 0.3, go: 0, bs: 0.8 };
        scene.add(g); gems.push(g); a += step;
      });
    }
    apply(true);
  }
  function apply(snap) {
    cs.items.forEach((it, i) => {
      const u = gems[i] && gems[i].userData; if (!u) return; const p = clamp(+it.progress || 0, 0, 1);
      u.state = it.state;
      if (it.state === 'locked') Object.assign(u, { tfo: 0.1, tei: 0.05, teo: 0.35, tgo: 0, tbs: 0.74, edgeCol: tmp.set(u.col).multiplyScalar(0.7).getHex() });
      else if (it.state === 'partial') Object.assign(u, { tfo: 0.3 + 0.45 * p, tei: 0.12 + 0.4 * p, teo: 0.5 + 0.3 * p, tgo: 0.08 + 0.25 * p, tbs: 0.84 + 0.14 * p, edgeCol: C(u.col).getHex() });
      else Object.assign(u, { tfo: 0.95, tei: 0.75, teo: 0.85, tgo: 0.55, tbs: 1, edgeCol: tmp.set(u.col).lerp(white, 0.5).getHex() });
      if (snap) { u.fo = u.tfo; u.ei = u.tei; u.eo = u.teo; u.go = u.tgo; u.bs = u.tbs; u.scale = u.tbs; }
      u.edges.material.color.setHex(u.edgeCol);
    });
    relink();
  }
  function relink() {
    segs = []; let n = 0; const col = links.geometry.attributes.color;
    for (let ph = 0; ph < 7; ph++) {
      const gs = gems.filter(g => g.userData.phase === ph);
      if (gs.length < 2 || !gs.every(g => g.userData.state === 'unlocked')) continue;
      const c = C(PHASE_COLORS[ph]);
      for (let i = 0; i + 1 < gs.length; i++) for (let k = 1; k < 8 && n < MAXB; k++) { segs.push([gs[i].userData.a, gs[i + 1].userData.a, k / 8]); col.setXYZ(n++, c.r, c.g, c.b); }
    }
    col.needsUpdate = true; links.geometry.setDrawRange(0, n);
  }
  function placeLinks(rot, t, proj) {
    const pa = links.geometry.attributes.position;
    segs.forEach(([a0, a1, f], i) => { const a = lerp(a0, a1, f) + rot; pa.setXYZ(i, Math.cos(a) * lay.rx, Math.sin(t * 1.5 + a * 5) * 0.03, Math.sin(a) * lay.rz); });
    pa.needsUpdate = true; lb.mat.uniforms.uProj.value = proj; lb.mat.uniforms.uAlpha.value = 0.9; lb.mat.uniforms.uTime.value = t * 0.25;
  }
  rebuild();
  let t = 0, rot = 0;
  return {
    scene, camera, rebuild, apply: () => apply(false), res: 1.5, toneMapping: THREE.NeutralToneMapping, exposure: 1,
    update(dt, r, scale = 2) {
      t += dt; const aspect = r.width / r.height; camera.aspect = aspect;
      if (Math.abs(aspect - lay.aspect) > 0.02) {                          // re-fit the carousel to the view
        lay.aspect = aspect; lay.rx = R * clamp(0.62 + aspect * 0.3, 1, 2.1); lay.rz = R * (aspect < 1.2 ? 1 : 0.9);
        layoutPath(); relink();
        const vf = aspect > 2 ? 18 : 24, elev = THREE.MathUtils.degToRad(aspect < 1.2 ? 24 : 18), tv = Math.tan(THREE.MathUtils.degToRad(vf / 2)), th = tv * aspect;
        const dW = (lay.rx + 0.75) / th + lay.rz * 0.35, dH = (lay.rz * Math.sin(elev) + 1.05) / tv;
        const d = Math.max(dW, dH); camera.fov = vf; camera.position.set(0, Math.sin(elev) * d, Math.cos(elev) * d); camera.lookAt(0, aspect < 1.2 ? 0.45 : 0.15, 0);
      }
      camera.updateProjectionMatrix();
      rot += (0.12 + cs.spinV) * dt; cs.spinV *= Math.exp(-dt * 1.8);
      placeLinks(rot, t, r.height * scale / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))));
      for (const g of gems) {
        const u = g.userData, hi = cs.highlight === u.id, k = damp(dt, 5);
        u.fo = lerp(u.fo, u.tfo, k); u.ei = lerp(u.ei, u.tei, k); u.eo = lerp(u.eo, u.teo, k); u.go = lerp(u.go, u.tgo, k); u.bs = lerp(u.bs, u.tbs, k);
        const a = u.a + rot; g.position.set(Math.cos(a) * lay.rx, (u.state === 'unlocked' ? Math.sin(t * 1.5 + u.a * 5) * 0.06 : 0), Math.sin(a) * lay.rz);
        u.spin += dt * (u.state === 'unlocked' ? 0.9 : 0.3); g.rotation.set(0.15 * Math.sin(u.spin * 0.7), u.spin, 0);
        u.scale = lerp(u.scale, u.bs * (hi ? 1.45 : 1), damp(dt, 7)); g.scale.setScalar(u.scale);
        u.fill.material.opacity = u.fo; u.fill.material.emissiveIntensity = u.ei; u.fill.visible = u.fo > 0.02; u.edges.material.opacity = u.eo;
        u.glow.material.opacity = u.go * (u.state === 'unlocked' ? 0.85 + 0.15 * Math.sin(t * 2.2 + u.a * 7) : 1) + (hi ? 0.35 : 0);
      }
    },
  };
}

// ---------------------------------------------------------------- celebrations overlay
function makeOverlay(shared, size) {
  const scene = new THREE.Scene(); scene.environment = shared.env;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100); camera.position.set(0, 0, 10);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a1238, 0.6)); const kl = new THREE.DirectionalLight(0xffffff, 1.6); kl.position.set(3, 5, 6); scene.add(kl);
  const PAL = ['#ff5fc8', '#ffa45c', '#ffd86b', '#5fe3ff', '#8f7cff'];
  const o = { active: false, scrim: 0, scene, camera, token: 0 };
  let root = null, t = 0, dur = 0, upd = null, done = null, mats = [];
  const proj = () => size()[1] * size()[2] / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

  const KINDS = {
    levelup(opts) {
      const g = new THREE.Group(), col = opts.color || '#ff5fc8';
      const ico = new THREE.IcosahedronGeometry(1.25, 0);
      const trophy = new THREE.Group();
      trophy.add(neonEdges(ico, col, 0.035), new THREE.Mesh(ico, new THREE.MeshPhysicalMaterial({ color: col, flatShading: true, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.3, clearcoat: 1, emissive: col, emissiveIntensity: 0.25 })));
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), new THREE.MeshPhysicalMaterial({ color: '#5fe3ff', flatShading: true, roughness: 0.05, clearcoat: 1, emissive: '#5fe3ff', emissiveIntensity: 0.6 }));
      trophy.add(core, neonEdges(new THREE.OctahedronGeometry(0.6), '#bff6ff', 0.02, false)); g.add(trophy);
      const orbit = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.022, 8, 160), basic('#ffd86b', { ...additive, opacity: 0.8 })); orbit.rotation.x = 1.2; g.add(orbit);
      const orbit2 = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.014, 8, 160), basic('#5fe3ff', { ...additive, opacity: 0.6 })); orbit2.rotation.set(1.0, 0.6, 0); g.add(orbit2);
      const shock = new THREE.Mesh(new THREE.RingGeometry(0.975, 1.0, 128), basic(col, { ...additive, opacity: 0.8, side: THREE.DoubleSide })); g.add(shock);
      const b = burst(220, new THREE.Vector3(), PAL, randDir(3.5, 9), { size: 0.2, gravity: 4.5 }); g.add(b.points);
      return { g, dur: 1.9, step(t, dt) {
        const s = t < 0.6 ? easeOutBack(t / 0.6) : 1 - easeInOut(smooth(1.5, 1.9, t)) * 0.4;
        trophy.scale.setScalar(Math.max(0.001, s)); trophy.rotation.y += dt * (3.2 - t * 1.2); trophy.rotation.x += dt * 0.6; trophy.position.y = Math.sin(t * 3) * 0.1;
        core.rotation.y -= dt * 4; orbit.rotation.z += dt * 1.5; orbit2.rotation.z -= dt * 1.1; orbit.scale.setScalar(Math.max(0.001, s)); orbit2.scale.setScalar(Math.max(0.001, easeOutCubic(t / 0.8)));
        const sp = easeOutCubic(t / 0.8); shock.scale.setScalar(1 + sp * 4.5); shock.material.opacity = 0.9 * Math.pow(1 - sp, 2.2);
        b.step(dt, 1 - smooth(0.9, 1.9, t), proj());
      } };
    },
    chest(opts) {
      const g = new THREE.Group(), col = opts.color || '#ffd86b';
      const chest = new THREE.Group(); chest.rotation.set(0.35, -0.45, 0); g.add(chest);
      const wood = new THREE.MeshPhysicalMaterial({ color: '#3a1f4d', roughness: 0.5, clearcoat: 0.6, emissive: '#1a0b26', emissiveIntensity: 0.6, transparent: true });
      const baseGeo = new THREE.BoxGeometry(2.2, 1.25, 1.5);
      chest.add(new THREE.Mesh(baseGeo, wood), neonEdges(baseGeo, col, 0.032));
      const hinge = new THREE.Group(); hinge.position.set(0, 0.625, -0.75); chest.add(hinge);
      const lidGeo = new THREE.BoxGeometry(2.2, 0.36, 1.5); const lid = new THREE.Group(); lid.position.set(0, 0.18, 0.75);
      lid.add(new THREE.Mesh(lidGeo, wood), neonEdges(lidGeo, col, 0.032)); hinge.add(lid);
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.08), new THREE.MeshPhysicalMaterial({ color: '#ffc04d', metalness: 1, roughness: 0.2, transparent: true })); lock.position.set(0, 0.5, 0.78); chest.add(lock);
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 6), new THREE.ShaderMaterial({
        uniforms: { c: { value: C(col) }, a: { value: 0 } }, ...additive, side: THREE.DoubleSide, vertexShader: VS_UV,
        fragmentShader: `uniform vec3 c; uniform float a; varying vec2 vUv;
void main(){ float k = pow(1.0 - vUv.y, 1.4) * (1.0 - pow(abs(vUv.x * 2.0 - 1.0), 2.0)); gl_FragColor = vec4(c * k * a, k * a);
  #include <colorspace_fragment>
}`,
      }));
      beam.position.set(0, 3.6, 0); chest.add(beam);
      const b = burst(200, new THREE.Vector3(0, 0.7, 0), ['#ffd86b', '#ff5fc8', '#5fe3ff', '#ffa45c'],
        (v) => v.set((Math.random() - 0.5) * 3.5, 5 + Math.random() * 5, (Math.random() - 0.5) * 3.5), { size: 0.17, gravity: 9 });
      b.points.visible = false; chest.add(b.points);
      return { g, dur: 2.0, step(t, dt) {
        const drop = t < 0.42 ? easeOutBack(t / 0.42) : 1; chest.position.y = (1 - drop) * 5;
        const land = t > 0.42 ? Math.exp(-(t - 0.42) * 14) * Math.sin((t - 0.42) * 40) * 0.06 : 0; chest.scale.set(1 + land, 1 - land * 1.5, 1 + land);
        const op = smooth(0.5, 0.95, t); hinge.rotation.x = -easeOutBack(op) * 1.9;
        if (t > 0.6) { b.points.visible = true; b.step(dt, 1 - smooth(1.4, 2.0, t), proj()); }
        beam.material.uniforms.a.value = smooth(0.6, 1.0, t) * (1 - smooth(1.5, 2.0, t)) * 0.9;
        beam.scale.y = 0.2 + easeOutCubic((t - 0.6) / 0.5) * 0.8; chest.rotation.y = -0.45 + Math.sin(t * 1.4) * 0.12;
        lock.position.y = 0.5 + smooth(0.45, 0.62, t) * 0.08;
      } };
    },
    checkpoint(opts) {
      const g = new THREE.Group(), col = opts.color || '#ff5fc8';
      const geo = gemGeometry(0).scale(1.6, 1.6, 1.6);
      const gem = new THREE.Group();
      gem.add(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: col, flatShading: true, roughness: 0.05, metalness: 0.15, clearcoat: 1, emissive: col, emissiveIntensity: 0.55, envMapIntensity: 2, transparent: true })),
        neonEdges(geo, col, 0.018, false));
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: shared.glow, color: col, ...additive, opacity: 0.8, toneMapped: false })); halo.scale.setScalar(2.4); gem.add(halo);
      g.add(gem);
      const N = 56, tp = new Float32Array(N * 3), tc = new Float32Array(N * 3), ts = new Float32Array(N).fill(0.3), tph = new Float32Array(N);
      const tgeo = new THREE.BufferGeometry(); tgeo.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tgeo.setAttribute('color', new THREE.BufferAttribute(tc, 3));
      tgeo.setAttribute('aSize', new THREE.BufferAttribute(ts, 1)); tgeo.setAttribute('aPhase', new THREE.BufferAttribute(tph, 1));
      const tb = burst(1, new THREE.Vector3(), [col], v => v.set(0, 0, 0)); const trail = new THREE.Points(tgeo, tb.mat); trail.frustumCulled = false; g.add(trail);
      const p0 = new THREE.Vector3(0, -3.6, 0), p1 = new THREE.Vector3(-2.4, 1.2, 2), p2 = new THREE.Vector3(2.6, 2.6, -1);
      const cc = C(col); let head = 0; const cur = new THREE.Vector3(); let b = null;
      for (let i = 0; i < N; i++) tp.set([p0.x, p0.y, p0.z], i * 3);
      return { g, dur: 1.9, step(t, dt) {
        const u = easeInOut(Math.min(1, t / 1.2));
        cur.set(0, 0, 0).addScaledVector(p0, (1 - u) * (1 - u)).addScaledVector(p1, 2 * u * (1 - u)).addScaledVector(p2, u * u);
        gem.position.copy(cur); gem.rotation.y += dt * 6; gem.rotation.x = Math.sin(t * 4) * 0.3;
        gem.scale.setScalar(t < 1.2 ? 0.55 + Math.sin(Math.min(1, t / 1.2) * Math.PI) * 0.55 + u * 0.15 : Math.max(0.001, (1 - easeInOut((t - 1.2) / 0.35)) * 0.7));
        if (t < 1.25) { head = (head + 1) % N; tp.set([cur.x, cur.y, cur.z], head * 3); }
        for (let i = 0; i < N; i++) { const age = ((head - i + N) % N) / N; const k = Math.pow(1 - age, 2) * (1 - smooth(1.3, 1.9, t)); tc.set([cc.r * k, cc.g * k, cc.b * k], i * 3); ts[i] = 0.12 + 0.3 * (1 - age); }
        tgeo.attributes.position.needsUpdate = true; tgeo.attributes.color.needsUpdate = true; tgeo.attributes.aSize.needsUpdate = true; tb.mat.uniforms.uProj.value = proj();
        if (t >= 1.2 && !b) { b = burst(140, cur.clone(), [col, '#ffffff', '#ffd86b'], randDir(2, 6.5), { size: 0.17, gravity: 2.5 }); g.add(b.points); }
        if (b) b.step(dt, 1 - smooth(1.35, 1.9, t), proj());
      } };
    },
  };

  o.start = (kind, opts, cb) => {
    const k = (KINDS[kind] || KINDS.levelup)(opts || {});
    root = k.g; upd = k.step; dur = k.dur; t = 0; done = cb; scene.add(root); o.active = true; o.token++;
    mats = []; root.traverse(x => { const ms = Array.isArray(x.material) ? x.material : x.material ? [x.material] : []; for (const m of ms) { if (m.uniforms && m.uniforms.uAlpha) continue; m.transparent = true; mats.push([m, m.opacity]); } });
  };
  o.update = dt => {
    const [W, H] = size(); camera.aspect = W / Math.max(1, H); camera.fov = camera.aspect < 0.8 ? 62 : 50; camera.updateProjectionMatrix();
    t += dt; const inK = easeOutCubic(t / 0.25), outK = 1 - easeInOut(smooth(dur - 0.4, dur, t));
    o.scrim = 0.5 * inK * outK;
    upd(t, dt);
    for (const [m, base] of mats) m.opacity = base * outK;                        // whole scene fades out, no hard cut
    if (t >= dur) o.finish();
  };
  o.finish = () => {
    if (!o.active) return; o.active = false; o.scrim = 0;
    if (root) { scene.remove(root); disposeTree(root); root = null; } mats = [];
    const cb = done; done = null; if (cb) cb();
  };
  return o;
}

// ---------------------------------------------------------------- createFx: the public API
export async function createFx(opts = {}) {
  if (opts.reducedMotion) return null;
  const lowPower = !!opts.lowPower;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true'); canvas.className = 'fx3d-canvas';
  Object.assign(canvas.style, { position: 'fixed', inset: '0', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '0', display: 'block', opacity: '0' });
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: true, powerPreference: lowPower ? 'low-power' : 'high-performance' });
  } catch (e) { return null; }
  if (!renderer || !renderer.getContext()) return null;
  // Pixel ratio is managed by hand (renderer at 1×; viewports in device px) so each view can render
  // at its own resolution without ever resizing the drawing buffer mid-frame.
  renderer.setPixelRatio(1); renderer.autoClear = false; renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.insertBefore(canvas, document.body.firstChild);
  const DPR = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 2);

  const shared = { glow: glowTexture(), z: zTexture(), shadow: shadowTexture() };
  for (const k in shared) shared[k].userData.shared = true;
  try { shared.env = makeEnvironment(renderer); } catch (e) { shared.env = null; }
  const ws = { energy: 0, combo: 0, goldSun: false, theme: 'sunset', turboUntil: 0, pulseT: -1, pulseKind: 'solve', tilt: { x: 0, y: 0 } };
  const ds = { mood: 'idle', moodT: 0, wear: [], tapCb: null };
  const wds = { mood: 'idle', moodT: 0, wear: [], spinV: 0, nudge: 0, held: 0 };
  const tds = { mood: 'idle', moodT: 0, wear: [] };
  const cs = { items: [], spinV: 0, highlight: null };
  const views = {
    world: { build: () => buildWorld(ws), inst: null, anchor: null, inView: true },
    duck: { build: () => buildDuck(ds, shared, 'main'), inst: null, anchor: null, inView: true },
    crystals: { build: () => buildCrystals(cs, shared), inst: null, anchor: null, inView: true },
    wardrobe: { build: () => buildDuck(wds, shared, 'wardrobe'), inst: null, anchor: null, inView: true },
  };
  let W = 0, H = 0, CW = 0, CH = 0, thumbInst = null; const thumbCache = new Map();
  const overlay = makeOverlay(shared, () => [W, H, DPR]);
  let raf = 0, last = 0, paused = false, disposed = false, frameNo = 0, idle = 0;
  let probeFrames = 0; const probeSamples = []; let probeDone = !!globalThis.FX_DISABLE_PROBE;
  let chain = Promise.resolve();
  const list = [], rects = [];

  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
    for (const e of es) for (const k in views) if (views[k].anchor === e.target) views[k].inView = e.isIntersecting;
    wake();
  }) : null;

  // The drawing buffer only needs to be as big as the largest view (views render into its corner);
  // it grows to full screen just for celebrations. A small buffer is far cheaper to clear and
  // present every frame, which is most of the cost on weak GPUs.
  let shrinkIn = 0;
  function resize() { W = window.innerWidth; H = window.innerHeight; }
  function ensureBuffer(w, h, exact) {
    w = Math.max(16, Math.ceil(w / 32) * 32); h = Math.max(16, Math.ceil(h / 32) * 32);
    const grow = w > CW || h > CH, shrink = !exact && (CW > w * 1.6 || CH > h * 1.6);
    if (exact ? (w !== CW || h !== CH) : grow) { CW = exact ? w : Math.max(w, CW); CH = exact ? h : Math.max(h, CH); renderer.setSize(CW, CH, false); shrinkIn = 0; }
    else if (shrink && ++shrinkIn > 90) { CW = w; CH = h; renderer.setSize(CW, CH, false); shrinkIn = 0; }
    else if (!shrink) shrinkIn = 0;
  }
  function viewSize(v, r) {
    let scale = Math.min(DPR, v.inst.res || DPR), vw = Math.round(r.width * scale), vh = Math.round(r.height * scale);
    const cap = 4096, fit = Math.min(1, cap / vw, cap / vh); if (fit < 1) { vw = Math.floor(vw * fit); vh = Math.floor(vh * fit); scale *= fit; }
    v.vw = vw; v.vh = vh; v.scale = scale;
  }
  function wake() { if (!raf && !paused && !disposed && !document.hidden) { last = performance.now(); idle = 0; raf = requestAnimationFrame(frame); } }
  function sleep() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function setTone(inst) { renderer.toneMapping = inst.toneMapping ?? THREE.NoToneMapping; renderer.toneMappingExposure = inst.exposure ?? 1; }

  // Render one view into the top-left corner of the (invisible) WebGL canvas at `scale` device px per
  // CSS px, then copy it 1:1 into the anchor's 2D screen (CSS stretches that to the anchor's size).
  function renderView(v, r, dt) {
    const vw = v.vw, vh = v.vh, scale = v.scale;
    if (vw < 1 || vh < 1) return;
    renderer.setViewport(0, CH - vh, vw, vh); renderer.setScissor(0, CH - vh, vw, vh);
    renderer.clear(); v.inst.update(dt, r, scale); setTone(v.inst); renderer.render(v.inst.scene, v.inst.camera);
    const sc = v.screen; if (sc.parentNode !== v.anchor) v.anchor.prepend(sc);
    if (sc.width !== vw || sc.height !== vh) { sc.width = vw; sc.height = vh; }
    else v.ctx.clearRect(0, 0, vw, vh);
    v.ctx.drawImage(canvas, 0, 0, vw, vh, 0, 0, vw, vh);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dtRaw = (now - last) / 1000; last = now;
    const dt = Math.min(0.05, Math.max(0, dtRaw)) * (globalThis.FX_TIME_SCALE ?? 1);   // FX_TIME_SCALE: test hook
    if (lowPower && (frameNo++ & 1)) return;                       // ~30 fps on low-power devices
    resize();
    list.length = 0; rects.length = 0;
    if (!overlay.active) for (const k in views) {
      const v = views[k]; if (!v.anchor || !v.inst || !v.inView) continue;
      const r = v.anchor.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.right <= 0 || r.top >= H || r.left >= W) continue;
      list.push(v); rects.push(r);
    }
    if (!list.length && !overlay.active) { if (++idle > 30) sleep(); return; }
    idle = 0;
    if (overlay.active) ensureBuffer(W * DPR, H * DPR, true);
    else { let mw = 0, mh = 0; for (let i = 0; i < list.length; i++) { viewSize(list[i], rects[i]); mw = Math.max(mw, list[i].vw); mh = Math.max(mh, list[i].vh); } ensureBuffer(mw, mh, false); }
    renderer.setScissorTest(true); renderer.setClearColor(0x000000, 0);
    for (let i = 0; i < list.length; i++) renderView(list[i], rects[i], dt);
    if (overlay.active) {
      renderer.setScissorTest(false); renderer.setViewport(0, 0, CW, CH);
      overlay.update(dt); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
      renderer.setClearColor(0x0e0a14, overlay.scrim); renderer.clear();
      if (overlay.active) renderer.render(overlay.scene, overlay.camera);
    }
    // fps probe: median of 30 frames after warm-up; < ~30 fps → fall back to the static version
    if (!probeDone && ++probeFrames > 12 && dtRaw < 0.25) {
      probeSamples.push(dtRaw * 1000);
      if (probeSamples.length >= 30) { probeDone = true; const s = probeSamples.sort((a, b) => a - b); if (s[15] > 34.5) fallback(); }
    }
  }

  function makeScreen() {
    const sc = document.createElement('canvas'); sc.setAttribute('aria-hidden', 'true'); sc.className = 'fx3d-screen';
    Object.assign(sc.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '-1', display: 'block', borderRadius: 'inherit' });
    return sc;
  }

  function fallback() { if (disposed) return; const cb = opts.onFallback; api.dispose(); if (cb) cb(); }
  const onLost = e => { e.preventDefault(); fallback(); };
  const onVis = () => { if (document.hidden) sleep(); else wake(); };
  canvas.addEventListener('webglcontextlost', onLost, false);
  document.addEventListener('visibilitychange', onVis);

  function runCelebration(kind, o) {
    return new Promise(res => {
      if (disposed) return res();
      if (document.hidden) return setTimeout(res, 50);
      let guard = 0;
      const finish = () => { canvas.style.zIndex = '0'; canvas.style.opacity = '0'; clearTimeout(guard); res(); };
      resize(); ensureBuffer(W * DPR, H * DPR, true); overlay.start(kind, o, finish); canvas.style.zIndex = '9999'; canvas.style.opacity = '1'; wake();
      const tok = overlay.token;
      guard = setTimeout(() => { if (overlay.active && overlay.token === tok) overlay.finish(); }, 3000 / Math.max(0.05, globalThis.FX_TIME_SCALE ?? 1));
    });
  }

  // Offscreen thumbnails: a dedicated static duck, rendered into the canvas corner and copied out
  // as PNG in the same task, so live views and their screens are untouched.
  function renderThumbs(ids, size) {
    const px = Math.max(16, Math.round(size * 2)), out = {};
    resize();
    if (!thumbInst) thumbInst = buildDuck(tds, shared, 'thumb');
    const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d');
    if (!overlay.active) ensureBuffer(Math.max(px, CW), Math.max(px, CH), false);
    const s = Math.min(px, CW, CH);
    renderer.setScissorTest(true); renderer.setClearColor(0x000000, 0);
    for (const id of ids) {
      const key = id + '@' + px; if (thumbCache.has(key)) { out[id] = thumbCache.get(key); continue; }
      tds.wear = COSMETICS.includes(id) ? [id] : []; thumbInst.applyWear(); thumbInst.update(0, { width: 1, height: 1 }, 2);
      renderer.setViewport(0, CH - s, s, s); renderer.setScissor(0, CH - s, s, s); renderer.clear(); setTone(thumbInst);
      renderer.render(thumbInst.scene, thumbInst.camera);
      g.clearRect(0, 0, px, px); g.drawImage(canvas, 0, 0, s, s, 0, 0, px, px);
      const url = c.toDataURL('image/png'); thumbCache.set(key, url); out[id] = url;
    }
    renderer.setScissorTest(false);
    return out;
  }

  const api = {
    attach(view, anchor) {
      const v = views[view]; if (!v || !anchor || disposed) return;
      if (v.anchor && v.anchor !== anchor) api.detach(view);
      if (v.anchor === anchor) return;
      if (!v.inst) v.inst = v.build();
      if (!v.screen) { v.screen = makeScreen(); v.ctx = v.screen.getContext('2d'); }
      v.saved = { position: anchor.style.position, isolation: anchor.style.isolation };
      if (getComputedStyle(anchor).position === 'static') anchor.style.position = 'relative';
      anchor.style.isolation = 'isolate'; anchor.prepend(v.screen);
      v.anchor = anchor; v.inView = true; if (io) io.observe(anchor);
      if (v.inst.onAttach) v.inst.onAttach(anchor);
      wake();
    },
    detach(view) {
      const v = views[view]; if (!v || !v.anchor) return;
      if (io) io.unobserve(v.anchor); if (v.inst && v.inst.onDetach) v.inst.onDetach(v.anchor);
      if (v.screen) v.screen.remove();
      if (v.saved) { v.anchor.style.position = v.saved.position; v.anchor.style.isolation = v.saved.isolation; v.saved = null; }
      v.anchor = null; wake();
    },
    world: {
      set(s = {}) {
        if ('energy' in s) ws.energy = clamp(+s.energy || 0, 0, 1.5);
        if ('combo' in s) ws.combo = Math.max(0, +s.combo || 0);
        if ('goldSun' in s) ws.goldSun = !!s.goldSun;
        if ('theme' in s && THEMES[s.theme]) ws.theme = s.theme;
        wake();
      },
      pulse(kind = 'solve') { ws.pulseKind = kind === 'crit' ? 'crit' : 'solve'; ws.pulseT = 0; wake(); },
      turbo(ms = 10000) { ws.turboUntil = performance.now() + Math.max(0, +ms || 0); wake(); },
      tilt(dx = 0, dy = 0) { ws.tilt.x = clamp(+dx || 0, -1, 1); ws.tilt.y = clamp(+dy || 0, -1, 1); },
    },
    duck: {
      mood(m) { if (!MOODS.includes(m)) return; ds.mood = m; ds.moodT = 0; wake(); },
      wear(items = []) { ds.wear = (items || []).filter(i => COSMETICS.includes(i)); if (views.duck.inst) views.duck.inst.applyWear(); wake(); },
      onTap(cb) { ds.tapCb = typeof cb === 'function' ? cb : null; },
    },
    wardrobe: {
      preview(items = []) {
        const next = (items || []).filter(i => COSMETICS.includes(i));
        const changed = next.join() !== wds.wear.join(); wds.wear = next;
        if (views.wardrobe.inst) views.wardrobe.inst.applyWear();
        if (changed) { wds.mood = 'happy'; wds.moodT = 0; }
        wake();
      },
      spin(dx = 0) {                                                  // dx in CSS px of horizontal drag
        const a = (+dx || 0) * 0.014; wds.nudge += a; wds.held = performance.now();
        wds.spinV = clamp(wds.spinV * 0.5 + a * 30, -8, 8); wake();
      },
    },
    crystals: {
      set(items = []) {
        const next = (items || []).map(it => ({ id: String(it.id), phase: clamp(+it.phase || 0, 0, 6), state: ['locked', 'partial', 'unlocked'].includes(it.state) ? it.state : 'locked', progress: clamp(+it.progress || 0, 0, 1) }));
        const same = next.length === cs.items.length && next.every((it, i) => it.id === cs.items[i].id && it.phase === cs.items[i].phase);
        cs.items = next;
        if (views.crystals.inst) (same ? views.crystals.inst.apply : views.crystals.inst.rebuild)();
        wake();
      },
      spin(dx = 0) { cs.spinV = clamp(cs.spinV + (+dx || 0) * 0.012, -6, 6); wake(); },
      highlight(id) { cs.highlight = id == null ? null : String(id); wake(); },
    },
    thumbnails(ids = [], size = 112) {
      if (disposed) return Promise.resolve({});
      const list2 = (ids || []).map(String);
      const p = chain.then(() => new Promise(res => {
        const go = () => { if (disposed) return res({}); try { res(renderThumbs(list2, Math.max(16, +size || 112))); } catch (e) { res({}); } };
        if (overlay.active) setTimeout(go, 100); else go();
      }));
      chain = p.catch(() => {}); return p;
    },
    celebrate(kind, o = {}) {
      if (disposed || paused) return Promise.resolve();
      const p = chain.then(() => runCelebration(kind, o)); chain = p.catch(() => {}); return p;
    },
    pause() { paused = true; sleep(); },
    resume() { paused = false; wake(); },
    dispose() {
      if (disposed) return; disposed = true; sleep();
      if (overlay.active) overlay.finish();
      for (const k in views) { const v = views[k]; if (v.anchor) api.detach(k); if (v.inst) disposeTree(v.inst.scene); v.inst = null; }
      if (thumbInst) disposeTree(thumbInst.scene); thumbCache.clear();
      disposeTree(overlay.scene); if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      for (const k in shared) if (shared[k]) shared[k].dispose();
      canvas.removeEventListener('webglcontextlost', onLost);
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* already lost */ }
      canvas.remove();
    },
  };
  return api;
}
