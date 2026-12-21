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
export function createZombieModel(type = 'walker', config = null) {
  const glb = buildGlbZombie(type, config);
  if (glb && glb.userData.parts.torso && glb.userData.parts.head) return glb;
  return createZombie(type);
}
