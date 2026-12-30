// Dead Horizon — Mapa original 500 km2 (segun solo-mapa.txt, pedido por Yumi 2026-12-29)
// Region completa sobre el mundo de 1920x1920 unidades (1 unidad = 11.65 m; lado 22.36 km = 500 km2):
// capital central con distritos, 4 ciudades medianas, pueblos/aldeas/campamentos y naturaleza.
// Edificios con interior explorable (muros con puerta, muebles, cofre con loot logico),
// zombis por zona segun peligro y occlusion culling: frustum + distancia + rayos contra
// edificios que tapan lo que hay detras (lo tapado no se dibuja, estilo video de Yumi).
import * as THREE from 'three';
import { terrainH } from './terrain.js';

export const MAP_SCALE_M = 11.65; // metros por unidad para completar 500 km2

// x,z en unidades del mundo; r radio de zona; peligro 1-4; loot = tabla logica
export const MAP_ZONES = [
  { n: 'CAPITAL · CENTRO HISTORICO', x: 0, z: 0, r: 235, danger: 3, loot: 'residential', clear: true,
    b: [['Iglesia', 'iglesia'], ['Ayuntamiento', 'oficina'], ['Mercado', 'tienda'], ['Centro comercial', 'tienda'], ['Hospital general', 'hospital'], ['Comisaria', 'comisaria'], ['Universidad', 'oficina'], ['Museo', 'museo'], ['Estacion central', 'estacion'], ['Estadio', 'estadio'], ['Hotel de lujo', 'hotel'], ['Rascacielos', 'oficina'], ['Departamentos', 'casa'], ['Banco', 'banco']] },
  { n: 'CIUDAD PUERTO', x: -720, z: -680, r: 175, danger: 3, loot: 'industrial', clear: true,
    b: [['Almacen portuario', 'almacen'], ['Mercado de pescado', 'tienda'], ['Faro del puerto', 'faro'], ['Oficina de aduana', 'oficina'], ['Taller naval', 'taller'], ['Casa de pescador', 'casa']] },
  { n: 'CIUDAD INDUSTRIAL', x: -740, z: 260, r: 165, danger: 3, loot: 'industrial', clear: true,
    b: [['Fabrica', 'fabrica'], ['Planta electrica', 'fabrica'], ['Almacen grande', 'almacen'], ['Taller mecanico', 'taller'], ['Deposito de chatarra', 'almacen'], ['Casa de obrero', 'casa']] },
  { n: 'CIUDAD AEROPUERTO', x: 480, z: -520, r: 240, danger: 4, loot: 'military', clear: true, b: [] },
  { n: 'CIUDAD TURISTICA', x: 720, z: 680, r: 175, danger: 2, loot: 'residential', clear: true,
    b: [['Hotel playa', 'hotel'], ['Restaurante', 'tienda'], ['Tienda de recuerdos', 'tienda'], ['Casa de vacaciones', 'casa'], ['Museo del lago', 'museo'], ['Cafeteria', 'tienda']] },
  { n: 'PUEBLO AGRICOLA', x: 720, z: -120, r: 150, danger: 1, loot: 'residential',
    b: [['Granero', 'granero'], ['Casa del granjero', 'casa'], ['Silo', 'silo'], ['Tienda del pueblo', 'tienda'], ['Establo', 'granero']] },
  { n: 'PUEBLO MINERO', x: -120, z: -760, r: 150, danger: 3, loot: 'industrial',
    b: [['Entrada de la mina', 'mina'], ['Fundicion', 'fabrica'], ['Casa de minero', 'casa'], ['Almacen de explosivos', 'almacen'], ['Oficina de la mina', 'oficina']] },
  { n: 'ALDEA PESQUERA', x: 760, z: -720, r: 140, danger: 2, loot: 'residential',
    b: [['Cabana de pescador', 'casa'], ['Faro pequeno', 'faro'], ['Almacen de redes', 'almacen'], ['Casa de la aldea', 'casa']] },
  { n: 'CAMPAMENTO DE SUPERVIVIENTES', x: 340, z: 340, r: 120, danger: 2, loot: 'residential',
    b: [['Refugio del campamento', 'casa'], ['Almacen de suministros', 'almacen'], ['Cabana medica', 'hospital']] },
  { n: 'BASE MILITAR', x: -520, z: 520, r: 185, danger: 4, loot: 'military', clear: true, b: [] },
  { n: 'PRISION', x: -340, z: -340, r: 140, danger: 4, loot: 'military', clear: true,
    b: [['Bloque de celdas', 'prision'], ['Comedor de la prision', 'prision'], ['Torre de guardia', 'torre'], ['Enfermeria', 'hospital']] },
  { n: 'CASTILLO Y RUINAS', x: 60, z: 780, r: 150, danger: 4, loot: 'mystery',
    b: [['Castillo', 'castillo'], ['Cripta', 'cripta'], ['Templo antiguo', 'iglesia'], ['Torre del castillo', 'torre']] },
  { n: 'BOSQUE DENSO', x: -780, z: -120, r: 170, danger: 2, loot: 'residential',
    b: [['Cabana del guardabosques', 'casa'], ['Refugio del bosque', 'casa']] },
  { n: 'MONTANAS Y VALLE', x: 780, z: 140, r: 160, danger: 3, loot: 'industrial',
    b: [['Observatorio', 'torre'], ['Cabana de montana', 'casa'], ['Antena de radio', 'torre']] },
  { n: 'LAGO Y PRESA', x: 340, z: -340, r: 150, danger: 2, loot: 'industrial',
    b: [['Presa hidroelectrica', 'fabrica'], ['Casa del lago', 'casa'], ['Almacen del muelle', 'almacen']] },
  { n: 'PLAYA E ISLAS', x: 840, z: -840, r: 130, danger: 2, loot: 'mystery',
    b: [['Faro de la isla', 'faro'], ['Cabana de playa', 'casa']] },
  { n: 'DESIERTO', x: 860, z: 420, r: 140, danger: 3, loot: 'residential',
    b: [['Gasolinera solitaria', 'gasolinera'], ['Motel abandonado', 'hotel'], ['Taller de carretera', 'taller']] },
  { n: 'PANTANO', x: -340, z: 800, r: 150, danger: 3, loot: 'medical',
    b: [['Cabana sobre pilotes', 'casa'], ['Refugio del pantano', 'casa']] },
  { n: 'CEMENTERIO', x: 200, z: 200, r: 110, danger: 3, loot: 'mystery',
    b: [['Mausoleo', 'cripta'], ['Iglesia pequena', 'iglesia']] },
  { n: 'GRANJA Y CAMPOS', x: 540, z: 180, r: 140, danger: 1, loot: 'residential',
    b: [['Invernadero', 'granero'], ['Establo grande', 'granero'], ['Casa de la granja', 'casa']] }
];

