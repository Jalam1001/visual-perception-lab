// Quick smoke: load every page in a device profile, collect console errors, screenshot.
import { chromium, devices } from 'playwright';
const BASE = process.argv[2] || 'http://localhost:4173/';
const OUT = process.argv[3] || '/workspace/vpl-shots/smoke';
const dev = process.argv[4] || 'Pixel 7';
import fs from 'fs'; fs.mkdirSync(OUT, { recursive: true });
const pages = ['index.html', 'lab.html', 'gallery.html', 'illusions.html', 'magic-eye.html', 'reversible.html', 'motion.html', 'color.html', 'brain.html', 'gallery-3d.html'];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ ...devices[dev] });
for (const p of pages) {
  const pg = await ctx.newPage(); const errs = [];
  pg.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await pg.goto(BASE + p, { waitUntil: 'load' }); await pg.waitForTimeout(2500);
  await pg.screenshot({ path: `${OUT}/${p.replace('.html', '')}.png` });
  console.log(p, errs.length ? errs.join(' | ') : 'OK');
  await pg.close();
}
await b.close();
