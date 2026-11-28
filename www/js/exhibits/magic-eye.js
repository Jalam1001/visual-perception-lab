// Single-image stereogram generator (Thimbleby, Inglis & Witten 1994) with original procedural depth maps
// and colour pattern textures. Everything is computed in the browser.
import { seg, range, maxDPR, rng } from '../common.js';

const stage = document.getElementById('sirds-stage');
const cv = document.getElementById('sirds'), rv = document.getElementById('reveal');
const note = document.getElementById('me-note'), guide = document.getElementById('guide');
let shape = 'sphere', spacing = 84, depthPct = 33, texture = 'nebula', mode = 'wall', seed = 1, word = 'SEE', revealOn = false;

const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
/** Depth maps: return z in 0..1 (1 = nearest) for normalised coords u ∈ [-a, a], v ∈ [-1, 1]. */
const SHAPES = {
  sphere(u, v) { // the lab's emblem: a sphere inside a tilted ring
    const r = Math.hypot(u, v), sp = r < .55 ? Math.sqrt(1 - (r / .55) ** 2) : 0;
    const ru = u, rv2 = v / .38, rr = Math.hypot(ru, rv2), ring = smooth(.13, 0, Math.abs(rr - 1.0)) * (v > 0 || r > .55 ? 1 : 0);
    return Math.max(sp * .95, ring * .55 + (v > 0 ? .25 : .05) * ring);
  },
  eye(u, v) {
    const lid = Math.abs(v) < .55 * (1 - (u / 1.1) ** 2) ? 1 : 0, edge = smooth(0, .08, .55 * (1 - (u / 1.1) ** 2) - Math.abs(v));
    const r = Math.hypot(u, v), iris = smooth(.36, .32, r), pupil = smooth(.14, .1, r);
    return lid ? .3 * edge + .4 * iris + .25 * pupil : 0;
  },
  star(u, v) {
    const a = Math.atan2(v, u), r = Math.hypot(u, v), k = 6;
    const rs = .45 + .4 * Math.pow(Math.abs(Math.cos(k / 2 * a)), 3);
    return r < rs ? .35 + .6 * (1 - r / rs) : 0;
  },
  spiral(u, v) {
    const a = (Math.atan2(v, u) + Math.PI) / (2 * Math.PI), r = Math.hypot(u, v);
    if (r > .95 || r < .12) return r <= .12 ? 1 : 0;
    return Math.floor(a * 12) / 12 * .9 + .05;
  },
  ripple(u, v) { const r = Math.hypot(u, v) * 9; return r < 9 ? (.5 + .5 * Math.cos(r)) * (1 - r / 9) * .9 : 0; },
  cubes(u, v) {
    const boxes = [[-.6, -.4, .5, .9], [.5, -.35, .4, .5], [0, .35, .55, .7], [-.85, .5, .3, .3], [.9, .5, .3, .2]];
    let z = 0; for (const [x, y, s, d] of boxes) if (Math.abs(u - x) < s / 2 && Math.abs(v - y) < s / 2) z = Math.max(z, d);
    return z;
  },
};
let randomBlobs = [];
function makeRandom() { // an original shape every time: rings, domes and petals from a seed
  const R = rng(seed * 977 + 13); randomBlobs = [];
  const n = 3 + Math.floor(R() * 4);
  for (let i = 0; i < n; i++) randomBlobs.push({ type: Math.floor(R() * 3), x: (R() - .5) * 1.6, y: (R() - .5) * 1.2, s: .2 + R() * .4, d: .3 + R() * .65, k: 3 + Math.floor(R() * 5) });
}
SHAPES.random = (u, v) => {
  let z = 0;
  for (const b of randomBlobs) {
    const dx = u - b.x, dy = v - b.y, r = Math.hypot(dx, dy) / b.s;
    let h = 0;
    if (b.type === 0) h = r < 1 ? Math.sqrt(1 - r * r) : 0; // dome
    else if (b.type === 1) h = smooth(.25, 0, Math.abs(r - .8)); // ring
    else { const a = Math.atan2(dy, dx), rr = .6 + .4 * Math.cos(b.k * a); h = r < rr ? 1 - r / rr * .5 : 0; } // flower
    z = Math.max(z, h * b.d);
  }
  return z;
};

function wordDepth(W, H) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.filter = `blur(${Math.round(Math.min(W, H) * .012)}px)`;
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = H * .62; g.font = `900 ${fs}px system-ui, sans-serif`;
  const tw = g.measureText(word || ' ').width; if (tw > W * .86) { fs *= W * .86 / tw; g.font = `900 ${fs}px system-ui, sans-serif`; }
  g.fillText(word || ' ', W / 2, H / 2);
  const d = g.getImageData(0, 0, W, H).data, z = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) z[i] = d[i * 4] / 255 * .85;
  return z;
}