const LOOT_BY_KIND = {
  hospital: [['medkit', 1], ['bandage', 2], ['herbs', 2]],
  comisaria: [['ammo_pistol', 18], ['ammo_rifle', 20], ['vest_tactical', 1]],
  prision: [['ammo_shotgun', 8], ['bandage', 2], ['scrap', 3]],
  fabrica: [['scrap', 5], ['electronics', 2], ['chemicals', 2]],
  taller: [['scrap', 4], ['fuel_can', 1], ['cloth', 2]],
  almacen: [['scrap', 3], ['wood', 3], ['food', 2]],
  tienda: [['food', 3], ['water', 3], ['cloth', 2]],
  hotel: [['food', 2], ['water', 2], ['bandage', 1]],
  casa: [['food', 2], ['water', 2], ['bandage', 1], ['cloth', 2]],
  oficina: [['electronics', 2], ['scrap', 2], ['water', 1]],
  museo: [['medkit', 1], ['scope_4x', 1], ['food', 2]],
  banco: [['medkit', 1], ['ammo_rifle', 30], ['vest_tactical', 1]],
  estadio: [['medkit', 2], ['ammo_rifle', 40], ['helmet_riot', 1]],
  estacion: [['food', 2], ['scrap', 3], ['ammo_pistol', 12]],
  iglesia: [['bandage', 2], ['herbs', 3], ['water', 2]],
  cripta: [['medkit', 1], ['nv_scope', 1], ['ammo_shotgun', 10]],
  castillo: [['medkit', 2], ['scope_4x', 1], ['ammo_rifle', 30]],
  faro: [['food', 2], ['water', 2], ['electronics', 1]],
  mina: [['scrap', 6], ['chemicals', 3], ['fuel_can', 1]],
  granero: [['food', 4], ['herbs', 3], ['wood', 3]],
  silo: [['food', 4], ['water', 2]],
  gasolinera: [['fuel_can', 2], ['food', 2], ['scrap', 2]],
  torre: [['ammo_rifle', 20], ['bandage', 1]]
};
const MYSTERY_KINDS = new Set(['museo', 'banco', 'estadio', 'cripta', 'castillo', 'faro']);

