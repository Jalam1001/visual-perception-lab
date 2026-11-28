import { fitCanvas, seg, range, loop, rng, clamp } from '../common.js';

/* ---------------- Kanizsa illusory triangle ---------------- */
{
  const cv = document.getElementById('kanizsa'), ctx = cv.getContext('2d');
  const note = document.getElementById('kanizsa-note');
  let field = 'dark', discColor = '#ffffff', outline = false, peek = false;
  let W = 0, H = 0, s = 0, r = 0, C = { x: 0, y: 0 }, T = [];
  const discs = [0, 1, 2].map(() => ({ x: 0, y: 0, rot: 0, target: -1, rx: 0, ry: 0 })); // rx,ry relative positions 0..1
  let rand = rng(7);
  const layout = () => {
    const f = fitCanvas(cv); W = f.w; H = f.h; ctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
    s = Math.min(W, H) * .56; r = s * .19; C = { x: W / 2, y: H / 2 + s * .06 };
    const R = s / Math.sqrt(3);
    T = [0, 1, 2].map((i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; return { x: C.x + R * Math.cos(a), y: C.y + R * Math.sin(a) }; });
    for (const d of discs) { if (d.target >= 0) { d.x = T[d.target].x; d.y = T[d.target].y; } else { d.x = d.rx * W; d.y = d.ry * H; } }
  };
  const aligned = (i) => Math.atan2(C.y - T[i].y, C.x - T[i].x); // notch faces the centroid
  const scatter = () => {
    const spots = [[.17, .16], [.83, .2], [.5, .9], [.15, .84], [.86, .82]];
    const pick = spots.sort(() => rand() - .5).slice(0, 3);
    discs.forEach((d, i) => { d.target = -1; d.rx = pick[i][0]; d.ry = pick[i][1]; d.rot = rand() * Math.PI * 2; d.goal = d.rot; });
    layout();
  };
  const snap = (d) => {
    for (let i = 0; i < 3; i++) {
      if (discs.some((o) => o !== d && o.target === i)) continue;
      if (Math.hypot(d.x - T[i].x, d.y - T[i].y) < r * 1.1) { d.target = i; d.x = T[i].x; d.y = T[i].y; d.goal = aligned(i); return; }
    }
    d.target = -1; d.rx = d.x / W; d.ry = d.y / H;
  };
  const draw = () => {
    const bg = field === 'dark' ? '#05060c' : '#f4f4f0';
    const fg = field === 'dark' ? discColor : (discColor === '#ffffff' ? '#0b0b10' : discColor);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // faint target marks
    const placed = discs.filter((d) => d.target >= 0).length;
    if (placed < 3) {
      ctx.save(); ctx.strokeStyle = field === 'dark' ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.14)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 1.5;
      T.forEach((t, i) => { if (!discs.some((d) => d.target === i)) { ctx.beginPath(); ctx.arc(t.x, t.y, r, 0, Math.PI * 2); ctx.stroke(); } });
      ctx.restore();
    }
    if (outline) { // classic inverted outline triangle, interrupted by the (illusory) front triangle
      const R2 = s / Math.sqrt(3) * .78;
      const V = [0, 1, 2].map((i) => { const a = Math.PI / 2 + i * 2 * Math.PI / 3; return { x: C.x + R2 * Math.cos(a), y: C.y + R2 * Math.sin(a) }; });
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.moveTo(T[0].x, T[0].y); ctx.lineTo(T[1].x, T[1].y); ctx.lineTo(T[2].x, T[2].y); ctx.closePath(); ctx.clip('evenodd');
      ctx.strokeStyle = fg; ctx.lineWidth = Math.max(2, s * .012); ctx.lineJoin = 'miter';
      ctx.beginPath(); ctx.moveTo(V[0].x, V[0].y); ctx.lineTo(V[1].x, V[1].y); ctx.lineTo(V[2].x, V[2].y); ctx.closePath(); ctx.stroke(); ctx.restore();
    }
    for (const d of discs) {
      ctx.fillStyle = fg; ctx.beginPath();
      const half = Math.PI / 6; // 60° notch = the triangle's interior angle
      ctx.moveTo(d.x, d.y); ctx.arc(d.x, d.y, r, d.rot + half, d.rot - half + Math.PI * 2); ctx.closePath(); ctx.fill();
    }
    if (peek) { ctx.save(); ctx.strokeStyle = '#ffc857'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(T[0].x, T[0].y); ctx.lineTo(T[1].x, T[1].y); ctx.lineTo(T[2].x, T[2].y); ctx.closePath(); ctx.stroke(); ctx.restore(); }
    note.textContent = placed === 3 ? 'All in place — is there a triangle?' : `${placed} / 3 in place`;
  };
  let drag = null, dirty = true;
  cv.addEventListener('pointerdown', (e) => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    for (let i = discs.length - 1; i >= 0; i--) {
      const d = discs[i];
      if (Math.hypot(x - d.x, y - d.y) < r * 1.25) { drag = { d, dx: x - d.x, dy: y - d.y }; d.target = -1; cv.setPointerCapture(e.pointerId); discs.push(discs.splice(i, 1)[0]); break; }
    }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return; const b = cv.getBoundingClientRect();
    drag.d.x = clamp(e.clientX - b.left - drag.dx, r * .5, W - r * .5); drag.d.y = clamp(e.clientY - b.top - drag.dy, r * .5, H - r * .5); dirty = true;
  });
  const end = () => { if (drag) { snap(drag.d); drag = null; dirty = true; } };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  // smooth rotation toward goal
  loop((dt) => {
    for (const d of discs) {
      if (d.goal === undefined) continue;
      let diff = Math.atan2(Math.sin(d.goal - d.rot), Math.cos(d.goal - d.rot));
      if (Math.abs(diff) > .001) { d.rot += diff * Math.min(1, dt * 9); dirty = true; }
    }
    if (dirty) { draw(); dirty = false; }
  }, cv).start();
  new ResizeObserver(() => { layout(); dirty = true; }).observe(cv);
  document.getElementById('k-scatter').onclick = () => { scatter(); dirty = true; };
  document.getElementById('k-solve').onclick = () => { discs.forEach((d, i) => { d.target = -1; }); discs.forEach((d, i) => { d.target = i; d.goal = aligned(i); }); layout(); dirty = true; };
  const tog = (id, fn) => { const b = document.getElementById(id); b.onclick = () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); fn(v); dirty = true; }; };
  tog('k-outline', (v) => outline = v); tog('k-peek', (v) => peek = v);
  seg(document.getElementById('k-field'), (v) => { field = v; dirty = true; });
  seg(document.getElementById('k-color'), (v) => { discColor = v; dirty = true; });
  scatter();
  window.__vpl.kanizsa = { discs, T: () => T, r: () => r };
}

