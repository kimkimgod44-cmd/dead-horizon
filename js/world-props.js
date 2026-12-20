// CLONE XIT - Mundo apocalíptico: autos repartidos, incendios, humo, escombros y restos de la catástrofe
import * as THREE from 'three';
import { cloneStreetProp, randomStreetPropName, glbPropReady, STREET_PROPS } from './glb-props.js';
import { Bag } from './car-core.js';
import { buildCar, WORLD_SPAWN_POOL, CAR_SPECS } from './car-models.js';

const MATS = {};
function pm(key, color, o = {}) {
  if (!MATS[key]) MATS[key] = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.9, metalness: o.metal ?? 0.05, emissive: o.emissive || '#000000', emissiveIntensity: o.ei ?? 0, side: o.side || THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1 });
  return MATS[key];
}
const PROP_MATS = () => ({
  concrete: pm('concrete', '#7b7d78'), dust: pm('dust', '#5d5c56', { rough: 1 }), brick: pm('brick', '#76402f'), rebar: pm('rebar', '#5a3426', { rough: 0.6, metal: 0.7 }),
  scorch: pm('scorch', '#15120f', { rough: 1 }), char: pm('char', '#221912', { rough: 1 }), steel: pm('steelp', '#575e5c', { rough: 0.5, metal: 0.75 }),
  barrel: pm('barrelp', '#6e2b20', { rough: 0.55, metal: 0.6 }), barrelBlue: pm('barrelBlue', '#2a4a6e', { rough: 0.55, metal: 0.6 }), tire: pm('tirep', '#0e1110', { rough: 0.97 }),
  sand: pm('sand', '#8a7e5c', { rough: 1 }), canvas: pm('canvasp', '#58603f', { rough: 0.95, side: THREE.DoubleSide }), canvas2: pm('canvas2p', '#7d6f4a', { rough: 0.95, side: THREE.DoubleSide }),
  wood: pm('woodp', '#5e4329', { rough: 0.85 }), tape: pm('tapep', '#d9b724', { rough: 0.7, side: THREE.DoubleSide }), white: pm('whitep', '#cfd2cb', { rough: 0.6 }),
  heli: pm('helip', '#3d4a3a', { rough: 0.5, metal: 0.5 }), glassp: pm('glassp', '#1c2a2e', { rough: 0.1, metal: 0.6, transparent: true, opacity: 0.6 }),
  cable: pm('cablep', '#101010', { rough: 0.7 }), stone: pm('stonep', '#6a6a64'), ash: pm('ashp', '#2b2a27', { rough: 1, transparent: true, opacity: 0.8 }),
  blood: pm('bloodp', '#4a0f0b', { rough: 0.6, transparent: true, opacity: 0.75 })
});
let M = null;
const SPHERE = new THREE.SphereGeometry(1, 10, 8);
const DISC = new THREE.CircleGeometry(1, 20);

const hOf = (s) => s.yRoof || s.cargoRoof || (s.style === 'bus' ? 3.0 : 2.0);
function rr(rng, a, b) { return a + rng() * (b - a); }
function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

