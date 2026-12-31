import * as THREE from 'three';
import { SURVIVORS } from './survivors-data.js';
import { ZOMBIE_TYPES } from './config.js';
import { addRealism } from './realism.js';
import { fixMaterials, decorateSurvivor } from './detail-pack.js';
import { createV7Survivor } from './personajes-v7.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...extra });

// Textura procedural para músculos / piel realista
function createSkinTexture(baseHex, shadeHex) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = shadeHex;
  for (let i = 0; i < 400; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Textura procedural para piel podrida y carne putrefacta de zombi
function createZombieSkinTexture(baseHex) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  // Manchas de sangre seca y venas necrosadas
  ctx.fillStyle = 'rgba(110, 20, 15, 0.45)';
  for (let i = 0; i < 28; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Venas oscuras
  ctx.strokeStyle = 'rgba(25, 35, 20, 0.6)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * 128, Math.random() * 128);
    ctx.lineTo(Math.random() * 128, Math.random() * 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


// Rostro común: cuello, orejas, nariz, cejas y boca (detalle sobre la cabeza ya creada)
function addFace(group, head, skinMat, opts = {}) {
  const y = head.position.y;
  const R = opts.r || 0.19;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.36, R * 0.42, 0.16, 20), skinMat);
  neck.position.set(0, y - R * 1.0, 0);
  neck.castShadow = true;
  group.add(neck);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(R * 0.2, 12, 10), skinMat);
    ear.scale.set(0.45, 1, 0.8);
    ear.position.set(s * R * 0.97, 0, -0.005);
    head.add(ear);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(R * 0.36, R * 0.045, R * 0.05), opts.browMat);
    brow.position.set(s * R * 0.36, R * 0.27, R * 0.9);
    brow.rotation.z = s * (opts.browTilt ?? -0.08);
    head.add(brow);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(R * 0.1, R * 0.28, 10), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -R * 0.05, R * 0.98);
  head.add(nose);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(R * 0.34, R * 0.04, R * 0.04), opts.mouthMat);
  mouth.position.set(0, -R * 0.38, R * 0.9);
  head.add(mouth);
}


// ---------------------------------------------------------------------------------------------
// Personajes apocalípticos (GLB convertido): 7 mallas por personaje en vez de ~80, con pivotes para animar
const SURV_KIND = { male_athletic: 'h01', fighter_male: 'h01', female_student: 'mujer', student_female: 'mujer', tactical: 'h02', soldier: 'h02' };
const _dec = (b, T) => { const s = atob(b), u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k); return new T(u.buffer); };
const _geoCache = new Map();
function survivorGeo(kind, name) {
  const key = kind + ':' + name;
  if (_geoCache.has(key)) return _geoCache.get(key);
  const d = SURVIVORS[kind][name];
  const p16 = _dec(d.p, Int16Array), n8 = _dec(d.n, Int8Array), c8 = _dec(d.c, Uint8Array), idx = _dec(d.i, Uint16Array);
  const P = new Float32Array(p16.length), N = new Float32Array(n8.length), C = new Float32Array(c8.length);
  for (let k = 0; k < P.length; k++) { const v = p16[k] / 10000; P[k] = Number.isFinite(v) ? v : 0; }
  for (let k = 0; k < N.length; k++) N[k] = n8[k] / 127;
  for (let k = 0; k < C.length; k++) C[k] = c8[k] / 255;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  _geoCache.set(key, geo);
  return geo;
}

function createApocalypseSurvivor(kind, gender) {
  const data = SURVIVORS[kind];
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04 });
  const pivotOf = (name) => {
    const d = data[name];
    if (!d) return null;
    const piv = new THREE.Group();
    piv.name = name;
    piv.position.set(d.pivot[0], d.pivot[1], d.pivot[2]);
    const mesh = new THREE.Mesh(survivorGeo(kind, name), mat);
    mesh.castShadow = true;
    piv.add(mesh);
    group.add(piv);
    return piv;
  };
  const torso = pivotOf('torso');
  const head = pivotOf('head');
  let hair = null;
  if (data.hair && head) {
    hair = new THREE.Mesh(survivorGeo(kind, 'hair'), mat);
    hair.castShadow = true;
    head.add(hair);
  }
  const arms = [pivotOf('armR'), pivotOf('armL')];   // [0] lado -X, [1] lado +X (el arma va en [1])
  const legs = [pivotOf('legR'), pivotOf('legL')];
  group.userData.parts = { torso, head, hair, arms, legs, pack: null, pecs: null, gender };
  group.userData.noRecolor = true;
  group.userData.kind = kind;
  return group;
}



