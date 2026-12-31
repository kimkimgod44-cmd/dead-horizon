import { terrainH, activeMap, isWaterAt } from './terrain.js';
const COSTA = activeMap() === 'costa-ceniza'; // botín por lugar solo en la web de prueba
import * as THREE from 'three';
import { ITEMS } from './items.js';

const SAVE_KEY = 'deadHorizon.loot.v1';

function hash(x, z) {
  return Math.abs(((x * 73856093) ^ (z * 19349663)) >>> 0);
}

function rngFrom(seed) {
  let t = seed + 0x6D2B79F5;
  return () => {
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const LOOT_TABLES = {
  industrial: [
    ['scrap', 2, 5], ['electronics', 1, 2], ['chemicals', 1, 2], ['wood', 1, 3], ['cloth', 1, 2],
    ['red_dot', 1, 1], ['foregrip', 1, 1], ['backpack_expedition', 1, 1], ['fuel_can', 1, 1], ['nv_scope', 1, 1], ['suppressor_kit', 1, 1]
  ],
  medical: [
    ['bandage', 1, 2], ['herbs', 1, 3], ['medkit', 1, 1], ['cloth', 1, 3], ['water', 1, 1]
  ],
  military: [
    ['ammo_pistol', 8, 24], ['ammo_rifle', 10, 30], ['ammo_shotgun', 2, 8], ['bandage', 1, 2], ['scrap', 1, 4],
    ['helmet_riot', 1, 1], ['vest_tactical', 1, 1], ['extended_mag', 1, 1], ['scope_4x', 1, 1], ['heavy_barrel', 1, 1], ['nv_scope', 1, 1], ['suppressor_kit', 1, 1]
  ],
  residential: [
    ['food', 1, 3], ['water', 1, 3], ['cloth', 1, 3], ['wood', 1, 2], ['scrap', 1, 3], ['bandage', 1, 2], ['ammo_pistol', 6, 18]
  ],
  mystery: [
    ['medkit', 1, 2], ['food', 2, 4], ['water', 2, 4], ['ammo_rifle', 20, 50], ['ammo_shotgun', 8, 20],
    ['nv_scope', 1, 1], ['scope_4x', 1, 1], ['vest_tactical', 1, 1], ['helmet_riot', 1, 1], ['backpack_expedition', 1, 1], ['fuel_can', 1, 2]
  ]
};

export class LootManager {
  constructor(scene, inventory, player, chunkSize, onLoot, onToast) {
    this.scene = scene;
    this.inventory = inventory;
    this.player = player;
    this.chunkSize = chunkSize;
    this.onLoot = onLoot;
    this.onToast = onToast;
    this.crates = new Map();
    this.opened = new Set();
    this.timer = 0;
    this.center = null;
    this.nearest = null;
    this.loadOpened();
    this.crateMaterial = new THREE.MeshStandardMaterial({ color: '#5c6658', roughness: 0.62, metalness: 0.55 });
    this.bandMaterial = new THREE.MeshStandardMaterial({ color: '#a58a42', roughness: 0.5, metalness: 0.7 });
    this.glowMaterial = new THREE.MeshBasicMaterial({ color: '#c7ff3d' });
    this.costaPlaces = null;
    if (COSTA) {
      import('./costa-ceniza-places.js').then((m) => {
        this.costaPlaces = m;
        for (const key of [...this.crates.keys()]) this.removeCell(key);
        this.center = null;
        this.update(this.player.position, 1);
      }).catch(() => { /* sin lugares, botín normal */ });
    }
    this.update(this.player.position, 1);
  }

  loadOpened() {
    try {
      const data = JSON.parse(localStorage.getItem(SAVE_KEY) || '[]');
      if (Array.isArray(data)) data.forEach((id) => this.opened.add(id));
    } catch (error) { /* sin datos guardados */ }
  }

  saveOpened() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify([...this.opened])); } catch (error) { /* sin almacenamiento */ }
  }

  cellOf(x, z) {
    return { cx: Math.floor(x / this.chunkSize), cz: Math.floor(z / this.chunkSize) };
  }

  makeCrate(x, z, type) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.68), this.crateMaterial);
    body.position.y = 0.35;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    for (const side of [-0.38, 0.38]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.66, 0.72), this.bandMaterial);
      band.position.set(side, 0.35, 0);
      band.castShadow = true;
      group.add(band);
    }
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), this.glowMaterial);
    handle.position.set(0, 0.69, 0);
    group.add(handle);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 6, 20), this.glowMaterial);
    ring.position.y = 0.78;
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    group.position.set(x, terrainH(x, z), z);
    group.userData.lootType = type;
    if (type === 'mystery') { body.material = new THREE.MeshStandardMaterial({ color: '#3b1d5e', roughness: 0.5, metalness: 0.4 }); ring.material = new THREE.MeshBasicMaterial({ color: '#c084fc' }); handle.material = ring.material; }
    group.userData.ring = ring;
    return group;
  }

  spawnCell(cx, cz) {
    const key = `${cx}:${cz}`;
    if (this.crates.has(key)) return;
    const base = hash(cx, cz);
    const rand = rngFrom(base);
    const count = 3 + (rand() > 0.5 ? 1 : 0);
    const group = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const id = `${key}:${i}`;
      if (this.opened.has(id)) continue;
      let px = cx * this.chunkSize + this.chunkSize * (0.2 + rand() * 0.6);
      let pz = cz * this.chunkSize + this.chunkSize * (0.2 + rand() * 0.6);
      if (COSTA) { // en Costa Ceniza ningún cofre cae al agua: se reubica dentro de la celda
        for (let t = 0; t < 8 && isWaterAt(px, pz); t++) {
          px = cx * this.chunkSize + this.chunkSize * (0.12 + rand() * 0.76);
          pz = cz * this.chunkSize + this.chunkSize * (0.12 + rand() * 0.76);
        }
        if (isWaterAt(px, pz)) continue;
      }
      const typeRoll = rand();
      const type = typeRoll > 0.92 ? 'mystery' : typeRoll > 0.74 ? 'military' : typeRoll > 0.52 ? 'medical' : typeRoll > 0.28 ? 'industrial' : 'residential';
      const crate = this.makeCrate(px, pz, type);
      crate.userData.id = id;
      group.add(crate);
    }
    if (COSTA && this.costaPlaces) {
      // Un cofre en cada lugar de Costa Ceniza de la celda, del tipo de su botín declarado
      for (const place of this.costaPlaces.COSTA_DATA.lugares) {
        if (place.tipo === 'región') continue;
        const [wx, wz] = this.costaPlaces.costaToWorld(place.x_km, place.y_km);
        if (this.cellOf(wx, wz).cx !== cx || this.cellOf(wx, wz).cz !== cz) continue;
        const id = 'costa:' + place.id;
        if (this.opened.has(id) || isWaterAt(wx, wz)) continue;
        const botin = (place.botin || '').toLowerCase();
        const type = /arma|munición|explosivo/.test(botin) ? 'military'
          : /medicina|botiquín|farmacia/.test(botin) ? 'medical'
          : /material|herramienta|combustible|equipo/.test(botin) ? 'industrial' : 'residential';
        const crate = this.makeCrate(wx + 4.5, wz + 4.5, place.peligro >= 9 ? 'mystery' : type);
        crate.userData.id = id;
        group.add(crate);
      }
    }
    if (group.children.length) {
      this.scene.add(group);
      this.crates.set(key, { group, cx, cz });
    }
  }

  removeCell(key) {
    const cell = this.crates.get(key);
    if (!cell) return;
    this.scene.remove(cell.group);
    this.crates.delete(key);
  }

  update(position, dt) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.45;
    const cell = this.cellOf(position.x, position.z);
    if (!this.center || cell.cx !== this.center.cx || cell.cz !== this.center.cz) {
      this.center = cell;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) this.spawnCell(cell.cx + dx, cell.cz + dz);
      }
      for (const [key, entry] of this.crates) {
        if (Math.abs(entry.cx - cell.cx) > 2 || Math.abs(entry.cz - cell.cz) > 2) this.removeCell(key);
      }
    }
    this.nearest = this.findNearest();
    for (const entry of this.crates.values()) {
      for (const crate of entry.group.children) {
        if (crate.userData.ring) {
          crate.userData.ring.rotation.z += dt * 1.2;
          crate.userData.ring.position.y = 0.78 + Math.sin(performance.now() * 0.003) * 0.04;
        }
      }
    }
  }

  findNearest() {
    let nearest = null;
    let best = 2.6;
    for (const entry of this.crates.values()) {
      for (const crate of entry.group.children) {
        const dx = crate.position.x - this.player.position.x;
        const dz = crate.position.z - this.player.position.z;
        const distance = Math.hypot(dx, dz);
        if (distance < best) {
          best = distance;
          nearest = crate;
        }
      }
    }
    return nearest;
  }

  lootNearest() {
    if (!this.nearest) return false;
    const crate = this.nearest;
    const id = crate.userData.id;
    const type = crate.userData.lootType || 'industrial';
    const rand = rngFrom(hash(Math.floor(crate.position.x), Math.floor(crate.position.z)));
    const received = [];
    const give = (id, qty) => {
      const added = this.inventory.addItem(id, qty);
      if (added > 0) received.push(`${ITEMS[id].name} ×${added}`);
    };
    const supply = crate.userData.supply;
    if (supply) {
      // Cajas de suministro periódicas: siempre munición, vida o ambas
      if (supply === 'ammo' || supply === 'mixed') {
        give('ammo_pistol', 18 + Math.floor(rand() * 24));
        give('ammo_rifle', 20 + Math.floor(rand() * 30));
        give('ammo_shotgun', 6 + Math.floor(rand() * 8));
      }
      if (supply === 'health' || supply === 'mixed') {
        give('medkit', 1 + Math.floor(rand() * 2));
        give('bandage', 2 + Math.floor(rand() * 3));
      }
    } else {
      const table = LOOT_TABLES[type];
      const rolls = (type === 'mystery' ? 6 : 4) + (rand() > 0.6 ? 1 : 0);
      for (let i = 0; i < rolls; i++) {
        const row = table[Math.floor(rand() * table.length)];
        const qty = Math.floor(row[1] + rand() * (row[2] - row[1] + 1));
        give(row[0], qty);
      }
    }
    {
      const g = this.player && this.player.game;
      if (g && g.skills) g.skills.onLoot();
      if (!supply && this.player && Math.random() < (this.player.lootBonus || 0)) {
        const table = LOOT_TABLES[type];
        const row = table[Math.floor(Math.random() * table.length)];
        give(row[0], Math.floor(row[1] + Math.random() * (row[2] - row[1] + 1)));
      }
    }
    crate.parent.remove(crate);
    this.opened.add(id);
    this.saveOpened();
    this.nearest = null;
    if (this.onLoot) this.onLoot(received, type, supply || null);
    if (this.onToast && received.length) this.onToast(`SUMINISTROS: ${received.join(' · ')}`);
    return true;
  }

  exportOpened() {
    return [...this.opened];
  }

  importOpened(ids) {
    this.opened = new Set(Array.isArray(ids) ? ids : []);
    this.saveOpened();
    for (const key of [...this.crates.keys()]) this.removeCell(key);
    this.center = null;
    this.update(this.player.position, 1);
  }

  resetProgress() {
    this.opened.clear();
    this.saveOpened();
    for (const key of [...this.crates.keys()]) this.removeCell(key);
    this.center = null;
    this.update(this.player.position, 1);
  }
}