// ------------------------------------------------------------------ utilidades
function commit(ctx, bag, x, z, rotY = 0, shadow = true) {
  const { cell } = ctx;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  const built = bag.build();
  for (const [key, geo] of built) {
    const mesh = new THREE.Mesh(geo, M[key] || M.concrete);
    mesh.castShadow = shadow && key !== 'ash' && key !== 'blood';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  cell.group.add(group);
  cell.disposables = cell.disposables || [];
  for (const [, geo] of built) cell.disposables.push(geo);
  return group;
}

function fire(ctx, x, y, z, opts = {}) {
  const fx = ctx.urban.game.fx;
  if (!fx) return null;
  return fx.addEmitter({ x, y, z, owner: ctx.cell, ...opts });
}

function spot(ctx, w, d, margin = 1.5, tries = 8) {
  const { urban, rx, rz } = ctx;
  for (let i = 0; i < tries; i++) {
    const x = rx(), z = rz();
    if (!urban.offRoad(x, z, Math.max(w, d) / 2 + 1)) continue;
    if (!urban.free(x, z, w, d, margin)) continue;
    return { x, z };
  }
  return null;
}

function carWreck(ctx, mode) {
  const { urban, cell, rng } = ctx;
  const specId = pick(rng, WORLD_SPAWN_POOL.filter((id) => CAR_SPECS[id] && CAR_SPECS[id].L < 6.5));
  const spec = CAR_SPECS[specId];
  const along = rng() < 0.5;
  const w = along ? spec.L : spec.w, d = along ? spec.w : spec.L;
  const p = spot(ctx, w, d, 1.2);
  if (!p) return false;
  const color = mode === 'burning' ? '#1d1814' : mode === 'exploded' ? '#12100e' : pick(rng, spec.colors);
  const car = buildCar(specId, color);
  car.position.set(p.x, 0, p.z);
  let heading = (along ? Math.PI / 2 : 0) + (rng() < 0.5 ? 0 : Math.PI) + (rng() - 0.5) * 0.12;
  car.rotation.y = heading;
  if (mode === 'overturned') {
    car.rotation.z = Math.PI;
    car.position.y = hOf(spec) * 0.95;
  } else if (mode === 'exploded') {
    car.rotation.z = (rng() - 0.5) * 0.16;
    car.rotation.x = (rng() - 0.5) * 0.1;
    car.position.y = 0.04;
  }
  car.userData.interior && (car.userData.interior.visible = false);
  cell.group.add(car);
  cell.wrecks = cell.wrecks || [];
  cell.wrecks.push(car);
  urban.addCollider(cell, p.x, p.z, w, d, mode === 'overturned' ? hOf(spec) : hOf(spec) * 0.9);
  // manchas de quemado y piezas esparcidas
  const bag = new Bag();
  bag.add('scorch', DISC, 0, 0.03, 0, -Math.PI / 2, 0, 0, spec.L * 0.75, spec.L * 0.75, 1);
  bag.add('ash', DISC, rr(rng, -2, 2), 0.04, rr(rng, -2, 2), -Math.PI / 2, 0, 0, 2.6, 2.6, 1);
  if (mode === 'exploded') {
    for (let i = 0; i < 5; i++) bag.box('steel', rr(rng, 0.3, 1.1), rr(rng, 0.04, 0.12), rr(rng, 0.3, 1.0), rr(rng, -4, 4), 0.06, rr(rng, -4, 4), rng() * 0.5, rng() * 6, rng() * 0.5);
    bag.cyl('tire', 0.38, 0.38, 0.25, 14, rr(rng, -3.5, 3.5), 0.19, rr(rng, -3.5, 3.5), Math.PI / 2, 0, rng());
  }
  commit(ctx, bag, p.x, p.z, 0, false);
  if (mode === 'burning') {
    fire(ctx, p.x, 0.8, p.z, { type: 'fire', intensity: 1.15, radius: 0.9, height: 1.4 });
    fire(ctx, p.x, 1.0, p.z, { type: 'smoke', intensity: 1.0, radius: 0.8, height: 1.4 });
  } else if (mode === 'exploded') {
    fire(ctx, p.x + 0.4, 0.4, p.z, { type: 'fire', intensity: 0.6, radius: 0.6, height: 1.0 });
    fire(ctx, p.x, 1.2, p.z, { type: 'smoke', intensity: 1.2, radius: 1.0, height: 1.4 });
  } else {
    fire(ctx, p.x, 0.6, p.z, { type: 'sparks', intensity: 0.7, light: false });
    if (rng() < 0.4) fire(ctx, p.x, 0.2, p.z, { type: 'smoke', intensity: 0.5, radius: 0.5, height: 0.6 });
  }
  return true;
}

function rubble(ctx) {
  const { urban, cell, rng } = ctx;
  const R = rr(ctx.rng, 4, 6.5);
  const p = spot(ctx, R * 1.7, R * 1.7, 1.2);
  if (!p) return false;
  const bag = new Bag();
  const n = 20 + Math.floor(rng() * 14);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * R;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const peak = Math.max(0.1, 1 - r / R);
    const h = rr(rng, 0.2, 0.55) + peak * 1.6;
    const kind = rng();
    const key = kind < 0.55 ? 'concrete' : kind < 0.85 ? 'brick' : 'dust';
    bag.box(key, rr(rng, 0.7, 2.3), rr(rng, 0.25, 0.7), rr(rng, 0.7, 2.1), x, h * 0.55, z, (rng() - 0.5) * 0.55, rng() * 6.28, (rng() - 0.5) * 0.55);
  }
  for (let i = 0; i < 4; i++) bag.box('concrete', rr(rng, 2.4, 3.8), 0.3, rr(rng, 1.6, 2.6), rr(rng, -1.6, 1.6), rr(rng, 0.8, 1.8), rr(rng, -1.6, 1.6), rr(rng, -0.45, 0.45), rng() * 6.28, rr(rng, -0.4, 0.4));
  for (let i = 0; i < 14; i++) bag.cyl('rebar', 0.025, 0.025, rr(rng, 1.2, 3.2), 5, rr(rng, -2.6, 2.6), rr(rng, 1.4, 2.6), rr(rng, -2.6, 2.6), (rng() - 0.5) * 1.0, rng() * 6, (rng() - 0.5) * 1.0);
  bag.box('dust', R * 1.9, 0.2, R * 1.9, 0, 0.1, 0);
  commit(ctx, bag, p.x, p.z, 0);
  urban.addCollider(cell, p.x, p.z, R * 0.55, R * 0.55, 2.6);
  urban.addPlatform(cell, p.x, p.z, R * 1.9, R * 1.9, 0.2);
  urban.addPlatform(cell, p.x, p.z, R * 1.35, R * 1.35, 0.45);
  fire(ctx, p.x, 2.2, p.z, { type: 'smoke', intensity: 0.8, radius: 1.0, height: 0.5 });
  if (rng() < 0.35) fire(ctx, p.x + R * 0.3, 1.0, p.z - R * 0.2, { type: 'fire', intensity: 0.7, radius: 0.5, height: 1.0 });
  return true;
}

