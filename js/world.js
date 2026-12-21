import * as THREE from 'three';
import { CONFIG } from './config.js';
import { buildLandmarks } from './landmarks.js';
import { terrainH } from './terrain.js';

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
    textureCache.set('dirt', canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = '#3b4038';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 3200; i++) {
        const v = 40 + Math.random() * 45;
        ctx.fillStyle = `rgba(${v},${v + 3},${v - 3},${0.15 + Math.random() * 0.3})`;
        const r = 0.5 + Math.random() * 3;
        ctx.fillRect(Math.random() * s, Math.random() * s, r, r);
      }
    }, 80, 80));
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
    textureCache.set('asphalt', canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = '#242827';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) {
        const c = 30 + Math.random() * 30;
        ctx.fillStyle = `rgba(${c},${c + 1},${c},.4)`;
        ctx.fillRect(Math.random() * s, Math.random() * s, 1.2, 1.2);
      }
      ctx.strokeStyle = 'rgba(195,185,145,.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([18, 20]);
      ctx.beginPath();
      ctx.moveTo(s / 2, 0);
      ctx.lineTo(s / 2, s);
      ctx.stroke();
    }, 2, 16));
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
const CROWN_GEO = new THREE.ConeGeometry(2.4, 5.5, 7);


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
  for (let i = 0; i < 9000; i++) {
    const v = Math.random() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${0.03 + Math.random() * 0.05})`;
    g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 1 + Math.random() * 2);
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
    const m = new THREE.MeshStandardMaterial({
      map: t.map, emissiveMap: t.emissiveMap, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.05,
      bumpMap: t.bumpMap, bumpScale: 1.6, roughness: 0.9, metalness: 0.04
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
  lod.position.set(x, 0, z);
  const detailed = new THREE.Group();

  const wallMat = getFacadeMaterial(tone);
  const bodyGeo = facadeGeometry(w, h, d);
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.scale.set(w, h, d);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  detailed.add(body);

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
  group.position.set(x, 0, z);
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
  const crownMat = getMaterial('crown', () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }));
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
    tint.setHSL(0.27 + rng() * 0.07, 0.3 + rng() * 0.15, 0.14 + rng() * 0.1);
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

  group.position.set(x, 0, z);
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

  group.position.set(x, 0, z);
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

  group.position.set(x, 0, z);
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

export function buildWorld(scene) {
  scene.background = new THREE.Color('#151c1b');
  scene.fog = new THREE.FogExp2('#151c1b', 0.0072);

  const hemi = new THREE.HemisphereLight('#829aa0', '#252017', 1.15);
  scene.add(hemi);

  const moon = new THREE.DirectionalLight('#d9e4d6', 2.0);
  moon.position.set(-48, 70, 26);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.left = -72;
  moon.shadow.camera.right = 72;
  moon.shadow.camera.top = 72;
  moon.shadow.camera.bottom = -72;
  moon.shadow.camera.near = 10;
  moon.shadow.camera.far = 180;
  moon.shadow.bias = -0.0005;
  scene.add(moon);

  const groundSize = WORLD_HALF * 2 + 400;
  const groundGeo = new THREE.PlaneGeometry(groundSize, groundSize, 192, 192);
  {
    // relieve: ondulaciones y colinas (z local = altura; tras girar el plano, z local pasa a ser y)
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, terrainH(pos.getX(i), -pos.getY(i)));
    groundGeo.computeVertexNormals();
  }
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ map: getDirtTexture(), roughness: 1, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const roadMat = new THREE.MeshStandardMaterial({ map: getAsphaltTexture(), roughness: 0.95, metalness: 0.04 });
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
  scene.add(mountains);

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
      const start = this.worldToCell(0, 16);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          this.buildChunk(start.cx + dx, start.cz + dz);
        }
      }
      this.centerCell = start;
      this.refreshQueue(start.cx, start.cz);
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
      const cleared = LANDMARK_ZONES.some((zn) => Math.hypot(center.x - zn.x, center.z - zn.z) < zn.r);
      const district = cleared ? 'cleared' : districtFor(cx, cz);
      const colliderBoxes = [];
      const toneList = ['#505951', '#5d5d52', '#4a5553', '#61594e', '#46514b'];
      let elementCount = 0;

      const addCollider = (x, z, w, d, h) => {
        const box = new THREE.Box3(
          new THREE.Vector3(x - w / 2, 0, z - d / 2),
          new THREE.Vector3(x + w / 2, h + 1.5, z + d / 2)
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
          if (distToSpawn > 26 && distToVehicle > 24 && Math.abs(x) > 22) {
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
          const factory = makeFactory(x, z, w, d, h, rng);
          group.add(factory);
          addCollider(x, z, w, d, h + 6);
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
          const barrack = makeMilitaryBarracks(bx, bz, bw, bd, bh);
          group.add(barrack);
          addCollider(bx, bz, bw + 1.2, bd + 1.2, bh + 2);
          elementCount++;
        }

        // Torres de vigilancia en esquinas
        for (const [tx, tz] of [[-45, -45], [45, 45]]) {
          const tower = makeWatchTower(center.x + tx, center.z + tz);
          group.add(tower);
          addCollider(center.x + tx, center.z + tz, 4.0, 4.0, 12);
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
          if (Math.hypot(x, z - 16) > 26 && Math.abs(x) > 18) {
            const b = makeBuilding(x, z, w, d, h, toneList[Math.floor(rng() * toneList.length)]);
            group.add(b);
            addCollider(x, z, w, d, h);
            elementCount++;
          }
        }
      }

      let lake = null;
      if (district === 'forest' && !(cx === this.worldToCell(0, 16).cx && cz === this.worldToCell(0, 16).cz) && rng() < 0.45) {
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
      const placedTrees = makeTreeInstances(rng, treeCount, local, center, (tx, tz, ts) => addCollider(tx, tz, 0.9 * ts, 0.9 * ts, 6), avoidLake);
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
        car.position.set(cxPos, terrainH(cxPos, czPos), czPos);
        car.rotation.y = rng() * Math.PI;
        group.add(car);
        addCollider(cxPos, czPos, 2.4, 4.4, 2.0);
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
        light.position.set(px, terrainH(px, pz), pz);
        group.add(light);
        addCollider(px, pz, 0.4, 0.4, 6.0);
        elementCount++;
      }

      this.chunkGroup.add(group);
      this.chunks.set(key, { group, colliderBoxes, cx, cz, elementCount });
      this.loadedCount = this.chunks.size;
      this.maxLoaded = Math.max(this.maxLoaded, this.loadedCount);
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
      this.chunkGroup.remove(chunk.group);
      this.chunks.delete(key);
      this.loadedCount = this.chunks.size;
    }

    refreshQueue(cx, cz) {
      this.queue = [];
      for (let dz = -VIEW_RADIUS; dz <= VIEW_RADIUS; dz++) {
        for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx++) {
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
      this.timer += dt;
      this.animateLakes(dt);
      const cell = this.worldToCell(playerPosition.x, playerPosition.z);
      if (!this.centerCell || cell.cx !== this.centerCell.cx || cell.cz !== this.centerCell.cz) {
        this.centerCell = cell;
        this.refreshQueue(cell.cx, cell.cz);
        for (const [key, chunk] of this.chunks) {
          if (Math.abs(chunk.cx - cell.cx) > VIEW_RADIUS + 1 || Math.abs(chunk.cz - cell.cz) > VIEW_RADIUS + 1) {
            this.unloadChunk(key);
          }
        }
      }

      if (this.queue.length > 0 && this.timer > 0.08) {
        this.timer = 0;
        const next = this.queue.shift();
        this.buildChunk(next.cx, next.cz);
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
      for (const lake of this.lakes.values()) {
        if (Math.hypot(x - lake.x, z - lake.z) < lake.r) return lake;
      }
      return null;
    }

    getSurface(x, z) {
      if (this.getWater(x, z)) return 'water';
      const half = WORLD_HALF;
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
  const landmarks = buildLandmarks(scene, streaming);

  return {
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
