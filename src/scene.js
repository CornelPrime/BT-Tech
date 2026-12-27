// The hero scene: a neighbourhood you can run from dawn to midnight.
// Built with `npm run build` into assets/js/scene.js
import * as THREE from 'three';

const T0 = 5.5, T1 = 23.5;              // hours covered by the slider
const RISE = 6.3, SET = 18.8;           // sunrise and sunset
const OUT0 = 19.4, OUT1 = 22.6;         // the grid outage
const ARRAY_KW = 6, BATT_KWH = 10;      // the example system on the house

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/* ---------- energy model for the readout ---------- */
const solarAt = t => t <= RISE || t >= SET ? 0 : ARRAY_KW * 0.6 * Math.sin(Math.PI * (t - RISE) / (SET - RISE)) ** 1.3;
const loadAt = t => 0.35 + 0.75 * smooth(17.8, 19.5, t) * (1 - smooth(22.5, 24, t)) + 0.3 * smooth(6, 7, t) * (1 - smooth(8, 9, t));
const STEP = 0.05, battery = [];
{
  let q = BATT_KWH * 0.5;
  for (let day = 0; day < 3; day++) for (let i = 0; i < 24 / STEP; i++) {
    q = clamp(q + (solarAt(i * STEP) - loadAt(i * STEP)) * STEP, 1, BATT_KWH);
    battery[i] = q / BATT_KWH;
  }
}

/* ---------- colour of the day ---------- */
const C = h => new THREE.Color(h);
const KEYS = [
  // t, sky top, horizon, sun colour, sun power, ambient sky, ambient ground, ambient power
  [5.0, '#061033', '#1c2c66', '#8fb0ff', 0.5, '#40559c', '#1a1a2c', 0.9],
  [6.1, '#1b3f94', '#ff9d6b', '#ffb27a', 0.5, '#7d8fd0', '#5a4038', 1.2],
  [7.4, '#0d5bd0', '#ffe6bf', '#ffd3a0', 2.4, '#a8c8ff', '#806a55', 1.5],
  [10, '#0650c4', '#8cc6fb', '#fff3dc', 3.4, '#bcdcff', '#8c7a66', 1.7],
  [15, '#0650c4', '#8cc6fb', '#fff0d2', 3.4, '#bcdcff', '#8c7a66', 1.7],
  [16.6, '#084fc0', '#a9cdf0', '#ffe2b0', 3.2, '#b4d0fa', '#8a7360', 1.65],
  [17.7, '#1a4bb4', '#ffbe78', '#ffc27d', 2.9, '#a9bdf0', '#84604a', 1.5],
  [18.5, '#1f3388', '#ff7a33', '#ff8a45', 1.7, '#8a86cc', '#5a3a38', 1.2],
  [19.3, '#101d5e', '#c4566a', '#7f94ff', 0.12, '#5c66b4', '#2a2238', 1.0],
  [20.3, '#061033', '#1f3272', '#8fb0ff', 0.55, '#40559c', '#1a1a2c', 0.85],
  [24, '#050c28', '#14235a', '#8fb0ff', 0.6, '#3a4e94', '#16162a', 0.8],
].map(k => [k[0], C(k[1]), C(k[2]), C(k[3]), k[4], C(k[5]), C(k[6]), k[7]]);
const now = { top: C(0), hor: C(0), sun: C(0), sunI: 0, hs: C(0), hg: C(0), hI: 0 };
function palette(t) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] < t) i++;
  const a = KEYS[i], b = KEYS[i + 1], k = clamp((t - a[0]) / (b[0] - a[0]));
  now.top.lerpColors(a[1], b[1], k); now.hor.lerpColors(a[2], b[2], k); now.sun.lerpColors(a[3], b[3], k);
  now.sunI = lerp(a[4], b[4], k); now.hs.lerpColors(a[5], b[5], k); now.hg.lerpColors(a[6], b[6], k); now.hI = lerp(a[7], b[7], k);
}

/* ---------- textures ---------- */
function canvasTex(w, h, draw, rx, ry) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
}
const panelTex = () => canvasTex(256, 460, (g, w, h) => {
  g.fillStyle = '#e8eef5'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0d1f4d'; g.fillRect(8, 8, w - 16, h - 16);
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1b46a0'); gr.addColorStop(1, '#0b1c4a');
  for (let y = 0; y < 12; y++) for (let x = 0; x < 6; x++) {
    g.fillStyle = gr; g.fillRect(11 + x * 39.3, 11 + y * 36.5 + (y > 5 ? 3 : 0), 37, 34);
  }
});
const roofTex = () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, 9, h);
  g.fillStyle = '#dedede'; g.fillRect(9, 0, 8, h);
  g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, 0, w, 5);
}, 1, 1);