function debrisField(ctx) {
  const { urban, cell, rng } = ctx;
  const p = spot(ctx, 9, 9, 0.8);
  if (!p) return false;
  const bag = new Bag();
  const n = 9 + Math.floor(rng() * 8);
  for (let i = 0; i < n; i++) {
    const x = rr(rng, -4.2, 4.2), z = rr(rng, -4.2, 4.2);
    const t = rng();
    let w, d, h, key;
    if (t < 0.28) { key = 'brick'; w = 0.5; d = 0.3; h = 0.14; }
    else if (t < 0.5) { key = 'concrete'; w = rr(rng, 0.7, 1.3); d = rr(rng, 0.6, 1.1); h = rr(rng, 0.14, 0.3); }
    else if (t < 0.72) { key = 'wood'; w = rr(rng, 1.2, 2.2); d = 0.16; h = 0.09; }
    else if (t < 0.88) { key = 'tire'; w = 0.8; d = 0.8; h = 0.26; }
    else { key = 'steel'; w = 0.9; d = 0.9; h = 0.2; }
    const yaw = rng() * 6.28;
    if (key === 'tire') bag.cyl(key, 0.4, 0.4, 0.26, 14, x, 0.13, z);
    else bag.box(key, w, h, d, x, h / 2, z, 0, yaw, 0);
    urban.addPlatform(cell, p.x + x, p.z + z, Math.max(w, d) * 0.85, Math.min(w, d) * 0.85 + 0.1, h);
  }
  bag.add('ash', DISC, 0, 0.02, 0, -Math.PI / 2, 0, 0, 4.8, 4.8, 1);
  commit(ctx, bag, p.x, p.z, 0, false);
  return true;
}

function barrels(ctx) {
  const { urban, cell, rng } = ctx;
  const p = spot(ctx, 3, 3, 1);
  if (!p) return false;
  const bag = new Bag();
  const n = 2 + Math.floor(rng() * 3);
  const burn = Math.floor(rng() * n);
  const spots = [];
  for (let i = 0; i < n; i++) {
    const x = rr(rng, -1, 1), z = rr(rng, -1, 1);
    const key = rng() < 0.6 ? 'barrel' : 'barrelBlue';
    const lying = rng() < 0.2 && i !== burn;
    if (lying) bag.cyl(key, 0.3, 0.3, 0.9, 12, x, 0.3, z, 0, 0, Math.PI / 2 + 0.0);
    else bag.cyl(key, 0.3, 0.3, 0.9, 12, x, 0.45, z);
    bag.cyl('steel', 0.31, 0.31, 0.05, 12, x, lying ? 0.3 : 0.62, z);
    spots.push([x, z]);
  }
  commit(ctx, bag, p.x, p.z, 0);
  urban.addCollider(cell, p.x, p.z, 2.6, 2.6, 1.0);
  fire(ctx, p.x + spots[burn][0], 1.0, p.z + spots[burn][1], { type: 'fire', intensity: 0.85, radius: 0.35, height: 0.8 });
  return true;
}

function tireStack(ctx) {
  const { urban, cell, rng } = ctx;
  const p = spot(ctx, 3, 3, 1);
  if (!p) return false;
  const bag = new Bag();
  const layers = 3 + Math.floor(rng() * 3);
  for (let l = 0; l < layers; l++) {
    const count = Math.max(1, 3 - Math.floor(l / 2));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 6.28 + l;
      bag.cyl('tire', 0.42, 0.42, 0.28, 14, Math.cos(a) * 0.5, 0.14 + l * 0.27, Math.sin(a) * 0.5);
    }
  }
  bag.add('scorch', DISC, 0, 0.03, 0, -Math.PI / 2, 0, 0, 2.4, 2.4, 1);
  commit(ctx, bag, p.x, p.z, 0, false);
  urban.addCollider(cell, p.x, p.z, 2.0, 2.0, 1.4);
  fire(ctx, p.x, 1.0, p.z, { type: 'fire', intensity: 1.2, radius: 0.7, height: 1.6, rise: 1.4 });
  fire(ctx, p.x, 2.0, p.z, { type: 'smoke', intensity: 1.6, radius: 0.9, height: 2.0 });
  return true;
}

