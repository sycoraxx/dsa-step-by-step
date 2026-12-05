// fx3d.js: synthwave 3D effects for "DSA Step by Step" (three.js r180, self-hosted).
// Contract: FX_CONTRACT.md. ONE WebGL context on one fixed, full-viewport canvas. Each view
// (world / duck / crystals) is scissor-rendered at the on-screen rect of its DOM anchor and then
// blitted into a small 2D "screen" canvas inside that anchor (z-index -1 in an isolated stacking
// context), so it shows above the anchor's own background but below its text, and never hides
// behind other cards. The WebGL canvas itself is only visible during celebrations (≤ 2 s, full
// screen, on top). No network, no other dependencies.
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
const easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const C = h => new THREE.Color(h);
const damp = (dt, k) => 1 - Math.exp(-dt * k);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.55, metalness: 0, ...o });
const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };

function canvasTexture(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTexture = () => canvasTexture(64, (g, s) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.22, 'rgba(255,255,255,.6)');
  gr.addColorStop(0.55, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
});
const zTexture = () => canvasTexture(64, (g, s) => {
  g.font = 'bold 46px "JetBrains Mono", ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = '#ff5fc8'; g.shadowBlur = 10; g.fillStyle = '#e9e2f5'; g.fillText('Z', s / 2, s / 2 + 2);
});
const stripeTexture = () => canvasTexture(64, (g, s) => {
  const cols = ['#ff5fc8', '#5fe3ff', '#ffd86b'];
  g.fillStyle = cols[0]; g.fillRect(0, 0, s, s);
  for (let i = -s, k = 0; i < s * 2; i += 12, k++) { g.fillStyle = cols[k % 3]; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 12, 0); g.lineTo(i + 12 - s, s); g.lineTo(i - s, s); g.fill(); }
});

function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) { for (const k in m) { const v = m[k]; if (v && v.isTexture && !v.userData.shared) v.dispose(); } m.dispose(); }
  });
}

// Thick neon edges: one instanced cylinder per edge (+ a soft halo pass). Lines are 1px in WebGL.
function tubeEdges(geo, color, r = 0.035, halo = true) {
  const edges = new THREE.EdgesGeometry(geo, 1); const p = edges.attributes.position; const n = p.count / 2;
  const g = new THREE.Group(); const cyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  const make = (rad, mat) => {
    const im = new THREE.InstancedMesh(cyl.clone(), mat, n); const m = new THREE.Matrix4(); const q = new THREE.Quaternion();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      a.fromBufferAttribute(p, i * 2); b.fromBufferAttribute(p, i * 2 + 1);
      const d = b.clone().sub(a); const len = d.length(); q.setFromUnitVectors(up, d.normalize());
      im.setMatrixAt(i, m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(rad, len, rad)));
    }
    im.instanceMatrix.needsUpdate = true; return im;
  };
  g.add(make(r, basic(color)));
  if (halo) g.add(make(r * 3.2, basic(color, { ...additive, opacity: 0.22 })));
  edges.dispose(); cyl.dispose(); return g;
}

// Additive particle burst. dir(): returns a velocity Vector3. Returns { points, step(dt, alpha) }.
function burst(tex, n, origin, colors, dir, { size = 0.16, gravity = 6 } = {}) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) {
    pos.set([origin.x, origin.y, origin.z], i * 3); vel.push(dir(i));
    const c = C(colors[i % colors.length]); col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size, map: tex, vertexColors: true, ...additive, opacity: 1 });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false;
  return { points, step(dt, alpha) {
    for (let i = 0; i < n; i++) { const v = vel[i]; v.y -= gravity * dt; v.multiplyScalar(1 - 0.9 * dt); pos[i * 3] += v.x * dt; pos[i * 3 + 1] += v.y * dt; pos[i * 3 + 2] += v.z * dt; }
    geo.attributes.position.needsUpdate = true; mat.opacity = alpha;
  } };
}
const randDir = (min, max) => () => new THREE.Vector3().randomDirection().multiplyScalar(lerp(min, max, Math.random()));

// GLSL shared by the world shaders. ShaderMaterial in three converts this GLSL1 style for WebGL2.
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
    pulseC: { value: C(th.pulse) }, uOffset: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1 }, uPulseZ: { value: -300 }, uPulseA: { value: 0 },
  };
  scene.fog = new THREE.Fog(th.haze, 40, 150);

  // Sky: vertical gradient with a warm haze band at the horizon.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(900, 300), new THREE.ShaderMaterial({
    uniforms: { haze: U.haze, sky: U.sky, glowC: U.glowC }, depthWrite: false,
    vertexShader: `varying float vY; void main(){ vY = (modelMatrix * vec4(position,1.0)).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 haze; uniform vec3 sky; uniform vec3 glowC; varying float vY;
void main(){
  float h = clamp((vY + 6.0) / 80.0, 0.0, 1.0);
  vec3 c = mix(haze, sky, smoothstep(0.0, 1.0, pow(h, 0.55)));
  c += glowC * 0.09 * exp(-pow((vY - 2.0) / 7.0, 2.0));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
  }));
  sky.position.set(0, 70, -160); scene.add(sky);

  // Stars.
  const sp = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) sp.set([(Math.random() - 0.5) * 520, 22 + Math.random() * 150, -150], i * 3);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#e9e2f5', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.7, fog: false, depthWrite: false }));
  scene.add(stars);

  // Sun: gradient disc with horizontal cut-out stripes that drift down; glow halo behind.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.ShaderMaterial({
    uniforms: { glowC: U.glowC }, ...additive, vertexShader: VS_UV,
    fragmentShader: `uniform vec3 glowC; varying vec2 vUv;
