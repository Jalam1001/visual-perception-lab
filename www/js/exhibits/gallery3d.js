import { createSignature } from '../sphere.js';
import { createGarden } from '../garden.js';
import { seg, range, reducedMotion } from '../common.js';
const $ = (id) => document.getElementById(id);
const scenes = {}, made = {
  sphere: () => createSignature($('g3-sphere'), { interactive: true, zoom: true, density: 1.15, transparent: false }),
  rings: () => createSignature($('g3-rings'), { interactive: true, zoom: true, showSphere: false, rings: 9, ringStyle: 'armillary', density: 1, transparent: false, camZ: 5.6 }),
  garden: () => createGarden($('g3-garden')),
};
let cur = 'sphere', speed = reducedMotion ? .25 : 1, paused = false, auto = false;
function show(k) {
  for (const n of Object.keys(made)) { $('g3-' + n).hidden = n !== k; if (scenes[n] && n !== k) scenes[n].stop(); }
  if (!scenes[k]) scenes[k] = made[k](); else scenes[k].start();
  cur = k; apply();
}
function apply() {
  const s = scenes[cur]; if (!s) return;
  s.setSpeed(speed); s.setPaused(paused);
  if (s.controls) { s.controls.autoRotate = auto && !paused; s.controls.autoRotateSpeed = 1.2 * speed; }
}
seg($('g3-scene'), (v) => show(v));
const sp = range('g3-speed', (v) => { speed = v / 100; apply(); }, (v) => (v / 100).toFixed(2) + '×');
if (reducedMotion) { sp.value = 25; sp.dispatchEvent(new Event('input')); }
const pb = $('g3-pause'); pb.onclick = () => { paused = !paused; pb.setAttribute('aria-pressed', String(paused)); pb.textContent = paused ? 'Play' : 'Pause'; apply(); };
const ab = $('g3-auto'); ab.onclick = () => { auto = !auto; ab.setAttribute('aria-pressed', String(auto)); apply(); };
$('g3-reset').onclick = () => { const s = scenes[cur]; s?.controls?.reset(); };
show('sphere');
setInterval(() => { const s = scenes[cur]; if (s) $('g3-note').textContent = `${s.fps()} fps · ${s.pixelRatio.toFixed(2)}× res`; }, 1000);
window.__vpl.g3 = { scenes, get cur() { return cur; } };
