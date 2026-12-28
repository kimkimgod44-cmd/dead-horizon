// Dead Horizon - Naturaleza: pasto que se mece con el viento, nubes en el cielo y reloj del viento
import * as THREE from 'three';
import { terrainH, activeMap, mapUrban, SEA_LEVEL, reliefMask } from './terrain.js';
import { WIND, WIND_K, applyWind, tileableNoise } from './wind.js';

const CELLS = { Baja: 9, Media: 1.7, Alta: 1.3, Ultra: 1.05 };   // metros por celda: una mata como máximo
const REBUILD_DIST = 7;           // el pasto se recoloca cuando te mueves esta distancia

const COUNTS = { Baja: 0, Media: 2800, Alta: 4800, Ultra: 7000 };

function hash2(x, z, s) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 1013904223);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// Una mata: 3 hojas cruzadas, oscuras abajo y claras en la punta
function tuftGeometry() {
  const pos = [], col = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
    for (const off of [-0.07, 0.07]) {
      const lean = off * 1.6;
      const x0 = ca * (off - 0.05), z0 = sa * (off - 0.05), x1 = ca * (off + 0.05), z1 = sa * (off + 0.05);
      pos.push(x0, 0, z0, x1, 0, z1, ca * lean, 0.62 + Math.abs(off) * 1.2, sa * lean);
      col.push(0.20, 0.28, 0.14, 0.20, 0.28, 0.14, 0.34, 0.44, 0.22);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function cloudTexture() {
  const N = 256, h = tileableNoise(N, 5, 21);
  const c = document.createElement('canvas'); c.width = c.height = N;
  const ctx = c.getContext('2d'), img = ctx.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const v = Math.max(0, (h[i] - 0.42) / 0.5);
    const a = Math.min(1, v * v * 1.6) * 255;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = a;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

export function initNature(game) {
  if (game.nature) return game.nature;
  const scene = game.scene, player = () => game.player;
  const veg = (game.graphics && game.graphics.veg) || 'Media';
  let max = COUNTS[veg] ?? COUNTS.Media;
  try { if (localStorage.getItem('dh.nature') === '0') max = 0; } catch (e) { /* sin almacenamiento */ }
  const isImg = activeMap() !== 'original';
  const group = new THREE.Group(); group.name = 'Nature'; scene.add(group);

  // ---------------- pasto
  let grass = null;
  if (max > 0) {
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, vertexColors: true, side: THREE.DoubleSide });
    applyWind(mat, 0.09, 0);
    grass = new THREE.InstancedMesh(tuftGeometry(), mat, max);
    grass.frustumCulled = false; grass.receiveShadow = false; grass.castShadow = false;
    grass.count = 0;
    group.add(grass);
  }
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  let lastX = 1e9, lastZ = 1e9, lastBuild = 0;
  const RADIUS = veg === 'Alta' || veg === 'Ultra' ? 52 : 40;
  const CELL = CELLS[veg] || 1.7;

  function suitable(x, z) {
    if (isImg) {
      if (mapUrban(x, z) > 0.22) return false;
      if (terrainH(x, z) < SEA_LEVEL + 0.55) return false;
    } else {
      if (reliefMask(x, z) < 0.25) return false;
      if (Math.hypot(x, z) < 70) return false;
    }
    if (game.world && game.world.getWater && game.world.getWater(x, z)) return false;
    return true;
  }

  // Recolocar el pasto se hace por tandas (unos 2.5 ms por fotograma) para no causar tirones al caminar
  let job = null, tmpM = null, tmpC = null;
  if (grass) { tmpM = new Float32Array(max * 16); tmpC = new Float32Array(max * 3); tint.setRGB(1, 1, 1); grass.setColorAt(0, tint); }

  function startJob(px, pz) {
    if (!grass) return;
    job = { px, pz, cx0: Math.floor((px - RADIUS) / CELL), cx1: Math.floor((px + RADIUS) / CELL), cz: Math.floor((pz - RADIUS) / CELL), cz1: Math.floor((pz + RADIUS) / CELL), n: 0 };
    job.cx = job.cx0;
  }

  function stepJob(budgetMs) {
    const j = job, t0 = performance.now();
    const { px, pz } = j;
    while (j.cz <= j.cz1 && j.n < max) {
      for (; j.cx <= j.cx1 && j.n < max; j.cx++) {
        const cx = j.cx, cz = j.cz;
        const r0 = hash2(cx, cz, 1);
        const x = (cx + hash2(cx, cz, 2)) * CELL, z = (cz + hash2(cx, cz, 3)) * CELL;
        const d = Math.hypot(x - px, z - pz);
        if (d > RADIUS) continue;
        const patch = 0.5 + 0.5 * Math.sin(x * 0.045 + Math.sin(z * 0.031) * 2.1) * Math.cos(z * 0.052 + 1.3);
        if (r0 > 0.25 + patch * 0.7) continue;
        if (!suitable(x, z)) continue;
        const y = terrainH(x, z);
        const gx = terrainH(x + 1.2, z) - y, gz = terrainH(x, z + 1.2) - y;
        if (Math.hypot(gx, gz) > 0.55) continue;                                // sin pasto en paredes empinadas
        const fade = d > RADIUS - 12 ? Math.max(0, (RADIUS - d) / 12) : 1;      // se encoge al borde: no aparece de golpe
        const s = (0.7 + hash2(cx, cz, 4) * 0.9) * fade;
        if (s < 0.05) continue;
        dummy.position.set(x, y - 0.02, z);
        dummy.rotation.set(0, hash2(cx, cz, 5) * 6.28, 0);
        dummy.scale.set(s, s * (0.8 + patch * 0.7), s);
        dummy.updateMatrix();
        const e = dummy.matrix.elements;
        for (let q = 0; q < 16; q++) tmpM[j.n * 16 + q] = e[q];
        const dry = hash2(cx, cz, 6) < 0.18;
        tmpC[j.n * 3] = dry ? 1.0 : 0.72 + hash2(cx, cz, 7) * 0.4;
        tmpC[j.n * 3 + 1] = dry ? 0.88 : 0.95 + hash2(cx, cz, 8) * 0.2;
        tmpC[j.n * 3 + 2] = dry ? 0.55 : 0.62;
        j.n++;
      }
      j.cx = j.cx0; j.cz++;
      if (performance.now() - t0 > budgetMs) return false;
    }
    grass.instanceMatrix.array.set(tmpM.subarray(0, j.n * 16));
    grass.instanceColor.array.set(tmpC.subarray(0, j.n * 3));
    grass.count = j.n;
    grass.instanceMatrix.needsUpdate = true;
    grass.instanceColor.needsUpdate = true;
    lastX = px; lastZ = pz;
    job = null;
    return true;
  }

  // reconstrucción completa de una vez (carga inicial)
  function rebuild(px, pz) {
    if (!grass) return;
    startJob(px, pz);
    while (job && !stepJob(1e9)) { /* sigue */ }
  }

  // ---------------- nubes
  const cloudTex = cloudTexture();
  const cloudMat = new THREE.MeshBasicMaterial({ map: cloudTex, color: '#e8eef2', transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), cloudMat);
  clouds.rotation.x = -Math.PI / 2; clouds.position.y = 175; clouds.renderOrder = -1; clouds.frustumCulled = false;
  group.add(clouds);

  const dayK = (h) => Math.max(0, Math.min(1, Math.sin(((h - 6) / 12) * Math.PI) * 1.4 + 0.1));
  const WEATHER_COVER = { clear: 0.38, cloudy: 0.8, rain: 0.92, storm: 1, fog: 0.7 };
  const cDay = new THREE.Color('#eef3f6'), cDusk = new THREE.Color('#e7a477'), cNight = new THREE.Color('#1c2634'), cStorm = new THREE.Color('#4b5560');
  let lastUpdate = 0;

  function update(dt) {
    const now = performance.now() / 1000;
    const env = game.environment || {};
    const wmag = (env.windMag ?? 0.35);
    WIND.value = now * (0.8 + wmag * 1.2);
    WIND_K.value = 0.6 + wmag * 2.4 + (env.weather === 'storm' ? 0.8 : 0);
    const p = player();
    if (!p) return;
    group.position.set(0, 0, 0);
    clouds.position.x = p.position.x; clouds.position.z = p.position.z;
    cloudTex.offset.set((now * 0.0016) % 1, (now * 0.0007) % 1);
    if (now - lastUpdate > 0.5) {
      lastUpdate = now;
      const h = env.time ?? 12, day = dayK(h);
      const dusk = Math.max(0, 1 - Math.abs(day - 0.35) * 3) * (h > 12 || h < 9 ? 1 : 0.3);
      cloudMat.color.copy(cNight).lerp(cDay, day).lerp(cDusk, dusk * 0.6);
      const cover = WEATHER_COVER[env.weather] ?? 0.4;
      cloudMat.color.lerp(cStorm, Math.max(0, cover - 0.5) * 0.9);
      cloudMat.opacity = 0.18 + cover * 0.62 - (1 - day) * 0.1;
      clouds.visible = game.state === 'playing' || game.state === 'paused';
    }
    if (grass) {
      if (job) { const t0 = performance.now(); stepJob(1.6); if (game.nature) game.nature.lastBuildMs = performance.now() - t0; }
      else if (Math.hypot(p.position.x - lastX, p.position.z - lastZ) > REBUILD_DIST) startJob(p.position.x, p.position.z);
    }
  }

  let last = performance.now();
  const loop = () => {
    requestAnimationFrame(loop);
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (game.state !== 'playing' && game.state !== 'paused') { group.visible = false; return; }
    group.visible = true;
    update(dt);
  };
  requestAnimationFrame(loop);

  game.nature = { group, grass, clouds, rebuild: (x, z) => rebuild(x, z), update };
  const p0 = player(); if (p0) rebuild(p0.position.x, p0.position.z);
  return game.nature;
}