// Estilo 8 bits: caras planas, colores por bloques y textura pixelada
let _pixTex = null;
function pixelTexture() {
  if (_pixTex) return _pixTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const ctx = cv.getContext('2d');
  const shades = ['#ffffff', '#e8e8e8', '#d4d4d4', '#f4f4f4'];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    ctx.fillStyle = shades[(x * 7 + y * 13) % shades.length];
    ctx.fillRect(x, y, 1, 1);
  }
  _pixTex = new THREE.CanvasTexture(cv);
  _pixTex.magFilter = THREE.NearestFilter;
  _pixTex.minFilter = THREE.NearestFilter;
  _pixTex.wrapS = _pixTex.wrapT = THREE.RepeatWrapping;
  _pixTex.repeat.set(3, 3);
  return _pixTex;
}
function pixelate8bit(group) {
  // Acabado realista: sombreado suave, materiales fisicos y detalle de tela/piel
  group.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry && o.geometry.attributes && o.geometry.attributes.position) {
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count * 3; i++) if (!Number.isFinite(pos.array[i])) pos.array[i] = 0;
      pos.needsUpdate = true;
      try { o.geometry.computeVertexNormals(); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere(); } catch (e) {}
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || m.isMeshBasicMaterial) continue;
      m.flatShading = true;
      if (m.map) { m.map.magFilter = THREE.NearestFilter; m.map.minFilter = THREE.NearestFilter; m.map.anisotropy = 4; }
      m.roughness = 0.62; m.metalness = 0.08;
      if ('envMapIntensity' in m) m.envMapIntensity = 0.7;
      m.needsUpdate = true;
    }
    o.castShadow = true; o.receiveShadow = true;
  });
  return group;
}