function checkpoint(ctx) {
  const { urban, cell, rng } = ctx;
  const p = spot(ctx, 14, 10, 1.5);
  if (!p) return false;
  const bag = new Bag();
  // muro de sacos
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) bag.box('sand', 0.8, 0.28, 0.45, -3.6 + i * 0.85 + (row % 2) * 0.4, 0.14 + row * 0.27, -3.2 + (rng() - 0.5) * 0.04, 0, (rng() - 0.5) * 0.12, 0);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) { bag.box('sand', 0.45, 0.28, 0.8, -3.9, 0.14 + row * 0.27, -2.7 + i * 0.85, 0, 0, 0); bag.box('sand', 0.45, 0.28, 0.8, 3.9, 0.14 + row * 0.27, -2.7 + i * 0.85, 0, 0, 0); }
  // barreras tipo jersey
  for (let i = 0; i < 4; i++) bag.box('concrete', 2.2, 0.85, 0.5, -5.4 + i * 2.5, 0.43, 3.2);
  // erizos checos
  for (const hx of [-2.5, 2.3]) for (let k = 0; k < 3; k++) bag.box('steel', 0.12, 1.5, 0.12, hx, 0.62, 1.2, k * 0.9, 0.5 * k, 0.55);
  // tienda militar
  bag.box('canvas', 3.6, 0.1, 2.3, 0, 1.9, -0.2, 0, 0, 0.0);
  bag.box('canvas', 3.7, 0.08, 1.4, 0, 1.4, -1.0, 0.55, 0, 0);
  bag.box('canvas', 3.7, 0.08, 1.4, 0, 1.4, 0.65, -0.55, 0, 0);
  for (const sx of [-1.7, 1.7]) for (const sz of [-1.0, 0.6]) bag.cyl('wood', 0.05, 0.05, 1.8, 6, sx, 0.9, sz);
  bag.box('wood', 1.0, 0.7, 0.7, 2.7, 0.35, -0.3);
  bag.box('wood', 0.9, 0.55, 0.6, 2.9, 0.28, 0.6, 0, 0.3, 0);
  bag.cyl('steel', 0.06, 0.06, 2.6, 6, -4.6, 1.3, 1.5);
  bag.box('white', 1.3, 0.8, 0.06, -4.6, 2.4, 1.5);
  commit(ctx, bag, p.x, p.z, 0);
  urban.addCollider(cell, p.x, p.z - 3.2, 8.2, 0.7, 1.0);
  urban.addCollider(cell, p.x, p.z + 3.2, 10, 0.6, 0.9);
  urban.addCollider(cell, p.x - 3.9, p.z - 2.1, 0.6, 3.2, 0.8);
  urban.addCollider(cell, p.x + 3.9, p.z - 2.1, 0.6, 3.2, 0.8);
  urban.addCollider(cell, p.x + 2.8, p.z, 1.3, 1.6, 0.8);
  fire(ctx, p.x - 4.6, 0.7, p.z + 3.0, { type: 'fire', intensity: 0.5, radius: 0.25, height: 0.6 });
  return true;
}

