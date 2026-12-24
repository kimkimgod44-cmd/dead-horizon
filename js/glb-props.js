// Modelos GLB de la calle (carga única y clonado barato para cada celda de la ciudad).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addRealism } from './realism.js';
import { normalizeVertexColors } from './glb-zombies.js';

// Solo objetos estáticos: los zombis, el perro y el cuervo tienen animación propia.
export const STREET_PROPS = [
  'barricada_sillas',
  'bolsas_basura',
  'carrito_super',
  'contenedor_basura',
  'senal_caida'
];

const templates = new Map(); // nombre -> { scene, w, d }
let loading = null;

export function preloadGlbProps() {
  if (loading) return loading;
  const loader = new GLTFLoader();
  loading = Promise.all(STREET_PROPS.map((name) => new Promise((resolve) => {
    loader.load(`./models/${name}.glb`, (gltf) => {
      const scene = gltf.scene;
      normalizeVertexColors(scene, 1);
      scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      addRealism(scene, 0.6);
      const box = new THREE.Box3().setFromObject(scene);
      const size = box.getSize(new THREE.Vector3());
      templates.set(name, { scene, w: size.x, d: size.z });
      resolve();
    }, undefined, (err) => { console.warn('GLB no cargado:', name, err && err.message); resolve(); });
  }))).then(() => templates.size);
  return loading;
}

export function glbPropReady() {
  return templates.size > 0;
}

// Devuelve un clon listo para colocar en el mundo (o null si aún no cargó)
export function cloneStreetProp(name) {
  const t = templates.get(name);
  if (!t) return null;
  return { group: t.scene.clone(true), w: t.w, d: t.d };
}

export function randomStreetPropName(rand = Math.random) {
  const names = [...templates.keys()];
  return names.length ? names[Math.floor(rand() * names.length)] : null;
}
