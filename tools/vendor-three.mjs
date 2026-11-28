// Copies the pieces of three.js the site uses into www/vendor so the site and the APK work offline
// with no build step. Run after `npm install`: `npm run vendor`.
import fs from 'fs';
const src = 'node_modules/three/';
const dst = 'www/vendor/three/';
fs.mkdirSync(dst, { recursive: true });
for (const f of ['build/three.module.min.js', 'build/three.core.min.js', 'examples/jsm/controls/OrbitControls.js', 'LICENSE']) {
  fs.copyFileSync(src + f, dst + f.split('/').pop());
}
console.log('three.js', JSON.parse(fs.readFileSync(src + 'package.json')).version, '→', dst);