function shellBuilding(ctx) {
  const { urban, cell, rng } = ctx;
  const W = rr(rng, 9, 13), D = rr(rng, 6, 9), H = rr(rng, 5.5, 7.5);
  const p = spot(ctx, W + 2, D + 2, 1.5);
  if (!p) return false;
  const bag = new Bag();
  const wallWithWindows = (len, y0, z, axis) => {
    const cols = Math.max(2, Math.floor(len / 3));
    const seg = len / cols;
    for (let i = 0; i < cols; i++) {
      const c = -len / 2 + seg * (i + 0.5);
      const broken = rng() < 0.3;
      const wy = [1.0, 4.0];
      for (const base of wy) {
        // pilar
        const px = axis === 'x' ? c - seg * 0.3 : z;
        const pz = axis === 'x' ? z : c - seg * 0.3;
        const sx = axis === 'x' ? seg * 0.4 : 0.35;
        const sz = axis === 'x' ? 0.35 : seg * 0.4;
        bag.box('brick', sx, 3.0, sz, px, base + 1.5 - 1.0, pz);
        const qx = axis === 'x' ? c + seg * 0.3 : z;
        const qz = axis === 'x' ? z : c + seg * 0.3;
        bag.box('brick', sx, 3.0, sz, qx, base + 1.5 - 1.0, qz);
        // dintel y antepecho
        const mx = axis === 'x' ? c : z, mz = axis === 'x' ? z : c;
        const lx = axis === 'x' ? seg * 0.5 : 0.35, lz = axis === 'x' ? 0.35 : seg * 0.5;
        if (!broken || base < 2) bag.box('brick', lx, 0.9, lz, mx, base - 0.55, mz);
        bag.box('brick', lx, 0.7, lz, mx, base + 1.75 - 0.0, mz);
      }
    }
  };
  wallWithWindows(W, 0, -D / 2, 'x');
  wallWithWindows(D, 0, -W / 2, 'z');
  // losas y vigas rotas
  bag.box('concrete', W, 0.3, D * 0.55, 0, 3.0, -D * 0.22);
  bag.box('concrete', W * 0.5, 0.3, D * 0.45, W * 0.2, 6.0, -D * 0.25, 0.08, 0, 0.1);
  for (let i = 0; i < 8; i++) bag.cyl('rebar', 0.03, 0.03, rr(rng, 1.4, 3.2), 5, rr(rng, -W / 2, W / 2), 6.2 + rng(), -D / 2 + rr(rng, -0.2, 2.2), (rng() - 0.5) * 0.9, 0, (rng() - 0.5) * 0.9);
  bag.add('dust', DISC, 0, 0.04, D * 0.2, -Math.PI / 2, 0, 0, W * 0.7, D * 0.8, 1);
  for (let i = 0; i < 12; i++) bag.box(rng() < 0.5 ? 'concrete' : 'brick', rr(rng, 0.5, 1.6), rr(rng, 0.2, 0.5), rr(rng, 0.5, 1.4), rr(rng, -W / 2, W / 2), 0.2, rr(rng, -D / 2, D * 0.7), rng(), rng() * 6, rng());
  commit(ctx, bag, p.x, p.z, 0);
  urban.addCollider(cell, p.x, p.z - D / 2, W, 0.45, H);
  urban.addCollider(cell, p.x - W / 2, p.z, 0.45, D, H);
  urban.addPlatform(cell, p.x + W * 0.1, p.z + D * 0.25, W * 0.7, D * 0.45, 0.2);
  fire(ctx, p.x - W * 0.25, 3.3, p.z - D * 0.2, { type: 'fire', intensity: 1.3, radius: 1.1, height: 1.6, rise: 1.3 });
  fire(ctx, p.x + W * 0.2, 6.2, p.z - D * 0.3, { type: 'fire', intensity: 1.0, radius: 0.9, height: 1.2 });
  fire(ctx, p.x, 6.0, p.z - D * 0.2, { type: 'column', intensity: 1.0 });
  return true;
}

function fallenPole(ctx) {
  const { urban, cell, rng } = ctx;
  const p = spot(ctx, 11, 4, 1);
  if (!p) return false;
  const bag = new Bag();
  const len = 9;
  bag.cyl('wood', 0.17, 0.2, len, 8, 0, 0.3, 0, 0, 0, Math.PI / 2 - 0.05);
  bag.box('wood', 0.2, 0.2, 2.0, len * 0.38, 0.62, 0, 0, 0, 0.3);
  bag.box('wood', 2.0, 0.2, 0.2, len * 0.38, 0.62, 0, 0, 0, 0.3);
  for (let i = 0; i < 3; i++) bag.cyl('cable', 0.02, 0.02, rr(rng, 5, 9), 4, len * 0.35 - rng() * 4, 0.08, rr(rng, -1.6, 1.6), 0, rng() * 0.6, Math.PI / 2);
  commit(ctx, bag, p.x, p.z, 0, false);
  urban.addPlatform(cell, p.x, p.z, len, 0.5, 0.35);
  fire(ctx, p.x + len * 0.38, 0.5, p.z, { type: 'sparks', intensity: 1.0, light: true });
  return true;
}

function crater(ctx) {
  const { urban, cell, rng } = ctx;
  const R = rr(rng, 3, 4.5);
  const p = spot(ctx, R * 2.6, R * 2.6, 1);
  if (!p) return false;
  const bag = new Bag();
  bag.add('scorch', DISC, 0, 0.03, 0, -Math.PI / 2, 0, 0, R * 1.6, R * 1.6, 1);
  bag.add('char', DISC, 0, 0.05, 0, -Math.PI / 2, 0, 0, R * 0.8, R * 0.8, 1);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.28 + rng() * 0.3;
    const r = R * rr(rng, 0.85, 1.15);
    bag.box('dust', rr(rng, 0.9, 1.6), rr(rng, 0.2, 0.45), rr(rng, 0.8, 1.4), Math.cos(a) * r, 0.14, Math.sin(a) * r, 0, rng() * 6, 0);
  }
  for (let i = 0; i < 6; i++) bag.box('concrete', rr(rng, 0.4, 0.9), 0.2, rr(rng, 0.4, 0.9), rr(rng, -R * 1.4, R * 1.4), 0.12, rr(rng, -R * 1.4, R * 1.4), rng(), rng() * 6, 0);
  commit(ctx, bag, p.x, p.z, 0, false);
  urban.addPlatform(cell, p.x, p.z, R * 2.5, R * 2.5, 0.16);
  fire(ctx, p.x, 0.2, p.z, { type: 'smoke', intensity: 1.2, radius: 1.2, height: 0.6 });
  if (rng() < 0.5) fire(ctx, p.x + R * 0.4, 0.3, p.z, { type: 'fire', intensity: 0.5, radius: 0.4, height: 0.7 });
  return true;
}

