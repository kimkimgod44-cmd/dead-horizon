import * as THREE from 'three';

// CLONE XIT - Interiores: casas enterables con puerta, sala, botín y salida
const ROOM_Y = -80;          // los interiores viven bajo el mapa
const ROOM = 11;             // lado de la sala interior
const WALL = 80;             // distancia vertical de referencia (para la plataforma)

const LOOT_KEY = 'cloneXit.loot.v1';
const RESPAWN_DAYS = 3;
const TABLE = [
  { id: 'bandage', min: 1, max: 3, w: 22 },
  { id: 'food', min: 1, max: 2, w: 20 },
  { id: 'water', min: 1, max: 2, w: 18 },
  { id: 'scrap', min: 1, max: 4, w: 15 },
  { id: 'cloth', min: 1, max: 3, w: 10 },
  { id: 'ammo_pistol', min: 6, max: 18, w: 8 },
  { id: 'herbs', min: 1, max: 2, w: 4 },
  { id: 'fuel_can', min: 1, max: 1, w: 2 },
  { id: 'fridge', min: 1, max: 1, w: 0.6 },
  { id: 'generator', min: 1, max: 1, w: 0.4 }
];

// Tablas de botín por tipo de edificio
const TABLES = {
  casa: TABLE,
  hospital: [
    { id: 'bandage', min: 2, max: 5, w: 26 },
    { id: 'herbs', min: 1, max: 3, w: 22 },
    { id: 'food', min: 1, max: 2, w: 12 },
    { id: 'water', min: 1, max: 2, w: 12 },
    { id: 'medkit', min: 1, max: 1, w: 10 },
    { id: 'ammo_pistol', min: 6, max: 12, w: 8 },
    { id: 'scrap', min: 1, max: 3, w: 8 },
    { id: 'fridge', min: 1, max: 1, w: 2 }
  ],
  comisaria: [
    { id: 'ammo_pistol', min: 10, max: 24, w: 30 },
    { id: 'ammo_rifle', min: 6, max: 16, w: 20 },
    { id: 'bandage', min: 1, max: 3, w: 16 },
    { id: 'scrap', min: 1, max: 4, w: 12 },
    { id: 'food', min: 1, max: 2, w: 8 },
    { id: 'water', min: 1, max: 2, w: 8 },
    { id: 'generator', min: 1, max: 1, w: 2 }
  ]
};
const BUILDING_TYPES = {
  casa: { label: 'CASA', color: 0x8a8074, w: 7, d: 6, h: 3.2, wall: 0x6f6458 },
  hospital: { label: 'HOSPITAL', color: 0x9aa0a6, w: 10, d: 9, h: 4.2, wall: 0x8b9299 },
  comisaria: { label: 'COMISARÍA', color: 0x6d7683, w: 8.5, d: 7.5, h: 3.8, wall: 0x5c6470 }
};

export class Interiors {
  constructor(game) {
    this.game = game;
    this.houses = [];
    this.inside = null;
    this.saved = null;
    this.prompt = null;
    this.loot = {};
    try { this.loot = JSON.parse(localStorage.getItem(LOOT_KEY) || '{}'); } catch (e) { this.loot = {}; }
    this.build();
  }

  toast(t) { const d3 = this.game.depth3; if (d3 && d3.showToast) d3.showToast(t, 3600); }

