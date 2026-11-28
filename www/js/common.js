// Shared helpers: navigation, reduced motion, pixel-ratio cap, animation loops that pause when hidden,
// service-worker registration (web only) and the "running inside the Android app" flag.
export const isApp = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isCoarse = window.matchMedia('(pointer: coarse)').matches;
export const isSmall = Math.min(screen.width, screen.height) < 600;
/** Pixel ratio cap: crisp on phones without burning the GPU. */
export const maxDPR = (cap = 2) => Math.min(window.devicePixelRatio || 1, isSmall ? Math.min(cap, 2) : cap);
export const APK_URL = 'https://github.com/Jalam1001/visual-perception-lab/releases/download/v1.0.0/visual-perception-lab-v1.0.0.apk';
export const RELEASE_URL = 'https://github.com/Jalam1001/visual-perception-lab/releases/tag/v1.0.0';
export const REPO_URL = 'https://github.com/Jalam1001/visual-perception-lab';

const NAV = [
  ['lab.html', 'Index'], ['gallery.html', 'Gallery'], ['illusions.html', '2D'], ['magic-eye.html', 'Magic Eye'],
  ['reversible.html', 'Reversible'], ['motion.html', 'Motion'], ['color.html', 'Colour'], ['brain.html', 'Brain'], ['gallery-3d.html', '3D'],
];
export function mountNav() {
  const host = document.querySelector('[data-topbar]');
  if (!host) return;
  const here = location.pathname.split('/').pop() || 'index.html';
  host.innerHTML = `<a class="skip" href="#main">Skip to content</a><div class="wrap">
    <a class="brand" href="index.html"><img src="icons/icon-192.png" alt="" width="30" height="30"><span>Visual Perception Lab</span></a>
    <nav class="topnav" aria-label="Site">${NAV.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></div>`;
  const cur = host.querySelector('[aria-current]');
  if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
}

/**
 * requestAnimationFrame loop that stops while the tab is hidden or the element is off screen.
 * fn(dtSeconds, nowMs). Returns { start, stop, fps() }.
 */
export function loop(fn, el) {
  let raf = 0, last = 0, visible = true, onscreen = true, running = false;
  const frames = [];
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0.016;
    last = now; frames.push(now); while (frames.length && now - frames[0] > 1000) frames.shift();
    fn(dt, now);
  };
  const sync = () => {
    const want = running && visible && onscreen;
    if (want && !raf) { last = 0; raf = requestAnimationFrame(tick); }
    if (!want && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; sync(); });
  if (el && 'IntersectionObserver' in window) new IntersectionObserver((es) => { onscreen = es[0].isIntersecting; sync(); }).observe(el);
  return { start() { running = true; sync(); }, stop() { running = false; sync(); }, fps: () => frames.length };
}

/** Fit a 2D canvas to its CSS box at a capped pixel ratio. Returns {w, h, dpr} in CSS px. */
export function fitCanvas(canvas, cap = 2) {
  const r = canvas.getBoundingClientRect();
  const dpr = maxDPR(cap);
  const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  return { w, h, dpr };
}

/** Make a segmented control out of a container of <button data-v>. */
export function seg(el, onChange) {
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    onChange(b.dataset.v, b);
  });
  const init = el.querySelector('[aria-pressed="true"]') || el.querySelector('button');
  return init && init.dataset.v;
}
/** Bind a range input to an <output> and a callback. */
export function range(id, onInput, fmt = (v) => v) {
  const input = document.getElementById(id), out = document.querySelector(`output[for="${id}"]`);
  const f = () => { const v = parseFloat(input.value); if (out) out.textContent = fmt(v); onInput(v); };
  input.addEventListener('input', f); f();
  return input;
}
export function toast(msg, ms = 2200) {
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), ms);
}
export function hsl(h, s, l) { return `hsl(${h} ${s}% ${l}%)`; }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
/** Deterministic PRNG so generated art is reproducible. */
export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function registerSW() {
  if (isApp || !('serviceWorker' in navigator) || location.protocol !== 'https:' && location.hostname !== 'localhost') return;
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// Fullscreen toggle for any [data-fullscreen="#id"] button
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-fullscreen]'); if (!b) return;
  const el = document.querySelector(b.dataset.fullscreen);
  if (document.fullscreenElement) document.exitFullscreen(); else el?.requestFullscreen?.().catch(() => {});
});
if (isApp) document.documentElement.classList.add('in-app');
mountNav();
registerSW();
window.__vpl = window.__vpl || {};