function campfire(ctx) {
  const { urban, cell, rng } = ctx;
  const p = spot(ctx, 10, 10, 1.5);
  if (!p) return false;
  const bag = new Bag();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; bag.box('stone', 0.34, 0.24, 0.3, Math.cos(a) * 0.8, 0.12, Math.sin(a) * 0.8, 0, a, 0); }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; bag.cyl('wood', 0.12, 0.12, 1.5, 7, Math.cos(a) * 2.0, 0.22, Math.sin(a) * 2.0, 0, 0, Math.PI / 2 - a * 0.0, 0); }
  bag.add('char', DISC, 0, 0.03, 0, -Math.PI / 2, 0, 0, 1.2, 1.2, 1);
  for (const [tx, tz, key] of [[-4.2, -2, 'canvas'], [4.1, 1.6, 'canvas2']]) {
    bag.box(key, 2.6, 0.08, 1.7, tx - 0.0, 1.0, tz - 0.8, 0.8, 0, 0);
    bag.box(key, 2.6, 0.08, 1.7, tx, 1.0, tz + 0.8, -0.8, 0, 0);
    bag.box('dust', 2.4, 0.06, 2.6, tx, 0.04, tz);
  }
  bag.box('wood', 0.9, 0.6, 0.7, 2.4, 0.3, -2.4); bag.box('wood', 0.8, 0.5, 0.6, 3.2, 0.25, -2.0, 0, 0.5, 0);
  commit(ctx, bag, p.x, p.z, 0);
  urban.addCollider(cell, p.x - 4.2, p.z - 2, 2.8, 2.4, 1.5);
  urban.addCollider(cell, p.x + 4.1, p.z + 1.6, 2.8, 2.4, 1.5);
  urban.addCollider(cell, p.x + 2.8, p.z - 2.2, 2.0, 1.2, 0.7);
  fire(ctx, p.x, 0.3, p.z, { type: 'fire', intensity: 0.75, radius: 0.4, height: 0.9 });
  return true;
}

function overturnedBus(ctx) {
  const { urban, cell, rng } = ctx;
  const spec = CAR_SPECS.bus14;
  if (!spec) return false;
  const alongX = rng() < 0.5;
  const w = alongX ? spec.L : hOf(spec) + 0.4, d = alongX ? hOf(spec) + 0.4 : spec.L;
  const p = spot(ctx, w, d, 1.5);
  if (!p) return false;
  const bus = buildCar('bus14', '#cfa416');
  bus.rotation.order = 'YXZ';
  bus.rotation.y = alongX ? Math.PI / 2 : 0;
  bus.rotation.z = Math.PI / 2;
  bus.position.set(p.x, spec.w / 2, p.z);
  bus.userData.interior && (bus.userData.interior.visible = false);
  cell.group.add(bus);
  cell.wrecks = cell.wrecks || [];
  cell.wrecks.push(bus);
  urban.addCollider(cell, p.x, p.z, w, d, spec.w + 0.3);
  fire(ctx, p.x + (alongX ? spec.L * 0.35 : 0), 1.2, p.z + (alongX ? 0 : spec.L * 0.35), { type: 'fire', intensity: 1.2, radius: 1.0, height: 1.5 });
  fire(ctx, p.x, 2.4, p.z, { type: 'smoke', intensity: 1.6, radius: 1.2, height: 1.8 });
  const bag = new Bag();
  bag.add('scorch', DISC, 0, 0.03, 0, -Math.PI / 2, 0, 0, 5, 7, 1);
  for (let i = 0; i < 6; i++) bag.box('glassp', rr(rng, 0.3, 0.8), 0.03, rr(rng, 0.3, 0.8), rr(rng, -4, 4), 0.03, rr(rng, -4, 4), 0, rng() * 6, 0);
  commit(ctx, bag, p.x, p.z, 0, false);
  return true;
}

