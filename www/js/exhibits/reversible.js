import * as THREE from '../../vendor/three/three.module.min.js';
import { loop, maxDPR, seg, range, reducedMotion } from '../common.js';

const cv = document.getElementById('rev');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
renderer.setPixelRatio(maxDPR(2)); renderer.setClearColor(0x020309, 1);
const scene = new THREE.Scene();
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 50);
const persp = new THREE.PerspectiveCamera(32, 1, .1, 50);
const camDist = 6.2, elev = .26;
for (const c of [ortho, persp]) { c.position.set(0, Math.sin(elev) * camDist, Math.cos(elev) * camDist); c.lookAt(0, 0, 0); }

const VS = `
uniform float uSize, uPR, uCue, uCamDist, uR;
attribute float aHue;
varying vec3 vCol; varying float vFade;
vec3 pal(float t){ return .55 + .45*cos(6.28318*(t + vec3(0., .33, .67))); }
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float nd = clamp((-mv.z - uCamDist) / uR, -1., 1.); // -1 near … +1 far
  gl_PointSize = uSize * uPR * mix(1., 1. - .5*nd, uCue);
  vFade = mix(1., 1. - .62*(nd*.5 + .5), uCue);
  vCol = mix(vec3(1.), pal(aHue), .55);
}`;
const FS = `
varying vec3 vCol; varying float vFade;
void main(){ vec2 c = gl_PointCoord - .5; float d = dot(c,c); if (d > .25) discard;
  float a = smoothstep(.25, .12, d); gl_FragColor = vec4(vCol * vFade * a, a); }`;
const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false,
  uniforms: { uSize: { value: 3.2 }, uPR: { value: renderer.getPixelRatio() }, uCue: { value: 0 }, uCamDist: { value: camDist }, uR: { value: 1.2 } } });

function cloud(points, hues) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('aHue', new THREE.Float32BufferAttribute(hues, 1));
  return new THREE.Points(g, mat);
}
const occMat = new THREE.MeshBasicMaterial({ color: 0x020309 });
const OBJ = {};
{ // sphere of random surface dots (the classic structure-from-motion stimulus)
  const P = [], H = [], n = 1400;
  for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection(); P.push(v.x * 1.15, v.y * 1.15, v.z * 1.15); H.push(.5 + .5 * Math.atan2(v.z, v.x) / Math.PI); }
  const g = new THREE.Group(); g.add(cloud(P, H)); const occ = new THREE.Mesh(new THREE.SphereGeometry(1.1, 48, 32), occMat); occ.renderOrder = -1; g.add(occ);
  OBJ.sphere = { group: g, occ, R: 1.15 };
}
{ // nested rings like an armillary sphere
  const P = [], H = [];
  const tilts = [[0, 0, 0], [Math.PI / 2, 0, 0], [Math.PI / 3, 0, Math.PI / 4], [-Math.PI / 3, 0, -Math.PI / 4]];
  tilts.forEach((t, k) => { const e = new THREE.Euler(...t); const R = 1.2 - k * .04;
    for (let i = 0; i < 260; i++) { const a = i / 260 * Math.PI * 2; const v = new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R).applyEuler(e); P.push(v.x, v.y, v.z); H.push(k / 4 + i / 1040); } });
  const g = new THREE.Group(); g.add(cloud(P, H)); OBJ.rings = { group: g, occ: null, R: 1.2 };
}
{ // torus
  const P = [], H = [], R = .85, r = .34, n = 1800;
  for (let i = 0; i < n; i++) { const u = Math.random() * Math.PI * 2, v = Math.random() * Math.PI * 2;
    P.push((R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), (R + r * Math.cos(v)) * Math.sin(u)); H.push(u / (Math.PI * 2)); }
  const g = new THREE.Group(); const inner = new THREE.Group(); inner.rotation.x = 1.15; inner.add(cloud(P, H));
  const occ = new THREE.Mesh(new THREE.TorusGeometry(R, r * .92, 24, 96), occMat); occ.rotation.x = Math.PI / 2; occ.renderOrder = -1; inner.add(occ);
  g.add(inner); OBJ.torus = { group: g, occ, R: 1.2 };
}
{ // Necker cube: 12 edges sampled as dotted lines
  const P = [], H = [], s = .8, V = [];
  for (let i = 0; i < 8; i++) V.push(new THREE.Vector3(i & 1 ? s : -s, i & 2 ? s : -s, i & 4 ? s : -s));
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  E.forEach(([a, b], k) => { for (let i = 0; i <= 60; i++) { const v = V[a].clone().lerp(V[b], i / 60); P.push(v.x, v.y, v.z); H.push(k / 12); } });
  const g = new THREE.Group(); g.add(cloud(P, H));
  const occ = new THREE.Mesh(new THREE.BoxGeometry(s * 1.96, s * 1.96, s * 1.96), new THREE.MeshBasicMaterial({ color: 0x0b0e22, transparent: true, opacity: .55, depthWrite: true }));
  occ.renderOrder = -1; g.add(occ); OBJ.cube = { group: g, occ, R: 1.4 };
}
for (const k in OBJ) { OBJ[k].group.visible = false; scene.add(OBJ[k].group); }

