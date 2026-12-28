// Dead Horizon - Descarga el motor 3D completo (three.js) y lo deja dentro del juego.
// Uso:  node tools/fetch-engine.mjs        (en la carpeta del juego)
// Deja el motor en vendor/ y cambia index.html para que use los archivos locales.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const VERSION = '0.160.0';
const ROOT = new URL('../', import.meta.url).pathname;
const VENDOR = join(ROOT, 'vendor');
const BASE = `https://unpkg.com/three@${VERSION}/`;
const ADDONS = [
  'loaders/GLTFLoader.js',
  'objects/Reflector.js',
  'environments/RoomEnvironment.js',
  'postprocessing/EffectComposer.js',
  'postprocessing/RenderPass.js',
  'postprocessing/OutputPass.js',
  'postprocessing/UnrealBloomPass.js',
  'utils/BufferGeometryUtils.js'
];

const seen = new Set();
let bytes = 0;

async function save(rel) {
  if (seen.has(rel)) return;
  seen.add(rel);
  const url = BASE + rel;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const code = await res.text();
  const out = join(VENDOR, rel);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, code);
  bytes += code.length;
  console.log(`  ✓ ${rel} (${(code.length / 1024).toFixed(0)} kB)`);
  if (!rel.endsWith('.js')) return;
  // descargar también lo que importa este archivo (rutas relativas y de addons)
  const deps = [...code.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
  for (const d of deps) {
    if (d === 'three') continue;
    if (d.startsWith('three/addons/')) { await save(d.replace('three/addons/', 'examples/jsm/')); continue; }
    if (d.startsWith('./') || d.startsWith('../')) {
      const resolved = new URL(d, `https://x/${rel}`).pathname.slice(1);
      await save(resolved);
    }
  }
}

console.log('Descargando el motor 3D completo...');
await save(`build/three.module.js`);
for (const a of ADDONS) await save(`examples/jsm/${a}`);
console.log(`Listo: ${seen.size} archivos, ${(bytes / 1048576).toFixed(2)} MB en vendor/`);

// Reapuntar index.html a los archivos locales
const indexPath = join(ROOT, 'index.html');
let html = await readFile(indexPath, 'utf8');
html = html
  .replace(`"three": "https://unpkg.com/three@${VERSION}/build/three.module.js"`, '"three": "./vendor/build/three.module.js"')
  .replace(`"three/addons/": "https://unpkg.com/three@${VERSION}/examples/jsm/"`, '"three/addons/": "./vendor/examples/jsm/"');
await writeFile(indexPath, html);
console.log('index.html ahora usa el motor local. Sube también la carpeta vendor/.');
