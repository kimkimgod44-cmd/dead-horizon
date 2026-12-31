import { MAP_DATA } from './maps-data.js';
// CLONE XIT - Relieve del terreno: ondulaciones suaves y colinas en las afueras (las calles y zonas fijas quedan planas)
const WORLD_HALF = 960;
const ROAD_STEP = 160;

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const roadDist = (v) => Math.abs(v - (Math.round((v + WORLD_HALF) / ROAD_STEP) * ROAD_STEP - WORLD_HALF));

function hash(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function vn(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// 1 = se permite relieve, 0 = plano (calles, centro, aeropuerto, base militar, zona industrial)
export function reliefMask(x, z) {
  let m = sm(12, 40, Math.min(roadDist(x), roadDist(z)));
  m *= sm(280, 360, Math.hypot(x - 480, z + 520));
  m *= sm(220, 290, Math.hypot(x + 520, z - 520));
  m *= 1 - sm(120, 200, -x) * sm(-40, 40, z);
  m *= 1 - sm(120, 200, x) * sm(120, 200, z);
  return m;
}

// ---- Mapas con terreno de imagen (nexterra / isla) ----
export const SEA_LEVEL = -0.5;
const MAP_KEY = 'cloneXit.map.v1';
const DH_TEST = typeof location !== 'undefined' && location.hostname.indexOf('dead-horizon-web-test') === 0;
// Solo pruebas: el terreno bajo la base y los refugios se aplana a la altura de su centro.
// Sin esto la base (construida plana) quedaba enterrada bajo el relieve de Costa Ceniza.
const SHELTER_FLATTEN = DH_TEST ? [
  { x: 0, z: 16, y: 2.22, r: 34 },
  { x: 24, z: 24, y: 1.74, r: 15 },
  { x: -132, z: 96, y: 0.28, r: 15 },
  { x: 176, z: -72, y: 3.85, r: 15 }
] : [];
let ACTIVE = DH_TEST ? 'costa-ceniza' : 'original'; // Costa Ceniza (Perplexity) solo en la web de prueba (Yumi)
try { const k = localStorage.getItem(MAP_KEY); if (!DH_TEST && k && MAP_DATA[k] && k !== 'costa-ceniza') ACTIVE = k; } catch (e) { /* sin almacenamiento */ }
const decode = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
const GRID = {};
// Solo se decodifica el mapa que se va a jugar (el otro no se toca)
function gridOf(k) { if (!GRID[k]) { const d = MAP_DATA[k]; GRID[k] = { n: d.N, H: decode(d.H), U: decode(d.U) }; } return GRID[k]; }
export const activeMap = () => ACTIVE;
export const mapInfo = (k = ACTIVE) => MAP_DATA[k] || null;
export function setActiveMap(k) { try { localStorage.setItem(MAP_KEY, MAP_DATA[k] ? k : 'original'); } catch (e) { /* sin almacenamiento */ } }
function sampleGrid(arr, n, x, z) {
  const fx = Math.min(n - 1.001, Math.max(0, (x / 1920 + 0.5) * (n - 1)));
  const fz = Math.min(n - 1.001, Math.max(0, (z / 1920 + 0.5) * (n - 1)));
  const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  const a = arr[iz * n + ix], b = arr[iz * n + ix + 1], c = arr[(iz + 1) * n + ix], d = arr[(iz + 1) * n + ix + 1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function mapUrban(x, z) { if (ACTIVE === 'original') return 0; const g = gridOf(ACTIVE); return sampleGrid(g.U, g.n, x, z) / 255; }
// Relieve del mapa de imagen: la rejilla de 256x256 (7.5 m por punto, 8 bits) se suaviza, se interpola con curvas
// (sin pliegues ni escalones) y se le suma detalle de colinas fuera de las zonas urbanas. Se calcula una sola vez
// en una rejilla fina (BAKE_N) y el terreno se lee de ahí, así el dibujo y la física coinciden.
const BAKE_N = 384;
const CLIFF_STEP = 4.4;
const SPAN = 1920;
let BAKED = null, BAKED_KEY = null;
function smoothedGrid(g) {
  const n = g.n, src = g.H, out = new Float32Array(n * n);
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      let s = 0, w = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const xx = Math.min(n - 1, Math.max(0, x + dx)), zz = Math.min(n - 1, Math.max(0, z + dz));
        const k = (dx === 0 ? 2 : 1) * (dz === 0 ? 2 : 1);
        s += src[zz * n + xx] * k; w += k;
      }
      out[z * n + x] = s / w;
    }
  }
  return out;
}
const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
function sampleCubic(arr, n, x, z) {
  const fx = Math.min(n - 1.001, Math.max(0, (x / SPAN + 0.5) * (n - 1)));
  const fz = Math.min(n - 1.001, Math.max(0, (z / SPAN + 0.5) * (n - 1)));
  const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  const at = (i, j) => arr[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  const row = (j) => cr(at(ix - 1, j), at(ix, j), at(ix + 1, j), at(ix + 2, j), u);
  return cr(row(iz - 1), row(iz), row(iz + 1), row(iz + 2), v);
}
function bakeMap() {
  const g = gridOf(ACTIVE), sg = smoothedGrid(g), N = BAKE_N, out = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    const z = (j / (N - 1) - 0.5) * SPAN;
    for (let i = 0; i < N; i++) {
      const x = (i / (N - 1) - 0.5) * SPAN;
      let h = sampleCubic(sg, g.n, x, z) / 255 * 24 - 8;
      const land = sm(0.15, 1.8, h - SEA_LEVEL);
      if (land > 0) {
        const urb = sampleGrid(g.U, g.n, x, z) / 255;
        const rural = 1 - sm(0.1, 0.34, urb);
        const m = land * rural;
        if (m > 0) {
          const d = (vn(x / 90 + 11, z / 90 + 5) - 0.5) * 2.6 + (vn(x / 42 + 3, z / 42 + 9) - 0.5) * 1.3 + (vn(x / 24 + 21, z / 24 + 13) - 0.5) * 0.5;
          h += d * m;
          // acantilados: en algunas zonas el terreno se escalona en terrazas con paredes empinadas
          const cm = sm(0.57, 0.66, vn(x / 240 + 41, z / 240 + 17)) * m * sm(1.2, 4, h - SEA_LEVEL);
          if (cm > 0) {
            const t = h / CLIFF_STEP, f = t - Math.floor(t);
            h += ((Math.floor(t) + sm(0.66, 0.76, f)) * CLIFF_STEP - h) * cm;
          }
        }
      }
      if (SHELTER_FLATTEN.length) {
        let best = null, bestRatio = Infinity;
        for (const s of SHELTER_FLATTEN) {
          const ratio = Math.hypot(x - s.x, z - s.z) / s.r;
          if (ratio < bestRatio) { bestRatio = ratio; best = s; }
        }
        if (best && bestRatio < 1.5) {
          const t = 1 - sm(1, 1.5, bestRatio);
          h = h * (1 - t) + best.y * t;
        }
      }
      out[j * N + i] = h;
    }
  }
  BAKED = out; BAKED_KEY = ACTIVE;
}
function mapHeight(x, z) {
  if (BAKED_KEY !== ACTIVE) bakeMap();
  const N = BAKE_N;
  const fx = Math.min(N - 1.001, Math.max(0, (x / SPAN + 0.5) * (N - 1)));
  const fz = Math.min(N - 1.001, Math.max(0, (z / SPAN + 0.5) * (N - 1)));
  const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  const a = BAKED[iz * N + ix], b = BAKED[iz * N + ix + 1], c = BAKED[(iz + 1) * N + ix], d = BAKED[(iz + 1) * N + ix + 1];
  const h = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  const edge = Math.max(Math.abs(x), Math.abs(z));
  return edge > 960 ? Math.min(h, -4.7) : h;
}
export const isWaterAt = (x, z) => ACTIVE !== 'original' && terrainH(x, z) < SEA_LEVEL - 0.05;
export function zoneNameAt(x, z) {
  const m = MAP_DATA[ACTIVE]; if (!m) return null;
  let best = null, bd = 1e9;
  for (const p of m.zones) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r && d < bd) { bd = d; best = p.n; } }
  return best;
}

