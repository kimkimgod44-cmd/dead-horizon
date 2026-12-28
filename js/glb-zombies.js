// Zombis con modelo GLB (caminante y corredor). Si el modelo no carga,
// el juego usa el zombi procedural de siempre.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createZombie } from './characters.js';
import { addRealism } from './realism.js';
import { stripGlbTextures } from './glb-texture-fallback.mjs';

const FILES = { caminante: './models/zombie_caminante.glb', corredor: './models/zombie_corredor.glb' };
// tipo de zombi del juego -> modelo que usa
const MODEL_FOR_TYPE = { walker: 'caminante', brute: 'caminante', spitter: 'caminante', screamer: 'caminante', bloater: 'caminante', climber: 'corredor', runner: 'corredor' };
const templates = {};
// Ajuste de brillo de los infectados (sube TINT si se ven muy oscuros, bájalo si se ven claros)
const ZOMBIE_LIFT = 0.4;
const ZOMBIE_TINT = 1.6;
const VISUAL_VARIANTS = [
  { name: 'ceniza', tint: new THREE.Color('#7b8279'), brightness: 0.82, tintStrength: 0.18, scale: 0.92 },
  { name: 'musgo', tint: new THREE.Color('#69765c'), brightness: 0.90, tintStrength: 0.16, scale: 1.05 },
  { name: 'barro', tint: new THREE.Color('#786454'), brightness: 0.86, tintStrength: 0.18, scale: 1.00 },
  { name: 'palido', tint: new THREE.Color('#b2aa95'), brightness: 0.82, tintStrength: 0.16, scale: 1.08 },
  { name: 'amoratado', tint: new THREE.Color('#56666b'), brightness: 0.88, tintStrength: 0.16, scale: 0.96 }
];

// Los GLB traian los colores de vertice en 0-255 (el estandar pide 0-1): salian blancos y "brillando".
export function normalizeVertexColors(root, lift = 1) {
  root.traverse((o) => {
    const g = o.isMesh && o.geometry; const at = g && g.attributes && g.attributes.color;
    if (!at || g.userData.uxColors) return;
    g.userData.uxColors = true;
    let max = 0; for (let i = 0; i < at.count * at.itemSize; i++) if (at.array[i] > max) max = at.array[i];
    const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    for (let i = 0; i < at.count; i++) for (let k = 0; k < Math.min(3, at.itemSize); k++) {
      let v = at.array[i * at.itemSize + k]; if (max > 1.5) v = lin(v / 255);
      at.array[i * at.itemSize + k] = lift === 1 ? v : Math.pow(v, lift);
    }
    at.needsUpdate = true;
  });
}
let loading = null;

export function preloadZombieModels() {
  if (loading) return loading;
  const loader = new GLTFLoader();
  const keepModel = (key, gltf) => {
    normalizeVertexColors(gltf.scene, ZOMBIE_LIFT);
    templates[key] = addRealism(gltf.scene, 0.5);
  };
  const loadWithTextureFallback = (key, url) => new Promise((resolve) => {
    let settled = false;
    const finish = (gltf) => {
      if (settled) return;
      settled = true;
      if (gltf) keepModel(key, gltf);
      resolve();
    };
    loader.load(url, (gltf) => finish(gltf), undefined, async (err) => {
      if (settled) return;
      console.warn('Modelo de zombi: reintentando sin texturas incompatibles:', key, err && err.message);
      try {
        const response = await fetch(url, { cache: 'force-cache' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const source = await response.arrayBuffer();
        const fallback = stripGlbTextures(source);
        const absoluteUrl = new URL(url, window.location.href);
        const basePath = new URL('.', absoluteUrl).href;
        loader.parse(fallback, basePath, (gltf) => {
          finish(gltf);
          console.info('Modelo de zombi cargado con materiales difusos:', key);
        }, (parseError) => {
          console.warn('No se pudo cargar el modelo ni siquiera sin texturas:', key, parseError && parseError.message);
          finish(null);
        });
      } catch (fallbackError) {
        console.warn('Modelo de zombi no cargado:', key, fallbackError && fallbackError.message);
        finish(null);
      }
    });
  });
  loading = Promise.all(Object.entries(FILES).map(([key, url]) => loadWithTextureFallback(key, url)));
  return loading;
}

// Zona de impacto por pieza: así los disparos a la cabeza y a los miembros sí cuentan
function zoneFor(name) {
  if (name === 'head') return 'head';
  if (name === 'torso') return 'torso';
  if (name.startsWith('arm_')) return 'limb_arm';
  if (name.startsWith('leg_')) return 'limb_leg';
  return 'torso';
}

// Material solo difuso: sin brillo especular, sin reflejos de entorno ni relieve; los infectados no pueden "brillar"
export function toLambert(m) {
  if (!m || m.isMeshLambertMaterial || (m.userData && m.userData.isEye)) return m;
  const l = new THREE.MeshLambertMaterial({
    color: m.color ? m.color.clone() : new THREE.Color('#777777'), map: m.map || null, transparent: !!m.transparent,
    opacity: m.opacity === undefined ? 1 : m.opacity, side: m.side, vertexColors: !!m.vertexColors, alphaTest: m.alphaTest || 0
  });
  const lum = 0.2126 * l.color.r + 0.7152 * l.color.g + 0.0722 * l.color.b;
  if (lum > 1.7) l.color.multiplyScalar(1.7 / lum);
  l.emissive.setRGB(0, 0, 0); l.name = m.name || '';
  l.userData = { ...(m.userData || {}), noReflect: true, uxCalm: true };
  return l;
}

function buildGlbZombie(type, config) {
  const key = MODEL_FOR_TYPE[type] || 'caminante';
  const src = templates[key] || templates.caminante;
  if (!src) return null;

  const root = src.clone(true);
  const variant = VISUAL_VARIANTS[Math.floor(Math.random() * VISUAL_VARIANTS.length)];
  const byName = {};
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    // Material propio por zombi: el daño y la paleta no afectan a los demás clones.
    o.material = Array.isArray(o.material) ? o.material.map((material) => material.clone()) : o.material.clone();
    const instanceMaterials = Array.isArray(o.material) ? o.material : [o.material];
    for (const material of instanceMaterials) {
      material.userData = { ...(material.userData || {}), uxZombieOwned: true };
      if (material.color) {
        material.color.multiplyScalar(ZOMBIE_TINT * variant.brightness);
        material.color.lerp(variant.tint, variant.tintStrength);
      }
      if (material.emissive) material.emissive.set(0x000000);
      if ('metalness' in material) material.metalness = 0;
      if ('roughness' in material) material.roughness = 0.95;
      if ('envMapIntensity' in material) material.envMapIntensity = 0.25;
      material.needsUpdate = true;
    }
    o.userData.zone = zoneFor(o.name);
    byName[o.name] = o;
  });

  const group = new THREE.Group();
  group.add(root);
  const baseScale = Number.isFinite(config?.scale) ? config.scale : 1;
  group.scale.setScalar(baseScale * variant.scale);
  group.userData.visualVariant = variant.name;

  // piezas con los mismos nombres que usa el código de animación y de daño
  group.userData.parts = {
    torso: byName.torso,
    head: byName.head,
    arms: [byName.arm_l, byName.arm_r].filter(Boolean),
    legs: [byName.leg_l, byName.leg_r].filter(Boolean),
    hips: byName.hips || null
  };
  return group;
}

