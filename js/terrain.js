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
function reliefMask(x, z) {
  let m = sm(12, 40, Math.min(roadDist(x), roadDist(z)));
  m *= sm(280, 360, Math.hypot(x - 480, z + 520));
  m *= sm(220, 290, Math.hypot(x + 520, z - 520));
  m *= 1 - sm(120, 200, -x) * sm(-40, 40, z);
  m *= 1 - sm(120, 200, x) * sm(120, 200, z);
  return m;
}

export function terrainH(x, z) {
  const d = Math.hypot(x, z);
  const rollMask = sm(260, 360, d);
  if (rollMask <= 0) return 0;
  const m = reliefMask(x, z);
  if (m <= 0) return 0;
  const rolling = (vn(x / 150, z / 150) - 0.5) * 1.1 + (vn(x / 55 + 31, z / 55 + 17) - 0.5) * 0.5;
  const blob = sm(0.45, 0.66, vn(x / 300 + 7, z / 300 + 3));
  const hills = blob * (0.8 + vn(x / 110 + 5, z / 110 + 9) * 4.2) * sm(440, 560, d);
  return (rolling * 0.95 * rollMask + hills) * m;
}

export function terrainFlat(x, z, tol = 0.15) { return Math.abs(terrainH(x, z)) <= tol; }
