import { fitCanvas, loop, range, seg, reducedMotion } from '../common.js';
const $ = (id) => document.getElementById(id);
const pauseBtn = (id, get, set) => { const b = $(id); const upd = () => { b.setAttribute('aria-pressed', String(get())); b.textContent = get() ? 'Play' : 'Pause'; }; b.onclick = () => { set(!get()); upd(); }; upd(); };

/* ---------- Motion quartet: frame-locked alternation ---------- */
{
  const cv = $('quartet'), ctx = cv.getContext('2d');
  let aspect = 1, interval = 300, paused = reducedMotion, acc = 0, frame = 0, flips = 0, measured = [];
  let v = 0, h = 0;
  const draw = () => {
    const { w, h: H, dpr } = fitCanvas(cv); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#020309'; ctx.fillRect(0, 0, w, H);
    const base = Math.min(w, H) * .5, bw = base * Math.sqrt(aspect), bh = base / Math.sqrt(aspect);
    const cx = w / 2, cy = H / 2, r = Math.max(7, base * .055);
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 9, cy); ctx.lineTo(cx + 9, cy); ctx.moveTo(cx, cy - 9); ctx.lineTo(cx, cy + 9); ctx.stroke();
    const pts = frame ? [[1, -1], [-1, 1]] : [[-1, -1], [1, 1]];
    for (const [sx, sy] of pts) {
      const x = cx + sx * bw / 2, y = cy + sy * bh / 2;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2); g.addColorStop(0, '#ffffff'); g.addColorStop(.4, '#9ff0ff'); g.addColorStop(1, 'rgba(79,227,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill();
    }
  };
  let last = 0;
  loop((dt, now) => {
    if (!paused) {
      acc += dt * 1000;
      if (acc >= interval) { acc -= interval; if (acc > interval) acc = 0; frame ^= 1; flips++; if (last) { measured.push(now - last); if (measured.length > 20) measured.shift(); } last = now; }
    }
    draw();
    const m = measured.length ? measured.reduce((a, b) => a + b) / measured.length : 0;
    $('q-note').textContent = paused ? 'Paused' : `interval ${interval} ms · measured ${m ? m.toFixed(0) : '—'} ms`;
  }, cv).start();
  range('q-aspect', (x) => { aspect = x / 100; }, (x) => (x / 100).toFixed(2));
  range('q-rate', (x) => { interval = x; measured = []; }, (x) => x + ' ms');
  $('q-v').onclick = () => { v++; $('q-tally').textContent = `Up–down ${v} · side-to-side ${h}`; };
  $('q-h').onclick = () => { h++; $('q-tally').textContent = `Up–down ${v} · side-to-side ${h}`; };
  pauseBtn('q-pause', () => paused, (x) => paused = x);
}

/* ---------- Motion-induced blindness ---------- */
{
  const cv = $('mib'), ctx = cv.getContext('2d');
  let speed = 120, size = 8, color = '#ffe14d', paused = reducedMotion, ang = 0, t = 0, seen = 0;
  loop((dt) => {
    if (!paused) { ang += dt * speed * Math.PI / 180; t += dt; }
    const { w, h, dpr } = fitCanvas(cv); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    const S = Math.min(w, h), cx = w / 2, cy = h / 2, n = 7, step = S * .118, arm = step * .2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    ctx.strokeStyle = '#3b5bff'; ctx.lineWidth = Math.max(2, S * .007); ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = (i - (n - 1) / 2) * step, y = (j - (n - 1) / 2) * step; ctx.moveTo(x - arm, y); ctx.lineTo(x + arm, y); ctx.moveTo(x, y - arm); ctx.lineTo(x, y + arm); }
    ctx.stroke(); ctx.restore();
    // three fixed targets, each away from the grid's cross positions as it turns
    ctx.fillStyle = color;
    for (const [dx, dy] of [[-.22, -.18], [.22, -.18], [0, .26]]) { ctx.beginPath(); ctx.arc(cx + dx * S, cy + dy * S, size * S / 600, 0, Math.PI * 2); ctx.fill(); }
    // flickering fixation point
    ctx.fillStyle = Math.floor(t * 6) % 2 ? '#7dffb0' : '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, Math.max(3, S * .008), 0, Math.PI * 2); ctx.fill();
  }, cv).start();
  range('mib-speed', (x) => { speed = x; }, (x) => x + '°/s');
  range('mib-size', (x) => { size = x; }, (x) => x);
  seg($('mib-color'), (x) => { color = x; });
  $('mib-tap').onclick = () => { seen++; $('mib-note').textContent = `Dots seen vanishing: ${seen}`; };
  pauseBtn('mib-pause', () => paused, (x) => paused = x);
}

/* ---------- Motion silences awareness of change ---------- */
{
  const cv = $('silence'), ctx = cv.getContext('2d');
  const N = 100, phase = Float32Array.from({ length: N }, () => Math.random());
  let spin = false, auto = false, speed = .9, rate = .8, ang = 0, angV = 0, t = 0, autoT = 0;
  loop((dt) => {
    t += dt;
    if (auto) { autoT += dt; if (autoT > 3) { autoT = 0; spin = !spin; sync(); } }
    const target = spin ? speed * 2 * Math.PI * .5 : 0;
    angV += (target - angV) * Math.min(1, dt * 6); ang += angV * dt;
    const { w, h, dpr } = fitCanvas(cv); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05060c'; ctx.fillRect(0, 0, w, h);
    const S = Math.min(w, h), R = S * .36, r = S * .021, cx = w / 2, cy = h / 2;
    for (let i = 0; i < N; i++) {
      const a = ang + i / N * Math.PI * 2;
      const hue = ((phase[i] + t * rate * .35) * 360) % 360; // identical rate whether spinning or not
      ctx.fillStyle = `hsl(${hue} 90% 58%)`; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, Math.max(3, S * .008), 0, Math.PI * 2); ctx.fill();
  }, cv).start();
  const b = $('s-spin'), a = $('s-auto');
  const sync = () => { b.setAttribute('aria-pressed', String(spin)); b.textContent = spin ? 'Stop the ring' : 'Spin the ring'; $('s-note').textContent = spin ? 'Ring spinning — colours change at the same rate' : 'Ring still'; };
  b.onclick = () => { spin = !spin; sync(); };
  a.onclick = () => { auto = !auto; autoT = 0; a.setAttribute('aria-pressed', String(auto)); };
  range('s-speed', (x) => { speed = x / 100; }, (x) => (x / 200).toFixed(2) + ' rev/s');
  range('s-rate', (x) => { rate = x / 100; }, (x) => (x * .35 / 100).toFixed(2) + ' cycles/s');
}
