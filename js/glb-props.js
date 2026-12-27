// Modelos GLB de la calle (carga única y clonado barato para cada celda de la ciudad).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addRealism } from './realism.js';
import { normalizeVertexColors } from './glb-zombies.js';
import { stripGlbTextures } from './glb-texture-fallback.mjs';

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

function keepProp(name, gltf) {
  const scene = gltf.scene;
  normalizeVertexColors(scene, 1);
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  addRealism(scene, 0.6);
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  templates.set(name, { scene, w: size.x, d: size.z });
}

function loadPropWithTextureFallback(loader, name) {
  const url = `./models/${name}.glb`;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (gltf) => {
      if (settled) return;
      settled = true;
      if (gltf) keepProp(name, gltf);
      resolve();
    };

    loader.load(url, (gltf) => finish(gltf), undefined, async (err) => {
      if (settled) return;
      console.warn('GLB de calle: reintentando sin texturas incompatibles:', name, err && err.message);
      try {
        const response = await fetch(url, { cache: 'force-cache' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const source = await response.arrayBuffer();
        const fallback = stripGlbTextures(source);
        const absoluteUrl = new URL(url, window.location.href);
        const basePath = new URL('.', absoluteUrl).href;
        loader.parse(fallback, basePath, (gltf) => {
          finish(gltf);
          console.info('GLB de calle cargado con materiales difusos:', name);
        }, (parseError) => {
          console.warn('GLB de calle no cargado ni siquiera sin texturas:', name, parseError && parseError.message);
          finish(null);
        });
      } catch (fallbackError) {
        console.warn('GLB de calle no cargado:', name, fallbackError && fallbackError.message);
        finish(null);
      }
    });
  });
}

export function preloadGlbProps() {
  if (loading) return loading;
  const loader = new GLTFLoader();
  loading = Promise.all(STREET_PROPS.map((name) => loadPropWithTextureFallback(loader, name)))
    .then(() => templates.size);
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