  // ---- casas en el mundo
  build() {
    const spots = [];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const TYPE_ORDER = ['casa', 'hospital', 'casa', 'comisaria', 'hospital', 'casa'];
    for (let tries = 0; tries < 400 && spots.length < 6; tries++) {
      const a = rnd() * Math.PI * 2, r = 40 + rnd() * 150;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 45)) continue;
      const y = this.game.world && this.game.world.terrainHeightAt ? this.game.world.terrainHeightAt(x, z) : 0;
      spots.push({ x, z, y, type: TYPE_ORDER[spots.length % TYPE_ORDER.length] });
    }
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x5a4a3c, roughness: 1 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x3c2f26, roughness: 0.8 });
    for (const s of spots) {
      const def = BUILDING_TYPES[s.type] || BUILDING_TYPES.casa;
      const wallMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.9 });
      const g = new THREE.Group();
      const w = def.w, d = def.d, h = def.h, t = 0.3;
      const box = (bw, bh, bd, px, py, pz, mat) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
        m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
      };
      box(w, h, t, 0, h / 2, -d / 2, wallMat);
      box(w, h, d, 0, h + 0.15, 0, roofMat);
      box(t, h, d, -w / 2, h / 2, 0, wallMat);
      box(t, h, d, w / 2, h / 2, 0, wallMat);
      box(2.6, h, t, -2.2, h / 2, d / 2, wallMat);
      box(2.6, h, t, 2.2, h / 2, d / 2, wallMat);
      box(1.6, h - 0.6, t, 0, (h - 0.6) / 2, d / 2, wallMat);
      const door = box(1.5, 2.3, 0.12, 0, 1.15, d / 2 + 0.08, doorMat);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshStandardMaterial({ color: 0x1b232a, roughness: 0.4 }));
      win.position.set(-2.4, 1.9, -d / 2 + 0.16); g.add(win);
      g.position.set(s.x, s.y, s.z);
      this.game.scene.add(g);
      const col = (cx, cz, cw, cd) => {
        const bb = new THREE.Box3(new THREE.Vector3(cx - cw / 2, s.y, cz - cd / 2), new THREE.Vector3(cx + cw / 2, s.y + h, cz + cd / 2));
        this.game.world.colliders.push(bb);
      };
      col(s.x, s.z - d / 2, w, t);
      col(s.x - w / 2, s.z, t, d);
      col(s.x + w / 2, s.z, t, d);
      col(s.x - w / 2 + 1.3, s.z + d / 2, 2.6, t);
      col(s.x + w / 2 - 1.3, s.z + d / 2, 2.6, t);
      this.houses.push({ id: s.type + this.houses.length, type: s.type, label: def.label, x: s.x, y: s.y, z: s.z, doorZ: s.z + d / 2 + 0.8, door });
    }
    this.buildPrompt();
  }

  buildPrompt() {
    const b = document.createElement('button');
    b.id = 'interior-prompt';
    b.type = 'button';
    b.style.cssText = 'display:none;position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:60;padding:12px 20px;border-radius:12px;border:2px solid #c7ff3d;background:rgba(8,12,10,.92);color:#eef5ea;font:700 14px system-ui,sans-serif;letter-spacing:1px';
    b.addEventListener('click', () => this.toggle());
    document.body.appendChild(b);
    this.prompt = b;
    const l = document.createElement('button');
    l.id = 'loot-btn';
    l.type = 'button';
    l.style.cssText = 'display:none;position:fixed;left:50%;bottom:205px;transform:translateX(-50%);z-index:60;padding:11px 18px;border-radius:12px;border:2px solid #e0b83a;background:rgba(8,12,10,.92);color:#eef5ea;font:700 13px system-ui,sans-serif;letter-spacing:1px';
    l.textContent = '▣ ABRIR';
    l.addEventListener('click', () => this.openCrate());
    document.body.appendChild(l);
    this.lootBtn = l;
  }

  saveLoot() { try { localStorage.setItem(LOOT_KEY, JSON.stringify(this.loot)); } catch (e) { /* sin almacenamiento */ } }

  // dias que faltan para que la caja vuelva a tener cosas
  refillIn(house) {
    const day = this.game.environment ? this.game.environment.day || 1 : 1;
    const last = this.loot[house.id] ?? (day - RESPAWN_DAYS);
    return Math.max(0, RESPAWN_DAYS - (day - last));
  }

  openCrate() {
    const g = this.game;
    if (!this.inside || !this.room) return;
    const left = this.refillIn(this.inside);
    if (left > 0) { this.toast(`La caja está vacía. Vuelve en ${left} ${left === 1 ? 'día' : 'días'}.`); return; }
    const day = g.environment ? g.environment.day || 1 : 1;
    const rollTable = TABLES[this.inside.type] || TABLE;
    const picks = 4 + Math.floor(Math.random() * 3);
    const got = [];
    for (let i = 0; i < picks; i++) {
      const total = rollTable.reduce((s, t) => s + t.w, 0);
      let r = Math.random() * total;
      let pick = rollTable[0];
      for (const t of rollTable) { r -= t.w; if (r <= 0) { pick = t; break; } }
      const qty = pick.min + Math.floor(Math.random() * (pick.max - pick.min + 1));
      if (g.inventory && g.inventory.addItem(pick.id, qty)) got.push(`${qty} × ${pick.id}`);
    }
    this.loot[this.inside.id] = day;
    this.saveLoot();
    this.toast(got.length ? `Encontraste: ${got.join(', ')}.` : 'La caja estaba llena y no pudiste cargar nada.');
  }

  nearest() {
    const p = this.game.player.position;
    let best = null, bd = 3.2;
    for (const h of this.houses) {
      const dist = Math.hypot(h.x - p.x, h.z - p.z);
      if (dist < bd) { bd = dist; best = h; }
    }
    return best;
  }

  toggle() {
    if (this.inside) this.exit(); else this.enter(this.nearest());
  }

  enter(house) {
    const g = this.game;
    if (!house || !g.player.alive) return;
    this.saved = { x: g.player.position.x, y: g.player.position.y, z: g.player.position.z };
    if (!this.room) this.buildRoom();
    this.inside = house;
    const p = g.player.position;
    p.set(this.room.x, ROOM_Y + 0.1, this.room.z + 2);
    g.player.velocityY = 0;
    g.player.grounded = true;
    if (g.zombies) g.zombies.paused = true;
    this.room.light.visible = true;
    this.prompt.textContent = 'SALIR';
    if (this.room && this.room.wallMat) this.room.wallMat.color.setHex((BUILDING_TYPES[house.type]||BUILDING_TYPES.casa).wall);
    this.toast('Estás dentro del ' + (house.label || 'edificio') + '. La puerta del fondo te saca.');
  }

  exit() {
    const g = this.game;
    if (!this.inside || !this.saved) return;
    const p = g.player.position;
    p.set(this.saved.x, this.saved.y + 0.2, this.saved.z);
    g.player.velocityY = 0;
    if (this.room) this.room.light.visible = false;
    if (g.zombies) g.zombies.paused = false;
    this.inside = null;
    this.prompt.style.display = 'none';
    if (this.lootBtn) this.lootBtn.style.display = 'none';
  }

  buildRoom() {
    const g = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(ROOM, 0.2, ROOM), new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 1 }));
    floor.position.set(0, -0.1, 0); g.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x6f6458, roughness: 0.95 });
    this._roomWallMat = wallMat;
    const mk = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat); m.position.set(x, y, z); g.add(m); };
    mk(ROOM, 3, 0.25, 0, 1.5, -ROOM / 2);
    mk(0.25, 3, ROOM, -ROOM / 2, 1.5, 0);
    mk(0.25, 3, ROOM, ROOM / 2, 1.5, 0);
    mk(3.2, 3, 0.25, -3.4, 1.5, ROOM / 2);
    mk(3.2, 3, 0.25, 3.4, 1.5, ROOM / 2);
    mk(ROOM, 0.25, ROOM, 0, 3.05, 0);
    const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.3, 0.2), new THREE.MeshStandardMaterial({ color: 0x6a3f2a, roughness: 0.7 }));
    exitDoor.position.set(0, 1.15, ROOM / 2); g.add(exitDoor);
    const light = new THREE.PointLight(0xffcf94, 1.4, 22, 1.6);
    light.position.set(0, 2.6, 0); light.visible = false; g.add(light);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.8), new THREE.MeshStandardMaterial({ color: 0x5c4a33, roughness: 0.9 }));
    crate.position.set(-3.2, 0.55, -3.6); g.add(crate);
    const x = 0, z = 0;
    g.position.set(x, ROOM_Y, z);
    this.game.scene.add(g);
    if (!this.game.world.platforms) this.game.world.platforms = [];
    this.game.world.platforms.push({ minX: x - ROOM / 2, maxX: x + ROOM / 2, minZ: z - ROOM / 2, maxZ: z + ROOM / 2, y: ROOM_Y });
    this.room = { x, z, group: g, light, crate, looted: false, wallMat };
  }

  update() {
    const g = this.game;
    if (!this.prompt || !this.houses.length) return;
    if (!g.player.alive) { this.prompt.style.display = 'none'; return; }
    if (this.inside) {
      this.prompt.style.display = 'block';
      const p = g.player.position;
      const nearCrate = Math.hypot(p.x - (this.room.x - 3.2), p.z - (this.room.z - 3.6)) < 2.2;
      if (this.lootBtn) {
        this.lootBtn.style.display = nearCrate ? 'block' : 'none';
        if (nearCrate) {
          const left = this.refillIn(this.inside);
          this.lootBtn.textContent = left > 0 ? `▣ VACÍA (${left} d)` : '▣ ABRIR';
        }
      }
      if (p.z > this.room.z + 3) this.exit();
      return;
    }
    const h = this.nearest();
    this.prompt.style.display = h ? 'block' : 'none';
    if (h) this.prompt.textContent = 'ENTRAR AL ' + (h.label || 'EDIFICIO');
  }
}