export function terrainH(x, z) {
  if (ACTIVE !== 'original') return mapHeight(x, z);
  const d = Math.hypot(x, z);
  const rollMask = sm(260, 360, d);
  if (rollMask <= 0) return 0;
  const m = reliefMask(x, z);
  if (m <= 0) return 0;
  const rolling = (vn(x / 150, z / 150) - 0.5) * 1.1 + (vn(x / 55 + 31, z / 55 + 17) - 0.5) * 0.5;
  const blob = sm(0.42, 0.62, vn(x / 300 + 7, z / 300 + 3));
  let hills = blob * (1.2 + vn(x / 110 + 5, z / 110 + 9) * 7.2) * sm(440, 560, d);
  // acantilados: escalones con paredes empinadas en las colinas altas
  const cm = sm(0.56, 0.66, vn(x / 240 + 41, z / 240 + 17)) * sm(1.8, 4.5, hills);
  if (cm > 0) {
    const t = hills / CLIFF_STEP, f = t - Math.floor(t);
    hills += ((Math.floor(t) + sm(0.66, 0.76, f)) * CLIFF_STEP - hills) * cm;
  }
  return (rolling * 0.95 * rollMask + hills) * m;
}

export function terrainFlat(x, z, tol = 0.15) { return Math.abs(terrainH(x, z)) <= tol; }
