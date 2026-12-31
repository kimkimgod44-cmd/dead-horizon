// CLONE XIT - Estaciones de la Base Central (descanso, médico, agua, armero, almacén, radio), torretas guardianas y alarma de horda
import { ITEMS } from './items.js';
import { buildStructureMesh, baseGroundY } from './bases.js';
import * as THREE from 'three';

const K_STASH = 'deadHorizon.stash.v1';
const readStash = () => { try { return JSON.parse(localStorage.getItem(K_STASH) || '{}') || {}; } catch (e) { return {}; } };
const writeStash = (s) => { try { localStorage.setItem(K_STASH, JSON.stringify(s)); } catch (e) { /* sin almacenamiento */ } };
const carried = (g) => {
  const out = {};
  for (const slot of g.inventory.slots) if (slot && ITEMS[slot.id] && ITEMS[slot.id].type === 'material') out[slot.id] = (out[slot.id] || 0) + slot.qty;
  return out;
};
const stashTotal = (s) => Object.values(s).reduce((a, n) => a + n, 0);
const GUARD_SPOTS = [[-17, -17], [17, -17], [-17, 17], [17, 17]];
const BASE_STATIONS = [
  { id: 'stash', x: -13.5, z: -2, cd: 1, label(g) {
      const c = Object.keys(carried(g)).length, s = stashTotal(readStash());
      if (c) return `Guardar materiales en el almacén (${Object.keys(carried(g)).length} tipos)`;
      return s ? `Retirar materiales del almacén (${s} guardados)` : 'Almacén vacío (lleva materiales para guardarlos)';
    }, use(g) {
      const stash = readStash(), mine = carried(g);
      if (Object.keys(mine).length) {
        let n = 0;
        for (const [id, q] of Object.entries(mine)) { const rm = g.inventory.removeItem(id, q); stash[id] = (stash[id] || 0) + q; n += q; }
        writeStash(stash);
        g.inventoryUI.showToast(`▣ Guardaste ${n} materiales en el almacén.`, 3000);
      } else if (stashTotal(stash)) {
        let n = 0;
        for (const [id, q] of Object.entries(stash)) {
          const added = g.inventory.addItem(id, q);
          if (added > 0) { stash[id] -= added; n += added; if (stash[id] <= 0) delete stash[id]; }
        }
        writeStash(stash);
        g.inventoryUI.showToast(n ? `▣ Retiraste ${n} materiales.` : 'No tienes espacio ni peso libre en la mochila.', 3000);
      } else { g.inventoryUI.showToast('El almacén está vacío.'); return false; }
    } },
  { id: 'radio', x: 13, z: -17, cd: 8, label: 'Escuchar la radio de la base', use(g) {
      const z = g.zombies, p = g.player.position;
      let near = 0;
      for (const e of z.zombies) if (e.state !== 'dead' && Math.hypot(e.model.position.x - p.x, e.model.position.z - p.z) < 70) near++;
      const t = Math.max(0, Math.floor(z.hordeTimer));
      const mm = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      g.inventoryUI.showToast(`♪ Radio: ${near} infectados a menos de 70 m · próxima horda en ${mm}.`, 5000);
    } },
  { id: 'bed',   x: -15.7, z: -9,   cd: 60,  label: 'Descansar y guardar partida', use(g) {
      const b = g.depth && g.depth.body;
      if (b) { b.sleep = Math.max(0, b.sleep - 60); b.fear = Math.max(0, (b.fear || 0) - 35); }
      g.player.heal(15);
      g.inventoryUI.showToast('● Descansaste: menos sueño y miedo. Guardando partida…', 3000);
      if (g.autoSave) g.autoSave();
    } },
  { id: 'med',   x: 9,     z: -3,   cd: 120, label: 'Atención médica', use(g) {
      if (g.player.health >= 100) { g.inventoryUI.showToast('Tu salud ya está al máximo.'); return false; }
      g.player.heal(45);
      g.audio.heal();
      g.inventoryUI.showToast('● El puesto médico te curó 45 de salud.', 3000);
    } },
  { id: 'water', x: -16,    z: 8,    cd: 20,  label: 'Beber agua', use(g) {
      const b = g.depth && g.depth.body;
      if (!b || b.thirst < 8) { g.inventoryUI.showToast('No tienes sed.'); return false; }
      b.thirst = Math.max(0, b.thirst - 55);
      g.player.stamina = Math.min(100, (g.player.stamina || 0) + 30);
      g.inventoryUI.showToast('● Bebiste del depósito: −55 de sed.', 2600);
    } },
  { id: 'ammo',  x: 17,     z: -10,  cd: 180, label: 'Reponer munición del armero', use(g) {
      const w = g.weapons.current;
      const add = Math.max(12, Math.round(g.weapons.currentStats.magazine * 2));
      w.reserveAmmo += add;
      g.inventoryUI.showToast(`⚔ El armero te dio ${add} cartuchos para ${w.name}.`, 3000);
      if (g.updateHUD) g.updateHUD();
    } }
];

