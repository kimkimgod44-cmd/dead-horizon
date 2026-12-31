import * as THREE from 'three';
import { rotatedAabbExtents } from './collider-aabb.mjs';
import { CONFIG } from './config.js';
import { buildLandmarks } from './landmarks.js';
import { applyWind, noiseCanvases, shoreFoamData, WIND, WIND_K } from './wind.js';
import { terrainH, activeMap, mapUrban, isWaterAt, SEA_LEVEL, zoneNameAt, mapInfo, reliefMask } from './terrain.js';
const IMG_MAP = activeMap() !== 'original';
const COSTA = activeMap() === 'costa-ceniza'; // mejoras solo web de prueba; la principal no cambia
let costaPlaces = null;

const CHUNK_SIZE = 160;
const CHUNK_GRID = 12;
const WORLD_HALF = CHUNK_SIZE * CHUNK_GRID / 2;
const VIEW_RADIUS = 3;
const textureCache = new Map();
const materialCache = new Map();
const LANDMARK_ZONES = [
  { x: 480, z: -520, r: 250 },
  { x: -520, z: 520, r: 190 }
];

function mulberry32(seed) {
  return function () {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function hash2(x, z) {
  return Math.abs(((x * 73856093) ^ (z * 19349663)) >>> 0);
}

function canvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function getDirtTexture() {
  if (!textureCache.has('dirt')) {
    const tex = new THREE.TextureLoader().load('assets/textures/ground-polyhaven.webp');
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(220, 220);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    textureCache.set('dirt', tex);
  }
  return textureCache.get('dirt');
}

function getWaterTexture() {
  if (getWaterTexture.cache) return getWaterTexture.cache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9fb7bd';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 14 + Math.random() * 46;
    const grad = ctx.createLinearGradient(x, y, x + len, y + len * 0.2);
    const light = Math.random() < 0.5;
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, light ? 'rgba(235,250,255,0.55)' : 'rgba(40,80,95,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.2 + Math.random() * 2.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y + (Math.random() - 0.5) * 10, x + len, y + len * 0.2);
    ctx.stroke();
    // repetir en bordes para que el patrón sea continuo
    ctx.save();
    ctx.translate(x > size / 2 ? -size : size, 0);
    ctx.stroke();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  getWaterTexture.cache = tex;
  return tex;
}

function getAsphaltTexture() {
  if (!textureCache.has('asphalt')) {
    // Textura real Poly Haven (CC0), optimizada a 512px WebP
    const tex = new THREE.TextureLoader().load('assets/textures/asphalt-polyhaven.webp');
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 16);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    textureCache.set('asphalt', tex);
  }
  return textureCache.get('asphalt');
}

function getWindowTexture(tone) {
  const key = 'windows-' + tone;
  if (!textureCache.has(key)) {
    textureCache.set(key, canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = tone;
      ctx.fillRect(0, 0, s, s);
      for (let y = 16; y < s - 10; y += 30) {
        for (let x = 14; x < s - 10; x += 26) {
          const litWindow = Math.random() > 0.84;
          ctx.fillStyle = litWindow ? '#e7c56e' : '#111817';
          ctx.globalAlpha = litWindow ? 0.58 : 0.82;
          ctx.fillRect(x, y, 13, 17);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = 'rgba(10,12,11,.8)';
          ctx.strokeRect(x, y, 13, 17);
        }
      }
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = `rgba(10,12,10,${0.08 + Math.random() * 0.16})`;
        ctx.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 22, 18 + Math.random() * 70);
      }
    }, 1, 2));
  }
  return textureCache.get(key);
}

function getMaterial(key, factory) {
  if (!materialCache.has(key)) materialCache.set(key, factory());
  return materialCache.get(key);
}

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const ROOF_BOX = new THREE.BoxGeometry(1, 1, 1);
const TRUNK_GEO = new THREE.CylinderGeometry(0.2, 0.32, 4.2, 6);
// Copa de pino en tres pisos irregulares, con color más oscuro abajo y más claro en la punta
const CROWN_GEO = (() => {
  const layers = [[2.7, 2.7, -1.45], [2.1, 2.5, -0.15], [1.45, 2.3, 1.15]];   // radio, alto, centro en y
  const pos = [], col = [];
  const hash = (x, y, z) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return v - Math.floor(v); };
  for (const [r, h, cy] of layers) {
    const g = new THREE.ConeGeometry(r, h, 9, 2).toNonIndexed();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 0.82 + hash(Math.round(x * 20), Math.round(y * 20), Math.round(z * 20)) * 0.38;
      if (y > -h / 2 + 0.01) { x *= k; z *= k; }
      y += cy;
      pos.push(x, y, z);
      const t = Math.max(0, Math.min(1, (y + 2.75) / 5.5));
      const sh = 0.55 + t * 0.6;
      col.push(sh, sh * 1.02, sh * 0.92);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
})();


// ---------------------------------------------------------------- fachadas realistas
const FACADE_MATS = new Set();
const BAY_W = 3.6, FLOOR_H = 3.2, TILE_BAYS = 4, TILE_FLOORS = 4;

function worldDetail() {
  try { const d = JSON.parse(localStorage.getItem('cloneXit.worldGen') || '{}').detail; return Number.isFinite(d) ? d : 6; } catch (e) { return 6; }
}

function shade(hex, k) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return '#' + c.getHexString();
}

