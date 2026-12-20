import { ITEMS } from './items.js';

const SAVE_KEY = 'deadHorizon.equipment.v1';
export const EQUIPMENT_SLOTS = ['head', 'torso', 'backpack', 'boots'];

export class EquipmentSystem {
  constructor(inventory, player) {
    this.inventory = inventory;
    this.player = player;
    this.baseWeight = inventory.maxWeight;
    this.equipped = { head: null, torso: null, backpack: null, boots: null };
    this.load();
    this.apply();
  }

  load() {
    try {
      const data = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
      for (const slot of EQUIPMENT_SLOTS) {
        const id = data[slot];
        if (id && ITEMS[id]?.type === 'equipment' && ITEMS[id].equipSlot === slot) this.equipped[slot] = id;
      }
    } catch (error) { /* sin equipo guardado */ }
  }

  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.equipped)); } catch (error) { /* sin almacenamiento */ }
  }

  totalArmor() {
    let armor = 0;
    for (const id of Object.values(this.equipped)) {
      if (id) armor += ITEMS[id].armor || 0;
    }
    return Math.min(0.42, armor);
  }

  weightBonus() {
    let bonus = 0;
    for (const id of Object.values(this.equipped)) {
      if (id) bonus += ITEMS[id].weightBonus || 0;
    }
    return bonus;
  }

  sprintMultiplier() {
    let multiplier = 1;
    for (const id of Object.values(this.equipped)) {
      if (id && ITEMS[id].sprint) multiplier *= ITEMS[id].sprint;
    }
    return Math.min(1.2, multiplier);
  }

  staminaDrain() {
    let drain = 22;
    for (const id of Object.values(this.equipped)) {
      if (id && ITEMS[id].staminaDrain) drain = Math.min(drain, ITEMS[id].staminaDrain);
    }
    return drain;
  }

  equip(id) {
    const def = ITEMS[id];
    if (!def || def.type !== 'equipment') return false;
    if (this.inventory.count(id) <= 0) return false;
    const slot = def.equipSlot;
    const previous = this.equipped[slot];
    if (previous === id) return false;
    this.inventory.removeItem(id, 1);
    if (previous) this.inventory.addItem(previous, 1);
    this.equipped[slot] = id;
    this.apply();
    this.save();
    return true;
  }

  unequip(slot) {
    const id = this.equipped[slot];
    if (!id) return false;
    if (!this.inventory.canAdd(id, 1)) return false;
    this.inventory.addItem(id, 1);
    this.equipped[slot] = null;
    this.apply();
    this.save();
    return true;
  }

  exportData() {
    return { ...this.equipped };
  }

  importData(data) {
    this.equipped = { head: null, torso: null, backpack: null, boots: null };
    if (data) {
      for (const slot of EQUIPMENT_SLOTS) {
        const id = data[slot];
        if (id && ITEMS[id]?.type === 'equipment' && ITEMS[id].equipSlot === slot) this.equipped[slot] = id;
      }
    }
    this.apply();
    this.save();
  }

  apply() {
    this.inventory.maxWeight = this.baseWeight + this.weightBonus();
    this.player.setEquipmentStats({
      armor: this.totalArmor(),
      sprintMultiplier: this.sprintMultiplier(),
      staminaDrain: this.staminaDrain()
    });
    this.player.applyEquipmentVisual(this.equipped);
  }
}
