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
    const uvs = [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]];
    quad.forEach(([x, z], qi) => { out.pos.push(x, yAt(x, z), z); out.col.push(color[0], color[1], color[2]);
      (out.uv = out.uv || []).push(uvs[qi][0], (out.seg = (out.seg || 0)) + uvs[qi][1]); });
    out.seg = (out.seg || 0) + 1;
  }
}
function ribbonMesh(THREE, data, material, name) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(data.col, 3));
  if (data.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  return mesh;
}

function costaTexture(THREE, kind) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const base = { hormigon: '#8d8d84', ladrillo: '#7a5a4a', metal: '#5d666c', madera: '#6b4a2e', teja: '#5c4a42' }[kind] || '#888';
  x.fillStyle = base; x.fillRect(0, 0, 128, 128);
  let seed = kind.length * 977 + 13; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 900; i++) {
    const v = 0.75 + rnd() * 0.5;
    x.fillStyle = `rgba(${Math.floor(40*v)},${Math.floor(38*v)},${Math.floor(34*v)},${0.05 + rnd() * 0.16})`;
    x.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 5, 1 + rnd() * 3);
  }
  if (kind === 'ladrillo') { x.strokeStyle = 'rgba(30,24,20,.55)'; x.lineWidth = 2;
    for (let y = 0; y <= 128; y += 16) { x.beginPath(); x.moveTo(0, y); x.lineTo(128, y); x.stroke();
      for (let bx = (y / 16 % 2) * 16; bx < 128; bx += 32) { x.beginPath(); x.moveTo(bx, y); x.lineTo(bx, y + 16); x.stroke(); } } }
  if (kind === 'madera') { for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(38,24,12,${0.12 + rnd() * 0.25})`; x.lineWidth = 1 + rnd() * 2;
    x.beginPath(); x.moveTo(0, rnd() * 128); x.bezierCurveTo(40, rnd() * 128, 90, rnd() * 128, 128, rnd() * 128); x.stroke(); } }
  if (kind === 'metal') { for (let i = 0; i < 14; i++) { x.strokeStyle = `rgba(190,200,205,${0.05 + rnd() * 0.14})`; x.lineWidth = 1;
    x.beginPath(); const y = rnd() * 128; x.moveTo(rnd() * 60, y); x.lineTo(70 + rnd() * 58, y + (rnd() - 0.5) * 8); x.stroke(); }
    x.fillStyle = 'rgba(112,66,38,.28)'; for (let i = 0; i < 22; i++) x.fillRect(rnd() * 128, 90 + rnd() * 38, 2 + rnd() * 8, 1 + rnd() * 4); }
  // Desgaste y suciedad abajo, como edificios abandonados
  const grad = x.createLinearGradient(0, 70, 0, 128);
  grad.addColorStop(0, 'rgba(20,22,18,0)'); grad.addColorStop(1, 'rgba(20,22,18,.42)');
  x.fillStyle = grad; x.fillRect(0, 70, 128, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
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
  const riverTex = costaTexture(THREE, 'metal');
  const riverMesh = ribbonMesh(THREE, rivers, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.14, metalness: 0.35, transparent: true, opacity: 0.9,
    map: riverTex, bumpMap: riverTex, bumpScale: 0.4,
    polygonOffset: true, polygonOffsetFactor: -3
  }), 'costa-ceniza-rios');
  riverMesh.onBeforeRender = () => { if (riverTex) riverTex.offset.y = -(performance.now() / 1000) * 0.06; };
  root.add(riverMesh);

  // ---- Lugares: estructuras instanciadas por tipo (una sola llamada de dibujo por forma) ----
  const boxes = [], cones = [], cyls = [], beacons = [];
  const tone = (base, h) => base.map((v) => v * (0.82 + h * 0.36));
  const addBox = (x, y, z, sx, sy, sz, yaw, color) => boxes.push({ x, y, z, sx, sy, sz, yaw, color });

  // Colisión ajustada al tamaño visual: un objeto girado se aproxima con varias cajas
  // AABB a lo largo de su eje largo. Una sola caja sin girar dejaba esquinas atravesables
  // y bloqueaba aire al lado del edificio (hitbox «muy grande» y a la vez sin colisión).
  const addCollider = (x, z, w, d, y0, y1, yaw = 0) => {
    if (!streaming || !streaming.colliders) return;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const longX = w >= d;
    const longLen = longX ? w : d, shortLen = longX ? d : w;
    const n = Math.max(1, Math.min(8, Math.round(longLen / Math.max(1.6, shortLen * 0.7))));
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : -longLen / 2 + longLen * (i + 0.5) / n;
      const lx = longX ? off : 0, lz = longX ? 0 : off;
      const cx = x + lx * cos + lz * sin, cz = z - lx * sin + lz * cos;
      const sw = longX ? longLen / n : w, sd = longX ? d : longLen / n;
      const ex = (Math.abs(cos) * sw + Math.abs(sin) * sd) / 2;
      const ez = (Math.abs(sin) * sw + Math.abs(cos) * sd) / 2;
      streaming.colliders.push(new THREE.Box3(
        new THREE.Vector3(cx - ex, y0, cz - ez),
        new THREE.Vector3(cx + ex, y1, cz + ez)));
    }
  };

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
        addBox(bx, by - 2.2, bz, w + 0.4, 4.4, d + 0.4, yaw + i * 0.35, wall);
        addBox(bx, by + bh / 2 - 0.4, bz, w, bh, d, yaw + i * 0.35, wall);
        cones.push({ x: bx, y: by + bh + 1.1, z: bz, sx: w * 0.78, sy: 2.6, sz: d * 0.78, yaw: yaw + i * 0.35 + Math.PI / 4, color: roof });
        // Todos los edificios del lugar colisionan, no solo el primero.
        addCollider(bx, bz, w, d, by - 1, by + bh, yaw + i * 0.35);
      }
    } else if (p.tipo === 'puente') {
      addBox(x, y + 1.6, z, 26, 1.1, 6, yaw, tone([0.34, 0.33, 0.32], h2));
      for (const s of [-9, 9]) {
        const px = x + Math.cos(yaw) * s, pz = z - Math.sin(yaw) * s;
        cyls.push({ x: px, y: y - 1, z: pz, sx: 1.1, sy: 5, sz: 1.1, yaw: 0, color: wall });
        addCollider(px, pz, 1.15, 1.15, y - 3.5, y + 1.5);
      }
    } else if (p.tipo === 'estación de tren') {
      addBox(x, y + 0.5, z, 24, 1, 7, yaw, tone([0.38, 0.36, 0.33], h2));
      addCollider(x, z, 24, 7, y - 0.5, y + 1, yaw);
      addBox(x, y + 3.2, z, 11, 5.4, 7, yaw, wall);
      addCollider(x, z, 11, 7, y, y + 5.9, yaw);
      cones.push({ x, y: y + 6.8, z, sx: 8.5, sy: 2.4, sz: 5.5, yaw: yaw + Math.PI / 4, color: roof });
    } else if (p.tipo === 'nudo vial') {
      cyls.push({ x, y: y + 2.4, z, sx: 0.22, sy: 4.8, sz: 0.22, yaw: 0, color: [0.3, 0.3, 0.3] });
      addCollider(x, z, 0.3, 0.3, y, y + 4.8);
      addBox(x, y + 4.6, z, 4.6, 1.5, 0.18, yaw, [0.12, 0.30, 0.20]);
    } else if (p.tipo === 'geografía') {
      for (let i = 0; i < 4; i++) {
        const a = hash(p.id + i) * Math.PI * 2, r = 3 + hash(p.id + 'r' + i) * 9;
        const gx = x + Math.cos(a) * r, gz = z + Math.sin(a) * r;
        cones.push({ x: gx, y: groundY(gx, gz) + 2.2, z: gz, sx: 2.6 + h2 * 2.4, sy: 5.5 + h3 * 4, sz: 2.6 + h2 * 2.4, yaw: a, color: tone([0.20, 0.32, 0.20], h1) });
        // Tronco del cono: colisión pequeña en el centro, no todo el follaje.
        addCollider(gx, gz, 1.1, 1.1, groundY(gx, gz) - 0.5, groundY(gx, gz) + 3.2);
      }
    } else { // lugar de interés: edificio o torre según el nombre, con pilotes si está en el agua
      const torre = /faro|atalaya|torre|mirador/i.test(p.nombre);
      if (isWaterAt(x, z)) for (const [ox, oz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
        cyls.push({ x: x + ox, y: SEA_LEVEL - 1.4, z: z + oz, sx: 0.5, sy: 4.4, sz: 0.5, yaw: 0, color: [0.30, 0.24, 0.18] });
      }
      if (torre) {
        cyls.push({ x, y: y + 5, z, sx: 2.6, sy: 18, sz: 2.6, yaw: 0, color: tone([0.62, 0.58, 0.50], h2) });
        addCollider(x, z, 2.9, 2.9, y - 0.5, y + 14);
        cones.push({ x, y: y + 15.4, z, sx: 3.2, sy: 3, sz: 3.2, yaw: 0, color: [0.55, 0.18, 0.12] });
      } else {
        const w = 8 + h2 * 8, d = 8 + h3 * 8, bh = 5 + h1 * 8;
        addBox(x, y - 2.2, z, w + 0.4, 4.4, d + 0.4, yaw, wall);
        addBox(x, y + bh / 2 - 0.4, z, w, bh, d, yaw, wall);
        cones.push({ x, y: y + bh + 1.2, z, sx: w * 0.78, sy: 2.8, sz: d * 0.78, yaw: yaw + Math.PI / 4, color: roof });
        // También en el agua (sobre pilotes): el edificio es sólido igual.
        addCollider(x, z, w, d, y - 1, y + bh, yaw);
      }
    }
  }

  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const instanced = (geo, items, name, rough = 0.92) => {
    if (!items.length) return;
    const tex = costaTexture(THREE, name.includes('tejados') ? 'teja' : name.includes('torres') ? 'metal' : 'hormigon');
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0.03, map: tex, bumpMap: tex, bumpScale: 0.7 }), items.length);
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

  // Vegetación baja instanciada junto a lugares en tierra (escala realista, barata)
  const tufts = [];
  for (const p of COSTA_CENIZA.lugares) {
    if (p.tipo === 'región') continue;
    const [px, pz] = costaToWorld(p.x_km, p.y_km);
    if (isWaterAt(px, pz)) continue;
    const n = 6 + Math.floor(hash(p.id + 'veg') * 8);
    for (let i = 0; i < n; i++) {
      const a = hash(p.id + 'a' + i) * Math.PI * 2;
      const r = 7 + hash(p.id + 'r' + i) * 26;
      const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      if (isWaterAt(x, z)) continue;
      tufts.push({ x, z, s: 0.7 + hash(p.id + 's' + i) * 0.9, rot: a });
    }
  }
  if (tufts.length) {
    const veg = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.55, 1.15, 6),
      new THREE.MeshStandardMaterial({ color: 0x55663c, roughness: 1, metalness: 0 }), tufts.length);
    tufts.forEach((t, i) => {
      dummy.position.set(t.x, terrainH(t.x, t.z) + 0.5 * t.s, t.z);
      dummy.rotation.set((hash('vx' + i) - 0.5) * 0.25, t.rot, (hash('vz' + i) - 0.5) * 0.25);
      dummy.scale.setScalar(t.s); dummy.updateMatrix(); veg.setMatrixAt(i, dummy.matrix);
    });
    veg.name = 'costa-ceniza-vegetacion'; veg.castShadow = false; veg.receiveShadow = true;
    root.add(veg);
  }

  scene.add(root);
  return { lugares: placeCount, conexiones: roadCount, rios: COSTA_CENIZA.rios.length, edificios: boxes.length, vegetacion: tufts.length };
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
