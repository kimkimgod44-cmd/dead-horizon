// Costa Ceniza (solo web de prueba): lugares, conexiones y ríos de los datos de Perplexity.
// Este módulo se importa de forma dinámica solo cuando el mapa activo es costa-ceniza,
// así la página principal no descarga ni ejecuta nada de esto.
import { COSTA_CENIZA } from './costa-ceniza-data.js';

export const costaToWorld = (xKm, yKm) => [
  (xKm / COSTA_CENIZA.lado_km - 0.5) * 1920,
  (0.5 - yKm / COSTA_CENIZA.lado_km) * 1920
];

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

// Cinta plana que sigue el terreno (carreteras, sendas, ríos)
function ribbon(THREE, pts, width, yAt, color, out) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len * width / 2, nz = dx / len * width / 2;
    const quad = [
      [ax - nx, az - nz], [ax + nx, az + nz], [bx + nx, bz + nz],
      [ax - nx, az - nz], [bx + nx, bz + nz], [bx - nx, bz - nz]
    ];
    for (const [x, z] of quad) { out.pos.push(x, yAt(x, z), z); out.col.push(color[0], color[1], color[2]); }
  }
}
function ribbonMesh(THREE, data, material, name) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(data.col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildCostaCeniza(THREE, scene, streaming, terrainH, isWaterAt, SEA_LEVEL) {
  const root = new THREE.Group();
  root.name = 'costa-ceniza-lugares';
  const byId = new Map(COSTA_CENIZA.lugares.map((p) => [p.id, p]));
  const groundY = (x, z) => Math.max(terrainH(x, z), SEA_LEVEL);

  // ---- Conexiones: carreteras, accesos, sendas y ferrocarril siguiendo el relieve ----
  const roads = { pos: [], col: [] };
  const roadStyle = {
    'carretera': [5.2, [0.16, 0.16, 0.17]],
    'acceso local': [3.4, [0.32, 0.28, 0.22]],
    'senda': [1.8, [0.42, 0.36, 0.26]],
    'ferrocarril': [2.6, [0.23, 0.20, 0.18]]
  };
  let roadCount = 0;
  for (const c of COSTA_CENIZA.conexiones) {
    const a = byId.get(c.origen), b = byId.get(c.destino);
    if (!a || !b) continue;
    const [ax, az] = costaToWorld(a.x_km, a.y_km);
    const [bx, bz] = costaToWorld(b.x_km, b.y_km);
    const steps = Math.max(4, Math.min(28, Math.round(Math.hypot(bx - ax, bz - az) / 18)));
    const pts = [];
    for (let i = 0; i <= steps; i++) pts.push([ax + (bx - ax) * i / steps, az + (bz - az) * i / steps]);
    const [w, col] = roadStyle[c.tipo] || roadStyle['acceso local'];
    ribbon(THREE, pts, w, (x, z) => Math.max(terrainH(x, z), SEA_LEVEL) + 0.09, col, roads);
    roadCount++;
  }
  root.add(ribbonMesh(THREE, roads, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2
  }), 'costa-ceniza-conexiones'));

  // ---- Ríos: curva suave del nacimiento a la desembocadura, sobre el terreno ----
  const rivers = { pos: [], col: [] };
  for (const r of COSTA_CENIZA.rios) {
    const [ax, az] = costaToWorld(r.nace[0], r.nace[1]);
    const [bx, bz] = costaToWorld(r.desemboca[0], r.desemboca[1]);
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
    const bend = (hash(r.id) - 0.5) * len * 0.36;
    const cx = mx - dz / len * bend, cz = mz + dx / len * bend;
    const pts = [];
    for (let i = 0; i <= 44; i++) {
      const t = i / 44, u = 1 - t;
      pts.push([u * u * ax + 2 * u * t * cx + t * t * bx, u * u * az + 2 * u * t * cz + t * t * bz]);
    }
    ribbon(THREE, pts, 6.5, (x, z) => Math.max(terrainH(x, z), SEA_LEVEL) + 0.16, [0.10, 0.32, 0.42], rivers);
  }
  const riverMesh = ribbonMesh(THREE, rivers, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.82,
    polygonOffset: true, polygonOffsetFactor: -3
  }), 'costa-ceniza-rios');
  root.add(riverMesh);

  // ---- Lugares: estructuras instanciadas por tipo (una sola llamada de dibujo por forma) ----
  const boxes = [], cones = [], cyls = [], beacons = [];
  const tone = (base, h) => base.map((v) => v * (0.82 + h * 0.36));
  const addBox = (x, y, z, sx, sy, sz, yaw, color) => boxes.push({ x, y, z, sx, sy, sz, yaw, color });
  let placeCount = 0;
  for (const p of COSTA_CENIZA.lugares) {
    if (p.tipo === 'región') continue; // las regiones ya tienen su landmark de zona
    const [x, z] = costaToWorld(p.x_km, p.y_km);
    const y = groundY(x, z);
    const h1 = hash(p.id), h2 = hash(p.id + 'b'), h3 = hash(p.id + 'c');
    const yaw = h1 * Math.PI;
    placeCount++;
    beacons.push({ x, y: y + 5.2, z, peligro: p.peligro });
    const wall = tone([0.42, 0.40, 0.36], h2), roof = tone([0.36, 0.22, 0.16], h3);
    if (p.tipo === 'ciudad' || p.tipo === 'asentamiento' || p.tipo === 'zona original') {
      const n = p.tipo === 'ciudad' ? 7 : p.tipo === 'asentamiento' ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const a = hash(p.id + i) * Math.PI * 2, r = i === 0 ? 0 : 9 + hash(p.id + 'r' + i) * 13;
        const bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r;
        if (isWaterAt(bx, bz)) continue;
        const by = terrainH(bx, bz);
        const w = 6 + hash(p.id + 'w' + i) * 7, d = 6 + hash(p.id + 'd' + i) * 7;
        const bh = (p.tipo === 'ciudad' ? 9 : 5) + hash(p.id + 'h' + i) * (p.tipo === 'ciudad' ? 17 : 7);
        addBox(bx, by + bh / 2 - 0.4, bz, w, bh, d, yaw + i * 0.35, wall);
        cones.push({ x: bx, y: by + bh + 1.1, z: bz, sx: w * 0.78, sy: 2.6, sz: d * 0.78, yaw: yaw + i * 0.35 + Math.PI / 4, color: roof });
        if (i === 0 && streaming && streaming.colliders) {
          streaming.colliders.push(new THREE.Box3(
            new THREE.Vector3(bx - w / 2, by - 1, bz - d / 2),
            new THREE.Vector3(bx + w / 2, by + bh, bz + d / 2)));
        }
      }
    } else if (p.tipo === 'puente') {
      addBox(x, y + 1.6, z, 26, 1.1, 6, yaw, tone([0.34, 0.33, 0.32], h2));
      for (const s of [-9, 9]) cyls.push({ x: x + Math.cos(yaw) * s, y: y - 1, z: z - Math.sin(yaw) * s, sx: 1.1, sy: 5, sz: 1.1, yaw: 0, color: wall });
    } else if (p.tipo === 'estación de tren') {
      addBox(x, y + 0.5, z, 24, 1, 7, yaw, tone([0.38, 0.36, 0.33], h2));
      addBox(x, y + 3.2, z, 11, 5.4, 7, yaw, wall);
      cones.push({ x, y: y + 6.8, z, sx: 8.5, sy: 2.4, sz: 5.5, yaw: yaw + Math.PI / 4, color: roof });
    } else if (p.tipo === 'nudo vial') {
      cyls.push({ x, y: y + 2.4, z, sx: 0.22, sy: 4.8, sz: 0.22, yaw: 0, color: [0.3, 0.3, 0.3] });
      addBox(x, y + 4.6, z, 4.6, 1.5, 0.18, yaw, [0.12, 0.30, 0.20]);
    } else if (p.tipo === 'geografía') {
      for (let i = 0; i < 4; i++) {
        const a = hash(p.id + i) * Math.PI * 2, r = 3 + hash(p.id + 'r' + i) * 9;
        const gx = x + Math.cos(a) * r, gz = z + Math.sin(a) * r;
        cones.push({ x: gx, y: groundY(gx, gz) + 2.2, z: gz, sx: 2.6 + h2 * 2.4, sy: 5.5 + h3 * 4, sz: 2.6 + h2 * 2.4, yaw: a, color: tone([0.20, 0.32, 0.20], h1) });
      }
    } else { // lugar de interés: edificio o torre según el nombre, con pilotes si está en el agua
      const torre = /faro|atalaya|torre|mirador/i.test(p.nombre);
      if (isWaterAt(x, z)) for (const [ox, oz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
        cyls.push({ x: x + ox, y: SEA_LEVEL - 1.4, z: z + oz, sx: 0.5, sy: 4.4, sz: 0.5, yaw: 0, color: [0.30, 0.24, 0.18] });
      }
      if (torre) {
        cyls.push({ x, y: y + 7, z, sx: 2.6, sy: 14, sz: 2.6, yaw: 0, color: tone([0.62, 0.58, 0.50], h2) });
        cones.push({ x, y: y + 15.4, z, sx: 3.2, sy: 3, sz: 3.2, yaw: 0, color: [0.55, 0.18, 0.12] });
      } else {
        const w = 8 + h2 * 8, d = 8 + h3 * 8, bh = 5 + h1 * 8;
        addBox(x, y + bh / 2 - 0.4, z, w, bh, d, yaw, wall);
        cones.push({ x, y: y + bh + 1.2, z, sx: w * 0.78, sy: 2.8, sz: d * 0.78, yaw: yaw + Math.PI / 4, color: roof });
        if (streaming && streaming.colliders && !isWaterAt(x, z)) {
          streaming.colliders.push(new THREE.Box3(
            new THREE.Vector3(x - w / 2, y - 1, z - d / 2),
            new THREE.Vector3(x + w / 2, y + bh, z + d / 2)));
        }
      }
    }
  }

  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const instanced = (geo, items, name, rough = 0.92) => {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0.03 }), items.length);
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.yaw || 0, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.setRGB(it.color[0], it.color[1], it.color[2]));
    });
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = name;
    root.add(mesh);
  };
  instanced(new THREE.BoxGeometry(1, 1, 1), boxes, 'costa-ceniza-edificios');
  instanced(new THREE.ConeGeometry(0.72, 1, 4), cones, 'costa-ceniza-tejados');
  instanced(new THREE.CylinderGeometry(0.5, 0.62, 1, 8), cyls, 'costa-ceniza-torres');

  // Balizas: un punto visible por lugar, verde si es tranquilo y rojo si es peligroso
  const beaconMesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.55),
    new THREE.MeshBasicMaterial({ toneMapped: false }), beacons.length);
  beacons.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
    dummy.updateMatrix(); beaconMesh.setMatrixAt(i, dummy.matrix);
    beaconMesh.setColorAt(i, b.peligro >= 8 ? col.setRGB(1, 0.22, 0.12) : b.peligro >= 5 ? col.setRGB(1, 0.62, 0.14) : col.setRGB(0.45, 1, 0.35));
  });
  beaconMesh.name = 'costa-ceniza-balizas';
  root.add(beaconMesh);

  scene.add(root);
  return { lugares: placeCount, conexiones: roadCount, rios: COSTA_CENIZA.rios.length, edificios: boxes.length };
}

// Nombre del lugar más cercano (para HUD/mapa); null si no hay ninguno cerca
export function costaPlaceNameAt(x, z, maxDist = 95) {
  let best = null, bd = maxDist;
  for (const p of COSTA_CENIZA.lugares) {
    if (p.tipo === 'región') continue;
    const [px, pz] = costaToWorld(p.x_km, p.y_km);
    const d = Math.hypot(x - px, z - pz);
    if (d < bd) { bd = d; best = p.nombre; }
  }
  return best;
}
export const COSTA_DATA = COSTA_CENIZA;
