// Dead Horizon - Texturas procedurales realistas (hormigón, metal oxidado, madera, tela, tierra, asfalto)
// Se generan en el teléfono con ruido: no hay que descargar imágenes.
import * as THREE from 'three';

const G = () => window.__cloneXit;
const on = () => { try { return localStorage.getItem('dh.texturas') !== '0'; } catch (e) { return true; } };

// --- ruido de valor con varias octavas ---
function makeNoise(size, octaves, seed) {
  const out = new Float32Array(size * size);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const cells = 4 << o;
    const grid = new Float32Array(cells * cells);
    let s = seed + o * 1013;
    for (let i = 0; i < grid.length; i++) { s = (s * 9301 + 49297) % 233280; grid[i] = s / 233280; }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells, fy = (y / size) * cells;
        const x0 = Math.floor(fx), y0 = Math.floor(fy);
        const tx = fx - x0, ty = fy - y0;
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const g = (xx, yy) => grid[((yy % cells) * cells) + (xx % cells)];
        const a = g(x0, y0) * (1 - sx) + g(x0 + 1, y0) * sx;
        const b = g(x0, y0 + 1) * (1 - sx) + g(x0 + 1, y0 + 1) * sx;
        out[y * size + x] += (a * (1 - sy) + b * sy) * amp;
      }
    }
    total += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

const cache = new Map();
function texturePair(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const S = 256;
  const noise = makeNoise(S, 4, kind.length * 137 + 11);
  const fine = makeNoise(S, 2, kind.length * 71 + 5);
  const col = document.createElement('canvas'); col.width = col.height = S;
  const bump = document.createElement('canvas'); bump.width = bump.height = S;
  const cx = col.getContext('2d'), bx = bump.getContext('2d');
  const img = cx.createImageData(S, S), bimg = bx.createImageData(S, S);
  const base = {
    concrete: [124, 126, 118], metal: [92, 98, 96], rust: [122, 78, 52],
    wood: [108, 82, 52], fabric: [104, 106, 88], dirt: [92, 84, 68], asphalt: [72, 74, 72],
    brick: [132, 74, 58], tile: [122, 66, 50], plaster: [156, 152, 138],
    gravel: [110, 108, 100], sand: [150, 136, 106], corrugated: [104, 110, 108]
  }[kind] || [120, 120, 115];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      let n = noise[i], f = fine[i];
      let r = base[0], g = base[1], b = base[2];
      if (kind === 'wood') {
        const grain = Math.sin((y * 0.55) + n * 9) * 0.5 + 0.5;
        n = n * 0.55 + grain * 0.45;
        const plank = (Math.floor(y / 21) % 2) ? 0.9 : 1.05;
        r *= plank; g *= plank; b *= plank;
        if (y % 21 < 1) { r *= 0.55; g *= 0.5; b *= 0.45; }
      } else if (kind === 'metal' || kind === 'rust') {
        const brush = (Math.sin(x * 0.9 + n * 4) * 0.5 + 0.5) * 0.25;
        n = n * 0.75 + brush;
        if (kind === 'rust') {
          const patch = Math.max(0, n - 0.45) * 2.2;
          r = r * (1 - patch) + 150 * patch; g = g * (1 - patch) + 86 * patch; b = b * (1 - patch) + 52 * patch;
        }
      } else if (kind === 'fabric') {
        const weave = ((x % 4 < 2) !== (y % 4 < 2)) ? 0.06 : -0.06;
        n += weave;
      } else if (kind === 'asphalt') {
        n = n * 0.6 + (f > 0.62 ? 0.35 : 0) + (f < 0.25 ? -0.15 : 0);
      } else if (kind === 'brick') {
        const bh = 16, bw = 34;
        const row = Math.floor(y / bh), off = (row % 2) * (bw / 2);
        const bx2 = (x + off) % bw, by2 = y % bh;
        const mortar = bx2 < 2 || by2 < 2;
        const tone = 0.85 + ((row * 7 + Math.floor((x + off) / bw) * 13) % 5) * 0.06;
        n = mortar ? 0.72 : n * 0.55 + 0.35 * tone;
        if (mortar) { r = 150; g = 146; b = 136; }
        else { r = 128 * tone; g = 68 * tone; b = 54 * tone; }
      } else if (kind === 'tile') {
        const th = 22, tw = 26;
        const row = Math.floor(y / th), off = (row % 2) * (tw / 2);
        const tx2 = (x + off) % tw, ty2 = y % th;
        const gap = tx2 < 2 || ty2 < 3;
        const shade = 0.8 + (ty2 / th) * 0.35 + ((row % 3) * 0.05);
        n = gap ? 0.6 : n * 0.4 + 0.6;
        r = (gap ? 78 : 128) * shade; g = (gap ? 58 : 72) * shade; b = (gap ? 46 : 58) * shade;
      } else if (kind === 'plaster') {
        const crack = Math.abs(Math.sin(x * 0.08 + n * 5)) < 0.02 ? 0.55 : 1;
        n = (n * 0.5 + 0.5) * crack;
        r *= crack; g *= crack; b *= crack;
      } else if (kind === 'gravel') {
        const stone = f > 0.55 ? 1 : 0;
        const shade = 0.75 + f * 0.6 + stone * 0.12;
        n = n * 0.4 + shade * 0.6;
        r = 108 * shade; g = 106 * shade; b = 98 * shade;
      } else if (kind === 'sand') {
        n = n * 0.35 + f * 0.45 + 0.2;
      } else if (kind === 'corrugated') {
        const ridge = Math.sin(x * 0.5) * 0.5 + 0.5;
        n = n * 0.35 + ridge * 0.65;
        const rustSpot = Math.max(0, fine[i] - 0.7) * 1.6;
        r = r * (1 - rustSpot) + 118 * rustSpot; g = g * (1 - rustSpot) + 66 * rustSpot; b = b * (1 - rustSpot) + 44 * rustSpot;
      }
      const k = 0.62 + n * 0.72;
      img.data[i * 4] = Math.min(255, r * k);
      img.data[i * 4 + 1] = Math.min(255, g * k);
      img.data[i * 4 + 2] = Math.min(255, b * k);
      img.data[i * 4 + 3] = 255;
      const h = Math.min(255, 90 + n * 165);
      bimg.data[i * 4] = bimg.data[i * 4 + 1] = bimg.data[i * 4 + 2] = h;
      bimg.data[i * 4 + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0); bx.putImageData(bimg, 0, 0);
  const map = new THREE.CanvasTexture(col);
  const bmp = new THREE.CanvasTexture(bump);
  for (const t of [map, bmp]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = 4; }
  map.colorSpace = THREE.SRGBColorSpace;
  const pair = { map, bump: bmp };
  cache.set(kind, pair);
  return pair;
}