function buildDepth(W, H) {
  if (shape === 'word') return wordDepth(W, H);
  if (shape === 'random') makeRandom();
  const z = new Float32Array(W * H), f = SHAPES[shape], a = W / H;
  for (let y = 0; y < H; y++) { const v = (y / H) * 2 - 1; for (let x = 0; x < W; x++) z[y * W + x] = Math.min(1, Math.max(0, f(((x / W) * 2 - 1) * a / .95, v / .95))); }
  return z;
}

// Pattern texture: a vertical strip at least one repeat wide, full height.
function buildTexture(tw, H) {
  const c = document.createElement('canvas'); c.width = tw; c.height = H; const g = c.getContext('2d');
  const R = rng(seed * 31 + 7);
  if (texture === 'mono') {
    const img = g.createImageData(tw, H);
    for (let i = 0; i < tw * H; i++) { const v = R() < .5 ? 20 : 235; img.data.set([v, v, v, 255], i * 4); }
    g.putImageData(img, 0, 0);
  } else if (texture === 'confetti') {
    g.fillStyle = '#0a0b1a'; g.fillRect(0, 0, tw, H);
    const n = Math.round(tw * H / 22);
    for (let i = 0; i < n; i++) { g.fillStyle = `hsl(${Math.floor(R() * 360)} 90% ${45 + R() * 30}%)`; g.beginPath(); g.arc(R() * tw, R() * H, 1 + R() * tw * .035, 0, Math.PI * 2); g.fill(); }
  } else if (texture === 'mosaic') {
    const s = Math.max(5, Math.round(tw / 9));
    for (let y = 0; y < H; y += s) for (let x = 0; x < tw; x += s) {
      const h = (seed * 40 + y * .6 + R() * 90) % 360;
      g.fillStyle = `hsl(${h} 85% ${35 + R() * 35}%)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y); g.lineTo(x, y + s); g.fill();
      g.fillStyle = `hsl(${(h + 150) % 360} 80% ${30 + R() * 40}%)`; g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + s, y + s); g.lineTo(x, y + s); g.fill();
    }
  } else { // nebula: layered value noise mapped through a cosine palette, plus fine speckle for fusion
    const img = g.createImageData(tw, H); const gs = 12, gw = Math.ceil(tw / gs) + 2, gh = Math.ceil(H / gs) + 2;
    const grid = Array.from({ length: 3 }, () => Float32Array.from({ length: gw * gh }, R));
    const val = (L, x, y, sc) => { x /= sc; y /= sc; const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const at = (i, j) => grid[L][((j % gh) * gw + (i % gw))]; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      return (at(xi, yi) * (1 - sx) + at(xi + 1, yi) * sx) * (1 - sy) + (at(xi, yi + 1) * (1 - sx) + at(xi + 1, yi + 1) * sx) * sy; };
    for (let y = 0; y < H; y++) for (let x = 0; x < tw; x++) {
      const n = .55 * val(0, x, y, gs * .9) + .3 * val(1, x * 2.1, y * 2.1, gs) + .15 * val(2, x * 4.3, y * 4.3, gs);
      const t = n * 1.6 + y / H * .4 + seed * .13, sp = R() * .35;
      const r = 255 * (.5 + .5 * Math.cos(6.283 * (t + 0))) * (.65 + sp), gg = 255 * (.5 + .5 * Math.cos(6.283 * (t + .33))) * (.65 + sp), b = 255 * (.5 + .5 * Math.cos(6.283 * (t + .67))) * (.65 + sp);
      img.data.set([Math.min(255, r), Math.min(255, gg), Math.min(255, b), 255], (y * tw + x) * 4);
    }
    g.putImageData(img, 0, 0);
  }
  return g.getImageData(0, 0, tw, H).data;
}

function render() {
  const t0 = performance.now();
  const wCss = stage.clientWidth, hCss = Math.round(wCss / (wCss > 700 ? 1.6 : wCss > 480 ? 1.25 : 1));
  stage.style.height = hCss + 'px';
  const dpr = Math.min(maxDPR(2), 2), W = Math.round(wCss * dpr), H = Math.round(hCss * dpr);
  cv.width = rv.width = W; cv.height = rv.height = H;
  const sepFar = Math.round(spacing * dpr), E = sepFar * 2, mu = depthPct / 100;
  let Z = buildDepth(W, H);
  if (mode === 'cross') Z = Z.map((z) => 1 - z); // cross-eyed viewing reverses disparity; flip depth so the shape still rises
  const tex = buildTexture(sepFar + 2, H);
  const tw = sepFar + 2;
  const out = cv.getContext('2d').createImageData(W, H), px = new Uint32Array(out.data.buffer), tex32 = new Uint32Array(tex.buffer);
  const same = new Int32Array(W), row = new Uint32Array(W);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) same[x] = x;
    const off = y * W;
    for (let x = 0; x < W; x++) {
      const z = Z[off + x];
      const s = Math.round((1 - mu * z) * E / (2 - mu * z));
      let left = x - (s >> 1), right = left + s;
      if (left < 0 || right >= W) continue;
      // hidden-surface removal: skip if something nearer blocks either eye
      let t = 1, zt, visible;
      do { zt = z + 2 * (2 - mu * z) * t / (mu * E); visible = Z[off + x - t] < zt && Z[off + x + t] < zt; t++; } while (visible && zt < 1 && x - t >= 0 && x + t < W);
      if (!visible) continue;
      let k = same[left];
      while (k !== left && k !== right) { if (k < right) left = k; else { left = right; right = k; } k = same[left]; }
      same[left] = right;
    }
    for (let x = W - 1; x >= 0; x--) row[x] = same[x] === x ? tex32[y * tw + (x % tw)] : row[same[x]];
    px.set(row, off);
  }
  cv.getContext('2d').putImageData(out, 0, 0);
  // reveal image: shaded relief of the depth map in luminous colour
  const ri = rv.getContext('2d').createImageData(W, H), rd = ri.data, Zs = mode === 'cross' ? Z.map((z) => 1 - z) : Z;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, z = Zs[i], nx = (Zs[i - 1] - Zs[i + 1]) * 60 / dpr, ny = (Zs[i - W] - Zs[i + W]) * 60 / dpr;
    const sh = Math.max(0, Math.min(1, .55 + (-.5 * nx - .7 * ny) / Math.sqrt(nx * nx + ny * ny + 1)));
    const t = z * .8 + .55;
    rd[i * 4] = (40 + 215 * (.5 + .5 * Math.cos(6.283 * t))) * (.25 + .75 * sh) * (.2 + .8 * Math.min(1, z * 3));
    rd[i * 4 + 1] = (40 + 215 * (.5 + .5 * Math.cos(6.283 * (t + .33)))) * (.25 + .75 * sh) * (.2 + .8 * Math.min(1, z * 3));
    rd[i * 4 + 2] = (60 + 195 * (.5 + .5 * Math.cos(6.283 * (t + .67)))) * (.25 + .75 * sh) * (.25 + .75 * Math.min(1, z * 3));
    rd[i * 4 + 3] = 255;
  }
  rv.getContext('2d').putImageData(ri, 0, 0);
  guide.style.gap = `${spacing - 12}px`;
  note.textContent = `${shape === 'word' ? '“' + word + '”' : shape} · ${spacing}px repeat · ${Math.round(performance.now() - t0)} ms`;
  window.__vpl.magicEye = { W, H, ms: performance.now() - t0, shape };
}
let pending = 0;
const schedule = (delay = 120) => { clearTimeout(pending); note.textContent = 'Generating…'; pending = setTimeout(() => requestAnimationFrame(render), delay); };

const wordField = document.getElementById('word-field');
seg(document.getElementById('me-shape'), (v) => { shape = v; if (v === 'random') seed++; wordField.hidden = v !== 'word'; schedule(0); });
seg(document.getElementById('me-texture'), (v) => { texture = v; schedule(0); });
seg(document.getElementById('me-mode'), (v) => { mode = v; schedule(0); });
range('me-spacing', (v) => { spacing = v; schedule(); }, (v) => v + ' px');
range('me-depth', (v) => { depthPct = v; schedule(); }, (v) => v + '%');
document.getElementById('me-word').addEventListener('input', (e) => { word = e.target.value.toUpperCase().slice(0, 10); schedule(250); });
document.getElementById('me-new').onclick = () => { seed++; schedule(0); };
const rb = document.getElementById('me-reveal');
rb.onclick = () => { revealOn = !revealOn; rv.style.opacity = revealOn ? 1 : 0; rb.setAttribute('aria-pressed', String(revealOn)); rb.textContent = revealOn ? 'Hide the shape' : 'Reveal the shape'; };
let lastW = 0;
new ResizeObserver(() => { if (Math.abs(stage.clientWidth - lastW) > 4) { lastW = stage.clientWidth; schedule(150); } }).observe(stage);
