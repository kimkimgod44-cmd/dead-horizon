import * as THREE from 'three';

const PALETTES = {
  Pistola: { base: '#5f6b68', dark: '#252d2b', light: '#a9b8ae', accent: '#ffb340' },
  Subfusil: { base: '#2f6660', dark: '#152e2c', light: '#74b5a8', accent: '#54e0c0' },
  Fusil: { base: '#556b3d', dark: '#24301b', light: '#a3bd72', accent: '#c8ff45' },
  Escopeta: { base: '#70452d', dark: '#301b12', light: '#b98255', accent: '#ff8a3d' },
  Francotirador: { base: '#414a6e', dark: '#1a1d31', light: '#8e9bd0', accent: '#7ee3ff' },
  Ametralladora: { base: '#6e3030', dark: '#2d1111', light: '#c0685d', accent: '#ff4b3e' }
};

const texCache = new Map();

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < String(s).length; i++) { h ^= String(s).charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function pixelTexture(weapon) {
  const cls = weapon.class || 'Fusil';
  const key = weapon.id || cls;
  if (texCache.has(key)) return texCache.get(key);
  const p = PALETTES[cls] || PALETTES.Fusil;
  const c = document.createElement('canvas'); c.width = 16; c.height = 16;
  const g = c.getContext('2d');
  const rnd = mulberry32(hash(key));
  g.fillStyle = p.base; g.fillRect(0, 0, 16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = rnd();
      if (r > 0.87) g.fillStyle = p.light;
      else if (r < 0.16) g.fillStyle = p.dark;
      else continue;
      g.fillRect(x, y, 1, 1);
    }
  }
  // Placas y remaches en una cuadrícula chunky
  g.fillStyle = p.dark;
  for (let x = 2; x < 15; x += 5) g.fillRect(x, 0, 1, 16);
  for (let y = 3; y < 15; y += 6) g.fillRect(0, y, 16, 1);
  g.fillStyle = p.accent;
  g.fillRect(3, 4, 2, 2); g.fillRect(11, 10, 2, 2);
  g.fillStyle = p.light; g.fillRect(4, 4, 1, 1); g.fillRect(12, 10, 1, 1);

  const tx = new THREE.CanvasTexture(c);
  tx.magFilter = THREE.NearestFilter;
  tx.minFilter = THREE.NearestFilter;
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.repeat.set(1.6, 1.6);
  if ('colorSpace' in tx) tx.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, tx);
  return tx;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function pixelMaterial(weapon, tint = null) {
  const p = PALETTES[weapon.class] || PALETTES.Fusil;
  return new THREE.MeshStandardMaterial({
    map: pixelTexture(weapon),
    color: tint || '#ffffff',
    roughness: 0.62,
    metalness: 0.22,
    flatShading: true
  });
}

