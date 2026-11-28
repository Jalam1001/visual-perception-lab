// End-to-end checks in headless Chromium (Playwright) across phone / tablet / desktop profiles, portrait and landscape.
// Usage: node tests/e2e/run-e2e.mjs [baseUrl] [shotDir]
// Note: headless Chromium renders WebGL with SwiftShader (CPU), so frame rates here are a floor, not a device measurement.
import { chromium, devices } from 'playwright';
import fs from 'fs';
const BASE = (process.argv[2] || 'http://localhost:4321/').replace(/\/?$/, '/');
const SHOTS = process.argv[3] || '/workspace/vpl-shots';
fs.mkdirSync(SHOTS, { recursive: true });
const PAGES = ['index.html', 'lab.html', 'gallery.html', 'illusions.html', 'magic-eye.html', 'reversible.html', 'motion.html', 'color.html', 'brain.html', 'gallery-3d.html'];
const PROFILES = {
  'pixel7-portrait': devices['Pixel 7'], 'pixel7-landscape': devices['Pixel 7 landscape'],
  'tab-s4-portrait': devices['Galaxy Tab S4'], 'tab-s4-landscape': devices['Galaxy Tab S4 landscape'],
  'desktop-1440': { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const results = { base: BASE, when: new Date().toString(), browser: '', profiles: {}, interactions: {}, pwa: {}, failures: [] };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
results.browser = 'Chromium ' + b.version() + ' (headless, SwiftShader WebGL)';
const fail = (m) => { results.failures.push(m); console.log('  FAIL', m); };
const fps = (p, ms = 2000) => p.evaluate((ms) => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(Math.round(n * 1000 / (performance.now() - t0))); }; requestAnimationFrame(f); }), ms);

// ---------- 1. every page on every profile: loads, no console errors, no horizontal overflow, screenshot ----------
for (const [name, prof] of Object.entries(PROFILES)) {
  const ctx = await b.newContext({ ...prof }); results.profiles[name] = {};
  for (const pg of PAGES) {
    const p = await ctx.newPage(); const errs = [];
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(e.message));
    const resp = await p.goto(BASE + pg, { waitUntil: 'load' }); await p.waitForTimeout(1800);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const f = await fps(p, 1500);
    await p.screenshot({ path: `${SHOTS}/${name}-${pg.replace('.html', '')}.png` });
    results.profiles[name][pg] = { status: resp.status(), errors: errs, overflowPx: overflow, fps: f };
    if (resp.status() !== 200) fail(`${name} ${pg} status ${resp.status()}`);
    if (errs.length) fail(`${name} ${pg} console: ${errs.join(' | ')}`);
    if (overflow > 2) fail(`${name} ${pg} horizontal overflow ${overflow}px`);
    await p.close();
  }
  console.log(name, Object.entries(results.profiles[name]).map(([k, v]) => `${k.replace('.html', '')}:${v.fps}fps`).join(' '));
  await ctx.close();
}

// ---------- 2. touch interactions on a phone profile ----------
const ctx = await b.newContext({ ...devices['Pixel 7'] });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
const touchDrag = async (x0, y0, x1, y1, steps = 12) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= steps; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const tap = (sel) => page.locator(sel).first().tap();
const I = results.interactions;
const check = (key, ok, detail) => { I[key] = { ok: !!ok, detail }; console.log(ok ? '  ok  ' : '  FAIL', key, detail ?? ''); if (!ok) results.failures.push(key + ' ' + JSON.stringify(detail ?? '')); };

// entrance order + install panel
await page.goto(BASE + 'index.html'); await page.waitForTimeout(1200);
const order = await page.evaluate(() => {
  const y = (s) => document.querySelector(s).getBoundingClientRect().top + scrollY;
  return { h1: y('h1'), sig: y('#sig'), open: y('#open-site'), install: y('#install-btn'), explore: y('#explore'), intro: y('#introduction'), refs: y('#references'),
    openX: document.querySelector('#open-site').getBoundingClientRect().left, installX: document.querySelector('#install-btn').getBoundingClientRect().left };
});
check('entrance-order', order.h1 < order.open && Math.abs(order.open - order.install) < 2 && order.openX < order.installX && order.open < order.explore && order.explore < order.intro && order.intro < order.refs, order);
const introText = await page.locator('#introduction').innerText();
check('intro-content', ['Sight', 'Hearing', 'Taste', 'Touch', 'Smell', 'Intuition', 'sixth sense', 'rapid judgment', 'cortex', 'cognitive psychology', 'visual neuroscience', 'Faber Birren'].every((w) => introText.includes(w)), 'all key terms present');
await tap('#install-btn'); await page.waitForTimeout(300);
const panel = await page.evaluate(() => ({ open: !document.getElementById('install-panel').hidden, manual: !document.getElementById('install-manual').hidden, apk: document.getElementById('apk-link').href }));
check('install-panel', panel.open && panel.manual && panel.apk.endsWith('/releases/download/v1.0.0/visual-perception-lab-v1.0.0.apk'), panel);
await page.screenshot({ path: `${SHOTS}/touch-install-panel.png` });
const nRefs = await page.locator('#references a[href^="http"]').count();
check('references-links', nRefs >= 20, `${nRefs} external links`);
await tap('#open-site'); await page.waitForURL(/lab\.html/); check('open-website-nav', page.url().endsWith('lab.html'));
await page.goto(BASE + 'index.html'); await tap('#explore'); await page.waitForURL(/gallery\.html/); check('explore-nav', page.url().endsWith('gallery.html'));

