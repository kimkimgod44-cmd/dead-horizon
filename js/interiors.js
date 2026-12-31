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
  casa: { label: 'CASA', color: 0x8a8074, w: 7, d: 6, h: 3.2, wall: 0x6f6458, accent: 0xc7a23a },
  hospital: { label: 'HOSPITAL', color: 0x9aa0a6, w: 10, d: 9, h: 4.2, wall: 0x8b9299, accent: 0xd84a3a },
  comisaria: { label: 'COMISARÍA', color: 0x6d7683, w: 8.5, d: 7.5, h: 3.8, wall: 0x5c6470, accent: 0x3a6fd8 }
};
const ITEM_NAMES = {
  bandage: 'vendaje', food: 'comida enlatada', water: 'agua', scrap: 'chatarra',
  cloth: 'tela', ammo_pistol: 'munición de pistola', ammo_rifle: 'munición 5.56',
  herbs: 'hierbas', fuel_can: 'bidón de combustible', fridge: 'nevera',
  generator: 'generador', medkit: 'kit médico'
};
// Cofre misterioso: siempre trae suministros y algo bueno según el edificio.
const MYSTERY = {
  casa: [['food', 2], ['water', 2], ['scrap', 4]],
  hospital: [['medkit', 1], ['bandage', 4], ['water', 2]],
  comisaria: [['ammo_rifle', 18], ['ammo_pistol', 18], ['food', 1]]
};
const GUARANTEED = {
  casa: [['food', 1], ['water', 1]],
  hospital: [['bandage', 2], ['water', 1]],
  comisaria: [['ammo_pistol', 12], ['food', 1]]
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
      const winMat = new THREE.MeshStandardMaterial({ color: 0x1b232a, roughness: 0.4 });
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), winMat);
      win.position.set(-2.4, 1.9, -d / 2 + 0.16); g.add(win);
      for (const wx of [-2.2, 2.2]) {
        const fw = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.9), winMat);
        fw.position.set(wx, 2.0, d / 2 + 0.16); g.add(fw);
      }
      // Letrero de color por tipo: casa dorado, hospital rojo, comisaría azul.
      box(2.2, 0.42, 0.1, 0, 2.72, d / 2 + 0.12, new THREE.MeshStandardMaterial({ color: def.accent, roughness: 0.6 }));
      box(2.0, 0.12, 0.7, 0, 2.45, d / 2 + 0.4, roofMat);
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
    l.addEventListener('click', () => this.openCrate(l.dataset.kind || 'normal'));
    document.body.appendChild(l);
    this.lootBtn = l;
  }

  saveLoot() { try { localStorage.setItem(LOOT_KEY, JSON.stringify(this.loot)); } catch (e) { /* sin almacenamiento */ } }

  // dias que faltan para que la caja vuelva a tener cosas
  refillIn(house, suffix = '') {
    const day = this.game.environment ? this.game.environment.day || 1 : 1;
    const last = this.loot[house.id + suffix] ?? (day - RESPAWN_DAYS);
    return Math.max(0, RESPAWN_DAYS - (day - last));
  }

  openCrate(kind = 'normal') {
    const g = this.game;
    if (!this.inside || !this.room) return;
    const mystery = kind === 'misterioso';
    const suffix = mystery ? ':misterioso' : '';
    const left = this.refillIn(this.inside, suffix);
    if (left > 0) { this.toast(`Está vacío. Vuelve en ${left} ${left === 1 ? 'día' : 'días'}.`); return; }
    const day = g.environment ? g.environment.day || 1 : 1;
    const got = [];
    const give = (id, qty) => {
      if (g.inventory && g.inventory.addItem(id, qty)) got.push(`${qty} × ${ITEM_NAMES[id] || id}`);
    };
    const fixed = mystery ? (MYSTERY[this.inside.type] || MYSTERY.casa)
      : (GUARANTEED[this.inside.type] || GUARANTEED.casa);
    for (const [id, qty] of fixed) give(id, qty);
    const rollTable = TABLES[this.inside.type] || TABLE;
    const picks = mystery ? 2 : 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < picks; i++) {
      const total = rollTable.reduce((sum, t) => sum + t.w, 0);
      let r = Math.random() * total;
      let pick = rollTable[0];
      for (const t of rollTable) { r -= t.w; if (r <= 0) { pick = t; break; } }
      give(pick.id, pick.min + Math.floor(Math.random() * (pick.max - pick.min + 1)));
    }
    this.loot[this.inside.id + suffix] = day;
    this.saveLoot();
    const label = mystery ? 'Cofre misterioso' : 'Caja';
    this.toast(got.length ? `${label}: encontraste ${got.join(', ')}.` : 'No pudiste cargar nada, mochila llena.');
  }

  nearest() {
    const p = this.game.player.position;
    let best = null, bd = 3.2;
    for (const h of this.houses) {
      const dist = Math.hypot(h.x - p.x, h.doorZ - p.z);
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
    if (this.room && this.room.propGroups) {
      for (const [type, group] of Object.entries(this.room.propGroups)) group.visible = type === house.type;
    }
    this.toast('Dentro: ' + (house.label || 'edificio') + '. Hay caja de suministros y cofre misterioso.');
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

  // Muebles por tipo de edificio: grupos low-poly, solo uno visible a la vez.
  buildProps(parent) {
    const mats = {
      wood: new THREE.MeshStandardMaterial({ color: 0x6a5138, roughness: 0.9 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x3c3833, roughness: 0.9 }),
      cloth: new THREE.MeshStandardMaterial({ color: 0x5d6b57, roughness: 1 }),
      clothRed: new THREE.MeshStandardMaterial({ color: 0x7a3a34, roughness: 1 }),
      white: new THREE.MeshStandardMaterial({ color: 0xb8bcb4, roughness: 0.8 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x707880, roughness: 0.55 }),
      blue: new THREE.MeshStandardMaterial({ color: 0x35507a, roughness: 0.8 }),
      red: new THREE.MeshStandardMaterial({ color: 0xa83a30, roughness: 0.8 })
    };
    const groups = {};
    const obstacles = {};
    const mk = (type, w, h, d, x, y, z, mat, solid = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); groups[type].add(m);
      if (solid) obstacles[type].push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
      return m;
    };
    for (const type of ['casa', 'hospital', 'comisaria']) {
      groups[type] = new THREE.Group(); groups[type].visible = false;
      obstacles[type] = []; parent.add(groups[type]);
    }
    // CASA: sofá, mesa, cocina, estante y cama.
    mk('casa', 2.6, 0.55, 1.0, -3.9, 0.28, 0.6, mats.cloth);
    mk('casa', 2.6, 0.9, 0.28, -3.9, 0.75, 1.15, mats.cloth);
    mk('casa', 1.7, 0.12, 1.1, -1.2, 0.72, -0.6, mats.wood);
    mk('casa', 0.14, 0.72, 0.14, -1.9, 0.36, -1.0, mats.dark, false);
    mk('casa', 0.14, 0.72, 0.14, -0.5, 0.36, -0.2, mats.dark, false);
    mk('casa', 2.8, 0.95, 0.8, 1.2, 0.48, -4.9, mats.white);
    mk('casa', 0.9, 1.5, 0.75, 3.0, 0.75, -4.85, mats.metal);
    mk('casa', 0.7, 1.9, 2.4, 5.0, 0.95, 0.4, mats.wood);
    mk('casa', 1.5, 0.45, 2.6, -4.4, 0.23, 3.6, mats.clothRed);
    mk('casa', 1.3, 0.18, 0.6, -4.4, 0.55, 2.6, mats.white, false);
    // HOSPITAL: camas, gabinete médico, escritorio y cruz roja.
    for (const bx of [-3.9, 3.9]) {
      mk('hospital', 1.2, 0.5, 2.8, bx, 0.35, 0.8, mats.metal);
      mk('hospital', 1.1, 0.22, 2.6, bx, 0.68, 0.8, mats.white, false);
      mk('hospital', 0.9, 0.16, 0.55, bx, 0.82, -0.25, mats.white, false);
    }
    mk('hospital', 2.6, 1.9, 0.7, 0.4, 0.95, -4.95, mats.white);
    mk('hospital', 0.55, 0.16, 0.08, 0.4, 1.45, -4.56, mats.red, false);
    mk('hospital', 0.16, 0.55, 0.08, 0.4, 1.45, -4.56, mats.red, false);
    mk('hospital', 2.0, 0.85, 0.9, -3.6, 0.43, 3.9, mats.wood);
    mk('hospital', 0.8, 1.7, 0.6, 4.9, 0.85, 3.8, mats.metal);
    // COMISARÍA: escritorios, casilleros, armero y celda.
    mk('comisaria', 2.2, 0.85, 1.0, -2.8, 0.43, 0.4, mats.wood);
    mk('comisaria', 2.2, 0.85, 1.0, 1.8, 0.43, 1.6, mats.wood);
    mk('comisaria', 0.8, 2.0, 3.2, 5.0, 1.0, -0.6, mats.blue);
    mk('comisaria', 3.0, 1.9, 0.55, -0.6, 0.95, -5.0, mats.dark);
    for (let i = 0; i < 4; i++) mk('comisaria', 0.12, 1.15, 0.12, -1.7 + i * 0.72, 1.05, -4.68, mats.metal, false);
    for (let i = 0; i < 6; i++) mk('comisaria', 0.09, 2.3, 0.09, -5.15, 1.15, 2.2 + i * 0.42, mats.metal, false);
    mk('comisaria', 0.12, 0.12, 2.6, -5.15, 2.32, 3.25, mats.metal, false);
    mk('comisaria', 1.1, 0.4, 2.2, -4.55, 0.2, 3.5, mats.dark);
    return { groups, obstacles };
  }

  buildRoom() {
    const g = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(ROOM, 0.2, ROOM), new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 1 }));
    floor.position.set(0, -0.1, 0); g.add(floor);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.4), new THREE.MeshStandardMaterial({ color: 0x54443a, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.02, 0.4); g.add(rug);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x6f6458, roughness: 0.95 });
    this._roomWallMat = wallMat;
    const mk = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat); m.position.set(x, y, z); g.add(m); };
    mk(ROOM, 3, 0.25, 0, 1.5, -ROOM / 2);
    mk(0.25, 3, ROOM, -ROOM / 2, 1.5, 0);
    mk(0.25, 3, ROOM, ROOM / 2, 1.5, 0);
    mk(3.2, 3, 0.25, -3.4, 1.5, ROOM / 2);
    mk(3.2, 3, 0.25, 3.4, 1.5, ROOM / 2);
    mk(ROOM, 0.25, ROOM, 0, 3.05, 0);
    // Ventanas tapadas con luz tenue: se lee como interior, no caja negra.
    const winMat = new THREE.MeshStandardMaterial({ color: 0x2c3a42, roughness: 0.35, emissive: 0x16222a });
    for (const [x, z, ry] of [[-3, -5.35, 0], [3, -5.35, 0], [-5.35, -2, Math.PI / 2], [5.35, 2, -Math.PI / 2]]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), winMat);
      win.position.set(x, 1.9, z); win.rotation.y = ry; g.add(win);
    }
    const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.3, 0.2), new THREE.MeshStandardMaterial({ color: 0x6a3f2a, roughness: 0.7 }));
    exitDoor.position.set(0, 1.15, ROOM / 2); g.add(exitDoor);
    const light = new THREE.PointLight(0xffcf94, 1.4, 22, 1.6);
    light.position.set(0, 2.6, 0); light.visible = false; g.add(light);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0x8a5f22 }));
    lamp.position.set(0, 2.72, 0); g.add(lamp);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.8), new THREE.MeshStandardMaterial({ color: 0x5c4a33, roughness: 0.9 }));
    crate.position.set(-3.2, 0.55, -3.6); g.add(crate);
    const crateLid = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.9), new THREE.MeshStandardMaterial({ color: 0x7a623f, roughness: 0.85 }));
    crateLid.position.set(-3.2, 1.16, -3.6); g.add(crateLid);
    // Cofre misterioso morado/dorado, esquina opuesta a la caja.
    const mystery = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.9), new THREE.MeshStandardMaterial({ color: 0x4a2d63, roughness: 0.6 }));
    mystery.position.set(3.6, 0.5, -3.7); g.add(mystery);
    const mysteryLid = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 1.0), new THREE.MeshStandardMaterial({ color: 0xc7a23a, roughness: 0.45 }));
    mysteryLid.position.set(3.6, 1.08, -3.7); g.add(mysteryLid);
    const props = this.buildProps(g);
    const x = 0, z = 0;
    g.position.set(x, ROOM_Y, z);
    this.game.scene.add(g);
    if (!this.game.world.platforms) this.game.world.platforms = [];
    this.game.world.platforms.push({ minX: x - ROOM / 2, maxX: x + ROOM / 2, minZ: z - ROOM / 2, maxZ: z + ROOM / 2, y: ROOM_Y });
    this.room = { x, z, group: g, light, crate, mystery, looted: false, wallMat, propGroups: props.groups, obstacles: props.obstacles };
  }

  update() {
    const g = this.game;
    if (!this.prompt || !this.houses.length) return;
    if (!g.player.alive) { this.prompt.style.display = 'none'; if (this.lootBtn) this.lootBtn.style.display = 'none'; return; }
    if (this.inside) {
      this.prompt.style.display = 'block';
      const p = g.player.position;
      // Paredes: no atravesar ni caer fuera de la sala.
      p.x = Math.max(this.room.x - 4.9, Math.min(this.room.x + 4.9, p.x));
      p.z = Math.max(this.room.z - 4.9, Math.min(this.room.z + 4.9, p.z));
      // Muebles sólidos del tipo actual + cajas.
      const solids = [...(this.room.obstacles[this.inside.type] || []),
        { minX: -4.0, maxX: -2.4, minZ: -4.0, maxZ: -3.2 },
        { minX: 2.85, maxX: 4.35, minZ: -4.15, maxZ: -3.25 }];
      for (const o of solids) {
        const lx = p.x - this.room.x, lz = p.z - this.room.z, r = 0.35;
        if (lx > o.minX - r && lx < o.maxX + r && lz > o.minZ - r && lz < o.maxZ + r) {
          const pushL = lx - (o.minX - r), pushR = (o.maxX + r) - lx;
          const pushB = lz - (o.minZ - r), pushF = (o.maxZ + r) - lz;
          const m = Math.min(pushL, pushR, pushB, pushF);
          if (m === pushL) p.x = this.room.x + o.minX - r;
          else if (m === pushR) p.x = this.room.x + o.maxX + r;
          else if (m === pushB) p.z = this.room.z + o.minZ - r;
          else p.z = this.room.z + o.maxZ + r;
        }
      }
      const dCrate = Math.hypot(p.x - (this.room.x - 3.2), p.z - (this.room.z - 3.6));
      const dMystery = Math.hypot(p.x - (this.room.x + 3.6), p.z - (this.room.z - 3.7));
      const kind = dMystery < dCrate ? 'misterioso' : 'normal';
      const near = Math.min(dCrate, dMystery) < 2.3;
      if (this.lootBtn) {
        this.lootBtn.style.display = near ? 'block' : 'none';
        if (near) {
          this.lootBtn.dataset.kind = kind;
          const left = this.refillIn(this.inside, kind === 'misterioso' ? ':misterioso' : '');
          this.lootBtn.textContent = left > 0 ? `▣ VACÍA (${left} d)`
            : (kind === 'misterioso' ? '★ COFRE MISTERIOSO' : '▣ ABRIR SUMINISTROS');
        }
      }
      // Salir solo por la puerta del fondo, no al cruzar media sala.
      if (p.z > this.room.z + 4.55 && Math.abs(p.x - this.room.x) < 1.15) this.exit();
      return;
    }
    const h = this.nearest();
    this.prompt.style.display = h ? 'block' : 'none';
    if (h) this.prompt.textContent = 'ENTRAR: ' + (h.label || 'EDIFICIO');
  }
}