// Personajes con estilo de las imagenes de Yumi, construidos en 3D con cajas low-poly
function createStyledSurvivor(kind) {
  const group = new THREE.Group();
  const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0.08, flatShading: true });
  const box = (parent, w, h, d, c, x, y, z, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c));
    m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true;
    parent.add(m); return m;
  };
  const cone = (parent, r, h, c, x, y, z, rz = 0) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), M(c));
    m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true;
    parent.add(m); return m;
  };
  const torso = new THREE.Group(); group.add(torso);
  const head = new THREE.Group(); head.position.y = 1.52; group.add(head);
  const arms = [], legs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * 0.29, 1.4, 0); group.add(arm); arms.push(arm);
    const leg = new THREE.Group(); leg.position.set(side * 0.11, 0.88, 0); group.add(leg); legs.push(leg);
  }
  let hair = null;
  if (kind === 'oficinista') {
    // Camisa clara arremangada, corbata verde, pantalon oscuro, zapatos cafés
    box(torso, 0.46, 0.62, 0.26, '#d8d5c4', 0, 1.18, 0);
    box(torso, 0.48, 0.1, 0.28, '#c9c6b4', 0, 1.46, 0);
    box(torso, 0.09, 0.52, 0.03, '#23402e', 0, 1.2, 0.145);
    box(torso, 0.42, 0.16, 0.25, '#2b2f36', 0, 0.86, 0);
    box(head, 0.3, 0.36, 0.3, '#d99a6c', 0, 0.16, 0);
    hair = box(head, 0.34, 0.14, 0.34, '#2a1c14', 0, 0.38, -0.01);
    box(head, 0.34, 0.1, 0.06, '#2a1c14', 0.03, 0.3, 0.16);
    for (const side of [-1, 1]) {
      box(head, 0.05, 0.07, 0.02, '#16110e', side * 0.08, 0.18, 0.16);
      const arm = arms[side < 0 ? 0 : 1];
      box(arm, 0.15, 0.3, 0.17, '#d8d5c4', side * 0.03, -0.16, 0);
      box(arm, 0.12, 0.34, 0.13, '#d99a6c', side * 0.04, -0.46, 0);
      box(arm, 0.12, 0.14, 0.13, '#d99a6c', side * 0.04, -0.68, 0);
      const leg = legs[side < 0 ? 0 : 1];
      box(leg, 0.18, 0.78, 0.2, '#2b2f36', 0, -0.4, 0);
      box(leg, 0.17, 0.1, 0.3, '#6b4630', 0, -0.83, 0.05);
    }
  } else if (kind === 'leo' || kind === 'urbano') {
    // Chico pixel: pelo rizado cafe, playera negra, pantalon gris ancho, tenis blanco y negro
    box(torso, 0.5, 0.6, 0.28, '#1b1c1e', 0, 1.18, 0);
    box(torso, 0.46, 0.16, 0.27, '#6e7278', 0, 0.86, 0);
    box(head, 0.3, 0.36, 0.3, '#e8b48c', 0, 0.16, 0);
    hair = box(head, 0.38, 0.22, 0.38, '#3a2417', 0, 0.4, -0.01);
    for (const [hx, hz] of [[-0.14, 0.1], [0, 0.14], [0.14, 0.1], [-0.16, -0.08], [0.16, -0.08]]) {
      box(head, 0.14, 0.14, 0.14, '#45301f', hx, 0.48, hz);
    }
    for (const side of [-1, 1]) {
      box(head, 0.06, 0.08, 0.02, '#2e2a24', side * 0.08, 0.18, 0.16);
      const arm = arms[side < 0 ? 0 : 1];
      box(arm, 0.19, 0.26, 0.2, '#1b1c1e', side * 0.04, -0.14, 0);
      box(arm, 0.17, 0.42, 0.18, '#e8b48c', side * 0.05, -0.46, 0);
      if (side > 0) box(arm, 0.18, 0.07, 0.19, '#101114', side * 0.05, -0.62, 0);
      box(arm, 0.14, 0.15, 0.15, '#e8b48c', side * 0.05, -0.72, 0);
      const leg = legs[side < 0 ? 0 : 1];
      box(leg, 0.24, 0.8, 0.26, '#767b82', 0, -0.4, 0);
      box(leg, 0.2, 0.1, 0.34, '#17181d', 0, -0.84, 0.05);
      box(leg, 0.21, 0.05, 0.35, '#f2f2f2', 0, -0.9, 0.05);
    }
  } else if (kind === 'kai' || kind === 'aria' || kind === 'tactico') {
    box(torso, 0.5, 0.62, 0.3, '#2e3436', 0, 1.18, 0);
    box(torso, 0.44, 0.42, 0.08, '#1c2022', 0, 1.2, 0.17);
    box(torso, 0.4, 0.5, 0.14, '#3a4145', 0, 1.18, -0.22);
    box(torso, 0.46, 0.16, 0.27, '#22282a', 0, 0.86, 0);
    box(head, 0.3, 0.36, 0.3, '#d99a6c', 0, 0.16, 0);
    box(head, 0.32, 0.18, 0.32, '#14161a', 0, 0.02, 0.02);
    hair = box(head, 0.38, 0.24, 0.38, '#101216', 0, 0.42, -0.01);
    for (const [hx,hz] of [[-0.15,0.1],[0,0.15],[0.15,0.1],[-0.17,-0.08],[0.17,-0.08],[0,-0.16]]) box(head,0.15,0.16,0.15,'#1a1d22',hx,0.52,hz);
    for (const side of [-1,1]) {
      box(head, 0.06, 0.08, 0.02, '#0c0d10', side*0.08, 0.22, 0.16);
      const arm = arms[side<0?0:1];
      box(arm, 0.18, 0.55, 0.2, '#2e3436', side*0.04, -0.3, 0);
      box(arm, 0.13, 0.16, 0.14, '#d99a6c', side*0.05, -0.68, 0);
      const leg = legs[side<0?0:1];
      box(leg, 0.2, 0.78, 0.23, '#262c2e', 0, -0.4, 0);
      box(leg, 0.19, 0.11, 0.32, '#14161a', 0, -0.84, 0.05);
    }
    if (kind === 'aria') { box(torso,0.52,0.5,0.32,'#5b3a8c',0,1.22,0); box(head,0.42,0.85,0.1,'#24182e',0,-0.08,-0.19); for(const side of[-1,1]) box(head,0.1,0.65,0.1,'#24182e',side*0.22,-0.02,0.03); }
  } else {
    // Elfa pixel art nueva: pelo rubio largo, cuernitos, orejas puntiagudas, sueter salvia, abrigo negro, medias
    box(torso, 0.42, 0.66, 0.25, '#93a583', 0, 1.16, 0);
    box(torso, 0.46, 0.14, 0.27, '#7d8f70', 0, 0.86, 0);
    for (const side of [-1, 1]) {
      box(torso, 0.1, 0.95, 0.3, '#1c1f26', side * 0.27, 1.02, -0.02);
      const arm = arms[side < 0 ? 0 : 1];
      box(arm, 0.16, 0.42, 0.18, '#1c1f26', side * 0.05, -0.22, 0);
      box(arm, 0.11, 0.3, 0.12, '#f5cbaf', side * 0.06, -0.56, 0);
      const leg = legs[side < 0 ? 0 : 1];
      box(leg, 0.15, 0.3, 0.17, '#f5cbaf', 0, -0.16, 0);
      box(leg, 0.16, 0.52, 0.18, '#17181d', 0, -0.56, 0);
      box(leg, 0.16, 0.1, 0.28, '#101114', 0, -0.84, 0.04);
    }
    box(torso, 0.5, 0.7, 0.06, '#1c1f26', 0, 1.05, -0.17);
    box(head, 0.3, 0.34, 0.29, '#f7d7bd', 0, 0.16, 0);
    hair = box(head, 0.38, 0.2, 0.36, '#f2b84b', 0, 0.38, -0.02);
    box(head, 0.4, 0.75, 0.08, '#f2b84b', 0, -0.05, -0.18);
    for (const side of [-1, 1]) {
      box(head, 0.09, 0.55, 0.09, '#f2b84b', side * 0.2, 0.02, 0.05);
      cone(head, 0.055, 0.18, '#1c1f26', side * 0.13, 0.55, 0, side * -0.25);
      cone(head, 0.05, 0.2, '#f7d7bd', side * 0.22, 0.2, 0, side * -1.25);
      box(head, 0.06, 0.1, 0.02, '#2a2030', side * 0.08, 0.18, 0.155);
    }
  }
  const handR=new THREE.Group(); handR.position.set(0.05,-0.72,0.08); arms[1].add(handR); const handL=new THREE.Group(); handL.position.set(-0.05,-0.72,0.08); arms[0].add(handL); group.userData.parts = { torso, head, hair, arms, legs, handR, handL, pack: null, pecs: null, gender: kind };
  group.userData.noRecolor = true;
  return group;
}