let current = 'sphere', cue = false, speed = .4, paused = false, angle = 0;
const tally = { off: { n: 0, t: 0 }, on: { n: 0, t: 0 } };
const show = (k) => { for (const o in OBJ) OBJ[o].group.visible = o === k; current = k; applyCue(); };
function applyCue() {
  mat.uniforms.uCue.value = cue ? 1 : 0; mat.uniforms.uR.value = OBJ[current].R;
  mat.depthTest = cue; mat.needsUpdate = true;
  for (const o in OBJ) if (OBJ[o].occ) OBJ[o].occ.visible = cue;
  document.getElementById('rev-note').textContent = cue ? 'Depth cue: perspective + shading + occlusion' : 'No depth cue (orthographic)';
}
const resize = () => {
  const w = cv.clientWidth, h = cv.clientHeight; renderer.setSize(w, h, false);
  const a = w / h, half = 1.75; ortho.left = -half * Math.max(a, 1); ortho.right = half * Math.max(a, 1); ortho.top = half / Math.min(a, 1); ortho.bottom = -half / Math.min(a, 1);
  ortho.updateProjectionMatrix(); persp.aspect = a; persp.fov = a < 1 ? 32 / a * .9 : 32; persp.updateProjectionMatrix();
};
new ResizeObserver(resize).observe(cv); resize();

const L = loop((dt) => {
  if (!paused) {
    angle += dt * speed * 1.6; // always the same physical direction (anticlockwise seen from above)
    tally[cue ? 'on' : 'off'].t += dt;
  }
  const g = OBJ[current].group; g.rotation.y = angle;
  if (current === 'cube') g.rotation.x = 0; // edges parallel to the axis keep the cube maximally ambiguous
  renderer.render(scene, cue ? persp : ortho);
  updateRates();
}, cv);
L.start();

const $ = (id) => document.getElementById(id);
function updateRates() {
  for (const k of ['off', 'on']) {
    const { n, t } = tally[k]; $('t-' + k).textContent = n;
    $('r-' + k).textContent = t > 5 ? `${(n / t * 60).toFixed(1)} per minute · ${Math.round(t)} s watched` : `${Math.round(t)} s watched`;
  }
}
$('rev-report').onclick = () => {
  tally[cue ? 'on' : 'off'].n++;
  const b = $('rev-report'); b.animate([{ transform: 'scale(.96)' }, { transform: 'scale(1)' }], { duration: 180 });
  if (navigator.vibrate) navigator.vibrate(15);
};
document.addEventListener('keydown', (e) => { if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); $('rev-report').click(); } });
$('rev-cue').onclick = () => {
  cue = !cue; $('rev-cue').setAttribute('aria-pressed', String(cue)); $('rev-cue').textContent = cue ? 'Remove the depth cue' : 'Add a depth cue';
  $('rev-prompt').textContent = cue ? 'Now with depth: keep watching and tap whenever it flips. Does it still reverse?' : 'Watch the centre for a while. Each time the direction seems to flip, tap “I saw it reverse”.';
  applyCue();
};
$('rev-pause').onclick = () => { paused = !paused; $('rev-pause').setAttribute('aria-pressed', String(paused)); $('rev-pause').textContent = paused ? 'Play' : 'Pause'; };
$('rev-reset').onclick = () => { tally.off = { n: 0, t: 0 }; tally.on = { n: 0, t: 0 }; };
$('rev-truth').onclick = () => { const p = $('rev-truth-text'); p.hidden = !p.hidden; p.textContent = 'In 3D it is always turning anticlockwise as seen from above: the front surface moves to the right. Without the depth cue the screen image would be identical if it turned the other way.'; };
seg($('rev-obj'), (v) => show(v));
range('rev-speed', (v) => { speed = v / 100; }, (v) => (v / 40).toFixed(2) + '×');
if (reducedMotion) { $('rev-speed').value = 20; $('rev-speed').dispatchEvent(new Event('input')); }
show('sphere');
window.__vpl.reversible = { tally, fps: L.fps, get cue() { return cue; } };