// Kanizsa: drag every disc onto its target with touch
await page.goto(BASE + 'illusions.html'); await page.waitForTimeout(800);
await page.locator('#kanizsa').scrollIntoViewIfNeeded();
for (let k = 0; k < 3; k++) {
  const st = await page.evaluate(() => { const K = window.__vpl.kanizsa, T = K.T(); const free = [0, 1, 2].find((i) => !K.discs.some((d) => d.target === i)); const d = K.discs.find((x) => x.target < 0); const b = document.getElementById('kanizsa').getBoundingClientRect(); return d && { x0: b.left + d.x, y0: b.top + d.y, x1: b.left + T[free].x, y1: b.top + T[free].y }; });
  if (st) await touchDrag(st.x0, st.y0, st.x1, st.y1);
  await page.waitForTimeout(250);
}
await page.waitForTimeout(500);
check('kanizsa-touch-drag', (await page.locator('#kanizsa-note').innerText()).startsWith('All in place'), await page.locator('#kanizsa-note').innerText());
await page.locator('#kanizsa-stage').screenshot({ path: `${SHOTS}/touch-kanizsa-solved.png` });
// grouping: rows pattern makes adjacent rows different colours
await page.locator('#groups').scrollIntoViewIfNeeded(); await tap('#g-pattern button[data-v="rows"]'); await page.waitForTimeout(800);
const px = await page.evaluate(() => { const c = document.getElementById('groups'), g = c.getContext('2d'); const N = 12, W = c.width, H = c.height, cell = Math.min(W, H) / (N + 1), ox = (W - cell * (N - 1)) / 2, oy = (H - cell * (N - 1)) / 2; const a = g.getImageData(ox, oy, 1, 1).data, b = g.getImageData(ox, oy + cell, 1, 1).data, c2 = g.getImageData(ox + cell, oy, 1, 1).data; return { row0: [...a], row1: [...b], row0col1: [...c2] }; });
check('grouping-recolour', px.row0.join() === px.row0col1.join() && px.row0.join() !== px.row1.join(), px);
await page.locator('#group-stage').screenshot({ path: `${SHOTS}/touch-grouping-rows.png` });

// Magic Eye
await page.goto(BASE + 'magic-eye.html'); await page.waitForFunction(() => window.__vpl.magicEye, null, { timeout: 15000 });
const me1 = await page.evaluate(() => window.__vpl.magicEye.ms);
await tap('#me-shape button[data-v="word"]'); await page.waitForTimeout(1500);
await page.locator('#me-spacing').fill('100'); await page.waitForTimeout(1200);
await tap('#me-reveal'); await page.waitForTimeout(800);
const rev = await page.evaluate(() => getComputedStyle(document.getElementById('reveal')).opacity);
check('magic-eye-generate-reveal', rev === '1' && (await page.locator('#me-note').innerText()).includes('100px'), { firstRenderMs: Math.round(me1), revealOpacity: rev, note: await page.locator('#me-note').innerText() });
await page.locator('#sirds-stage').screenshot({ path: `${SHOTS}/touch-magic-eye-reveal.png` });

// Reversible motion
await page.goto(BASE + 'reversible.html'); await page.waitForTimeout(1500);
for (let i = 0; i < 3; i++) await tap('#rev-report');
await tap('#rev-cue'); await tap('#rev-obj button[data-v="cube"]'); await page.waitForTimeout(500); await tap('#rev-report');
const ta = await page.evaluate(() => window.__vpl.reversible.tally);
check('reversible-report-and-cue', ta.off.n === 3 && ta.on.n === 1, ta);
await page.locator('#rev-stage').screenshot({ path: `${SHOTS}/touch-necker-depthcue.png` });

// Motion
await page.goto(BASE + 'motion.html'); await page.waitForTimeout(1000);
await page.locator('#silence').scrollIntoViewIfNeeded(); await tap('#s-spin'); await page.waitForTimeout(600);
check('motion-silencing-spin', (await page.locator('#s-note').innerText()).includes('spinning'));
await tap('#mib-tap'); check('mib-counter', (await page.locator('#mib-note').innerText()).endsWith('1'));
const qn = await page.locator('#q-note').innerText(); check('quartet-timing', /measured \d+ ms/.test(qn), qn);

