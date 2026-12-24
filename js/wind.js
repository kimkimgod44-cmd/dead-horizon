// Dead Horizon - Viento compartido: un solo reloj para mover copas, troncos y pasto en la GPU
export const WIND = { value: 0 };       // tiempo del viento (segundos)
export const WIND_K = { value: 1 };     // fuerza del viento (0.5 calma ... 2.5 tormenta)

// Agrega vaivén al material (sin tocar su aspecto). base: altura desde donde empieza a moverse.
export function applyWind(mat, amp = 0.03, base = 0) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    shader.uniforms.uWindT = WIND;
    shader.uniforms.uWindK = WIND_K;
    shader.vertexShader = 'uniform float uWindT;\nuniform float uWindK;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        float wy = max(transformed.y + ${base.toFixed(3)}, 0.0);
        float wph = uWindT * 1.7 + wy * 0.45;
        #ifdef USE_INSTANCING
          wph += instanceMatrix[3].x * 0.11 + instanceMatrix[3].z * 0.07;
        #endif
        transformed.x += sin(wph) * ${amp.toFixed(4)} * uWindK * wy;
        transformed.z += cos(wph * 0.83) * ${(amp * 0.7).toFixed(4)} * uWindK * wy;
      }`
    );
  };
  mat.customProgramCacheKey = () => 'wind-' + amp + '-' + base;
  mat.needsUpdate = true;
}

// Ruido repetible (sin costuras) para texturas: devuelve alturas 0..1 en una rejilla size x size
export function tileableNoise(size, octaves = 4, seed = 1) {
  const out = new Float32Array(size * size);
  const hash = (x, y, o) => { let h = Math.imul(x * 374761393 + y * 668265263 + o * 2147483647 + seed * 1013904223, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const cells = 4 << o;
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * cells, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
        const x0 = ix % cells, x1 = (ix + 1) % cells, y0 = iy % cells, y1 = (iy + 1) % cells;
        const a = hash(x0, y0, o), b = hash(x1, y0, o), c = hash(x0, y1, o), d = hash(x1, y1, o);
        out[y * size + x] += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
      }
    }
    total += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

// Convierte alturas en un mapa de normales (RGB) y otro de grises para relieve (bump)
export function noiseCanvases(size, octaves, strength, seed) {
  const h = tileableNoise(size, octaves, seed);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const cn = mk(), cb = mk();
  const gn = cn.getContext('2d'), gb = cb.getContext('2d');
  const dn = gn.createImageData(size, size), db = gb.createImageData(size, size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
      dn.data[i] = Math.round((-dx / len * 0.5 + 0.5) * 255); dn.data[i + 1] = Math.round((-dy / len * 0.5 + 0.5) * 255); dn.data[i + 2] = Math.round((1 / len * 0.5 + 0.5) * 255); dn.data[i + 3] = 255;
      const g = Math.round(at(x, y) * 255);
      db.data[i] = db.data[i + 1] = db.data[i + 2] = g; db.data[i + 3] = 255;
    }
  }
  gn.putImageData(dn, 0, 0); gb.putImageData(db, 0, 0);
  return { normal: cn, bump: cb };
}

// Máscara de espuma de orilla: para cada punto de agua, cercanía a la tierra más próxima.
// R = franja densa de espuma (hasta nearM metros), G = franja de encaje y agua poco profunda (hasta farM metros). Tierra = 0.
export function shoreFoamData(heightAt, seaLevel, span, N = 512, nearM = 15, farM = 42) {
  const cell = span / (N - 1), INF = 1e9;
  const water = new Uint8Array(N * N), dist = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    const z = (j / (N - 1) - 0.5) * span;
    for (let i = 0; i < N; i++) {
      const x = (i / (N - 1) - 0.5) * span;
      const w = heightAt(x, z) < seaLevel ? 1 : 0;
      water[j * N + i] = w; dist[j * N + i] = w ? INF : 0;
    }
  }
  const D = 1.4142;
  const relax = (idx, nb, w) => { const v = dist[nb] + w; if (v < dist[idx]) dist[idx] = v; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {          // pasada hacia adelante
    const idx = j * N + i; if (!water[idx]) continue;
    if (i > 0) relax(idx, idx - 1, 1); if (j > 0) relax(idx, idx - N, 1);
    if (i > 0 && j > 0) relax(idx, idx - N - 1, D); if (i < N - 1 && j > 0) relax(idx, idx - N + 1, D);
  }
  for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { // pasada hacia atrás
    const idx = j * N + i; if (!water[idx]) continue;
    if (i < N - 1) relax(idx, idx + 1, 1); if (j < N - 1) relax(idx, idx + N, 1);
    if (i < N - 1 && j < N - 1) relax(idx, idx + N + 1, D); if (i > 0 && j < N - 1) relax(idx, idx + N - 1, D);
  }
  const out = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) {
    if (!water[k]) { out[k * 4 + 3] = 255; continue; }
    const m = dist[k] * cell;
    const r = Math.max(0, 1 - m / nearM), g = Math.max(0, 1 - m / farM);
    out[k * 4] = Math.round(r * r * (3 - 2 * r) * 255);
    out[k * 4 + 1] = Math.round(g * g * (3 - 2 * g) * 255);
    out[k * 4 + 3] = 255;
  }
  return out;
}
