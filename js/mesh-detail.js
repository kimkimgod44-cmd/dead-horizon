// CLONE XIT - Detalle de mallas 3D (aristas, facetado y micro-relieve PBR)
// Aplica tres mejoras combinables a los modelos Three.js del juego:
//  A) Contorno de aristas triangulares (EdgesGeometry / LineSegments)
//  B) Sombreado facetado por triángulo (flatShading)
//  C) Micro-relieve realista mediante normalMap procedural
import * as THREE from 'three';

// ---------------------------------------------------------------- texturas cache
const _normalCache = new Map();

// Genera un normalMap procedural con grano y ondulaciones (sin descargar archivos)
export function createProceduralNormalMap(scale = 0.6, seed = 1) {
  const key = scale.toFixed(2) + ':' + seed;
  if (_normalCache.has(key)) return _normalCache.get(key);

  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);

  // Ruido pseudoaleatorio determinista
  let s = seed * 9301 + 49297;
  const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };

  // Altura por suma de ondas suaves + grano fino
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const wave = Math.sin(x * 0.15) * Math.cos(y * 0.12) * 0.4
        + Math.sin((x + y) * 0.08) * 0.3
        + (rand() - 0.5) * 0.5;
      height[y * size + x] = wave;
    }
  }

  const strength = 2.4 * scale;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const hL = height[y * size + ((x - 1 + size) % size)];
      const hR = height[y * size + ((x + 1) % size)];
      const hD = height[((y - 1 + size) % size) * size + x];
      const hU = height[((y + 1) % size) * size + x];
      const dx = (hR - hL) * strength;
      const dy = (hU - hD) * strength;
      // Normal aproximada en espacio tangente
      const nx = -dx, ny = -dy, nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.NoColorSpace;
  _normalCache.set(key, tex);
  return tex;
}

// ---------------------------------------------------------------- aristas / contorno
const _edgeColor = new THREE.Color('#0a1410');

export function addEdgeOutlines(root, opts = {}) {
  if (!root || root.userData.__hasEdges) return root;
  const threshold = opts.threshold ?? 28;
  const color = opts.color ? new THREE.Color(opts.color) : _edgeColor;
  const lineMat = new THREE.LineBasicMaterial({
    color, transparent: true, opacity: opts.opacity ?? 0.35, depthWrite: false
  });

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    if (obj.userData.__edgeHelper) return;
    const edges = new THREE.EdgesGeometry(obj.geometry, threshold);
    const line = new THREE.LineSegments(edges, lineMat);
    line.userData.__edgeHelper = true;
    line.renderOrder = 2;
    obj.add(line);
  });
  root.userData.__hasEdges = true;
  return root;
}

// ---------------------------------------------------------------- facetado
export function applyFlatShading(root) {
  if (!root) return root;
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (m && 'flatShading' in m) { m.flatShading = false; if('roughness' in m)m.roughness=0.55; if('metalness' in m)m.metalness=0.25; m.needsUpdate = true; }
    });
    if (obj.geometry && !obj.geometry.attributes.normal) obj.geometry.computeVertexNormals();
  });
  return root;
}

// ---------------------------------------------------------------- normal maps
export function applyNormalRelief(root, opts = {}) {
  if (!root) return root;
  const scale = opts.scale ?? 0.6;
  let seed = opts.seed ?? 1;
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m || !('normalMap' in m)) return;
      if (m.normalMap) return; // respeta mapas propios del GLB
      if (m.transparent || m.isMeshBasicMaterial) return;
      m.normalMap = createProceduralNormalMap(scale, 1 + ((seed++) % 4)); // pocas texturas compartidas
      m.normalScale = new THREE.Vector2(opts.strength ?? 0.8, opts.strength ?? 0.8);
      m.needsUpdate = true;
    });
  });
  return root;
}

// ---------------------------------------------------------------- todo junto
export function enhanceModelDetail(root, opts = {}) {
  if (!root) return root;
  if (opts.flat !== false) applyFlatShading(root);
  if (opts.relief !== false) applyNormalRelief(root, opts);
  if (opts.edges !== false) addEdgeOutlines(root, opts);
  return root;
}
