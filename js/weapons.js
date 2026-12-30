import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WEAPONS } from './config.js';
import { ITEMS } from './items.js';
import { fixMaterials, decorateWeapon } from './detail-pack.js';
import { pixelizeWeapon, buildClassKit } from './pixel-arsenal.js';
import { arsenalHolder } from './arsenal-weapons.js';

const MOD_SAVE_KEY = 'deadHorizon.weaponmods.v1';
const K_LOADOUT = 'cloneXit.loadout.v1';
const K_LEVELS = 'cloneXit.weaponLevels.v1';
const DEFAULT_LOADOUT = ['m1911', 'ar_15', 'm870'];

// Tipo de munición y de accesorios según la clase del arma
export function weaponKind(w) {
  const c = w && (w.class || w.cls);
  if (c === 'Escopeta') return 'shotgun';
  if (c === 'Fusil' || c === 'Ametralladora' || c === 'Francotirador') return 'rifle';
  return 'pistol';
}
export function modFits(def, weapon) {
  const list = (def && def.compatible) || [];
  return list.includes(weapon.id) || list.includes(weaponKind(weapon));
}

// Nivel de arma: 10 bajas el primero y cada nivel pide 10 más que el anterior (máx. 10)
export const MAX_WEAPON_LEVEL = 10;
export function killsForLevel(l) { return 5 * l * (l + 1); }
export function levelFromKills(k) { let l = 0; while (l < MAX_WEAPON_LEVEL && k >= killsForLevel(l + 1)) l++; return l; }
export function levelBonus(l) { return { damage: 1 + 0.02 * l, magazine: 1 + 0.02 * l, spread: 1 - 0.02 * l, recoil: 1 - 0.02 * l }; }
const MOD_SLOTS = ['optic', 'magazine', 'muzzle', 'grip'];

export class WeaponSystem {
  constructor(player, audio) {
    this.player = player;
    this.audio = audio;
    this.weapons = WEAPONS.map((weapon) => ({
      ...weapon,
      ammo: weapon.magazine,
      reserveAmmo: weapon.reserve,
      mods: { optic: null, magazine: null, muzzle: null, grip: null }
    }));
    this.loadout = this.readLoadout();
    this.levels = this.readLevels();
    this.currentIndex = Math.max(0, this.weapons.findIndex((x) => x.id === this.loadout[0]));
    this.holstered = false; // true = arma guardada, manos vacías (sin arma a la mano)
    this.cooldown = 0;
    this.reloadTimer = 0;
    this.models = {};
    this.loadMods();
    this.loading = Promise.resolve(); this.attachCurrent(); this.loadModels().catch(()=>{});
  }