export function createSurvivor(colors = {}) {
  // v62.200: ids/géneros viejos (partidas guardadas, multijugador) también
  // son Leo/Kai/Aria/Elfa; nunca el muñeco genérico que Yumi no reconoce.
  const ALIAS = { fighter_male: 'leo', male_athletic: 'leo', soldier: 'kai',
    tactical: 'kai', student_female: 'elfa', female_student: 'elfa' };
  const gender = ALIAS[colors.gender] || colors.gender || 'leo';
  if (['leo','kai','aria','elfa'].includes(gender)) return createV7Survivor(gender);
  if (['oficinista','demonia','urbano','tactico'].includes(gender)) return pixelate8bit(createStyledSurvivor(gender));
  const apoc = SURV_KIND[gender];
  if (apoc && SURVIVORS[apoc]) return pixelate8bit(createApocalypseSurvivor(apoc, gender));
  const group = new THREE.Group();

  const skinColor = colors.skin || '#e0a986';
  const hairColor = colors.hairColor || '#241a14';
  const shirtColor = colors.shirt || '#c42b2b';
  const pantsColor = colors.pants || '#b82424';
  const accentColor = colors.accent || '#ffffff';

  const skinMap = createSkinTexture('#ffffff', '#d9d9d9');
  skinMap.wrapS = skinMap.wrapT = THREE.RepeatWrapping;
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    map: skinMap,
    roughness: 0.55,
    metalness: 0.02
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    roughness: 0.88,
    metalness: 0.02
  });
  const shirtMat = mat(shirtColor, { roughness: 0.85 });
  const pantsMat = mat(gender === 'female_student' ? '#4b5a3a' : pantsColor, { roughness: 0.85 });
  const accentMat = mat(accentColor, { roughness: 0.5, metalness: 0.1 });
  const darkMat = mat('#121512', { roughness: 0.75 });
  const sockMat = mat('#f2f4ec', { roughness: 0.85 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#16110e' });

  let torso, head, hair;
  const arms = [];
  const legs = [];
  let pack = null;

  if (gender === 'female_student') {
    // ========================================================
    // MODELO FEMENINO ANIME: AOI (Camiseta amarilla, falda plisada verde, calcetas altas)
    // Exacta a la imagen de referencia (Chica anime castaña)
    // ========================================================
    torso = new THREE.Group();

    // Top ajustado de tirantes (los hombros y los brazos quedan al aire)
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.2, 22), skinMat);
    chest.position.y = 1.34;
    chest.castShadow = true;
    torso.add(chest);
    const topBody = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.148, 0.3, 22), shirtMat);
    topBody.position.y = 1.2;
    topBody.castShadow = true;
    torso.add(topBody);
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.05), shirtMat);
      strap.position.set(s * 0.085, 1.4, 0.03);
      torso.add(strap);
      const strapBack = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.05), shirtMat);
      strapBack.position.set(s * 0.085, 1.4, -0.05);
      torso.add(strapBack);
    }

    // Busto de proporción natural
    const bustGroup = new THREE.Group();
    bustGroup.position.set(0, 1.26, 0.1);
    for (const s of [-1, 1]) {
      const bust = new THREE.Mesh(new THREE.SphereGeometry(0.078, 20, 14), shirtMat);
      bust.position.set(s * 0.066, 0, 0);
      bust.scale.set(1, 0.9, 1.1);
      bustGroup.add(bust);
    }
    torso.add(bustGroup);

    // Cintura y cadera con pantalón militar
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.165, 0.2, 22), shirtMat);
    waist.position.y = 1.0;
    waist.castShadow = true;
    torso.add(waist);
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.185, 0.2, 22), pantsMat);
    hips.position.y = 0.86;
    hips.castShadow = true;
    torso.add(hips);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.045, 22), darkMat);
    belt.position.y = 0.955;
    torso.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.02), mat('#a9a28a', { metalness: 0.6, roughness: 0.4 }));
    buckle.position.set(0, 0.955, 0.175);
    torso.add(buckle);
    group.add(torso);

    // Cabeza anime esculpida
    head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 20, 14), skinMat);
    head.position.y = 1.62;
    head.scale.set(0.92, 1.05, 0.94);
    head.castShadow = true;
    group.add(head);

    addFace(group, head, skinMat, { r: 0.185, browMat: hairMat, mouthMat: mat('#b8665c', { roughness: 0.6 }), browTilt: 0.06 });
    // Ojos anime castaños oscuros
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.055), eyeMat);
      eye.position.set(s * 0.065, 1.62, 0.175);
      head.add(eye);
    }

    // Cabello largo castaño oscuro con flequillo y melena hasta la cintura
    hair = new THREE.Group();
    const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.205, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), hairMat);
    hairBase.position.set(0, 1.64, -0.01);
    hair.add(hairBase);

    // Melena larga por la espalda
    const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 0.72, 22), hairMat);
    hairBack.position.set(0, 1.30, -0.12);
    hairBack.rotation.x = 0.12;
    hair.add(hairBack);

    // Mechones laterales anime que caen al frente
    for (const s of [-1, 1]) {
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, 0.48, 22), hairMat);
      strand.position.set(s * 0.16, 1.44, 0.09);
      hair.add(strand);
    }
    group.add(hair);

    // Brazos esbeltos al aire
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.225, 1.38, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.043, 0.26, 18), skinMat);
      upper.position.y = -0.12;
      upper.castShadow = true;
      pivot.add(upper);
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.3, 18), skinMat);
      forearm.position.y = -0.38;
      forearm.castShadow = true;
      pivot.add(forearm);
      const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.05, 14), darkMat);
      wrist.position.y = -0.52;
      pivot.add(wrist);
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.043, 14, 12), skinMat);
      elbow.position.y = -0.25;
      pivot.add(elbow);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.085, 0.032), skinMat);
      hand.position.y = -0.6;
      pivot.add(hand);
      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.05, 0.016), skinMat);
        finger.position.set(-0.026 + f * 0.0175, -0.665, 0);
        pivot.add(finger);
      }
      group.add(pivot);
      arms.push(pivot);
    }

    // Piernas con pantalón militar de bolsillos y botas de combate negras
    const cargoMat = mat('#3f4b30', { roughness: 0.9 });
    const bootMat = mat('#151412', { roughness: 0.7 });
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.1, 0.76, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.07, 0.38, 20), pantsMat);
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      pivot.add(thigh);
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.1), cargoMat);
      pocket.position.set(side * 0.085, -0.2, 0.0);
      pivot.add(pocket);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.4, 20), pantsMat);
      shin.position.y = -0.55;
      shin.castShadow = true;
      pivot.add(shin);
      const bootTop = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.062, 0.2, 18), bootMat);
      bootTop.position.y = -0.66;
      pivot.add(bootTop);
      for (let k = 0; k < 4; k++) {
        const lace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.008, 0.012), mat('#cfcfc4'));
        lace.position.set(0, -0.6 - k * 0.035, 0.062);
        pivot.add(lace);
      }
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.09, 0.27), bootMat);
      boot.position.set(0, -0.745, 0.05);
      boot.castShadow = true;
      pivot.add(boot);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.28), mat('#2a2a28', { roughness: 0.9 }));
      sole.position.set(0, -0.8, 0.05);
      pivot.add(sole);
      // cuchillo de combate enfundado en el muslo derecho
      if (side === 1) {
        const sheath = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 0.055), darkMat);
        sheath.position.set(0.1, -0.24, 0.0);
        pivot.add(sheath);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.035), mat('#c8cdd0', { metalness: 0.85, roughness: 0.25 }));
        blade.position.set(0.1, -0.095, 0.0);
        pivot.add(blade);
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.012, 0.06), darkMat);
        guard.position.set(0.1, -0.125, 0.0);
        pivot.add(guard);
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.1, 10), mat('#1b1b1a', { roughness: 0.9 }));
        grip.position.set(0.1, -0.06, 0.0);
        pivot.add(grip);
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.07), darkMat);
        strap.position.set(0.1, -0.15, 0.0);
        pivot.add(strap);
      }
      group.add(pivot);
      legs.push(pivot);
    }

  } else {
    // ========================================================
    // MODELO MASCULINO LUCHADOR ANIME: REN (Físico atlético en V, abdomen marcado, vendas de boxeo)
    // Exacto a la imagen de referencia (Luchador de boxeo anime)
    // ========================================================
    torso = new THREE.Group();

    // Espalda ancha en V y pectorales marcados
    const upperTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.205, 0.46, 22), skinMat);
    upperTorso.position.y = 1.34;
    upperTorso.castShadow = true;
    torso.add(upperTorso);

    // Pectorales esculpidos con suspensión física
    const pecsGroup = new THREE.Group();
    pecsGroup.position.set(0, 1.42, 0.17);
    for (const s of [-1, 1]) {
      const pec = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 14), skinMat);
      pec.scale.set(1.15, 0.86, 0.62);
      pec.position.set(s * 0.115, 0, 0.01);
      pec.rotation.z = s * -0.1;
      pecsGroup.add(pec);
    }
    // dorsales anchos (espalda en V) y trapecios
    for (const s of [-1, 1]) {
      const lat = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), skinMat);
      lat.scale.set(0.95, 1.5, 0.55);
      lat.position.set(s * 0.18, 1.28, -0.1);
      lat.rotation.z = s * 0.28;
      torso.add(lat);
      const trap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), skinMat);
      trap.scale.set(1.2, 0.7, 0.8);
      trap.position.set(s * 0.12, 1.55, -0.02);
      torso.add(trap);
    }
    torso.add(pecsGroup); if (false) {
    }

    // Abdomen definido de 6 paquetes (Six-pack)
    const abs = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.185, 0.32, 22), skinMat);
    abs.position.y = 1.02;
    abs.castShadow = true;
    torso.add(abs);

    for (let r = 0; r < 4; r++) {
      for (const s of [-1, 1]) {
        const ab = new THREE.Mesh(new THREE.SphereGeometry(0.052, 20, 14), skinMat);
        ab.scale.set(1.15, 0.85, 0.55);
        ab.position.set(s * 0.058, 1.17 - r * 0.075, 0.16);
        torso.add(ab);
      }
    }

    // Shorts rojos de boxeo con cordón blanco y elástico
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.29, 0.34, 22), pantsMat);
    shorts.position.y = 0.81;
    shorts.castShadow = true;
    torso.add(shorts);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.06, 24), mat('#8d1c1c', { roughness: 0.8 }));
    band.position.y = 0.975;
    torso.add(band);
    // Franjas laterales blancas características de los shorts de boxeo
    for (const s of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.30, 0.14), accentMat);
      stripe.position.set(s * 0.24, 0.81, 0);
      torso.add(stripe);
    }
    // Cordón blanco en la cintura
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 22), accentMat);
    cord.position.set(0, 0.94, 0.22);
    torso.add(cord);

    group.add(torso);

    // Cabeza anime masculina definida
    head = new THREE.Mesh(new THREE.SphereGeometry(0.205, 20, 14), skinMat);
    head.position.y = 1.68;
    head.castShadow = true;
    group.add(head);

    addFace(group, head, skinMat, { r: 0.205, browMat: hairMat, mouthMat: mat('#7a3f35', { roughness: 0.6 }), browTilt: -0.14 });
    // Ojos anime
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.038), eyeMat);
      eye.position.set(s * 0.07, 1.68, 0.195);
      head.add(eye);
    }

    // Cabello anime alborotado con puntas marcadas (como en la foto)
    hair = new THREE.Group();
    const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.225, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hairBase.position.y = 1.71;
    hair.add(hairBase);
    for (let i = 0; i < 9; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.16, 6), hairMat);
      const ang = (i / 9) * Math.PI * 2;
      spike.position.set(Math.cos(ang) * 0.19, 1.83, Math.sin(ang) * 0.19);
      spike.rotation.set(Math.sin(ang) * 0.45, 0, -Math.cos(ang) * 0.45);
      hair.add(spike);
    }
    group.add(hair);

    // Brazos musculosos con deltoides, bíceps y vendas de boxeo blancas en los puños
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.32, 1.46, 0);

      // Deltoides
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 14), skinMat);
      pivot.add(shoulder);

      // Bíceps
      const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.086, 0.34, 22), skinMat);
      bicep.position.y = -0.18;
      bicep.castShadow = true;
      pivot.add(bicep);

      const elbowM = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), skinMat);
      elbowM.position.y = -0.345;
      pivot.add(elbowM);
      // Antebrazo
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.32, 22), skinMat);
      forearm.position.y = -0.46;
      forearm.castShadow = true;
      pivot.add(forearm);

      // Vendas de boxeo blancas en muñecas y manos (como en la foto)
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.22, 22), accentMat);
      wrap.position.y = -0.58;
      wrap.castShadow = true;
      pivot.add(wrap);

      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.13, 0.12), accentMat);
      fist.position.y = -0.70;
      fist.castShadow = true;
      pivot.add(fist);

      group.add(pivot);
      arms.push(pivot);
    }

    // Piernas musculosas atléticas, calcetines negros altos y tenis de entrenamiento
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.155, 0.74, 0);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.095, 0.38, 22), skinMat);
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      pivot.add(thigh);

      // Calcetas deportivas negras altas
      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.42, 22), darkMat);
      calf.position.y = -0.52;
      calf.castShadow = true;
      pivot.add(calf);

      // Tenis negros
      const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.12, 0.33), darkMat);
      sneaker.position.set(0, -0.74, 0.06);
      sneaker.castShadow = true;
      pivot.add(sneaker);

      group.add(pivot);
      legs.push(pivot);
    }
  }

  decorateSurvivor(group, { torso, head, arms, legs, gender, accent: accentColor });
  fixMaterials(group, { layered: true, keepDouble: true });
  addRealism(group, 0.35);
  group.userData.parts = { torso, head, hair, arms, legs, pack, pecs: typeof pecsGroup !== 'undefined' ? pecsGroup : null, gender: 'male_athletic' };
  return group;
}

