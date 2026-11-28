// Renders the gallery card images, social preview and PWA screenshots from the live exhibits themselves
// (so every image on the site is produced by the site's own generative code). Needs the site served locally:
//   npm run serve   (in another terminal)   then   node tools/make-art.mjs [baseUrl]
import { chromium } from 'playwright';
import fs from 'fs';
const BASE = process.argv[2] || 'http://localhost:4321/';
const OUT = 'www/assets/art/';
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function cover(png, w, h, file, fit = 'cover', bg = '#000') { // crop/resize a PNG buffer to w×h JPEG (object-fit: cover)
  const p = await b.newPage();
  const url = 'data:image/png;base64,' + png.toString('base64');
  const data = await p.evaluate(async ({ url, w, h, fit, bg }) => {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h); const s = (fit === 'contain' ? Math.min : Math.max)(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s;
    g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh); return c.toDataURL('image/jpeg', .86);
  }, { url, w, h, fit, bg });
  fs.writeFileSync(OUT + file, Buffer.from(data.split(',')[1], 'base64')); await p.close();
  console.log('wrote', file);
}
async function shoot(page, { vw = 1280, vh = 900, dpr = 1.5, sel, prep, wait = 2500, file, w = 800, h = 500, full = false, fit = 'cover', bg = '#000' }) {
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr, reducedMotion: 'no-preference' });
  const p = await ctx.newPage();
  await p.goto(BASE + page); await p.waitForTimeout(800);
  if (sel) await p.addStyleTag({ content: '.topbar{display:none!important}' });
  if (prep) await prep(p);
  await p.waitForTimeout(wait);
  const png = sel ? await p.locator(sel).screenshot() : await p.screenshot({ fullPage: full });
  await cover(png, w, h, file, fit, bg); await ctx.close();
}
await shoot('illusions.html', { sel: '#kanizsa-stage', file: 'illusions.jpg', fit: 'contain', bg: '#05060c', prep: async (p) => { await p.click('#k-color button[data-v="#4fe3ff"]'); await p.click('#k-solve'); await p.click('#k-outline'); } });
await shoot('magic-eye.html', { sel: '#sirds-stage', file: 'magic-eye.jpg', prep: async (p) => { await p.evaluate(() => document.getElementById('reveal').style.opacity = .45); } });
await shoot('reversible.html', { sel: '#rev-stage', file: 'reversible.jpg', prep: async (p) => { await p.click('#rev-obj button[data-v="torus"]'); } });
await shoot('motion.html', { sel: '#mib', file: 'motion.jpg' });
await shoot('color.html', { sel: '#room-stage', file: 'color.jpg', prep: async (p) => { await p.click('#l-preset button[data-v="1900"]'); } });
await shoot('brain.html', { sel: '#brain-stage', file: 'brain.jpg', wait: 4000, prep: async (p) => { for (const k of ['color', 'depth', 'motion']) await p.click('#h-' + k); await p.click('#b-labels'); await p.click('#b-play'); } });
await shoot('gallery-3d.html', { sel: '#g3-stage', file: 'gallery-3d.jpg', wait: 6000, prep: async (p) => { await p.click('#g3-scene button[data-v="garden"]'); } });
await shoot('index.html', { vw: 1200, vh: 630, dpr: 1, file: 'og.jpg', w: 1200, h: 630 });
await shoot('index.html', { vw: 360, vh: 800, dpr: 3, file: 'screenshot-phone.jpg', w: 1080, h: 2400 });
await shoot('gallery-3d.html', { vw: 960, vh: 600, dpr: 2, file: 'screenshot-wide.jpg', w: 1920, h: 1200, wait: 3000 });
await b.close();
