import { createSignature } from './sphere.js';
import { isApp, isCoarse, APK_URL } from './common.js';

// 1. Signature animation. On touch screens the hero stays scrollable, so orbiting is mouse-only here
//    (the 3D gallery offers full touch orbit).
const canvas = document.getElementById('sig');
try {
  const sig = createSignature(canvas, { interactive: !isCoarse, zoom: false, density: 1, shiftWhenShort: true });
  window.__vpl.sig = sig;
  if (isCoarse) document.getElementById('sig-hint').textContent = 'Scroll for the introduction · orbit the sphere in the 3D gallery';
} catch (e) {
  console.warn('WebGL unavailable', e);
  canvas.replaceWith(Object.assign(document.createElement('div'), { className: 'sig', style: 'position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,#9b7bff55,#4fe3ff22 30%,transparent 60%)' }));
}

// 2. Install on Android: Chrome's prompt when available, otherwise the Chrome menu steps. APK link always shown.
const btn = document.getElementById('install-btn'), panel = document.getElementById('install-panel');
const auto = document.getElementById('install-auto'), manual = document.getElementById('install-manual');
const status = document.getElementById('install-status'), why = document.getElementById('install-why');
document.getElementById('apk-link').href = APK_URL;
let deferred = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; window.__vpl.installReady = true; });
window.addEventListener('appinstalled', () => { deferred = null; status.textContent = 'Installed — open Visual Perception Lab from your home screen.'; });

async function runPrompt() {
  if (!deferred) return false;
  const p = deferred; deferred = null;
  p.prompt();
  const { outcome } = await p.userChoice;
  status.textContent = outcome === 'accepted' ? 'Installing… the lab will appear on your home screen.' : 'Install cancelled. You can use the Chrome menu steps any time.';
  if (outcome !== 'accepted') { auto.hidden = true; manual.hidden = false; }
  return true;
}
btn.addEventListener('click', async () => {
  const open = panel.hidden;
  panel.hidden = !open; btn.setAttribute('aria-expanded', String(open));
  if (!open) return;
  status.textContent = '';
  if (isApp) { auto.hidden = true; manual.hidden = true; status.textContent = 'You are already using the Android app.'; return; }
  if (standalone()) { auto.hidden = true; manual.hidden = true; status.textContent = 'The lab is already installed and running as an app.'; return; }
  if (deferred) { auto.hidden = false; manual.hidden = true; await runPrompt(); }
  else {
    auto.hidden = true; manual.hidden = false;
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua)) why.textContent = 'On iPhone or iPad, tap Share then “Add to Home Screen”. On Android, use Chrome:';
    else if (!/Chrome|Chromium|CriOS/.test(ua) || /EdgA|SamsungBrowser|Firefox|OPR/.test(ua)) why.textContent = 'Installation works best in Chrome. Open this page in Chrome, then:';
  }
  panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});
document.getElementById('install-now').addEventListener('click', runPrompt);