void main(){ float r = length(vUv * 2.0 - 1.0); float a = pow(max(0.0, 1.0 - r), 2.4) * 0.6; gl_FragColor = vec4(glowC * a, a);
  #include <colorspace_fragment>
}`,
  }));
  glow.position.set(0, 10, -136); scene.add(glow);
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), new THREE.ShaderMaterial({
    uniforms: { top: U.sunTop, bot: U.sunBot, uTime: U.uTime }, transparent: true, depthWrite: false, vertexShader: VS_UV,
    fragmentShader: `uniform vec3 top; uniform vec3 bot; uniform float uTime; varying vec2 vUv;
void main(){
  vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float y = vUv.y; vec3 c = mix(bot, top, smoothstep(0.12, 0.95, y));
  float s = 0.58 - y;
  if (s > 0.0) { float ph = fract(y * 11.0 + uTime * 0.22); if (ph < s * 1.25 + 0.05) discard; }
  gl_FragColor = vec4(c * 1.12, smoothstep(1.0, 0.985, r));
  #include <colorspace_fragment>
}`,
  }));
  sun.position.set(0, 10, -135); scene.add(sun);

  // Low-poly mountains: dark fill + neon wireframe, with a gap in the middle for the sun.
  const mg = new THREE.PlaneGeometry(300, 28, 72, 4); mg.rotateX(-Math.PI / 2);
  const mp = mg.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i), z = mp.getZ(i), back = (14 - z) / 28;
    const n = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    mp.setY(i, smooth(10, 34, Math.abs(x)) * back * (5 + 15 * n * n) * (0.65 + 0.35 * Math.sin(x * 0.06)));
  }
  mg.computeVertexNormals();
  const mtnFill = new THREE.Mesh(mg, basic('#120a1d', { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  const mtnWireMat = basic(th.mtn, { wireframe: true, transparent: true, opacity: 0.42 });
  const mtnWire = new THREE.Mesh(mg, mtnWireMat);
  mtnFill.position.z = mtnWire.position.z = -100; scene.add(mtnFill, mtnWire);

  // Terrain: shader-drawn anti-aliased grid on a periodic value-noise heightfield (period 256 in z,
  // so the scroll offset wraps seamlessly). Flat "road" in the middle, hills to the sides.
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
  vec2 g = gd / fw; float ln = 1.0 - min(min(g.x, g.y), 1.0);
  vec2 g2 = gd / (fw * 4.0); float halo = 1.0 - min(min(g2.x, g2.y), 1.0);
  float alias = 1.0 - smoothstep(0.25, 0.7, max(fw.x, fw.y));
  float hc = clamp(vH / 3.4, 0.0, 1.0); vec3 lc = mix(line, line2, hc);
  float nearK = 1.0 - smoothstep(12.0, 85.0, vD);
  vec3 c = fill * (0.85 + 0.5 * hc) + lc * (ln * 1.3 + halo * 0.3) * uGlow * alias * (0.4 + 0.6 * nearK);
  float band = exp(-pow((vZ - uPulseZ) * 0.42, 2.0)) * uPulseA;
  c += pulseC * band * (0.3 + ln * 1.7 * alias);
  c = mix(c, haze, smoothstep(16.0, 92.0, vD));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
  }));
  scene.add(terrain);

  const tilt = { x: 0, y: 0 }; let t = 0, turboK = 0;
  const colorKeys = ['line', 'line2', 'fill', 'haze', 'sky', 'sunTop', 'sunBot'];
  const tmp = new THREE.Color();
  return {
    scene, camera,
    update(dt, r) {
      t += dt; U.uTime.value = t;
      // themes / gold sun: ease uniforms toward targets
      const T = THEMES[ws.theme] || THEMES.sunset; const k = damp(dt, 4);
      for (const key of colorKeys) U[key].value.lerp(tmp.set(ws.goldSun && GOLD[key] ? GOLD[key] : T[key]), k);
      U.glowC.value.lerp(tmp.set(ws.goldSun ? GOLD.glow : T.glow), k);
      mtnWireMat.color.lerp(tmp.set(T.mtn), k); scene.fog.color.copy(U.haze.value);
      // speed, glow, turbo, pulse
      if (ws.turboUntil > performance.now()) turboK = Math.min(1, turboK + dt * 2.5); else turboK = Math.max(0, turboK - dt * 1.5);
      const speed = (2.2 + ws.energy * 4.5 + Math.min(ws.combo, 8) * 0.5) * (1 + 5 * turboK);
      U.uOffset.value = (U.uOffset.value + speed * dt) % 256;
      U.uGlow.value = 0.8 + ws.energy * 0.4 + turboK * 0.7;
      if (ws.pulseT >= 0) {
        ws.pulseT += dt; const p = ws.pulseT / 1.1;
        U.uPulseZ.value = lerp(-95, 12, easeInOut(Math.min(p, 1)));
        U.uPulseA.value = (ws.pulseKind === 'crit' ? 2.0 : 1.2) * (1 - smooth(0.75, 1, p));
        U.pulseC.value.set(ws.pulseKind === 'crit' ? '#ffd86b' : T.pulse);
        if (p >= 1) { ws.pulseT = -1; U.uPulseA.value = 0; }
      }
      stars.material.opacity = 0.55 + 0.2 * Math.sin(t * 0.7);
      // camera: keep ~76° horizontal FOV, horizon at ~60% height, gentle parallax
      const aspect = r.width / r.height; tilt.x = lerp(tilt.x, ws.tilt.x, damp(dt, 3)); tilt.y = lerp(tilt.y, ws.tilt.y, damp(dt, 3));
      let vf = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(38)) / aspect));
      vf = clamp(vf, 24, 58) + turboK * 10;
      camera.fov = vf; camera.aspect = aspect; camera.updateProjectionMatrix();
      const f = clamp(0.58 + (aspect - 2) * 0.04, 0.58, 0.72);
      camera.position.set(tilt.x * 0.9, 1.6 + tilt.y * 0.3, 6);
      camera.rotation.set(THREE.MathUtils.degToRad(-1 + (f - 0.5) * vf + tilt.y * 1.5), -tilt.x * 0.06, 0);
    },
  };
}

// ---------------------------------------------------------------- view: Quack the rubber duck
function buildDuck(ds, shared) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.set(0, 1.45, 8.1); camera.lookAt(0, 1.15, 0);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x2a1238, 1.6));
  const key = new THREE.DirectionalLight(0xfff0dd, 2.6); key.position.set(2.5, 4, 4); scene.add(key);
  const rimP = new THREE.PointLight(0xff5fc8, 5, 0, 0); rimP.position.set(-2.8, 2.4, -2.6); scene.add(rimP);
  const rimC = new THREE.PointLight(0x5fe3ff, 3.5, 0, 0); rimC.position.set(3, 1, -2.8); scene.add(rimC);

  const BASE_YAW = 0.5;
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); root.add(body);
  const yellow = std('#ffd86b', { emissive: '#4a3300', emissiveIntensity: 1 }), orange = std('#ff8a3d', { emissive: '#4a1a00' }), dark = std('#1a1022', { roughness: 0.25 });
  const torso = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), yellow); torso.scale.set(1, 0.8, 1.18); torso.position.set(0, 0.74, -0.05); body.add(torso);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 5), yellow); tail.position.set(0, 1.08, -1.12); tail.rotation.x = -1.0; body.add(tail);
  const wings = [-1, 1].map(s => {
    const pivot = new THREE.Group(); pivot.position.set(0.9 * s, 1.02, -0.05);
    const w = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), yellow); w.scale.set(0.24, 0.58, 0.82); w.position.set(0.06 * s, -0.3, 0);
    pivot.add(w); body.add(pivot); return pivot;
  });
  const neck = new THREE.Group(); neck.position.set(0, 1.27, 0.38); body.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0.46, 0.1); head.scale.setScalar(1.12); neck.add(head);   // big head = cute
  head.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), yellow));
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.46, 6), orange);
  beak.rotation.x = Math.PI / 2; beak.scale.set(1.3, 1, 0.6); beak.position.set(0, -0.1, 0.62); head.add(beak);
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), dark); e.position.set(0.25 * s, 0.13, 0.5); head.add(e); eyes.push(e);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), basic('#ffffff')); hl.position.set(0.03, 0.04, 0.075); e.add(hl);
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), basic('#ff7ab8', { transparent: true, opacity: 0.55 }));
    cheek.position.set(0.39 * s, -0.07, 0.43); cheek.rotation.y = 0.75 * s; head.add(cheek);
  }
  // pedestal: neon ring + soft glow disc
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 48), basic('#ff5fc8', { map: shared.glow, ...additive, opacity: 0.55 }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.02; scene.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.03, 8, 72), basic('#5fe3ff'));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.04; scene.add(ring);

  // Cosmetics: built lazily, each returns [object, parent] pairs.
  const P = { head, body };
  const B = {
    sunglasses() {
      const g = new THREE.Group(), lens = std('#0d0814', { roughness: 0.12, metalness: 0.5 }), rim = basic('#ff5fc8');
      for (const s of [-1, 1]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.18, 0.05), lens); l.position.set(0.21 * s, 0.14, 0.6); l.rotation.y = 0.3 * s; g.add(l);
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.035, 0.06), rim); top.position.set(0.21 * s, 0.235, 0.6); top.rotation.y = 0.3 * s; g.add(top);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.42), lens); arm.position.set(0.5 * s, 0.2, 0.33); arm.rotation.y = -0.25 * s; g.add(arm);
      }
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.04), lens); br.position.set(0, 0.2, 0.66); g.add(br);
      return [[g, 'head']];
    },
    'pixel-shades'() {
      const g = new THREE.Group(), px = 0.058, cube = new THREE.BoxGeometry(px, px, px * 0.8), blk = basic('#07040b'), wht = basic('#ffffff');
      const put = (cx, cy, m) => { const c = new THREE.Mesh(cube, m); c.position.set(cx * px, cy * px, 0); g.add(c); };
      for (let x = -5; x <= 5; x++) put(x, 1, blk);                       // top bar
      for (const s of [-1, 1]) for (let x = 1; x <= 4; x++) for (let y = -1; y <= 0; y++) {
        const white = (x === 2 && y === 0) || (x === 3 && y === -1); put(s * x, y, white ? wht : blk);
      }
      g.position.set(0, 0.13, 0.66); return [[g, 'head']];
    },
    headphones() {
      const g = new THREE.Group(), band = std('#2a1f3a', { emissive: '#ff5fc8', emissiveIntensity: 0.25 }), cupM = std('#ff5fc8', { emissive: '#ff5fc8', emissiveIntensity: 0.35 });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.045, 8, 28, Math.PI), band); arc.position.y = 0.05; g.add(arc);
      for (const s of [-1, 1]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.13, 16), cupM); cup.rotation.z = Math.PI / 2; cup.position.set(0.68 * s, 0.03, 0); g.add(cup);
        const lit = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 6, 20), basic('#5fe3ff')); lit.rotation.y = Math.PI / 2; lit.position.set(0.755 * s, 0.03, 0); g.add(lit);
      }
      return [[g, 'head']];
    },
    hoodie() {
      const vio = std('#8f7cff', { side: THREE.DoubleSide });
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.74, 18, 14, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0, 2.05), vio);
      hood.position.set(0, 0.04, -0.05);
      const g = new THREE.Group();
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.14, 8, 20), vio); collar.rotation.x = Math.PI / 2; collar.position.set(0, 1.24, 0.3); g.add(collar);
      for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6), basic('#e9e2f5')); st.position.set(0.13 * s, 1.03, 0.8); g.add(st); }
      return [[hood, 'head'], [g, 'body']];
    },
    visor() {
      const g = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.2, 28, 1, true, -1.1, 2.2), basic('#5fe3ff', { ...additive, opacity: 0.5, side: THREE.DoubleSide }));
      g.add(glass);
      for (const y of [0.1, -0.1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.69, 0.025, 28, 1, true, -1.1, 2.2), basic('#bff6ff', { side: THREE.DoubleSide })); e.position.y = y; g.add(e); }
      g.position.y = 0.14; return [[g, 'head']];
    },
    crown() {
      const g = new THREE.Group(), gold = std('#ffb84d', { metalness: 0.6, roughness: 0.3, emissive: '#7a3d00', emissiveIntensity: 0.45, side: THREE.DoubleSide });
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.2, 10, 1, true), gold));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), gold); sp.position.set(Math.sin(a) * 0.35, 0.18, Math.cos(a) * 0.35); g.add(sp);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), basic('#ff5fc8')); tip.position.set(Math.sin(a) * 0.35, 0.3, Math.cos(a) * 0.35); g.add(tip);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), basic('#5fe3ff')); gem.position.set(0, 0, 0.38); g.add(gem);
      g.position.y = 0.66; return [[g, 'head']];
    },
    'party-hat'() {
      const tex = stripeTexture(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 1);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 18), std('#ffffff', { map: tex, flatShading: false }));
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), basic('#ffd86b')); pom.position.y = 0.33; cone.add(pom);
      cone.position.set(0.05, 0.86, 0); cone.rotation.z = -0.18; return [[cone, 'head']];
    },
    scarf() {
      const g = new THREE.Group(), pink = std('#ff5c8a');
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.11, 8, 22), pink); loop.rotation.x = Math.PI / 2; loop.position.set(0, 1.22, 0.32); g.add(loop);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.03, 6, 22), basic('#5fe3ff')); band.rotation.x = Math.PI / 2; band.position.set(0, 1.29, 0.32); g.add(band);
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.07), pink); end.position.set(0.3, 0.97, 0.8); end.rotation.set(-0.2, 0, 0.25); g.add(end);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.05, 0.075), basic('#5fe3ff')); fr.position.set(0, -0.26, 0); end.add(fr);
      return [[g, 'body']];
    },
    cape() {
      const geo = new THREE.PlaneGeometry(1.55, 1.4, 6, 6); const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); p.setZ(i, -0.35 * Math.pow((0.7 - y) / 1.4, 2) + 0.18 * x * x); }
      geo.computeVertexNormals();
      const cape = new THREE.Mesh(geo, std('#ff5c8a', { side: THREE.DoubleSide }));
      cape.position.set(0, 0.78, -1.0); cape.rotation.x = 0.32;
      const g = new THREE.Group(); g.add(cape); g.userData.cape = cape;
      const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), std('#ffd86b', { emissive: '#ffb84d', emissiveIntensity: 0.6 })); clasp.position.set(0, 1.25, 0.66); g.add(clasp);
      return [[g, 'body']];
    },
  };
  const built = {};
  function applyWear() {
    for (const id of COSMETICS) {
      const on = ds.wear.includes(id);
      if (on && !built[id]) { built[id] = B[id](); for (const [o, par] of built[id]) P[par].add(o); }
      if (built[id]) for (const [o] of built[id]) o.visible = on;
    }
  }
  applyWear();

  // Zzz sprites for "sleepy".
  const zMat = () => new THREE.SpriteMaterial({ map: shared.z, transparent: true, depthWrite: false, opacity: 0 });
  const zs = [0, 1, 2].map(() => { const s = new THREE.Sprite(zMat()); s.visible = false; s.userData.life = -1; scene.add(s); return s; });
  let zTimer = 0;

  let t = 0, blinkIn = 2.5, blinkT = -1, tapT = 1;
  const anim = { yaw: BASE_YAW };
  return {
    scene, camera, applyWear,
    tap() { tapT = 0; },
    onAttach(anchor) { this._h = () => { tapT = 0; ds.tapCb && ds.tapCb(); }; anchor.addEventListener('click', this._h); },
    onDetach(anchor) { if (this._h) anchor.removeEventListener('click', this._h); },
    update(dt, r) {
      t += dt; ds.moodT += dt; camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
      const m = ds.mood, mt = ds.moodT;
      let bob = Math.sin(t * 2.2) * 0.045, yaw = BASE_YAW + Math.sin(t * 0.6) * 0.08, sx = 1, sy = 1, hop = 0, roll = Math.sin(t * 1.3) * 0.03;
      let headX = 0, headZ = 0, wl = 0.05 + Math.sin(t * 2.2) * 0.04, wr = wl, eyeY = 1;
      if (m === 'happy') {
        const p = mt / 1.15; if (p >= 1) { ds.mood = 'idle'; ds.moodT = 0; }
        else { yaw += easeInOut(p) * Math.PI * 2; const s = Math.sin(p * Math.PI * 3) * (1 - p) * 0.22; sy = 1 + s; sx = 1 - s * 0.5; hop = Math.sin(p * Math.PI) * 0.4; wl = wr = 0.3 + Math.abs(Math.sin(p * Math.PI * 6)) * 0.8; }
      } else if (m === 'sleepy') {
        bob *= 0.5; headX = 0.4; eyeY = 0.25; wl = wr = 0;
        zTimer -= dt; if (zTimer <= 0) { zTimer = 0.9; const z = zs.find(s => s.userData.life < 0); if (z) { z.userData.life = 0; z.visible = true; } }
      } else if (m === 'dance') {
        if (mt > 3.2) { ds.mood = 'idle'; ds.moodT = 0; }
        hop = Math.abs(Math.sin(t * 7)) * 0.24; roll = Math.sin(t * 7) * 0.16; yaw += Math.sin(t * 3.5) * 0.6; wl = 0.4 + Math.sin(t * 14) * 0.5; wr = 0.4 - Math.sin(t * 14) * 0.5; headZ = Math.sin(t * 7) * 0.15;
      } else if (m === 'think') {
        headZ = 0.3; headX = -0.14; roll = Math.sin(t * 0.9) * 0.05; wr = 0.35;
      } else if (m === 'wave') {
        if (mt > 1.8) { ds.mood = 'idle'; ds.moodT = 0; }
        wr = (2.35 + Math.sin(mt * 13) * 0.4) * (1 - smooth(1.4, 1.8, mt)); headZ = -0.12;
      }
      if (tapT < 0.38) { tapT += dt; const k = Math.sin((tapT / 0.38) * Math.PI); sy *= 1 - 0.2 * k; sx *= 1 + 0.13 * k; hop += k * 0.1; }
      // blink (not while sleepy)
      if (m !== 'sleepy') { blinkIn -= dt; if (blinkIn <= 0) { blinkT = 0; blinkIn = 2.4 + Math.random() * 2.8; } if (blinkT >= 0) { blinkT += dt; eyeY = blinkT < 0.13 ? 0.12 : 1; if (blinkT > 0.13) blinkT = -1; } }
      anim.yaw = lerp(anim.yaw, yaw, m === 'happy' ? 1 : damp(dt, 6));
      root.position.y = bob + hop; root.rotation.y = anim.yaw; root.rotation.z = roll;
      body.scale.set(sx, sy, sx);
      neck.rotation.x = lerp(neck.rotation.x, headX, damp(dt, 5)); neck.rotation.z = lerp(neck.rotation.z, headZ, damp(dt, 5));
      wings[0].rotation.z = lerp(wings[0].rotation.z, -wl, damp(dt, 12)); wings[1].rotation.z = lerp(wings[1].rotation.z, wr, damp(dt, 12));
      for (const e of eyes) e.scale.y = lerp(e.scale.y, eyeY, damp(dt, 25));
      if (built.cape) built.cape[0][0].userData.cape.rotation.x = 0.32 + Math.sin(t * 2.1) * 0.05 + hop * 0.4;
      for (const z of zs) {
        if (z.userData.life < 0) continue; const L = (z.userData.life += dt) / 2.4;
        if (L >= 1 || m !== 'sleepy' && L > 0.2) { z.userData.life = -1; z.visible = false; continue; }
        z.position.set(0.55 + L * 0.5 + Math.sin(L * 6) * 0.08, 2.05 + L * 0.8, 0.2); z.scale.setScalar(0.22 + L * 0.3); z.material.opacity = Math.sin(L * Math.PI) * 0.95;
      }
      ring.material.color.setHSL(0.52 + 0.04 * Math.sin(t), 1, 0.68);
    },
  };
}

// ---------------------------------------------------------------- view: crystal collection
function buildCrystals(cs, shared) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 2, 0.1, 80);
  camera.position.set(0, 2.5, 9.2); camera.lookAt(0, 0.1, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1028, 1.1));
  const kl = new THREE.DirectionalLight(0xffffff, 1.6); kl.position.set(2, 5, 6); scene.add(kl);
  const R = 3.3;
  const ring = new THREE.Group(); scene.add(ring);
  const path = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => new THREE.Vector3(Math.cos(i / 96 * Math.PI * 2) * R, 0, Math.sin(i / 96 * Math.PI * 2) * R))),
    new THREE.LineBasicMaterial({ color: '#8f7cff', transparent: true, opacity: 0.22 }));
  ring.add(path);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R * 1.5, 48), basic('#8f7cff', { map: shared.glow, ...additive, opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.7; scene.add(floor);

  const GEOS = [
    () => new THREE.OctahedronGeometry(0.32),
    () => new THREE.IcosahedronGeometry(0.3, 0),
    () => new THREE.DodecahedronGeometry(0.3, 0),
    () => new THREE.TetrahedronGeometry(0.38),
    () => new THREE.LatheGeometry([new THREE.Vector2(0, -0.4), new THREE.Vector2(0.3, 0.04), new THREE.Vector2(0.2, 0.18), new THREE.Vector2(0, 0.2)], 8),
    () => new THREE.OctahedronGeometry(0.3).scale(0.7, 1.35, 0.7),
    () => new THREE.IcosahedronGeometry(0.28, 0).scale(1, 1.3, 1),
  ];
  let gems = [], links = new THREE.Group(); ring.add(links);
  const tmp = new THREE.Color();

  function rebuild() {
    for (const g of gems) { ring.remove(g); disposeTree(g); }
    gems = [];
    const items = cs.items, n = items.length; if (!n) { relink(); return; }
    let gaps = 0; for (let i = 1; i < n; i++) if (items[i].phase !== items[i - 1].phase) gaps++;
    const step = (Math.PI * 2) / (n + gaps * 0.9); let a = 0;
    items.forEach((it, i) => {
      if (i > 0 && it.phase !== items[i - 1].phase) a += step * 0.9;
      const ph = clamp(it.phase | 0, 0, 6), col = PHASE_COLORS[ph], geo = GEOS[ph]().scale(0.85, 0.85, 0.85);
      const g = new THREE.Group(); g.position.set(Math.cos(a) * R, Math.sin(a * 3) * 0.22, Math.sin(a) * R);
      const fill = new THREE.Mesh(geo, std(col, { emissive: col, emissiveIntensity: 0.5, transparent: true, opacity: 0.9, roughness: 0.25, metalness: 0.1 }));
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 1 }));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: shared.glow, color: col, ...additive, opacity: 0 })); glow.scale.setScalar(1.5);
      g.add(fill, edges, glow);
      g.userData = { id: it.id, phase: ph, col, fill, edges, glow, spin: Math.random() * 6, scale: 1, a };
      ring.add(g); gems.push(g); a += step;
    });
    apply();
  }
  function apply() {
    cs.items.forEach((it, i) => {
      const u = gems[i] && gems[i].userData; if (!u) return; const p = clamp(+it.progress || 0, 0, 1);
      u.state = it.state; u.p = p;
      if (it.state === 'locked') {
        u.fill.visible = false; u.edges.material.color.set(u.col).multiplyScalar(0.7); u.edges.material.opacity = 0.32; u.glowBase = 0; u.baseScale = 0.78;
      } else if (it.state === 'partial') {
        u.fill.visible = true; u.fill.material.opacity = 0.25 + 0.45 * p; u.fill.material.emissiveIntensity = 0.12 + 0.5 * p;
        u.edges.material.color.set(u.col); u.edges.material.opacity = 0.55 + 0.35 * p; u.glowBase = 0.1 + 0.25 * p; u.baseScale = 0.86 + 0.14 * p;
      } else {
        u.fill.visible = true; u.fill.material.opacity = 0.94; u.fill.material.emissiveIntensity = 0.9;
        u.edges.material.color.set(u.col).lerp(tmp.set('#ffffff'), 0.45); u.edges.material.opacity = 1; u.glowBase = 0.6; u.baseScale = 1;
      }
    });
    relink();
  }
  function relink() {
    for (const c of [...links.children]) { links.remove(c); disposeTree(c); }
    for (let ph = 0; ph < 7; ph++) {
      const gs = gems.filter(g => g.userData.phase === ph);
      if (gs.length < 2 || !gs.every(g => g.userData.state === 'unlocked')) continue;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(gs.map(g => g.position.clone())),
        new THREE.LineBasicMaterial({ color: PHASE_COLORS[ph], ...additive, opacity: 0.8 }));
      links.add(line);
    }
  }
  rebuild();
  let t = 0;
  return {
    scene, camera, rebuild, apply,
    update(dt, r) {
      t += dt; camera.aspect = r.width / r.height;
      camera.fov = camera.aspect < 1.2 ? 46 : 34; camera.updateProjectionMatrix();
      ring.rotation.y += (0.14 + cs.spinV) * dt; cs.spinV *= Math.exp(-dt * 1.8);
      for (const g of gems) {
        const u = g.userData, hi = cs.highlight === u.id;
        u.spin += dt * (u.state === 'unlocked' ? 1.1 : 0.35); g.rotation.y = u.spin;
        g.position.y = Math.sin(u.a * 3) * 0.22 + (u.state === 'unlocked' ? Math.sin(t * 1.6 + u.a * 5) * 0.06 : 0);
        u.scale = lerp(u.scale, (u.baseScale || 1) * (hi ? 1.45 : 1), damp(dt, 8)); g.scale.setScalar(u.scale);
        u.glow.material.opacity = (u.glowBase || 0) * (u.state === 'unlocked' ? 0.85 + 0.15 * Math.sin(t * 2.4 + u.a * 7) : 1) + (hi ? 0.35 : 0);
      }
    },
  };
}

// ---------------------------------------------------------------- celebrations overlay
function makeOverlay(shared, size) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100); camera.position.set(0, 0, 10);
  const PAL = ['#ff5fc8', '#ffa45c', '#ffd86b', '#5fe3ff', '#8f7cff'];
  const o = { active: false, scrim: 0, scene, camera, token: 0 };
  let root = null, t = 0, dur = 0, upd = null, done = null;

  const KINDS = {
    levelup(opts) {
      const g = new THREE.Group(), col = opts.color || '#ff5fc8';
      const ico = new THREE.IcosahedronGeometry(1.25, 0);
      const trophy = new THREE.Group(); trophy.add(tubeEdges(ico, col, 0.035), new THREE.Mesh(ico, basic(col, { ...additive, opacity: 0.12 })));
      const inner = tubeEdges(new THREE.OctahedronGeometry(0.6), '#5fe3ff', 0.025); trophy.add(inner); g.add(trophy);
      const orbit = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.022, 6, 120), basic('#ffd86b', { ...additive, opacity: 0.8 })); orbit.rotation.x = 1.2; g.add(orbit);
      const shock = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.05, 72), basic(col, { ...additive, opacity: 0.8, side: THREE.DoubleSide })); g.add(shock);
      const b = burst(shared.glow, 240, new THREE.Vector3(), PAL, randDir(3.5, 9), { size: 0.18, gravity: 5 }); g.add(b.points);
      return { g, dur: 1.9, step(t, dt) {
        const s = t < 0.55 ? easeOutBack(t / 0.55) : 1 - smooth(1.45, 1.9, t);
        trophy.scale.setScalar(Math.max(0.001, s)); trophy.rotation.y += dt * 2.4; trophy.rotation.x += dt * 0.7; trophy.position.y = Math.sin(t * 3) * 0.1;
        inner.rotation.y -= dt * 4; orbit.rotation.z += dt * 1.5; orbit.scale.setScalar(Math.max(0.001, s));
        const sp = smooth(0, 0.8, t); shock.scale.setScalar(1 + sp * 5); shock.material.opacity = 0.8 * (1 - sp);
        b.step(dt, 1 - smooth(1.0, 1.9, t));
      } };
    },
    chest(opts) {
      const g = new THREE.Group(), col = opts.color || '#ffd86b';
      const chest = new THREE.Group(); chest.rotation.set(0.35, -0.45, 0); g.add(chest);
      const baseGeo = new THREE.BoxGeometry(2.2, 1.25, 1.5);
      chest.add(tubeEdges(baseGeo, col, 0.032), new THREE.Mesh(baseGeo, basic('#ffa45c', { ...additive, opacity: 0.1 })));
      const hinge = new THREE.Group(); hinge.position.set(0, 0.625, -0.75); chest.add(hinge);
      const lidGeo = new THREE.BoxGeometry(2.2, 0.36, 1.5); const lid = new THREE.Group(); lid.position.set(0, 0.18, 0.75);
      lid.add(tubeEdges(lidGeo, col, 0.032), new THREE.Mesh(lidGeo, basic('#ffa45c', { ...additive, opacity: 0.12 }))); hinge.add(lid);
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 6), new THREE.ShaderMaterial({
        uniforms: { c: { value: C(col) }, a: { value: 0 } }, ...additive, side: THREE.DoubleSide, vertexShader: VS_UV,
        fragmentShader: `uniform vec3 c; uniform float a; varying vec2 vUv;
