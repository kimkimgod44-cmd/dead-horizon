
import { terrainH, activeMap } from './terrain.js';
import { populateCell, releaseCell, addHorizonSmoke } from './world-props.js';
import * as THREE from 'three';
import { ITEMS } from './items.js';

const CELL = 48;
const WORLD_HALF = 960;
const ROAD_STEP = 160;
const LOAD_R = 2;
const UNLOAD_R = 3;
const BOARD_MESSAGES = [
  'DIA 9: LA PUERTA SUR ESTA ROTA. NO USEN EL PASILLO.',
  'LOS DE ARRIBA SIGUEN VIVOS. GOLPEEN TRES VECES.',
  'EL AGUA DEL POZO SABE A METAL. HIERVAN TODO.',
  'AL ESTE HAY UN REFUGIO. SIGAN LA VIA DEL TREN.',
  'NO ENCIENDAN LUCES DESPUES DE LAS 8.'
];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
function roadDist(v) {
  const r = (((v + WORLD_HALF) % ROAD_STEP) + ROAD_STEP) % ROAD_STEP;
  return Math.min(r, ROAD_STEP - r);
}
function nearestRoad(v) {
  return Math.round((v + WORLD_HALF) / ROAD_STEP) * ROAD_STEP - WORLD_HALF;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const PLANE = new THREE.PlaneGeometry(1, 1);
const MATS = {};
function mat(key, color, extra = {}) {
  if (!MATS[key]) MATS[key] = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.05, ...extra });
  return MATS[key];
}
const TEXTURES = {};

