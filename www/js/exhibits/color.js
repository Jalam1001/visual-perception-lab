import * as THREE from '../../vendor/three/three.module.min.js';
import { OrbitControls } from '../../vendor/three/OrbitControls.js';
import { fitCanvas, seg, range, loop, maxDPR, rng } from '../common.js';
const $ = (id) => document.getElementById(id);

/* ---------------- Identical tiles ---------------- */
{
  const cv = $('tiles'), ctx = cv.getContext('2d');
  let mode = 'shadow', bridge = false, mask = false, values = false, tile = '#8a7060';
  const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  function draw() {
    const { w, h, dpr } = fitCanvas(cv); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let A, B, col; // tile rectangles in screen space + their exact colour
    if (mode === 'shadow') {
      const L = 206, D = 118, f = D / L; col = hex(D, D, D);
      ctx.fillStyle = '#1a1c2a'; ctx.fillRect(0, 0, w, h);
      const n = 6, S = Math.min(w * .86 / (n * 1.414), h * .82 / (n * 1.414 * .56 + 1.3)); // tile size before transform
      const cx = w / 2, cy = h * .56;
      const M = new DOMMatrix().translate(cx, cy).scale(1, .56).rotate(45);
      const tileOf = (i, j) => [(i - n / 2) * S, (j - n / 2) * S];
      ctx.save(); ctx.setTransform(new DOMMatrix([dpr, 0, 0, dpr, 0, 0]).multiply(M));
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const [x, y] = tileOf(i, j); const v = (i + j) % 2 ? D : L; ctx.fillStyle = hex(v, v, v); ctx.fillRect(x, y, S + .5, S + .5); }
      // soft shadow cast by the sphere: multiply, exactly factor f at tile B's centre
      const bi = 3, bj = 3, [bx, by] = tileOf(bi, bj), sxc = bx + S / 2, syc = by + S / 2; // B = a light tile ((i+j) even) in the centre of the shadow
      const g = ctx.createRadialGradient(sxc, syc, 0, sxc, syc, S * 2.0); const k = Math.round(255 * f);
      g.addColorStop(0, `rgb(${k},${k},${k})`); g.addColorStop(.25, `rgb(${k},${k},${k})`); g.addColorStop(1, '#fff');
      ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = g; ctx.fillRect(-n * S, -n * S, 2 * n * S, 2 * n * S); ctx.globalCompositeOperation = 'source-over';
      const ai = 0, aj = 1, [ax, ay] = tileOf(ai, aj); // A = a dark tile away from the shadow
      ctx.fillStyle = col; ctx.fillRect(ax, ay, S + .5, S + .5); ctx.fillRect(bx, by, S + .5, S + .5);
      ctx.restore();
      const P = (x, y) => M.transformPoint(new DOMPoint(x, y));
      A = P(ax + S / 2, ay + S / 2); B = P(sxc, syc);
      // the sphere that casts the shadow (up and to the right of B)
      const sp = P(sxc + S * 1.1, syc - S * 1.1), R = S * .95;
      const gs = ctx.createRadialGradient(sp.x - R * .35, sp.y - R * 1.45, R * .1, sp.x, sp.y - R, R * 1.05);
      gs.addColorStop(0, '#d8fff0'); gs.addColorStop(.35, '#3fd69a'); gs.addColorStop(1, '#0b3a2a');
      ctx.fillStyle = gs; ctx.beginPath(); ctx.arc(sp.x, sp.y - R, R, 0, Math.PI * 2); ctx.fill();
      ctx.font = `700 ${Math.round(S * .42)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; ctx.fillText('A', A.x, A.y - S * .62); ctx.fillText('B', B.x, B.y - S * .62);
      A.s = B.s = S * .48;
    } else {
      const s = Math.min(w, h) * .2; col = tile;
      if (mode === 'gradient') { const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#08080c'); g.addColorStop(1, '#f2f2f6'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
      else { ctx.fillStyle = '#f2b8de'; ctx.fillRect(0, 0, w / 2, h); ctx.fillStyle = '#3a4a12'; ctx.fillRect(w / 2, 0, w / 2, h); }
      A = { x: w * .25, y: h / 2, s: s / 2 }; B = { x: w * .75, y: h / 2, s: s / 2 };
      ctx.fillStyle = col; ctx.fillRect(A.x - s / 2, A.y - s / 2, s, s); ctx.fillRect(B.x - s / 2, B.y - s / 2, s, s);
      ctx.font = `700 ${Math.round(s * .3)}px system-ui`; ctx.textAlign = 'center'; ctx.fillStyle = mode === 'gradient' ? '#888' : '#fff';
      ctx.fillText('A', A.x, A.y - s * .75); ctx.fillText('B', B.x, B.y - s * .75);
    }
    if (mask) { // cover everything except the two tiles with neutral grey
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h);
      for (const T of [A, B]) ctx.rect(T.x - T.s * .5, T.y - T.s * .5, T.s, T.s);
      ctx.clip('evenodd'); ctx.fillStyle = '#7a7a7a'; ctx.fillRect(0, 0, w, h); ctx.restore();
    }
    if (bridge) { const th = Math.max(10, A.s * .4); ctx.strokeStyle = col; ctx.lineWidth = th; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); }
    if (values) {
      ctx.font = '600 13px system-ui'; ctx.textAlign = 'center';
      for (const T of [A, B]) { const lbl = col.toUpperCase(); ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(T.x - 38, T.y + T.s * .6 + 4, 76, 22); ctx.fillStyle = '#fff'; ctx.fillText(lbl, T.x, T.y + T.s * .6 + 20); }
    }
  }
  const tog = (id, set) => { const b = $(id); b.onclick = () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); set(v); draw(); }; };
  tog('t-bridge', (v) => bridge = v); tog('t-mask', (v) => mask = v); tog('t-values', (v) => values = v);
  seg($('t-mode'), (v) => { mode = v; $('t-pick-wrap').style.visibility = v === 'shadow' ? 'hidden' : 'visible'; draw(); });
  $('t-pick-wrap').style.visibility = 'hidden';
  $('t-pick').addEventListener('input', (e) => { tile = e.target.value; draw(); });
  new ResizeObserver(draw).observe(cv);
}

/* ---------------- 3D room: paint vs. light ---------------- */
function kelvinRGB(k) { // Tanner Helland's blackbody approximation
  const t = k / 100; let r, g, b;
  r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = (v) => Math.min(255, Math.max(0, v)) / 255; return new THREE.Color(c(r), c(g), c(b));
}
{
  const cv = $('room');
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
  renderer.setPixelRatio(maxDPR(1.75)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(55, 1, .05, 50); camera.position.set(2.2, 1.6, 3.4);
  const controls = new OrbitControls(camera, cv); controls.target.set(0, 1, 0); controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 1.5; controls.maxDistance = 4.2; controls.maxPolarAngle = Math.PI * .55; controls.minAzimuthAngle = -1.0; controls.maxAzimuthAngle = 1.0;
  const paint = { wall: new THREE.MeshStandardMaterial({ roughness: .92 }), floor: new THREE.MeshStandardMaterial({ roughness: .6 }),
    sphere: new THREE.MeshStandardMaterial({ roughness: .35 }), cube: new THREE.MeshStandardMaterial({ roughness: .55 }) };
  const W = 6, H = 3, D = 6;
  const wallG = new THREE.PlaneGeometry(W, H);
  const mkWall = (x, z, ry) => { const m = new THREE.Mesh(wallG, paint.wall); m.position.set(x, H / 2, z); m.rotation.y = ry; m.receiveShadow = true; m.userData.paint = 'wall'; scene.add(m); return m; };
  mkWall(0, -D / 2, 0); mkWall(-W / 2, 0, Math.PI / 2); mkWall(W / 2, 0, -Math.PI / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), paint.wall); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; ceil.userData.paint = 'wall'; scene.add(ceil);
  // floor: generated parquet texture modulating the floor paint
  const fc = document.createElement('canvas'); fc.width = fc.height = 512; const fg = fc.getContext('2d'); const R = rng(5);
  for (let y = 0; y < 16; y++) for (let x = -1; x < 4; x++) { const v = 200 + R() * 55; fg.fillStyle = `rgb(${v},${v},${v})`; fg.fillRect(x * 128 + (y % 2) * 64, y * 32, 128, 32); fg.strokeStyle = 'rgba(0,0,0,.25)'; fg.strokeRect(x * 128 + (y % 2) * 64, y * 32, 128, 32); }
  const ft = new THREE.CanvasTexture(fc); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(3, 3); ft.colorSpace = THREE.SRGBColorSpace; paint.floor.map = ft;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), paint.floor); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.paint = 'floor'; scene.add(floor);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(.45, 64, 32), paint.sphere); sphere.position.set(-.8, .45, -.4); sphere.castShadow = true; sphere.userData.paint = 'sphere'; scene.add(sphere);
  const cube = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, .7), paint.cube); cube.position.set(.9, .35, -.9); cube.rotation.y = .5; cube.castShadow = true; cube.userData.paint = 'cube'; scene.add(cube);
  // a pedestal + small icosahedron sculpture, and a generated painting on the back wall (neutral-grey frame as a reference)
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(.25, .3, .9, 32), paint.wall); ped.position.set(1.9, .45, .6); ped.castShadow = true; ped.receiveShadow = true; ped.userData.paint = 'wall'; scene.add(ped);
  const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(.28, 0), paint.cube); ico.position.set(1.9, 1.2, .6); ico.castShadow = true; ico.userData.paint = 'cube'; scene.add(ico);
  const pc = document.createElement('canvas'); pc.width = 512; pc.height = 340; const pg = pc.getContext('2d');
  pg.fillStyle = '#f1ece2'; pg.fillRect(0, 0, 512, 340);
  for (let i = 0; i < 14; i++) { pg.fillStyle = `hsl(${(i * 47) % 360} 70% ${40 + (i % 3) * 12}%)`; pg.beginPath(); pg.arc(256 + Math.cos(i) * 120, 170 + Math.sin(i * 1.7) * 80, 70 - i * 4, 0, Math.PI * 2); pg.globalAlpha = .75; pg.fill(); }
  pg.globalAlpha = 1; const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
  const painting = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.06), new THREE.MeshStandardMaterial({ map: pt, roughness: .8 })); painting.position.set(-.3, 1.75, -D / 2 + .035); scene.add(painting);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.74, 1.2, .04), new THREE.MeshStandardMaterial({ color: 0x777777, roughness: .7 })); frame.position.set(-.3, 1.75, -D / 2 + .005); scene.add(frame);

  const key = new THREE.SpotLight(0xffffff, 40, 14, Math.PI / 3.2, .5, 1.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0005;
  key.target.position.set(0, .4, -.6); scene.add(key, key.target);
  const amb = new THREE.HemisphereLight(0xffffff, 0x444444, .55); scene.add(amb);
  let kelvin = 5500, tint = null, inten = 1, dir = -30;
  const applyLight = () => {
    const c = tint || kelvinRGB(kelvin); key.color.copy(c); amb.color.copy(c); amb.groundColor.copy(c).multiplyScalar(.35);
    key.intensity = 40 * inten; amb.intensity = .55 * inten;
    const a = dir * Math.PI / 180; key.position.set(Math.sin(a) * 2.6, 2.85, Math.cos(a) * 1.2 + .6);
  };
  const setPaint = (k, v) => { paint[k].color.set(v); };
  for (const k of ['wall', 'floor', 'sphere', 'cube']) { const el = $('p-' + k); setPaint(k, el.value); el.addEventListener('input', () => setPaint(k, el.value)); }
  const kIn = range('l-kelvin', (v) => { kelvin = v; tint = null; applyLight(); }, (v) => v + ' K');
  range('l-int', (v) => { inten = v / 100; applyLight(); }, (v) => v + '%');
  range('l-dir', (v) => { dir = v; applyLight(); }, (v) => v + '°');
  seg($('l-preset'), (v) => {
    if (v === 'magenta') tint = new THREE.Color(1, .25, .85); else if (v === 'green') tint = new THREE.Color(.3, 1, .35);
    else { tint = null; kIn.value = v; kIn.dispatchEvent(new Event('input')); }
    applyLight();
  });
  applyLight();
  const resize = () => { const w = cv.clientWidth, h = cv.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 1 ? 70 : 55; camera.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(cv); resize();
  let probe = null;
  const L = loop(() => {
    controls.update(); renderer.render(scene, camera);
    if (probe) { // read the pixel straight after rendering, before the buffer is cleared
      const gl = renderer.getContext(), px = new Uint8Array(4), pr = renderer.getPixelRatio();
      gl.readPixels(Math.floor(probe.x * pr), Math.floor((cv.clientHeight - probe.y) * pr), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const hx = '#' + [px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
      $('m-screen').style.background = hx; $('m-screen-t').textContent = hx.toUpperCase();
      probe = null;
    }
  }, cv);
  L.start();
  // tap (not drag) to measure
  let down = null; const ray = new THREE.Raycaster();
  cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    ray.setFromCamera(new THREE.Vector2(x / b.width * 2 - 1, -(y / b.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(scene.children, false).find((h) => h.object.userData.paint);
    if (hit) { const k = hit.object.userData.paint, c = '#' + paint[k].color.getHexString(); $('m-paint').style.background = c; $('m-paint-t').textContent = `${k} ${c.toUpperCase()}`; probe = { x, y }; }
  });
  window.__vpl.room = { renderer, fps: L.fps };
}
