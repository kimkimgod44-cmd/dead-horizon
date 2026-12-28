// CLONE XIT - Modelos de vehículos detallados (geometría fusionada por material)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

// ---------------------------------------------------------------- bolsa de geometría
class Bag {
  constructor() { this.map = new Map(); }

  add(key, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geo.clone();
    _e.set(rx, ry, rz, 'XYZ');
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _s.set(sx, sy, sz);
    _m4.compose(_p, _q, _s);
    g.applyMatrix4(_m4);
    const ng = g.index ? g.toNonIndexed() : g;
    for (const a of ['uv1', 'uv2', 'color']) if (ng.getAttribute(a)) ng.deleteAttribute(a);
    if (!this.map.has(key)) this.map.set(key, []);
    this.map.get(key).push(ng);
  }

  box(key, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) { this.add(key, UNIT_BOX, x, y, z, rx, ry, rz, sx, sy, sz); }

  cyl(key, rt, rb, h, seg, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    this.add(key, g, x, y, z, rx, ry, rz);
    g.dispose();
  }

  // cilindro con eje transversal (X): ruedas, faros redondos, tubos de escape laterales
  cylX(key, r, len, seg, x, y, z) { this.cyl(key, r, r, len, seg, x, y, z, 0, 0, Math.PI / 2); }
  // cilindro con eje longitudinal (Z): tubos de escape, cañerías, faros de cabina
  cylZ(key, r, len, seg, x, y, z) { this.cyl(key, r, r, len, seg, x, y, z, Math.PI / 2, 0, 0); }

  torus(key, r, tube, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.TorusGeometry(r, tube, 8, 20);
    this.add(key, g, x, y, z, rx, ry, rz);
    g.dispose();
  }

  // barra entre dos puntos del perfil lateral (z,y) con espesor (tx, tz)
  bar(key, z1, y1, z2, y2, x, tx, tz) {
    const dz = z2 - z1, dy = y2 - y1;
    const len = Math.hypot(dz, dy);
    this.box(key, tx, len, tz, x, (y1 + y2) / 2, (z1 + z2) / 2, Math.atan2(dz, dy), 0, 0);
  }

  // perfil lateral (z,y) extruido a lo ancho (X) con esquinas redondeadas
  profile(key, pts, width, x = 0, round = 0.12, bevel = 0.04) {
    const poly = round > 0 ? roundedPolygon(pts, round) : pts;
    const shape = new THREE.Shape();
    poly.forEach((p, i) => { if (i === 0) shape.moveTo(-p[0], p[1]); else shape.lineTo(-p[0], p[1]); });
    shape.closePath();
    const depth = Math.max(0.02, width - bevel * 2);
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 4 });
    g.rotateY(Math.PI / 2);
    g.translate(-depth / 2 + x, 0, 0);
    this.add(key, g);
    g.dispose();
  }

  build() {
    const out = new Map();
    for (const [key, list] of this.map) {
      if (!list.length) continue;
      const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (merged) out.set(key, merged);
      if (list.length > 1) list.forEach((g) => g.dispose());
    }
    return out;
  }
}

function roundedPolygon(pts, r) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
    const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
    const l1 = Math.hypot(v1[0], v1[1]), l2 = Math.hypot(v2[0], v2[1]);
    const rr = Math.min(r, l1 * 0.45, l2 * 0.45);
    const p1 = [b[0] + (v1[0] / l1) * rr, b[1] + (v1[1] / l1) * rr];
    const p2 = [b[0] + (v2[0] / l2) * rr, b[1] + (v2[1] / l2) * rr];
    out.push(p1);
    for (let t = 1; t < 4; t++) {
      const k = t / 4;
      out.push([(1 - k) * (1 - k) * p1[0] + 2 * (1 - k) * k * b[0] + k * k * p2[0], (1 - k) * (1 - k) * p1[1] + 2 * (1 - k) * k * b[1] + k * k * p2[1]]);
    }
    out.push(p2);
  }
  return out;
}

