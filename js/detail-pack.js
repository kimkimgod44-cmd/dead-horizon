// CLONE XIT - Detalle visual de armas y personajes + correccion de texturas superpuestas
import * as THREE from 'three';

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); }
function rnd(seed) { let t = seed >>> 0; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

let _scratch = null, _grip = null;
function scratchTex() {
  if (_scratch) return _scratch;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 128, 128);
  const r = rnd(77);
  for (let i = 0; i < 700; i++) { const v = 90 + r() * 120; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1); }
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(255,255,255,${0.1 + r() * 0.25})`; g.beginPath(); const x = r() * 128, y = r() * 128; g.moveTo(x, y); g.lineTo(x + r() * 26 - 13, y + r() * 6 - 3); g.stroke(); }
  _scratch = new THREE.CanvasTexture(c); _scratch.wrapS = _scratch.wrapT = THREE.RepeatWrapping; _scratch.repeat.set(2, 2);
  return _scratch;
}
function gripTex() {
  if (_grip) return _grip;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#1b1c1d'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#3b3e40'; g.lineWidth = 2;
  for (let i = -64; i < 128; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); }
  _grip = new THREE.CanvasTexture(c); _grip.colorSpace = THREE.SRGBColorSpace; _grip.wrapS = _grip.wrapT = THREE.RepeatWrapping; _grip.repeat.set(2, 3);
  return _grip;
}

// Evita "textura sobre textura": z-fighting entre capas, acne de sombra y doble cara
export function fixMaterials(root, opts = {}) {
  const layered = !!opts.layered;
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (opts.noReceive) o.receiveShadow = false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      m.polygonOffset = true;
      const n = (m.name || '').toLowerCase();
      if (layered && /(shirt|pants|accent|cloth|vest|jacket)/.test(n)) { m.polygonOffsetFactor = -1.5; m.polygonOffsetUnits = -2; }
      else if (layered && /skin/.test(n)) { m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 1; }
      else { m.polygonOffsetFactor = 0.5; m.polygonOffsetUnits = 0.5; }
      if (!m.transparent) m.depthWrite = true;
      if (m.side === THREE.DoubleSide && !m.transparent && !opts.keepDouble) m.side = THREE.FrontSide;
      if (m.map) { m.map.anisotropy = Math.max(m.map.anisotropy || 1, 4); m.map.colorSpace = THREE.SRGBColorSpace; m.map.needsUpdate = true; }
      m.needsUpdate = true;
    }
  });
}

const FINISHES = [
  { n: 'negro', c: '#1a1b1b', m: 0.85, r: 0.42 }, { n: 'grafito', c: '#35393b', m: 0.8, r: 0.46 },
  { n: 'acero', c: '#7d8284', m: 0.92, r: 0.34 }, { n: 'arena', c: '#6f6650', m: 0.5, r: 0.6 },
  { n: 'oliva', c: '#43483a', m: 0.5, r: 0.64 }, { n: 'oxido', c: '#5a4b3c', m: 0.7, r: 0.5 }
];
const ACCENTS = ['#8a8f82', '#8a5a43', '#a28a52', '#5c7480', '#8f8383', '#c9c9c0'];

// Hace que cada arma sea distinta: acabado, escala, miras, rieles, empunadura, accesorios
export function decorateWeapon(model, weapon) {
  try {
    const id = String(weapon.id || weapon.name || 'w'); const cls = weapon.class || 'Pistola';
    const R = rnd(hashStr(id));
    const fin = FINISHES[Math.floor(R() * FINISHES.length)];
    const accent = ACCENTS[Math.floor(R() * ACCENTS.length)];
    const metalMat = new THREE.MeshStandardMaterial({ color: fin.c, metalness: fin.m, roughness: fin.r, bumpMap: scratchTex(), bumpScale: 0.35, roughnessMap: scratchTex() });
    model.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const out = mats.map((m) => {
        if (!m) return m; const c = m.clone();
        if (c.color) c.color.lerp(new THREE.Color(fin.c), 0.7);
        if ('metalness' in c) c.metalness = Math.max(c.metalness || 0, fin.m * 0.9);
        if ('roughness' in c) c.roughness = fin.r;
        c.bumpMap = scratchTex(); c.bumpScale = 0.3; c.roughnessMap = scratchTex();
        c.needsUpdate = true; return c;
      });
      o.material = Array.isArray(o.material) ? out : out[0];
      o.receiveShadow = false;
    });
    const lenK = { Pistola: 0.9 + R() * 0.25, Subfusil: 0.92 + R() * 0.2, Fusil: 0.92 + R() * 0.2, Escopeta: 0.95 + R() * 0.18, Francotirador: 1.05 + R() * 0.2, Ametralladora: 1 + R() * 0.15 }[cls] || (0.95 + R() * 0.15);
    model.scale.set(0.96 + R() * 0.1, 0.94 + R() * 0.14, lenK);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    box.min.sub(model.position); box.max.sub(model.position);
    const sz = box.getSize(new THREE.Vector3()); const ct = box.getCenter(new THREE.Vector3());
    const longest = sz.z >= sz.x && sz.z >= sz.y ? 'z' : null;
    if (!longest) return;
    const L = sz.z, H = sz.y, W = Math.max(sz.x, 0.03);
    const det = new THREE.Group(); det.name = 'uxDetail';
    const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = false; m.receiveShadow = false; det.add(m); return m; };
    const dark = new THREE.MeshStandardMaterial({ color: '#17191a', metalness: 0.8, roughness: 0.45, bumpMap: scratchTex(), bumpScale: 0.3 });
    const acc = new THREE.MeshStandardMaterial({ color: accent, metalness: 0.3, roughness: 0.5, emissive: accent, emissiveIntensity: 0.12 });
    const rail = cls === 'Pistola' ? 0.38 : 0.62;
    add(new THREE.BoxGeometry(Math.min(W * 0.55, 0.026), 0.008, L * rail), dark, ct.x, box.max.y + 0.004, ct.z + L * (cls === 'Pistola' ? 0.1 : 0.04));
    add(new THREE.BoxGeometry(0.008, 0.016, 0.014), dark, ct.x, box.max.y + 0.014, box.max.z - L * 0.07);
    const rs = add(new THREE.BoxGeometry(0.02, 0.014, 0.012), dark, ct.x, box.max.y + 0.012, box.min.z + L * (cls === 'Pistola' ? 0.22 : 0.3));
    add(new THREE.BoxGeometry(0.004, 0.004, 0.002), acc, ct.x - 0.006, box.max.y + 0.014, rs.position.z + 0.007);
    add(new THREE.BoxGeometry(0.004, 0.004, 0.002), acc, ct.x + 0.006, box.max.y + 0.014, rs.position.z + 0.007);
    const gx = W / 2 + 0.002; const gm = new THREE.MeshStandardMaterial({ map: gripTex(), roughness: 0.9, metalness: 0.1 });
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.004, H * 0.38, L * 0.16), gm, ct.x + s * gx, box.min.y + H * 0.28, box.min.z + L * 0.2);
    add(new THREE.BoxGeometry(W * 1.02, 0.006, L * 0.05), acc, ct.x, ct.y + H * 0.08, ct.z - L * 0.05);
    if (cls !== 'Pistola') {
      add(new THREE.CylinderGeometry(0.016, 0.014, 0.05, 12), dark, ct.x, ct.y + H * 0.1, box.max.z - 0.01, Math.PI / 2);
      for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.0165, 0.0025, 6, 14), dark, ct.x, ct.y + H * 0.1, box.max.z - 0.03 + i * 0.012);
      if (R() > 0.4) add(new THREE.BoxGeometry(0.03, 0.014, L * 0.18), dark, ct.x, box.min.y + H * 0.34, ct.z + L * 0.28);
    } else if (R() > 0.55) {
      add(new THREE.BoxGeometry(0.024, 0.026, 0.05), dark, ct.x, box.min.y + H * 0.2, box.max.z - L * 0.22);
      add(new THREE.BoxGeometry(0.006, 0.006, 0.004), new THREE.MeshBasicMaterial({ color: '#ff2b1d' }), ct.x, box.min.y + H * 0.2, box.max.z - L * 0.22 + 0.026);
    }
    // --- detalle extra: miras, ranuras de riel, guardamonte, puerto de expulsión y desgaste de bordes ---
    const worn = new THREE.MeshStandardMaterial({ color: '#8d9291', metalness: 0.95, roughness: 0.38 });
    const nSlots = cls === 'Pistola' ? 4 : 9;
    for (let i = 0; i < nSlots; i++) add(new THREE.BoxGeometry(Math.min(W * 0.5, 0.024), 0.003, L * 0.012), worn, ct.x, box.max.y + 0.0085, box.min.z + L * (cls === 'Pistola' ? 0.3 : 0.26) + i * L * (cls === 'Pistola' ? 0.045 : 0.055));
    add(new THREE.TorusGeometry(0.022, 0.0026, 6, 18, Math.PI), dark, ct.x, box.min.y + H * 0.34, ct.z + L * 0.06, Math.PI);
    add(new THREE.BoxGeometry(0.004, 0.012, L * 0.1), dark, ct.x + (W / 2 + 0.002), ct.y + H * 0.24, box.min.z + L * 0.36);
    add(new THREE.BoxGeometry(0.012, 0.012, 0.012), dark, ct.x, box.max.y + 0.012, box.max.z - L * 0.04);
    add(new THREE.BoxGeometry(0.003, 0.014, 0.003), worn, ct.x, box.max.y + 0.024, box.max.z - L * 0.04);
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.0025, 0.0025, L * 0.82), worn, ct.x + s * (W / 2 + 0.0005), box.max.y - 0.0025, ct.z);
      add(new THREE.BoxGeometry(0.0025, 0.0025, L * 0.6), worn, ct.x + s * (W / 2 + 0.0005), box.min.y + 0.004, ct.z + L * 0.1);
    }
    if (cls !== 'Pistola') add(new THREE.BoxGeometry(0.02, 0.05, 0.03), dark, ct.x, box.min.y + H * 0.1, ct.z + L * 0.02);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.003, 0.012, L * 0.08), metalMat, ct.x + s * (W / 2 + 0.001), ct.y + H * 0.2, ct.z + L * 0.12);
    model.add(det);
    det.position.set(0, 0, 0);
    det.scale.set(1 / model.scale.x, 1 / model.scale.y, 1 / model.scale.z);
    model.userData.uxFinish = fin.n;
  } catch (e) { console.warn('decorateWeapon', e); }
}

// Detalles tacticos adaptados a las medidas reales del modelo procedural
export function decorateSurvivor(group, ctx = {}) {
  try {
    const { torso, head, arms = [], legs = [], gender = '', accent = '#e3a93c' } = ctx;
    group.updateMatrixWorld(true);
    const R = rnd(hashStr(gender + accent));
    const cloth = (c, r = 0.9, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, bumpMap: scratchTex(), bumpScale: 0.15 });
    const leather = cloth('#2a211b', 0.7), strap = cloth('#1b1f1c', 0.85), metal = cloth('#9aa0a2', 0.35, 0.9), accM = cloth(accent, 0.6, 0.2), olive = cloth('#4b5142', 0.9);
    const mark = (o) => { o.userData.uxDetail = true; o.castShadow = false; return o; };
    if (torso) {
      const b = new THREE.Box3().setFromObject(torso); const s = b.getSize(new THREE.Vector3()); const c = b.getCenter(new THREE.Vector3());
      const rx = s.x / 2 * 1.02, rz = s.z / 2 * 1.04; const by = b.min.y + s.y * 0.1;
      const belt = mark(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 28, 1, true), leather)); belt.material.side = THREE.DoubleSide;
      belt.scale.set(rx, 1, rz); belt.position.set(c.x, by, c.z); torso.add(belt);
      const buckle = mark(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.012), metal)); buckle.position.set(c.x, by, c.z + rz + 0.004); torso.add(buckle);
      for (const sx of [-1, 1]) {
        const p = mark(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.05), olive)); p.position.set(c.x + sx * (rx * 0.92), by - 0.02, c.z + rz * 0.35); torso.add(p);
        const fl = mark(new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.03, 0.052), strap)); fl.position.set(p.position.x, by + 0.03, p.position.z); torso.add(fl);
      }
      const sash = mark(new THREE.Mesh(new THREE.BoxGeometry(0.045, s.y * 0.95, 0.012), strap)); sash.position.set(c.x - rx * 0.1, c.y + s.y * 0.02, c.z + rz + 0.004); sash.rotation.z = 0.62; torso.add(sash);
      const clip = mark(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.016), accM)); clip.position.set(c.x + rx * 0.2, c.y + s.y * 0.18, c.z + rz + 0.01); torso.add(clip);
      if (gender === 'tactical') {
        const plate = mark(new THREE.Mesh(new THREE.BoxGeometry(s.x * 0.8, s.y * 0.55, 0.045), olive)); plate.position.set(c.x, c.y + s.y * 0.1, c.z + rz + 0.012); torso.add(plate);
        for (let i = 0; i < 3; i++) { const m = mark(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.03), strap)); m.position.set(c.x + (i - 1) * 0.07, c.y - s.y * 0.1, c.z + rz + 0.045); torso.add(m); }
        const radio = mark(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.03), strap)); radio.position.set(c.x + rx * 0.85, c.y + s.y * 0.3, c.z + rz * 0.5); torso.add(radio);
      }
    }
    for (const leg of legs) {
      const b = new THREE.Box3().setFromObject(leg); const s = b.getSize(new THREE.Vector3()); const c = b.getCenter(new THREE.Vector3());
      const y = b.min.y + s.y * 0.52 - leg.position.y; const w = Math.max(s.x, 0.12);
      const pad = mark(new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.1, 0.045), cloth('#202522', 0.7, 0.15))); pad.position.set(c.x - leg.position.x, y, c.z - leg.position.z + Math.max(s.z * 0.5, w * 0.5) * 0.85); leg.add(pad);
    }
    for (const arm of arms) {
      const b = new THREE.Box3().setFromObject(arm); const s = b.getSize(new THREE.Vector3()); const c = b.getCenter(new THREE.Vector3());
      const y = b.min.y + s.y * 0.2 - arm.position.y;
      const wrap = mark(new THREE.Mesh(new THREE.CylinderGeometry(Math.max(s.x, s.z) * 0.56, Math.max(s.x, s.z) * 0.52, 0.07, 14), cloth('#e9e9e4', 0.9)));
      wrap.position.set(c.x - arm.position.x, y, c.z - arm.position.z); arm.add(wrap);
    }
    // --- detalles extra de todo sobreviviente: mochila, cantimplora, funda, placas y rodilleras ---
    if (torso) {
      const b = new THREE.Box3().setFromObject(torso); const s = b.getSize(new THREE.Vector3()); const c = b.getCenter(new THREE.Vector3());
      const rz2 = s.z / 2;
      const pack = mark(new THREE.Mesh(new THREE.BoxGeometry(s.x * 0.55, s.y * 0.55, 0.16), cloth('#3d4438', 0.95)));
      pack.position.set(c.x, c.y + s.y * 0.06, c.z - rz2 - 0.07); torso.add(pack);
      const pocket = mark(new THREE.Mesh(new THREE.BoxGeometry(s.x * 0.4, s.y * 0.18, 0.06), cloth('#2f352c', 0.95)));
      pocket.position.set(c.x, c.y - s.y * 0.1, c.z - rz2 - 0.16); torso.add(pocket);
      const roll = mark(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, s.x * 0.6, 10), cloth('#55584a', 1)));
      roll.rotation.z = Math.PI / 2; roll.position.set(c.x, c.y + s.y * 0.32, c.z - rz2 - 0.1); torso.add(roll);
      for (const o of [-1, 1]) {
        const strapB = mark(new THREE.Mesh(new THREE.BoxGeometry(0.03, s.y * 0.62, 0.014), strap));
        strapB.position.set(c.x + o * s.x * 0.22, c.y + s.y * 0.05, c.z - rz2 - 0.006); torso.add(strapB);
      }
      const bottle = mark(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.11, 8), cloth('#5b6552', 0.6, 0.3)));
      bottle.position.set(c.x + s.x * 0.42, c.y - s.y * 0.18, c.z + rz2 * 0.7); torso.add(bottle);
      const holster = mark(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.05), leather));
      holster.position.set(c.x - s.x * 0.44, c.y - s.y * 0.26, c.z + rz2 * 0.6); torso.add(holster);
      const tags = mark(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.006), metal));
      tags.position.set(c.x, c.y + s.y * 0.28, c.z + rz2 + 0.006); torso.add(tags);
    }
    for (const arm of arms) {
      const b = new THREE.Box3().setFromObject(arm); const s = b.getSize(new THREE.Vector3()); const c = b.getCenter(new THREE.Vector3());
      const y = b.min.y + s.y * 0.62 - arm.position.y;
      const patch = mark(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.045, 0.006), accM));
      patch.position.set(c.x - arm.position.x, y, c.z - arm.position.z + Math.max(s.z, 0.08) * 0.5); arm.add(patch);
    }
    if (head) {
      const b = new THREE.Box3().setFromObject(head); const s = b.getSize(new THREE.Vector3()); const c = b.getCenter(new THREE.Vector3());
      const strapH = mark(new THREE.Mesh(new THREE.BoxGeometry(0.03, s.y * 0.95, 0.018), strap));
      strapH.position.set(c.x - head.position.x + s.x * 0.42, c.y - head.position.y, c.z - head.position.z); head.add(strapH);
    }
    if (head && gender !== 'tactical') {
      const b = new THREE.Box3().setFromObject(head); const s = b.getSize(new THREE.Vector3()); const c = b.getCenter(new THREE.Vector3());
      const band = mark(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.035, 20, 1, true), cloth(R() > 0.5 ? '#c42b2b' : '#e9e9e4', 0.9))); band.material.side = THREE.DoubleSide;
      band.scale.set(s.x / 2 * 1.04, 1, s.z / 2 * 1.04); band.position.set(c.x - head.position.x, b.min.y + s.y * 0.72 - head.position.y, c.z - head.position.z); head.add(band);
    }
  } catch (e) { console.warn('decorateSurvivor', e); }
}