/* ---------- geometry ---------- */
function hipRoof(w, d, h, tile = 1) {
  const x = w / 2, z = d / 2, r = Math.max(0.01, (w - d) / 2), s = Math.hypot(h, z);
  const tri = [], uv = [];
  const push = (p, u) => { tri.push(...p); uv.push(u[0] / tile, u[1] / tile); };
  const quad = (a, b, c, d2, ua, ub, uc, ud) => { push(a, ua); push(b, ub); push(c, uc); push(a, ua); push(c, uc); push(d2, ud); };
  quad([-x, 0, z], [x, 0, z], [r, h, 0], [-r, h, 0], [-x, 0], [x, 0], [r, s], [-r, s]);
  quad([x, 0, -z], [-x, 0, -z], [-r, h, 0], [r, h, 0], [-x, 0], [x, 0], [r, s], [-r, s]);
  push([x, 0, z], [-z, 0]); push([x, 0, -z], [z, 0]); push([r, h, 0], [0, s]);
  push([-x, 0, -z], [-z, 0]); push([-x, 0, z], [z, 0]); push([-r, h, 0], [0, s]);
  quad([-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [0, 0], [0, 0], [0, 0], [0, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function start(canvas, ui) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#fff', 60, 230);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 900);

  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, cast = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  /* sky */
  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: C(0) }, hor: { value: C(0) }, sun: { value: C(0) }, dir: { value: new THREE.Vector3() }, moon: { value: new THREE.Vector3() }, night: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;uniform vec3 top,hor,sun,dir,moon;uniform float night,time;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
    void main(){vec3 d=normalize(v);float e=max(d.y,0.);
      vec3 c=mix(hor,top,pow(smoothstep(0.,.34,e),.62));
      float s=max(dot(d,normalize(dir)),0.);
      c+=sun*(pow(s,40.)*.2+pow(s,300.)*.55)*(1.-night);
      c=mix(c,vec3(1.,.96,.82)*1.5,smoothstep(.99972,.99982,s)*(1.-night));
      vec2 p=d.xz/(d.y+.16)*1.25+vec2(time*.05,0.);
      float cl=smoothstep(.52,.86,fb(p))*smoothstep(.01,.12,e);
      vec3 cc=mix(mix(vec3(1.),hor,.45),hor*.5+top*.6,night);
      c=mix(c,cc,cl*mix(.62,.22,night));
      vec2 gp=d.xy*150./(abs(d.z)+.3),g=floor(gp),gf=fract(gp)-.5;
      c+=step(.982,h(g))*h(g+3.)*smoothstep(.16,.05,length(gf))*night*smoothstep(.05,.25,e)*(1.-cl)*.9;
      float m=dot(d,normalize(moon));c=mix(c,vec3(.93,.95,1.),smoothstep(.99985,.9999,m)*night);
      c+=vec3(.25,.32,.5)*pow(max(m,0.),700.)*night*.6;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), sky); dome.renderOrder = -1; scene.add(dome);

  /* light */
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
  const small = Math.min(innerWidth, screen.width) < 700;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 240 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  /* ground and street */
  const ground = add(new THREE.PlaneGeometry(900, 900), std('#a9835c'), 0, 0, 0, scene, false); ground.rotation.x = -Math.PI / 2;
  const road = add(new THREE.PlaneGeometry(500, 8), std('#4b4c55'), 0, 0.03, 19, scene, false); road.rotation.x = -Math.PI / 2;
  for (const z of [14.6, 23.4]) add(box(500, 0.25, 0.7), std('#b8b0a4'), 0, 0.12, z, scene, false);

  /* ---- the house ---- */
  const house = new THREE.Group(); scene.add(house);
  const cream = std('#f7efe2'), char = std('#39414f'), white = std('#ffffff'), wood = std('#7c4a2a'), steel = std('#8d97a5', { metalness: 0.4, roughness: 0.5 });
  const lit = new THREE.MeshStandardMaterial({ color: '#33475f', roughness: 0.18, metalness: 0.2, emissive: '#ffb84d', emissiveIntensity: 0 });
  const B = (w, h, d, m, x, y, z, c) => add(box(w, h, d), m, x, y, z, house, c);
  B(15, 0.4, 11, std('#cfc6b8'), 0, 0.2, 0);
  B(13, 3.2, 9, cream, 0, 2, 0);
  B(13.4, 0.35, 9.4, white, 0, 3.75, 0);
  B(12.4, 3, 8.6, cream, 0, 5.4, 0);
  B(3.4, 6.6, 0.5, char, -1.2, 3.6, 4.55);
  const win = (x, y, w, h, z = 4.5) => {
    B(w + 0.3, h + 0.3, 0.2, white, x, y, z);
    B(w, h, 0.26, lit, x, y, z + 0.03, false);
    B(0.09, h, 0.32, white, x, y, z + 0.03, false);
  };
  win(3.4, 2.1, 3.4, 1.8); win(-4.6, 2.1, 2, 1.8); win(-4.4, 5.6, 2.2, 1.5, 4.3);
  B(3.1, 2.2, 0.26, lit, 3.4, 5.2, 4.32, false); B(0.09, 2.2, 0.34, white, 3.4, 5.2, 4.32, false);
  B(1.7, 2.5, 0.3, wood, -1.2, 1.65, 4.75); B(0.8, 4, 0.3, lit, -1.2, 5, 4.72, false);
  for (const [y, z] of [[2.1, 0], [5.5, 0], [5.5, -2.6], [2.1, 2.6]]) for (const s of [-1, 1]) add(box(0.25, 1.4, 1.5), lit, s * (y > 4 ? 6.2 : 6.5), y, z, house, false);
  // balcony and porch
  B(6, 0.3, 2.4, white, 3.4, 3.9, 5.6);
  B(6, 0.12, 0.12, steel, 3.4, 5.05, 6.7); for (let i = 0; i <= 12; i++) B(0.06, 1, 0.06, steel, 0.45 + i * 0.49, 4.5, 6.7);
  for (const x of [0.7, 6.1]) B(0.36, 3.5, 0.36, white, x, 2, 6.5);
  // roof
  const RW = 15.2, RD = 11, RH = 4.3, RY = 6.95;
  const rt = roofTex();
  add(hipRoof(RW, RD, RH, 0.7), std('#4b5160', { map: rt, roughness: 0.7 }), 0, RY, 0, house);
  B(RW, 0.28, RD, white, 0, RY - 0.12, 0);
  // panels
  const slope = Math.atan2(RH, RD / 2), rack = new THREE.Group();
  rack.position.set(0, RY, RD / 2); rack.rotation.x = -(Math.PI / 2 - slope); house.add(rack);
  const pv = new THREE.MeshStandardMaterial({ map: panelTex(), roughness: 0.28, metalness: 0.25, emissive: '#fff', emissiveIntensity: 0 });
  const frame = std('#dfe5ec', { metalness: 0.5, roughness: 0.4 });
  const pw = 1.13, ph = 2.05, faces = [frame, frame, frame, frame, pv, frame];
  const row = (n, y) => { for (let i = 0; i < n; i++) add(box(pw, ph, 0.08), faces, (i - (n - 1) / 2) * (pw + 0.05), y, 0.24, rack); };
  row(8, 1.75); row(5, 3.88);

  // compound wall, gate, tank, car
  const wall = std('#ead9bf'), WZ = 12.4;
  const seg = (x, w) => { add(box(w, 2, 0.35), wall, x, 1, WZ); add(box(w, 0.16, 0.55), white, x, 2.05, WZ); };
  seg(-9.2, 7.6); seg(6.8, 12.4);
  for (const x of [-13, 13]) { add(box(0.35, 2, 24), wall, x, 1, 0.6); add(box(0.55, 0.16, 24), white, x, 2.05, 0.6); }
  for (const x of [-5.4, 0.6]) { add(box(0.7, 2.7, 0.7), char, x, 1.35, WZ); }
  for (let i = 0; i < 14; i++) add(box(0.1, 1.9, 0.1), char, -4.9 + i * 0.39, 1, WZ);
  add(box(5.2, 0.1, 0.12), char, -2.4, 1.9, WZ); add(box(5.2, 0.1, 0.12), char, -2.4, 0.4, WZ);
  const lampM = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffcf7a', emissiveIntensity: 0 });
  for (const x of [-5.4, 0.6, 12.8, -12.8]) add(new THREE.SphereGeometry(0.28, 16, 12), lampM, x, x > 12 || x < -12 ? 2.4 : 3, WZ, scene, false);
  const tank = new THREE.Group(); tank.position.set(10, 0, -3); scene.add(tank);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(box(0.16, 6, 0.16), steel, x, 3, z, tank);
  for (const y of [2, 4]) for (const s of [-1, 1]) { add(box(2, 0.1, 0.1), steel, 0, y, s, tank); add(box(0.1, 0.1, 2), steel, s, y, 0, tank); }
  add(box(2.6, 0.18, 2.6), steel, 0, 6.05, 0, tank);
  add(new THREE.CylinderGeometry(1.15, 1.15, 2, 24), std('#1c1e24', { roughness: 0.5 }), 0, 7.15, 0, tank);
  add(new THREE.CylinderGeometry(0.4, 1.12, 0.5, 24), std('#1c1e24', { roughness: 0.5 }), 0, 8.4, 0, tank);
  const car = new THREE.Group(); car.position.set(-9.2, 0, 7.4); car.rotation.y = Math.PI / 2; scene.add(car);
  const paint = std('#c8202c', { roughness: 0.3, metalness: 0.3 }), glass = std('#1c2733', { roughness: 0.15 });
  add(box(4.2, 0.75, 1.8), paint, 0, 0.8, 0, car); add(box(2.3, 0.65, 1.6), glass, -0.2, 1.45, 0, car); add(box(2, 0.1, 1.5), paint, -0.2, 1.8, 0, car);
  for (const x of [-1.3, 1.3]) for (const z of [-0.85, 0.85]) { const w = add(new THREE.CylinderGeometry(0.38, 0.38, 0.25, 18), std('#15161a'), x, 0.4, z, car); w.rotation.x = Math.PI / 2; }

  // palms and bushes
  const trunkM = std('#7d6248'), leaf = std('#3f8a3a', { side: THREE.DoubleSide }), leaf2 = std('#5fa544', { side: THREE.DoubleSide });
  const frond = new THREE.PlaneGeometry(0.9, 4, 2, 8); {
    const p = frond.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = (p.getY(i) + 2) / 4, x = p.getX(i) * Math.sin(Math.PI * clamp(k * 0.92 + 0.06)); p.setXYZ(i, x, 0.9 * k - 2.5 * k * k - Math.abs(x) * 0.35, k * 3.6); }
    frond.computeVertexNormals();
  }
  function palm(x, z, h) {
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    const lean = (rnd() - 0.5) * 0.12;
    const t = add(new THREE.CylinderGeometry(0.15, 0.27, h, 10), trunkM, 0, h / 2, 0, g); t.rotation.z = lean;
    for (let i = 0; i < 13; i++) { const f = add(frond, i % 2 ? leaf : leaf2, -Math.sin(lean) * h / 2, h, 0, g); f.rotation.set(0, i * 2.4, 0); f.scale.setScalar(0.8 + rnd() * 0.35); f.rotateX(i % 3 ? 0 : -0.45); }
  }
  palm(-11, 9.6, 7.6); palm(11.4, 9.8, 6); palm(-17, 25, 8.5); palm(24, -9, 10); palm(-24, -12, 11); palm(30, 11, 8); palm(-34, 6, 9);
  const bush = new THREE.IcosahedronGeometry(1, 4); {
    const p = bush.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.13 * Math.sin(x * 7 + y * 3) * Math.cos(z * 6 - y * 5) + 0.07 * Math.sin(y * 13 + z * 11); p.setXYZ(i, x * k, y * k, z * k); }
    bush.computeVertexNormals();
  }
  for (const [x, z, s] of [[-7.8, 6, 0.8], [7.9, 6.4, 0.9], [9.2, 10.8, 0.8], [5.2, 10.9, 0.65], [2.5, 11, 0.6], [-10.5, 11, 0.7], [7.2, 10.7, 0.7]]) { const b = add(bush, rnd() > 0.5 ? leaf : leaf2, x, s * 0.7, z); b.scale.set(s * 1.2, s, s); }

  /* ---- the neighbours ---- */
  const lots = [];
  for (let r = 0; r < 9; r++) for (let c = -8; c <= 8; c++) {
    const z = [36, 0, -21, -40, -60, -81, -104, -130, -160][r], x = c * 23 + (r % 2 ? 0 : 9) + (rnd() - 0.5) * 5;
    if (r === 1 && Math.abs(c) < 1) continue;
    if (r === 0) continue;
    lots.push({ x, z: z + (rnd() - 0.5) * 4, w: 11 + rnd() * 6, d: 8 + rnd() * 2.6, h: rnd() > 0.72 ? 5.6 : 3.1 + rnd() * 0.5, rh: 2.3 + rnd() * 1.2, rot: (rnd() - 0.5) * 0.16 + (r > 1 && rnd() > 0.6 ? Math.PI / 2 : 0) });
  }
  const N = lots.length, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
  const inst = (geo, mat, n) => { const i = new THREE.InstancedMesh(geo, mat, n); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; scene.add(i); return i; };
  const unit = box(1, 1, 1);
  const nWalls = inst(unit, std('#ffffff'), N), nRoof = inst(hipRoof(1.5, 1, 1, 0.075), std('#ffffff', { map: rt }), N);
  const nLit = new THREE.MeshStandardMaterial({ color: '#3a4658', roughness: 0.3, emissive: '#ffd08a', emissiveIntensity: 0 });
  const nWin = inst(unit, nLit, N * 6); nWin.castShadow = false;
  const roofCols = ['#a4482f', '#b55a34', '#8a8d8f', '#7d766b', '#2f7f73', '#2d6fa8', '#5b4037', '#963c31', '#77786f'], wallCols = ['#f1e3c8', '#e9d2ac', '#f5efe4', '#d9c9b0', '#cfd9dc', '#f0c9a0'];
  let wi = 0;
  lots.forEach((l, i) => {
    q.setFromEuler(e.set(0, l.rot, 0));
    m4.compose(v.set(l.x, l.h / 2, l.z), q, s3.set(l.w, l.h, l.d)); nWalls.setMatrixAt(i, m4); nWalls.setColorAt(i, C(wallCols[(rnd() * 6) | 0]));
    m4.compose(v.set(l.x, l.h, l.z), q, s3.set((l.w + 1.6) / 1.5, l.rh, l.d + 1.6)); nRoof.setMatrixAt(i, m4); nRoof.setColorAt(i, C(roofCols[(rnd() * 9) | 0]));
    const cs = Math.cos(l.rot), sn = Math.sin(l.rot);
    for (let k = 0; k < 6; k++) {
      const side = k < 3, lx = side ? (k - 1) * l.w * 0.3 : l.w / 2, lz = side ? l.d / 2 : (k - 4) * l.d * 0.3, y = l.h > 5 && k % 2 ? 4.2 : 1.8;
      m4.compose(v.set(l.x + lx * cs + lz * sn, y, l.z - lx * sn + lz * cs), q, s3.set(side ? 1.6 : 0.14, 1.2, side ? 0.14 : 1.4)); nWin.setMatrixAt(wi++, m4);
    }
  });

  /* trees between houses */
  const trees = inst(bush, std('#ffffff', { roughness: 1 }), 90);
  for (let i = 0; i < 90; i++) {
    const r = 1.6 + rnd() * 2; let x = (rnd() - 0.5) * 330; const z = [-11, -31, -50, -70, -92, -117, -145][(rnd() * 7) | 0] + (rnd() - 0.5) * 4; if (z > -20 && Math.abs(x) < 17) x += 40;
    m4.compose(v.set(x, r * 1.1, z), q.identity(), s3.set(r * 1.15, r, r)); trees.setMatrixAt(i, m4); trees.setColorAt(i, C(['#3c7a35', '#4c8f3c', '#2f6a35'][i % 3]));
  }

  /* power line along the street */
  const pole = std('#6d5a48'), wire = new THREE.LineBasicMaterial({ color: '#1d2230', transparent: true, opacity: 0.75 });
  const streetM = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffe2ad', emissiveIntensity: 0 });
  const px = [-78, -52, -26, 17, 43, 69, 95];
  px.forEach((x, i) => {
    add(new THREE.CylinderGeometry(0.14, 0.2, 10, 8), pole, x, 5, 14.2); add(box(0.16, 0.16, 2.6), pole, x, 9.3, 14.2);
    add(box(0.1, 0.1, 1.9), steel, x, 8, 15.1); add(box(0.4, 0.14, 0.8), streetM, x, 7.95, 16.1, scene, false);
    if (i) for (const o of [-1.1, 0, 1.1]) {
      const pts = []; for (let k = 0; k <= 20; k++) { const f = k / 20; pts.push(new THREE.Vector3(lerp(px[i - 1], x, f), 9.4 - 4 * f * (1 - f) * 1.1, 14.2 + o)); }
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire));
    }
  });

  /* warm light spilling from the house */
  const spill = [[3.4, 3, 9, 60], [-2, 3, 9.5, 45], [-9, 4, 8, 30], [9, 4, 8, 28]].map(([x, y, z, p]) => { const l = new THREE.PointLight('#ffab4a', 0, 26, 1.7); l.position.set(x, y, z); l.userData.p = p; scene.add(l); return l; });

  /* ---------- state ---------- */
  let t = 16.4, playing = false, visible = true, dirty = true, last = 0, mx = 0, cx = 0, aspect = 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75)); renderer.setSize(w, h, false);
    aspect = w / h; camera.aspect = aspect;
    const wide = clamp((aspect - 0.7) / 0.9);
    camera.userData = { dist: lerp(66, 47, wide), y: lerp(17, 14.5, wide) };
    // slide the picture so the house sits below and right of the headline
    camera.setViewOffset(w, h, -w * 0.19 * wide, h * lerp(0.115, 0.03, wide), w, h);
    dirty = true;
  }

  function apply() {
    palette(t);
    const a = Math.PI * (t - RISE) / (SET - RISE), up = Math.sin(a), night = t > 12 ? smooth(18.7, 20.1, t) : 1 - smooth(5.4, 6.5, t);
    sky.uniforms.top.value.copy(now.top); sky.uniforms.hor.value.copy(now.hor); sky.uniforms.sun.value.copy(now.sun); sky.uniforms.night.value = night; sky.uniforms.time.value = t;
    // where the sun is drawn
    // (right-hand sky on wide screens, clear of the headline; on phones only its glow shows)
    const wide = aspect > 1.1, az = wide ? 0.14 - Math.cos(a) * 0.1 : -Math.cos(a) * 0.11, el = wide ? up * 0.165 - 0.012 : -0.06;
    sky.uniforms.dir.value.set(Math.sin(az), Math.sin(el), -Math.cos(az)); sky.uniforms.moon.value.set(wide ? 0.2 : 0.08, wide ? 0.15 : -0.1, -1);
    scene.fog.color.copy(now.hor).lerp(now.top, 0.18);
    hemi.color.copy(now.hs); hemi.groundColor.copy(now.hg); hemi.intensity = now.hI;
    sun.color.copy(now.sun); sun.intensity = now.sunI;
    if (up > 0.02) sun.position.set(-Math.cos(a) * 90, Math.max(up, 0.1) * 95, lerp(-46, 58, smooth(0, 0.55, up)));
    else sun.position.set(45, 80, 30);
    const home = t > 12 ? smooth(18.2, 18.7, t) : 1 - smooth(6.2, 6.6, t);
    const flick = t > OUT0 && t < OUT0 + 0.12 ? (Math.sin(t * 900) > 0 ? 1 : 0) : 0;
    const gridOn = !(t > OUT0 && t < OUT1), others = (gridOn ? 1 : flick) * (t > 12 ? smooth(18.4, 18.9, t) : 1 - smooth(6.1, 6.5, t));
    lit.emissiveIntensity = home * 2.3; lampM.emissiveIntensity = home * 3; for (const l of spill) l.intensity = l.userData.p * home * night;
    nLit.emissiveIntensity = others * 1.5; streetM.emissiveIntensity = others * 3;
    pv.emissive.copy(now.hor); pv.emissiveIntensity = 0.1 * (1 - night);
    ui(t, { solar: solarAt(t), load: loadAt(t), battery: battery[Math.floor(t / STEP) % battery.length], gridOn });
  }

  function frameLoop(ms) {
    requestAnimationFrame(frameLoop);
    const dt = Math.min(0.05, (ms - last) / 1000); last = ms;
    if (!visible) return;
    if (playing) { t += dt * 0.62; if (t > T1) t = T0; dirty = true; }
    if (Math.abs(mx - cx) > 0.001) { cx += (mx - cx) * 0.06; dirty = true; }
    if (!dirty) return; dirty = false;
    apply();
    const u = camera.userData;
    camera.position.set(-5 + cx * 5, u.y, u.dist); camera.lookAt(0, u.y - 1.6, 0);
    renderer.render(scene, camera);
  }
  new ResizeObserver(resize).observe(canvas); resize();
  new IntersectionObserver(en => { visible = en[0].isIntersecting; dirty = true; }).observe(canvas);
  if (!reduce && matchMedia('(hover:hover)').matches) addEventListener('pointermove', ev => { mx = ev.clientX / innerWidth - 0.5; }, { passive: true });
  requestAnimationFrame(frameLoop);
  return { set(v) { t = clamp(v, T0, T1); dirty = true; }, get: () => t, play(p) { playing = p; }, get playing() { return playing; }, T0, T1 };
}
window.BTScene = { start };