// Lo que usa zombie.js al crear un zombi: GLB si está listo, procedural si no
// Los infectados no deben recibir reflejos de cielo ni brillo propio: de noche se verían brillando
function sanitizeZombie(model, config) {
  if (!model) return model;
  model.userData.isZombie = true;
  const eyeSrc = model.userData.eyeMat;
  const eyeBase = (model.userData.eyeBase && model.userData.eyeBase.clone()) || new THREE.Color((config && config.eye) || '#ff3b1f');
  model.userData.eyeBase = eyeBase;
  // Ojos rojos: material sin luz pero tenue (nunca supera el umbral del resplandor); se avivan al cazar
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeBase.clone().multiplyScalar(0.3) });
  eyeMat.userData = { noReflect: true, isEye: true, uxCalm: true, uxZombieOwned: true };
  let hasEyes = false;
  model.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (eyeSrc && o.material === eyeSrc) { o.material = eyeMat; o.userData.noReflect = true; o.userData.isEye = true; hasEyes = true; return; }
    const list = Array.isArray(o.material) ? o.material : [o.material];
    const fixed = list.map((m) => {
      let mat = m;
      // Material sin iluminación (unlit): ignora la luz y brilla de noche. Se pasa a material iluminado.
      if (mat.isMeshBasicMaterial) {
        const std = new THREE.MeshStandardMaterial({
          color: mat.color ? mat.color.clone() : new THREE.Color('#777777'),
          map: mat.map || null, transparent: mat.transparent, opacity: mat.opacity,
          side: mat.side, vertexColors: mat.vertexColors, roughness: 0.95, metalness: 0
        });
        mat = std;
      }
      if (mat.emissive) mat.emissive.set(0x000000);
      if ('emissiveMap' in mat) mat.emissiveMap = null;
      if ('emissiveIntensity' in mat) mat.emissiveIntensity = 0;
      if ('envMap' in mat) mat.envMap = null;
      if ('envMapIntensity' in mat) mat.envMapIntensity = 0;
      if ('metalness' in mat) mat.metalness = 0;
      if ('roughness' in mat) mat.roughness = Math.max(0.9, mat.roughness || 0.95);
      mat.userData = mat.userData || {};
      mat.userData.noReflect = true;
      mat = toLambert(mat);
      mat.needsUpdate = true;
      return mat;
    });
    o.material = Array.isArray(o.material) ? fixed : fixed[0];
    o.userData.noReflect = true;
  });
  if (!hasEyes) hasEyes = addGlbEyes(model, eyeMat);
  model.userData.uxEyes = hasEyes ? eyeMat : null;
  return model;
}

// El modelo GLB no trae ojos: se ponen dos esferas pequenas en la cabeza segun su tamano real
function addGlbEyes(model, eyeMat) {
  try {
    const head = model.userData.parts && model.userData.parts.head;
    if (!head || !head.geometry) return false;
    head.geometry.computeBoundingBox(); const bb = head.geometry.boundingBox;
    const w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y, r = Math.max(0.012, w * 0.075);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), eyeMat);
      e.userData.uxOwnedGeometry = true;
      e.position.set(s * w * 0.2, bb.min.y + h * 0.58, bb.max.z - r * 0.35);
      e.userData.noReflect = true; e.userData.isEye = true; head.add(e);
    }
    return true;
  } catch (e) { return false; }
}

export function createZombieModel(type = 'walker', config = null) {
  const glb = buildGlbZombie(type, config);
  if (glb && glb.userData.parts.torso && glb.userData.parts.head) return sanitizeZombie(glb, config);
  return sanitizeZombie(createZombie(type), config);
}