const MAT = {};
function mat(color) {
  if (!MAT[color]) MAT[color] = new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true });
  return MAT[color];
}
const WALL_TONES = ['#6b6a60', '#5d6058', '#71685a', '#565b55', '#655f52'];
const ROOF_TONES = ['#4a3d33', '#3e4448', '#54453a', '#46423c'];
const KIND_ACCENT = { hospital: '#b8b8b0', comisaria: '#3c4a5a', iglesia: '#8a7f68', fabrica: '#6e5540', tienda: '#7a6a4a', hotel: '#6a5a6e', museo: '#7d7466', banco: '#5a6a5e', estadio: '#4e6a4e', faro: '#a33b32', castillo: '#5c5c60', cripta: '#4c4c52', prision: '#5a5e5a', mina: '#4a4038', granero: '#7a4a3a', gasolinera: '#8a6a3a', torre: '#5a6068', silo: '#8a8d90', estacion: '#5e5648', almacen: '#5f6658', taller: '#66584a', oficina: '#5c6468', casa: '#71685a' };

function signTexture(text, accent) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 48;
  const g = c.getContext('2d');
  g.fillStyle = '#22261f'; g.fillRect(0, 0, 256, 48);
  g.fillStyle = accent; g.fillRect(0, 0, 256, 6); g.fillRect(0, 42, 256, 6);
  g.fillStyle = '#e8e2cc'; g.font = 'bold 19px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text.toUpperCase().slice(0, 24), 128, 25);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildMapaOriginal(scene, streaming, zombieSpawns) {
  const root = new THREE.Group(); root.name = 'MapaOriginal500km2'; scene.add(root);
  const occludees = [];   // {group, center:Vector3, radius, box:Box3}
  const occluders = [];   // Box3 de edificios (tapan lo de detras)
  const chests = [];      // {x,z,kind,name,group,opened}
  let opened = new Set();
  try { opened = new Set(JSON.parse(localStorage.getItem('dh.mapaOriginal.cofres.v1') || '[]')); } catch (e) { /* sin guardado */ }
  let seed = 20261229;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

  const addCollider = (x, y, z, w, d, h) => {
    const b = new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2));
    streaming.colliders.push(b); return b;
  };
  const box = (parent, w, h, d, color, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  };

  function building(zone, name, kind, x, z, big) {
    const y = terrainH(x, z);
    const w = big ? 22 + rnd() * 8 : 13 + rnd() * 7;
    const d = big ? 18 + rnd() * 6 : 12 + rnd() * 6;
    const floors = kind === 'oficina' ? 4 : (big ? 2 : 1);
    const h = 3.4 * floors + 0.6;
    const g = new THREE.Group(); g.position.set(x, y, z); g.name = name;
    const wall = WALL_TONES[Math.floor(rnd() * WALL_TONES.length)];
    const accent = KIND_ACCENT[kind] || '#6b6a60';
    const t = 0.45, doorW = 2.2;
    // suelo y muros con hueco de puerta al sur: interior explorable de verdad
    box(g, w, 0.25, d, '#4c4a44', 0, 0, 0);
    box(g, w, h, t, wall, 0, 0, -d / 2);
    box(g, t, h, d, wall, -w / 2, 0, 0);
    box(g, t, h, d, wall, w / 2, 0, 0);
    const seg = (w - doorW) / 2;
    box(g, seg, h, t, wall, -(doorW / 2 + seg / 2), 0, d / 2);
    box(g, seg, h, t, wall, doorW / 2 + seg / 2, 0, d / 2);
    box(g, doorW, h - 2.6, t, wall, 0, 2.6, d / 2);
    // techo y franja de color del tipo de edificio
    box(g, w + 1, 0.5, d + 1, ROOF_TONES[Math.floor(rnd() * ROOF_TONES.length)], 0, h, 0);
    box(g, w + 0.2, 0.7, d + 0.2, accent, 0, h - 0.9, 0);
    if (kind === 'iglesia' || kind === 'castillo' || kind === 'torre' || kind === 'faro') {
      box(g, 3.4, 7, 3.4, wall, w / 2 - 2, h, -d / 2 + 2);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.5, 4), mat(accent));
      spire.position.set(w / 2 - 2, h + 9.2, -d / 2 + 2); spire.rotation.y = Math.PI / 4; spire.castShadow = true; g.add(spire);
    }
    if (kind === 'hospital') { box(g, 3.2, 1, 0.3, '#a33b32', 0, h - 2.2, d / 2 + 0.3); box(g, 1, 3.2, 0.3, '#a33b32', 0, h - 3.3, d / 2 + 0.3); }
    if (kind === 'fabrica' || kind === 'mina') box(g, 2, 9, 2, '#5a4a40', -w / 2 + 2.5, h, -d / 2 + 2.5);
    if (kind === 'silo') { const s = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 11, 10), mat(accent)); s.position.set(0, 5.5, 0); s.castShadow = true; g.add(s); }
    if (kind === 'estadio') { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; box(g, 6, 3.5, 2, accent, Math.cos(a) * (w / 2 + 3), 0, Math.sin(a) * (d / 2 + 3)); } }
    // ventanas oscuras pixel
    for (let i = 0; i < Math.floor(w / 4); i++) box(g, 1.4, 1.6, 0.15, '#161c20', -w / 2 + 2.5 + i * 4, 1.7, -d / 2 - 0.1);
    // letrero con el nombre
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w - 2, 13), 2.1),
      new THREE.MeshBasicMaterial({ map: signTexture(name, accent) }));
    sign.position.set(0, h - 0.2, d / 2 + 0.55); g.add(sign);
    // interior: muebles segun tipo + cofre con loot logico
    const furn = ['#5a4c3c', '#4e5548', '#66584a', '#4a4e55'];
    for (let i = 0; i < 5; i++) {
      const fx = (rnd() - 0.5) * (w - 4), fz = -d / 2 + 2 + rnd() * (d - 5);
      if (Math.abs(fx) < 2 && fz > d / 2 - 4) continue;
      box(g, 1.6 + rnd() * 1.6, 0.9 + rnd() * 0.9, 1.1, furn[i % furn.length], fx, 0.25, fz);
    }
    const mystery = MYSTERY_KINDS.has(kind);
    const chestG = new THREE.Group();
    box(chestG, 1.15, 0.75, 0.85, mystery ? '#3b2a55' : '#5c6658', 0, 0, 0);
    box(chestG, 1.25, 0.22, 0.95, mystery ? '#c9a227' : '#a58a42', 0, 0.75, 0);
    const glow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 6, 18),
      new THREE.MeshBasicMaterial({ color: mystery ? '#c084fc' : '#c7ff3d' }));
    glow.rotation.x = Math.PI / 2; glow.position.y = 1.25; chestG.add(glow);
    const cx = x + (rnd() - 0.5) * (w - 6), cz = z - d / 2 + 2.6;
    chestG.position.set(cx - x, 0.25, cz - z); g.add(chestG);
    const id = zone.n + '|' + name;
    chests.push({ id, x: cx, z: cz, kind, name, mystery, group: chestG, opened: opened.has(id) });
    if (opened.has(id)) chestG.visible = false;
    root.add(g);
    // colisionadores de muros (la puerta queda libre)
    addCollider(x, y, z - d / 2, w, t, h);
    addCollider(x - w / 2, y, z, t, d, h);
    addCollider(x + w / 2, y, z, t, d, h);
    addCollider(x - (doorW / 2 + seg / 2), y, z + d / 2, seg, t, h);
    addCollider(x + (doorW / 2 + seg / 2), y, z + d / 2, seg, t, h);
    const bb = new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2));
    occluders.push(bb);
    occludees.push({ group: g, center: new THREE.Vector3(x, y + h / 2, z), radius: Math.hypot(w, d) / 2 + 2, box: bb });
    return g;
  }

  let buildingCount = 0;
  for (const zone of MAP_ZONES) {
    const list = zone.b || [];
    list.forEach(([name, kind], i) => {
      const ring = zone.n.startsWith('CAPITAL') ? 62 + Math.floor(i / 5) * 58 : 34 + Math.floor(i / 3) * 42;
      const a = (i / Math.max(1, list.length)) * Math.PI * 2 + rnd() * 0.35;
      let x = zone.x + Math.cos(a) * ring, z = zone.z + Math.sin(a) * ring;
      x = Math.max(-920, Math.min(920, x)); z = Math.max(-920, Math.min(920, z));
      if (Math.hypot(x, z - 16) < 48) { x += 60; } // spawn libre
      building(zone, name, kind, x, z, zone.danger >= 3 || i === 0);
      buildingCount++;
    });
    // zombis de la zona segun peligro (spawns reales del manager)
    const nz = zone.danger * 3;
    for (let i = 0; i < nz; i++) {
      const a = rnd() * Math.PI * 2, r = 25 + rnd() * (zone.r - 40);
      zombieSpawns.push(new THREE.Vector3(
        Math.max(-930, Math.min(930, zone.x + Math.cos(a) * r)), 0,
        Math.max(-930, Math.min(930, zone.z + Math.sin(a) * r))));
    }
    // props de zona: barricadas, coches quemados, lapidas/contenedores segun tipo
    const props = new THREE.Group(); props.name = zone.n + ' props';
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2, r = 18 + rnd() * (zone.r - 30);
      const x = Math.max(-935, Math.min(935, zone.x + Math.cos(a) * r));
      const z = Math.max(-935, Math.min(935, zone.z + Math.sin(a) * r));
      if (Math.hypot(x, z - 16) < 30) continue;
      const y = terrainH(x, z);
      const kind = zone.n.includes('CEMENTERIO') ? 'lapida' : zone.n.includes('PUERTO') ? 'contenedor' : i % 3 === 0 ? 'coche' : 'barricada';
      if (kind === 'lapida') box(props, 0.9, 1.3, 0.25, '#7d7f7a', x, y, z);
      else if (kind === 'contenedor') { box(props, 6, 2.6, 2.4, ['#6e4a3a', '#3f5a5e', '#5e5a3a'][i % 3], x, y, z); addCollider(x, y, z, 6, 2.4, 2.6); }
      else if (kind === 'coche') { box(props, 2, 0.8, 4.4, '#3c4045', x, y + 0.35, z); box(props, 1.8, 0.7, 2.2, '#2c3034', x, y + 1.15, z); addCollider(x, y, z, 2.2, 4.6, 1.8); }
      else { box(props, 3.2, 1.1, 0.6, '#5a4c3c', x, y, z); addCollider(x, y, z, 3.2, 0.8, 1.1); }
    }
    root.add(props);
    occludees.push({ group: props, center: new THREE.Vector3(zone.x, 2, zone.z), radius: zone.r, box: null, propsOnly: true });
  }

  // ---- Occlusion culling: frustum + distancia + rayo contra edificios occluders
  const frustum = new THREE.Frustum(), projView = new THREE.Matrix4();
  const sphere = new THREE.Sphere(), ray = new THREE.Ray(), hit = new THREE.Vector3();
  let timer = 0, cursor = 0, culled = 0;
  function occludedFrom(origin, target, selfBox) {
    const dir = target.clone().sub(origin); const dist = dir.length();
    if (dist < 42) return false; // cerca nunca se oculta (evita parpadeo)
    ray.set(origin, dir.normalize());
    for (const b of occluders) {
      if (b === selfBox) continue;
      if (ray.intersectBox(b, hit) && origin.distanceTo(hit) < dist - 6) return true;
    }
    return false;
  }
  function update(position, dt, camera) {
    timer += dt || 0;
    // cofres: abrir al acercarse, loot logico al inventario
    const game = window.__cloneXit;
    if (game && game.inventory && game.state === 'playing') {
      for (const c of chests) {
        if (c.opened) continue;
        if (Math.hypot(position.x - c.x, position.z - c.z) < 2.4) {
          c.opened = true; c.group.visible = false; opened.add(c.id);
          try { localStorage.setItem('dh.mapaOriginal.cofres.v1', JSON.stringify([...opened])); } catch (e) { /* sin guardado */ }
          const items = LOOT_BY_KIND[c.kind] || LOOT_BY_KIND.casa;
          for (const [id, qty] of items) { try { game.inventory.addItem(id, qty); } catch (e) { /* item no valido */ } }
          if (game.depth3 && game.depth3.showToast) game.depth3.showToast((c.mystery ? 'Cofre misterioso: ' : 'Cofre: ') + c.name, 3200);
        }
      }
    }
    if (timer < 0.22) return; timer = 0;
    if (camera) { projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(projView); }
    const origin = camera ? camera.position : position;
    // por tandas para no congelar el telefono
    const batch = Math.ceil(occludees.length / 3);
    for (let k = 0; k < batch; k++) {
      const o = occludees[cursor]; cursor = (cursor + 1) % occludees.length;
      const dist = Math.hypot(o.center.x - position.x, o.center.z - position.z);
      let visible = dist < (o.propsOnly ? 300 : 340);
      if (visible && camera) { sphere.set(o.center, o.radius); visible = frustum.intersectsSphere(sphere); }
      if (visible && !o.propsOnly && dist > 42) {
        const c = o.center;
        const samples = [c, new THREE.Vector3(c.x, c.y + o.radius * 0.55, c.z),
          new THREE.Vector3(o.box.min.x, c.y, o.box.min.z), new THREE.Vector3(o.box.max.x, c.y, o.box.max.z)];
        visible = samples.some((s) => !occludedFrom(origin, s, o.box));
      }
      if (o.group.visible !== visible) { o.group.visible = visible; culled += visible ? -1 : 1; }
    }
  }

  return { root, zones: MAP_ZONES, buildings: buildingCount, chests: chests.length, occludees: occludees.length, update,
    stats: () => ({ culled, total: occludees.length }) };
}