export function setSurvivorColors(character, colors) {
  const parts = character.userData.parts;
  if (!parts || character.userData.noRecolor) return;
  if (colors.shirt && parts.torso) {
    parts.torso.traverse((child) => {
      if (child.isMesh && child.material && child.material.color) {
        child.material.color.set(colors.shirt);
      }
    });
  }
}

// ========================================================
// ZOMBIES REALISTAS (Heridas, ojos infectados, mandíbula abierta, sangre)
// ========================================================
export function createZombie(type = 'walker') {
  const config = ZOMBIE_TYPES[type] || ZOMBIE_TYPES.walker;
  const group = new THREE.Group();
  group.scale.setScalar(config.scale);

  const skinTexture = createZombieSkinTexture(config.skin);
  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skin,
    map: skinTexture,
    roughness: 0.92,
    metalness: 0.08
  });

  const clothMat = new THREE.MeshStandardMaterial({
    color: config.cloth,
    roughness: 0.96,
    metalness: 0.02
  });

  const bloodMat = new THREE.MeshStandardMaterial({
    color: '#5c120e',
    roughness: 0.45,
    metalness: 0.15
  });

  const infectedEyeMat = new THREE.MeshBasicMaterial({
    color: config.eye || '#ff3b1f'
  });

  const lean = type === 'runner' ? 0.85 : 1;
  const broad = type === 'brute' ? 1.34 : 1;

  // Torso descompuesto con ropa desgarrada
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26 * broad, 0.60, 6, 10), clothMat);
  torso.position.y = 1.08;
  torso.scale.x = lean;
  torso.rotation.z = (Math.random() - 0.5) * 0.18;
  torso.castShadow = true;
  torso.name = 'torso';
  torso.userData.zone = 'torso';
  group.add(torso);

  // Costillas / herida expuesta sangrante en el pecho
  const wound = new THREE.Mesh(new THREE.BoxGeometry(0.18 * broad, 0.22, 0.06), bloodMat);
  wound.position.set(0.04, 1.14, 0.24);
  wound.rotation.z = -0.15;
  group.add(wound);

  // Cabeza con mandíbula desarticulada y ojos brillantes de infección
  const head = new THREE.Mesh(new THREE.SphereGeometry(type === 'screamer' ? 0.235 : 0.21, 12, 10), skinMat);
  head.position.set(0, 1.63, 0.02);
  head.rotation.z = (Math.random() - 0.5) * 0.25;
  head.castShadow = true;
  head.name = 'head';
  head.userData.isHead = true;
  group.add(head);

  // Ojos infectados brillantes
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), infectedEyeMat);
    eye.position.set(s * 0.072, 1.65, 0.185);
    group.add(eye);
  }

  // Mandíbula desencajada / boca ensangrentada
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 0.12), bloodMat);
  jaw.position.set(0, 1.50, 0.12);
  jaw.rotation.x = 0.25;
  group.add(jaw);

  // Brazos cadavéricos con manos ensangrentadas y garras
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.32 * broad, 1.38, 0);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.054, 0.54, 8), clothMat);
    arm.position.y = -0.27;
    arm.rotation.z = (Math.random() - 0.5) * 0.15;
    arm.castShadow = true;
    pivot.add(arm);

    // Mano zombi sangrienta
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.11), bloodMat);
    claw.position.y = -0.58;
    claw.castShadow = true;
    pivot.add(claw);

    group.add(pivot);
    arms.push(pivot);
  }

  // Piernas con pantalones rotos y paso claudicante
  const legs = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.13 * broad, 0.76, 0);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.076, 0.74, 8), clothMat);
    leg.position.y = -0.37;
    leg.castShadow = true;
    pivot.add(leg);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.28), bloodMat);
    foot.position.set(0, -0.76, 0.05);
    foot.castShadow = true;
    pivot.add(foot);

    group.add(pivot);
    legs.push(pivot);
  }

  group.userData.parts = { torso, head, arms, legs };
  group.userData.eyeMat = infectedEyeMat;
  group.userData.eyeBase = infectedEyeMat.color.clone();
  return pixelate8bit(group);
}
