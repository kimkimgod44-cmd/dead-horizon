// Zombis con modelo GLB (caminante y corredor). Si el modelo no carga,
// el juego usa el zombi procedural de siempre.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createZombie } from './characters.js';
import { addRealism } from './realism.js';

const FILES = { caminante: './models/zombie_caminante.glb', corredor: './models/zombie_corredor.glb' };
// tipo de zombi del juego -> modelo que usa
const MODEL_FOR_TYPE = { walker: 'caminante', brute: 'caminante', spitter: 'caminante', screamer: 'caminante', runner: 'corredor' };
const templates = {};
let loading = null;

export function preloadZombieModels() {
  if (loading) return loading;
  const loader = new GLTFLoader();
  loading = Promise.all(Object.entries(FILES).map(([key, url]) => new Promise((resolve) => {
    loader.load(url, (gltf) => { templates[key] = addRealism(gltf.scene, 0.5); resolve(); },
      undefined, (err) => { console.warn('Modelo de zombi no cargado:', key, err && err.message); resolve(); });
  })));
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

function buildGlbZombie(type, config) {
  const key = MODEL_FOR_TYPE[type] || 'caminante';
  const src = templates[key] || templates.caminante;
  if (!src) return null;

  const root = src.clone(true);
  const byName = {};
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    // material propio por zombi: el destello de daño no debe afectar a todos a la vez
    o.material = o.material.clone();
    // sin brillo propio y menos claros: antes se veían casi blancos y "brillaban" de noche
    if (o.material.color) o.material.color.multiplyScalar(0.58);
    if (o.material.emissive) o.material.emissive.set(0x000000);
    o.material.metalness = 0;
    o.material.roughness = 0.95;
    o.material.envMapIntensity = 0.25;
    o.userData.zone = zoneFor(o.name);
    byName[o.name] = o;
  });

  const group = new THREE.Group();
  group.add(root);
  group.scale.setScalar(config ? config.scale : 1);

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
function sanitizeZombie(model) {
  if (!model) return model;
  model.userData.isZombie = true;
  model.traverse((o) => {
    if (!o.isMesh || !o.material) return;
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
      mat.needsUpdate = true;
      return mat;
    });
    o.material = Array.isArray(o.material) ? fixed : fixed[0];
    o.userData.noReflect = true;
  });
  return model;
}

export function createZombieModel(type = 'walker', config = null) {
  const glb = buildGlbZombie(type, config);
  if (glb && glb.userData.parts.torso && glb.userData.parts.head) return sanitizeZombie(glb);
  return sanitizeZombie(createZombie(type));
}