const NAME_RULES = [
  [/brick|ladrillo|muro.*ladr/i, 'brick'],
  [/tile|teja|tejado|roof|azotea/i, 'tile'],
  [/plaster|yeso|revoque|stucco/i, 'plaster'],
  [/gravel|gravilla|cascajo/i, 'gravel'],
  [/sand|arena/i, 'sand'],
  [/corrugat|chapa|lamina|siding/i, 'corrugated'],
  [/rust|oxido|oxidado/i, 'rust'],
  [/wood|madera|plank|tabla/i, 'wood'],
  [/concrete|hormigon|cemento/i, 'concrete'],
  [/asphalt|asfalto|road|camino/i, 'asphalt'],
  [/glass|cristal|vidrio/i, null]
];
function classify(color, name) {
  const n = String(name || '');
  if (n) for (const [re, kind] of NAME_RULES) if (re.test(n)) return kind;
  if (!color) return null;
  const c = color.clone ? color.clone() : new THREE.Color(color);
  const hsl = {}; c.getHSL(hsl);
  const l = hsl.l, s = hsl.s, h = hsl.h;
  if (l < 0.13) return 'metal';
  if (s < 0.12) return l > 0.42 ? 'concrete' : l > 0.22 ? 'asphalt' : 'metal';
  if (h > 0.055 && h < 0.11) return s > 0.3 && l < 0.45 ? 'rust' : 'wood';
  if (h >= 0.0 && h <= 0.055 && s > 0.28 && l > 0.2 && l < 0.42) return l < 0.3 ? 'tile' : 'brick';
  if (l > 0.58 && s < 0.16) return 'plaster';
  if (h >= 0.11 && h < 0.18) return l > 0.35 ? 'wood' : 'dirt';
  if (h >= 0.18 && h < 0.45) return 'fabric';
  if (h >= 0.45 && h < 0.75) return 'metal';
  return 'dirt';
}

function skipObject(o) {
  let p = o;
  let depth = 0;
  while (p && depth < 8) {
    const n = String(p.name || '');
    if (/Weapon|weapon|Player|player|uxDetail|Survivor|hand|arm|head|leg|visor|eye|dh-radar|dhx/i.test(n)) return true;
    if (p.isSkinnedMesh) return true;
    p = p.parent; depth++;
  }
  return false;
}

let applied = 0;
const done = new WeakSet();
function textureMaterial(mat) {
  if (!mat || done.has(mat) || !mat.isMeshStandardMaterial) return;
  if (mat.map || mat.transparent) { done.add(mat); return; }
  const kind = classify(mat.color, mat.name || mat.userData?.kind);
  if (!kind) return;
  const pair = texturePair(kind);
  // La textura ya trae su color: si el material queda oscuro, Three multiplica
  // color x textura y todo se ve negro. Se acerca el color a blanco.
  if (mat.color) mat.color.lerp(new THREE.Color('#ffffff'), 0.82);
  mat.map = pair.map;
  mat.bumpMap = pair.bump;
  mat.bumpScale = kind === 'fabric' ? 0.06 : kind === 'metal' ? 0.05 : 0.09;
  mat.roughnessMap = pair.bump;
  if (kind === 'metal' || kind === 'rust') { mat.metalness = Math.min(mat.metalness || 0, 0.25); mat.roughness = Math.min(mat.roughness ?? 0.7, 0.65); }
  if (kind === 'concrete' || kind === 'asphalt' || kind === 'dirt' || kind === 'brick' || kind === 'tile' || kind === 'plaster' || kind === 'gravel' || kind === 'sand') { mat.roughness = Math.max(mat.roughness ?? 0.8, 0.85); }
  if (kind === 'corrugated') { mat.metalness = Math.min(mat.metalness || 0, 0.25); mat.roughness = Math.min(mat.roughness ?? 0.7, 0.6); }
  mat.needsUpdate = true;
  done.add(mat); applied++;
}

function applyAll() {
  const g = G();
  if (!g || !g.scene || !on()) return;
  g.scene.traverse((o) => {
    if (!o.isMesh || skipObject(o)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) textureMaterial(m);
  });
}

let booted = false;
function boot() {
  if (booted) return;
  const g = G();
  if (g && g.scene && g.state) {
    booted = true;
    setTimeout(applyAll, 900);
    setInterval(() => { if (on()) applyAll(); }, 12000);
    return;
  }
  requestAnimationFrame(boot);
}
boot();
window.__dhTextureStats = () => ({ aplicadas: applied, tipos: cache.size });
