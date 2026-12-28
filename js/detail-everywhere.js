// Dead Horizon - Detalle del mundo: basura, escombros, vegetación y rastros que aparecen
// alrededor del jugador mientras avanza. Se generan por zonas fijas, así que no cambian al volver.
import * as THREE from 'three';

const G = () => window.__cloneXit;
const CELL = 9;           // tamaño de cada zona de detalle
const RADIUS = 3;         // zonas alrededor del jugador (27 m)
const MAX_ITEMS = 220;
const has = (k) => { try { return localStorage.getItem(k) !== '0'; } catch (e) { return true; } };

let ready = false;
const cells = new Map();
const pool = [];
const mats = {};
function mat(key, opts) {
  if (!mats[key]) mats[key] = new THREE.MeshStandardMaterial(opts);
  return mats[key];
}
function hash(a, b) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function rnd(seed) { let s = seed; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

// Piezas pequeñas reutilizables
const GEOS = {};
function geo(key, make) { return GEOS[key] || (GEOS[key] = make()); }

function makeItem(kind, r) {
  let m;
  if (kind === 'paper') {
    m = new THREE.Mesh(geo('paper', () => new THREE.PlaneGeometry(0.3, 0.22)), mat('paper', { color: '#a9a598', roughness: 1, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
  } else if (kind === 'can') {
    m = new THREE.Mesh(geo('can', () => new THREE.CylinderGeometry(0.045, 0.045, 0.12, 7)), mat('can', { color: '#6a6d64', roughness: 0.55, metalness: 0.65 }));
    m.rotation.z = Math.PI / 2;
  } else if (kind === 'brick') {
    m = new THREE.Mesh(geo('brick', () => new THREE.BoxGeometry(0.22, 0.09, 0.11)), mat('brick', { color: '#6d5445', roughness: 0.96 }));
  } else if (kind === 'plank') {
    m = new THREE.Mesh(geo('plank', () => new THREE.BoxGeometry(0.95, 0.05, 0.16)), mat('plank', { color: '#6b5133', roughness: 0.94 }));
  } else if (kind === 'tire') {
    m = new THREE.Mesh(geo('tire', () => new THREE.TorusGeometry(0.36, 0.12, 6, 12)), mat('tire', { color: '#22251f', roughness: 0.95 }));
    m.rotation.x = -Math.PI / 2;
  } else if (kind === 'grass') {
    m = new THREE.Group();
    const gMat = mat('grass', { color: '#5c6147', roughness: 1, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(geo('blade', () => new THREE.PlaneGeometry(0.07, 0.34)), gMat);
      b.position.set((i - 2) * 0.05, 0.17, (i % 2) * 0.04);
      b.rotation.y = i * 1.1;
      m.add(b);
    }
  } else if (kind === 'bone') {
    m = new THREE.Mesh(geo('bone', () => new THREE.CylinderGeometry(0.022, 0.022, 0.34, 5)), mat('bone', { color: '#b8b2a2', roughness: 0.9 }));
    m.rotation.z = Math.PI / 2;
  } else if (kind === 'blood') {
    m = new THREE.Mesh(geo('blood', () => new THREE.CircleGeometry(0.55, 9)), mat('blood', { color: '#3b2420', roughness: 1, transparent: true, opacity: 0.5 }));
    m.rotation.x = -Math.PI / 2;
  } else if (kind === 'rubble') {
    m = new THREE.Group();
    const rMat = mat('rubble', { color: '#6a6a62', roughness: 0.98 });
    for (let i = 0; i < 4; i++) {
      const s = 0.12 + r() * 0.22;
      const b = new THREE.Mesh(geo('rock', () => new THREE.DodecahedronGeometry(0.16, 0)), rMat);
      b.scale.set(s * 6, s * 4, s * 6);
      b.position.set((r() - 0.5) * 0.6, s * 0.5, (r() - 0.5) * 0.6);
      b.rotation.set(r() * 3, r() * 3, r() * 3);
      m.add(b);
    }
  } else {
    m = new THREE.Mesh(geo('crate', () => new THREE.BoxGeometry(0.4, 0.4, 0.4)), mat('crate', { color: '#63492e', roughness: 0.95 }));
  }
  m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  return m;
}

function buildCell(cx, cz) {
  const g = G();
  if (!g || !g.scene) return null;
  const r = rnd((cx * 73856093) ^ (cz * 19349663) ^ 0x9e37);
  const items = new THREE.Group();
  items.name = `dhDetail_${cx}_${cz}`;
  const count = 6 + Math.floor(r() * 7);
  for (let i = 0; i < count; i++) {
    const x = cx * CELL + r() * CELL, z = cz * CELL + r() * CELL;
    // no invadir refugios ni estructuras
    let skip = false;
    const sh = g.bases && g.bases.shelters;
    if (sh) for (const s of sh) if (Math.hypot(s.x - x, s.z - z) < (s.big ? 27 : 11)) { skip = true; break; }
    if (skip) continue;
    const cols = (g.bases && g.bases.colliders) || (g.colliders) || [];
    for (const b of cols) if (x > b.min.x - 0.4 && x < b.max.x + 0.4 && z > b.min.z - 0.4 && z < b.max.z + 0.4) { skip = true; break; }
    if (skip) continue;
    let y = 0;
    try { y = g.player && g.player.groundHeightAt ? g.player.groundHeightAt(x, z) : 0; } catch (e) { y = 0; }
    const roll = r();
    const kind = roll < 0.16 ? 'paper' : roll < 0.3 ? 'can' : roll < 0.42 ? 'brick' : roll < 0.52 ? 'plank'
      : roll < 0.6 ? 'tire' : roll < 0.72 ? 'grass' : roll < 0.8 ? 'bone' : roll < 0.88 ? 'blood' : 'rubble';
    const m = makeItem(kind, r);
    m.position.set(x, y + (kind === 'blood' ? 0.03 : 0.02), z);
    m.rotation.y = r() * Math.PI * 2;
    if (kind === 'plank' || kind === 'bone') m.rotation.z = (r() - 0.5) * 0.2;
    items.add(m);
  }
  g.scene.add(items);
  return items;
}

function updateCells() {
  const g = G();
  if (!g || !g.player || g.state !== 'playing') return;
  const pcx = Math.round(g.player.position.x / CELL), pcz = Math.round(g.player.position.z / CELL);
  let added = 0;
  for (let dx = -RADIUS; dx <= RADIUS; dx++) {
    for (let dz = -RADIUS; dz <= RADIUS; dz++) {
      if ((dx * dx + dz * dz) > RADIUS * RADIUS + 1) continue;
      const key = `${pcx + dx}_${pcz + dz}`;
      if (cells.has(key)) continue;
      if (cells.size >= MAX_ITEMS) {
        const first = cells.keys().next().value;
        const old = cells.get(first);
        if (old) { g.scene.remove(old); old.traverse((o) => { if (o.isMesh && o.geometry && !Object.values(GEOS).includes(o.geometry)) o.geometry.dispose?.(); }); }
        cells.delete(first);
      }
      const c = buildCell(pcx + dx, pcz + dz);
      cells.set(key, c);
      if (++added > 4) return; // se reparte en varios cuadros para no dar tirones
    }
  }
}

let t = 0;
function loop() {
  requestAnimationFrame(loop);
  t += 1;
  if (t % 45 !== 0) return;            // cada ~0,75 s
  if (!has('dh.detail')) return;
  updateCells();
}

export function installDetailEverywhere() {
  if (ready) return; ready = true;
  requestAnimationFrame(loop);
}
installDetailEverywhere();
