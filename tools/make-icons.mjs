// Generates every app icon (PWA, favicon, Android launcher) from one procedural SVG: a dotted sphere on a
// Fibonacci lattice wrapped in three interweaving rings. Rendered to PNG with headless Chromium (Playwright).
import { chromium } from 'playwright';
import fs from 'fs';

function emblem(size, { bg = true, rounded = true, scale = 1, dots = true } = {}) {
  const c = size / 2, R = size * .2 * scale;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs>
  <radialGradient id="bg" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#1b1748"/><stop offset=".6" stop-color="#0a0b22"/><stop offset="1" stop-color="#04050d"/></radialGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".25" stop-color="#bfe9ff" stop-opacity=".6"/><stop offset=".6" stop-color="#9b7bff" stop-opacity=".22"/><stop offset="1" stop-color="#ff4fd8" stop-opacity="0"/></radialGradient>
  <linearGradient id="r1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4fe3ff"/><stop offset="1" stop-color="#9b7bff"/></linearGradient>
  <linearGradient id="r2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4fd8"/><stop offset="1" stop-color="#ffc857"/></linearGradient>
  <linearGradient id="r3" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dffb0"/><stop offset="1" stop-color="#4fe3ff"/></linearGradient></defs>`;
  if (bg) s += `<rect width="${size}" height="${size}" rx="${rounded ? size * .22 : 0}" fill="url(#bg)"/>`;
  s += `<circle cx="${c}" cy="${c}" r="${R * 2.1}" fill="url(#glow)"/>`;
  const ring = (rx, ry, rot, grad, w, back) => {
    // draw the back half first (dim), front half later, so rings pass behind and in front of the sphere
    const path = (from, to) => { let d = ''; for (let i = 0; i <= 60; i++) { const a = from + (to - from) * i / 60; const x = Math.cos(a) * rx, y = Math.sin(a) * ry; const rr = rot * Math.PI / 180; d += `${i ? 'L' : 'M'}${(c + x * Math.cos(rr) - y * Math.sin(rr)).toFixed(2)},${(c + x * Math.sin(rr) + y * Math.cos(rr)).toFixed(2)}`; } return d; };
    return back ? `<path d="${path(Math.PI, 2 * Math.PI)}" fill="none" stroke="url(#${grad})" stroke-width="${w}" stroke-linecap="round" opacity=".45"/>`
      : `<path d="${path(0, Math.PI)}" fill="none" stroke="url(#${grad})" stroke-width="${w}" stroke-linecap="round"/>`;
  };
  const rings = [[R * 1.9, R * .55, -18, 'r1'], [R * 1.75, R * .5, 42, 'r2'], [R * 1.6, R * .45, 102, 'r3']];
  const w = Math.max(1.2, size * .016);
  rings.forEach(([a, b, r, g]) => s += ring(a, b, r, g, w, true));
  if (dots) { // Fibonacci sphere, orthographic, brighter at the rim
    const N = size >= 256 ? 520 : size >= 96 ? 260 : 120, ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = ga * i, x = Math.cos(th) * r, z = Math.sin(th) * r;
      if (z < 0) continue;
      const rim = 1 - z, hue = (200 + y * 80 + x * 60 + 360) % 360;
      s += `<circle cx="${(c + x * R).toFixed(2)}" cy="${(c + y * R).toFixed(2)}" r="${(size * .0055 * (.6 + rim)).toFixed(2)}" fill="hsl(${hue.toFixed(0)} 95% ${(70 + 20 * (1 - rim)).toFixed(0)}%)" opacity="${(.55 + .45 * rim).toFixed(2)}"/>`;
    }
  } else s += `<circle cx="${c}" cy="${c}" r="${R}" fill="#bfe9ff" opacity=".9"/>`;
  rings.forEach(([a, b, r, g]) => s += ring(a, b, r, g, w, false));
  return s + '</svg>';
}
const out = [
  ['www/icons/icon-512.png', 512, emblem(512)], ['www/icons/icon-192.png', 192, emblem(192)],
  ['www/icons/maskable-512.png', 512, emblem(512, { rounded: false, scale: .8 })], ['www/icons/maskable-192.png', 192, emblem(192, { rounded: false, scale: .8 })],
  ['www/icons/apple-touch-icon.png', 180, emblem(180, { rounded: false, scale: .9 })],
];
fs.mkdirSync('www/icons', { recursive: true });
fs.writeFileSync('www/icons/favicon.svg', emblem(64, { dots: false }));
const res = 'android/app/src/main/res';
if (fs.existsSync(res)) {
  for (const [d, f] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    out.push([`${res}/mipmap-${d}/ic_launcher.png`, 48 * f, emblem(48 * f)]);
    out.push([`${res}/mipmap-${d}/ic_launcher_round.png`, 48 * f, emblem(48 * f, { rounded: false }).replace(/<rect [^>]*\/>/, `<circle cx="${24 * f}" cy="${24 * f}" r="${24 * f}" fill="url(#bg)"/>`)]);
    out.push([`${res}/mipmap-${d}/ic_launcher_foreground.png`, 108 * f, emblem(108 * f, { bg: false, scale: .62 })]);
  }
  // adaptive icon background colour
  const bgXml = `${res}/values/ic_launcher_background.xml`;
  if (fs.existsSync(bgXml)) fs.writeFileSync(bgXml, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0A0B22</color>\n</resources>\n');
}
const b = await chromium.launch(); const p = await b.newPage();
for (const [file, s, markup] of out) {
  await p.setViewportSize({ width: Math.round(s), height: Math.round(s) });
  await p.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
  await p.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: Math.round(s), height: Math.round(s) } });
}
await b.close();
console.log(`wrote ${out.length} icons`);