function heliWreck(ctx) {
  const { urban, cell, rng } = ctx;
  const p = spot(ctx, 12, 12, 1.5);
  if (!p) return false;
  const bag = new Bag();
  bag.add('heli', SPHERE, 0, 1.2, 0, 0, 0, 0.12, 1.25, 1.2, 2.5);
  bag.add('glassp', SPHERE, 0, 1.55, 1.7, 0.3, 0, 0, 0.95, 0.75, 1.1);
  bag.cyl('heli', 0.22, 0.12, 6.2, 8, 0.2, 1.4, -5.6, Math.PI / 2 + 0.12, 0, 0.1);
  bag.box('heli', 0.1, 1.5, 0.9, 0.3, 2.0, -8.5, 0.2, 0, 0.5);
  bag.box('char', 0.08, 0.05, 7.2, -3.4, 0.07, 1.6, 0, 0.35, 0);
  bag.box('char', 7.0, 0.05, 0.28, 2.8, 0.2, 4.2, 0, -0.3, 0.05);
  bag.cyl('steel', 0.05, 0.05, 3.0, 6, -1.1, 0.28, 0.4, 0, 0, Math.PI / 2);
  bag.cyl('steel', 0.05, 0.05, 3.0, 6, 1.1, 0.12, 0.4, 0, 0, Math.PI / 2 + 0.2);
  bag.add('scorch', DISC, 0, 0.03, -1, -Math.PI / 2, 0, 0, 6.5, 8.5, 1);
  for (let i = 0; i < 10; i++) bag.box('heli', rr(rng, 0.3, 1.0), 0.05, rr(rng, 0.3, 0.8), rr(rng, -6, 6), 0.1, rr(rng, -7, 5), rng(), rng() * 6, rng());
  commit(ctx, bag, p.x, p.z, rng() * 6.28);
  urban.addCollider(cell, p.x, p.z - 1, 3.4, 6.0, 2.4);
  fire(ctx, p.x, 1.6, p.z + 0.6, { type: 'fire', intensity: 1.1, radius: 0.9, height: 1.5 });
  fire(ctx, p.x, 2.5, p.z - 3, { type: 'smoke', intensity: 1.6, radius: 1.0, height: 1.8 });
  fire(ctx, p.x, 3.0, p.z, { type: 'column', intensity: 0.9 });
  return true;
}

function quarantineFence(ctx) {
  const { urban, cell, rng } = ctx;
  const p = spot(ctx, 12, 2.4, 1.2);
  if (!p) return false;
  const bag = new Bag();
  const n = 5;
  for (let i = 0; i < n; i++) {
    const x = -5 + i * 2.5;
    bag.box('steel', 2.4, 0.05, 0.05, x, 1.8, 0); bag.box('steel', 2.4, 0.05, 0.05, x, 0.2, 0);
    for (let k = 0; k < 8; k++) bag.box('steel', 0.03, 1.6, 0.03, x - 1.05 + k * 0.3, 1.0, 0);
    bag.box('concrete', 0.5, 0.25, 1.1, x - 1.2, 0.12, 0);
    bag.box('tape', 2.4, 0.12, 0.02, x, 1.2 + rr(rng, -0.2, 0.2), 0.05, rr(rng, -0.1, 0.1), 0, rr(rng, -0.08, 0.08));
  }
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = '#d9b724'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#16130f'; for (let i = -2; i < 12; i++) { g.beginPath(); g.moveTo(i * 28, 0); g.lineTo(i * 28 + 14, 0); g.lineTo(i * 28 - 10, 128); g.lineTo(i * 28 - 24, 128); g.fill(); }
    g.fillStyle = '#16130f'; g.fillRect(12, 34, 232, 60); g.fillStyle = '#f2e9b8'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText('CUARENTENA', 128, 62); g.font = 'bold 15px sans-serif'; g.fillText('NO CRUZAR · ZONA 07', 128, 84);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  commit(ctx, bag, p.x, p.z, 0);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide }));
  sign.position.set(p.x + rr(rng, -2, 2), 1.15, p.z + 0.08);
  cell.group.add(sign);
  cell.disposables = cell.disposables || [];
  cell.disposables.push(sign.geometry, sign.material, tex);
  urban.addCollider(cell, p.x, p.z, 12.2, 0.5, 1.9);
  return true;
}

