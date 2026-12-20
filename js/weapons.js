import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WEAPONS } from './config.js';
import { ITEMS } from './items.js';

const MOD_SAVE_KEY = 'deadHorizon.weaponmods.v1';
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
    this.currentIndex = 0;
    this.cooldown = 0;
    this.reloadTimer = 0;
    this.models = {};
    this.loadMods();
    this.loading = this.loadModels();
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
          if (def && def.type === 'weapon_mod' && def.modSlot === slot && def.compatible.includes(weapon.id)) {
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
            child.receiveShadow = true;
          }
        });
        this.models[weapon.id] = gltf.scene;
      } catch (error) {
        console.warn(`No se pudo cargar ${weapon.model}`, error);
      }
    }));
    this.attachCurrent();
  }

  get current() {
    return this.weapons[this.currentIndex];
  }

  get canFire() {
    return this.cooldown <= 0 && this.reloadTimer <= 0 && this.current.ammo > 0 && this.player.alive;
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
    const source = this.models[this.current.id];
    if (!source) return;
    const holder = new THREE.Group();
    holder.name = 'WeaponHolder';
    const model = source.clone(true);
    model.position.set(0, -0.02, 0.035);
    model.rotation.set(0, 0, 0);
    model.scale.setScalar(1);
    holder.add(model);
    for (const slot of MOD_SLOTS) {
      const modId = this.current.mods[slot];
      if (modId) holder.add(this.makeModVisual(this.current, slot, modId));
    }
    this.player.attachWeapon(holder);
  }

  equipMod(weaponIndex, slot, modId) {
    const weapon = this.weapons[weaponIndex];
    const def = ITEMS[modId];
    if (!weapon || !def || def.type !== 'weapon_mod') return { ok: false };
    if (def.modSlot !== slot || !def.compatible.includes(weapon.id)) return { ok: false };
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
    if (index < 0 || index >= this.weapons.length || index === this.currentIndex) return false;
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
    this.cooldown = stats.fireRate;
    return weapon;
  }

  addReserve(type, amount) {
    const map = { ammo_pistol: 'pistol', ammo_rifle: 'rifle', ammo_shotgun: 'shotgun' };
    const weapon = this.weapons.find((w) => w.id === map[type]);
    if (!weapon) return 0;
    weapon.reserveAmmo += amount;
    return amount;
  }

  reload() {
    const weapon = this.current;
    const stats = this.currentStats;
    if (this.reloadTimer > 0 || weapon.ammo >= stats.magazine || weapon.reserveAmmo <= 0 || !this.player.alive) return false;
    this.reloadTimer = stats.reloadTime;
    this.reloadTotal = stats.reloadTime;
    return true;
  }

  exportData() {
    return {
      currentIndex: this.currentIndex,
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
    if (Array.isArray(data.weapons)) {
      for (const saved of data.weapons) {
        const weapon = this.weapons.find((item) => item.id === saved.id);
        if (!weapon) continue;
        if (saved.mods && typeof saved.mods === 'object') {
          for (const slot of MOD_SLOTS) weapon.mods[slot] = saved.mods[slot] || null;
        }
        const stats = this.getStats(weapon);
        weapon.ammo = Math.max(0, Math.min(Number(saved.ammo) || 0, stats.magazine));
        weapon.reserveAmmo = Math.max(0, Number(saved.reserveAmmo) || 0);
      }
    }
    this.saveMods();
    this.attachCurrent();
  }

  reset() {
    this.currentIndex = 0;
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
    this.cooldown = Math.max(0, this.cooldown - dt);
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
