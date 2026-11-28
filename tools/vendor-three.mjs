// Copies the pieces of three.js the site uses into www/vendor so the site and the APK work offline
// with no build step. Run after `npm install`: `npm run vendor`.
import fs from 'fs';
const src = 'node_modules/three/';
const dst = 'www/vendor/three/';
fs.mkdirSync(dst, { recursive: true });
for (const f of ['build/three.module.min.js', 'build/three.core.min.js', 'examples/jsm/controls/OrbitControls.js', 'LICENSE']) {
  fs.copyFileSync(src + f, dst + f.split('/').pop());
}
// OrbitControls imports the bare specifier 'three'; point it at the local file so no import map is needed
// (older Android System WebView versions do not support import maps).
const oc = dst + 'OrbitControls.js';
fs.writeFileSync(oc, fs.readFileSync(oc, 'utf8').replace("from 'three'", "from './three.module.min.js'"));
console.log('three.js', JSON.parse(fs.readFileSync(src + 'package.json')).version, '→', dst);