  // ------------------------------------------------------------ ranuras (1, 2 y 3) y niveles
  readLoadout() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(K_LOADOUT) || 'null'); } catch (e) { /* sin datos */ }
    const ok = (id) => this.weapons.some((x) => x.id === id);
    return DEFAULT_LOADOUT.map((d, i) => (saved && ok(saved[i]) ? saved[i] : d));
  }
  saveLoadout() { try { localStorage.setItem(K_LOADOUT, JSON.stringify(this.loadout)); } catch (e) { /* sin almacenamiento */ } }
  slotIndex(slot) {
    const id = this.loadout[slot];
    const i = this.weapons.findIndex((x) => x.id === id);
    return i >= 0 ? i : slot;
  }
  setLoadout(slot, id) {
    if (slot < 0 || slot > 2 || !this.weapons.some((x) => x.id === id)) return false;
    this.loadout = this.loadout.map((x, i) => (i === slot ? id : (x === id ? this.loadout[slot] : x)));
    this.saveLoadout();
    return true;
  }
  readLevels() {
    try { return JSON.parse(localStorage.getItem(K_LEVELS) || '{}') || {}; } catch (e) { return {}; }
  }
  killsOf(id) { return (this.levels[id] && this.levels[id].kills) || 0; }
  levelOf(id) { return levelFromKills(this.killsOf(id)); }
  addKills(id, n) {
    if (!id || !n) return null;
    const before = this.levelOf(id);
    const e = this.levels[id] || (this.levels[id] = { kills: 0 });
    e.kills += n;
    try { localStorage.setItem(K_LEVELS, JSON.stringify(this.levels)); } catch (err) { /* sin almacenamiento */ }
    const after = this.levelOf(id);
    return after > before ? after : null;
  }

  loadMods() {
    try {
      const data = JSON.parse(localStorage.getItem(MOD_SAVE_KEY) || '{}');
      for (const weapon of this.weapons) {
        const saved = data[weapon.id];
        if (!saved) continue;
        for (const slot of MOD_SLOTS) {
          const id = saved[slot];
          const def = ITEMS[id];
          if (def && def.type === 'weapon_mod' && def.modSlot === slot && modFits(def, weapon)) {
            weapon.mods[slot] = id;
          }
        }
        weapon.ammo = Math.min(weapon.ammo, this.getStats(weapon).magazine);
      }
    } catch (error) { /* sin modificaciones guardadas */ }
  }

  saveMods() {
    const data = {};
    for (const weapon of this.weapons) data[weapon.id] = weapon.mods;
    try { localStorage.setItem(MOD_SAVE_KEY, JSON.stringify(data)); } catch (error) { /* sin almacenamiento */ }
  }

  getStats(weapon = this.current) {
    const stats = {
      damage: weapon.damage,
      headshot: weapon.headshot,
      fireRate: weapon.fireRate,
      magazine: weapon.magazine,
      spread: weapon.spread,
      recoil: weapon.recoil,
      reloadTime: weapon.reloadTime,
      pellets: weapon.pellets,
      stagger: weapon.stagger,
      bleed: weapon.bleed,
      closeBonus: weapon.closeBonus
    };
    const lv = levelBonus(this.levelOf(weapon.id));
    stats.damage *= lv.damage; stats.magazine *= lv.magazine; stats.spread *= lv.spread; stats.recoil *= lv.recoil;
    for (const modId of Object.values(weapon.mods)) {
      const modifiers = ITEMS[modId]?.modifiers || {};
      for (const [key, value] of Object.entries(modifiers)) {
        if (key === 'magazine' || key === 'damage' || key === 'spread' || key === 'recoil') stats[key] *= value;
      }
    }
    stats.magazine = Math.max(1, Math.round(stats.magazine));
    return stats;
  }

  get currentStats() {
    return this.getStats(this.current);
  }

  async loadModels() {
    const loader = new GLTFLoader();
    await Promise.all(this.weapons.map(async (weapon) => {
      try {
        const gltf = await loader.loadAsync(weapon.model);
        gltf.scene.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = false;
          }
        });
        fixMaterials(gltf.scene, { noReceive: true });
        this.models[weapon.id] = gltf.scene;
      } catch (error) {
        console.warn(`No se pudo cargar ${weapon.model}`, error);
      }
    }));
  }

  get current() {
    return this.weapons[this.currentIndex];
  }

  get canFire() {
    return !this.holstered && this.cooldown <= 0 && this.reloadTimer <= 0 && this.current.ammo > 0 && this.player.alive;
  }

  // Guardar el arma: manos vacías, sin arma visible en mano ni espalda.
  holster() {
    if (this.holstered) return false;
    this.holstered = true;
    this.reloadTimer = 0;
    this.player.weaponParts = null;
    this.player.weaponBox = null;
    if (this.player.setUnarmed) this.player.setUnarmed(true);
    else if (this.player.weaponMount) {
      while (this.player.weaponMount.children.length) this.player.weaponMount.remove(this.player.weaponMount.children[0]);
    }
    return true;
  }

  // Volver a sacar el arma actual a la mano.
  drawCurrent() {
    if (!this.holstered) return false;
    this.holstered = false;
    if (this.player.setUnarmed) this.player.setUnarmed(false);
    this.attachCurrent();
    return true;
  }

  get isReloading() {
    return this.reloadTimer > 0;
  }

  makeModVisual(weapon, slot, modId) {
    const group = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: '#252c28', roughness: 0.4, metalness: 0.8 });
    const accent = new THREE.MeshStandardMaterial({ color: '#8fa77b', roughness: 0.5, metalness: 0.45 });
    if (slot === 'optic') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.12), metal);
      base.position.set(0, 0.095, 0.03);
      group.add(base);
      if (modId === 'scope_4x') {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.2, 10), metal);
        tube.rotation.x = Math.PI / 2;
        tube.position.set(0, 0.135, 0.06);
        group.add(tube);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.029, 10), new THREE.MeshBasicMaterial({ color: '#7ecfb1' }));
        lens.position.set(0, 0.135, 0.162);
        group.add(lens);
      } else {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.06), metal);
        frame.position.set(0, 0.13, 0.04);
        group.add(frame);
        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.012, 8), new THREE.MeshBasicMaterial({ color: '#ff3b2e' }));
        dot.position.set(0, 0.134, 0.071);
        group.add(dot);
      }
    } else if (slot === 'magazine') {
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.19, 0.1), metal);
      mag.position.set(0, -0.11, 0.04);
      mag.rotation.x = 0.13;
      group.add(mag);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.105), accent);
      band.position.set(0, -0.15, 0.04);
      group.add(band);
    } else if (slot === 'muzzle') {
      if (modId === 'heavy_barrel') {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.34, 10), metal);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.05, weapon.id === 'shotgun' ? 0.55 : 0.5);
        group.add(barrel);
      } else {
        const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.2, 12), metal);
        suppressor.rotation.x = Math.PI / 2;
        suppressor.position.set(0, 0.052, weapon.id === 'pistol' ? 0.35 : 0.55);
        group.add(suppressor);
      }
    } else if (slot === 'grip') {
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.055), metal);
      grip.position.set(0, -0.08, 0.18);
      grip.rotation.x = -0.2;
      group.add(grip);
    }
    return group;
  }

  attachCurrent() {
    if (this.holstered) { // guardada: nada en la mano aunque se reintente adjuntar
      this.player.weaponParts = null;
      if (this.player.setUnarmed) this.player.setUnarmed(true);
      return;
    }
    if (this.player.setUnarmed) this.player.setUnarmed(false);
    if (this.player.setWeaponClass) this.player.setWeaponClass(this.current.class, this.current.id);
    let holder = null;
    try {
      // Modelo realista del arsenal: cada una de las 132 armas con su silueta,
      // miras correctas y piezas móviles (corredera/bomba/cerrojo/cargador).
      holder = arsenalHolder(this.current);
      this.player.weaponParts = holder.userData.parts;
      this.player.weaponBox = holder.userData.box;
    } catch (error) { console.warn('Arma del arsenal no disponible, uso GLB', error); }
    if (!holder) {
      const source = this.models[this.current.id];
      if (!source) return;
      holder = new THREE.Group();
      holder.name = 'WeaponHolder';
      const model = source.clone(true);
      model.position.set(0, -0.02, 0.035);
      decorateWeapon(model, this.current);
      pixelizeWeapon(model, this.current);
      holder.add(model);
      try {
        model.updateMatrixWorld(true);
        const pbox = new THREE.Box3().setFromObject(model);
        const kit = buildClassKit(this.current, pbox); holder.add(kit); this.player.weaponParts = kit.userData.parts; this.player.weaponBox = kit.userData.box;
      } catch (error) { /* el modelo base sigue funcionando */ }
    }
    for (const slot of MOD_SLOTS) {
      const modId = this.current.mods[slot];
      if (modId && this.current.class !== 'Escopeta') holder.add(this.makeModVisual(this.current, slot, modId));
      else if (modId && slot !== 'optic') holder.add(this.makeModVisual(this.current, slot, modId));
    }
    this.player.attachWeapon(holder);
  }

  equipMod(weaponIndex, slot, modId) {
    const weapon = this.weapons[weaponIndex];
    const def = ITEMS[modId];
    if (!weapon || !def || def.type !== 'weapon_mod') return { ok: false };
    if (def.modSlot !== slot || !modFits(def, weapon)) return { ok: false };
    const previous = weapon.mods[slot];
    weapon.mods[slot] = modId;
    const stats = this.getStats(weapon);
    weapon.ammo = Math.min(weapon.ammo, stats.magazine);
    this.saveMods();
    if (weaponIndex === this.currentIndex) this.attachCurrent();
    return { ok: true, previous };
  }

  unequipMod(weaponIndex, slot) {
    const weapon = this.weapons[weaponIndex];
    if (!weapon || !weapon.mods[slot]) return { ok: false };
    const previous = weapon.mods[slot];
    weapon.mods[slot] = null;
    const stats = this.getStats(weapon);
    weapon.ammo = Math.min(weapon.ammo, stats.magazine);
    this.saveMods();
    if (weaponIndex === this.currentIndex) this.attachCurrent();
    return { ok: true, previous };
  }

  switchTo(index) {
    if (index < 0 || index >= this.weapons.length) return false;
    if (index === this.currentIndex && !this.holstered) return false;
    this.holstered = false;
    if (this.player.setUnarmed) this.player.setUnarmed(false);
    this.currentIndex = index;
    this.cooldown = 0.22;
    this.reloadTimer = 0;
    this.attachCurrent();
    return true;
  }

  fire() {
    if (!this.canFire) return null;
    const weapon = this.current;
    const stats = this.currentStats;
    weapon.ammo--;
    this.cooldown = Math.max(-0.05, this.cooldown) + stats.fireRate;
    return weapon;
  }

  addReserve(type, amount) {
    const map = { ammo_pistol: 'pistol', ammo_rifle: 'rifle', ammo_shotgun: 'shotgun' };
    const kind = map[type];
    if (!kind) return 0;
    // Un pickup representa una cantidad total: no debe duplicarse entre armas del mismo tipo.
    const targets = this.weapons.filter((w) => this.loadout.includes(w.id) && weaponKind(w) === kind);
    if (!targets.length) return 0;
    const quantity = Number(amount);
    if (!Number.isFinite(quantity) || quantity <= 0) return 0;
    const added = Math.floor(quantity);
    if (added <= 0) return 0;
    const target = targets.includes(this.current) ? this.current : targets[0];
    target.reserveAmmo += added;
    return added;
  }

  reload() {
    if (this.holstered) return false; // sin arma a la mano no se recarga aire
    const weapon = this.current;
    const stats = this.currentStats;
    if (this.reloadTimer > 0 || weapon.ammo >= stats.magazine || weapon.reserveAmmo <= 0 || !this.player.alive) return false;
    const rt = stats.reloadTime * ((this.player && this.player.reloadMult) || 1);
    this.reloadTimer = rt;
    this.reloadTotal = rt;
    if (this.player && this.player.game && this.player.game.skills) this.player.game.skills.onReload();
    return true;
  }

  exportData() {
    return {
      currentIndex: this.currentIndex,
      holstered: this.holstered,
      weapons: this.weapons.map((weapon) => ({
        id: weapon.id,
        ammo: weapon.ammo,
        reserveAmmo: weapon.reserveAmmo,
        mods: { ...weapon.mods }
      }))
    };
  }

  importData(data) {
    if (!data) return;
    if (Number.isInteger(data.currentIndex)) this.currentIndex = Math.max(0, Math.min(this.weapons.length - 1, data.currentIndex));
    this.holstered = data.holstered === true; // partidas viejas sin el campo: arma en mano, como antes
    if (Array.isArray(data.weapons)) {
      for (const saved of data.weapons) {
        const weapon = this.weapons.find((item) => item.id === saved.id);
        if (!weapon) continue;
        if (saved.mods && typeof saved.mods === 'object') {
          for (const slot of MOD_SLOTS) {
            const modId = saved.mods[slot];
            const def = ITEMS[modId];
            weapon.mods[slot] = def && def.type === 'weapon_mod' && def.modSlot === slot && modFits(def, weapon)
              ? modId : null;
          }
        }
        const stats = this.getStats(weapon);
        const ammo = Number(saved.ammo);
        const reserveAmmo = Number(saved.reserveAmmo);
        weapon.ammo = Number.isFinite(ammo) ? Math.max(0, Math.min(Math.floor(ammo), stats.magazine)) : 0;
        weapon.reserveAmmo = Number.isFinite(reserveAmmo) ? Math.max(0, Math.floor(reserveAmmo)) : 0;
      }
    }
    this.saveMods();
    this.attachCurrent();
  }

  reset() {
    this.holstered = false;
    this.currentIndex = this.slotIndex(0);
    this.cooldown = 0;
    this.reloadTimer = 0;
    for (const weapon of this.weapons) {
      const stats = this.getStats(weapon);
      weapon.ammo = stats.magazine;
      weapon.reserveAmmo = weapon.reserve;
    }
    this.attachCurrent();
  }

  get reloadProgress() {
    return this.reloadTimer > 0 && this.reloadTotal ? 1 - this.reloadTimer / this.reloadTotal : 0;
  }

  update(dt) {
    this.cooldown = Math.max(-0.05, this.cooldown - dt);
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const weapon = this.current;
        const stats = this.currentStats;
        const needed = stats.magazine - weapon.ammo;
        const amount = Math.min(needed, weapon.reserveAmmo);
        weapon.ammo += amount;
        weapon.reserveAmmo -= amount;
      }
    }
  }
}
