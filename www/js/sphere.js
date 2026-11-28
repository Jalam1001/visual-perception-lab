// Signature animation: a luminous particle sphere wrapped in interweaving orbital rings.
// Pure three.js points + small GLSL shaders, additive glow, adaptive resolution for phones.
import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { loop, maxDPR, reducedMotion, isSmall } from './common.js';

const PAL = /* glsl */`
vec3 pal(float t, vec3 a, vec3 b, vec3 c, vec3 d){ return a + b*cos(6.28318*(c*t+d)); }
vec3 lab(float t){ return pal(t, vec3(.55,.5,.6), vec3(.45,.45,.4), vec3(1.,1.,1.), vec3(.0,.33,.67)); }`;

const sphereVS = /* glsl */`
uniform float uTime, uSize, uPR, uRadius, uBreath;
attribute float aSeed;
varying vec3 vCol; varying float vA;
${PAL}
void main(){
  vec3 d = normalize(position);
  float t = uTime;
  float band = sin(d.y*9.0 + t*1.1) * sin(atan(d.z, d.x)*5.0 - t*.7);
  float rip = .05*band + .035*sin(d.x*6.0 + t*1.3)*cos(d.z*7.0 - t*.9) + uBreath*.04*sin(t*.8);
  float shell = step(.82, aSeed) * (.18 + .12*sin(t*.6 + aSeed*30.0));
  vec3 p = d * (uRadius*(1.0 + rip) + shell*.35*uRadius*fract(aSeed*7.13));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = .65 + .35*sin(t*2.3 + aSeed*61.0);
  gl_PointSize = uSize * uPR * (.6 + aSeed*.9) * tw * (3.2 / -mv.z);
  vCol = lab(d.y*.32 + band*.18 + t*.035 + aSeed*.08 + shell);
  vCol = mix(vCol, vec3(1.0), .22 + .3*max(band, 0.0)) * 1.25;
  float rim = 1.0 - abs(dot(normalize(mv.xyz), normalize((modelViewMatrix*vec4(d,0.)).xyz)));
  vA = (.55 + .75*rim) * (1.0 - shell*1.4);
}`;
const ringVS = /* glsl */`
uniform float uTime, uSize, uPR, uR, uSpeed, uWeaveK, uWeaveA, uHue, uPulses;
attribute float aT, aSeed, aLane;
varying vec3 vCol; varying float vA;
${PAL}
void main(){
  float th = aT*6.28318 + uTime*uSpeed;
  float r = uR + aLane*.035 + .012*sin(aSeed*40.0 + uTime);
  float w = uWeaveA*sin(uWeaveK*th + uTime*.6) + aLane*.018*cos(th*3.0);
  vec3 p = vec3(cos(th)*r, w, sin(th)*r);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float pulse = pow(fract(aT*uPulses - uTime*uSpeed*.18), 8.0);
  gl_PointSize = uSize * uPR * (.5 + .6*aSeed + 1.8*pulse) * (3.2 / -mv.z);
  vCol = mix(lab(uHue + aT*.25 + aLane*.05), vec3(1.), pulse*.6);
  vA = .5 + .5*pulse;
}`;
const dotFS = /* glsl */`
varying vec3 vCol; varying float vA;
void main(){
  vec2 c = gl_PointCoord - .5; float d = dot(c,c);
  float a = exp(-d*22.0) + .6*exp(-d*140.0);
  if (a < .01) discard;
  gl_FragColor = vec4(vCol * a * vA, 1.0);
}`;

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(.12, 'rgba(190,230,255,.75)');
  grd.addColorStop(.35, 'rgba(140,110,255,.25)'); grd.addColorStop(.7, 'rgba(255,79,216,.06)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{interactive?:boolean, zoom?:boolean, density?:number, rings?:number, ringStyle?:'signature'|'armillary', showSphere?:boolean, camZ?:number, transparent?:boolean}} o
 */
export function createSignature(canvas, o = {}) {
  const density = (o.density ?? 1) * (isSmall ? .6 : 1);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: o.transparent !== false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.preserve });
  let pr = maxDPR(o.maxDPR ?? 2);
  renderer.setPixelRatio(pr);
  renderer.setClearColor(0x000000, o.transparent !== false ? 0 : 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 100);
  camera.position.set(0, .6, o.camZ ?? 6.2);
  const world = new THREE.Group(); scene.add(world);
  const uniforms = []; // every material's uniforms, so time/size update in one place

  const mk = (vs, u) => {
    const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: dotFS, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    uniforms.push(u); return m;
  };
  // sphere: Fibonacci lattice, evenly spread points
  if (o.showSphere !== false) {
    const N = Math.round(14000 * density);
    const pos = new Float32Array(N * 3), seed = new Float32Array(N);
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = ga * i;
      pos[i * 3] = Math.cos(th) * r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(th) * r; seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const m = mk(sphereVS, { uTime: { value: 0 }, uSize: { value: 3.4 }, uPR: { value: pr }, uRadius: { value: 1.25 }, uBreath: { value: 1 } });
    world.add(new THREE.Points(g, m));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .6 }));
    glow.scale.setScalar(3.6); world.add(glow);
  }
  // interweaving orbital rings
  const rings = [];
  const nR = o.rings ?? 6;
  for (let k = 0; k < nR; k++) {
    const armillary = o.ringStyle === 'armillary';
    const per = Math.round((armillary ? 2600 : 1900) * density), lanes = 3, M = per * lanes;
    const aT = new Float32Array(M), aS = new Float32Array(M), aL = new Float32Array(M), pos = new Float32Array(M * 3);
    for (let i = 0; i < M; i++) { aT[i] = (i % per) / per + Math.random() / per; aS[i] = Math.random(); aL[i] = Math.floor(i / per) - 1; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aT', new THREE.BufferAttribute(aT, 1)); g.setAttribute('aSeed', new THREE.BufferAttribute(aS, 1)); g.setAttribute('aLane', new THREE.BufferAttribute(aL, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
    const R = armillary ? 1.0 + k * .22 : 1.62 + (k % 3) * .2;
    const u = { uTime: { value: 0 }, uSize: { value: armillary ? 2.1 : 2.4 }, uPR: { value: pr }, uR: { value: R },
      uSpeed: { value: (k % 2 ? -1 : 1) * (.18 + .05 * k) }, uWeaveK: { value: 3 + (k % 4) }, uWeaveA: { value: armillary ? .05 : .09 + .02 * (k % 3) },
      uHue: { value: k / nR }, uPulses: { value: 2 + (k % 3) } };
    const pts = new THREE.Points(g, mk(ringVS, u));
    const holder = new THREE.Group(); holder.add(pts);
    // tilt each ring plane so rings cross over and under each other
    holder.rotation.set((k * 0.61) % Math.PI, k * 1.07, (k * 0.37) % 1.2);
    world.add(holder); rings.push({ holder, spin: (k % 2 ? 1 : -1) * (.05 + .015 * k) });
  }
  // background star dust
  {
    const N = Math.round(1800 * density), pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(7 + Math.random() * 14); pos.set([v.x, v.y, v.z], i * 3); seed[i] = Math.random() * .5; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const u = { uTime: { value: 0 }, uSize: { value: 1.6 }, uPR: { value: pr }, uRadius: { value: 1 }, uBreath: { value: 0 } };
    const starVS = sphereVS.replace('vec3 p = d * (uRadius*(1.0 + rip) + shell*.35*uRadius*fract(aSeed*7.13));', 'vec3 p = position;').replace('vA = (.55 + .75*rim) * (1.0 - shell*1.4);', 'vA = .55;');
    scene.add(new THREE.Points(g, mk(starVS, u)));
  }

  let controls = null;
  if (o.interactive) {
    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true; controls.enablePan = false; controls.enableZoom = !!o.zoom;
    controls.minDistance = 3; controls.maxDistance = 14; controls.rotateSpeed = .7;
  }

  let speed = reducedMotion ? .2 : (o.speed ?? 1), paused = false, t = 0, spinY = 0;
  let ft = 0, fn = 0, lastAdapt = performance.now();
  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // keep the whole ring system in frame on tall portrait screens
    const halfH = Math.atan(2.25 / camera.position.length());
    camera.fov = Math.max(45, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfH) / (w / h)))); camera.fov = Math.min(camera.fov, 80);
    // short landscape screens (phones on their side): slide the sphere right so the title and buttons sit beside it
    if (o.shiftWhenShort && w / h > 1.5 && h < 560) camera.setViewOffset(w, h, -w * .24, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas); resize();

  const L = loop((dt) => {
    const k = paused ? 0 : speed;
    t += dt * k; spinY += dt * k * .12;
    world.rotation.y = spinY; world.rotation.x = Math.sin(t * .13) * .18;
    for (const r of rings) r.holder.rotateY(dt * k * r.spin);
    for (const u of uniforms) { u.uTime.value = t; u.uPR.value = pr; }
    if (controls) controls.update();
    renderer.render(scene, camera);
    // adaptive resolution: if frames are slow for 2 s, lower the pixel ratio a step
    ft += dt; fn++;
    const now = performance.now();
    if (now - lastAdapt > 2000) {
      const avg = ft / fn; ft = 0; fn = 0; lastAdapt = now;
      if (avg > 1 / 40 && pr > .9) { pr = Math.max(.75, pr * .8); renderer.setPixelRatio(pr); resize(); }
    }
  }, canvas);
  L.start();
  const api = {
    renderer, scene, camera, controls, world,
    setSpeed(v) { speed = v; }, setPaused(p) { paused = p; }, get paused() { return paused; },
    fps: L.fps, get pixelRatio() { return pr; }, stop: L.stop, start: L.start,
  };
  return api;
}