/* ---------------- Grouping by colour similarity ---------------- */
{
  const cv = document.getElementById('groups'), ctx = cv.getContext('2d');
  const N = 12; // 12 × 12 fixed lattice
  let pattern = 'none', diff = .7, paintIdx = 0, showGrid = false;
  const cls = new Uint8Array(N * N); // 0 = colour A, 1 = colour B
  const cur = new Float32Array(N * N); // animated 0..1 mix
  const heart = (i, j) => { const x = (j - 5.5) / 4.6, y = -(i - 5.8) / 4.6; return (x * x + y * y - 1) ** 3 - x * x * y ** 3 < 0; };
  const apply = () => {
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      let v = 0;
      switch (pattern) {
        case 'rows': v = i % 2; break;
        case 'cols': v = j % 2; break;
        case 'diag': v = (i + j) % 3 === 0 ? 1 : 0; break;
        case 'blocks': v = (Math.floor(i / 3) + Math.floor(j / 3)) % 2; break;
        case 'rings': v = Math.floor(Math.max(Math.abs(i - 5.5), Math.abs(j - 5.5))) % 2; break;
        case 'figure': v = heart(i, j) ? 1 : 0; break;
      }
      cls[i * N + j] = v;
    }
  };
  const A = [196, 80, 60], B0 = [196, 80, 60], B1 = [322, 85, 62];
  const colB = () => [B0[0] + (B1[0] - B0[0]) * diff, B0[1] + (B1[1] - B0[1]) * diff, B0[2] + (B1[2] - B0[2]) * diff];
  let W, H, cell, ox, oy;
  const draw = () => {
    const f = fitCanvas(cv); W = f.w; H = f.h; ctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
    ctx.fillStyle = '#05060c'; ctx.fillRect(0, 0, W, H);
    cell = Math.min(W, H) / (N + 1); ox = (W - cell * (N - 1)) / 2; oy = (H - cell * (N - 1)) / 2;
    const b = colB(), rad = cell * .3;
    if (showGrid) { ctx.strokeStyle = 'rgba(255,200,87,.35)'; ctx.lineWidth = 1; for (let k = 0; k < N; k++) { ctx.beginPath(); ctx.moveTo(ox + k * cell, oy); ctx.lineTo(ox + k * cell, oy + (N - 1) * cell); ctx.moveTo(ox, oy + k * cell); ctx.lineTo(ox + (N - 1) * cell, oy + k * cell); ctx.stroke(); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const m = cur[i * N + j];
      const h = A[0] + (b[0] - A[0]) * m, s = A[1] + (b[1] - A[1]) * m, l = A[2] + (b[2] - A[2]) * m;
      ctx.fillStyle = `hsl(${h} ${s}% ${l}%)`; ctx.beginPath(); ctx.arc(ox + j * cell, oy + i * cell, rad, 0, Math.PI * 2); ctx.fill();
    }
  };
  let dirty = true, painting = false;
  loop((dt) => {
    let moving = false;
    for (let k = 0; k < N * N; k++) { const d = cls[k] - cur[k]; if (Math.abs(d) > .002) { cur[k] += d * Math.min(1, dt * 10); moving = true; } else cur[k] = cls[k]; }
    if (moving || dirty) { draw(); dirty = false; }
  }, cv).start();
  const paintAt = (e) => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const j = Math.round((x - ox) / cell), i = Math.round((y - oy) / cell);
    if (i >= 0 && j >= 0 && i < N && j < N && Math.hypot(x - (ox + j * cell), y - (oy + i * cell)) < cell * .55) cls[i * N + j] = paintIdx;
  };
  cv.addEventListener('pointerdown', (e) => { painting = true; cv.setPointerCapture(e.pointerId); paintAt(e); });
  cv.addEventListener('pointermove', (e) => { if (painting) paintAt(e); });
  cv.addEventListener('pointerup', () => painting = false); cv.addEventListener('pointercancel', () => painting = false);
  seg(document.getElementById('g-pattern'), (v) => { pattern = v; apply(); });
  seg(document.getElementById('g-paint'), (v) => { paintIdx = +v; });
  range('g-diff', (v) => { diff = v / 100; dirty = true; }, (v) => v + '%');
  const gb = document.getElementById('g-show-grid'); gb.onclick = () => { showGrid = !showGrid; gb.setAttribute('aria-pressed', String(showGrid)); dirty = true; };
  new ResizeObserver(() => dirty = true).observe(cv);
  apply();
}
