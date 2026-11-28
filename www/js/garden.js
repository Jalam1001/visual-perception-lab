// Evolving geometric garden: phyllotaxis flowers of polyhedral petals that grow, bloom, wither and re-seed,
// around a floating nest of rotating Platonic solids. Instanced meshes keep it light enough for phones.
import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { loop, maxDPR, reducedMotion, isSmall, rng } from './common.js';

const GOLD = Math.PI * (3 - Math.sqrt(5));
export function createGarden(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let pr = maxDPR(1.75); renderer.setPixelRatio(pr); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x03030a); scene.fog = new THREE.FogExp2(0x03030a, .055);
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 80); camera.position.set(0, 4.2, 9.5);
  const controls = new OrbitControls(camera, canvas); controls.target.set(0, 1.4, 0); controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 4; controls.maxDistance = 16; controls.maxPolarAngle = Math.PI * .49; controls.autoRotateSpeed = .5;
  scene.add(new THREE.HemisphereLight(0x8899ff, 0x110818, .7));
  const l1 = new THREE.PointLight(0xff4fd8, 30, 18, 1.6), l2 = new THREE.PointLight(0x4fe3ff, 30, 18, 1.6), l3 = new THREE.PointLight(0xffc857, 18, 14, 1.6);
  scene.add(l1, l2, l3);

  // ground: polar lattice of fine glowing lines
  {
    const pts = [];
    for (let r = .5; r <= 8; r += .5) for (let i = 0; i < 128; i++) { const a = i / 128 * Math.PI * 2, b = (i + 1) / 128 * Math.PI * 2; pts.push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(b) * r, 0, Math.sin(b) * r); }
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; pts.push(Math.cos(a) * .5, 0, Math.sin(a) * .5, Math.cos(a) * 8, 0, Math.sin(a) * 8); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3b3f9a, transparent: true, opacity: .35 })));
    // spiral of seed points on the ground (phyllotaxis)
    const sp = []; for (let i = 0; i < 900; i++) { const r = .26 * Math.sqrt(i), a = i * GOLD; sp.push(Math.cos(a) * r, .01, Math.sin(a) * r); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0x9b7bff, size: .05, transparent: true, opacity: .6 })));
  }
  // central nest of Platonic solids
  const nest = new THREE.Group(); nest.position.y = 2.6; scene.add(nest);
  const solids = [new THREE.IcosahedronGeometry(1.1, 0), new THREE.DodecahedronGeometry(.85, 0), new THREE.OctahedronGeometry(.62, 0), new THREE.TetrahedronGeometry(.42, 0), new THREE.IcosahedronGeometry(1.45, 1)];
  const nestCols = [0x4fe3ff, 0xff4fd8, 0xffc857, 0x7dffb0, 0x9b7bff];
  solids.forEach((g, i) => { const m = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: nestCols[i], transparent: true, opacity: i === 4 ? .25 : .85 })); nest.add(m); });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.22, 3), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 2 })); nest.add(core);

  // flowers
  const NF = isSmall ? 9 : 13, NPET = isSmall ? 34 : 48;
  const petalGeo = new THREE.OctahedronGeometry(1, 0); petalGeo.scale(.07, .03, .2); petalGeo.translate(0, 0, .2);
  const petalMat = new THREE.MeshStandardMaterial({ roughness: .35, metalness: .2, emissive: 0x000000, vertexColors: false });
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, NF * NPET); petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(petals);
  const stemGeo = new THREE.CylinderGeometry(.025, .04, 1, 6); stemGeo.translate(0, .5, 0);
  const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshStandardMaterial({ color: 0x2bd99a, roughness: .5, emissive: 0x0a3a2a }), NF); scene.add(stems);
  const budGeo = new THREE.IcosahedronGeometry(.14, 1);
  const buds = new THREE.InstancedMesh(budGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffc857, emissiveIntensity: 1.2 }), NF); scene.add(buds);
  const R = rng(11);
  const flowers = Array.from({ length: NF }, (_, i) => {
    const r = 1.6 + 2.1 * Math.sqrt((i + .5) / NF) * 1.4, a = i * GOLD * 1.0 + .4;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, period: 16 + R() * 10, off: R() * 20, gen: -1 };
  });
  const reseed = (f, gen) => { const q = rng(gen * 131 + Math.round(f.x * 1000)); f.gen = gen; f.hue = q(); f.h = 1.1 + q() * 1.6; f.k = 1 + Math.floor(q() * 3); f.tw = .4 + q() * .8; f.spread = .7 + q() * .7; f.lean = (q() - .5) * .3; };
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), col = new THREE.Color();

  // pollen
  const NPol = isSmall ? 500 : 900, pol = new Float32Array(NPol * 3), polSeed = Float32Array.from({ length: NPol }, () => Math.random());
  const polG = new THREE.BufferGeometry(); polG.setAttribute('position', new THREE.BufferAttribute(pol, 3));
  const polPts = new THREE.Points(polG, new THREE.PointsMaterial({ color: 0xffe7a8, size: .045, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); polPts.frustumCulled = false; scene.add(polPts);

  let speed = reducedMotion ? .25 : 1, paused = false, t = 0;
  const resize = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < .8 ? 60 : 45; camera.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(canvas); resize();
  let ft = 0, fn = 0, lastAdapt = performance.now();
  const L = loop((dt) => {
    const k = paused ? 0 : speed; t += dt * k;
    nest.children.forEach((m, i) => { m.rotation.set(t * .11 * (i + 1) * (i % 2 ? -1 : 1), t * .17 * (i + 1), t * .05 * i); });
    nest.position.y = 2.6 + Math.sin(t * .5) * .15;
    core.scale.setScalar(1 + .15 * Math.sin(t * 2));
    l1.position.set(Math.cos(t * .3) * 5, 3, Math.sin(t * .3) * 5); l2.position.set(Math.cos(t * .3 + 2.1) * 5, 2.5, Math.sin(t * .3 + 2.1) * 5); l3.position.set(0, 4.5 + Math.sin(t * .7), 0);
    flowers.forEach((f, fi) => {
      const life = (t + f.off) / f.period, gen = Math.floor(life), ph = life - gen;
      if (gen !== f.gen) reseed(f, gen + fi * 1000);
      const grow = THREE.MathUtils.smoothstep(ph, 0, .3), bloom = THREE.MathUtils.smoothstep(ph, .15, .55), wither = 1 - THREE.MathUtils.smoothstep(ph, .82, 1);
      const sway = Math.sin(t * .9 + fi) * .06 + f.lean, height = f.h * grow;
      e3.set(sway, 0, sway * .6); q4.setFromEuler(e3); m4.compose(p3.set(f.x, 0, f.z), q4, s3.set(1, Math.max(.001, height), 1)); stems.setMatrixAt(fi, m4);
      const top = new THREE.Vector3(0, height, 0).applyQuaternion(q4).add(p3.set(f.x, 0, f.z));
      m4.compose(top, q4, s3.setScalar(Math.max(.001, grow * wither * (.8 + .2 * Math.sin(t * 2 + fi))))); buds.setMatrixAt(fi, m4);
      for (let i = 0; i < NPET; i++) {
        const u = i / NPET, a = i * GOLD + t * .15 * (fi % 2 ? 1 : -1);
        const rad = f.spread * Math.sqrt(u) * bloom * wither;
        const tilt = (.25 + 1.1 * u) * bloom - .2 + .25 * Math.sin(f.k * a + t * f.tw);
        e3.set(-tilt, a, 0, 'YXZ'); q4.setFromEuler(e3);
        const sc = (.35 + 1.1 * u) * bloom * wither + .001;
        p3.set(Math.sin(a) * rad * .3, rad * .15 * Math.sin(u * 6 + t), Math.cos(a) * rad * .3).add(top);
        m4.compose(p3, q4, s3.set(sc, sc, sc * (1 + .6 * Math.sin(u * 9 + t * f.tw)))); petals.setMatrixAt(fi * NPET + i, m4);
        col.setHSL((f.hue + u * .35 + .05 * Math.sin(t * .2)) % 1, .85, .45 + .2 * u); petals.setColorAt(fi * NPET + i, col);
      }
    });
    stems.instanceMatrix.needsUpdate = buds.instanceMatrix.needsUpdate = petals.instanceMatrix.needsUpdate = true; if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
    for (let i = 0; i < NPol; i++) { const s = polSeed[i], a = s * 80 + t * (.05 + s * .1), r = 1 + s * 6.5; pol[i * 3] = Math.cos(a) * r; pol[i * 3 + 1] = .2 + ((s * 13.7 + t * .08 * (.5 + s)) % 1) * 5; pol[i * 3 + 2] = Math.sin(a) * r; }
    polG.attributes.position.needsUpdate = true;
    controls.update(); renderer.render(scene, camera);
    ft += dt; fn++; const now = performance.now();
    if (now - lastAdapt > 2000) { const avg = ft / fn; ft = 0; fn = 0; lastAdapt = now; if (avg > 1 / 40 && pr > .9) { pr = Math.max(.75, pr * .8); renderer.setPixelRatio(pr); resize(); } }
  }, canvas);
  L.start();
  return { renderer, controls, setSpeed(v) { speed = v; }, setPaused(p) { paused = p; }, fps: L.fps, stop: L.stop, start: L.start, get pixelRatio() { return pr; } };
}