export function pixelizeWeapon(model, weapon) {
  if (!model) return;
  const map = pixelTexture(weapon);
  model.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map((m) => {
      if (!m) return m;
      const c = m.clone();
      c.map = map;
      c.color = new THREE.Color('#ffffff');
      c.roughness = 0.66;
      c.metalness = 0.22;
      c.flatShading = true;
      c.needsUpdate = true;
      return c;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
}

export function pixelizeGroup(group, kind) {
  if (!group) return;
  const weapon = { id: kind, class: kind };
  pixelizeWeapon(group, weapon);
}


// Piezas 3D que hacen que cada clase tenga una silueta claramente distinta.
export function buildClassKit(weapon, box) {
  const cls = weapon.class || 'Fusil';
  const p = PALETTES[cls] || PALETTES.Fusil;
  const dark = new THREE.MeshStandardMaterial({ color: p.dark, roughness: 0.6, metalness: 0.35, flatShading: true });
  const light = new THREE.MeshStandardMaterial({ color: p.light, roughness: 0.55, metalness: 0.3, flatShading: true });
  const acc = new THREE.MeshStandardMaterial({ color: p.accent, roughness: 0.45, metalness: 0.25, emissive: p.accent, emissiveIntensity: 0.06, flatShading: true });
  const group = new THREE.Group(); group.name = 'pixelClassKit';
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const L = Math.max(0.18, size.z), H = Math.max(0.05, size.y), W = Math.max(0.05, size.x);
  const add = (g, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = false; o.receiveShadow = false; group.add(o); return o; };
  const boxAt = (w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);

  if (cls === 'Pistola') {
    boxAt(W * 0.72, H * 0.22, L * 0.34, light, c.x, box.max.y + H * 0.08, c.z + L * 0.18);
    boxAt(W * 0.42, H * 0.34, L * 0.1, dark, c.x, c.y - H * 0.15, c.z - L * 0.3);
    boxAt(W * 0.18, H * 0.12, L * 0.08, acc, c.x, box.max.y + H * 0.16, c.z + L * 0.3);
  } else if (cls === 'Subfusil') {
    boxAt(W * 0.75, H * 0.22, L * 0.22, dark, c.x, box.max.y + H * 0.09, c.z + L * 0.08);
    boxAt(W * 0.48, H * 0.46, L * 0.1, dark, c.x, c.y - H * 0.30, c.z + L * 0.12);
    boxAt(W * 0.52, H * 0.18, L * 0.26, light, c.x, c.y + H * 0.04, c.z - L * 0.36);
    boxAt(W * 0.22, H * 0.12, L * 0.05, acc, c.x, c.y + H * 0.05, c.z - L * 0.52);
  } else if (cls === 'Fusil') {
    boxAt(W * 0.7, H * 0.22, L * 0.3, dark, c.x, box.max.y + H * 0.08, c.z + L * 0.14);
    boxAt(W * 0.58, H * 0.32, L * 0.26, light, c.x, c.y - H * 0.18, c.z - L * 0.03);
    boxAt(W * 0.44, H * 0.38, L * 0.1, dark, c.x, c.y - H * 0.38, c.z + L * 0.12);
    boxAt(W * 0.36, H * 0.25, L * 0.30, dark, c.x, c.y + H * 0.03, c.z - L * 0.42);
    boxAt(W * 0.12, H * 0.11, L * 0.13, acc, c.x, c.y + H * 0.03, c.z + L * 0.42);
  } else if (cls === 'Escopeta') {
    add(new THREE.CylinderGeometry(W * 0.24, W * 0.24, L * 0.52, 8), light, c.x - W * 0.2, c.y + H * 0.14, c.z + L * 0.27).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(W * 0.24, W * 0.24, L * 0.52, 8), dark, c.x + W * 0.2, c.y + H * 0.14, c.z + L * 0.27).rotation.x = Math.PI / 2;
    boxAt(W * 0.9, H * 0.24, L * 0.32, dark, c.x, c.y - H * 0.16, c.z + L * 0.28);
    boxAt(W * 0.65, H * 0.32, L * 0.26, light, c.x, c.y + H * 0.02, c.z - L * 0.38);
  } else if (cls === 'Francotirador') {
    add(new THREE.CylinderGeometry(W * 0.15, W * 0.15, L * 0.5, 10), dark, c.x, c.y + H * 0.28, c.z + L * 0.2).rotation.x = Math.PI / 2;
    boxAt(W * 0.94, H * 0.18, L * 0.2, light, c.x, box.max.y + H * 0.12, c.z + L * 0.02);
    boxAt(W * 0.3, H * 0.3, L * 0.3, dark, c.x, c.y - H * 0.25, c.z - L * 0.42);
    add(new THREE.CylinderGeometry(W * 0.12, W * 0.12, L * 0.42, 8), acc, c.x, c.y + H * 0.15, c.z + L * 0.58).rotation.x = Math.PI / 2;
  } else if (cls === 'Ametralladora') {
    add(new THREE.CylinderGeometry(W * 0.2, W * 0.2, L * 0.48, 10), light, c.x, c.y + H * 0.16, c.z + L * 0.3).rotation.x = Math.PI / 2;
    boxAt(W * 1.15, H * 0.44, L * 0.24, dark, c.x, c.y - H * 0.36, c.z + L * 0.12);
    boxAt(W * 0.25, H * 0.12, L * 0.3, acc, c.x, box.max.y + H * 0.13, c.z + L * 0.13);
    boxAt(W * 0.10, H * 0.42, L * 0.28, light, c.x, c.y + H * 0.02, c.z - L * 0.48);
  }

  // ===== Detalle realista + piezas móviles (corredera, bomba, cerrojo,
  // cargador, cinta, palanca y casquillo) que anima el jugador =====
  const steel = new THREE.MeshStandardMaterial({ color: '#2b2f31', roughness: 0.38, metalness: 0.85, flatShading: true });
  const wornSteel = new THREE.MeshStandardMaterial({ color: '#6d7276', roughness: 0.42, metalness: 0.9, flatShading: true });
  const polymer = new THREE.MeshStandardMaterial({ color: '#1e2122', roughness: 0.85, metalness: 0.05, flatShading: true });
  const wood = new THREE.MeshStandardMaterial({ color: '#6e4a2f', roughness: 0.8, metalness: 0.0, flatShading: true });
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.35, metalness: 0.9, flatShading: true });
  const parts = {};
  const part = (name, geo, m, x, y, z) => { const o = add(geo, m, x, y, z); o.name = name; o.userData.base = o.position.clone(); parts[name] = o; return o; };
  const topY = box.max.y, botY = box.min.y;
  // Riel superior con ranuras, alza y punto de mira (escopeta: solo punto)
  if (cls !== 'Escopeta') {
    for (let i = 0; i < 7; i++) boxAt(W * 0.5, H * 0.05, L * 0.018, steel, c.x, topY + H * 0.03, box.min.z + L * (0.3 + i * 0.07));
    boxAt(W * 0.34, H * 0.16, L * 0.03, steel, c.x, topY + H * 0.1, box.min.z + L * 0.24); // alza
  }
  boxAt(W * 0.1, H * 0.2, L * 0.016, steel, c.x, topY + H * 0.12, box.max.z - L * 0.05); // punto de mira
  boxAt(W * 0.05, H * 0.06, L * 0.01, brass, c.x, topY + H * 0.23, box.max.z - L * 0.05);
  // Puerto de expulsión, selector de fuego, pasadores y tornillos
  boxAt(0.004, H * 0.16, L * 0.12, polymer, c.x + W / 2 + 0.002, c.y + H * 0.18, box.min.z + L * 0.38);
  const selector = boxAt(0.006, H * 0.05, L * 0.07, wornSteel, c.x - W / 2 - 0.003, c.y + H * 0.05, box.min.z + L * 0.3);
  selector.rotation.x = cls === 'Pistola' ? 0 : -0.5;
  for (const zz of [0.3, 0.52]) for (const sx of [-1, 1])
    add(new THREE.CylinderGeometry(H * 0.035, H * 0.035, 0.006, 8), wornSteel, c.x + sx * (W / 2 + 0.002), c.y + H * 0.02, box.min.z + L * zz).rotation.z = Math.PI / 2;
  // Guardamonte y gatillo
  add(new THREE.TorusGeometry(H * 0.16, H * 0.028, 6, 14, Math.PI), steel, c.x, botY + H * 0.3, box.min.z + L * 0.34).rotation.x = Math.PI;
  boxAt(W * 0.12, H * 0.2, L * 0.014, steel, c.x, botY + H * 0.26, box.min.z + L * 0.35);
  // Empuñadura estriada
  for (let i = 0; i < 4; i++) boxAt(W * 0.62, H * 0.035, L * 0.05, polymer, c.x, botY + H * (0.05 + i * 0.09), box.min.z + L * 0.26);
  // Freno de boca con ranuras (no en pistola)
  if (cls !== 'Pistola') {
    add(new THREE.CylinderGeometry(W * 0.2, W * 0.2, L * 0.07, 10), steel, c.x, c.y + H * 0.14, box.max.z + L * 0.02).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) boxAt(W * 0.46, H * 0.05, L * 0.012, polymer, c.x, c.y + H * 0.14, box.max.z + L * (0.005 + i * 0.02));
  }
  // Cantonera y correa en armas largas
  if (cls !== 'Pistola') {
    boxAt(W * 0.7, H * 0.55, L * 0.025, polymer, c.x, c.y - H * 0.02, box.min.z - L * 0.01);
    const sling = add(new THREE.TorusGeometry(L * 0.34, H * 0.03, 5, 20, Math.PI), polymer, c.x - W * 0.4, c.y - H * 0.1, c.z);
    sling.rotation.set(0, Math.PI / 2, Math.PI);
  }
  // Piezas móviles según clase
  if (cls === 'Pistola' || cls === 'Subfusil') {
    part('slide', new THREE.BoxGeometry(W * 0.78, H * 0.2, L * 0.52), steel, c.x, topY + H * 0.02, c.z + L * 0.14);
    for (let i = 0; i < 5; i++) boxAt(W * 0.84, H * 0.1, L * 0.014, polymer, c.x, topY + H * 0.02, box.min.z + L * (0.16 + i * 0.03));
  }
  if (cls === 'Escopeta') {
    const pump = part('pump', new THREE.BoxGeometry(W * 0.95, H * 0.3, L * 0.3), wood, c.x, c.y - H * 0.12, c.z + L * 0.3);
    for (let i = 0; i < 5; i++) { const rib = boxAt(W * 1.0, H * 0.32, L * 0.018, polymer, 0, 0, -L * 0.12 + i * L * 0.06); pump.add(rib); rib.position.set(0, 0, -L * 0.12 + i * L * 0.06); }
    boxAt(W * 0.8, H * 0.1, L * 0.34, wood, c.x, c.y + H * 0.02, c.z - L * 0.34); // culata madera
  }
  if (cls === 'Francotirador') {
    const bolt = part('bolt', new THREE.CylinderGeometry(H * 0.07, H * 0.07, L * 0.16, 8), wornSteel, c.x + W * 0.42, c.y + H * 0.2, box.min.z + L * 0.42);
    bolt.rotation.x = Math.PI / 2;
    const knob = add(new THREE.SphereGeometry(H * 0.11, 8, 6), polymer, W * 0.16, -H * 0.1, -L * 0.08); bolt.add(knob); knob.position.set(W * 0.16, -H * 0.1, -L * 0.08);
    // Bípode plegable
    for (const sx of [-1, 1]) { const leg = boxAt(W * 0.09, H * 0.85, L * 0.03, steel, c.x + sx * W * 0.3, botY - H * 0.32, c.z + L * 0.34); leg.rotation.z = sx * 0.22; }
  }
  if (cls === 'Fusil' || cls === 'Subfusil' || cls === 'Francotirador') {
    part('charge', new THREE.BoxGeometry(W * 0.5, H * 0.09, L * 0.05), wornSteel, c.x, topY + H * 0.06, box.min.z + L * 0.2);
  }
  if (cls !== 'Escopeta') {
    const magLen = cls === 'Ametralladora' ? 0.3 : 0.42;
    const mag = part('magazine', new THREE.BoxGeometry(W * 0.55, H * magLen, L * 0.09), steel, c.x, botY - H * magLen * 0.32, box.min.z + L * (cls === 'Pistola' ? 0.26 : 0.46));
    mag.rotation.x = cls === 'Pistola' ? 0.12 : 0.22;
    for (let i = 0; i < 3; i++) { const rib = boxAt(W * 0.6, H * 0.04, L * 0.1, polymer, 0, 0, 0); mag.add(rib); rib.position.set(0, -H * magLen * 0.3 + i * H * magLen * 0.3, 0); }
  }
  if (cls === 'Ametralladora') {
    const belt = part('belt', new THREE.BoxGeometry(W * 0.7, H * 0.14, L * 0.3), brass, c.x - W * 0.55, c.y + H * 0.22, c.z + L * 0.05);
    for (let i = 0; i < 6; i++) { const link = boxAt(W * 0.74, H * 0.16, L * 0.02, steel, 0, 0, 0); belt.add(link); link.position.set(0, 0, -L * 0.13 + i * L * 0.05); }
    boxAt(W * 0.16, H * 0.1, L * 0.34, steel, c.x, topY + H * 0.16, c.z + L * 0.05); // asa de transporte
  }
  if (cls === 'Fusil' || cls === 'Subfusil') {
    // Guardamanos ventilado
    for (let i = 0; i < 5; i++) boxAt(W * 0.86, H * 0.06, L * 0.03, polymer, c.x, c.y + H * 0.02, c.z + L * (0.18 + i * 0.07));
  }
  // Casquillo expulsado (oculto hasta disparar)
  const shell = part('shell', new THREE.CylinderGeometry(H * 0.045, H * 0.045, H * 0.16, 8), brass, c.x + W * 0.6, c.y + H * 0.24, box.min.z + L * 0.4);
  shell.visible = false;
  group.userData.parts = parts;
  group.userData.box = { L, H, W };
  return group;
}