function makeFacadeTextures(tone) {
  const cw = 128, ch = 128;
  const W = cw * TILE_BAYS, H = ch * TILE_FLOORS;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const cMap = mk(), cEmi = mk(), cBump = mk();
  const g = cMap.getContext('2d'), e = cEmi.getContext('2d'), b = cBump.getContext('2d');
  g.fillStyle = shade(tone, 1.45); g.fillRect(0, 0, W, H);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  // grano del hormigón
  for (let i = 0; i < 3200; i++) {
    const v = Math.random() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${0.03 + Math.random() * 0.05})`;
    g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 3, 2 + Math.random() * 3);
    const bv = 90 + Math.random() * 80;
    b.fillStyle = `rgba(${bv},${bv},${bv},0.5)`;
    b.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
  for (let f = 0; f < TILE_FLOORS; f++) {
    for (let k = 0; k < TILE_BAYS; k++) {
      const x0 = k * cw, y0 = f * ch;
      // pilastra entre ventanas y losa entre pisos
      g.fillStyle = shade(tone, 1.6); g.fillRect(x0, y0, 10, ch);
      g.fillStyle = shade(tone, 1.25); g.fillRect(x0, y0 + ch - 14, cw, 14);
      b.fillStyle = '#b0b0b0'; b.fillRect(x0, y0 + ch - 14, cw, 6);
      // vano de la ventana
      const wx = x0 + 26, wy = y0 + 22, ww = 76, wh = 70;
      g.fillStyle = shade(tone, 0.55); g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      b.fillStyle = '#303030'; b.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      const r = Math.random();
      const lit = r > 0.86, broken = r < 0.12;
      let glass = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
      if (lit) { glass.addColorStop(0, '#ffd58a'); glass.addColorStop(1, '#e0a35a'); }
      else { glass.addColorStop(0, '#2a3a42'); glass.addColorStop(0.5, '#0f171b'); glass.addColorStop(1, '#1d2a30'); }
      g.fillStyle = glass; g.fillRect(wx, wy, ww, wh);
      if (lit) { e.fillStyle = '#ffcf80'; e.fillRect(wx, wy, ww, wh); }
      // cortina o persiana a medias en algunas ventanas
      if (!lit && Math.random() < 0.25) { g.fillStyle = 'rgba(120,100,80,0.65)'; g.fillRect(wx, wy, ww, wh * (0.3 + Math.random() * 0.4)); }
      // reflejo diagonal
      if (!lit) { g.fillStyle = 'rgba(190,220,230,0.10)'; g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx + ww * 0.55, wy); g.lineTo(wx + ww * 0.75, wy); g.lineTo(wx + ww * 0.2, wy + wh); g.fill(); }
      // cristal roto
      if (broken) {
        g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 1.5; g.beginPath();
        g.moveTo(wx + ww * 0.5, wy + wh * 0.4); g.lineTo(wx + 4, wy + 6); g.moveTo(wx + ww * 0.5, wy + wh * 0.4); g.lineTo(wx + ww - 6, wy + 10);
        g.moveTo(wx + ww * 0.5, wy + wh * 0.4); g.lineTo(wx + ww * 0.3, wy + wh - 4); g.stroke();
        g.fillStyle = '#05080a'; g.fillRect(wx + ww * 0.55, wy + wh * 0.5, ww * 0.4, wh * 0.45);
      }
      // marco, travesaño central y alféizar
      g.strokeStyle = shade(tone, 0.4); g.lineWidth = 3; g.strokeRect(wx, wy, ww, wh);
      g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.moveTo(wx, wy + wh * 0.5); g.lineTo(wx + ww, wy + wh * 0.5); g.stroke();
      g.fillStyle = shade(tone, 1.9); g.fillRect(wx - 7, wy + wh + 5, ww + 14, 6);
      b.fillStyle = '#d0d0d0'; b.fillRect(wx - 7, wy + wh + 5, ww + 14, 6);
      // mancha de humedad bajo el alféizar
      const st = g.createLinearGradient(0, wy + wh + 11, 0, wy + wh + 11 + 30);
      st.addColorStop(0, 'rgba(10,12,10,0.28)'); st.addColorStop(1, 'rgba(10,12,10,0)');
      g.fillStyle = st; g.fillRect(wx, wy + wh + 11, ww, 30);
    }
  }
  // suciedad general: vetas verticales
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * W, y = Math.random() * H, len = 40 + Math.random() * 160;
    const gr = g.createLinearGradient(0, y, 0, y + len);
    gr.addColorStop(0, 'rgba(8,10,8,0.18)'); gr.addColorStop(1, 'rgba(8,10,8,0)');
    g.fillStyle = gr; g.fillRect(x, y, 3 + Math.random() * 10, len);
  }
  const wrap = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return { map: wrap(cMap, true), emissiveMap: wrap(cEmi, true), bumpMap: wrap(cBump, false) };
}

function getFacadeMaterial(tone) {
  return getMaterial('facade-' + tone, () => {
    const t = makeFacadeTextures(tone);
    const concrete = new THREE.TextureLoader().load('assets/textures/concrete-polyhaven.webp');
    concrete.wrapS = concrete.wrapT = THREE.RepeatWrapping;
    concrete.repeat.set(2, 3);
    const m = new THREE.MeshStandardMaterial({
      map: t.map, emissiveMap: t.emissiveMap, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.05,
      bumpMap: concrete, bumpScale: 0.6, roughness: 0.82, metalness: 0.04
    });
    FACADE_MATS.add(m);
    return m;
  });
}

// Las ventanas encendidas solo brillan de noche
export function setWindowGlow(k) {
  for (const m of FACADE_MATS) m.emissiveIntensity = k;
}

// Caja con UV proporcionales a su tamaño real: las ventanas no se estiran
function facadeGeometry(w, h, d) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const uv = geo.attributes.uv;
  const tw = BAY_W * TILE_BAYS, th = FLOOR_H * TILE_FLOORS;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, uv.getX(idx) * faces[f][0] / tw, uv.getY(idx) * faces[f][1] / th);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function makeBuilding(x, z, w, d, h, tone, lowDetail = false) {
  const lod = new THREE.LOD();
  lod.position.set(x, COSTA ? terrainH(x, z) : 0, z);
  const detailed = new THREE.Group();

  const wallMat = getFacadeMaterial(tone);
  const bodyGeo = facadeGeometry(w, h, d);
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.scale.set(w, h, d);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  detailed.add(body);
  if (COSTA) {
    const skirt = new THREE.Mesh(UNIT_BOX, getMaterial('foundation', () => new THREE.MeshStandardMaterial({ color: '#5c6159', roughness: 0.96 })));
    skirt.scale.set(w + 0.4, 7, d + 0.4); skirt.position.y = -3.45; detailed.add(skirt);
  }

  const roofMat = getMaterial('roof', () => new THREE.MeshStandardMaterial({ color: '#1b211f', roughness: 0.95 }));
  const roof = new THREE.Mesh(ROOF_BOX, roofMat);
  roof.scale.set(w + 0.5, 0.35, d + 0.5);
  roof.position.y = h + 0.14;
  roof.castShadow = true;
  detailed.add(roof);

  // Detalles arquitectónicos (se omiten con el detalle de edificios en 0 o 1)
  const dlevel = worldDetail();
  if (dlevel >= 2) {
    const trimMat = getMaterial('trim-' + tone, () => new THREE.MeshStandardMaterial({ color: shade(tone, 1.7), roughness: 0.95 }));
    const plMat = getMaterial('plinth-' + tone, () => new THREE.MeshStandardMaterial({ color: shade(tone, 0.55), roughness: 1 }));
    const plinth = new THREE.Mesh(UNIT_BOX, plMat); plinth.scale.set(w + 0.3, 1.1, d + 0.3); plinth.position.y = 0.55; detailed.add(plinth);
    const cornice = new THREE.Mesh(UNIT_BOX, trimMat); cornice.scale.set(w + 0.8, 0.55, d + 0.8); cornice.position.y = h - 0.1; detailed.add(cornice);
    // parapeto del techo
    const par = (sx, sz, px, pz) => { const m = new THREE.Mesh(UNIT_BOX, trimMat); m.scale.set(sx, 0.8, sz); m.position.set(px, h + 0.55, pz); detailed.add(m); };
    par(w + 0.8, 0.3, 0, d / 2 + 0.25); par(w + 0.8, 0.3, 0, -d / 2 - 0.25); par(0.3, d + 0.8, w / 2 + 0.25, 0); par(0.3, d + 0.8, -w / 2 - 0.25, 0);
  }
  if (dlevel >= 4) {
    // tanque de agua en algunas azoteas
    if (mulberry32(Math.floor(x * 7 + z * 3))() > 0.55) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.2, 8), getMaterial('tank', () => new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.85, metalness: 0.2 })));
      tank.position.set(w * 0.22, h + 2.2, d * 0.18); tank.castShadow = true; detailed.add(tank);
      const legs = new THREE.Mesh(UNIT_BOX, getMaterial('tanklegs', () => new THREE.MeshStandardMaterial({ color: '#3a3d38', roughness: 0.9 })));
      legs.scale.set(2.2, 1.1, 2.2); legs.position.set(w * 0.22, h + 0.95, d * 0.18); detailed.add(legs);
    }
  }
  const detailRand = mulberry32(Math.floor(x * 13 + z * 7));
  if (detailRand() > 0.5) {
    const ac = new THREE.Mesh(UNIT_BOX, getMaterial('ac', () => new THREE.MeshStandardMaterial({ color: '#555c54', roughness: 0.7, metalness: 0.4 })));
    ac.scale.set(2.4, 1.3, 1.8);
    ac.position.set(w * 0.16, h + 0.95, -d * 0.12);
    ac.castShadow = true;
    detailed.add(ac);
  }
  if (detailRand() > 0.62) {
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 6, 5),
      getMaterial('metal', () => new THREE.MeshStandardMaterial({ color: '#6c746b', metalness: 0.8, roughness: 0.4 }))
    );
    antenna.position.set(-w * 0.24, h + 3, 0);
    detailed.add(antenna);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 6, 6),
      getMaterial('beacon', () => new THREE.MeshBasicMaterial({ color: '#ff3b2e' }))
    );
    beacon.position.set(-w * 0.24, h + 6, 0);
    detailed.add(beacon);
  }

  lod.addLevel(detailed, 0);
  const low = new THREE.Mesh(bodyGeo, wallMat);
  low.scale.set(w, h, d);
  low.position.y = h / 2;
  lod.addLevel(low, 155);
  return lod;
}

function makeFactory(x, z, w, d, h, rng) {
  const group = new THREE.Group();
  group.position.set(x, COSTA ? terrainH(x, z) : 0, z);
  const wallMat = getMaterial('factory-wall', () => new THREE.MeshStandardMaterial({ color: '#5a5c50', roughness: 0.88, metalness: 0.08 }));
  const roofMat = getMaterial('factory-roof', () => new THREE.MeshStandardMaterial({ color: '#343934', roughness: 0.9, metalness: 0.2 }));
  const body = new THREE.Mesh(UNIT_BOX, wallMat);
  body.scale.set(w, h, d);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  const roof = new THREE.Mesh(UNIT_BOX, roofMat);
  roof.scale.set(w + 1, 0.5, d + 1);
  roof.position.y = h + 0.2;
  group.add(roof);
  for (let i = 0; i < 2; i++) {
    const chimney = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.35, 12, 10),
      getMaterial('chimney', () => new THREE.MeshStandardMaterial({ color: '#4a4a42', roughness: 0.95 }))
    );
    chimney.position.set((i === 0 ? -1 : 1) * w * 0.27, h + 6, -d * 0.1);
    chimney.castShadow = true;
    group.add(chimney);
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.06, 1.1, 10),
      getMaterial('stripe', () => new THREE.MeshStandardMaterial({ color: '#b78a35', roughness: 0.7 }))
    );
    stripe.position.set(chimney.position.x, h + 9.7, chimney.position.z);
    group.add(stripe);
  }
  return group;
}

function makeTreeInstances(rng, count, chunkGroup, center, onTree, avoid) {
  const trunkMat = getMaterial('trunk', () => new THREE.MeshStandardMaterial({ color: '#3c2d20', roughness: 1 }));
  const crownMat = getMaterial('crown', () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, vertexColors: true }));
  const trunks = new THREE.InstancedMesh(TRUNK_GEO, trunkMat, count);
  const crowns = new THREE.InstancedMesh(CROWN_GEO, crownMat, count);
  trunks.castShadow = true;
  crowns.castShadow = true;
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let placed = 0;
  for (let i = 0; i < count; i++) {
    const scale = 0.8 + rng() * 1.3;
    let px = 0;
    let pz = 0;
    let ok = false;
    for (let tries = 0; tries < 6 && !ok; tries++) {
      px = (rng() - 0.5) * (CHUNK_SIZE - 30);
      pz = (rng() - 0.5) * (CHUNK_SIZE - 30);
      ok = Math.hypot(center.x + px, center.z + pz - 16) > 32 && !(avoid && avoid(center.x + px, center.z + pz));
    }
    if (!ok) continue;
    const ty = terrainH(center.x + px, center.z + pz);
    dummy.position.set(px, ty + 2.1 * scale, pz);
    dummy.rotation.set(0, rng() * Math.PI, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    dummy.position.set(px, ty + 5.1 * scale, pz);
    dummy.updateMatrix();
    crowns.setMatrixAt(placed, dummy.matrix);
    tint.setHSL(0.21 + rng() * 0.07, 0.24 + rng() * 0.12, 0.30 + rng() * 0.10);
    crowns.setColorAt(placed, tint);
    if (onTree) onTree(center.x + px, center.z + pz, scale);
    placed++;
  }
  trunks.count = placed;
  crowns.count = placed;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  chunkGroup.add(trunks, crowns);
  return placed;
}

function makeDebrisInstances(rng, count, center) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = getMaterial('debris', () => new THREE.MeshStandardMaterial({ color: '#54544b', roughness: 1 }));
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const dx = (rng() - 0.5) * CHUNK_SIZE, dz = (rng() - 0.5) * CHUNK_SIZE;
    dummy.position.set(dx, (center ? terrainH(center.x + dx, center.z + dz) : 0) + 0.06 + rng() * 0.08, dz);
    dummy.rotation.set(rng() * 0.6, rng() * Math.PI, rng() * 0.4);
    dummy.scale.set(0.2 + rng() * 1.2, 0.08 + rng() * 0.25, 0.2 + rng() * 1.1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  return mesh;
}

function makeWreckCar(rng) {
  const group = new THREE.Group();
  const colors = ['#4f5b52', '#6b392f', '#3f4d51', '#6d6040', '#2f3632'];
  const paint = getMaterial('car-' + colors[Math.floor(rng() * colors.length)], () => new THREE.MeshStandardMaterial({ color: colors[Math.floor(rng() * colors.length)], roughness: 0.55, metalness: 0.55 }));
  const glass = getMaterial('car-glass', () => new THREE.MeshStandardMaterial({ color: '#28343a', roughness: 0.15, metalness: 0.75 }));
  const dark = getMaterial('tire', () => new THREE.MeshStandardMaterial({ color: '#111312', roughness: 0.9 }));
  const body = new THREE.Mesh(UNIT_BOX, paint);
  body.scale.set(2.1, 0.62, 4.3);
  body.position.y = 0.62;
  body.castShadow = true;
  group.add(body);
  const cabin = new THREE.Mesh(UNIT_BOX, glass);
  cabin.scale.set(1.75, 0.65, 2.05);
  cabin.position.set(0, 1.2, -0.12);
  cabin.castShadow = true;
  group.add(cabin);
  for (const [wx, wz] of [[-1.05, 1.35], [1.05, 1.35], [-1.05, -1.35], [1.05, -1.35]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.27, 10), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.35, wz);
    group.add(wheel);
  }
  group.rotation.z = (rng() - 0.5) * 0.07;
  return group;
}

function makeStreetLight(rng) {
  const group = new THREE.Group();
  const metal = getMaterial('street-metal', () => new THREE.MeshStandardMaterial({ color: '#303936', roughness: 0.5, metalness: 0.75 }));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 6.7, 6), metal);
  pole.position.y = 3.35;
  group.add(pole);
  const arm = new THREE.Mesh(UNIT_BOX, metal);
  arm.scale.set(1.5, 0.1, 0.1);
  arm.position.set(0.7, 6.6, 0);
  group.add(arm);
  const lamp = new THREE.Mesh(UNIT_BOX, getMaterial('lamp', () => new THREE.MeshStandardMaterial({ color: '#d8c68f', emissive: '#c4a65d', emissiveIntensity: 1.4 })));
  lamp.scale.set(0.55, 0.14, 0.3);
  lamp.position.set(1.38, 6.52, 0);
  group.add(lamp);
  group.rotation.y = rng() * Math.PI * 2;
  return group;
}


function makeWatchTower(x, z) {
  const group = new THREE.Group();
  const metal = getMaterial('military-metal', () => new THREE.MeshStandardMaterial({ color: '#2b342a', roughness: 0.6, metalness: 0.7 }));
  const camo = getMaterial('military-camo', () => new THREE.MeshStandardMaterial({ color: '#3d4c3a', roughness: 0.8 }));
  // 4 patas de la torre
  for (const [px, pz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 9.5, 6), metal);
    leg.position.set(px, 4.75, pz);
    leg.castShadow = true;
    group.add(leg);
  }
  // Plataforma superior
  const platform = new THREE.Mesh(UNIT_BOX, camo);
  platform.scale.set(3.8, 0.3, 3.8);
  platform.position.y = 9.5;
  platform.castShadow = true;
  group.add(platform);

  // Cabina de vigía
  const cabin = new THREE.Mesh(UNIT_BOX, camo);
  cabin.scale.set(3.4, 2.2, 3.4);
  cabin.position.y = 10.7;
  cabin.castShadow = true;
  group.add(cabin);

  // Foco de búsqueda militar
  const searchlight = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.5, 8), getMaterial('spot-metal', () => new THREE.MeshStandardMaterial({ color: '#ffd453', emissive: '#ffd453', emissiveIntensity: 2.2 })));
  searchlight.rotation.x = Math.PI / 3;
  searchlight.position.set(0, 11.2, 1.6);
  group.add(searchlight);

  group.position.set(x, COSTA ? terrainH(x, z) : 0, z);
  return group;
}

function makeMilitaryBarracks(x, z, w, d, h) {
  const group = new THREE.Group();
  const bunkerMat = getMaterial('bunker-mat', () => new THREE.MeshStandardMaterial({ color: '#353c33', roughness: 0.95 }));
  const roofMat = getMaterial('corrugated-roof', () => new THREE.MeshStandardMaterial({ color: '#272c26', roughness: 0.85, metalness: 0.3 }));

  const body = new THREE.Mesh(UNIT_BOX, bunkerMat);
  body.scale.set(w, h, d);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Techo abovedado o inclinado militar
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.52, d * 0.52, w, 10, 1, false, 0, Math.PI), roofMat);
  roof.rotation.z = Math.PI / 2;
  roof.position.set(0, h, 0);
  roof.castShadow = true;
  group.add(roof);

  // Sacos de arena perimetrales
  const sandMat = getMaterial('sandbags', () => new THREE.MeshStandardMaterial({ color: '#6e624c', roughness: 0.98 }));
  for (const sz of [-d / 2 - 0.5, d / 2 + 0.5]) {
    const bagRow = new THREE.Mesh(UNIT_BOX, sandMat);
    bagRow.scale.set(w + 1, 0.75, 0.6);
    bagRow.position.set(0, 0.375, sz);
    bagRow.castShadow = true;
    group.add(bagRow);
  }

  group.position.set(x, COSTA ? terrainH(x, z) : 0, z);
  return group;
}

function makeCollapsedBuilding(x, z, w, d, h, tone) {
  const group = new THREE.Group();
  const concreteMat = getMaterial('rubble-concrete-' + tone, () => new THREE.MeshStandardMaterial({ color: tone, roughness: 0.98 }));

  // Bloque base quebrado
  const base = new THREE.Mesh(UNIT_BOX, concreteMat);
  base.scale.set(w, h * 0.45, d);
  base.position.y = (h * 0.45) / 2;
  base.castShadow = true;
  group.add(base);

  // Gran losa inclinada colapsada
  const fallenSlab = new THREE.Mesh(UNIT_BOX, concreteMat);
  fallenSlab.scale.set(w * 0.85, 0.65, d * 0.9);
  fallenSlab.rotation.set(0.35, 0.15, -0.42);
  fallenSlab.position.set(w * 0.15, h * 0.4, 0);
  fallenSlab.castShadow = true;
  group.add(fallenSlab);

  group.position.set(x, COSTA ? terrainH(x, z) : 0, z);
  return group;
}

function makeHillMound(x, z, radius, height) {
  const group = new THREE.Group();
  const hillMat = getMaterial('hill-dirt', () => new THREE.MeshStandardMaterial({ color: '#2a3327', roughness: 1.0, flatShading: true }));
  const mound = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 9), hillMat);
  mound.position.set(x, height / 2 - 0.2, z);
  mound.scale.set(1, 1, 1.25);
  group.add(mound);
  return group;
}

function districtFor(cx, cz) {
  if (IMG_MAP) {
    const c = { x: -WORLD_HALF + cx * CHUNK_SIZE + CHUNK_SIZE / 2, z: -WORLD_HALF + cz * CHUNK_SIZE + CHUNK_SIZE / 2 };
    return mapUrban(c.x, c.z) > 0.33 ? 'urban' : 'forest';
  }
  // Center grid is cx: 6, cz: 6 (world coordinates around (0,0))
  const dx = cx - 6;
  const dz = cz - 6;
  const distance = Math.hypot(dx, dz);
  if (distance < 2.2) return 'urban';
  if (dx >= 2 && dz >= 2) return 'military'; // Sector de Base Militar
  if (dx < -1 && dz > 0) return 'industrial';
  if (distance > 3.8) return 'forest';
  return 'suburb';
}


// ---------------------------------------------------------------- rocas y acantilados
let ROCK_ASSETS = null;
function rockAssets() {
  if (ROCK_ASSETS) return ROCK_ASSETS;
  const hashPos = (x, y, z, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453; return v - Math.floor(v); };
  const shapes = [[1.15, 0.78, 1.0], [0.8, 1.35, 0.72], [1.35, 0.55, 1.15]];
  const geos = shapes.map((sh, v) => {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 0.72 + hashPos(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50), v) * 0.5;
      p.setXYZ(i, x * k * sh[0], Math.max(y * k * sh[1], -0.45 * sh[1]), z * k * sh[2]);
    }
    g.computeVertexNormals();
    return g;
  });
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, flatShading: true });
  ROCK_ASSETS = { geos, mat };
  return ROCK_ASSETS;
}

// ---- Puntos de interés para mapas de imagen (Nexterra / Isla Delta) ----
const ZONE_MAT = {
  concrete: new THREE.MeshStandardMaterial({ color: 0x8f918b, roughness: 0.95 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x3c4348, roughness: 0.9 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x6c7378, roughness: 0.6, metalness: 0.5 }),
  rust: new THREE.MeshStandardMaterial({ color: 0x7a4b32, roughness: 0.9 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 }),
  sand: new THREE.MeshStandardMaterial({ color: 0x8a7a58, roughness: 1 }),
  water: new THREE.MeshStandardMaterial({ color: 0x2f4a55, roughness: 0.3, metalness: 0.4 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x3a4a2e, roughness: 1 }),
  glow: new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.7, emissive: 0x3a2a08 })
};
function zoneBox(parent, w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
function zoneCollider(streaming, x, z, w, d, h, baseY = 0) {
  streaming.colliders.push(new THREE.Box3(
    new THREE.Vector3(x - w / 2, baseY - 0.5, z - d / 2),
    new THREE.Vector3(x + w / 2, baseY + h, z + d / 2)));
}
function buildZoneKind(name, g, streaming) {
  const n = name.toLowerCase();
  // En Costa Ceniza el grupo va sobre el terreno: la colisión parte de ahí, no de y=0,
  // o en las lomas la caja quedaba bajo los pies y se atravesaba el objeto.
  const baseY = COSTA ? g.position.y : 0;
  if (COSTA) zoneBox(g, 38, 10, 38, ZONE_MAT.concrete, 0, -10, 0);
  const zc = (lx, lz, w, d, h) => { if (COSTA) zoneCollider(streaming, g.position.x + lx, g.position.z + lz, w, d, h, baseY); };
  if (n.includes('torre') || n.includes('centro')) {
    zoneBox(g, 22, 70, 22, ZONE_MAT.concrete, 0, 0, 0);
    zoneBox(g, 26, 3, 26, ZONE_MAT.dark, 0, 70, 0);
    zoneBox(g, 6, 12, 6, ZONE_MAT.metal, 14, 0, 10);
    zoneCollider(streaming, g.position.x, g.position.z, 22, 22, 70, baseY);
    zc(14, 10, 6, 6, 12);
  } else if (n.includes('estadio')) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(34, 6, 10, 28), ZONE_MAT.concrete);
    ring.rotation.x = Math.PI / 2; ring.scale.set(1.4, 1, 1); ring.position.y = 5; g.add(ring);
    const field = new THREE.Mesh(new THREE.CircleGeometry(30, 28), ZONE_MAT.leaf);
    field.rotation.x = -Math.PI / 2; field.scale.set(1.4, 1, 1); field.position.y = 0.3; g.add(field);
    if (COSTA) for (let i = 0; i < 16; i++) {
      if (i === 12) continue; // hueco de entrada
      const a = i / 16 * Math.PI * 2;
      zc(Math.cos(a) * 47.6, Math.sin(a) * 34, 13, 9, 9);
    }
  } else if (n.includes('aeropuerto')) {
    zoneBox(g, 18, 7, 26, ZONE_MAT.metal, 0, 0, 0);
    zoneBox(g, 10, 20, 10, ZONE_MAT.concrete, 16, 0, 8);
    const run = new THREE.Mesh(new THREE.PlaneGeometry(16, 80), ZONE_MAT.dark);
    run.rotation.x = -Math.PI / 2; run.position.y = 0.3; g.add(run);
    zoneCollider(streaming, g.position.x, g.position.z, 18, 26, 7, baseY);
    zc(16, 8, 10, 10, 20);
  } else if (n.includes('puerto')) {
    for (let i = 0; i < 8; i++) zoneBox(g, 6, 4, 6, (i % 2 ? ZONE_MAT.rust : ZONE_MAT.metal), (i % 4) * 8 - 12, 0, Math.floor(i / 4) * 8 - 4);
    zoneBox(g, 3, 26, 3, ZONE_MAT.metal, 18, 0, 0);
    zoneBox(g, 18, 2, 2, ZONE_MAT.metal, 14, 24, 0);
    if (COSTA) {
      for (let i = 0; i < 8; i++) zc((i % 4) * 8 - 12, Math.floor(i / 4) * 8 - 4, 6, 6, 4);
      zc(18, 0, 3, 3, 26);
    } else zoneCollider(streaming, g.position.x, g.position.z, 34, 18, 8);
  } else if (n.includes('puente')) {
    zoneBox(g, 40, 1.5, 10, ZONE_MAT.dark, 0, 6, 0);
    zoneBox(g, 4, 8, 4, ZONE_MAT.concrete, -16, 0, 0);
    zoneBox(g, 4, 8, 4, ZONE_MAT.concrete, 16, 0, 0);
    zc(-16, 0, 4, 4, 8); zc(16, 0, 4, 4, 8);
  } else if (n.includes('fábrica') || n.includes('fabrica')) {
    zoneBox(g, 30, 12, 22, ZONE_MAT.dark, 0, 0, 0);
    zoneBox(g, 4, 32, 4, ZONE_MAT.rust, -8, 0, -6);
    zoneBox(g, 4, 32, 4, ZONE_MAT.rust, 8, 0, -6);
    zoneCollider(streaming, g.position.x, g.position.z, 30, 22, 12, baseY);
  } else if (n.includes('túnel') || n.includes('tunel')) {
    zoneBox(g, 20, 12, 6, ZONE_MAT.concrete, 0, 0, 0);
    zoneBox(g, 10, 8, 8, ZONE_MAT.dark, 0, 0, 0);
    zoneCollider(streaming, g.position.x, g.position.z, 20, 6, 12, baseY);
  } else if (n.includes('faro')) {
    zoneBox(g, 10, 30, 10, ZONE_MAT.wall, 0, 0, 0);
    zoneBox(g, 12, 4, 12, ZONE_MAT.glow, 0, 30, 0);
    zoneCollider(streaming, g.position.x, g.position.z, 10, 10, 30, baseY);
  } else if (n.includes('pueblo') || n.includes('campamento')) {
    for (let i = 0; i < 6; i++) {
      const x = (i % 3) * 10 - 10, z = Math.floor(i / 3) * 10 - 5;
      zoneBox(g, 7, 5, 7, ZONE_MAT.wall, x, 0, z);
      zoneBox(g, 8, 1.5, 8, ZONE_MAT.rust, x, 5, z);
      zc(x, z, 7, 7, 5);
    }
  } else if (n.includes('cementerio')) {
    for (let i = 0; i < 20; i++) zoneBox(g, 1.2, 3, 0.5, ZONE_MAT.wall, (i % 10) * 4 - 18, 0, Math.floor(i / 10) * 6 - 3);
    zoneBox(g, 12, 9, 10, ZONE_MAT.concrete, 0, 0, -12);
    zc(0, -12, 12, 10, 9);
  } else if (n.includes('bosque')) {
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * 8 - 12, z = Math.floor(i / 4) * 8 - 12;
      const tree = new THREE.Mesh(new THREE.ConeGeometry(3, 9, 6), ZONE_MAT.leaf);
      tree.position.set(x, 5, z); tree.castShadow = true; g.add(tree);
      zc(x, z, 1.1, 1.1, 4.5);
    }
  } else if (n.includes('lago') || n.includes('playa')) {
    const w = new THREE.Mesh(new THREE.CircleGeometry(30, 28), ZONE_MAT.water);
    w.rotation.x = -Math.PI / 2; w.position.y = 0.35; g.add(w);
    if (n.includes('playa')) {
      const s = new THREE.Mesh(new THREE.CircleGeometry(44, 28), ZONE_MAT.sand);
      s.rotation.x = -Math.PI / 2; s.position.y = 0.25; g.add(s);
      zoneBox(g, 16, 4, 8, ZONE_MAT.rust, 6, 0, 14);
      zc(6, 14, 16, 8, 4);
    }
  } else if (n.includes('barco')) {
    zoneBox(g, 8, 6, 26, ZONE_MAT.rust, 0, 0, 0);
    zoneBox(g, 2, 10, 2, ZONE_MAT.metal, 0, 6, 0);
    zc(0, 0, 8, 26, 6);
  } else {
    zoneBox(g, 16, 10, 16, ZONE_MAT.wall, 0, 0, 0);
    zoneCollider(streaming, g.position.x, g.position.z, 16, 16, 10, baseY);
  }
}
function buildMapZoneLandmarks(scene, streaming) {
  const info = mapInfo(activeMap());
  if (!info || !Array.isArray(info.zones)) return;
  const root = new THREE.Group();
  root.name = 'zone-landmarks';
  for (const z of info.zones) {
    const g = new THREE.Group();
    g.position.set(z.x, COSTA ? Math.max(terrainH(z.x, z.z), SEA_LEVEL) : 0, z.z);
    buildZoneKind(z.n, g, streaming);
    root.add(g);
  }
  scene.add(root);
  return root;
}

export function buildWorld(scene) {
  scene.background = new THREE.Color('#151c1b');
  scene.fog = new THREE.FogExp2('#151c1b', 0.0072);

  const hemi = new THREE.HemisphereLight('#b9d8cc', '#6a6a52', 1.3);
  scene.add(hemi);
  if (COSTA) {
    // Costa Ceniza (solo prueba): luz/color/cielo/niebla con profundidad.
    scene.background = new THREE.Color('#10181a');
    scene.fog = new THREE.FogExp2('#1b2622', 0.0056);
    hemi.color.set('#cfe4d8'); hemi.groundColor.set('#4a4636'); hemi.intensity = 1.45;
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(1350, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { uTime: { value: 0 } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: [
          'varying vec3 vP; uniform float uTime;',
          'float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }',
          'void main(){',
          '  vec3 d = normalize(vP); float h = clamp(d.y, -0.08, 1.0);',
          '  vec3 horizon = vec3(0.23,0.30,0.27); vec3 mid = vec3(0.10,0.15,0.16); vec3 zen = vec3(0.03,0.05,0.08);',
          '  vec3 col = mix(horizon, mid, smoothstep(0.0,0.28,h));',
          '  col = mix(col, zen, smoothstep(0.25,0.85,h));',
          '  vec3 moonDir = normalize(vec3(-0.48,0.62,0.26));',
          '  float m = max(dot(d, moonDir), 0.0);',
          '  col += vec3(0.75,0.82,0.72) * (pow(m, 350.0) * 0.9 + pow(m, 18.0) * 0.16);',
          '  vec3 cell = floor(d * 220.0);',
          '  float star = step(0.9985, hash(cell)) * smoothstep(0.15,0.6,h);',
          '  col += vec3(0.8,0.88,0.95) * star * (0.35 + 0.3 * sin(uTime * 1.7 + hash(cell.zyx) * 40.0));',
          '  float ash = sin(d.x * 14.0 + uTime * 0.05) * sin(d.z * 11.0 - uTime * 0.04);',
          '  col += vec3(0.05,0.055,0.045) * smoothstep(0.02,0.35,h) * (0.5 + 0.5 * ash);',
          '  gl_FragColor = vec4(col, 1.0); }'
        ].join('\n')
      })
    );
    sky.name = 'costa-cielo'; sky.frustumCulled = false;
    sky.onBeforeRender = () => { sky.material.uniforms.uTime.value = performance.now() / 1000; };
    scene.add(sky);
    // Ceniza/polvo en el aire: puntos baratos, sin textura, deriva lenta.
    const N = 700, pos = new Float32Array(N * 3);
    let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < N; i++) { pos[i*3] = (rnd()*2-1) * 880; pos[i*3+1] = 1 + rnd() * 26; pos[i*3+2] = (rnd()*2-1) * 880; }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xcfd8c8, size: 0.55, sizeAttenuation: true, transparent: true, opacity: 0.32, depthWrite: false }));
    dust.name = 'costa-ceniza-aire'; dust.frustumCulled = false;
    dust.onBeforeRender = () => { const t = performance.now() / 1000; dust.position.x = Math.sin(t * 0.05) * 6; dust.position.y = Math.sin(t * 0.11) * 0.8; };
    scene.add(dust);
  }

  const moon = new THREE.DirectionalLight(COSTA ? '#e6ecd9' : '#d9e4d6', COSTA ? 2.25 : 2.0);
  moon.position.set(-48, 70, 26);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.left = -54;
  moon.shadow.camera.right = 54;
  moon.shadow.camera.top = 54;
  moon.shadow.camera.bottom = -54;
  moon.shadow.camera.near = 10;
  moon.shadow.camera.far = 140;
  moon.shadow.bias = -0.0005;
    moon.shadow.normalBias = 0.6;
  scene.add(moon);

  const groundSize = WORLD_HALF * 2 + 400;
  // El terreno, los caminos y las montañas se crean cuando se elige jugar, no al abrir el juego
  const buildTerrainMeshes = () => {
    const groundGeo = new THREE.PlaneGeometry(groundSize, groundSize, IMG_MAP ? 288 : 192, IMG_MAP ? 288 : 192);
    {
      // relieve: ondulaciones y colinas (z local = altura; tras girar el plano, z local pasa a ser y)
      const pos = groundGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, terrainH(pos.getX(i), -pos.getY(i)));
      groundGeo.computeVertexNormals();
      {
        // sombreado del terreno: las laderas empinadas se ven rocosas y oscuras, las hondonadas más húmedas, la costa más clara
        const nrm = groundGeo.attributes.normal, col = new Float32Array(pos.count * 3);
        const rock = [0.58, 0.55, 0.5], sand = [1.08, 1.04, 0.92];
        const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
        for (let i = 0; i < pos.count; i++) {
          const h = pos.getZ(i), steep = sstep(0.1, 0.42, 1 - nrm.getZ(i));
          const shore = IMG_MAP ? 1 - sstep(0.3, 1.6, Math.abs(h - SEA_LEVEL)) : 0;
          const high = sstep(9, 16, h);
          const base = 1.02 + 0.1 * sstep(-2, 6, h);
          for (let c = 0; c < 3; c++) {
            let v = base;
            v = v * (1 - steep) + rock[c] * steep * (0.9 + 0.2 * high);
            v = v * (1 - shore * 0.5) + sand[c] * shore * 0.5;
            col[i * 3 + c] = v;
          }
        }
        groundGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
    }
    const groundTex = noiseCanvases(128, 4, 9, 11);
    const bump = new THREE.CanvasTexture(groundTex.bump);
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(220, 220);
    bump.anisotropy = 4;
    const ground = new THREE.Mesh(
      groundGeo,
      new THREE.MeshStandardMaterial({ map: getDirtTexture(), color: '#8a8f7a', roughness: 1, metalness: 0, vertexColors: true, bumpMap: bump, bumpScale: 0.35 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    if (IMG_MAP) {
      const key = activeMap();
      new THREE.TextureLoader().load(`assets/maps/${key}_ground.${key==='costa-ceniza'?'svg':'webp'}`, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
        const rep = (WORLD_HALF * 2) / groundSize;
        tex.repeat.set(rep, rep);
        tex.offset.set((1 - rep) / 2, (1 - rep) / 2);
        tex.anisotropy = 4;
        ground.material.map = tex;
        ground.material.color.set('#ffffff');
        ground.material.needsUpdate = true;
      });
      const seaTex = noiseCanvases(128, 3, 6, 5);
      const waves = new THREE.CanvasTexture(seaTex.normal);
      waves.wrapS = waves.wrapT = THREE.RepeatWrapping;
      waves.repeat.set(260, 260);
      const sea = new THREE.Mesh(
        new THREE.PlaneGeometry(groundSize * 1.6, groundSize * 1.6),
        new THREE.MeshStandardMaterial({ color: '#23708c', roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.76, depthWrite: false, normalMap: waves, normalScale: new THREE.Vector2(0.55, 0.55) })
      );
      sea.onBeforeRender = () => {
        const t = performance.now() / 1000;
        waves.offset.set((t * 0.011) % 1, (t * 0.007) % 1);
      };
      // espuma en las orillas: mapa de cercanía a la costa + ruido que se mueve; las olas la empujan hacia la arena
      {
        const FN = 384;
        const foamMap = new THREE.DataTexture(shoreFoamData(terrainH, SEA_LEVEL, 1920, FN), FN, FN, THREE.RGBAFormat);
        foamMap.magFilter = foamMap.minFilter = THREE.LinearFilter;
        foamMap.wrapS = foamMap.wrapT = THREE.ClampToEdgeWrapping;
        foamMap.needsUpdate = true;
        const foamNoise = new THREE.CanvasTexture(noiseCanvases(128, 4, 7, 23).bump);
        foamNoise.wrapS = foamNoise.wrapT = THREE.RepeatWrapping;
        const mat = sea.material;
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uFoamMap = { value: foamMap };
          shader.uniforms.uFoamNoise = { value: foamNoise };
          shader.uniforms.uWindT = WIND;
          shader.uniforms.uWindK = WIND_K;
          shader.vertexShader = 'varying vec3 vFoamWorld;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n  vFoamWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
          );
          shader.fragmentShader = 'varying vec3 vFoamWorld;\nuniform sampler2D uFoamMap;\nuniform sampler2D uFoamNoise;\nuniform float uWindT;\nuniform float uWindK;\n' + shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
  {
    vec2 fuv = vFoamWorld.xz / 1920.0 + 0.5;
    vec4 fm = texture2D(uFoamMap, fuv);
    float n1 = texture2D(uFoamNoise, vFoamWorld.xz * 0.045 + vec2(uWindT * 0.010, uWindT * 0.004)).r;
    float n2 = texture2D(uFoamNoise, vFoamWorld.xz * 0.11 - vec2(uWindT * 0.006, uWindT * 0.013)).r;
    float swell = 0.5 + 0.5 * sin(uWindT * 1.15 + fm.g * 11.0 + n1 * 5.0);
    float k = clamp(0.92 + 0.12 * uWindK, 0.9, 1.3);
    float edge = smoothstep(0.26 - 0.16 * swell, 0.70, fm.r * k + (n1 - 0.5) * 0.36);
    float lace = smoothstep(0.50, 0.80, n2) * smoothstep(0.05, 0.50, fm.g) * (0.55 + 0.45 * swell) * k;
    float foam = clamp(max(edge, lace), 0.0, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.97, 0.98), foam);
    diffuseColor.a = max(diffuseColor.a, foam * 0.96);
  }`
          );
        };
        mat.customProgramCacheKey = () => 'sea-foam';
        mat.needsUpdate = true;
      }
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = SEA_LEVEL;
      sea.name = 'SeaSurface';
      scene.add(sea);
    }

    const roadNor = new THREE.TextureLoader().load('assets/textures/asphalt-nor.jpg');
    roadNor.wrapS = roadNor.wrapT = THREE.RepeatWrapping; roadNor.repeat.set(2, 16);
    const roadMat = new THREE.MeshStandardMaterial({ map: getAsphaltTexture(), normalMap: roadNor, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.9, metalness: 0.04 });
    const roads = new THREE.Group();
    for (let i = 0; i <= CHUNK_GRID; i++) {
      const offset = -WORLD_HALF + i * CHUNK_SIZE;
      const horizontal = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_HALF * 2, 13), roadMat);
      horizontal.rotation.x = -Math.PI / 2;
      horizontal.position.set(0, 0.025, offset);
      horizontal.receiveShadow = true;
      roads.add(horizontal);
      const vertical = new THREE.Mesh(new THREE.PlaneGeometry(13, WORLD_HALF * 2), roadMat);
      vertical.rotation.x = -Math.PI / 2;
      vertical.position.set(offset, 0.026, 0);
      vertical.receiveShadow = true;
      roads.add(vertical);
    }
    roads.visible = !IMG_MAP;
    scene.add(roads);

    const mountains = new THREE.Group();
    const mountainMat = new THREE.MeshStandardMaterial({ color: '#222b27', roughness: 1, flatShading: true });
    for (let i = 0; i < 30; i++) {
      const angle = (i / 30) * Math.PI * 2;
      const radius = WORLD_HALF + 140 + Math.random() * 100;
      const height = 45 + Math.random() * 90;
      const mountain = new THREE.Mesh(new THREE.ConeGeometry(55 + Math.random() * 45, height, 5), mountainMat);
      mountain.position.set(Math.cos(angle) * radius, height / 2 - 2, Math.sin(angle) * radius);
      mountains.add(mountain);
    }
    mountains.visible = !IMG_MAP;
    scene.add(mountains);
  };

  const zombieSpawns = [
    new THREE.Vector3(-28, 0, -42), new THREE.Vector3(30, 0, -35),
    new THREE.Vector3(-44, 0, 21), new THREE.Vector3(49, 0, 31),
    new THREE.Vector3(-12, 0, 55), new THREE.Vector3(18, 0, -62),
    new THREE.Vector3(-79, 0, -10), new THREE.Vector3(82, 0, 9),
    new THREE.Vector3(-24, 0, -92), new THREE.Vector3(38, 0, 84)
  ];

  const dustCount = 900;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 420;
    dustPos[i * 3 + 1] = Math.random() * 34;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 420;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: '#b8bca7', size: 0.13, transparent: true, opacity: 0.42, depthWrite: false })
  );
  scene.add(dust);

  class StreamingWorld {
    constructor() {
      this.colliders = [];
      this.platforms = [];
      this.chunks = new Map();
      this.lakes = new Map();
      this.queue = [];
      this.centerCell = null;
      this.timer = 0;
      this.loadedCount = 0;
      this.scene = scene;
      this.chunkGroup = new THREE.Group();
      this.chunkGroup.name = 'StreamedSectors';
      scene.add(this.chunkGroup);
      this.maxLoaded = 0;
      this.ready = false;
      this.viewRadius = 2;
    }

    setViewRadius(r) {
      const next = Math.max(1, Math.min(3, r | 0));
      if (next === this.viewRadius) return;
      this.viewRadius = next;
      this.centerCell = null;
      this.queue = [];
    }

    // Genera los sectores cercanos poco a poco (uno por fotograma) con progreso real
    async generateStart(onProgress, radius = 2) {
      const start = this.worldToCell(0, 16);
      const list = [];
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) list.push({ cx: start.cx + dx, cz: start.cz + dz, d: dx * dx + dz * dz });
      }
      list.sort((p, q) => p.d - q.d);
      for (let i = 0; i < list.length; i++) {
        this.buildChunk(list[i].cx, list[i].cz);
        onProgress((i + 1) / list.length, i + 1, list.length);
        await new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));
      }
      this.centerCell = start;
      this.refreshQueue(start.cx, start.cz);
      this.ready = true;
    }

    cellKey(cx, cz) { return cx + ':' + cz; }

    worldToCell(x, z) {
      return {
        cx: Math.floor((x + WORLD_HALF) / CHUNK_SIZE),
        cz: Math.floor((z + WORLD_HALF) / CHUNK_SIZE)
      };
    }

    cellCenter(cx, cz) {
      return {
        x: -WORLD_HALF + cx * CHUNK_SIZE + CHUNK_SIZE / 2,
        z: -WORLD_HALF + cz * CHUNK_SIZE + CHUNK_SIZE / 2
      };
    }

    buildChunk(cx, cz) {
      const key = this.cellKey(cx, cz);
      if (this.chunks.has(key)) return;
      if (cx < 0 || cz < 0 || cx >= CHUNK_GRID || cz >= CHUNK_GRID) return;

      const globalSeed = hash2(cx, cz) + 1;
      const rng = mulberry32(globalSeed);
      const group = new THREE.Group();
      group.name = `Sector ${cx}-${cz}`;
      const center = this.cellCenter(cx, cz);
      const cleared = !IMG_MAP && LANDMARK_ZONES.some((zn) => Math.hypot(center.x - zn.x, center.z - zn.z) < zn.r);
      const district = cleared ? 'cleared' : districtFor(cx, cz);
      const colliderBoxes = [];
      if (IMG_MAP && isWaterAt(center.x, center.z) && mapUrban(center.x, center.z) < 0.05) {
        this.chunkGroup.add(group);
        this.chunks.set(key, { group, colliderBoxes, cx, cz, elementCount: 0 });
        this.loadedCount = this.chunks.size;
        return;
      }
      const toneList = ['#505951', '#5d5d52', '#4a5553', '#61594e', '#46514b'];
      let elementCount = 0;

      const addCollider = (x, z, w, d, h, yaw = 0) => {
        const extents = rotatedAabbExtents(w, d, yaw);
        // Costa Ceniza: la caja parte del terreno real; con y=0, en lomas el jugador
        // quedaba por encima de la caja y atravesaba coches, farolas y troncos.
        const baseY = COSTA ? terrainH(x, z) : 0;
        const box = new THREE.Box3(
          new THREE.Vector3(x - extents.x, COSTA ? baseY - 0.5 : 0, z - extents.z),
          new THREE.Vector3(x + extents.x, COSTA ? baseY + h : h + 1.5, z + extents.z)
        );
        colliderBoxes.push(box);
        this.colliders.push(box);
      };

      if (district === 'urban') {
        // Generar manzanas urbanas densas (6-9 edificios por sector urbano)
        const count = 6 + Math.floor(rng() * 4);
        for (let i = 0; i < count; i++) {
          const w = 15 + rng() * 14;
          const d = 14 + rng() * 14;
          const h = 12 + rng() * 32;
          // Distribuir a ambos lados de las calles principales con retroceso seguro
          const side = (i % 2 === 0 ? -1 : 1);
          const lane = Math.floor(i / 2);
          const localX = side * (24 + lane * 18 + rng() * 6);
          const localZ = -55 + (i * 22) + (rng() - 0.5) * 12;
          const x = center.x + localX;
          const z = center.z + localZ;
          // Zona segura amplia: dejar la avenida principal libre y despejada
          const distToSpawn = Math.hypot(x, z - 16);
          const distToVehicle = Math.hypot(x - 5.5, z - 6);
          // Asegurar retroceso mínimo de 28m del centro de la avenida para no empujar la cámara
          if (distToSpawn > 26 && distToVehicle > 24 && Math.abs(x) > 22 && !(COSTA && isWaterAt(x, z))) {
            const b = makeBuilding(x, z, w, d, h, toneList[Math.floor(rng() * toneList.length)]);
            group.add(b);
            addCollider(x, z, w, d, h);
            elementCount++;
          }
        }
      } else if (district === 'industrial') {
        const count = 3 + Math.floor(rng() * 3);
        for (let i = 0; i < count; i++) {
          const w = 24 + rng() * 18;
          const d = 22 + rng() * 16;
          const h = 10 + rng() * 12;
          const x = center.x + ((i % 2 === 0 ? -1 : 1) * (28 + rng() * 20));
          const z = center.z + ((i > 1 ? 1 : -1) * (26 + rng() * 24));
          if (COSTA && isWaterAt(x, z)) continue;
          const factory = makeFactory(x, z, w, d, h, rng);
          group.add(factory);
          addCollider(x, z, w, d, COSTA ? h + 0.5 : h + 6);
          elementCount++;
        }
      } else if (district === 'military') {
        // === BASE MILITAR TÁCTICA (Barracones, Torres de vigía, Búnkeres y Puestos de Control) ===
        const barracksCount = 2 + Math.floor(rng() * 2);
        for (let i = 0; i < barracksCount; i++) {
          const bw = 16 + rng() * 8;
          const bd = 28 + rng() * 10;
          const bh = 5.5 + rng() * 2.5;
          const bx = center.x + (i === 0 ? -32 : 32) + (rng() - 0.5) * 8;
          const bz = center.z + (rng() - 0.5) * 44;
          if (COSTA && isWaterAt(bx, bz)) continue;
          const barrack = makeMilitaryBarracks(bx, bz, bw, bd, bh);
          group.add(barrack);
          addCollider(bx, bz, COSTA ? bw + 1.0 : bw + 1.2, COSTA ? bd + 1.6 : bd + 1.2, COSTA ? bh + 1.2 : bh + 2);
          elementCount++;
        }

        // Torres de vigilancia en esquinas
        for (const [tx, tz] of [[-45, -45], [45, 45]]) {
          const tower = makeWatchTower(center.x + tx, center.z + tz);
          group.add(tower);
          if (COSTA) {
            // Solo las 4 patas: antes una caja 4x4 tapaba el paso bajo la torre.
            for (const [lx, lz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
              addCollider(center.x + tx + lx, center.z + tz + lz, 0.4, 0.4, 9.5);
            }
          } else addCollider(center.x + tx, center.z + tz, 4.0, 4.0, 12);
          elementCount++;
        }
      } else if (district === 'suburb') {
        // Suburbios con colinas de relieve natural y edificios derrumbados
        if (rng() > 0.4) {
          const hill = makeHillMound(center.x + (rng() - 0.5) * 60, center.z + (rng() - 0.5) * 60, 22 + rng() * 16, 6 + rng() * 7);
          group.add(hill);
          elementCount++;
        }
        const count = 5 + Math.floor(rng() * 3);
        for (let i = 0; i < count; i++) {
          const w = 12 + rng() * 8;
          const d = 11 + rng() * 8;
          const h = 7 + rng() * 8;
          const x = center.x + (rng() - 0.5) * 120;
          const z = center.z + (rng() - 0.5) * 120;
          if (Math.hypot(x, z - 16) > 26 && Math.abs(x) > 18 && !(COSTA && isWaterAt(x, z))) {
            const b = makeBuilding(x, z, w, d, h, toneList[Math.floor(rng() * toneList.length)]);
            group.add(b);
            addCollider(x, z, w, d, h);
            elementCount++;
          }
        }
      }

      let lake = null;
      if (!IMG_MAP && district === 'forest' && !(cx === this.worldToCell(0, 16).cx && cz === this.worldToCell(0, 16).cz) && rng() < 0.45) {
        const radius = 14 + rng() * 11;
        const lx = center.x + (rng() - 0.5) * 50;
        const lz = center.z + (rng() - 0.5) * 50;
        const flowAngle = rng() * Math.PI * 2;
        const flowSpeed = 0.7 + rng() * 0.9;
        lake = {
          x: lx, z: lz, r: radius, level: 2.0,
          flow: { x: Math.cos(flowAngle) * flowSpeed, z: Math.sin(flowAngle) * flowSpeed },
          phase: rng() * Math.PI * 2
        };
        const tex = getWaterTexture().clone();
        tex.needsUpdate = true;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        const topMat = new THREE.MeshStandardMaterial({
          color: '#2a7a94', map: tex, roughness: 0.14, metalness: 0.2,
          transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false
        });
        const wallMat = getMaterial('lake-wall', () => new THREE.MeshStandardMaterial({
          color: '#1d6a82', roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false
        }));
        const topGeo = new THREE.CircleGeometry(radius, 40);
        const uv = topGeo.attributes.uv;
        const uvScale = radius / 5;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale);
        const top = new THREE.Mesh(topGeo, topMat);
        top.rotation.x = -Math.PI / 2;
        top.position.set(lx, lake.level, lz);
        top.name = 'LakeSurface';
        const wall = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, lake.level, 36, 1, true), wallMat);
        wall.position.set(lx, lake.level / 2, lz);
        group.add(top, wall);
        lake.top = top;
        lake.tex = tex;
        lake.mats = [topMat];
        lake.geos = [topGeo, wall.geometry];
        elementCount += 2;
        this.lakes.set(key, lake);
        elementCount += 2;
      }
      const avoidLake = lake ? (x, z) => Math.hypot(x - lake.x, z - lake.z) < lake.r + 2 : null;

      const treeCount = cleared ? 0 : district === 'forest' ? 70 : district === 'suburb' ? 34 : district === 'military' ? 18 : district === 'industrial' ? 14 : 8;
      const local = new THREE.Group();
      local.name = 'ChunkLocal';
      local.position.set(center.x, 0, center.z);
      group.add(local);
      const placedTrees = makeTreeInstances(rng, treeCount, local, center, (tx, tz, ts) => addCollider(tx, tz, (COSTA ? 0.65 : 0.9) * ts, (COSTA ? 0.65 : 0.9) * ts, 6), COSTA ? (x, z) => isWaterAt(x, z) || (avoidLake && avoidLake(x, z)) : avoidLake);
      elementCount += placedTrees;

      const debris = makeDebrisInstances(rng, district === 'forest' ? 26 : 60, center);
      debris.castShadow = false;
      local.add(debris);
      elementCount += debris.count;

      // Vehículos abandonados en calles con colisionador
      const carCount = cleared ? 0 : district === 'urban' ? (1 + Math.floor(rng() * 2)) : (rng() > 0.3 ? 1 : 0);
      for (let c = 0; c < carCount; c++) {
        const car = makeWreckCar(rng);
        const roadSide = rng() > 0.5;
        const cxPos = center.x + (roadSide ? (rng() > 0.5 ? 18 : -18) : (rng() - 0.5) * 60);
        const czPos = center.z + (roadSide ? (rng() - 0.5) * 60 : (rng() > 0.5 ? 18 : -18));
        if (COSTA && isWaterAt(cxPos, czPos)) continue;
        car.position.set(cxPos, terrainH(cxPos, czPos), czPos);
        car.rotation.y = rng() * Math.PI;
        group.add(car);
        addCollider(cxPos, czPos, 2.4, 4.4, 2.0, car.rotation.y);
        elementCount++;
      }

      // Farolas a lo largo de las avenidas con colisionador de poste
      const lightCount = cleared ? 0 : district === 'urban' ? 4 : district === 'suburb' ? 2 : 1;
      for (let l = 0; l < lightCount; l++) {
        const light = makeStreetLight(rng);
        const lx = (l % 2 === 0 ? 12 : -12);
        const lz = -40 + l * 26 + (rng() - 0.5) * 6;
        const px = center.x + lx;
        const pz = center.z + lz;
        if (COSTA && isWaterAt(px, pz)) continue;
        light.position.set(px, terrainH(px, pz), pz);
        group.add(light);
        addCollider(px, pz, COSTA ? 0.3 : 0.4, COSTA ? 0.3 : 0.4, 6.0);
        elementCount++;
      }

      try { this.addRocks(group, center, rng, colliderBoxes, cleared); } catch (error) { console.warn('rocas:', error); }
      this.chunkGroup.add(group);
      this.chunks.set(key, { group, colliderBoxes, cx, cz, elementCount });
      this.loadedCount = this.chunks.size;
      this.maxLoaded = Math.max(this.maxLoaded, this.loadedCount);
    }


    // Rocas sueltas por todo el terreno y paredes de roca (acantilados) donde el suelo es muy empinado
    addRocks(group, center, rng, colliderBoxes, cleared) {
      if (cleared) return;
      const { geos, mat } = rockAssets();
      const half = CHUNK_SIZE / 2 - 2;
      const boxes = colliderBoxes;
      const rural = (x, z) => {
        if (IMG_MAP) return mapUrban(x, z) < 0.18 && terrainH(x, z) > SEA_LEVEL + 0.4;
        return Math.hypot(x, z) > 300 && reliefMask(x, z) > 0.55;
      };
      const free = (x, z, m) => {
        if (this.getWater && this.getWater(x, z)) return false;
        for (const b of boxes) if (x > b.min.x - m && x < b.max.x + m && z > b.min.z - m && z < b.max.z + m) return false;
        return true;
      };
      const slopeAt = (x, z) => {
        const gx = (terrainH(x + 2.5, z) - terrainH(x - 2.5, z)) / 5, gz = (terrainH(x, z + 2.5) - terrainH(x, z - 2.5)) / 5;
        return { s: Math.hypot(gx, gz), gx, gz };
      };
      const items = [[], [], []];
      let solid = 0;
      const push = (variant, x, y, z, sx, sy, sz, yaw, tone) => items[variant].push({ x, y, z, sx, sy, sz, yaw, tone });
      const solidBox = (x, z, width, depth, minY, maxY, yaw = 0) => {
        // La caja sigue la huella girada de la roca para evitar bloqueos invisibles.
        const extents = rotatedAabbExtents(width, depth, yaw);
        const box = new THREE.Box3(
          new THREE.Vector3(x - extents.x, minY, z - extents.z),
          new THREE.Vector3(x + extents.x, maxY, z + extents.z)
        );
        colliderBoxes.push(box); this.colliders.push(box); solid++;
      };
      // rocas sueltas: más y más grandes en las laderas
      for (let i = 0; i < 90; i++) {
        const x = center.x + (rng() * 2 - 1) * half, z = center.z + (rng() * 2 - 1) * half;
        const r1 = rng(), r2 = rng(), r3 = rng(), r4 = rng();
        if (!rural(x, z) || !free(x, z, 3)) continue;
        const { s } = slopeAt(x, z);
        if (r1 > 0.2 + Math.min(1, s / 0.3) * 0.8) continue;
        let size = 0.45 + Math.pow(r2, 2.2) * 2.4;
        if (s > 0.2) size *= 1.4;
        const y = terrainH(x, z);
        const v = Math.floor(r3 * 3);
        const rockDepth = size * (0.85 + r4 * 0.4);
        const rockHeight = size * (0.8 + r4 * 0.5);
        const yaw = r3 * 6.28;
        const rockCenterY = y - 0.18 * size;
        push(v, x, rockCenterY, z, size, rockHeight, rockDepth, yaw, 0.62 + r4 * 0.38);
        if (size > (COSTA ? 1.15 : 1.9) && solid < (COSTA ? 16 : 4)) {
          solidBox(
            x, z,
            size * (COSTA ? 1.85 : 1.15),
            rockDepth * (COSTA ? 1.85 : 1.15),
            rockCenterY - rockHeight / 2,
            rockCenterY + rockHeight / 2,
            yaw
          );
        }
      }
      // acantilados: grupos de rocas grandes en fila a lo largo de la curva de nivel
      let cliffs = 0;
      for (let gz = -half; gz <= half && cliffs < 5; gz += 13) {
        for (let gx = -half; gx <= half && cliffs < 5; gx += 13) {
          const x = center.x + gx + (rng() - 0.5) * 8, z = center.z + gz + (rng() - 0.5) * 8;
          if (!rural(x, z) || !free(x, z, 4)) continue;
          const { s, gx: dx, gz: dz } = slopeAt(x, z);
          if (s < 0.34 || rng() > 0.75) continue;
          cliffs++;
          const len = Math.hypot(dx, dz) || 1, nx = dx / len, nz = dz / len;   // dirección de subida
          const tx = -nz, tz = nx;                                              // a lo largo de la pared
          const n = 4 + Math.floor(rng() * 4);
          for (let k = 0; k < n; k++) {
            const off = (k - (n - 1) / 2) * (5.5 + rng() * 2.5);
            const px = x + tx * off + nx * (rng() - 0.3) * 2.2, pz = z + tz * off + nz * (rng() - 0.3) * 2.2;
            if (!rural(px, pz)) continue;
            const size = 3.4 + rng() * 3.6;
            const y = terrainH(px, pz);
            const v = rng() < 0.65 ? 1 : 0;
            const rockX = size * 1.1;
            const rockY = size * (1.0 + rng() * 0.7);
            const rockZ = size;
            const yaw = Math.atan2(nx, nz) + (rng() - 0.5) * 0.8;
            const rockCenterY = y - 0.3 * size;
            push(v, px, rockCenterY, pz, rockX, rockY, rockZ, yaw, 0.55 + rng() * 0.3);
            if (solid < (COSTA ? 24 : 6)) {
              solidBox(px, pz, rockX * (COSTA ? 1.85 : 1.5), rockZ * (COSTA ? 1.85 : 1.4),
                rockCenterY - rockY / 2, rockCenterY + rockY / 2, yaw);
            }
          }
          // piedras caídas al pie de la pared
          for (let k = 0; k < 5; k++) {
            const px = x - nx * (4 + rng() * 6) + tx * (rng() - 0.5) * 22, pz = z - nz * (4 + rng() * 6) + tz * (rng() - 0.5) * 22;
            if (!rural(px, pz) || !free(px, pz, 2)) continue;
            const size = 0.7 + rng() * 1.5;
            push(Math.floor(rng() * 3), px, terrainH(px, pz) - 0.15 * size, pz, size, size * 0.8, size, rng() * 6.28, 0.6 + rng() * 0.3);
          }
        }
      }
      const dummy = new THREE.Object3D(), color = new THREE.Color();
      items.forEach((list, v) => {
        if (!list.length) return;
        const mesh = new THREE.InstancedMesh(geos[v], mat, list.length);
        list.forEach((it, i) => {
          dummy.position.set(it.x, it.y, it.z);
          dummy.rotation.set((it.sy > it.sx * 1.4 ? 0.04 : 0.12) * Math.sin(i * 3.1), it.yaw, 0.1 * Math.cos(i * 2.3));
          dummy.scale.set(it.sx, it.sy, it.sz);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          color.setRGB(it.tone * 0.58, it.tone * 0.56, it.tone * 0.52);
          mesh.setColorAt(i, color);
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.castShadow = true; mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        group.add(mesh);
      });
    }

    unloadChunk(key) {
      const chunk = this.chunks.get(key);
      if (!chunk) return;
      const dying = this.lakes.get(key);
      if (dying) {
        dying.tex?.dispose();
        dying.mats?.forEach((mt) => mt.dispose());
        dying.geos?.forEach((g) => g.dispose());
      }
      this.lakes.delete(key);
      for (const box of chunk.colliderBoxes) {
        const index = this.colliders.indexOf(box);
        if (index !== -1) this.colliders.splice(index, 1);
      }
      chunk.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
      this.chunkGroup.remove(chunk.group);
      this.chunks.delete(key);
      this.loadedCount = this.chunks.size;
    }

    refreshQueue(cx, cz) {
      this.queue = [];
      const vr = this.viewRadius ?? VIEW_RADIUS;
      for (let dz = -vr; dz <= vr; dz++) {
        for (let dx = -vr; dx <= vr; dx++) {
          const x = cx + dx;
          const z = cz + dz;
          if (x < 0 || z < 0 || x >= CHUNK_GRID || z >= CHUNK_GRID) continue;
          const key = this.cellKey(x, z);
          if (!this.chunks.has(key)) {
            this.queue.push({ cx: x, cz: z, distance: dx * dx + dz * dz });
          }
        }
      }
      this.queue.sort((a, b) => a.distance - b.distance);
    }

    update(playerPosition, dt) {
      if (!this.ready) return;
      this.timer += dt;
      this.animateLakes(dt);
      const cell = this.worldToCell(playerPosition.x, playerPosition.z);
      if (!this.centerCell || cell.cx !== this.centerCell.cx || cell.cz !== this.centerCell.cz) {
        this.centerCell = cell;
        this.refreshQueue(cell.cx, cell.cz);
        for (const [key, chunk] of this.chunks) {
          if (Math.abs(chunk.cx - cell.cx) > (this.viewRadius ?? VIEW_RADIUS) + 1 || Math.abs(chunk.cz - cell.cz) > (this.viewRadius ?? VIEW_RADIUS) + 1) {
            this.unloadChunk(key);
          }
        }
      }

      if (this.queue.length > 0 && this.timer > (this._buildCooldown || 0.08)) {
        this.timer = 0;
        const next = this.queue.shift();
        const t0 = performance.now();
        this.buildChunk(next.cx, next.cz);
        // Si construir un sector tardó mucho, esperar más antes del siguiente
        // para no encadenar congelamientos conduciendo.
        const took = (performance.now() - t0) / 1000;
        this._buildCooldown = Math.max(0.08, Math.min(0.6, took * 2.5));
      }
    }

    animateLakes(dt) {
      this.waterTime = (this.waterTime || 0) + dt;
      const t = this.waterTime;
      for (const lake of this.lakes.values()) {
        if (!lake.tex) continue;
        const surge = 1 + 0.3 * Math.sin(t * 0.4 + lake.phase);
        const wv = this.windVec || { x: 0, z: 0 };
        lake.tex.offset.x += (lake.flow.x * surge + wv.x * 0.6) * dt * 0.05;
        lake.tex.offset.y -= (lake.flow.z * surge + wv.z * 0.6) * dt * 0.05;
        const waves = 1 + Math.min(3, (this.windMag || 0) * 0.35);
        lake.top.position.y = lake.level + (Math.sin(t * 1.3 + lake.phase) * 0.03 + Math.sin(t * 2.7 + lake.phase * 2) * 0.012) * waves;
      }
    }

    getCurrent(x, z) {
      const lake = this.getWater(x, z);
      if (!lake) return null;
      const t = this.waterTime || 0;
      const surge = 1 + 0.3 * Math.sin(t * 0.4 + lake.phase);
      const dx = x - lake.x;
      const dz = z - lake.z;
      const r = Math.hypot(dx, dz) || 1;
      const swirl = 0.35 * (1 - Math.min(1, r / lake.r)) + 0.1;
      return {
        x: lake.flow.x * surge + (-dz / r) * swirl,
        z: lake.flow.z * surge + (dx / r) * swirl,
        lake
      };
    }

    getWater(x, z) {
      if (IMG_MAP) {
        if (!isWaterAt(x, z)) return null;
        if (!this._sea) this._sea = { x: 0, z: 0, r: 1e9, level: SEA_LEVEL, flow: { x: 0.25, z: 0.1 }, phase: 0 };
        return this._sea;
      }
      for (const lake of this.lakes.values()) {
        if (Math.hypot(x - lake.x, z - lake.z) < lake.r) return lake;
      }
      return null;
    }

    getSurface(x, z) {
      if (this.getWater(x, z)) return 'water';
      const half = WORLD_HALF;
      if (IMG_MAP) {
        if (Math.abs(x) > half || Math.abs(z) > half) return 'dirt';
        const u = mapUrban(x, z);
        if (u > 0.5) return 'concrete';
        return terrainH(x, z) < 0.5 ? 'dirt' : 'grass';
      }
      if (Math.abs(x) > half || Math.abs(z) > half) return 'dirt';
      const nearLine = (v) => {
        const k = Math.round((v + half) / CHUNK_SIZE);
        return Math.abs(v - (-half + k * CHUNK_SIZE)) < 6.5;
      };
      if (nearLine(x) || nearLine(z)) return 'asphalt';
      const cell = this.worldToCell(x, z);
      const district = districtFor(cell.cx, cell.cz);
      if (district === 'urban') return 'concrete';
      if (district === 'military') return 'gravel';
      if (district === 'industrial') return 'concrete';
      if (district === 'forest') return 'grass';
      return Math.abs(Math.sin(x * 0.07) + Math.cos(z * 0.05)) > 1.1 ? 'dirt' : 'grass';
    }

    getZone(x, z) {
      if (IMG_MAP) {
        if (isWaterAt(x, z)) return 'MAR ABIERTO';
        const place = COSTA && costaPlaces ? costaPlaces.costaPlaceNameAt(x, z) : null;
        return (place || zoneNameAt(x, z) || 'TIERRAS DEL INTERIOR').toUpperCase();
      }
      if (Math.hypot(x - 480, z + 520) < 240) return 'AEROPUERTO · ZONA RESTRINGIDA';
      if (Math.hypot(x + 520, z - 520) < 180) return 'BASE MILITAR';
      const distance = Math.hypot(x, z);
      if (distance < 230) return 'CENTRO URBANO';
      if (x < -280 && z > 100) return 'DISTRITO INDUSTRIAL';
      if (distance > 620) return 'BOSQUE PERIFÉRICO';
      return 'AFUERAS';
    }

    get loadedElements() {
      let total = 0;
      for (const chunk of this.chunks.values()) total += chunk.elementCount;
      return total;
    }
  }

  const streaming = new StreamingWorld();
  const landmarks = { turrets: [], jets: [], zones: [] };
  let generated = false, generating = null;
  const nextFrame = () => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));

  // Genera el mundo elegido poco a poco. onProgress(0..1, texto)
  const generate = (onProgress = () => {}) => {
    if (generated) return Promise.resolve();
    if (generating) return generating;
    generating = (async () => {
      onProgress(0.02, 'Moldeando el terreno…');
      await nextFrame();
      terrainH(0, 0); // calcula la rejilla fina del relieve (una sola vez)
      await nextFrame();
      buildTerrainMeshes();
      onProgress(0.15, 'Levantando el sector…');
      await nextFrame();
      await streaming.generateStart((f, n, total) => onProgress(0.15 + 0.7 * f, `Generando sectores… ${n}/${total}`));
      if (!IMG_MAP) {
        onProgress(0.9, 'Colocando puntos de interés…');
        await nextFrame();
        try { Object.assign(landmarks, buildLandmarks(scene, streaming)); } catch (error) { console.warn('landmarks:', error); }
      } else {
        onProgress(0.9, 'Colocando zonas del mapa…');
        await nextFrame();
        try { buildMapZoneLandmarks(scene, streaming); } catch (error) { console.warn('zonas:', error); }
        if (COSTA) {
          onProgress(0.94, 'Colocando lugares de Costa Ceniza…');
          await nextFrame();
          try {
            costaPlaces = await import('./costa-ceniza-places.js');
            costaPlaces.buildCostaCeniza(THREE, scene, streaming, terrainH, isWaterAt, SEA_LEVEL);
          } catch (error) { console.warn('costa ceniza:', error); }
        }
      }
      generated = true;
      onProgress(1, 'Mundo listo');
    })();
    return generating;
  };

  return {
    get generated() { return generated; },
    generate,
    colliders: streaming.colliders,
    platforms: streaming.platforms,
    zombieSpawns,
    moon,
    dust,
    hemi,
    streaming,
    landmarks,
    worldSize: WORLD_HALF * 2,
    chunkSize: CHUNK_SIZE,
    update: (position, dt) => streaming.update(position, dt),
    getZone: (x, z) => streaming.getZone(x, z),
    getSurface: (x, z) => streaming.getSurface(x, z),
    getWater: (x, z) => streaming.getWater(x, z),
    getCurrent: (x, z) => streaming.getCurrent(x, z)
  };
}
