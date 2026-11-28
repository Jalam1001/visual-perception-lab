// Procedural brain cutaway with the visual pathway: retina → optic nerve → chiasm → optic tract → LGN (thalamus)
// → optic radiation → V1 → V2/V3 → V4 (colour), MT/V5 (motion), V3A (depth). All geometry is generated here.
import * as THREE from '../../vendor/three/three.module.min.js';
import { OrbitControls } from '../../vendor/three/OrbitControls.js';
import { loop, maxDPR, seg, range, reducedMotion, isSmall } from '../common.js';
const $ = (id) => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// h = +1 → the person's right hemisphere. The head faces +z with y up, so the person's right is −x.
const X = (h, x) => -h * x;

const cv = $('brain');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
renderer.setPixelRatio(maxDPR(1.75)); renderer.setClearColor(0x03040b, 1); renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .05, 60);
camera.position.set(3.1, 1.7, 2.6);
const controls = new OrbitControls(camera, cv);
controls.target.set(0, -.15, -.05); controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 2.2; controls.maxDistance = 7;
controls.autoRotate = !reducedMotion; controls.autoRotateSpeed = .6;
const cut = new THREE.Plane(V(0, -1, 0), .45);

/* ---------- brain shell (two hemispheres, folded surface, fresnel glow) ---------- */
const shellVS = `
#include <clipping_planes_pars_vertex>
attribute float aFold; varying float vFold, vFres, vY;
void main(){
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * normal);
  vFres = pow(1.0 - abs(dot(n, normalize(-mvPosition.xyz))), 2.0);
  vFold = aFold; vY = position.y;
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}`;
const shellFS = `
#include <clipping_planes_pars_fragment>
uniform vec3 uA, uB; uniform float uOp; varying float vFold, vFres, vY;
void main(){
  #include <clipping_planes_fragment>
  vec3 c = mix(uA, uB, smoothstep(-.6, .9, vY)) * (.35 + .9*smoothstep(-.2, .9, vFold));
  gl_FragColor = vec4(c * (.08 + .85*vFres) * uOp, 1.0);
}`;
const shellMat = new THREE.ShaderMaterial({ vertexShader: shellVS, fragmentShader: shellFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  clipping: true, clippingPlanes: [cut], uniforms: { uA: { value: new THREE.Color(0x6a4cff) }, uB: { value: new THREE.Color(0x4fe3ff) }, uOp: { value: 1 } } });
const dotMat = new THREE.PointsMaterial({ size: isSmall ? 1.6 : 2, sizeAttenuation: false, color: 0x8f86ff, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, clippingPlanes: [cut] });
function hemisphereGeo(h, ws, hs) {
  const g = new THREE.SphereGeometry(1, ws, hs);
  const p = g.attributes.position, fold = new Float32Array(p.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // gyri and sulci: interfering ridges that wrap the surface
    const f = Math.sin(v.x * 11 + Math.sin(v.y * 7) * 2.2) * Math.sin(v.z * 9 + Math.cos(v.x * 6) * 2) + .5 * Math.sin(v.y * 17 + v.z * 13);
    fold[i] = f * .5 + .5;
    const r = 1 + .028 * f;
    let x = v.x * .62 * r, y = v.y * .74 * r, z = v.z * 1.12 * r;
    y -= .16 * Math.exp(-((z - .25) ** 2) / .18) * Math.max(0, -v.y) * (Math.abs(v.x) > .3 ? 1 : 0); // temporal lobe
    x += X(h, .64);
    if (h * -x < .035) x = X(h, .035) - X(h, .005) * (1 - v.y * v.y); // flat medial wall at the midline
    p.setXYZ(i, x, y + .05, z);
  }
  g.setAttribute('aFold', new THREE.BufferAttribute(fold, 1)); g.computeVertexNormals();
  return g;
}
function hemisphere(h) {
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(hemisphereGeo(h, isSmall ? 96 : 140, isSmall ? 64 : 96), shellMat));
  grp.add(new THREE.Points(hemisphereGeo(h, 72, 48), dotMat)); // sparse surface sparkle
  return grp;
}
scene.add(hemisphere(1), hemisphere(-1));
{ // cerebellum with fine folia, and brainstem
  const g = new THREE.SphereGeometry(1, 80, 48), p = g.attributes.position, fold = new Float32Array(p.count), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const f = Math.sin(v.y * 40 + v.z * 8); fold[i] = f * .5 + .5; const r = 1 + .02 * f; p.setXYZ(i, v.x * .78 * r, v.y * .3 * r - .66, v.z * .42 * r - .78); }
  g.setAttribute('aFold', new THREE.BufferAttribute(fold, 1)); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, shellMat));
  const bs = new THREE.CylinderGeometry(.14, .1, .9, 32, 8); bs.translate(0, -.75, -.15); bs.setAttribute('aFold', new THREE.BufferAttribute(new Float32Array(bs.attributes.position.count).fill(.6), 1));
  scene.add(new THREE.Mesh(bs, shellMat));
}