function burntTrees(ctx) {
  const { urban, cell, rng } = ctx;
  const p = spot(ctx, 10, 10, 1);
  if (!p) return false;
  const bag = new Bag();
  const n = 3 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const x = rr(rng, -4, 4), z = rr(rng, -4, 4), h = rr(rng, 3, 6.5);
    bag.cyl('char', 0.1, 0.22, h, 7, x, h / 2, z, (rng() - 0.5) * 0.12, 0, (rng() - 0.5) * 0.12);
    for (let b = 0; b < 3; b++) bag.cyl('char', 0.025, 0.07, rr(rng, 0.9, 1.7), 5, x + rr(rng, -0.5, 0.5), h * rr(rng, 0.55, 0.9), z + rr(rng, -0.5, 0.5), rr(rng, -1.1, 1.1), rng() * 6, rr(rng, -1.1, 1.1));
    bag.add('ash', DISC, x, 0.03, z, -Math.PI / 2, 0, 0, 1.0, 1.0, 1);
  }
  commit(ctx, bag, p.x, p.z, 0);
  urban.addCollider(cell, p.x, p.z, 1.2, 1.2, 4);
  fire(ctx, p.x, 0.3, p.z + 1, { type: 'smoke', intensity: 0.5, radius: 0.5, height: 1.2 });
  return true;
}

const PROP_TABLE = [
  ['rubble', 14, rubble], ['burning', 12, (c) => carWreck(c, 'burning')], ['exploded', 8, (c) => carWreck(c, 'exploded')],
  ['overturned', 6, (c) => carWreck(c, 'overturned')], ['debris', 16, debrisField], ['barrels', 10, barrels], ['tires', 5, tireStack],
  ['checkpoint', 4, checkpoint], ['shell', 5, shellBuilding], ['pole', 6, fallenPole], ['crater', 5, crater], ['camp', 3, campfire],
  ['bus', 3, overturnedBus], ['heli', 1.4, heliWreck], ['fence', 5, quarantineFence], ['trees', 6, burntTrees], ['glb', 12, glbStreetProp]
];
const TOTAL_WEIGHT = PROP_TABLE.reduce((s, r) => s + r[1], 0);

// modelo GLB de la calle (objetos estáticos de la ciudad)
function glbStreetProp(ctx) {
  if (!glbPropReady()) return;
  const name = randomStreetPropName(ctx.rng);
  const item = name && cloneStreetProp(name);
  if (!item) return;
  const s = spot(ctx, item.w, item.d, 1.2);
  if (!s) return;
  const rotY = ctx.rng() * Math.PI * 2;
  item.group.position.set(s.x, 0, s.z);
  item.group.rotation.y = rotY;
  ctx.cell.group.add(item.group);
  ctx.cell.wrecks = ctx.cell.wrecks || [];
  ctx.cell.wrecks.push(item.group);
}

// ------------------------------------------------------------------ API pública
export function populateCell(urban, cell, rng, ox, oz, rx, rz, cellSize) {
  if (!M) M = PROP_MATS();
  const ctx = { urban, cell, rng, ox, oz, rx, rz };
  // 1) vehículos conducibles repartidos por las calles
  const vm = urban.game.vehicles;
  if (vm && vm.spawnStreamed) {
    const n = Math.round((1 + Math.floor(rng() * 4)) * urban.worldGen.cars);
    for (let i = 0; i < n; i++) {
      const s = urban._roadSpot(rng, ox, oz);
      if (!s) continue;
      const id = pick(rng, WORLD_SPAWN_POOL);
      const spec = CAR_SPECS[id];
      if (!spec) continue;
      const w = s.horizontal ? spec.L : spec.w, d = s.horizontal ? spec.w : spec.L;
      if (!urban.free(s.x, s.z, w, d, 0.2)) continue;
      const heading = (s.horizontal ? Math.PI / 2 : 0) + (rng() < 0.5 ? 0 : Math.PI) + (rng() - 0.5) * 0.14;
      vm.spawnStreamed(cell.key, i, id, s.x, s.z, heading, pick(rng, spec.colors));
    }
  }
  // 2) restos apocalípticos (cantidad y tipo variados)
  const count = Math.round((2 + Math.floor(rng() * 4)) * urban.worldGen.props);
  for (let i = 0; i < count; i++) {
    let t = rng() * TOTAL_WEIGHT;
    for (const [, weight, fn] of PROP_TABLE) {
      t -= weight;
      if (t <= 0) { fn(ctx); break; }
    }
  }
}

export function releaseCell(cell) {
  if (cell.disposables) { for (const d of cell.disposables) d && d.dispose && d.dispose(); cell.disposables = null; }
  if (cell.wrecks) { for (const w of cell.wrecks) w.parent && w.parent.remove(w); cell.wrecks = null; }
}

// columnas de humo lejanas, visibles desde cualquier punto del mapa
export function addHorizonSmoke(game) {
  const fx = game.fx;
  if (!fx) return;
  const spots = [[-310, -240], [260, -330], [420, 210], [-480, 150], [140, 470], [-170, 390], [540, -60], [-60, -560], [330, 520], [-560, -380], [30, -330], [610, 380]];
  spots.forEach(([x, z]) => fx.addEmitter({ x, y: 0, z, type: 'column', intensity: 0.8 + ((x * 7 + z * 3) % 5) * 0.05, owner: 'horizon' }));
}