// Revoque con grano, manchas y zócalo sucio para las paredes de las casas
let _plaster = null;
function plasterTexture() {
  if (_plaster) return _plaster;
  const s = 256;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#d9d9d6'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 6000; i++) {
    const v = 150 + Math.random() * 105;
    g.fillStyle = `rgba(${v},${v},${v},${0.10 + Math.random() * 0.14})`;
    g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  // juntas horizontales tenues (paneles de revoque)
  g.strokeStyle = 'rgba(60,60,55,0.22)'; g.lineWidth = 1;
  for (const y of [s * 0.34, s * 0.68]) { g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke(); }
  // humedad: oscurece hacia el suelo
  const gr = g.createLinearGradient(0, 0, 0, s);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.72, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(25,20,12,0.55)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * s, len = 30 + Math.random() * 120;
    const st = g.createLinearGradient(0, 0, 0, len);
    st.addColorStop(0, 'rgba(20,18,12,0.22)'); st.addColorStop(1, 'rgba(20,18,12,0)');
    g.save(); g.translate(x, Math.random() * s * 0.5); g.fillStyle = st; g.fillRect(0, 0, 2 + Math.random() * 6, len); g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  _plaster = t;
  return t;
}
function textTexture(key, lines, w, h, bg, fg, font) {
  if (TEXTURES[key]) return TEXTURES[key];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  const step = h / (lines.length + 1);
  lines.forEach((l, i) => g.fillText(l, w / 2, step * (i + 1)));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  TEXTURES[key] = t;
  return t;
}
function wrapLines(text, n) {
  const words = text.split(' '); const out = []; let cur = '';
  for (const wd of words) { if ((cur + ' ' + wd).trim().length > n) { out.push(cur.trim()); cur = wd; } else cur += ' ' + wd; }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export class UrbanSystems {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.cells = new Map();
    this.loadR = 2;
    this.worldSeed = 0;
    this.worldGen = { cars: 1, props: 1, structs: 1, detail: 6, variants: true };
    this.interactables = [];
    this.time = 0;
    this.scanTimer = 0;
    this.hidden = null;
    this.stumble = 0;
    this.tripCooldown = 0;
    this.trashCooldown = 0;
    this.holdKey = false;
    this.holdTarget = null;
    this.holdProgress = 0;
    this.badFuel = 0;
    this.fuelStall = 20;
    this.insideHouse = null;
    this.insideTimer = 0;
    this.darkTarget = 0;
    this.darkLevel = 0;
    this.lastPos = null;
    this.speed = 0;
    this.audioCtx = null;
    this.current = null;
    this.root = new THREE.Group();
    this.root.name = 'UrbanProps';
    this.scene.add(this.root);
    this._buildUi();
    this._buildTray();
    try { addHorizonSmoke(game); } catch (error) { console.warn('humo de horizonte:', error); }
    this._patchPlayer();
    this._patchZombies();
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyT' && !e.repeat) this._press();
    });
    window.addEventListener('keyup', (e) => { if (e.code === 'KeyT') this._release(); });
  }

  _buildUi() {
    const prompt = document.createElement('div');
    prompt.id = 'urban-prompt';
    prompt.innerHTML = '<span id="urban-prompt-text"></span><i id="urban-prompt-bar"></i>';
    document.body.appendChild(prompt);
    const dark = document.createElement('div');
    dark.id = 'urban-dark';
    document.body.appendChild(dark);
    const hide = document.createElement('div');
    hide.id = 'urban-hide';
    document.body.appendChild(hide);
    this.promptEl = prompt;
    this.promptText = prompt.querySelector('#urban-prompt-text');
    this.promptBar = prompt.querySelector('#urban-prompt-bar');
    this.darkEl = dark;
    this.hideEl = hide;
  }


  _buildTray() {
    const actions = document.querySelector('.hud-actions');
    if (!actions || document.getElementById('btn-tools')) return;
    const fire = (code, down, shift = false) => {
      const key = code.replace('Key', '').toLowerCase();
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key, shiftKey: shift, bubbles: true }));
    };
    const tools = document.createElement('button');
    tools.id = 'btn-tools';
    tools.className = 'icon-btn';
    tools.textContent = '☰';
    tools.setAttribute('aria-label', 'Herramientas');
    actions.appendChild(tools);
    const tray = document.createElement('div');
    tray.id = 'tools-tray';
    const defs = [
      ['Cuerpo', 'KeyK'], ['Médico', 'KeyJ'], ['Mundo', 'KeyU'], ['Base', 'KeyB'],
      ['Celular', 'KeyO'], ['Sonidos', 'KeyV'], ['Reflejos', 'KeyR', true]
    ];
    for (const [label, code, shift] of defs) {
      const b = document.createElement('button');
      b.textContent = label;
      b.addEventListener('click', () => { fire(code, true, !!shift); fire(code, false, !!shift); tray.classList.remove('on'); });
      tray.appendChild(b);
    }
    const optBtn = document.createElement('button');
    optBtn.id = 'btn-opt-perf';
    optBtn.className = 'wide opt-highlight';
    optBtn.textContent = '▲ Optimizar (Evitar tirones)';
    optBtn.addEventListener('click', () => {
      if (this.game && this.game.perfAuto === true && typeof this.game.optimizePerformance === 'function') {
        this.game.optimizePerformance();
      }
      tray.classList.remove('on');
    });
    tray.appendChild(optBtn);

    document.body.appendChild(tray);
    tools.addEventListener('click', () => tray.classList.toggle('on'));
    const grid = document.querySelector('.touch-actions');
    if (grid && !document.getElementById('btn-act-t')) {
      const t = document.createElement('button');
      t.id = 'btn-act-t';
      t.className = 'touch-btn small';
      t.textContent = '●'; t.setAttribute('aria-label', 'Marcar punto');
      const down = (e) => { e.preventDefault(); t.classList.add('pressed'); fire('KeyT', true); };
      const up = (e) => { e.preventDefault(); t.classList.remove('pressed'); fire('KeyT', false); };
      t.addEventListener('pointerdown', down);
      t.addEventListener('pointerup', up);
      t.addEventListener('pointercancel', up);
      grid.appendChild(t);
    }
  }

  _patchPlayer() {
    const p = this.game.player;
    const orig = p.canMoveTo.bind(p);
    p.canMoveTo = (x, z) => {
      if (this.hidden || this.stumble > 0) return false;
      return orig(x, z);
    };
  }

  _patchZombies() {
    const zm = this.game.zombies;
    if (!zm || !zm.canSeePlayer) return;
    const orig = zm.canSeePlayer.bind(zm);
    zm.canSeePlayer = (zombie, distance) => {
      if (this.hidden) return distance < this.hidden.exposure ? orig(zombie, distance) : false;
      return orig(zombie, distance);
    };
  }

  toast(text, ms = 4200) {
    const d3 = this.game.depth3;
    if (d3 && d3.showToast) d3.showToast(text, ms);
  }

  noise(x, z, radius, priority = 1) {
    const zm = this.game.zombies;
    if (zm && zm.emitNoise) zm.emitNoise(new THREE.Vector3(x, 0, z), radius, priority, 'noise');
  }

  sfx(kind) {
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      const out = ctx.createGain();
      out.connect(ctx.destination);
      const burst = (dur, freq, vol, type = 'lowpass') => {
        const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const s = ctx.createBufferSource(); s.buffer = buf;
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
        s.connect(f); f.connect(out); out.gain.setValueAtTime(vol, now); s.start(now);
      };
      const tone = (f0, f1, dur, vol, type = 'sawtooth') => {
        const o = ctx.createOscillator(); o.type = type;
        o.frequency.setValueAtTime(f0, now); o.frequency.linearRampToValueAtTime(f1, now + dur);
        const g = ctx.createGain(); g.gain.setValueAtTime(vol, now); g.gain.linearRampToValueAtTime(0, now + dur);
        o.connect(g); g.connect(ctx.destination); o.start(now); o.stop(now + dur);
      };
      if (kind === 'creak') tone(180, 420, 0.5, 0.05);
      else if (kind === 'glass') burst(0.45, 5200, 0.35, 'highpass');
      else if (kind === 'rustle') burst(0.18, 2400, 0.12, 'bandpass');
      else if (kind === 'zap') burst(0.16, 3600, 0.22, 'highpass');
      else if (kind === 'thud') burst(0.3, 220, 0.5);
      else if (kind === 'alarm') tone(900, 1300, 0.32, 0.07, 'square');
      else if (kind === 'crash') burst(0.9, 500, 0.6);
    } catch (error) { /* sin audio */ }
  }

  // ------------------------------------------------------------ colliders
  addCollider(cell, x, z, w, d, h = 8) {
    // Recorta el hitbox ~0.15 m por lado: antes sobresalía del edificio y se sentía como
    // una pared invisible alrededor de las casas.
    const iw = Math.max(0.4, w - 0.3), id = Math.max(0.4, d - 0.3);
    const baseY = activeMap() === 'costa-ceniza' ? terrainH(x, z) : 0;
    const box = new THREE.Box3(new THREE.Vector3(x - iw / 2, baseY - 0.5, z - id / 2), new THREE.Vector3(x + iw / 2, baseY + h, z + id / 2));
    this.game.world.colliders.push(box);
    cell.colliders.push(box);
    return box;
  }
  addColliderY(cell, x, z, w, d, y0, y1) {
    const iw = Math.max(0.4, w - 0.3), id = Math.max(0.4, d - 0.3);
    const box = new THREE.Box3(new THREE.Vector3(x - iw / 2, y0, z - id / 2), new THREE.Vector3(x + iw / 2, y1, z + id / 2));
    this.game.world.colliders.push(box);
    cell.colliders.push(box);
    return box;
  }
  addPlatform(cell, x, z, w, d, y) {
    const p = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y };
    if (!this.game.world.platforms) this.game.world.platforms = [];
    if (!cell.platforms) cell.platforms = [];
    this.game.world.platforms.push(p);
    cell.platforms.push(p);
    return p;
  }
  removeCollider(cell, box) {
    if (!box) return;
    const list = this.game.world.colliders;
    const i = list.indexOf(box);
    if (i !== -1) list.splice(i, 1);
    const j = cell.colliders.indexOf(box);
    if (j !== -1) cell.colliders.splice(j, 1);
  }
  free(x, z, w, d, margin = 1.2) {
    if (Math.abs(terrainH(x, z)) > 0.15) return false; // casas y restos solo sobre terreno llano
    const x0 = x - w / 2 - margin, x1 = x + w / 2 + margin, z0 = z - d / 2 - margin, z1 = z + d / 2 + margin;
    if (Math.abs(x) < 14 && Math.abs(z - 16) < 14) return false;
    for (const b of this.game.world.colliders) {
      if (x1 > b.min.x && x0 < b.max.x && z1 > b.min.z && z0 < b.max.z) return false;
    }
    return true;
  }
  roadLine(v) { return nearestRoad(v); }
  offRoad(x, z, pad) {
    return roadDist(x) > 6.5 + pad && roadDist(z) > 6.5 + pad;
  }

  mesh(parent, geo, material, sx, sy, sz, x, y, z, shadow = true) {
    const m = new THREE.Mesh(geo, material);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // ------------------------------------------------------------ streaming
  update(dt) {
    this.time += dt;
    const g = this.game;
    const p = g.player;
    if (!p) return;
    if (this.lastPos) this.speed = Math.hypot(p.position.x - this.lastPos.x, p.position.z - this.lastPos.z) / Math.max(dt, 0.001);
    this.lastPos = p.position.clone();
    this.scanTimer -= dt;
    if (this.scanTimer <= 0) { this.scanTimer = 0.4; this._stream(); }
    this._prompt(dt);
    this._cellsUpdate(dt);
    this._hiddenUpdate(dt);
    this._stumbleUpdate(dt);
    this._tunnelUpdate(dt);
    this._fuelUpdate(dt);
    this._houseUpdate(dt);
    if (this.game.machineAudio) this.game.machineAudio.setInterior(this.indoorAt(p.position.x, p.position.z));
  }

  indoorAt(x, z) {
    for (const cell of this.cells.values()) {
      for (const h of cell.houses) {
        if (!['factory', 'hospital', 'mall', 'station'].includes(h.kind)) continue;
        const th = h.rot * Math.PI / 2;
        const c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th));
        const lx = (x - h.cx) * c - (z - h.cz) * s;
        const lz = (x - h.cx) * s + (z - h.cz) * c;
        if (Math.abs(lx) <= h.w / 2 && Math.abs(lz) <= h.d / 2) return h.kind;
      }
    }
    return null;
  }

  _stream() {
    const p = this.game.player.position;
    const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL);
    let built = 0;
    for (let dz = -this.loadR; dz <= this.loadR && built < 1; dz++) {
      for (let dx = -this.loadR; dx <= this.loadR && built < 1; dx++) {
        const key = (cx + dx) + ':' + (cz + dz);
        if (this.cells.has(key)) continue;
        this._buildCell(cx + dx, cz + dz, key);
        built++;
      }
    }
    for (const [key, cell] of this.cells) {
      if (Math.abs(cell.cx - cx) > (this.loadR + 1) || Math.abs(cell.cz - cz) > (this.loadR + 1)) this._unloadCell(key, cell);
    }
  }

  // Ajustes de generación del mundo: radio de celdas, densidad de autos y restos, semilla
  applyWorldGen(cfg) {
    if (cfg.radius) this.loadR = Math.max(1, Math.min(3, cfg.radius | 0));
    if (typeof cfg.cars === 'number') this.worldGen.cars = Math.max(0, Math.min(2, cfg.cars));
    if (typeof cfg.props === 'number') this.worldGen.props = Math.max(0, Math.min(2, cfg.props));
    if (typeof cfg.structs === 'number') this.worldGen.structs = Math.max(1, Math.min(13, Math.round(cfg.structs)));
    if (typeof cfg.detail === 'number') this.worldGen.detail = Math.max(0, Math.min(12, Math.round(cfg.detail)));
    if (typeof cfg.variants === 'boolean') this.worldGen.variants = cfg.variants;
    const seed = Math.max(0, Math.min(999999, Math.floor(Number(cfg.seed) || 0)));
    const changed = seed !== this.worldSeed || cfg.rebuild;
    this.worldSeed = seed;
    if (changed || cfg.cars !== undefined || cfg.props !== undefined || cfg.structs !== undefined || cfg.detail !== undefined || cfg.variants !== undefined) this.purgeCells();
  }

  purgeCells() {
    for (const [key, cell] of Array.from(this.cells)) this._unloadCell(key, cell);
  }

  _unloadCell(key, cell) {
    if (this.hidden && this.hidden.cell === cell) this._unhide(true);
    for (const b of cell.colliders.slice()) this.removeCollider(cell, b);
    if (cell.platforms && this.game.world.platforms) for (const pl of cell.platforms) { const arr = this.game.world.platforms; const idx = arr.indexOf(pl); if (idx !== -1) arr.splice(idx, 1); }
    if (this.game.machineAudio) this.game.machineAudio.removeCell(cell);
    if (this.game.fx) this.game.fx.removeByOwner(cell);
    if (this.game.vehicles && this.game.vehicles.despawnCell) this.game.vehicles.despawnCell(cell.key);
    releaseCell(cell);
    this.root.remove(cell.group);
    this.cells.delete(key);
    this._reindex();
  }

  _reindex() {
    this.interactables = [];
    for (const c of this.cells.values()) for (const it of c.interactables) this.interactables.push(it);
  }

  _buildCell(cx, cz, key) {
    const cell = {
      cx, cz, key, group: new THREE.Group(), colliders: [], platforms: [], interactables: [], updaters: [], houses: [],
      trash: [], sparks: [], roots: [], hideSpots: [], animals: []
    };
    this.cells.set(key, cell);
    this.root.add(cell.group);
    const rng = mulberry(hash2(cx * 7 + 3, cz * 13 + 5) + 11 + this.worldSeed * 7919);
    const ox = cx * CELL, oz = cz * CELL;
    const rx = () => ox + 4 + rng() * (CELL - 8);
    const rz = () => oz + 4 + rng() * (CELL - 8);
    const theme = rng();
    this._cars(cell, rng, ox, oz);
    this._trash(cell, rng, rx, rz);
    if (rng() < 0.35) this._pole(cell, rng, rx, rz);
    if (rng() < 0.4) this._sign(cell, rng, rx, rz);
    if (theme < 0.34) {
      const mult = this.worldGen.structs ?? 1;
      const n = Math.min(13, Math.max(1, Math.round((1 + Math.floor(rng() * 2)) * mult)));
      for (let i = 0; i < n; i++) this._houseAttempt(cell, rng, rx, rz, rng() < 0.82 ? 'house' : 'shop');
      if (rng() < 0.3 * mult) this._houseAttempt(cell, rng, rx, rz, 'shop');
    } else if (theme < 0.43) this._park(cell, rng, rx, rz);
    else if (theme < 0.48) this._cemetery(cell, rng, rx, rz);
    else if (theme < 0.55) this._farm(cell, rng, rx, rz);
    else if (theme < 0.595) this._bigAttempt(cell, rng, rx, rz, 'hospital');
    else if (theme < 0.63) this._houseAttempt(cell, rng, rx, rz, 'school');
    else if (theme < 0.675) this._bigAttempt(cell, rng, rx, rz, 'mall');
    else if (theme < 0.71) this._gas(cell, rng, rx, rz);
    else if (theme < 0.745) this._bigAttempt(cell, rng, rx, rz, 'factory');
    else if (theme < 0.775) this._bigAttempt(cell, rng, rx, rz, 'station');
    else if (theme < 0.80) this._forest(cell, rng, rx, rz);
    else if (theme < 0.84) this._tunnel(cell, rng, rx, rz);
    try { populateCell(this, cell, rng, ox, oz, rx, rz, CELL); } catch (error) { console.warn('populateCell:', error); }
    cell.group.updateMatrixWorld(true);
    this._reindex();
  }

  // punto aleatorio sobre una calle, con su orientación
  _roadSpot(rng, ox, oz) {
    const horizontal = rng() < 0.5;
    let x, z;
    if (horizontal) {
      z = nearestRoad(oz + CELL / 2) + (rng() < 0.5 ? -2.4 : 2.4);
      x = ox + 6 + rng() * (CELL - 12);
      if (z < oz || z > oz + CELL) return null;
    } else {
      x = nearestRoad(ox + CELL / 2) + (rng() < 0.5 ? -2.4 : 2.4);
      z = oz + 6 + rng() * (CELL - 12);
      if (x < ox || x > ox + CELL) return null;
    }
    if (Math.abs(x) < 14 && Math.abs(z - 16) < 14) return null;
    return { x, z, horizontal };
  }

  // ------------------------------------------------------------ calles
  _cars(cell, rng, ox, oz) {
    const n = rng() < 0.85 ? Math.round((1 + Math.floor(rng() * 3)) * this.worldGen.cars) : 0;
    const colors = ['#4a5a63', '#6b4b44', '#59604a', '#8a8a82', '#2f3438', '#6a5d3f'];
    for (let i = 0; i < n; i++) {
      const horizontal = rng() < 0.5;
      let x, z;
      if (horizontal) {
        z = nearestRoad(oz + CELL / 2) + (rng() < 0.5 ? -2.2 : 2.2);
        x = ox + 5 + rng() * (CELL - 10);
        if (z < oz || z > oz + CELL) continue;
      } else {
        x = nearestRoad(ox + CELL / 2) + (rng() < 0.5 ? -2.2 : 2.2);
        z = oz + 5 + rng() * (CELL - 10);
        if (x < ox || x > ox + CELL) continue;
      }
      if (Math.abs(x) < 14 && Math.abs(z - 16) < 14) continue;
      const w = horizontal ? 4.4 : 2.0, d = horizontal ? 2.0 : 4.4;
      const g = new THREE.Group();
      const burnt = rng() < 0.3;
      const body = mat('car-' + (burnt ? 'burnt' : colors[Math.floor(rng() * colors.length)]), burnt ? '#1c1a18' : colors[Math.floor(rng() * colors.length)]);
      this.mesh(g, BOX, body, 4.2, 0.8, 1.9, 0, 0.7, 0);
      this.mesh(g, BOX, mat('car-glass', '#1a2428', { roughness: 0.2, metalness: 0.5 }), 2.1, 0.7, 1.7, -0.3, 1.4, 0);
      for (const sx of [-1.4, 1.4]) for (const sz of [-0.95, 0.95]) {
        const wheel = this.mesh(g, CYL, mat('tire', '#101010'), 0.38, 0.3, 0.38, sx, 0.38, sz);
        wheel.rotation.x = Math.PI / 2;
      }
      g.position.set(x, activeMap() === 'costa-ceniza' ? terrainH(x, z) : 0, z);
      g.rotation.y = horizontal ? 0 : Math.PI / 2;
      g.rotation.y += (rng() - 0.5) * 0.12;
      cell.group.add(g);
      this.addCollider(cell, x, z, w, d, 2);
      cell.interactables.push({
        kind: 'car', x, z, r: 3.1, cell,
        label: () => (this.hidden ? 'T · Salir del escondite' : 'T · Esconderse bajo el coche'),
        act: () => this._hide({ x, z: z + (horizontal ? 0 : 0), name: 'bajo el coche', risk: 0.28, exposure: 3.5, cell, vx: x, vz: z })
      });
    }
  }

  _trash(cell, rng, rx, rz) {
    const n = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const x = rx(), z = rz();
      if (!this.free(x, z, 3, 3, 0.5)) continue;
      const g = new THREE.Group();
      const cols = ['#2a2d2a', '#3b3a32', '#47422f', '#1f2326'];
      for (let k = 0; k < 6; k++) {
        const s = 0.25 + rng() * 0.5;
        const m = this.mesh(g, BOX, mat('trash' + k % 4, cols[k % 4]), s, s * 0.6, s, (rng() - 0.5) * 2, s * 0.3, (rng() - 0.5) * 2);
        m.rotation.set(rng(), rng() * 3, rng());
      }
      g.position.set(x, activeMap() === 'costa-ceniza' ? terrainH(x, z) : 0, z);
      cell.group.add(g);
      cell.trash.push({ x, z });
    }
  }

  _pole(cell, rng, rx, rz) {
    const x = rx(), z = rz();
    if (!this.offRoad(x, z, 1) || !this.free(x, z, 9, 1.4, 0.5)) return;
    const g = new THREE.Group();
    const pole = this.mesh(g, CYL, mat('pole', '#4b4034'), 0.16, 8.5, 0.16, 0, 0.3, 0);
    pole.rotation.z = Math.PI / 2 - 0.05;
    const arm = this.mesh(g, BOX, mat('pole', '#4b4034'), 0.1, 0.1, 1.6, -3.8, 0.9, 0);
    arm.rotation.y = 0.3;
    const cable = this.mesh(g, CYL, mat('cable', '#111'), 0.02, 4.5, 0.02, 4.6, 0.12, 1.2);
    cable.rotation.z = Math.PI / 2; cable.rotation.y = 0.6;
    const spark = this.mesh(g, BOX, new THREE.MeshBasicMaterial({ color: '#9fd8ff' }), 0.18, 0.18, 0.18, 6.8, 0.25, 2.0, false);
    spark.visible = false;
    g.position.set(x, activeMap() === 'costa-ceniza' ? terrainH(x, z) : 0, z);
    g.rotation.y = rng() * Math.PI;
    cell.group.add(g);
    this.addCollider(cell, x, z, 3, 1, 1);
    const live = rng() < 0.6;
    const wp = new THREE.Vector3(6.8, 0, 2.0).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
    const sp = { x: x + wp.x, z: z + wp.z, mesh: spark, live, timer: rng() * 3, cooldown: 0 };
    cell.sparks.push(sp);
  }

  _sign(cell, rng, rx, rz) {
    const x = rx(), z = rz();
    if (!this.offRoad(x, z, 0.5) || !this.free(x, z, 0.6, 0.6, 0.4)) return;
    const msgs = [['PELIGRO'], ['DESVIO'], ['ALTO'], ['ZONA', 'CERRADA']];
    const m = msgs[Math.floor(rng() * msgs.length)];
    const g = new THREE.Group();
    this.mesh(g, CYL, mat('pole', '#4b4034'), 0.06, 3, 0.06, 0, 1.5, 0);
    const tex = textTexture('sign-' + m.join('-'), m, 128, 128, '#7b6a24', '#16140c', 'bold 26px sans-serif');
    const plate = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide }));
    plate.scale.set(1.2, 1.2, 1); plate.position.set(0, 2.6, 0.08);
    plate.rotation.z = (rng() - 0.5) * 0.7;
    g.add(plate);
    g.position.set(x, activeMap() === 'costa-ceniza' ? terrainH(x, z) : 0, z);
    g.rotation.y = rng() * Math.PI * 2;
    if (rng() < 0.4) g.rotation.x = 0.35;
    cell.group.add(g);
    this.addCollider(cell, x, z, 0.5, 0.5, 3);
  }

  // 13 variantes de aspecto para las estructuras (color, desgaste, detalles)
  static STYLES = [
    { wall: '#8a8272', roof: '#3a3c36', trim: '#5c5546', grime: 0.10, name: 'Yeso viejo' },
    { wall: '#9c8f7a', roof: '#4a3a2c', trim: '#6b5a44', grime: 0.18, name: 'Adobe' },
    { wall: '#7d8578', roof: '#2f3532', trim: '#556055', grime: 0.08, name: 'Verde moho' },
    { wall: '#a8998a', roof: '#5a3c33', trim: '#7a5b46', grime: 0.22, name: 'Ladrillo claro' },
    { wall: '#6f6f73', roof: '#33353a', trim: '#4d4f55', grime: 0.14, name: 'Concreto' },
    { wall: '#8b7364', roof: '#42302a', trim: '#63483c', grime: 0.26, name: 'Madera quemada' },
    { wall: '#9b9784', roof: '#3f4438', trim: '#6c6a56', grime: 0.12, name: 'Arena' },
    { wall: '#7b8890', roof: '#2c3438', trim: '#556169', grime: 0.16, name: 'Azulejo frío' },
    { wall: '#a08a72', roof: '#4c3a2b', trim: '#6f563e', grime: 0.2, name: 'Óxido cálido' },
    { wall: '#86807b', roof: '#38332f', trim: '#5b544e', grime: 0.3, name: 'Hollín' },
    { wall: '#93967f', roof: '#414733', trim: '#666a51', grime: 0.1, name: 'Musgo seco' },
    { wall: '#7a7a86', roof: '#303039', trim: '#54545f', grime: 0.24, name: 'Pizarra' },
    { wall: '#a3947d', roof: '#453a2f', trim: '#6d5e4b', grime: 0.05, name: 'Casa cuidada' }
  ];

  pickStyle(rng) {
    if (this.worldGen.variants === false) return 0;
    return Math.floor(rng() * UrbanSystems.STYLES.length);
  }

  // Detalle de fachada: 0 = limpio, 12 = máximo (tuberías, aires, grietas, manchas, antenas)
  dressFacade(cell, house, rng, styleIdx) {
    const detail = this.worldGen.detail ?? 6;
    if (detail <= 0) return;
    const S = UrbanSystems.STYLES[styleIdx] || UrbanSystems.STYLES[0];
    const { g, w, d } = house;
    const H = house.roof ? house.roof.position.y - 0.15 : 3;
    const add = (color, sx, sy, sz, x, y, z, ry = 0) => {
      const m = this.mesh(g, BOX, mat('fx-' + color + '-' + sx.toFixed(1), color), sx, sy, sz, x, y, z, false);
      if (ry) m.rotation.y = ry;
      return m;
    };
    // Tuberías de bajada de agua en las esquinas
    if (detail >= 2) {
      const n = detail >= 8 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const side = i === 0 ? -1 : 1;
        this.mesh(g, CYL, mat('pipe-' + S.trim, S.trim), 0.09, H, 0.09, side * (w / 2 - 0.25), H / 2, d / 2 + 0.12, false);
      }
    }
    // Aparatos de aire acondicionado colgados
    if (detail >= 4) {
      const n = 1 + Math.floor(detail / 6);
      for (let i = 0; i < n; i++) {
        const x = (rng() - 0.5) * (w - 3);
        add('#b9bdb4', 0.9, 0.55, 0.45, x, H - 0.7, d / 2 + 0.28);
        add('#3a3f42', 0.5, 0.06, 0.05, x, H - 0.95, d / 2 + 0.52);
      }
    }
    // Manchas de humedad y grietas en la pared frontal
    if (detail >= 3) {
      const grime = Math.max(S.grime, 0.06);
      const n = Math.round(1 + detail / 3);
      for (let i = 0; i < n; i++) {
        const stain = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ color: '#1c1a16', transparent: true, opacity: Math.min(0.5, grime * (0.7 + rng())), depthWrite: false }));
        stain.scale.set(0.5 + rng() * 1.8, 0.6 + rng() * 2.2, 1);
        stain.position.set((rng() - 0.5) * (w - 1.5), 0.6 + rng() * (H - 1), d / 2 + 0.03);
        g.add(stain);
      }
    }
    if (detail >= 6) {
      const n = 1 + Math.floor(detail / 4);
      for (let i = 0; i < n; i++) {
        const crack = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ color: '#0f0d0b', transparent: true, opacity: 0.55, depthWrite: false }));
        crack.scale.set(0.05 + rng() * 0.06, 0.6 + rng() * 1.8, 1);
        crack.rotation.z = (rng() - 0.5) * 0.5;
        crack.position.set((rng() - 0.5) * (w - 1), 1.2 + rng() * 1.2, d / 2 + 0.02);
        g.add(crack);
      }
    }
    // Antena y chimenea en el techo
    if (detail >= 7) {
      if (rng() < 0.7) {
        const cx = (rng() - 0.5) * (w - 3), cz = (rng() - 0.5) * (d - 3);
        this.mesh(g, CYL, mat('ant-' + S.trim, S.trim), 0.05, 2.2, 0.05, cx, H + 1.1, cz, false);
        for (let k = 0; k < 3; k++) this.mesh(g, BOX, mat('antv', '#8e959b'), 0.7 - k * 0.15, 0.04, 0.04, cx, H + 0.8 + k * 0.45, cz, false);
      }
      if (rng() < 0.6) add('#5d4f42', 0.7, 1.1, 0.7, (rng() - 0.5) * (w - 2), H + 0.55, (rng() - 0.5) * (d - 2));
    }
    // Canaleta en el borde del techo y molduras
    if (detail >= 5) {
      this.mesh(g, BOX, mat('gutter-' + S.trim, S.trim), w + 0.9, 0.1, 0.12, 0, H - 0.05, d / 2 + 0.42, false);
      this.mesh(g, BOX, mat('trim-' + S.trim, S.trim), w + 0.4, 0.14, 0.14, 0, 2.25, d / 2 + 0.24, false);
    }
    // Detalle al máximo: cables sueltos, tablones y escombros junto a la puerta
    if (detail >= 10) {
      for (let i = 0; i < 3; i++) {
        const plank = add('#6b5a3c', 2 + rng(), 0.08, 0.18, (rng() - 0.5) * w, H + 0.35 + rng() * 0.3, (rng() - 0.5) * d);
        plank.rotation.z = (rng() - 0.5) * 0.4;
      }
      const bell = add('#2c2f31', 0.18, 0.28, 0.08, (rng() - 0.5) * (w - 2), 1.9, d / 2 + 0.06);
      bell.visible = true;
    }
  }

  // ------------------------------------------------------------ casas
  _houseAttempt(cell, rng, rx, rz, kind) {
    const size = { house: [9, 7], shop: [10, 7], hospital: [16, 11], school: [15, 10] }[kind];
    for (let t = 0; t < 8; t++) {
      const x = rx(), z = rz();
      if (!this.offRoad(x, z, size[0] / 2 + 1.5)) continue;
      const rot = Math.floor(rng() * 4);
      const swap = rot % 2 === 1;
      if (!this.free(x, z, swap ? size[1] : size[0], swap ? size[0] : size[1], 2.5)) continue;
      this._buildHouse(cell, rng, x, z, rot, kind, size[0], size[1]);
      return true;
    }
    return false;
  }

  _buildHouse(cell, rng, cx, cz, rot, kind, w, d) {
    const th = rot * Math.PI / 2;
    const c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th));
    const W = (lx, lz) => ({ x: cx + lx * c + lz * s, z: cz - lx * s + lz * c });
    const tolocal = (x, z) => ({ lx: (x - cx) * c - (z - cz) * s, lz: (x - cx) * s + (z - cz) * c });
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = th;
    cell.group.add(g);
    const H = 3.0, T = 0.35;
    const styleIdx = this.pickStyle(rng);
    const style = UrbanSystems.STYLES[styleIdx];
    const baseWall = { house: style.wall, shop: style.wall, hospital: style.wall, school: style.wall }[kind];
    const wallColor = new THREE.Color(baseWall);
    if (kind === 'hospital' || kind === 'school') wallColor.lerp(new THREE.Color('#c6c9c2'), 0.45);
    const wallMat = mat('hwall-' + kind + '-' + styleIdx, '#' + wallColor.getHexString(), { map: plasterTexture(), bumpMap: plasterTexture(), bumpScale: 0.9 });
    const house = {
      kind, cell, cx, cz, w, d, rot, W, tolocal, g, door: null, windows: [], hide: [], flammable: [], fires: [],
      alarm: rng() < 0.15 && kind !== 'shop', alarmTimer: 0, alarmLeft: 0, damaged: rng() < 0.16 && kind === 'house',
      collapsed: false, safe: null, rotten: false, curtains: [], fridge: null
    };
    house.style = styleIdx;
    cell.houses.push(house);
    const wall = (lx0, lx1, lz0, lz1, y0 = 0, y1 = H, collide = true) => {
      const sx = lx1 - lx0, sz = lz1 - lz0;
      this.mesh(g, BOX, wallMat, sx, y1 - y0, sz, (lx0 + lx1) / 2, (y0 + y1) / 2, (lz0 + lz1) / 2);
      if (collide) {
        const p = W((lx0 + lx1) / 2, (lz0 + lz1) / 2);
        this.addCollider(cell, p.x, p.z, Math.abs(rot % 2 ? sz : sx), Math.abs(rot % 2 ? sx : sz));
      }
    };
    this.mesh(g, BOX, mat('floor', '#3a3631'), w, 0.1, d, 0, 0.05, 0, false);
    // pared trasera
    wall(-w / 2, w / 2, -d / 2 - T / 2, -d / 2 + T / 2);
    // pared frontal con puerta
    const doorsCount = kind === 'hospital' || kind === 'school' ? 1 : 1;
    const dx = (rng() - 0.5) * (w - 4);
    const gap = 1.7;
    const shopOpen = kind === 'shop';
    if (shopOpen) {
      wall(-w / 2, -w / 2 + 1.2, d / 2 - T / 2, d / 2 + T / 2);
      wall(w / 2 - 1.2, w / 2, d / 2 - T / 2, d / 2 + T / 2);
      wall(-w / 2 + 1.2, w / 2 - 1.2, d / 2 - T / 2, d / 2 + T / 2, 2.3, H, false);
      const sign = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTexture('saqueado', ['SAQUEADO'], 256, 64, '#2b2b27', '#c9b88a', 'bold 34px sans-serif'), roughness: 0.9 }));
      sign.scale.set(3.2, 0.8, 1); sign.position.set(0, 2.7, d / 2 + T / 2 + 0.02); g.add(sign);
    } else {
      wall(-w / 2, dx - gap / 2, d / 2 - T / 2, d / 2 + T / 2);
      wall(dx + gap / 2, w / 2, d / 2 - T / 2, d / 2 + T / 2);
      wall(dx - gap / 2, dx + gap / 2, d / 2 - T / 2, d / 2 + T / 2, 2.3, H, false);
      const pivot = new THREE.Group();
      pivot.position.set(dx - gap / 2, 0, d / 2);
      const leaf = this.mesh(pivot, BOX, mat('door', '#4a3a2b'), gap, 2.3, 0.1, gap / 2, 1.15, 0);
      g.add(pivot);
      const roll = rng();
      const state = roll < 0.45 ? 'closed' : roll < 0.78 ? 'locked' : roll < 0.9 ? 'barricaded' : 'open';
      const dp = W(dx, d / 2);
      const door = { pivot, state, angle: 0, target: 0, collider: null, x: dp.x, z: dp.z, leaf, creak: rng() < 0.7, house };
      if (state !== 'open') door.collider = this.addCollider(cell, dp.x, dp.z, rot % 2 ? 0.4 : gap, rot % 2 ? gap : 0.4);
      else { door.target = Math.PI / 2; door.angle = Math.PI / 2; pivot.rotation.y = -Math.PI / 2; }
      house.door = door;
      cell.interactables.push({
        kind: 'door', x: dp.x, z: dp.z, r: 2.6, cell, house, door,
        hold: () => door.state === 'locked',
        label: () => this._doorLabel(house, door),
        act: () => this._doorAct(house, door)
      });
    }
    // paredes laterales con ventanas
    const winZ = [];
    for (const side of [-1, 1]) {
      const wz = (rng() - 0.5) * (d - 3.6);
      winZ.push(wz);
      const x0 = side * w / 2 - T / 2, x1 = side * w / 2 + T / 2;
      wall(x0, x1, -d / 2, wz - 0.8);
      wall(x0, x1, wz + 0.8, d / 2);
      wall(x0, x1, wz - 0.8, wz + 0.8, 0, 1.0, false);
      wall(x0, x1, wz - 0.8, wz + 0.8, 2.2, H, false);
      const glass = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ color: '#9fc4d0', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.7, side: THREE.DoubleSide }));
      glass.scale.set(1.6, 1.2, 1); glass.position.set(side * w / 2, 1.6, wz); glass.rotation.y = Math.PI / 2;
      g.add(glass);
      const wp = W(side * w / 2, wz);
      const wnd = { glass, broken: false, collider: this.addCollider(cell, wp.x, wp.z, rot % 2 ? 1.6 : 0.3, rot % 2 ? 0.3 : 1.6), x: wp.x, z: wp.z, side, wz, house };
      house.windows.push(wnd);
      cell.interactables.push({
        kind: 'window', x: wp.x, z: wp.z, r: 2.4, cell, house, wnd,
        label: () => (wnd.broken ? null : 'T · Romper ventana (ruido, vidrio)'),
        act: () => this._breakWindow(house, wnd)
      });
      const curtain = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ color: '#7a3b3b', roughness: 1, side: THREE.DoubleSide }));
      curtain.scale.set(1.5, 1.7, 1); curtain.position.set(side * (w / 2 - 0.3), 1.65, wz); curtain.rotation.y = Math.PI / 2;
      g.add(curtain);
      house.curtains.push({ mesh: curtain, base: curtain.position.x, side });
      house.flammable.push({ x: wp.x, z: wp.z, mesh: curtain, burnt: false });
    }
    // techo
    const roofCol = new THREE.Color(house.damaged ? '#2b2420' : style.roof);
    const roof = this.mesh(g, BOX, mat('roof-' + kind + '-' + styleIdx, '#' + roofCol.getHexString()), w + 0.8, 0.3, d + 0.8, 0, H + 0.15, 0);
    house.roof = roof;
    this.dressFacade(cell, house, rng, styleIdx);
    if (house.damaged) { roof.rotation.z = 0.05; roof.rotation.x = -0.04; }
    // interior
    this._furnish(cell, house, rng, W, kind);
    if (kind === 'hospital') this._hospitalExtras(cell, house, rng, W);
    if (kind === 'school') this._schoolBoard(cell, house, rng, W);
    if (house.damaged) {
      for (const b of [-1, 1]) this.mesh(g, BOX, mat('crack', '#15110e'), 0.08, 0.04, d * 0.9, b * 0.6, H - 0.02, 0, false);
    }
  }

  _furnish(cell, house, rng, W, kind) {
    const { g, w, d } = house;
    const add = (key, color, sx, sy, sz, lx, lz, collide = true, flammable = false) => {
      const m = this.mesh(g, BOX, mat(key, color), sx, sy, sz, lx, sy / 2, lz);
      if (collide) { const p = W(lx, lz); this.addCollider(cell, p.x, p.z, house.rot % 2 ? sz : sx, house.rot % 2 ? sx : sz, 2.2); }
      if (flammable) { const p = W(lx, lz); house.flammable.push({ x: p.x, z: p.z, mesh: m, burnt: false }); }
      return m;
    };
    if (kind === 'shop') {
      for (let i = 0; i < 3; i++) add('shelf', '#59524a', w * 0.6, 1.8, 0.4, 0, -d / 2 + 1 + i * 1.5, true);
      for (let i = 0; i < 6; i++) {
        const m = this.mesh(g, BOX, mat('crate', '#6b5a3c'), 0.5, 0.4, 0.5, (rng() - 0.5) * (w - 2), 0.2, d / 2 - 1.2 - rng() * 1.5, true);
        m.rotation.y = rng() * 3;
      }
      return;
    }
    if (kind === 'house') {
      add('bed', '#6b5b4e', 2.0, 0.5, 1.0, -w / 2 + 1.5, -d / 2 + 1.0, true, true);
      const wardrobe = add('wardrobe', '#55402e', 1.2, 2.0, 0.6, w / 2 - 1.0, -d / 2 + 0.7, true, true);
      add('table', '#6a5339', 1.4, 0.8, 0.9, 0, 0, true, true);
      const bedPos = W(-w / 2 + 1.5, -d / 2 + 1.0), wp = W(w / 2 - 1.0, -d / 2 + 0.7);
      for (const spot of [
        { x: wp.x, z: wp.z, name: 'en el armario', risk: 0.0, exposure: 2.2, label: 'T · Esconderse en el armario' },
        { x: bedPos.x, z: bedPos.z, name: 'bajo la cama', risk: 0.14, exposure: 3.0, label: 'T · Esconderse bajo la cama' }
      ]) {
        cell.interactables.push({
          kind: 'hide', x: spot.x, z: spot.z, r: 2.2, cell, house,
          label: () => (this.hidden ? 'T · Salir del escondite' : spot.label),
          act: () => this._hide({ ...spot, cell, house, vx: spot.x, vz: spot.z })
        });
      }
      const fr = add('fridge', '#c9cdc6', 0.8, 1.8, 0.7, -w / 2 + 0.6, d / 2 - 1.0, true);
      house.rotten = rng() < 0.45;
      const fp = W(-w / 2 + 0.6, d / 2 - 1.0);
      house.fridge = { x: fp.x, z: fp.z, looted: false };
      if (house.rotten) this.mesh(g, BOX, new THREE.MeshBasicMaterial({ color: '#6ea04a', transparent: true, opacity: 0.35 }), 0.5, 0.2, 0.5, -w / 2 + 0.6, 1.85, d / 2 - 1.0, false);
      cell.interactables.push({
        kind: 'fridge', x: fp.x, z: fp.z, r: 2.0, cell, house,
        label: () => (house.fridge.looted ? null : 'T · Abrir refrigeradora'),
        act: () => this._fridge(house)
      });
      if ((this.worldGen.detail ?? 6) >= 3) this._decorateHouse(cell, house, rng, W);
      if (rng() < 0.2) this._safe(cell, house, rng, W, add);
      if (rng() < 0.4) house.flammable.push({ x: house.cx, z: house.cz, mesh: null, burnt: false });
    }
  }


  // ------------------------------------------------------------ interiores detallados y botín aleatorio
  _rollLoot(table) {
    const T = {
      kitchen: [['food', 1, 2, 30], ['water', 1, 2, 28], ['scrap', 1, 2, 8], ['chemicals', 1, 1, 6], ['bandage', 1, 1, 10], ['herbs', 1, 2, 8], ['fuel_can', 1, 1, 2]],
      bedroom: [['cloth', 1, 3, 30], ['bandage', 1, 2, 14], ['medkit', 1, 1, 5], ['water', 1, 1, 10], ['ammo_pistol', 6, 14, 12], ['electronics', 1, 1, 8], ['red_dot', 1, 1, 1], ['backpack_expedition', 1, 1, 1]],
      living: [['wood', 1, 3, 18], ['scrap', 1, 3, 18], ['electronics', 1, 2, 14], ['cloth', 1, 2, 14], ['ammo_pistol', 6, 16, 10], ['ammo_shotgun', 2, 6, 6], ['foregrip', 1, 1, 1], ['extended_mag', 1, 1, 1]],
      tools: [['scrap', 2, 5, 28], ['wood', 1, 3, 14], ['chemicals', 1, 2, 12], ['electronics', 1, 2, 12], ['fuel_can', 1, 1, 6], ['ammo_rifle', 8, 20, 6], ['scope_4x', 1, 1, 1]]
    }[table] || [];
    const out = [];
    const rolls = 1 + Math.floor(Math.random() * 2);
    for (let r = 0; r < rolls; r++) {
      if (Math.random() < 0.18) continue; // a veces no hay nada
      const total = T.reduce((s, e) => s + e[3], 0);
      let t = Math.random() * total;
      for (const e of T) { t -= e[3]; if (t <= 0) { out.push([e[0], e[1] + Math.floor(Math.random() * (e[2] - e[1] + 1))]); break; } }
    }
    return out;
  }

  _searchContainer(id, name, table, mesh) {
    this._lootDone = this._lootDone || new Set();
    if (this._lootDone.has(id)) return;
    this._lootDone.add(id);
    if (mesh) { mesh.position.z += 0.22; } // cajón abierto
    this.sfx('thud');
    const found = this._rollLoot(table);
    if (!found.length) { this.toast(`${name}: no hay nada útil.`); return; }
    const inv = this.game.inventory;
    const parts = [];
    for (const [itemId, qty] of found) {
      if (!ITEMS[itemId]) continue;
      if (inv && inv.addItem) inv.addItem(itemId, qty);
      parts.push(`${qty}× ${ITEMS[itemId].name}`);
    }
    this.toast(`${name}: encuentras ${parts.join(', ')}.`, 4200);
  }

  _decorateHouse(cell, house, rng, W) {
    const { g, w, d } = house;
    const SPH = (this._sph = this._sph || new THREE.SphereGeometry(1, 8, 6));
    const part = (key, color, sx, sy, sz, lx, y, lz, ry = 0) => {
      const m = this.mesh(g, BOX, mat(key + '-' + color, color), sx, sy, sz, lx, y, lz, false);
      if (ry) m.rotation.y = ry;
      return m;
    };
    const collide = (lx, lz, sx, sz, h = 1.0) => { const p = W(lx, lz); this.addCollider(cell, p.x, p.z, house.rot % 2 ? sz : sx, house.rot % 2 ? sx : sz, h); };
    const container = (idKey, name, table, lx, lz, mesh) => {
      const p = W(lx, lz);
      const id = `${cell.key}:${house.cx.toFixed(0)},${house.cz.toFixed(0)}:${idKey}`;
      cell.interactables.push({
        kind: 'loot', x: p.x, z: p.z, r: 1.9, cell, house,
        label: () => (this._lootDone && this._lootDone.has(id) ? null : `T · Registrar ${name}`),
        act: () => this._searchContainer(id, name.charAt(0).toUpperCase() + name.slice(1), table, mesh)
      });
    };
    const pal = [['#7a3b2e', '#c9b99a'], ['#3b5a6e', '#d9d2c0'], ['#5c6b3b', '#cbbf9f'], ['#6e3b5c', '#d6cdb8']][Math.floor(rng() * 4)];

    // alfombra bajo la mesa
    part('rug', pal[0], 3.0, 0.02, 2.0, 0, 0.11, 0);
    part('rug-b', pal[1], 2.6, 0.022, 1.6, 0, 0.115, 0);
    // sillas alrededor de la mesa (alguna volcada)
    for (const [cx, cz, ry] of [[-1.2, 0.2, 1.6], [1.2, -0.1, -1.6], [0, 1.1, 3.14], [0.1, -1.1, 0]]) {
      if (rng() < 0.25) continue;
      const tip = rng() < 0.2;
      part('chair', '#5a4430', 0.45, 0.06, 0.45, cx, tip ? 0.3 : 0.48, cz, ry);
      const back = part('chair', '#5a4430', 0.45, 0.5, 0.06, cx, tip ? 0.25 : 0.75, cz - 0.2);
      back.rotation.y = ry;
      collide(cx, cz, 0.5, 0.5, 0.9);
    }
    // sofá y televisor
    const sx = w / 2 - 0.7;
    part('sofa', pal[0], 0.9, 0.45, 2.1, sx, 0.22, 1.2);
    part('sofa', pal[0], 0.25, 0.55, 2.1, sx + 0.38, 0.5, 1.2);
    part('sofa', '#4a3a30', 0.25, 0.3, 0.3, sx, 0.6, 0.25);
    part('sofa', '#4a3a30', 0.25, 0.3, 0.3, sx, 0.6, 2.15);
    collide(sx, 1.2, 1.0, 2.2, 0.9);
    part('tvstand', '#3d3126', 1.5, 0.5, 0.4, -w / 2 + 0.5, 0.25, -0.6, Math.PI / 2);
    part('tv', '#0c0e10', 1.1, 0.65, 0.07, -w / 2 + 0.55, 0.85, -0.6, Math.PI / 2);
    collide(-w / 2 + 0.5, -0.6, 0.45, 1.5, 0.9);
    // estantería con libros
    part('shelf2', '#4a3a2a', 1.5, 2.0, 0.36, 0.2, 1.0, -d / 2 + 0.3);
    for (let i = 0; i < 7; i++) part('book' + (i % 4), ['#7a2e2a', '#2e4a6e', '#5a6e2e', '#8a6a2e'][i % 4], 0.14 + rng() * 0.08, 0.28, 0.24, -0.45 + i * 0.2 + 0.2, 1.55, -d / 2 + 0.48);
    collide(0.2, -d / 2 + 0.3, 1.5, 0.4, 2.0);
    container('shelf', 'la estantería', 'living', 0.2, -d / 2 + 0.3, null);
    // mesita de noche con lámpara y cajón
    const nsx = -w / 2 + 3.0;
    part('night', '#5a4430', 0.5, 0.55, 0.45, nsx, 0.28, -d / 2 + 0.5);
    const drawer = part('drawer', '#4a3826', 0.42, 0.18, 0.04, nsx, 0.32, -d / 2 + 0.76);
    part('lamp', '#c9b27a', 0.2, 0.28, 0.2, nsx, 0.7, -d / 2 + 0.5);
    collide(nsx, -d / 2 + 0.5, 0.5, 0.5, 0.6);
    container('night', 'la mesita de noche', 'bedroom', nsx, -d / 2 + 0.5, drawer);
    // cocina contra la pared izquierda (no tapa la puerta): mueble con fregadero y alacena
    const kx = -w / 2 + 0.4, kz = d / 2 - 2.5;
    part('counter', '#6b6256', 0.6, 0.9, 1.7, kx, 0.45, kz);
    part('countertop', '#2f2d29', 0.64, 0.05, 1.74, kx, 0.92, kz);
    part('sink', '#8e949a', 0.4, 0.04, 0.55, kx, 0.95, kz - 0.4);
    part('tap', '#9aa0a5', 0.05, 0.22, 0.05, kx - 0.2, 1.05, kz - 0.4);
    part('cabinet', '#5e5444', 0.35, 0.6, 1.7, kx - 0.12, 1.7, kz);
    const cdoor = part('cabdoor', '#4a4034', 0.03, 0.55, 0.8, kx + 0.07, 1.7, kz + 0.4);
    collide(kx, kz, 0.7, 1.8, 1.0);
    container('cupboard', 'la alacena', 'kitchen', kx + 0.55, kz + 0.4, cdoor);
    // cajonera junto al armario
    const dr2 = part('dresser', '#5a4733', 1.0, 0.9, 0.5, w / 2 - 2.4, 0.45, -d / 2 + 0.45);
    const dd = part('drawer', '#4a3826', 0.85, 0.2, 0.04, w / 2 - 2.4, 0.55, -d / 2 + 0.72);
    collide(w / 2 - 2.4, -d / 2 + 0.45, 1.0, 0.5, 0.9);
    container('dresser', 'la cajonera', 'bedroom', w / 2 - 2.4, -d / 2 + 0.45, dd);
    // caja de herramientas en el rincón
    const tb = part('toolbox', '#a8321f', 0.6, 0.3, 0.3, w / 2 - 0.6, 0.15, d / 2 - 0.4);
    container('tools', 'la caja de herramientas', 'tools', w / 2 - 0.6, d / 2 - 0.4, tb);
    // cuadros, reloj y cortina
    for (const [lx, lz, ry, c] of [[-1.8, -d / 2 + 0.22, 0, '#7e6a3a'], [2.0, -d / 2 + 0.22, 0, '#3a5a6e'], [-w / 2 + 0.22, 1.8, Math.PI / 2, '#6e3a3a']]) {
      part('frame', '#2a2018', 0.9, 0.65, 0.04, lx, 1.65, lz, ry);
      part('pic-' + c, c, 0.76, 0.5, 0.045, lx, 1.65, lz, ry);
    }
    // planta en maceta
    const px = w / 2 - 0.5, pz = d / 2 - 1.6;
    this.mesh(g, CYL, mat('pot', '#7a4a32'), 0.22, 0.36, 0.22, px, 0.18, pz, false);
    for (let i = 0; i < 4; i++) { const leaf = this.mesh(g, SPH, mat('leaf', '#3a5e30'), 0.2, 0.25, 0.2, px + (rng() - 0.5) * 0.3, 0.55 + i * 0.12, pz + (rng() - 0.5) * 0.3, false); leaf.rotation.y = rng() * 3; }
    // desorden: libros, latas y ropa por el suelo
    const n = 6 + Math.floor(rng() * 6);
    for (let i = 0; i < n; i++) {
      const kind = Math.floor(rng() * 4);
      const lx = (rng() - 0.5) * (w - 2), lz = (rng() - 0.5) * (d - 2);
      if (kind === 0) { const m = part('book' + (i % 4), ['#7a2e2a', '#2e4a6e', '#5a6e2e', '#8a6a2e'][i % 4], 0.22, 0.04, 0.16, lx, 0.12, lz); m.rotation.y = rng() * 6; }
      else if (kind === 1) this.mesh(g, CYL, mat('can', '#9aa0a5'), 0.07, 0.12, 0.07, lx, 0.16, lz, false);
      else if (kind === 2) { const m = part('cloth' + (i % 3), ['#4a5a6e', '#6e4a4a', '#5e6e4a'][i % 3], 0.5, 0.05, 0.4, lx, 0.13, lz); m.rotation.y = rng() * 6; }
      else { const m = part('paper', '#d8d2bd', 0.25, 0.01, 0.3, lx, 0.115, lz); m.rotation.y = rng() * 6; }
    }
  }

  _safe(cell, house, rng, W, add) {
    const { g, w, d } = house;
    house.safe = { code: String(100 + Math.floor(rng() * 900)), open: false, tries: 0 };
    add('safe', '#2a2f33', 0.6, 0.7, 0.5, w / 2 - 0.5, d / 2 - 1.2, true);
    const sp = W(w / 2 - 0.5, d / 2 - 1.2);
    const lines = ['No olvidar', 'la caja fuerte:', house.safe.code.split('').join(' - ')];
    const note = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTexture('note-' + house.safe.code + '-' + Math.floor(rng() * 1e6), lines, 160, 120, '#d8cfae', '#2a2418', '16px monospace'), roughness: 1 }));
    note.scale.set(0.7, 0.5, 1); note.position.set(0, 1.6, -d / 2 + 0.2);
    g.add(note);
    const np = W(0, -d / 2 + 0.5);
    cell.interactables.push({
      kind: 'note', x: np.x, z: np.z, r: 2.4, cell, house,
      label: () => 'T · Leer nota pegada',
      act: () => this.toast('Nota: "' + lines.join(' ') + '". Parece una combinación.', 5000)
    });
    cell.interactables.push({
      kind: 'safe', x: sp.x, z: sp.z, r: 2.0, cell, house,
      label: () => (house.safe.open ? null : 'T · Abrir caja fuerte (3 dígitos)'),
      act: () => this._openSafe(house)
    });
  }


  // ------------------------------------------------------------ grandes edificios
  _bigAttempt(cell, rng, rx, rz, kind) {
    const size = { hospital: [23, 15], mall: [27, 20], factory: [24, 18], station: [26, 16] }[kind];
    for (let t = 0; t < 10; t++) {
      const x = rx(), z = rz();
      if (!this.offRoad(x, z, size[0] / 2 + 2)) continue;
      const rot = Math.floor(rng() * 4);
      const swap = rot % 2 === 1;
      if (!this.free(x, z, swap ? size[1] : size[0], swap ? size[0] : size[1], 3)) continue;
      if (kind === 'hospital') this._buildHospital(cell, rng, x, z, rot);
      else if (kind === 'mall') this._buildMall(cell, rng, x, z, rot);
      else if (kind === 'factory') this._buildFactory(cell, rng, x, z, rot);
      else this._buildStation(cell, rng, x, z, rot);
      return true;
    }
    return false;
  }

  _buildHospital(cell, rng, cx, cz, rot) {
    const w = 23, d = 15, H = 3.6, T = 0.35;
    const th = rot * Math.PI / 2;
    const c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th));
    const W = (lx, lz) => ({ x: cx + lx * c + lz * s, z: cz - lx * s + lz * c });
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = th;
    cell.group.add(g);
    const wallMat = mat('hwall-hospital2', '#c3c7bf', { map: plasterTexture(), bumpMap: plasterTexture(), bumpScale: 0.9 });
    const tileMat = mat('hospital-tile', '#8f9791');
    const metalMat = mat('hospital-metal', '#9aa19c', { roughness: 0.5, metalness: 0.45 });
    const wall = (lx0, lx1, lz0, lz1, y0 = 0, y1 = H, collide = true) => {
      const sx = lx1 - lx0, sz = lz1 - lz0;
      this.mesh(g, BOX, wallMat, sx, y1 - y0, sz, (lx0 + lx1) / 2, (y0 + y1) / 2, (lz0 + lz1) / 2);
      if (collide) {
        const p = W((lx0 + lx1) / 2, (lz0 + lz1) / 2);
        this.addCollider(cell, p.x, p.z, Math.abs(rot % 2 ? sz : sx), Math.abs(rot % 2 ? sx : sz));
      }
    };
    // Suelo de dos plantas
    this.mesh(g, BOX, tileMat, w, 0.1, d, 0, 0.05, 0, false);
    this.mesh(g, BOX, tileMat, w, 0.25, d, 0, H + 0.02, 0, false);
    // Perímetro inferior con entrada central
    wall(-w / 2, w / 2, -d / 2 - T / 2, -d / 2 + T / 2);
    wall(-w / 2, -2.2, d / 2 - T / 2, d / 2 + T / 2);
    wall(2.2, w / 2, d / 2 - T / 2, d / 2 + T / 2);
    wall(-2.2, 2.2, d / 2 - T / 2, d / 2 + T / 2, 2.8, H, false);
    for (const side of [-1, 1]) {
      wall(side * w / 2 - T / 2, side * w / 2 + T / 2, -d / 2, -3);
      wall(side * w / 2 - T / 2, side * w / 2 + T / 2, 3, d / 2);
      wall(side * w / 2 - T / 2, side * w / 2 + T / 2, -3, 3, 1.0, 3.0, false);
      const glass = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ color: '#9fc4d0', transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.7, side: THREE.DoubleSide }));
      glass.scale.set(6, 2, 1); glass.position.set(side * w / 2, 2.0, 0); glass.rotation.y = Math.PI / 2;
      g.add(glass);
    }
    // Planta superior y barandilla
    wall(-w / 2, w / 2, -d / 2 - T / 2, -d / 2 + T / 2, H, H * 2);
    wall(-w / 2, w / 2, d / 2 - T / 2, d / 2 + T / 2, H, H * 2);
    for (const side of [-1, 1]) wall(side * w / 2 - T / 2, side * w / 2 + T / 2, -d / 2, d / 2, H, H * 2);
    this.mesh(g, BOX, mat('hospital-roof', '#3a3c36'), w + 0.8, 0.3, d + 0.8, 0, H * 2 + 0.15, 0);
    // Escalera lateral transitable hacia la planta superior
    const stepCount = 10;
    const rise = H / stepCount;
    for (let i = 0; i < stepCount; i++) {
      const lz = d / 2 - 1.6 - i * 0.62;
      const top = 0.3 + i * rise;
      this.mesh(g, BOX, metalMat, 2.4, top, 0.78, -w / 2 + 2.6, top / 2, lz, false);
      const sp = W(-w / 2 + 2.6, lz);
      this.addPlatform(cell, sp.x, sp.z, rot % 2 ? 0.78 : 2.4, rot % 2 ? 2.4 : 0.78, top);
    }
    // Barandilla del hueco de escalera en la planta superior
    const sx0 = -w / 2 + 1.3, sx1 = -w / 2 + 3.9;
    const sz0 = d / 2 - 1.6 - stepCount * 0.62 - 1.0, sz1 = d / 2 - 0.6;
    const railSeg = (lx0, lx1, lz0, lz1) => {
      const sx = lx1 - lx0, sz = lz1 - lz0;
      const cx0 = (lx0 + lx1) / 2, cz0 = (lz0 + lz1) / 2;
      this.mesh(g, BOX, metalMat, sx, 0.08, sz, cx0, H + 1.0, cz0, false);
      const pc = W(cx0, cz0);
      this.addColliderY(cell, pc.x, pc.z, rot % 2 ? sz : sx, rot % 2 ? sx : sz, H + 0.2, H + 1.2);
    };
    railSeg(sx0, sx1, sz0, sz0 + 0.08);
    railSeg(sx0, sx0 + 0.08, sz0, sz1);
    railSeg(sx1 - 0.08, sx1, sz0, sz1);
    // Descansillo y forjado superior transitable
    const lp = W(-w / 2 + 2.6, d / 2 - 1.6 - stepCount * 0.62);
    this.addPlatform(cell, lp.x, lp.z, 2.6, 2.6, H);
    const slab = W(0, 0);
    this.addPlatform(cell, slab.x, slab.z, rot % 2 ? d - 1.2 : w - 1.2, rot % 2 ? w - 1.2 : d - 1.2, H + 0.15);
    this.mesh(g, BOX, metalMat, 0.08, 1.0, 5.0, -w / 2 + 1.4, H + 0.6, d / 2 - 3.2, false);
    // Letrero exterior y cruz roja
    const sign = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTexture('hosp-sign', ['HOSPITAL CENTRAL'], 512, 96, '#1c2420', '#e8f0e6', 'bold 44px sans-serif'), roughness: 0.8 }));
    sign.scale.set(7.5, 1.4, 1); sign.position.set(0, 3.15, d / 2 + T / 2 + 0.03); g.add(sign);
    const cross = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ color: '#b3261e' }));
    cross.scale.set(1.8, 0.52, 1); cross.position.set(0, H * 2 - 0.5, d / 2 + 0.22); g.add(cross);
    const cross2 = cross.clone(); cross2.scale.set(0.52, 1.8, 1); g.add(cross2);
    // Recepción con mostrador en L
    this.mesh(g, BOX, mat('reception', '#6d5a44'), 5.0, 1.1, 0.9, 0, 0.55, 1.4);
    this.mesh(g, BOX, mat('reception-top', '#c9c4b4'), 5.2, 0.1, 1.0, 0, 1.15, 1.4);
    let rp = W(0, 1.4); this.addCollider(cell, rp.x, rp.z, rot % 2 ? 0.9 : 5.0, rot % 2 ? 5.0 : 0.9, 2);
    // Sillas de espera
    for (let i = 0; i < 6; i++) {
      const lx = -7.4 + (i % 3) * 1.1, lz = -1.6 - Math.floor(i / 3) * 1.2;
      this.mesh(g, BOX, mat('wait-chair', '#3f5f6b'), 0.75, 0.12, 0.7, lx, 0.5, lz, false);
      this.mesh(g, BOX, mat('wait-chair-back', '#35525c'), 0.75, 0.65, 0.1, lx, 0.85, lz - 0.3, false);
      this.mesh(g, BOX, metalMat, 0.08, 0.5, 0.08, lx, 0.25, lz, false);
    }
    let wp = W(-7.4, -2.1); this.addCollider(cell, wp.x, wp.z, rot % 2 ? 2.6 : 3.4, rot % 2 ? 3.4 : 2.6, 1);
    // Camillas y sueros
    for (let i = 0; i < 3; i++) {
      const lx = 3.2 + i * 3.3, lz = -d / 2 + 2.4;
      this.mesh(g, BOX, mat('gurney', '#d3d5cf'), 0.95, 0.35, 2.1, lx, 0.8, lz);
      this.mesh(g, BOX, mat('gurneyleg', '#7c7f7a'), 0.85, 0.5, 2.0, lx, 0.35, lz, false);
      this.mesh(g, CYL, mat('iv', '#9ba09a'), 0.03, 1.8, 0.03, lx + 0.8, 0.9, lz, false);
      this.mesh(g, BOX, new THREE.MeshStandardMaterial({ color: '#cfe0d8', transparent: true, opacity: 0.6 }), 0.14, 0.24, 0.05, lx + 0.8, 1.75, lz, false);
      const pp = W(lx, lz);
      this.addCollider(cell, pp.x, pp.z, rot % 2 ? 2.1 : 0.95, rot % 2 ? 0.95 : 2.1, 1.2);
    }
    // Estanterías de farmacia
    for (let i = 0; i < 3; i++) {
      const lx = -w / 2 + 2.3, lz = -d / 2 + 4.2 + i * 2.2;
      this.mesh(g, BOX, mat('pharm-shelf', '#b8bcae'), 0.55, 2.0, 1.9, lx, 1.0, lz);
      for (let k = 0; k < 3; k++) this.mesh(g, BOX, mat('pharm-box', ['#d9d2bc', '#c7d9d0', '#e0c9b0'][k]), 0.18, 0.16, 0.22, lx + 0.35, 0.6 + k * 0.55, lz + (rng() - 0.5), false);
      const sp = W(lx, lz);
      this.addCollider(cell, sp.x, sp.z, rot % 2 ? 1.9 : 0.55, rot % 2 ? 0.55 : 1.9, 2);
    }
    // Manchas de sangre en el suelo
    for (let i = 0; i < 5; i++) {
      const br = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ color: '#5a1410', transparent: true, opacity: 0.55 }));
      br.scale.set(0.8 + rng() * 1.8, 0.8 + rng() * 1.6, 1);
      br.rotation.x = -Math.PI / 2; br.rotation.z = rng() * 6.28;
      br.position.set((rng() - 0.5) * (w - 4), 0.12, (rng() - 0.5) * (d - 4));
      g.add(br);
    }
    // Luces fluorescentes parpadeantes
    const lights = [];
    for (let i = 0; i < 4; i++) {
      const lx = -w / 2 + 3.5 + i * 5.2, lz = 0.5;
      const lamp = this.mesh(g, BOX, new THREE.MeshBasicMaterial({ color: '#dff3e6' }), 1.8, 0.08, 0.35, lx, H - 0.12, lz, false);
      lights.push({ lamp, phase: rng() * 10, broken: rng() < 0.4 });
    }
    cell.updaters.push((dt) => {
      for (const L of lights) {
        if (!L.broken) continue;
        const flicker = Math.sin(this.time * 9 + L.phase) > 0.55 ? 0.25 : 1;
        L.lamp.material.color.setScalar(flicker * 0.9);
      }
    });
    // Botiquín de farmacia (interactivo)
    const ph = W(-w / 2 + 2.3, -d / 2 + 9.0);
    const loot = { done: false };
    cell.interactables.push({
      kind: 'pharmacy', x: ph.x, z: ph.z, r: 2.6, cell,
      label: () => (loot.done ? null : 'T · Saquear farmacia del hospital'),
      act: () => {
        loot.done = true;
        const med = this.game.depth2 && this.game.depth2.medical;
        if (med) { med.bandages += 4; med.antibiotics = (med.antibiotics || 0) + 2; }
        const inv = this.game.inventory;
        if (inv && inv.addItem) inv.addItem('water', 1);
        this.toast('Farmacia saqueada: vendajes, antibióticos y una botella de agua estéril.');
      }
    });
    // Registro de admisión
    const rl = W(0, 1.9);
    const log = { done: false };
    cell.interactables.push({
      kind: 'hospital-log', x: rl.x, z: rl.z, r: 2.3, cell,
      label: () => (log.done ? null : 'T · Leer el registro de admisión'),
      act: () => {
        log.done = true;
        this.toast('"Paciente 0 ingresó con fiebre alta. A las 03:00 mordió a doce personas."', 6000);
      }
    });
    cell.houses.push(this._ensureHouse({ kind: 'hospital', cell, cx, cz, w, d, rot, W, g, windows: [], flammable: [], hide: [], door: null, safe: null, alarmLeft: 0 }));
  }

  _buildMall(cell, rng, cx, cz, rot) {
    const w = 27, d = 20, H = 6.2, T = 0.4;
    const th = rot * Math.PI / 2;
    const c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th));
    const W = (lx, lz) => ({ x: cx + lx * c + lz * s, z: cz - lx * s + lz * c });
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = th;
    cell.group.add(g);
    const wallMat = mat('mall-wall', '#b3aca0');
    const floorMat = mat('mall-floor', '#a9a49a', { roughness: 0.55, metalness: 0.2 });
    const railMat = mat('mall-rail', '#8d9490', { roughness: 0.35, metalness: 0.7 });
    const wall = (lx0, lx1, lz0, lz1, y0 = 0, y1 = H, collide = true) => {
      const sx = lx1 - lx0, sz = lz1 - lz0;
      this.mesh(g, BOX, wallMat, sx, y1 - y0, sz, (lx0 + lx1) / 2, (y0 + y1) / 2, (lz0 + lz1) / 2);
      if (collide) {
        const p = W((lx0 + lx1) / 2, (lz0 + lz1) / 2);
        this.addCollider(cell, p.x, p.z, Math.abs(rot % 2 ? sz : sx), Math.abs(rot % 2 ? sx : sz));
      }
    };
    this.mesh(g, BOX, floorMat, w, 0.1, d, 0, 0.05, 0, false);
    this.mesh(g, BOX, floorMat, w, 0.2, d, 0, 3.4, 0, false);
    // Fachada de cristal y entrada
    wall(-w / 2, -w / 2 + T, -d / 2, d / 2);
    wall(w / 2 - T, w / 2, -d / 2, d / 2);
    wall(-w / 2, -3.4, d / 2 - T, d / 2, 0, H);
    wall(3.4, w / 2, d / 2 - T, d / 2, 0, H);
    wall(-3.4, 3.4, d / 2 - T, d / 2, 3.2, H, false);
    wall(-w / 2, w / 2, -d / 2, -d / 2 + T);
    // Lucernario roto
    this.mesh(g, BOX, new THREE.MeshStandardMaterial({ color: '#8fb0bb', transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.6 }), w * 0.55, 0.08, d * 0.5, 0, H, 0, false);
    // Columnas interiores
    for (const lx of [-8, 0, 8]) for (const lz of [-6, 6]) {
      this.mesh(g, BOX, railMat, 0.6, H, 0.6, lx, H / 2, lz);
      const pp = W(lx, lz); this.addCollider(cell, pp.x, pp.z, 0.6, 0.6, 3);
    }
    // Fuente central
    const fx = W(0, 0);
    this.mesh(g, CYL, mat('mall-fountain', '#8d8b80', { roughness: 0.8 }), 2.8, 0.55, 2.8, 0, 0.28, 0);
    this.mesh(g, CYL, mat('mall-water', '#2c4a48', { roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.85 }), 2.4, 0.06, 2.4, 0, 0.57, 0, false);
    this.addCollider(cell, fx.x, fx.z, 5.6, 5.6, 1.2);
    // Escaleras mecánicas (rampas visuales hacia la planta superior)
    for (const side of [-1, 1]) {
      const ramp = this.mesh(g, BOX, railMat, 2.2, 0.25, 9.0, side * 10.2, 1.7, 0, false);
      ramp.rotation.x = side * 0.32;
      for (let i = 0; i < 10; i++) {
        const lz = 4.2 - i * 0.92;
        const top = 0.3 + i * 0.34;
        this.mesh(g, BOX, mat('mall-step', '#6f7570'), 2.0, top, 0.95, side * 10.2, top / 2, lz, false);
        const sp = W(side * 10.2, lz);
        this.addPlatform(cell, sp.x, sp.z, rot % 2 ? 0.95 : 2.0, rot % 2 ? 2.0 : 0.95, top);
      }
    }
    const mallSlab = W(0, 0);
    this.addPlatform(cell, mallSlab.x, mallSlab.z, rot % 2 ? d - 1.5 : w - 1.5, rot % 2 ? w - 1.5 : d - 1.5, 3.55);
    // Barandilla del nivel superior (con colisión real)
    for (let i = -6; i <= 6; i++) {
      this.mesh(g, BOX, railMat, 0.08, 0.9, 0.08, i * 1.9, 3.85, -8.6, false);
    }
    this.mesh(g, BOX, railMat, w - 2, 0.08, 0.08, 0, 4.3, -8.6, false);
    {
      const rp = W(0, -8.6);
      const rl = w - 2;
      this.addColliderY(cell, rp.x, rp.z, rot % 2 ? 0.16 : rl, rot % 2 ? rl : 0.16, 3.45, 4.75);
    }
    // Barandilla lateral del nivel superior en ambos extremos
    for (const side of [-1, 1]) {
      this.mesh(g, BOX, railMat, 0.08, 0.9, 6.0, side * (w / 2 - 2.2), 3.85, -5.5, false);
      this.mesh(g, BOX, railMat, 0.08, 0.08, 6.0, side * (w / 2 - 2.2), 4.3, -5.5, false);
      const lp = W(side * (w / 2 - 2.2), -5.5);
      this.addColliderY(cell, lp.x, lp.z, rot % 2 ? 6.0 : 0.16, rot % 2 ? 0.16 : 6.0, 3.45, 4.75);
    }
    // Locales comerciales con rótulos
    const stores = [
      { name: 'MODA URBANA', lx: -w / 2 + 3.4, lz: -3.5, color: '#7a5f8a' },
      { name: 'ELECTRÓNICA', lx: w / 2 - 3.4, lz: -3.5, color: '#3f6d8a' },
      { name: 'COMIDA RÁPIDA', lx: -w / 2 + 3.4, lz: 4.5, color: '#8a5a3f' },
      { name: 'JUGUETES', lx: w / 2 - 3.4, lz: 4.5, color: '#8a3f52' }
    ];
    const signs = [];
    for (const st of stores) {
      this.mesh(g, BOX, mat('mall-shop-' + st.name, st.color), 4.6, 2.6, 0.3, st.lx, 1.3, st.lz);
      const p = W(st.lx, st.lz);
      this.addCollider(cell, p.x, p.z, rot % 2 ? 0.3 : 4.6, rot % 2 ? 4.6 : 0.3, 3);
      const sign = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTexture('mall-' + st.name, [st.name], 256, 64, '#20241f', '#e8e2cf', 'bold 28px sans-serif'), roughness: 0.85 }));
      sign.scale.set(4.2, 1.0, 1);
      const sp = W(st.lx, st.lz + (st.lz < 0 ? 0.25 : -0.25));
      sign.position.set(st.lx, 3.1, st.lz + (st.lz < 0 ? 0.25 : -0.25));
      g.add(sign);
      signs.push(sign);
    }
    // Maniquíes
    for (let i = 0; i < 5; i++) {
      const lx = -w / 2 + 6 + i * 3.6, lz = 7.6;
      this.mesh(g, CYL, mat('mannequin', '#d8d5cc'), 0.28, 1.3, 0.28, lx, 1.0, lz, false);
      this.mesh(g, CYL, mat('mannequin-head', '#d8d5cc'), 0.16, 0.3, 0.16, lx, 1.85, lz, false);
      const mp = W(lx, lz); this.addCollider(cell, mp.x, mp.z, 0.4, 0.4, 1.5);
    }
    // Mesas de food court y carritos
    for (let i = 0; i < 4; i++) {
      const lx = -9 + i * 6, lz = 3.2;
      this.mesh(g, CYL, mat('mall-table', '#5b4f40'), 0.85, 0.06, 0.85, lx, 0.9, lz);
      this.mesh(g, CYL, mat('mall-table-leg', '#4a4038'), 0.08, 0.9, 0.08, lx, 0.45, lz, false);
      const tp = W(lx, lz); this.addCollider(cell, tp.x, tp.z, 1.7, 1.7, 1.2);
    }
    // Carritos de compra
    for (let i = 0; i < 4; i++) {
      const lx = 9 + (rng() - 0.5) * 4, lz = -4 + i * 2.2;
      this.mesh(g, BOX, mat('mall-cart', '#8e959a', { metalness: 0.7, roughness: 0.4 }), 0.7, 0.55, 1.0, lx, 0.65, lz, false);
      this.mesh(g, BOX, mat('mall-cart-handle', '#5b6166'), 0.65, 0.06, 0.06, lx, 1.0, lz + 0.5, false);
      const cp = W(lx, lz); this.addCollider(cell, cp.x, cp.z, 1.0, 1.4, 1);
    }
    // Luces de emergencia
    const lamps = [];
    for (let i = 0; i < 3; i++) {
      const lx = -8 + i * 8;
      const lamp = this.mesh(g, BOX, new THREE.MeshBasicMaterial({ color: '#ffd9a0' }), 1.4, 0.1, 0.4, lx, H - 0.4, -2, false);
      lamps.push({ lamp, phase: rng() * 8 });
    }
    cell.updaters.push(() => {
      for (const L of lamps) {
        const f = 0.55 + 0.45 * Math.abs(Math.sin(this.time * 1.7 + L.phase));
        L.lamp.material.color.setRGB(f, f * 0.82, f * 0.55);
      }
    });
    // Puntos de saqueo
    const lootSpots = [
      { key: 'tech', lx: w / 2 - 3.4, lz: -5.6, label: 'T · Saquear electrónica', msg: 'Electrónica: pilas, cable de cobre y una radio rota.', act: () => { const inv = this.game.inventory; if (inv && inv.addItem) inv.addItem('electronics', 2); } },
      { key: 'clothes', lx: -w / 2 + 3.4, lz: -5.6, label: 'T · Revisar tienda de ropa', msg: 'Ropa: una mochila de senderismo intacta y un abrigo térmico.', act: () => { const inv = this.game.inventory; if (inv && inv.addItem) inv.addItem('backpack_expedition', 1); } },
      { key: 'food', lx: -w / 2 + 3.4, lz: 6.4, label: 'T · Saquear el food court', msg: 'Comida: latas de conserva y dos botellas de agua.', act: () => { const inv = this.game.inventory; if (inv && inv.addItem) { inv.addItem('food', 3); inv.addItem('water', 2); } } }
    ];
    for (const spot of lootSpots) {
      const p = W(spot.lx, spot.lz);
      const state = { done: false };
      cell.interactables.push({
        kind: 'mall-' + spot.key, x: p.x, z: p.z, r: 2.6, cell,
        label: () => (state.done ? null : spot.label),
        act: () => { state.done = true; spot.act(); this.toast(spot.msg, 5000); }
      });
    }
    cell.houses.push(this._ensureHouse({ kind: 'mall', cell, cx, cz, w, d, rot, W, g, windows: [], flammable: [], hide: [], door: null, safe: null, alarmLeft: 0 }));
  }


  // ------------------------------------------------------------ fábrica
  _buildFactory(cell, rng, cx, cz, rot) {
    const w = 24, d = 18, H = 7.2, T = 0.4;
    const th = rot * Math.PI / 2;
    const c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th));
    const W = (lx, lz) => ({ x: cx + lx * c + lz * s, z: cz - lx * s + lz * c });
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = th;
    cell.group.add(g);
    const wallMat = mat('fac-wall', '#8b8f88');
    const steelMat = mat('fac-steel', '#5c6462', { metalness: 0.75, roughness: 0.4 });
    const metalMat = steelMat;
    const floorMat = mat('fac-floor', '#6a6a63');
    const wall = (lx0, lx1, lz0, lz1, y0 = 0, y1 = H, collide = true) => {
      const sx = lx1 - lx0, sz = lz1 - lz0;
      this.mesh(g, BOX, wallMat, sx, y1 - y0, sz, (lx0 + lx1) / 2, (y0 + y1) / 2, (lz0 + lz1) / 2);
      if (collide) {
        const p = W((lx0 + lx1) / 2, (lz0 + lz1) / 2);
        this.addCollider(cell, p.x, p.z, Math.abs(rot % 2 ? sz : sx), Math.abs(rot % 2 ? sx : sz));
      }
    };
    this.mesh(g, BOX, floorMat, w, 0.1, d, 0, 0.05, 0, false);
    // Muros con portón corredizo
    wall(-w / 2, -5.5, -d / 2 - T / 2, -d / 2 + T / 2);
    wall(5.5, w / 2, -d / 2 - T / 2, -d / 2 + T / 2);
    wall(-5.5, 5.5, -d / 2 - T / 2, -d / 2 + T / 2, 4.6, H, false);
    this.mesh(g, BOX, steelMat, 11, 4.6, 0.12, 0, 2.3, -d / 2, false);
    wall(-w / 2 - T / 2, -w / 2 + T / 2, -d / 2, d / 2);
    wall(w / 2 - T / 2, w / 2 + T / 2, -d / 2, d / 2);
    wall(-w / 2, -2.6, d / 2 - T / 2, d / 2 + T / 2);
    wall(2.6, w / 2, d / 2 - T / 2, d / 2 + T / 2);
    wall(-2.6, 2.6, d / 2 - T / 2, d / 2 + T / 2, 3.2, H, false);
    // Cubierta en diente de sierra
    for (let i = 0; i < 3; i++) {
      const rz = -d / 2 + 3 + i * 6;
      const roof = this.mesh(g, BOX, mat('fac-roof', '#4c524e'), w + 0.6, 0.22, 3.2, 0, H + 0.9, rz, false);
      roof.rotation.x = -0.34;
      const glass = this.mesh(g, BOX, new THREE.MeshStandardMaterial({ color: '#9ab8b0', transparent: true, opacity: 0.28, roughness: 0.15, metalness: 0.5 }), w * 0.7, 0.08, 0.8, 0, H + 1.5, rz + 1.45, false);
      glass.rotation.x = -0.34;
    }
    // Chimeneas
    for (const lx of [-w / 2 + 3, w / 2 - 3]) {
      this.mesh(g, CYL, mat('fac-chimney', '#6d5f52'), 1.1, 9, 1.1, lx, 4.5, -d / 2 + 3);
      const cp = W(lx, -d / 2 + 3); this.addCollider(cell, cp.x, cp.z, 2.2, 2.2, 9);
    }
    // Línea de producción: cintas y maquinaria
    for (let i = 0; i < 3; i++) {
      const lz = -5 + i * 5.0;
      this.mesh(g, BOX, steelMat, 14, 0.9, 1.2, -1, 0.55, lz);
      this.mesh(g, BOX, mat('fac-belt', '#33383a'), 13.6, 0.08, 0.9, -1, 1.02, lz, false);
      const bp = W(-1, lz); this.addCollider(cell, bp.x, bp.z, rot % 2 ? 1.2 : 14, rot % 2 ? 14 : 1.2, 1.2);
      for (let k = 0; k < 4; k++) {
        const mx = -6 + k * 3.4;
        if (this.game.machineAudio && (k === 1 || k === 3)) {
          const ep = W(mx, lz - 1.8);
          this.game.machineAudio.addMachine(ep.x, ep.z, cell, { running: false, load: 0.4, pitch: 42 + i * 5 + k * 2 });
        }
        this.mesh(g, BOX, mat('fac-machine', '#777d76', { metalness: 0.6, roughness: 0.45 }), 1.6, 2.4, 1.6, mx, 1.2, lz - 1.8);
        this.mesh(g, CYL, mat('fac-wheel', '#3f4644'), 0.5, 0.2, 0.5, mx, 2.5, lz - 1.8, false);
        const mp = W(mx, lz - 1.8); this.addCollider(cell, mp.x, mp.z, 1.6, 1.6, 2.5);
      }
    }
    // Estanterías industriales y cajas
    for (let i = 0; i < 3; i++) {
      const lx = w / 2 - 2.2, lz = -d / 2 + 3 + i * 4.6;
      this.mesh(g, BOX, steelMat, 0.4, 4.2, 2.2, lx, 2.1, lz);
      for (let k = 0; k < 3; k++) this.mesh(g, BOX, mat('fac-crate', '#8a6b42'), 0.55, 0.6, 0.8, lx - 0.5, 0.8 + k * 1.3, lz + (rng() - 0.5) * 1.2, false);
      const sp = W(lx, lz); this.addCollider(cell, sp.x, sp.z, rot % 2 ? 2.2 : 0.4, rot % 2 ? 0.4 : 2.2, 4.2);
    }
    // Pasarela de mantenimiento sobre la línea de producción
    const catY = 3.2;
    const catZ = 6.4, catX0 = -8, catX1 = 9;
    this.mesh(g, BOX, steelMat, catX1 - catX0, 0.18, 1.8, (catX0 + catX1) / 2, catY, catZ);
    const catC = W((catX0 + catX1) / 2, catZ);
    this.addPlatform(cell, catC.x, catC.z, rot % 2 ? 1.8 : catX1 - catX0, rot % 2 ? catX1 - catX0 : 1.8, catY + 0.09);
    // Barandillas de la pasarela (con colisión elevada)
    for (const side of [-1, 1]) {
      this.mesh(g, BOX, metalMat, catX1 - catX0, 0.08, 0.08, (catX0 + catX1) / 2, catY + 1.15, catZ + side * 0.85, false);
      const rp = W((catX0 + catX1) / 2, catZ + side * 0.85);
      this.addColliderY(cell, rp.x, rp.z, rot % 2 ? 0.12 : catX1 - catX0, rot % 2 ? catX1 - catX0 : 0.12, catY + 0.25, catY + 1.3);
      for (let i = 0; i < 6; i++) {
        this.mesh(g, BOX, metalMat, 0.07, 1.05, 0.07, catX0 + 1 + i * ((catX1 - catX0 - 2) / 5), catY + 0.62, catZ + side * 0.85, false);
      }
    }
    // Escalera de acceso a la pasarela
    for (let i = 0; i < 10; i++) {
      const lx = catX1 - 0.5 - i * 0.0, lz = catZ + 1.4 + i * 0.55;
      const top = 0.32 + i * 0.33;
      this.mesh(g, BOX, metalMat, 1.4, top, 0.72, catX1 - 0.5, top / 2, lz, false);
      const sp = W(catX1 - 0.5, lz);
      this.addPlatform(cell, sp.x, sp.z, rot % 2 ? 0.72 : 1.4, rot % 2 ? 1.4 : 0.72, top);
    }
    // Panel de control de la pasarela
    const panelP = W(catX0 + 1.2, catZ);
    const panel = { used: false };
    cell.interactables.push({
      kind: 'fac-panel', x: panelP.x, z: panelP.z, r: 2.3, cell, upper: true, y: 3.2,
      label: () => (panel.used ? null : 'T · Reiniciar el generador de la fábrica'),
      act: () => {
        panel.used = true;
        this.noise(panelP.x, panelP.z, 28);
        if (this.game.machineAudio) {
          const f = this.game.machineAudio;
          for (const mm of f.machines) {
            if (mm.cell === cell) { mm.running = true; mm.load = 0.85; }
          }
        }
        this.toast('El generador arranca con un rugido. Las máquinas vuelven a girar... y algo te ha oído.', 6000);
      }
    });
    // Carretilla elevadora
    const fp = W(8, 6);
    this.mesh(g, BOX, mat('fac-forklift', '#b08a2e'), 1.6, 1.2, 2.4, 8, 0.8, 6);
    this.mesh(g, BOX, mat('fac-forklift-mast', '#4a4f4c'), 0.2, 2.6, 0.3, 8, 1.6, 7.1);
    for (const sx of [-0.7, 0.7]) for (const sz of [-0.8, 0.8]) {
      const wh = this.mesh(g, CYL, mat('tire', '#101010'), 0.35, 0.25, 0.35, 8 + sx, 0.35, 6 + sz, false);
      wh.rotation.z = Math.PI / 2;
    }
    this.addCollider(cell, fp.x, fp.z, 1.8, 2.6, 1.6);
    // Luces industriales
    const lamps = [];
    for (let i = 0; i < 4; i++) {
      const lamp = this.mesh(g, BOX, new THREE.MeshBasicMaterial({ color: '#f2e6c2' }), 1.2, 0.12, 0.4, -8 + i * 5.2, H - 0.5, 0, false);
      lamps.push({ lamp, phase: rng() * 9, bad: rng() < 0.3 });
    }
    cell.updaters.push(() => {
      for (const L of lamps) {
        if (!L.bad) continue;
        const f = Math.sin(this.time * 7 + L.phase) > 0.4 ? 0.3 : 1;
        L.lamp.material.color.setScalar(f);
      }
    });
    // Interactivos
    const spots = [
      { key: 'tools', lx: w / 2 - 2.2, lz: d / 2 - 2.4, label: 'T · Abrir armario de herramientas', msg: 'Herramientas: chatarra, cable y una llave inglesa.', act: () => { const inv = this.game.inventory; if (inv && inv.addItem) { inv.addItem('scrap', 5); inv.addItem('electronics', 2); } } },
      { key: 'drum', lx: -w / 2 + 3, lz: d / 2 - 2.6, label: 'T · Revisar bidones de combustible', msg: 'Bidones: queda gasolina suficiente para un generador.', act: () => { const inv = this.game.inventory; if (inv && inv.addItem) inv.addItem('fuel_can', 1); } }
    ];
    for (const spot of spots) {
      const sp = W(spot.lx, spot.lz);
      const state = { done: false };
      cell.interactables.push({ kind: 'fac-' + spot.key, x: sp.x, z: sp.z, r: 2.5, cell, label: () => (state.done ? null : spot.label), act: () => { state.done = true; spot.act(); this.toast(spot.msg, 5000); } });
    }
    cell.houses.push(this._ensureHouse({ kind: 'factory', cell, cx, cz, w, d, rot, W, g, windows: [], flammable: [], hide: [], door: null, safe: null, alarmLeft: 0 }));
  }

  // ------------------------------------------------------------ estación de tren
  _buildStation(cell, rng, cx, cz, rot) {
    const w = 26, d = 16, H = 5.0, T = 0.35;
    const th = rot * Math.PI / 2;
    const c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th));
    const W = (lx, lz) => ({ x: cx + lx * c + lz * s, z: cz - lx * s + lz * c });
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = th;
    cell.group.add(g);
    const wallMat = mat('sta-wall', '#a59a86');
    const metalMat = mat('sta-metal', '#6a716f', { metalness: 0.7, roughness: 0.42 });
    const floorMat = mat('sta-floor', '#8f8b80');
    const wall = (lx0, lx1, lz0, lz1, y0 = 0, y1 = H, collide = true) => {
      const sx = lx1 - lx0, sz = lz1 - lz0;
      this.mesh(g, BOX, wallMat, sx, y1 - y0, sz, (lx0 + lx1) / 2, (y0 + y1) / 2, (lz0 + lz1) / 2);
      if (collide) {
        const p = W((lx0 + lx1) / 2, (lz0 + lz1) / 2);
        this.addCollider(cell, p.x, p.z, Math.abs(rot % 2 ? sz : sx), Math.abs(rot % 2 ? sx : sz));
      }
    };
    this.mesh(g, BOX, floorMat, w, 0.1, d, 0, 0.05, 0, false);
    // Vestíbulo
    wall(-w / 2, -4.2, -d / 2 - T / 2, -d / 2 + T / 2);
    wall(4.2, w / 2, -d / 2 - T / 2, -d / 2 + T / 2);
    wall(-4.2, 4.2, -d / 2 - T / 2, -d / 2 + T / 2, 3.4, H, false);
    wall(-w / 2 - T / 2, -w / 2 + T / 2, -d / 2, d / 2);
    wall(w / 2 - T / 2, w / 2 + T / 2, -d / 2, d / 2);
    wall(-w / 2, w / 2, d / 2 - T / 2, d / 2 + T / 2);
    this.mesh(g, BOX, mat('sta-roof', '#3f423d'), w + 0.8, 0.28, d + 0.8, 0, H + 0.14, 0);
    // Reloj de andén y cartel
    const sign = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTexture('sta-sign', ['ESTACIÓN CENTRAL'], 512, 96, '#1f2522', '#e8e4d4', 'bold 40px sans-serif'), roughness: 0.85 }));
    sign.scale.set(7, 1.3, 1); sign.position.set(0, 3.9, -d / 2 + 0.22); g.add(sign);
    this.mesh(g, CYL, mat('sta-clock', '#d8d4c4'), 0.7, 0.12, 0.7, 0, 3.4, d / 2 - 0.5, false);
    // Taquillas y ventanillas
    this.mesh(g, BOX, mat('sta-counter', '#5f5040'), 8.0, 1.1, 0.8, 0, 0.55, -d / 2 + 1.4);
    let cp = W(0, -d / 2 + 1.4); this.addCollider(cell, cp.x, cp.z, rot % 2 ? 0.8 : 8, rot % 2 ? 8 : 0.8, 2);
    // Bancos de espera
    for (let i = 0; i < 4; i++) {
      const lx = -8 + i * 4.6;
      this.mesh(g, BOX, mat('sta-bench', '#6b4f38'), 2.8, 0.18, 0.7, lx, 0.55, 1.5);
      this.mesh(g, BOX, mat('sta-bench-back', '#5e4531'), 2.8, 0.55, 0.12, lx, 0.9, 1.85, false);
      const bp = W(lx, 1.6); this.addCollider(cell, bp.x, bp.z, rot % 2 ? 1.0 : 2.8, rot % 2 ? 2.8 : 1.0, 1.1);
    }
    // Andén elevado
    const platY = 1.1;
    this.mesh(g, BOX, mat('sta-platform', '#77736a'), w - 2, 0.55, 4.0, 0, platY - 0.25, d / 2 - 2.2);
    const pp = W(0, d / 2 - 2.2);
    this.addColliderY(cell, pp.x, pp.z, rot % 2 ? 4.0 : w - 2, rot % 2 ? w - 2 : 4.0, 0, platY);
    this.addPlatform(cell, pp.x, pp.z, rot % 2 ? 4.0 : w - 2, rot % 2 ? w - 2 : 4.0, platY);
    // Rampa de acceso al andén
    for (let i = 0; i < 6; i++) {
      const lx = -w / 2 + 3 + i * 0.9;
      const top = 0.18 + i * 0.19;
      this.mesh(g, BOX, metalMat, 0.95, top, 1.4, lx, top / 2, d / 2 - 2.2, false);
      const sp = W(lx, d / 2 - 2.2);
      this.addPlatform(cell, sp.x, sp.z, rot % 2 ? 1.4 : 0.95, rot % 2 ? 0.95 : 1.4, top);
    }
    // Vías y tren detenido
    for (const lz of [d / 2 + 3.2, d / 2 + 4.4]) {
      this.mesh(g, BOX, mat('sta-rail', '#5a5f5c', { metalness: 0.8, roughness: 0.35 }), w + 8, 0.12, 0.12, 0, 0.12, lz, false);
    }
    for (let i = 0; i < 20; i++) this.mesh(g, BOX, mat('sta-sleeper', '#4a3f33'), 0.3, 0.1, 1.8, -w / 2 - 3 + i * 1.6, 0.06, d / 2 + 3.8, false);
    // Locomotora con cabina transitable y vagón
    this._locomotive(cell, g, W, rot, d, rng);
    this._trainInterior(cell, g, W, rot, d, rng);
    // Taquillas metálicas y máquina expendedora
    for (let i = 0; i < 4; i++) {
      const lx = w / 2 - 1.2, lz = -d / 2 + 3 + i * 1.1;
      this.mesh(g, BOX, mat('sta-locker', '#4f6a74', { metalness: 0.6, roughness: 0.45 }), 0.6, 2.0, 1.0, lx, 1.0, lz);
    }
    let lp = W(w / 2 - 1.2, -d / 2 + 4.6); this.addCollider(cell, lp.x, lp.z, rot % 2 ? 3.8 : 0.6, rot % 2 ? 0.6 : 3.8, 2);
    this.mesh(g, BOX, mat('sta-vending', '#8a3f3f'), 1.2, 2.1, 0.8, -w / 2 + 1.4, 1.05, 3.4);
    let vp = W(-w / 2 + 1.4, 3.4); this.addCollider(cell, vp.x, vp.z, rot % 2 ? 0.8 : 1.2, rot % 2 ? 1.2 : 0.8, 2.1);
    // Luces de la marquesina
    for (let i = 0; i < 3; i++) {
      const lp2 = this.mesh(g, BOX, new THREE.MeshBasicMaterial({ color: '#dfe8cf' }), 1.6, 0.1, 0.3, -8 + i * 8, H - 0.6, -1, false);
    }
    // Interactivos
    const spots = [
      { key: 'lockers', lx: w / 2 - 1.2, lz: -d / 2 + 4.6, label: 'T · Forzar taquillas', msg: 'Taquillas: una mochila y ropa seca.', act: () => { const inv = this.game.inventory; if (inv && inv.addItem) inv.addItem('backpack_expedition', 1); } },
      { key: 'vending', lx: -w / 2 + 1.4, lz: 3.4, label: 'T · Golpear la máquina expendedora', msg: 'La máquina cede: dos botellas de agua y una lata.', act: () => { const inv = this.game.inventory; if (inv && inv.addItem) { inv.addItem('water', 2); inv.addItem('food', 1); } } }
    ];
    for (const spot of spots) {
      const sp = W(spot.lx, spot.lz);
      const state = { done: false };
      cell.interactables.push({ kind: 'sta-' + spot.key, x: sp.x, z: sp.z, r: 2.5, cell, label: () => (state.done ? null : spot.label), act: () => { state.done = true; spot.act(); this.toast(spot.msg, 5000); } });
    }
    cell.houses.push(this._ensureHouse({ kind: 'station', cell, cx, cz, w, d, rot, W, g, windows: [], flammable: [], hide: [], door: null, safe: null, alarmLeft: 0 }));
  }



  _locomotive(cell, g, W, rot, d, rng) {
    const cx0 = -14, cz0 = d / 2 + 5.6;
    const shell = mat('loco-shell', '#4f5b52', { metalness: 0.6, roughness: 0.45 });
    const dark = mat('loco-dark', '#2c3330', { metalness: 0.7, roughness: 0.4 });
    const inner = mat('loco-inner', '#8a8d82');
    const floorY = 1.05, cabH = 2.2;
    const box = (mm, sx, sy, sz, x, y, z, shadow = true) => this.mesh(g, BOX, mm, sx, sy, sz, x, y, z, shadow);
    // Chasis y capó delantero
    box(dark, 10.4, 0.5, 2.9, cx0, 0.85, cz0);
    box(shell, 6.2, 2.1, 2.8, cx0 + 2.0, 1.9, cz0);
    box(dark, 5.8, 0.16, 2.86, cx0 + 2.0, 3.0, cz0, false);
    // Chimenea y faro
    this.mesh(g, CYL, dark, 0.42, 0.9, 0.42, cx0 + 4.0, 3.4, cz0, false);
    box(new THREE.MeshBasicMaterial({ color: '#ffe9b0' }), 0.12, 0.35, 0.35, cx0 + 5.12, 2.2, cz0, false);
    // Cabina hueca
    box(inner, 3.0, 0.16, 2.8, cx0 - 2.6, floorY, cz0);
    this.addPlatform(cell, W(cx0 - 2.6, cz0).x, W(cx0 - 2.6, cz0).z, rot % 2 ? 2.8 : 3.0, rot % 2 ? 3.0 : 2.8, floorY + 0.08);
    // Paredes de la cabina con puerta lateral
    const cw0 = -4.1, cw1 = -1.1;
    box(shell, 3.0, cabH, 0.14, cx0 - 2.6, floorY + cabH / 2, cz0 + 1.35);
    box(shell, 0.9, cabH, 0.14, cx0 - 3.65, floorY + cabH / 2, cz0 - 1.35);
    box(shell, 0.9, cabH, 0.14, cx0 - 1.55, floorY + cabH / 2, cz0 - 1.35);
    box(shell, 1.2, 0.25, 0.14, cx0 - 2.6, floorY + cabH - 0.12, cz0 - 1.35);
    box(shell, 0.14, cabH, 2.84, cx0 - 4.05, floorY + cabH / 2, cz0);
    box(shell, 0.14, cabH, 2.84, cx0 - 1.15, floorY + cabH / 2, cz0);
    box(shell, 3.2, 0.18, 3.0, cx0 - 2.6, floorY + cabH, cz0);
    // Hueco de puerta en el lateral derecho (z negativo)
    box(inner, 0.9, 1.9, 0.05, cx0 - 2.6, floorY + 0.95, cz0 - 1.33, false);
    // Cristales frontales
    box(new THREE.MeshStandardMaterial({ color: '#1f2b2e', roughness: 0.12, metalness: 0.5, transparent: true, opacity: 0.7 }), 1.1, 0.9, 0.05, cx0 - 2.6, floorY + 1.5, cz0 + 1.35, false);
    // Colisiones de cabina
    for (const seg of [[cx0 - 2.6, cz0 + 1.35, 3.0, 0.2], [cx0 - 3.65, cz0 - 1.35, 0.9, 0.2], [cx0 - 1.55, cz0 - 1.35, 0.9, 0.2], [cx0 - 4.05, cz0, 0.2, 2.9], [cx0 - 1.15, cz0, 0.2, 2.9]]) {
      const p = W(seg[0], seg[1]);
      this.addColliderY(cell, p.x, p.z, rot % 2 ? seg[3] : seg[2], rot % 2 ? seg[2] : seg[3], floorY, floorY + cabH);
    }
    // Consola de mandos y asiento
    box(dark, 0.7, 0.9, 2.2, cx0 - 1.5, floorY + 0.45, cz0);
    box(mat('loco-seat', '#3a3f3b'), 0.7, 0.7, 0.8, cx0 - 3.2, floorY + 0.35, cz0 + 0.5);
    for (let i = 0; i < 3; i++) box(new THREE.MeshBasicMaterial({ color: ['#7dff9a', '#ff8d6b', '#ffd76b'][i] }), 0.09, 0.09, 0.05, cx0 - 1.15, floorY + 0.9, cz0 - 0.4 + i * 0.4, false);
    // Ruedas y bielas
    for (const wx of [cx0 - 3.2, cx0 + 1.4, cx0 + 3.4]) for (const wz of [-1.4, 1.4]) {
      const wh = this.mesh(g, CYL, dark, 0.7, 0.22, 0.7, wx, 0.7, cz0 + wz, false);
      wh.rotation.x = Math.PI / 2;
    }
    // Peldaños para entrar en la cabina
    for (let i = 0; i < 5; i++) {
      const top = 0.22 + i * 0.22;
      const sz = cz0 - 2.1 - i * 0.42;
      this.mesh(g, BOX, dark, 1.0, top, 0.42, cx0 - 2.6, top / 2, sz, false);
      const sp = W(cx0 - 2.6, sz);
      this.addPlatform(cell, sp.x, sp.z, rot % 2 ? 0.42 : 1.0, rot % 2 ? 1.0 : 0.42, top);
    }
    // Interactivos de la locomotora
    const horn = W(cx0 - 1.5, cz0);
    const full = { done: false };
    cell.interactables.push({
      kind: 'loco-horn', x: horn.x, z: horn.z, r: 2.4, cell, upper: true, y: 1.05,
      label: () => 'T · Accionar la bocina de la locomotora',
      act: () => { this.noise(horn.x, horn.z, 40); this.sfx('thud'); this.toast('La bocina ruge en toda la estación. Los infectados acuden al sonido.', 5200); }
    });
    const toolP = W(cx0 - 3.0, cz0 - 0.9);
    cell.interactables.push({
      kind: 'loco-tools', x: toolP.x, z: toolP.z, r: 2.3, cell, upper: true, y: 1.05,
      label: () => (full.done ? null : 'T · Revisar la caja de herramientas del maquinista'),
      act: () => {
        full.done = true;
        const inv = this.game.inventory;
        if (inv && inv.addItem) { inv.addItem('scrap', 3); inv.addItem('electronics', 1); }
        this.toast('Caja del maquinista: chatarra, cable y una linterna de repuesto.', 5000);
      }
    });
    const cp = W(cx0 + 1.0, cz0);
    this.addCollider(cell, cp.x, cp.z, rot % 2 ? 2.96 : 10.4, rot % 2 ? 10.4 : 2.96, 0.85);
  }

  _trainInterior(cell, g, W, rot, d, rng) {
    const cx0 = -2, cz0 = d / 2 + 5.6;
    const L = 13, Hw = 2.1, floorY = 0.98;
    const shell = mat('sta-train', '#5d6a63', { metalness: 0.55, roughness: 0.5 });
    const inner = mat('train-inner', '#8e9188', { roughness: 0.75 });
    const floorMat = mat('train-floor', '#454b48');
    const seatMat = mat('train-seat', '#41586a');
    const metal = mat('train-metal', '#9aa19c', { metalness: 0.7, roughness: 0.35 });
    const box = (mat_, sx, sy, sz, x, y, z, shadow = true) => this.mesh(g, BOX, mat_, sx, sy, sz, x, y, z, shadow);
    // Suelo caminable
    box(floorMat, L, 0.14, 2.6, cx0, floorY, cz0);
    const fp = W(cx0, cz0);
    this.addPlatform(cell, fp.x, fp.z, rot % 2 ? 2.6 : L, rot % 2 ? L : 2.6, floorY);
    // Techo y faldón inferior
    box(shell, L + 0.3, 0.2, 2.96, cx0, floorY + Hw, cz0);
    box(shell, L, 0.7, 2.8, cx0, 0.35, cz0);
    // Puertas en el lateral que da a la estación (z negativo)
    const doors = [-4.4, 2.6];
    const gapW = 1.3;
    const segments = [[-L / 2, doors[0] - gapW / 2], [doors[0] + gapW / 2, doors[1] - gapW / 2], [doors[1] + gapW / 2, L / 2]];
    for (const seg of segments) {
      const sx = seg[1] - seg[0];
      const mx = cx0 + (seg[0] + seg[1]) / 2;
      box(shell, sx, Hw, 0.14, mx, floorY + Hw / 2, cz0 - 1.42);
      box(inner, sx, Hw - 0.2, 0.05, mx, floorY + Hw / 2, cz0 - 1.33, false);
      const wp = W(mx, cz0 - 1.42);
      this.addColliderY(cell, wp.x, wp.z, rot % 2 ? 0.14 : sx, rot % 2 ? sx : 0.14, floorY, floorY + Hw);
    }
    // Lateral ciego y ventanas
    box(shell, L, Hw, 0.14, cx0, floorY + Hw / 2, cz0 + 1.42);
    box(inner, L, Hw - 0.2, 0.05, cx0, floorY + Hw / 2, cz0 + 1.33, false);
    const wp2 = W(cx0, cz0 + 1.42);
    this.addColliderY(cell, wp2.x, wp2.z, rot % 2 ? 0.14 : L, rot % 2 ? L : 0.14, floorY, floorY + Hw);
    for (let i = 0; i < 6; i++) {
      const wx = cx0 - L / 2 + 1.4 + i * 2.1;
      box(new THREE.MeshStandardMaterial({ color: '#223034', roughness: 0.12, metalness: 0.5, transparent: true, opacity: 0.75 }), 1.5, 0.95, 0.04, wx, floorY + 1.35, cz0 + 1.34, false);
      box(new THREE.MeshStandardMaterial({ color: '#1d272a', roughness: 0.12, metalness: 0.5, transparent: true, opacity: 0.6 }), 1.5, 0.95, 0.04, wx, floorY + 1.35, cz0 - 1.34, false);
    }
    // Cabina del conductor y testero
    box(inner, 0.16, Hw, 2.6, cx0 + L / 2 - 0.35, floorY + Hw / 2, cz0);
    const endp = W(cx0 + L / 2 - 0.35, cz0);
    this.addColliderY(cell, endp.x, endp.z, rot % 2 ? 2.6 : 0.16, rot % 2 ? 0.16 : 2.6, floorY, floorY + Hw);
    box(inner, 0.16, Hw, 2.6, cx0 - L / 2 + 0.1, floorY + Hw / 2, cz0);
    // Asientos enfrentados
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const lx = cx0 - 4.4 + i * 2.5, lz = cz0 + side * 0.95;
        box(seatMat, 1.7, 0.18, 0.62, lx, floorY + 0.5, lz);
        box(seatMat, 1.7, 0.7, 0.14, lx, floorY + 0.85, lz + side * 0.28);
        box(metal, 0.1, 0.45, 0.1, lx, floorY + 0.24, lz, false);
      }
    }
    // Pasillo: barra superior y luces
    for (const lx of [cx0 - 4.5, cx0, cx0 + 4.5]) {
      box(metal, 0.06, Hw - 0.2, 0.06, lx, floorY + Hw / 2, cz0 - 0.1, false);
    }
    for (let i = 0; i < 3; i++) {
      const lamp = this.mesh(g, BOX, new THREE.MeshBasicMaterial({ color: '#e9f2d8' }), 1.1, 0.08, 0.22, cx0 - 3.4 + i * 3.4, floorY + Hw - 0.15, cz0, false);
    }
    // Equipaje en el portaequipajes
    for (let i = 0; i < 4; i++) {
      const lx = cx0 - 4.2 + i * 2.7;
      box(mat('train-bag', ['#6d4b34', '#3f4d55', '#6a6350'][i % 3]), 0.9, 0.4, 0.55, lx, floorY + Hw - 0.45, cz0 + 0.95, false);
    }
    // Manchas y papeles
    for (let i = 0; i < 3; i++) {
      const br = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ color: '#4a1410', transparent: true, opacity: 0.5 }));
      br.scale.set(0.6 + rng() * 1.1, 0.6 + rng(), 1);
      br.rotation.x = -Math.PI / 2; br.rotation.z = rng() * 6.28;
      br.position.set(cx0 + (rng() - 0.5) * (L - 3), floorY + 0.08, cz0 + (rng() - 0.5) * 1.8);
      g.add(br);
    }
    // Peldaños de acceso desde el andén
    for (let i = 0; i < 4; i++) {
      const top = 0.2 + i * 0.2;
      const sz = cz0 - 2.2 - i * 0.45;
      this.mesh(g, BOX, metal, 1.5, top, 0.45, cx0 + doors[0], top / 2, sz, false);
      const sp = W(cx0 + doors[0], sz);
      this.addPlatform(cell, sp.x, sp.z, rot % 2 ? 0.45 : 1.5, rot % 2 ? 1.5 : 0.45, top);
    }
    // Interactivos del interior
    const spots = [
      { key: 'case', lx: cx0 - 4.2, lz: cz0 + 0.9, label: 'T · Abrir maleta del portaequipajes', msg: 'La maleta contiene ropa seca y una radio de pilas.' },
      { key: 'aid', lx: cx0 + 3.9, lz: cz0 - 0.9, label: 'T · Revisar el botiquín del vagón', msg: 'Botiquín de a bordo: vendas y antiséptico.' },
      { key: 'log', lx: cx0 - 0.4, lz: cz0 + 1.0, label: 'T · Leer el diario abandonado', msg: '"El tren no se detuvo en la siguiente estación. Nadie bajó."', narrative: true }
    ];
    for (const spot of spots) {
      const sp = W(spot.lx, spot.lz);
      const state = { done: false };
      cell.interactables.push({
        kind: 'train-' + spot.key, x: sp.x, z: sp.z, r: 2.4, cell,
        label: () => (state.done ? null : spot.label),
        act: () => {
          state.done = true;
          if (!spot.narrative) {
            const inv = this.game.inventory;
            if (spot.key === 'case' && inv && inv.addItem) inv.addItem('cloth', 4);
            if (spot.key === 'aid' && inv && inv.addItem) inv.addItem('bandage', 3);
          }
          this.toast(spot.msg, 5200);
        }
      });
    }
    // Colisión del vagón a nivel de calle
    const cp = W(cx0, cz0);
    this.addCollider(cell, cp.x, cp.z, rot % 2 ? 2.96 : L + 0.3, rot % 2 ? L + 0.3 : 2.96, 0.7);
  }

  _hospitalExtras(cell, house, rng, W) {
    const { g, w, d } = house;
    const cross = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ color: '#b3261e' }));
    cross.scale.set(1.4, 0.4, 1); cross.position.set(0, 3.7, d / 2 + 0.3); g.add(cross);
    const cross2 = cross.clone(); cross2.scale.set(0.4, 1.4, 1); g.add(cross2);
    for (let i = 0; i < 3; i++) {
      const lx = -w / 2 + 2 + i * 3.2, lz = -d / 2 + 2.2;
      this.mesh(g, BOX, mat('gurney', '#d3d5cf'), 0.9, 0.35, 2.0, lx, 0.8, lz);
      this.mesh(g, BOX, mat('gurneyleg', '#7c7f7a'), 0.8, 0.5, 1.9, lx, 0.35, lz, false);
      const p = W(lx, lz);
      this.addCollider(cell, p.x, p.z, house.rot % 2 ? 2.0 : 0.9, house.rot % 2 ? 0.9 : 2.0, 1.2);
      if (i === 1) {
        this.mesh(g, CYL, mat('iv', '#9ba09a'), 0.03, 1.8, 0.03, lx + 0.8, 0.9, lz, false);
        this.mesh(g, BOX, new THREE.MeshStandardMaterial({ color: '#cfe0d8', transparent: true, opacity: 0.6 }), 0.14, 0.24, 0.05, lx + 0.8, 1.75, lz, false);
      }
    }
    const kp = W(w / 2 - 1.2, -d / 2 + 1.0);
    this.mesh(g, BOX, mat('medcab', '#d6d9d3'), 1.0, 1.8, 0.5, w / 2 - 1.2, 0.9, -d / 2 + 1.0);
    this.addCollider(cell, kp.x, kp.z, 1.0, 0.5, 2);
    const item = { looted: false };
    cell.interactables.push({
      kind: 'medkit', x: kp.x, z: kp.z, r: 2.2, cell, house,
      label: () => (item.looted ? null : 'T · Revisar botiquín'),
      act: () => {
        item.looted = true;
        const m = this.game.depth2 && this.game.depth2.medical;
        if (m) { m.bandages += 2; m.antibiotics = (m.antibiotics || 0) + 1; }
        this.toast('Botiquín: vendajes y un blíster de antibióticos. Huele a desinfectante.');
      }
    });
    house.smell = 'desinfectante';
  }

  _schoolBoard(cell, house, rng, W) {
    const { g, w, d } = house;
    const msg = BOARD_MESSAGES[Math.floor(rng() * BOARD_MESSAGES.length)];
    const lines = wrapLines(msg, 20);
    const board = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTexture('board-' + msg, lines, 384, 192, '#1f2a24', '#e8e8dc', '24px monospace'), roughness: 0.9 }));
    board.scale.set(4.2, 1.8, 1); board.position.set(0, 1.7, -d / 2 + 0.22);
    g.add(board);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      const lx = -w / 2 + 2.4 + c * 3.2, lz = -1 + r * 2.4;
      this.mesh(g, BOX, mat('desk', '#6c5a40'), 1.0, 0.7, 0.6, lx, 0.35, lz);
      const p = W(lx, lz);
      this.addCollider(cell, p.x, p.z, house.rot % 2 ? 0.6 : 1.0, house.rot % 2 ? 1.0 : 0.6, 1);
    }
    const bp = W(0, -d / 2 + 1.2);
    cell.interactables.push({
      kind: 'board', x: bp.x, z: bp.z, r: 3.2, cell, house,
      label: () => 'T · Leer pizarrón',
      act: () => this.toast('Pizarrón: "' + msg + '"', 6500)
    });
  }

  // ------------------------------------------------------------ acciones
  _doorLabel(house, door) {
    if (door.state === 'open') return 'T · Cerrar puerta';
    if (door.state === 'closed') return door.creak ? 'T · Abrir puerta (chirría)' : 'T · Abrir puerta';
    if (door.state === 'locked') return 'Mantén T · Forzar cerradura (ruido)';
    if (door.state === 'barricaded') return this._inside(house) ? 'T · Quitar muebles y abrir' : 'Atrancada con muebles: solo abre desde dentro';
    return null;
  }

  _inside(house) {
    const p = this.game.player.position;
    const l = house.tolocal(p.x, p.z);
    return Math.abs(l.lx) < house.w / 2 - 0.3 && Math.abs(l.lz) < house.d / 2 - 0.3;
  }

  _doorAct(house, door) {
    const crouched = this.game.player.crouching;
    if (door.state === 'closed') this._openDoor(house, door, crouched);
    else if (door.state === 'open') this._closeDoor(house, door);
    else if (door.state === 'barricaded') {
      if (this._inside(house)) { this.sfx('thud'); this.noise(door.x, door.z, 10, 1); this._openDoor(house, door, false, true); }
      else this.toast('La puerta está atrancada con muebles por dentro. Prueba por una ventana.');
    }
  }

  _openDoor(house, door, quiet, forced = false) {
    door.state = 'open';
    door.target = Math.PI / 2;
    this.removeCollider(door.cell || house.cell, door.collider);
    door.collider = null;
    if (door.creak && !forced) {
      this.sfx('creak');
      this.noise(door.x, door.z, quiet ? 6 : 17, 1);
      if (!quiet) this.toast('La puerta chirría.', 1800);
    }
  }

  _closeDoor(house, door) {
    const p = this.game.player.position;
    if (Math.hypot(p.x - door.x, p.z - door.z) < 1.1) { this.toast('Estás en el paso de la puerta.', 1500); return; }
    door.state = 'closed';
    door.target = 0;
    const rot = house.rot;
    door.collider = this.addCollider(house.cell, door.x, door.z, rot % 2 ? 0.4 : 1.7, rot % 2 ? 1.7 : 0.4);
    this.noise(door.x, door.z, 6, 1);
  }

  _forceDoor(house, door) {
    door.state = 'open';
    door.target = Math.PI / 2;
    this.removeCollider(house.cell, door.collider);
    door.collider = null;
    this.sfx('crash');
    this.noise(door.x, door.z, 30, 2);
    this.toast('Cerradura rota.', 1800);
    this._triggerAlarm(house);
  }


  breakWindowsNear(px, pz, radius = 30) {
    let brokenCount = 0;
    for (const cell of this.cells.values()) {
      for (const h of cell.houses) {
        for (const wnd of h.windows) {
          if (!wnd.broken) {
            const d = Math.hypot(wnd.x - px, wnd.z - pz);
            if (d < radius && Math.random() < 0.65) {
              this._breakWindow(h, wnd);
              brokenCount++;
              if (brokenCount >= 4) return;
            }
          }
        }
      }
    }
  }

  _breakWindow(house, wnd) {
    if (wnd.broken) return;
    wnd.broken = true;
    house.g.remove(wnd.glass);
    this.removeCollider(house.cell, wnd.collider);
    wnd.collider = null;
    this.sfx('glass');
    this.noise(wnd.x, wnd.z, 26, 2);
    for (let i = 0; i < 7; i++) {
      const sh = this.mesh(house.g, BOX, new THREE.MeshStandardMaterial({ color: '#b8d6df', roughness: 0.1, transparent: true, opacity: 0.6 }), 0.1, 0.02, 0.07, wnd.side * (house.w / 2 - 0.2 - Math.random() * 0.4), 0.04, wnd.wz + (Math.random() - 0.5) * 1.5, false);
      sh.rotation.y = Math.random() * 3;
    }
    this._triggerAlarm(house);
    if (Math.random() < 0.35) {
      const m = this.game.depth2 && this.game.depth2.medical;
      if (m) m.bleeding = Math.min(100, m.bleeding + 22);
      this.game.player.damage(4);
      this.toast('Te cortaste con el vidrio.');
    } else this.toast('Ventana rota. Puedes pasar.', 2200);
  }

  _triggerAlarm(house) {
    if (!house.alarm || house.alarmLeft > 0) return;
    house.alarmLeft = 16;
    house.alarmTimer = 0;
    this.toast('¡Una alarma se activa en la casa!', 3500);
  }

  _fridge(house) {
    house.fridge.looted = true;
    const b = this.game.depth && this.game.depth.body;
    const d4 = this.game.depth4 && this.game.depth4.base;
    if (house.rotten) {
      if (b) b.nausea = Math.min(100, b.nausea + 35);
      this.toast('La comida está podrida. Te da náuseas.');
    } else {
      if (d4) d4.food += 4;
      this.toast('Encuentras algo de comida en buen estado (+4 comida).');
    }
  }

  _openSafe(house) {
    const s = house.safe;
    if (!s || s.open) return;
    if (s.tries >= 4) { this.toast('El mecanismo se trabó.'); return; }
    this._askCode((answer) => {
      if (answer === null) return;
      if (answer.replace(/\D/g, '') === s.code) {
        s.open = true;
        const wp = this.game.weapons;
        if (wp && wp.addReserve) { wp.addReserve('ammo_pistol', 24); wp.addReserve('ammo_rifle', 12); }
        const d4 = this.game.depth4 && this.game.depth4.base;
        if (d4) d4.materials += 15;
        this.sfx('thud');
        this.toast('Caja fuerte abierta: munición y materiales.', 4500);
      } else {
        s.tries++;
        this.toast('Combinación incorrecta (' + s.tries + '/4).');
      }
    });
  }

  // Teclado numérico táctil para cajas fuertes, compatible con Android/WebView
  _askCode(callback) {
    const overlay = document.getElementById('modal-vault');
    const display = document.getElementById('vault-display');
    if (!overlay || !display) { callback(window.prompt('Combinación de 3 dígitos:')); return; }
    let code = '';
    let done = false;
    const render = () => {
      display.textContent = (code.padEnd(3, '_')).split('').join(' ');
    };
    const close = (value) => {
      if (done) return;
      done = true;
      overlay.hidden = true;
      document.removeEventListener('keydown', onKey);
      callback(value);
    };
    const submit = () => close(code || '');
    const onKey = (ev) => {
      if (!overlay.hidden) {
        if (/^[0-9]$/.test(ev.key) && code.length < 3) { code += ev.key; render(); }
        else if (ev.key === 'Backspace') { code = code.slice(0, -1); render(); }
        else if (ev.key === 'Enter') { submit(); }
        else if (ev.key === 'Escape') { close(null); }
      }
    };
    overlay.querySelectorAll('#vault-keys button').forEach((btn) => {
      btn.onclick = () => {
        const k = btn.dataset.k;
        if (k === 'clear') { code = ''; render(); }
        else if (k === 'close') { close(null); }
        else if (code.length < 3) { code += k; render(); }
      };
    });
    document.getElementById('vault-submit').onclick = submit;
    document.addEventListener('keydown', onKey);
    render();
    overlay.hidden = false;
  }

  _hide(spot) {
    if (this.hidden) { this._unhide(false); return; }
    const p = this.game.player;
    this.hidden = { ...spot, back: p.position.clone(), timer: 0 };
    p.position.set(spot.vx, 0, spot.vz);
    p.group.position.copy(p.position);
    p.group.visible = false;
    document.body.classList.add('dh-hidden');
    this.noise(spot.vx, spot.vz, 6, 1);
    this.toast('Estás ' + spot.name + '. Pulsa T para salir.', 2600);
  }

  _unhide(silent) {
    const h = this.hidden;
    if (!h) return;
    this.hidden = null;
    const p = this.game.player;
    p.group.visible = true;
    document.body.classList.remove('dh-hidden');
    const orig = p.canMoveTo;
    const candidates = [h.back, new THREE.Vector3(h.vx + 1.6, 0, h.vz), new THREE.Vector3(h.vx - 1.6, 0, h.vz), new THREE.Vector3(h.vx, 0, h.vz + 1.6), new THREE.Vector3(h.vx, 0, h.vz - 1.6)];
    for (const c of candidates) {
      if (p.canMoveTo(c.x, c.z)) { p.position.copy(c); break; }
    }
    p.group.position.copy(p.position);
    if (!silent) this.noise(p.position.x, p.position.z, 5, 1);
  }

  _hiddenUpdate(dt) {
    const h = this.hidden;
    if (!h) return;
    const list = this.game.zombies && this.game.zombies.zombies;
    if (!list) return;
    let near = false;
    for (const z of list) {
      if (z.state === 'dead' || !z.model) continue;
      if (Math.hypot(z.model.position.x - h.vx, z.model.position.z - h.vz) < h.exposure + 1) { near = true; break; }
    }
    if (near && Math.random() < h.risk * dt) {
      this._unhide(true);
      this.noise(h.vx, h.vz, 20, 2);
      this.toast('¡Te encontraron!', 2000);
    }
  }

  // ------------------------------------------------------------ interacción
  _press() {
    if (this.game.state !== 'playing') return;
    if (this.hidden) { this._unhide(false); return; }
    const it = this.current;
    if (!it) return;
    if (it.hold && it.hold()) { this.holdKey = true; this.holdTarget = it; this.holdProgress = 0; return; }
    if (it.label() === null) return;
    it.act();
  }

  _release() {
    this.holdKey = false;
    this.holdTarget = null;
    this.holdProgress = 0;
    if (this.promptBar) this.promptBar.style.width = '0%';
  }

  _prompt(dt) {
    const p = this.game.player.position;
    let best = null, bestD = 1e9;
    if (!this.hidden && this.game.state === 'playing') {
      for (const it of this.interactables) {
        if (it.y !== undefined && Math.abs(it.y - p.y) > 1.8) continue;
        const d = Math.hypot(it.x - p.x, it.z - p.z);
        if (d < it.r && d < bestD && it.label() !== null) { best = it; bestD = d; }
      }
    } else if (this.hidden) {
      best = { label: () => 'T · Salir del escondite' };
    }
    this.current = best;
    if (this.holdKey && this.holdTarget) {
      if (best !== this.holdTarget || !best.hold || !best.hold()) this._release();
      else {
        this.holdProgress += dt;
        this._holdTick = (this._holdTick || 0) - dt;
        if (this._holdTick <= 0) { this._holdTick = 0.7; this.sfx('thud'); this.noise(best.x, best.z, 20, 1); }
        if (this.holdProgress >= 2.3) { const t = this.holdTarget; this._release(); this._forceDoor(t.house, t.door); }
      }
    }
    if (best) {
      this.promptEl.classList.add('on');
      this.promptText.textContent = best.label();
      this.promptBar.style.width = this.holdKey ? Math.min(100, (this.holdProgress / 2.3) * 100) + '%' : '0%';
    } else this.promptEl.classList.remove('on');
  }

  // ------------------------------------------------------------ parques, tumbas, granja, gasolinera, bosque, túnel
  _park(cell, rng, rx, rz) {
    const n = 1 + Math.floor(rng() * 2);
    for (let i = 0; i < n; i++) {
      const x = rx(), z = rz();
      if (!this.offRoad(x, z, 3) || !this.free(x, z, 4.4, 2.6, 1)) continue;
      const g = new THREE.Group();
      const rust = mat('rust', '#6e4a2c');
      this.mesh(g, BOX, rust, 0.15, 2.4, 0.15, -1.9, 1.2, 0);
      this.mesh(g, BOX, rust, 0.15, 2.4, 0.15, 1.9, 1.2, 0);
      this.mesh(g, BOX, rust, 4.0, 0.14, 0.14, 0, 2.4, 0);
      const swings = [];
      for (const sx of [-0.7, 0.7]) {
        const pivot = new THREE.Group();
        pivot.position.set(sx, 2.4, 0);
        this.mesh(pivot, BOX, mat('chain', '#3a3836'), 0.05, 1.7, 0.05, 0, -0.85, 0, false);
        this.mesh(pivot, BOX, mat('seat', '#2f3b34'), 0.5, 0.08, 0.3, 0, -1.7, 0, false);
        g.add(pivot);
        swings.push({ pivot, phase: rng() * 6 });
      }
      g.position.set(x, activeMap() === 'costa-ceniza' ? terrainH(x, z) : 0, z);
      g.rotation.y = rng() < 0.5 ? 0 : Math.PI / 2;
      cell.group.add(g);
      this.addCollider(cell, x, z, g.rotation.y ? 0.6 : 4.2, g.rotation.y ? 4.2 : 0.6, 2.4);
      cell.updaters.push((dt) => {
        const wind = this.game.depth3 ? this.game.depth3.wind : 5;
        const amp = Math.min(0.55, 0.06 + wind * 0.012);
        for (const s of swings) s.pivot.rotation.x = Math.sin(this.time * 1.3 + s.phase) * amp;
      });
    }
  }

  _cemetery(cell, rng, rx, rz) {
    const x0 = rx(), z0 = rz();
    if (!this.offRoad(x0, z0, 6)) return;
    const g = new THREE.Group();
    g.position.set(x0, 0, z0);
    cell.group.add(g);
    let placed = 0;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const lx = c * 2.6 - 4, lz = r * 3 - 3;
      if (!this.free(x0 + lx, z0 + lz, 1.2, 2, 0.2)) continue;
      const dug = rng() < 0.25;
      this.mesh(g, BOX, mat('mound', dug ? '#1d1712' : '#3a2f22'), 0.9, dug ? 0.05 : 0.22, 1.9, lx, dug ? 0.02 : 0.11, lz, false);
      const stone = this.mesh(g, BOX, mat('stone', '#7b7d78'), 0.7, 0.9, 0.14, lx, 0.5, lz - 1.1);
      stone.rotation.z = (rng() - 0.5) * 0.25;
      if (rng() < 0.4) { this.mesh(g, BOX, mat('wood', '#5a4630'), 0.1, 1.2, 0.1, lx, 0.6, lz + 0.5); this.mesh(g, BOX, mat('wood', '#5a4630'), 0.6, 0.1, 0.1, lx, 0.95, lz + 0.5); }
      for (let f = 0; f < 3; f++) this.mesh(g, BOX, mat('wilted', '#5e4b33'), 0.07, 0.18, 0.07, lx - 0.3 + f * 0.3, 0.12, lz - 0.9, false);
      this.addCollider(cell, x0 + lx, z0 + lz - 1.1, 0.8, 0.3, 1);
      placed++;
    }
  }

  _farm(cell, rng, rx, rz) {
    const x = rx(), z = rz();
    if (!this.offRoad(x, z, 8)) return;
    const kinds = ['chicken', 'chicken', 'chicken', 'cow', 'cow'];
    for (let i = 0; i < 4; i++) {
      const kind = kinds[Math.floor(rng() * kinds.length)];
      const g = new THREE.Group();
      if (kind === 'cow') {
        this.mesh(g, BOX, mat('cow', '#d4d0c4'), 0.8, 0.8, 1.7, 0, 0.9, 0);
        this.mesh(g, BOX, mat('cowspot', '#2b2724'), 0.82, 0.4, 0.6, 0, 1.0, 0.2, false);
        this.mesh(g, BOX, mat('cow', '#d4d0c4'), 0.45, 0.45, 0.6, 0, 1.15, 1.05);
        for (const lx of [-0.3, 0.3]) for (const lz of [-0.6, 0.6]) this.mesh(g, BOX, mat('cowleg', '#c0bcae'), 0.14, 0.55, 0.14, lx, 0.28, lz, false);
      } else {
        this.mesh(g, BOX, mat('hen', '#a2713f'), 0.28, 0.28, 0.4, 0, 0.3, 0);
        this.mesh(g, BOX, mat('hen', '#a2713f'), 0.14, 0.18, 0.14, 0, 0.5, 0.22);
        this.mesh(g, BOX, mat('henleg', '#b8923d'), 0.04, 0.16, 0.04, 0, 0.08, 0, false);
      }
      const ax = x + (rng() - 0.5) * 8, az = z + (rng() - 0.5) * 8;
      g.position.set(ax, 0, az);
      cell.group.add(g);
      cell.animals.push({ g, kind, x: ax, z: az, tx: ax, tz: az, speed: kind === 'cow' ? 2.2 : 3.2, wait: rng() * 3 });
    }
    for (let i = 0; i < 5; i++) {
      const fx = x - 5 + i * 2.5;
      this.mesh(cell.group, BOX, mat('fence', '#5a4a34'), 0.12, 1.0, 0.12, fx, 0.5, z - 6);
      if (i < 4) this.mesh(cell.group, BOX, mat('fence', '#5a4a34'), 2.5, 0.1, 0.06, fx + 1.25, 0.8, z - 6, false);
    }
  }

  _gas(cell, rng, rx, rz) {
    const x = rx(), z = rz();
    if (!this.offRoad(x, z, 6) || !this.free(x, z, 11, 8, 1.5)) return;
    const g = new THREE.Group();
    g.position.set(x, activeMap() === 'costa-ceniza' ? terrainH(x, z) : 0, z);
    cell.group.add(g);
    this.mesh(g, BOX, mat('canopy', '#6f2c25'), 10, 0.4, 6, 0, 4.4, 0);
    for (const sx of [-4.2, 4.2]) for (const sz of [-2.4, 2.4]) this.mesh(g, BOX, mat('post', '#8d8c85'), 0.3, 4.2, 0.3, sx, 2.1, sz);
    for (const sx of [-2, 2]) {
      this.mesh(g, BOX, mat('pump', '#c9c7bd'), 0.8, 1.5, 0.5, sx, 0.75, 0);
      this.mesh(g, BOX, new THREE.MeshBasicMaterial({ color: '#8fe0a8' }), 0.4, 0.2, 0.02, sx, 1.2, 0.27, false);
      const wp = { x: x + sx, z };
      const state = { done: false };
      cell.interactables.push({
        kind: 'pump', x: wp.x, z: wp.z, r: 2.4, cell,
        label: () => (state.done ? null : 'T · Sifonar combustible'),
        act: () => {
          state.done = true;
          const d4 = this.game.depth4 && this.game.depth4.base;
          if (d4) d4.fuel += 4;
          if (Math.random() < 0.6) { this.badFuel += 4; this.toast('Obtienes 4 de combustible, pero huele a agua y óxido: está contaminado.'); }
          else this.toast('Obtienes 4 de combustible en buen estado.');
        }
      });
    }
    this.addCollider(cell, x, z, 10, 6, 5);
  }

  _forest(cell, rng, rx, rz) {
    const n = 4 + Math.floor(rng() * 5);
    for (let i = 0; i < n; i++) {
      const x = rx(), z = rz();
      if (!this.offRoad(x, z, 1) || !this.free(x, z, 2.6, 0.6, 0.2)) continue;
      const g = new THREE.Group();
      const m = this.mesh(g, BOX, mat('root', '#3a2c1f'), 2.4, 0.22, 0.35, 0, 0.1, 0);
      m.rotation.set(0, rng() * 3, (rng() - 0.5) * 0.3);
      const m2 = this.mesh(g, BOX, mat('root', '#3a2c1f'), 1.4, 0.18, 0.3, 0.2, 0.08, 0.2);
      m2.rotation.y = rng() * 3;
      g.position.set(x, activeMap() === 'costa-ceniza' ? terrainH(x, z) : 0, z);
      cell.group.add(g);
      cell.roots.push({ x, z });
    }
  }

  _tunnel(cell, rng, rx, rz) {
    const x = rx(), z = rz();
    const alongX = rng() < 0.5;
    const L = 22, Wd = 6.4;
    const sx = alongX ? L : Wd, sz = alongX ? Wd : L;
    if (!this.offRoad(x, z, 12) || !this.free(x, z, sx, sz, 1.5)) return;
    const g = new THREE.Group();
    g.position.set(x, activeMap() === 'costa-ceniza' ? terrainH(x, z) : 0, z);
    cell.group.add(g);
    const rock = mat('tunnel', '#3b3a36');
    if (alongX) {
      this.mesh(g, BOX, rock, L, 4.2, 0.9, 0, 2.1, -Wd / 2);
      this.mesh(g, BOX, rock, L, 4.2, 0.9, 0, 2.1, Wd / 2);
      this.mesh(g, BOX, rock, L + 1, 1.2, Wd + 1.8, 0, 4.8, 0);
      this.addCollider(cell, x, z - Wd / 2, L, 0.9, 5);
      this.addCollider(cell, x, z + Wd / 2, L, 0.9, 5);
    } else {
      this.mesh(g, BOX, rock, 0.9, 4.2, L, -Wd / 2, 2.1, 0);
      this.mesh(g, BOX, rock, 0.9, 4.2, L, Wd / 2, 2.1, 0);
      this.mesh(g, BOX, rock, Wd + 1.8, 1.2, L + 1, 0, 4.8, 0);
      this.addCollider(cell, x - Wd / 2, z, 0.9, L, 5);
      this.addCollider(cell, x + Wd / 2, z, 0.9, L, 5);
    }
    cell.tunnel = { x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2 };
  }

  // ------------------------------------------------------------ bucle por celda
  _cellsUpdate(dt) {
    const p = this.game.player.position;
    const zl = this.game.zombies && this.game.zombies.zombies;
    this.trashCooldown -= dt;
    this.tripCooldown -= dt;
    const moving = this.speed > 1.2 && !this.hidden;
    const crouched = this.game.player.crouching;
    for (const cell of this.cells.values()) {
      for (const u of cell.updaters) u(dt);
      if (Math.abs(cell.cx * CELL + CELL / 2 - p.x) > 60 || Math.abs(cell.cz * CELL + CELL / 2 - p.z) > 60) continue;
      if (moving && this.trashCooldown <= 0) {
        for (const t of cell.trash) {
          if (Math.hypot(t.x - p.x, t.z - p.z) < 1.5) {
            this.trashCooldown = 0.9;
            this.sfx('rustle');
            this.noise(p.x, p.z, crouched ? 5 : 13, 1);
            break;
          }
        }
      }
      if (moving && this.speed > 5 && this.tripCooldown <= 0) {
        for (const r of cell.roots) {
          if (Math.hypot(r.x - p.x, r.z - p.z) < 1.1) {
            this.tripCooldown = 3;
            this.stumble = 0.5;
            this.game.player.damage(2);
            this.sfx('thud');
            this.noise(p.x, p.z, 12, 1);
            this.toast('Tropiezas con una raíz.', 1500);
            break;
          }
        }
      }
      for (const s of cell.sparks) {
        s.timer -= dt;
        s.cooldown -= dt;
        if (s.live && s.timer <= 0) {
          s.timer = 0.4 + Math.random() * 2.4;
          s.mesh.visible = true;
          setTimeout(() => { s.mesh.visible = false; }, 90);
          if (Math.hypot(s.x - p.x, s.z - p.z) < 18) this.sfx('zap');
        }
        if (s.live && s.cooldown <= 0 && Math.hypot(s.x - p.x, s.z - p.z) < 1.6) {
          s.cooldown = 1.3;
          this.game.player.damage(7);
          this.sfx('zap');
          this.noise(s.x, s.z, 14, 1);
          this.toast('El cable chispea y te da una descarga.', 1800);
        }
      }
      for (const a of cell.animals) this._animal(a, dt, p, zl);
      for (const h of cell.houses) this._doorAnim(h, dt);
    }
  }

  _animal(a, dt, p, zl) {
    let flee = null;
    if (Math.hypot(a.x - p.x, a.z - p.z) < 7) flee = { x: p.x, z: p.z };
    if (!flee && zl) {
      for (const z of zl) {
        if (z.state === 'dead' || !z.model) continue;
        if (Math.hypot(a.x - z.model.position.x, a.z - z.model.position.z) < 8) { flee = { x: z.model.position.x, z: z.model.position.z }; break; }
      }
    }
    let speed = a.speed * 0.4;
    if (flee) {
      const dx = a.x - flee.x, dz = a.z - flee.z, l = Math.hypot(dx, dz) || 1;
      a.tx = a.x + dx / l * 6; a.tz = a.z + dz / l * 6;
      speed = a.speed * 1.7;
      a.wait = 0;
    } else {
      a.wait -= dt;
      if (a.wait <= 0 && Math.hypot(a.tx - a.x, a.tz - a.z) < 0.6) {
        a.wait = 1 + Math.random() * 4;
        a.tx = a.x + (Math.random() - 0.5) * 6; a.tz = a.z + (Math.random() - 0.5) * 6;
      }
    }
    if (a.wait > 0 && !flee) return;
    const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
    if (d < 0.2) return;
    const nx = a.x + dx / d * speed * dt, nz = a.z + dz / d * speed * dt;
    if (!this.free(nx, nz, 0.5, 0.5, 0)) { a.tx = a.x; a.tz = a.z; return; }
    a.x = nx; a.z = nz;
    a.g.position.set(a.x, 0, a.z);
    a.g.rotation.y = Math.atan2(dx, dz);
  }

  _doorAnim(house, dt) {
    const d = house.door;
    if (!d) return;
    const speed = 3.2;
    if (Math.abs(d.angle - d.target) > 0.001) {
      d.angle += Math.sign(d.target - d.angle) * Math.min(Math.abs(d.target - d.angle), speed * dt);
      d.pivot.rotation.y = -d.angle;
    }
  }

  _stumbleUpdate(dt) { if (this.stumble > 0) this.stumble -= dt; }

  // Garantiza los campos que usan la interacción y las actualizaciones de la casa
  // (tolocal, curtains, fires). Algunas casas (hospital, centro comercial, fábrica,
  // estación) se creaban sin ellos y el juego fallaba al entrar o al actualizarlas.
  _ensureHouse(h) {
    if (typeof h.tolocal !== 'function') {
      const th = (h.rot || 0) * Math.PI / 2;
      const c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th));
      h.tolocal = (x, z) => ({ lx: (x - h.cx) * c - (z - h.cz) * s, lz: (x - h.cx) * s + (z - h.cz) * c });
    }
    h.curtains = h.curtains || [];
    h.fires = h.fires || [];
    return h;
  }

  // ------------------------------------------------------------ casas: estado interior
  _houseUpdate(dt) {
    const p = this.game.player.position;
    const zl = this.game.zombies && this.game.zombies.zombies;
    let inside = null;
    for (const cell of this.cells.values()) {
      for (const h of cell.houses) {
        if (Math.abs(h.cx - p.x) > 40 || Math.abs(h.cz - p.z) > 40) continue;
        if (!this.hidden && this._inside(h)) inside = h;
        if (h.alarmLeft > 0) {
          h.alarmLeft -= dt;
          h.alarmTimer -= dt;
          if (h.alarmTimer <= 0) { h.alarmTimer = 2.4; this.sfx('alarm'); this.noise(h.cx, h.cz, 70, 2); }
        }
        let nearest = 99;
        if (zl) for (const z of zl) {
          if (z.state === 'dead' || !z.model) continue;
          const dd = Math.hypot(z.model.position.x - h.cx, z.model.position.z - h.cz);
          if (dd < nearest) nearest = dd;
        }
        const sway = nearest < 12 ? 0.22 : 0.02 + (this.game.depth3 ? this.game.depth3.wind * 0.002 : 0);
        for (const c of h.curtains) c.mesh.position.x = c.base + c.side * -Math.sin(this.time * 3 + c.side) * sway * 0.4;
        const dp = Math.hypot(h.cx - p.x, h.cz - p.z);
        if (h.rotten && dp < 9 && !h.smellWarned) { h.smellWarned = true; this.toast('Un olor a podrido sale de esta casa.', 3000); }
        if (h.rotten && dp < 3.5) { const b = this.game.depth && this.game.depth.body; if (b) b.nausea = Math.min(100, b.nausea + dt * 3); }
        this._fires(h, dt, p);
      }
    }
    if (inside !== this.insideHouse) {
      this.insideHouse = inside;
      this.insideTimer = 0;
      if (inside) {
        if (inside.smell && !inside.smellShown) { inside.smellShown = true; this.toast('Huele a ' + inside.smell + '.', 2500); }
        if (inside.kind === 'house' && !inside.fireChecked) {
          inside.fireChecked = true;
          if (Math.random() < 0.07) this._ignite(inside, inside.cx, inside.cz);
        }
      }
    }
    if (inside) {
      this.insideTimer += dt;
      if (inside.damaged && !inside.collapsed && this.insideTimer > 2.6) this._collapse(inside);
    }
  }

  _collapse(house) {
    house.collapsed = true;
    this.sfx('crash');
    this.noise(house.cx, house.cz, 45, 2);
    house.roof.position.y = 2.2;
    house.roof.rotation.z = 0.22;
    house.roof.rotation.x = -0.12;
    const rub = this.mesh(house.g, BOX, mat('rubble', '#4a463e'), 2.0, 0.9, 2.0, 0, 0.45, 0);
    rub.rotation.y = 0.4;
    this.addCollider(house.cell, house.cx, house.cz, 2.2, 2.2, 2);
    this.game.player.damage(18);
    this.toast('¡El techo se derrumba!', 2500);
    const p = this.game.player.position;
    this.game.shakeTime = 0.7;
  }

  _fireTexture() {
    if (!TEXTURES.fire) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 96;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(32, 70, 4, 32, 60, 44);
      grad.addColorStop(0, 'rgba(255,240,170,1)'); grad.addColorStop(0.4, 'rgba(255,140,40,0.9)'); grad.addColorStop(1, 'rgba(120,20,0,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 64, 96);
      TEXTURES.fire = new THREE.CanvasTexture(c);
    }
    return TEXTURES.fire;
  }

  _ignite(house, x, z) {
    if (house.fires.length >= 8) return;
    const m = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: this._fireTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.scale.set(1.3, 1.9, 1);
    m.position.set(x, 1.0, z);
    this.root.add(m);
    house.fires.push({ x, z, mesh: m, age: 0, spreadTimer: 4 + Math.random() * 3, hurt: 0 });
    if (house.fires.length === 1) { this.toast('¡Incendio en la casa!', 2500); this.noise(x, z, 20, 1); }
  }

  _fires(house, dt, p) {
    for (let i = house.fires.length - 1; i >= 0; i--) {
      const f = house.fires[i];
      f.age += dt;
      f.hurt -= dt;
      const flick = 1 + Math.sin(this.time * 14 + i) * 0.12 + Math.random() * 0.08;
      f.mesh.scale.set(1.3 * flick, 1.9 * flick, 1);
      f.mesh.rotation.y = this.game.camera ? Math.atan2(this.game.camera.position.x - f.x, this.game.camera.position.z - f.z) : 0;
      if (f.hurt <= 0 && Math.hypot(f.x - p.x, f.z - p.z) < 1.6 && !this.hidden) {
        f.hurt = 0.8;
        this.game.player.damage(5);
      }
      f.spreadTimer -= dt;
      if (f.spreadTimer <= 0) {
        f.spreadTimer = 5 + Math.random() * 4;
        const target = house.flammable.find((fl) => !fl.burnt && !house.fires.some((o) => Math.hypot(o.x - fl.x, o.z - fl.z) < 1.2) && Math.hypot(fl.x - f.x, fl.z - f.z) < 4.2);
        if (target && Math.random() < 0.7) {
          target.burnt = true;
          if (target.mesh && target.mesh.material && target.mesh.material.color) {
            target.mesh.material = target.mesh.material.clone();
            target.mesh.material.color.set('#1a1512');
          }
          this._ignite(house, target.x, target.z);
        }
      }
      if (f.age > 70) {
        this.root.remove(f.mesh);
        house.fires.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------ túnel y combustible
  _tunnelUpdate(dt) {
    const p = this.game.player.position;
    let inside = false;
    for (const cell of this.cells.values()) {
      const t = cell.tunnel;
      if (t && p.x > t.x0 && p.x < t.x1 && p.z > t.z0 && p.z < t.z1) { inside = true; break; }
    }
    if (inside && !this.wasInTunnel) this.toast('Oscuridad total. Sin linterna no verás nada.', 3000);
    this.wasInTunnel = inside;
    this.darkTarget = inside ? (this.game.flashlightOn ? 0.55 : 0.96) : 0;
    this.darkLevel += (this.darkTarget - this.darkLevel) * Math.min(1, dt * 3);
    this.darkEl.style.opacity = String(this.darkLevel);
  }

  _fuelUpdate(dt) {
    const d4 = this.game.depth4;
    if (!d4 || this.badFuel <= 0 || !d4.base.generatorOn) return;
    this.fuelStall -= dt;
    this.badFuel = Math.max(0, this.badFuel - dt * 0.05);
    if (this.fuelStall <= 0) {
      this.fuelStall = 20;
      if (Math.random() < 0.35) {
        d4.action('generator');
        this.toast('El generador tose y se apaga: combustible contaminado.', 3500);
      }
    }
  }
}