// ---------------------------------------------------------------- materiales compartidos
const MATS = {};
function mat(key, params) {
  if (!MATS[key]) MATS[key] = new THREE.MeshStandardMaterial(params);
  return MATS[key];
}
function sharedMaterials() {
  return {
    glass: mat('glass', { color: '#0c1417', roughness: 0.03, metalness: 0.95, transparent: true, opacity: 0.52 }),
    dark: mat('dark', { color: '#121615', roughness: 0.82, metalness: 0.2 }),
    chrome: mat('chrome', { color: '#cdd3cb', roughness: 0.12, metalness: 1.0 }),
    metal: mat('metal', { color: '#6c736e', roughness: 0.45, metalness: 0.8 }),
    rubber: mat('rubber', { color: '#0e100f', roughness: 0.96, metalness: 0.0 }),
    headlight: mat('headlight', { color: '#fff7d6', emissive: '#fff0b0', emissiveIntensity: 2.6, roughness: 0.15 }),
    tail: mat('tail', { color: '#8a1710', emissive: '#ff3020', emissiveIntensity: 1.7, roughness: 0.25 }),
    amber: mat('amber', { color: '#c98a1a', emissive: '#ff9a1a', emissiveIntensity: 0.8, roughness: 0.3 }),
    white: mat('white', { color: '#e8eae4', roughness: 0.5, metalness: 0.2 }),
    red: mat('red', { color: '#a8231c', roughness: 0.45, metalness: 0.35 }),
    redLight: mat('redLight', { color: '#d92b1f', emissive: '#ff2a1a', emissiveIntensity: 1.6, roughness: 0.3 }),
    blueLight: mat('blueLight', { color: '#2a56d9', emissive: '#2a68ff', emissiveIntensity: 1.6, roughness: 0.3 }),
    sign: mat('sign', { color: '#f4e9a0', emissive: '#f7e27a', emissiveIntensity: 1.1, roughness: 0.4 }),
    seat: mat('seat', { color: '#2a2d2e', roughness: 0.9, metalness: 0.0 }),
    seatTan: mat('seatTan', { color: '#7a5b3c', roughness: 0.82, metalness: 0.0 }),
    dash: mat('dash', { color: '#1b1e1e', roughness: 0.7, metalness: 0.1 }),
    liner: mat('liner', { color: '#8e8c82', roughness: 0.95, metalness: 0.0 }),
    carpet: mat('carpet', { color: '#26292a', roughness: 1.0, metalness: 0.0 }),
    gauge: mat('gauge', { color: '#9be8ff', emissive: '#4fc8f0', emissiveIntensity: 1.4, roughness: 0.3 }),
    wood: mat('wood', { color: '#6a4a2b', roughness: 0.7, metalness: 0.05 }),
    olive: mat('olive', { color: '#4d5538', roughness: 0.78, metalness: 0.25 }),
    yellowBus: mat('yellowBus', { color: '#e0a914', roughness: 0.42, metalness: 0.45 }),
    tire: mat('tire', { color: '#101312', roughness: 0.97, metalness: 0.0 }),
    rim: mat('rim', { color: '#9aa099', roughness: 0.3, metalness: 0.9 })
  };
}

// ---------------------------------------------------------------- ruedas
const WHEEL_CACHE = new Map();
function wheelGeometry(R, W) {
  const key = R.toFixed(2) + ':' + W.toFixed(2);
  if (WHEEL_CACHE.has(key)) return WHEEL_CACHE.get(key);
  const tire = new THREE.CylinderGeometry(R, R, W, 22);
  tire.rotateZ(Math.PI / 2);
  const bag = new Bag();
  bag.cyl('rim', R * 0.62, R * 0.62, W * 1.02, 16, 0, 0, 0, 0, 0, Math.PI / 2);
  bag.cyl('rim', R * 0.2, R * 0.2, W * 1.12, 10, 0, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    bag.box('rim', W * 1.08, R * 0.5, R * 0.1, 0, Math.sin(a) * R * 0.34, Math.cos(a) * R * 0.34, a, 0, 0);
  }
  const rim = bag.build().get('rim');
  const geo = { tire, rim };
  WHEEL_CACHE.set(key, geo);
  return geo;
}

function makeWheel(R, W, M) {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  const g = wheelGeometry(R, W);
  const tire = new THREE.Mesh(g.tire, M.tire);
  tire.castShadow = true;
  const rim = new THREE.Mesh(g.rim, M.rim);
  spin.add(tire, rim);
  pivot.add(spin);
  return { pivot, spin };
}

export { Bag, sharedMaterials, makeWheel, roundedPolygon, mat };