/* ---------- eyes, thalamus, pathway ---------- */
const P = {
  eye: (e) => V(X(e, .34), -.42, 1.42), retina: (e) => V(X(e, .34), -.42, 1.3), chiasm: V(0, -.52, .8),
  lgn: (h) => V(X(h, .4), -.3, .02), v1: (h) => V(X(h, .12), -.1, -1.12), v2: (h) => V(X(h, .26), -.02, -.98),
  v4: (h) => V(X(h, .44), -.4, -.62), mt: (h) => V(X(h, .66), -.06, -.56), v3a: (h) => V(X(h, .32), .4, -.86),
};
const glowMat = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
const eyes = [];
for (const e of [1, -1]) {
  const eye = new THREE.Group(); eye.position.copy(P.eye(e));
  eye.add(new THREE.Mesh(new THREE.SphereGeometry(.15, 40, 24), glowMat(0x99aaff, .18)));
  const ret = new THREE.Mesh(new THREE.SphereGeometry(.142, 40, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), glowMat(0xff6ad5, .5)); ret.rotation.x = -Math.PI / 2; eye.add(ret);
  const iris = new THREE.Mesh(new THREE.TorusGeometry(.06, .012, 12, 40), glowMat(0x4fe3ff, .9)); iris.position.z = .145; eye.add(iris);
  scene.add(eye); eyes.push(ret);
}
const thal = []; for (const h of [1, -1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), glowMat(0x7d6bff, .12)); m.scale.set(.18, .16, .28); m.position.set(X(h, .2), -.12, .1); scene.add(m); thal.push(m);
  const l = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), glowMat(0xffc857, .5)); l.scale.set(.07, .05, .09); l.position.copy(P.lgn(h)); scene.add(l); thal.push(l); }

// fibre routes: eye e → hemisphere h. Nasal fibres cross at the chiasm, temporal fibres stay on their side.
function fibreSegments(e, h) {
  const c = P.chiasm.clone().add(V(X(h, .03), 0, 0));
  return [
    { a: .06, b: .28, curve: new THREE.CatmullRomCurve3([P.retina(e), V(X(e, .22), -.47, 1.08), c]) },
    { a: .28, b: .45, curve: new THREE.CatmullRomCurve3([c, V(X(h, .26), -.44, .45), P.lgn(h)]) },
    { a: .45, b: .68, curve: new THREE.CatmullRomCurve3([P.lgn(h), V(X(h, .62), -.3, -.2), V(X(h, .42), -.14, -.86), P.v1(h)]) },
    { a: .68, b: .79, curve: new THREE.CatmullRomCurve3([P.v1(h), V(X(h, .18), -.04, -1.06), P.v2(h)]) },
  ];
}
const branch = (h) => [
  new THREE.CatmullRomCurve3([P.v2(h), V(X(h, .38), -.25, -.85), P.v4(h)]),
  new THREE.CatmullRomCurve3([P.v2(h), V(X(h, .52), -.02, -.85), P.mt(h)]),
  new THREE.CatmullRomCurve3([P.v2(h), V(X(h, .3), .22, -.98), P.v3a(h)]),
];
const FIELD_COL = { 1: new THREE.Color(0x4fe3ff), [-1]: new THREE.Color(0xff4fd8) }; // left field → right hemisphere (cyan)
const routes = [];
const tubes = new THREE.Group(); scene.add(tubes);
for (const h of [1, -1]) for (const e of [1, -1]) {
  const segs = fibreSegments(e, h), pts = [];
  segs.forEach((s) => pts.push(...s.curve.getSpacedPoints(24)));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, .011, 6), glowMat(FIELD_COL[h], .45));
  tubes.add(tube);
  routes.push({ h, e, segs, branch: branch(h), tube });
}
for (const h of [1, -1]) for (const c of branch(h)) tubes.add(new THREE.Mesh(new THREE.TubeGeometry(c, 40, .008, 6), glowMat(0xffffff, .25)));