export class BaseStations {
  constructor(game) {
    this.game = game;
    this.cool = {};
    this.lastHorde = 999;
    this.alarmed = false;
  }
  center() {
    const sh = (this.game.bases && this.game.bases.shelters ? this.game.bases.shelters : []).find((s) => s.id === 'spawn');
    return sh || null;
  }
  nearby() {
    const g = this.game, c = this.center();
    if (!c || !g.player || !g.player.alive || g.drivingVehicle || g.state !== 'playing') return null;
    const p = g.player.position;
    for (const s of BASE_STATIONS) {
      if (Math.hypot(p.x - (c.x + s.x), p.z - (c.z + s.z)) < 3.2) return s;
    }
    return null;
  }
  label(s) {
    const base = typeof s.label === 'function' ? s.label(this.game) : s.label;
    const left = Math.ceil(this.cool[s.id] || 0);
    return left > 1 ? `${base} (disponible en ${left} s)` : base;
  }
  use(s) {
    if ((this.cool[s.id] || 0) > 0) { this.game.inventoryUI.showToast(`Espera ${Math.ceil(this.cool[s.id])} s.`); return; }
    if (s.use(this.game) !== false) this.cool[s.id] = s.cd;
  }
  // Torretas guardianas gratuitas en las esquinas, con autorreparación
  guardTurrets(dt) {
    const g = this.game, c = this.center();
    if (!c || !g.bases || !g.scene) return;
    this.guardT = (this.guardT || 0) - dt;
    if (this.guardT > 0) return;
    this.guardT = 4;
    for (const [lx, lz] of GUARD_SPOTS) {
      const x = c.x + lx, z = c.z + lz;
      const have = g.bases.structures.find((s) => s.type === 'turret' && Math.hypot(s.x - x, s.z - z) < 3);
      if (have) { have.maxHealth = Math.max(have.maxHealth, 340); have.health = Math.min(have.maxHealth, have.health + 24); continue; }
      this._guardRespawn = this._guardRespawn || {};
      const key = `${lx},${lz}`;
      if (this._guardRespawn[key] === undefined) this._guardRespawn[key] = 0;
      else if (this._guardRespawn[key] > 0) { this._guardRespawn[key] -= 4; continue; }
      const group = buildStructureMesh('turret');
      group.position.set(x, baseGroundY(x, z), z);
      g.scene.add(group);
      const gy = baseGroundY(x, z);
      const box = new THREE.Box3(new THREE.Vector3(x - 1.25, gy, z - 1.25), new THREE.Vector3(x + 1.25, gy + 2.2, z + 1.25));
      g.bases.colliders.push(box);
      const structure = { id: ++g.bases.structureId, type: 'turret', x, z, rotation: 0, health: 340, maxHealth: 340, group, box, cooldown: 0, guard: true };
      group.userData.structure = structure;
      g.bases.structures.push(structure);
      if (g.bases.onBuild) { try { g.bases.onBuild(structure, { name: 'Torreta guardiana' }); } catch (e) { /* sin callback */ } }
      this._guardRespawn[key] = 30; // si la destruyen, tarda ~2 minutos en reaparecer
    }
  }

  update(dt) {
    this.guardTurrets(dt);
    for (const k of Object.keys(this.cool)) if (this.cool[k] > 0) this.cool[k] -= dt;
    const g = this.game;
    if (g.state !== 'playing' || !g.zombies) return;
    const t = g.zombies.hordeTimer;
    // Alarma 30 s antes de la horda
    if (this.lastHorde > 30 && t <= 30 && t > 0 && !this.alarmed) {
      this.alarmed = true;
      g.inventoryUI.showToast('● ¡ALARMA! Horda en 30 segundos. Prepara las defensas.', 5000);
      for (let i = 0; i < 4; i++) setTimeout(() => { try { g.audio.noiseBurst(0.35, i % 2 ? 620 : 880, 2.0, 0.3); } catch (e) { /* sin audio */ } }, i * 450);
      if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);
    }
    if (t > 40) this.alarmed = false;
    this.lastHorde = t;
  }
}