// Colour & light
await page.goto(BASE + 'color.html'); await page.waitForTimeout(1200);
await tap('#t-bridge'); await tap('#t-values'); await page.waitForTimeout(300);
await page.locator('#tiles').screenshot({ path: `${SHOTS}/touch-tiles-connected.png` });
await page.locator('#room').scrollIntoViewIfNeeded(); await tap('#l-preset button[data-v="1900"]'); await page.waitForTimeout(800);
await page.locator('#room').scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
const rb = await page.locator('#room').boundingBox();
await page.touchscreen.tap(rb.x + rb.width * .2, rb.y + rb.height * .3); await page.waitForTimeout(800);
const meas = { paint: await page.locator('#m-paint-t').innerText(), screen: await page.locator('#m-screen-t').innerText() };
check('room-paint-vs-light-probe', /#[0-9A-F]{6}/.test(meas.paint) && /#[0-9A-F]{6}/.test(meas.screen), meas);
await page.locator('#room-stage').screenshot({ path: `${SHOTS}/touch-room-candle.png` });

// Brain
await page.goto(BASE + 'brain.html'); await page.waitForTimeout(1200);
const bb = await page.locator('#brain').boundingBox();
await touchDrag(bb.x + bb.width * .3, bb.y + bb.height * .5, bb.x + bb.width * .75, bb.y + bb.height * .45);
await tap('#b-play'); await page.waitForTimeout(3500);
const st1 = await page.evaluate(() => window.__vpl.brain.step);
await tap('#h-color'); await tap('#h-motion'); await tap('#b-next'); await page.waitForTimeout(400);
check('brain-trace-steps', st1 >= 1, { stepAfter3_5s: st1, text: await page.locator('#b-step-text').innerText() });
await page.locator('#brain-stage').screenshot({ path: `${SHOTS}/touch-brain-trace.png` });

// 3D gallery: orbit by touch, pause, slow down, switch scenes
await page.goto(BASE + 'gallery-3d.html'); await page.waitForTimeout(1500);
const gb = await page.locator('#g3-stage').boundingBox();
const camBefore = await page.evaluate(() => window.__vpl.g3.scenes.sphere.camera.position.toArray());
await touchDrag(gb.x + gb.width * .3, gb.y + gb.height * .5, gb.x + gb.width * .8, gb.y + gb.height * .4);
await page.waitForTimeout(600);
const camAfter = await page.evaluate(() => window.__vpl.g3.scenes.sphere.camera.position.toArray());
check('gallery3d-touch-orbit', camBefore.some((v, i) => Math.abs(v - camAfter[i]) > .05), { camBefore, camAfter });
await tap('#g3-pause'); const paused = await page.evaluate(() => window.__vpl.g3.scenes.sphere.paused);
await tap('#g3-pause');
await page.locator('#g3-speed').fill('20');
await tap('#g3-scene button[data-v="garden"]'); await page.waitForTimeout(2500);
check('gallery3d-pause-speed-scenes', paused === true && (await page.evaluate(() => window.__vpl.g3.cur)) === 'garden', { paused });
await page.locator('#g3-stage').screenshot({ path: `${SHOTS}/touch-garden.png` });
await ctx.close();

// ---------- 3. PWA installability (Chrome's own check via CDP) + service worker ----------
{
  const c = await b.newContext({ ...devices['Pixel 7'] }); const p = await c.newPage(); const s = await c.newCDPSession(p);
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(2500);
  await p.reload(); await p.waitForTimeout(1500);
  const inst = await s.send('Page.getInstallabilityErrors');
  const man = await s.send('Page.getAppManifest');
  const sw = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { registered: !!r, active: !!(r && r.active), controlled: !!navigator.serviceWorker.controller }; });
  results.pwa = { installabilityErrors: inst.installabilityErrors, manifestUrl: man.url, manifestErrors: man.errors, serviceWorker: sw };
  check('pwa-installable', inst.installabilityErrors.length === 0 && sw.active, results.pwa);
  // offline: reload pages with network off
  await c.setOffline(true);
  let offlineOk = true; for (const pg of ['index.html', 'gallery-3d.html', 'magic-eye.html']) { try { const r = await p.goto(BASE + pg); offlineOk &&= !!r && r.ok(); } catch { offlineOk = false; } }
  check('pwa-offline', offlineOk);
  await c.close();
}
await b.close();
fs.writeFileSync(`${SHOTS}/e2e-results.json`, JSON.stringify(results, null, 1));
console.log(`\n${results.failures.length} failures`); if (results.failures.length) { console.log(results.failures.join('\n')); process.exitCode = 1; }