/* ---------- cortical areas: overlapping glows ---------- */
const HL = { color: new THREE.Color(0xff4fd8), depth: new THREE.Color(0x4fe3ff), motion: new THREE.Color(0xffc857) };
const AREAS = [
  { key: 'v1', name: 'V1 primary visual cortex', s: [.13, .2, .12], groups: ['color', 'depth', 'motion'], stage: 5 },
  { key: 'v2', name: 'V2 / V3', s: [.2, .24, .14], groups: ['color', 'depth', 'motion'], stage: 6 },
  { key: 'v4', name: 'V4 · colour', s: [.16, .09, .2], groups: ['color'], stage: 7 },
  { key: 'mt', name: 'MT/V5 · motion', s: [.1, .14, .14], groups: ['motion', 'depth'], stage: 7 },
  { key: 'v3a', name: 'V3A · depth', s: [.16, .1, .15], groups: ['depth'], stage: 7 },
];
const areaMeshes = [];
for (const h of [1, -1]) for (const A of AREAS) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), glowMat(0xffffff, .12)); m.scale.set(...A.s); m.position.copy(P[A.key](h));
  scene.add(m); areaMeshes.push({ m, A, h });
}
let hl = { color: false, depth: false, motion: false };

/* ---------- signal particles ---------- */
const NP = isSmall ? 260 : 420;
const pGeo = new THREE.BufferGeometry(), pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const pMat = new THREE.PointsMaterial({ size: .07, map: dotTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const particles = new THREE.Points(pGeo, pMat); particles.frustumCulled = false; scene.add(particles);
function pointOnRoute(r, p, k) {
  if (p <= .06) return r.segs[0].curve.getPointAt(0);
  for (const s of r.segs) if (p <= s.b) return s.curve.getPointAt((p - s.a) / (s.b - s.a));
  return r.branch[k % 3].getPointAt(Math.min(1, (p - .79) / .21));
}

/* ---------- steps ---------- */
const STEPS = [
  ['Retina', 'Light is focused onto the retina, where photoreceptors turn it into electrical signals. Retinal ganglion cells send them out through the optic nerve.', 0],
  ['Optic nerve', 'About a million fibres per eye carry the signal toward the brain.', .06],
  ['Optic chiasm', 'Fibres from the nasal half of each retina cross to the other side. Now each side of the brain receives the opposite half of the view.', .25],
  ['LGN · thalamus', 'The optic tract ends in the lateral geniculate nucleus of the thalamus — a six-layered relay that also receives feedback from the cortex.', .32],
  ['Optic radiation', 'Fibres fan out and sweep back (some loop through the temporal lobe — Meyer’s loop) to the occipital pole.', .46],
  ['V1', 'Primary visual cortex holds a precise map of the opposite half of the visual field; neurons here respond to edges, orientations and the two eyes’ disparity.', .64],
  ['V2 / V3', 'Next stages combine features: contours, textures, illusory edges and binocular depth.', .7],
  ['V4 · MT · V3A', 'Specialised, overlapping areas: V4 for colour, MT/V5 for motion, V3A and parietal areas for depth. Try the highlight buttons.', .81],
];
const stepsEl = $('b-steps'); stepsEl.innerHTML = STEPS.map(([n]) => `<li>${n}</li>`).join('');
const stageOf = (p) => { let s = 0; STEPS.forEach((st, i) => { if (p >= st[2]) s = i; }); return s; };

/* ---------- labels ---------- */
const labelsEl = $('labels');
const LABELS = [
  ['Retina', P.eye(1).clone().add(V(-.15, .1, 0)), 0], ['Optic chiasm', P.chiasm, 2], ['LGN (thalamus)', P.lgn(1), 3], ['Optic radiation', V(X(1, .6), -.28, -.25), 4],
  ['V1', P.v1(1).clone().add(V(0, 0, -.12)), 5], ['V2/V3', P.v2(1), 6], ['V4 colour', P.v4(1), 7], ['MT/V5 motion', P.mt(1), 7], ['V3A depth', P.v3a(1), 7],
].map(([t, p, st]) => { const s = document.createElement('span'); s.textContent = t; labelsEl.appendChild(s); return { s, p, st }; });
let showLabels = true;

/* ---------- state + loop ---------- */
let field = 'both', playing = false, lead = 0, hold = 0, t = 0, step = -1;
const activeRoutes = () => routes.filter((r) => field === 'both' || (field === 'left' ? r.h === 1 : r.h === -1));
function setStep(i) {
  step = i;
  [...stepsEl.children].forEach((li, k) => li.classList.toggle('on', k === i));
  $('b-step-text').textContent = i >= 0 ? `${i + 1}. ${STEPS[i][0]} — ${STEPS[i][1]}` : 'Tap “Trace the signal” or step through the pathway.';
}
setStep(-1);
const resize = () => { const w = cv.clientWidth, h = cv.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 1 ? 56 : 40; camera.updateProjectionMatrix(); };
new ResizeObserver(resize).observe(cv); resize();
const tmp = new THREE.Vector3();
const L = loop((dt) => {
  t += dt;
  if (playing) {
    if (lead < 1) lead = Math.min(1, lead + dt / (reducedMotion ? 14 : 9)); else { hold += dt; if (hold > 2.5) { hold = 0; lead = 0; } }
    const s = stageOf(lead); if (s !== step) setStep(s);
  }
  const R = activeRoutes();
  for (const r of routes) r.tube.material.opacity = R.includes(r) ? .5 : .06;
  // particles: during a trace they trail the lead pulse; otherwise a gentle ambient flow
  for (let i = 0; i < NP; i++) {
    const r = R[i % R.length], k = Math.floor(i / R.length);
    let p, bright;
    if (playing || step >= 0) { const off = (i / NP) * .5; p = (playing ? lead : STEPS[Math.max(step, 0)][2] + .02) - off; bright = p >= 0 ? Math.max(0, 1 - off * 2.2) : 0; if (p < 0) p = 0; }
    else { p = (t * .07 + i / NP * 3.7) % 1; bright = .55; }
    tmp.copy(pointOnRoute(r, p, k));
    pPos.set([tmp.x, tmp.y, tmp.z], i * 3);
    const c = p > .79 ? [HL.color, HL.motion, HL.depth][k % 3] : FIELD_COL[r.h];
    pCol.set([c.r * bright, c.g * bright, c.b * bright], i * 3);
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  // stage glows
  const st = step;
  eyes.forEach((m) => m.material.opacity = .35 + (st === 0 ? .5 + .3 * Math.sin(t * 8) : 0));
  thal.forEach((m, i) => m.material.opacity = (i % 2 ? .45 : .1) + (st === 3 ? (i % 2 ? .4 : .15) * (1 + Math.sin(t * 8)) * .5 + .1 : 0));
  for (const { m, A, h } of areaMeshes) {
    const c = new THREE.Color(0, 0, 0); let n = 0;
    for (const g of A.groups) if (hl[g]) { c.add(HL[g]); n++; }
    const active = st === A.stage && (field === 'both' || (field === 'left') === (h === 1));
    if (!n) c.setRGB(.75, .8, 1);
    m.material.color.copy(c);
    m.material.opacity = (n ? .32 : .09) + (active ? .25 + .15 * Math.sin(t * 7) : 0);
  }
  controls.update();
  renderer.render(scene, camera);
  // labels follow their 3D anchors
  const w = cv.clientWidth, hh = cv.clientHeight;
  for (const l of LABELS) {
    tmp.copy(l.p).project(camera);
    const few = w < 600 && (step >= 0 ? l.st !== step : !['Retina', 'Optic chiasm', 'LGN (thalamus)', 'V1'].includes(l.s.textContent));
    const vis = showLabels && !few && tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05;
    l.s.style.opacity = vis ? 1 : 0;
    if (vis) { l.s.style.left = ((tmp.x + 1) / 2 * w) + 'px'; l.s.style.top = ((1 - tmp.y) / 2 * hh) + 'px'; }
    l.s.classList.toggle('on', l.st === step);
  }
}, cv);
L.start();

/* ---------- controls ---------- */
const play = $('b-play');
const setPlaying = (v) => { playing = v; play.setAttribute('aria-pressed', String(v)); play.textContent = v ? 'Pause trace' : 'Trace the signal'; if (v && lead >= 1) lead = 0; };
play.onclick = () => { if (!playing && step < 0) lead = 0; setPlaying(!playing); };
$('b-next').onclick = () => { setPlaying(false); const s = Math.min(STEPS.length - 1, step + 1); lead = STEPS[s][2] + .02; setStep(s); };
$('b-prev').onclick = () => { setPlaying(false); const s = Math.max(0, step - 1); lead = STEPS[s][2] + .02; setStep(s); };
seg($('b-field'), (v) => { field = v; });
for (const k of ['color', 'depth', 'motion']) { const b = $('h-' + k); b.onclick = () => { hl[k] = !hl[k]; b.setAttribute('aria-pressed', String(hl[k])); }; }
range('b-cut', (v) => { cut.constant = -.3 + v / 100 * 1.3; }, (v) => v === 100 ? 'whole brain' : v + '%');
const spin = $('b-spin'); spin.setAttribute('aria-pressed', String(controls.autoRotate));
spin.onclick = () => { controls.autoRotate = !controls.autoRotate; spin.setAttribute('aria-pressed', String(controls.autoRotate)); };
const lb = $('b-labels'); lb.onclick = () => { showLabels = !showLabels; lb.setAttribute('aria-pressed', String(showLabels)); };
let below = false; $('b-view').onclick = () => {
  below = !below; $('b-view').textContent = below ? 'View from the side' : 'View from below';
  const d = camera.position.distanceTo(controls.target);
  if (below) camera.position.set(0.01, -d, .4); else camera.position.set(3.1, 1.7, 2.6).setLength(d);
  controls.autoRotate = false; spin.setAttribute('aria-pressed', 'false');
};
window.__vpl.brain = { fps: L.fps, setStep, get step() { return step; } };
