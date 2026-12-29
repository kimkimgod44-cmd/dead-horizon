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
  return group;
}