void main(){ float k = (1.0 - vUv.y) * (1.0 - pow(abs(vUv.x * 2.0 - 1.0), 2.0)); gl_FragColor = vec4(c * k * a, k * a);
  #include <colorspace_fragment>
}`,
      }));
      beam.position.set(0, 3.6, 0); chest.add(beam);
      const b = burst(shared.glow, 200, new THREE.Vector3(0, 0.7, 0), ['#ffd86b', '#ff5fc8', '#5fe3ff', '#ffa45c'],
        () => new THREE.Vector3((Math.random() - 0.5) * 3.5, 5 + Math.random() * 5, (Math.random() - 0.5) * 3.5), { size: 0.15, gravity: 9 });
      b.points.visible = false; chest.add(b.points);
      return { g, dur: 2.0, step(t, dt) {
        const drop = t < 0.35 ? easeOutBack(t / 0.35) : 1; chest.position.y = (1 - drop) * 5 + (t > 0.35 && t < 0.5 ? Math.sin((t - 0.35) * 60) * 0.05 : 0);
        const op = smooth(0.42, 0.85, t); hinge.rotation.x = -easeOutBack(op) * 1.9;
        if (t > 0.5) { b.points.visible = true; b.step(dt, 1 - smooth(1.4, 2.0, t)); }
        beam.material.uniforms.a.value = smooth(0.5, 0.9, t) * (1 - smooth(1.5, 2.0, t)) * 0.9;
        beam.scale.y = 0.2 + smooth(0.5, 1.0, t) * 0.8; chest.rotation.y = -0.45 + Math.sin(t * 1.4) * 0.12;
        chest.scale.setScalar(1 - smooth(1.6, 2.0, t) * 0.3);
      } };
    },
    checkpoint(opts) {
      const g = new THREE.Group(), col = opts.color || '#ff5fc8';
      const geo = new THREE.OctahedronGeometry(0.6);
      const gem = new THREE.Group(); gem.add(tubeEdges(geo, col, 0.03), new THREE.Mesh(geo, basic(col, { ...additive, opacity: 0.35 }))); g.add(gem);
      const N = 48, tp = new Float32Array(N * 3), tc = new Float32Array(N * 3);
      const tgeo = new THREE.BufferGeometry(); tgeo.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tgeo.setAttribute('color', new THREE.BufferAttribute(tc, 3));
      const trail = new THREE.Points(tgeo, new THREE.PointsMaterial({ size: 0.32, map: shared.glow, vertexColors: true, ...additive })); trail.frustumCulled = false; g.add(trail);
      const p0 = new THREE.Vector3(0, -3.6, 0), p1 = new THREE.Vector3(-2.4, 1.2, 2), p2 = new THREE.Vector3(3.2, 3.0, -1);
      const cc = C(col); let head = 0; const cur = new THREE.Vector3();
      let b = null;
      for (let i = 0; i < N; i++) tp.set([p0.x, p0.y, p0.z], i * 3);
      return { g, dur: 1.85, step(t, dt) {
        const u = easeInOut(Math.min(1, t / 1.2));
        cur.set(0, 0, 0).addScaledVector(p0, (1 - u) * (1 - u)).addScaledVector(p1, 2 * u * (1 - u)).addScaledVector(p2, u * u);
        gem.position.copy(cur); gem.rotation.y += dt * 6; gem.rotation.x += dt * 2;
        gem.scale.setScalar(t < 1.2 ? 0.6 + Math.sin(Math.min(1, t / 1.2) * Math.PI) * 0.6 : Math.max(0.001, 1 - (t - 1.2) / 0.3));
        if (t < 1.25) { head = (head + 1) % N; tp.set([cur.x, cur.y, cur.z], head * 3); }
        for (let i = 0; i < N; i++) { const age = ((head - i + N) % N) / N; const k = Math.pow(1 - age, 2) * (1 - smooth(1.3, 1.85, t)); tc.set([cc.r * k, cc.g * k, cc.b * k], i * 3); }
        tgeo.attributes.position.needsUpdate = true; tgeo.attributes.color.needsUpdate = true;
        if (t >= 1.2 && !b) { b = burst(shared.glow, 120, cur.clone(), [col, '#ffffff', '#ffd86b'], randDir(2, 6), { size: 0.15, gravity: 3 }); g.add(b.points); }
        if (b) b.step(dt, 1 - smooth(1.4, 1.85, t));
      } };
    },
  };

  o.start = (kind, opts, cb) => {
    const k = (KINDS[kind] || KINDS.levelup)(opts || {});
    root = k.g; upd = k.step; dur = k.dur; t = 0; done = cb; scene.add(root); o.active = true; o.token++;
  };
  o.update = dt => {
    const [W, H] = size(); camera.aspect = W / Math.max(1, H); camera.fov = camera.aspect < 0.8 ? 62 : 50; camera.updateProjectionMatrix();
    t += dt; o.scrim = 0.5 * Math.min(1, t / 0.2) * (1 - smooth(dur - 0.35, dur, t));
    upd(t, dt); if (t >= dur) o.finish();
  };
  o.finish = () => {
    if (!o.active) return; o.active = false; o.scrim = 0;
    if (root) { scene.remove(root); disposeTree(root); root = null; }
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5));
  renderer.autoClear = false; renderer.setClearColor(0x000000, 0);
  document.body.insertBefore(canvas, document.body.firstChild);

  const shared = { glow: glowTexture(), z: zTexture() };
  shared.glow.userData.shared = shared.z.userData.shared = true;
  const ws = { energy: 0, combo: 0, goldSun: false, theme: 'sunset', turboUntil: 0, pulseT: -1, pulseKind: 'solve', tilt: { x: 0, y: 0 } };
  const ds = { mood: 'idle', moodT: 0, wear: [], tapCb: null };
  const cs = { items: [], spinV: 0, highlight: null };
  const views = {
    world: { build: () => buildWorld(ws), inst: null, anchor: null, inView: true },
    duck: { build: () => buildDuck(ds, shared), inst: null, anchor: null, inView: true },
    crystals: { build: () => buildCrystals(cs, shared), inst: null, anchor: null, inView: true },
  };
  let W = 0, H = 0;
  const overlay = makeOverlay(shared, () => [W, H]);
  let raf = 0, last = 0, paused = false, disposed = false, frameNo = 0, idle = 0;
  let probeFrames = 0; const probeSamples = []; let probeDone = !!globalThis.FX_DISABLE_PROBE;
  let chain = Promise.resolve();

  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
    for (const e of es) for (const k in views) if (views[k].anchor === e.target) views[k].inView = e.isIntersecting;
    wake();
  }) : null;

  function resize() { const w = window.innerWidth, h = window.innerHeight; if (w !== W || h !== H) { W = w; H = h; renderer.setSize(w, h, false); } }
  function wake() { if (!raf && !paused && !disposed && !document.hidden) { last = performance.now(); idle = 0; raf = requestAnimationFrame(frame); } }
  function sleep() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dtRaw = (now - last) / 1000; last = now;
    const dt = Math.min(0.05, Math.max(0, dtRaw)) * (globalThis.FX_TIME_SCALE ?? 1);   // FX_TIME_SCALE: test hook
    if (lowPower && (frameNo++ & 1)) return;                       // ~30 fps on low-power devices
    resize();
    const list = [];
    if (!overlay.active) for (const k in views) {
      const v = views[k]; if (!v.anchor || !v.inst || !v.inView) continue;
      const r = v.anchor.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.right <= 0 || r.top >= H || r.left >= W) continue;
      list.push([v, r]);
    }
    if (!list.length && !overlay.active) { if (++idle > 30) sleep(); return; }
    idle = 0; renderer.setScissorTest(true); renderer.setClearColor(0x000000, 0);
    const pr = renderer.getPixelRatio();
    for (const [v, r] of list) {
      const x = r.left, y = H - r.bottom;
      renderer.setViewport(x, y, r.width, r.height); renderer.setScissor(x, y, r.width, r.height);
      renderer.clear(); v.inst.update(dt, r); renderer.render(v.inst.scene, v.inst.camera);
      blit(v, r, pr);                                              // copy into the anchor's 2D screen
    }
    if (overlay.active) {
      renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
      overlay.update(dt);
      renderer.setClearColor(0x0e0a14, overlay.scrim); renderer.clear();
      if (overlay.active) renderer.render(overlay.scene, overlay.camera);
    }
    // fps probe: median of 30 frames after warm-up; < ~30 fps → fall back to the static version
    if (!probeDone && ++probeFrames > 12 && dtRaw < 0.25) {
      probeSamples.push(dtRaw * 1000);
      if (probeSamples.length >= 30) { probeDone = true; const s = probeSamples.sort((a, b) => a - b); if (s[15] > 34.5) fallback(); }
    }
  }

  // Per-anchor 2D "screen": copy the visible part of the view's rect from the WebGL canvas.
  function blit(v, r, pr) {
    const sc = v.screen; if (sc.parentNode !== v.anchor) v.anchor.prepend(sc);
    const w = Math.max(1, Math.round(r.width * pr)), h = Math.max(1, Math.round(r.height * pr));
    if (sc.width !== w || sc.height !== h) { sc.width = w; sc.height = h; }
    const x0 = Math.max(0, r.left), y0 = Math.max(0, r.top), x1 = Math.min(W, r.right), y1 = Math.min(H, r.bottom);
    v.ctx.clearRect(0, 0, w, h);
    if (x1 - x0 < 1 || y1 - y0 < 1) return;
    const sw = Math.min((x1 - x0) * pr, canvas.width - x0 * pr), sh = Math.min((y1 - y0) * pr, canvas.height - y0 * pr);
    if (sw >= 1 && sh >= 1) v.ctx.drawImage(canvas, x0 * pr, y0 * pr, sw, sh, (x0 - r.left) * pr, (y0 - r.top) * pr, sw, sh);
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
      overlay.start(kind, o, finish); canvas.style.zIndex = '9999'; canvas.style.opacity = '1'; wake();
      const tok = overlay.token;
      guard = setTimeout(() => { if (overlay.active && overlay.token === tok) overlay.finish(); }, 3000 / Math.max(0.05, globalThis.FX_TIME_SCALE ?? 1));
    });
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
      disposeTree(overlay.scene); if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      shared.glow.dispose(); shared.z.dispose();
      canvas.removeEventListener('webglcontextlost', onLost);
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* already lost */ }
      canvas.remove();
    },
  };
  return api;
}
