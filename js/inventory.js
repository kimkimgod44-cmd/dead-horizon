import { ITEMS } from './items.js';

const SAVE_KEY = 'deadHorizon.inventory.v2';

export class Inventory {
  constructor() {
    this.maxSlots = 24;
    this.maxWeight = 35;
    this.slots = new Array(this.maxSlots).fill(null);
    this.listeners = [];
    this.appliedRewards = new Set();
    this.pendingRewards = [];
    const loaded = this.load();
    if (!loaded) {
      this.seed();
      this.save();
    }
  }

  seed() {
    this.addItem('bandage', 2);
    this.addItem('scrap', 6);
    this.addItem('cloth', 4);
    this.addItem('food', 1);
    this.addItem('water', 1);
    this.addItem('ammo_pistol', 12);
    this.addItem('herbs', 2);
    this.addItem('vest_tactical', 1);
    this.addItem('red_dot', 1);
    this.addItem('fuel_can', 1);
  }

  onChange(fn) { this.listeners.push(fn); }
  emit() { for (const fn of this.listeners) fn(this); }

  get weight() {
    let total = 0;
    for (const slot of this.slots) {
      if (slot) total += (ITEMS[slot.id]?.weight || 0) * slot.qty;
    }
    return Math.round(total * 10) / 10;
  }

  count(id) {
    return this.slots.reduce((sum, slot) => sum + (slot?.id === id ? slot.qty : 0), 0);
  }

  addItem(id, qty = 1) {
    const def = ITEMS[id];
    if (!def || qty <= 0) return 0;
    const room = Math.max(0, this.maxWeight - this.weight);
    const allowedByWeight = def.weight > 0 ? Math.floor((room + 1e-9) / def.weight) : qty;
    let remaining = Math.min(qty, allowedByWeight);
    for (const slot of this.slots) {
      if (remaining <= 0) break;
      if (slot && slot.id === id && slot.qty < def.stack) {
        const add = Math.min(def.stack - slot.qty, remaining);
        slot.qty += add;
        remaining -= add;
      }
    }
    for (let i = 0; i < this.slots.length && remaining > 0; i++) {
      if (!this.slots[i]) {
        const add = Math.min(def.stack, remaining);
        this.slots[i] = { id, qty: add };
        remaining -= add;
      }
    }
    const added = Math.min(qty, allowedByWeight) - remaining;
    if (added > 0) {
      this.save();
      this.emit();
    }
    return added;
  }

  removeItem(id, qty = 1) {
    let remaining = qty;
    for (let i = this.slots.length - 1; i >= 0 && remaining > 0; i--) {
      const slot = this.slots[i];
      if (!slot || slot.id !== id) continue;
      const take = Math.min(slot.qty, remaining);
      slot.qty -= take;
      remaining -= take;
      if (slot.qty <= 0) this.slots[i] = null;
    }
    const removed = qty - remaining;
    if (removed > 0) {
      this.save();
      this.emit();
    }
    return removed;
  }

  removeSlot(index, qty = 1) {
    const slot = this.slots[index];
    if (!slot) return 0;
    const take = Math.min(slot.qty, qty);
    slot.qty -= take;
    if (slot.qty <= 0) this.slots[index] = null;
    this.save();
    this.emit();
    return take;
  }

  canAdd(id, qty = 1) {
    const def = ITEMS[id];
    if (!def) return false;
    if (this.weight + def.weight * qty > this.maxWeight) return false;
    let capacity = 0;
    for (const slot of this.slots) {
      if (!slot) capacity += def.stack;
      else if (slot.id === id) capacity += def.stack - slot.qty;
    }
    return capacity >= qty;
  }

  has(id, qty = 1) {
    return this.count(id) >= qty;
  }

  moveItem(from, to, split = false) {
    if (from === to || from < 0 || to < 0 || from >= this.maxSlots || to >= this.maxSlots) return false;
    const source = this.slots[from];
    if (!source) return false;
    const target = this.slots[to];
    const def = ITEMS[source.id];

    if (split && source.qty > 1) {
      const half = Math.ceil(source.qty / 2);
      if (!target) {
        this.slots[to] = { id: source.id, qty: half };
        source.qty -= half;
        if (source.qty <= 0) this.slots[from] = null;
        this.save(); this.emit(); return true;
      }
      if (target.id === source.id && target.qty < def.stack) {
        const take = Math.min(half, def.stack - target.qty);
        target.qty += take;
        source.qty -= take;
        if (source.qty <= 0) this.slots[from] = null;
        this.save(); this.emit(); return take > 0;
      }
      return false;
    }

    if (target && target.id === source.id) {
      const space = def.stack - target.qty;
      if (space <= 0) return false;
      const move = Math.min(space, source.qty);
      target.qty += move;
      source.qty -= move;
      if (source.qty <= 0) this.slots[from] = null;
      this.save(); this.emit(); return true;
    }

    this.slots[to] = source;
    this.slots[from] = target;
    this.save();
    this.emit();
    return true;
  }

  sort() {
    const totals = new Map();
    for (const slot of this.slots) {
      if (!slot) continue;
      totals.set(slot.id, (totals.get(slot.id) || 0) + slot.qty);
    }
    const order = { material: 0, consumable: 1, ammo: 2, equipment: 3, weapon_mod: 4, tool: 5 };
    const entries = [...totals.entries()].sort((a, b) => {
      const da = ITEMS[a[0]];
      const db = ITEMS[b[0]];
      return (order[da.type] ?? 9) - (order[db.type] ?? 9) || da.name.localeCompare(db.name);
    });
    this.slots = new Array(this.maxSlots).fill(null);
    let index = 0;
    for (const [id, qty] of entries) {
      let remaining = qty;
      while (remaining > 0 && index < this.maxSlots) {
        const stack = Math.min(ITEMS[id].stack, remaining);
        this.slots[index++] = { id, qty: stack };
        remaining -= stack;
      }
    }
    this.save();
    this.emit();
    return true;
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ slots: this.slots, appliedRewards: [...this.appliedRewards], pendingRewards: this.pendingRewards }));
      return true;
    } catch (error) { return false; }
  }

  hasRewardReceipt(rewardId) {
    return typeof rewardId === 'string' && this.appliedRewards.has(rewardId);
  }

  // Entrega un lote completo con una sola escritura: evita que un cofre quede a medias.
  addItemsOnce(items, rewardId) {
    if (!Array.isArray(items) || !items.length || typeof rewardId !== 'string' || !rewardId || rewardId.length > 140) return false;
    const valid = items.every((item) => item && ITEMS[item.id] && Number.isSafeInteger(item.qty) && item.qty > 0);
    if (!valid) return false;
    const receiptIds = items.map((_, index) => `${rewardId}:${index}`);
    if (receiptIds.every((id) => this.appliedRewards.has(id))) return true;
    if (receiptIds.some((id) => this.appliedRewards.has(id))) return false;

    const previousSlots = this.slots.map((slot) => slot ? { ...slot } : null);
    const previousPending = this.pendingRewards.map((entry) => ({ ...entry }));
    const previousApplied = new Set(this.appliedRewards);
    let placedAny = false;

    for (let index = 0; index < items.length; index++) {
      const { id, qty } = items[index];
      const def = ITEMS[id];
      const placeableByWeight = Math.min(qty, def.weight > 0
        ? Math.floor((Math.max(0, this.maxWeight - this.weight) + 1e-9) / def.weight)
        : qty);
      let remaining = placeableByWeight;
      for (const slot of this.slots) {
        if (remaining <= 0) break;
        if (slot && slot.id === id && slot.qty < def.stack) {
          const add = Math.min(def.stack - slot.qty, remaining);
          slot.qty += add;
          remaining -= add;
        }
      }
      for (let i = 0; i < this.slots.length && remaining > 0; i++) {
        if (!this.slots[i]) {
          const add = Math.min(def.stack, remaining);
          this.slots[i] = { id, qty: add };
          remaining -= add;
        }
      }
      const pendingQty = (qty - placeableByWeight) + remaining;
      if (qty > pendingQty) placedAny = true;
      if (pendingQty > 0) this.pendingRewards.push({ id, qty: pendingQty, rewardId: receiptIds[index] });
      this.appliedRewards.add(receiptIds[index]);
    }

    if (!this.save()) {
      this.slots = previousSlots;
      this.pendingRewards = previousPending;
      this.appliedRewards = previousApplied;
      return false;
    }
    if (placedAny) this.emit();
    return true;
  }

  // Aplica una recompensa una sola vez. Lo que no cabe queda en una bandeja
  // persistente dentro del mismo registro que el inventario y su recibo.
  addItemOnce(id, qty = 1, rewardId) {
    if (typeof rewardId !== 'string' || !rewardId || rewardId.length > 160) return 0;
    if (this.appliedRewards.has(rewardId)) return 0;
    const def = ITEMS[id];
    if (!def || !Number.isSafeInteger(qty) || qty <= 0) return 0;
    const previousSlots = this.slots.map((slot) => slot ? { ...slot } : null);
    const previousPending = this.pendingRewards.map((reward) => ({ ...reward }));
    const previousApplied = new Set(this.appliedRewards);
    const placeableByWeight = Math.min(qty, def.weight > 0
      ? Math.floor((Math.max(0, this.maxWeight - this.weight) + 1e-9) / def.weight)
      : qty);
    let remaining = placeableByWeight;
    for (const slot of this.slots) {
      if (remaining <= 0) break;
      if (slot && slot.id === id && slot.qty < def.stack) {
        const add = Math.min(def.stack - slot.qty, remaining);
        slot.qty += add;
        remaining -= add;
      }
    }
    for (let i = 0; i < this.slots.length && remaining > 0; i++) {
      if (!this.slots[i]) {
        const add = Math.min(def.stack, remaining);
        this.slots[i] = { id, qty: add };
        remaining -= add;
      }
    }
    const pendingQty = (qty - placeableByWeight) + remaining;
    const added = qty - pendingQty;
    this.appliedRewards.add(rewardId);
    if (pendingQty > 0) this.pendingRewards.push({ id, qty: pendingQty, rewardId });
    if (!this.save()) {
      this.slots = previousSlots;
      this.pendingRewards = previousPending;
      this.appliedRewards = previousApplied;
      return 0;
    }
    if (added > 0) this.emit();
    return added;
  }

  claimPendingReward(index) {
    const reward = this.pendingRewards[index];
    if (!reward || !ITEMS[reward.id] || !Number.isSafeInteger(reward.qty) || reward.qty <= 0) return 0;
    const def = ITEMS[reward.id];
    const previousSlots = this.slots.map((slot) => slot ? { ...slot } : null);
    const previousPending = this.pendingRewards.map((entry) => ({ ...entry }));
    const placeableByWeight = Math.min(reward.qty, def.weight > 0
      ? Math.floor((Math.max(0, this.maxWeight - this.weight) + 1e-9) / def.weight)
      : reward.qty);
    let remaining = placeableByWeight;
    for (const slot of this.slots) {
      if (remaining <= 0) break;
      if (slot && slot.id === reward.id && slot.qty < def.stack) {
        const add = Math.min(def.stack - slot.qty, remaining);
        slot.qty += add;
        remaining -= add;
      }
    }
    for (let i = 0; i < this.slots.length && remaining > 0; i++) {
      if (!this.slots[i]) {
        const add = Math.min(def.stack, remaining);
        this.slots[i] = { id: reward.id, qty: add };
        remaining -= add;
      }
    }
    const pendingQty = (reward.qty - placeableByWeight) + remaining;
    const claimed = reward.qty - pendingQty;
    if (claimed <= 0) return 0;
    if (pendingQty > 0) reward.qty = pendingQty;
    else this.pendingRewards.splice(index, 1);
    if (!this.save()) {
      this.slots = previousSlots;
      this.pendingRewards = previousPending;
      return 0;
    }
    this.emit();
    return claimed;
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!Array.isArray(data.slots)) return false;
      this.slots = new Array(this.maxSlots).fill(null);
      data.slots.slice(0, this.maxSlots).forEach((slot, i) => {
        if (slot && ITEMS[slot.id] && Number.isSafeInteger(slot.qty) && slot.qty > 0) this.slots[i] = { id: slot.id, qty: slot.qty };
      });
      this.appliedRewards = new Set(Array.isArray(data.appliedRewards) ? data.appliedRewards.filter((id) => typeof id === 'string' && id.length <= 160) : []);
      this.pendingRewards = Array.isArray(data.pendingRewards)
        ? data.pendingRewards.filter((reward) => reward && ITEMS[reward.id] && Number.isSafeInteger(reward.qty) && reward.qty > 0 && typeof reward.rewardId === 'string' && reward.rewardId.length <= 160).map((reward) => ({ id: reward.id, qty: reward.qty, rewardId: reward.rewardId }))
        : [];
      return true;
    } catch (error) {
      return false;
    }
  }

  exportData() {
    return this.slots.map((slot) => slot ? { id: slot.id, qty: slot.qty } : null);
  }

  importData(slots) {
    const restored = new Array(this.maxSlots).fill(null);
    let restoredWeight = 0;
    if (Array.isArray(slots)) {
      slots.slice(0, this.maxSlots).forEach((slot, index) => {
        if (!slot || !ITEMS[slot.id] || !Number.isSafeInteger(slot.qty) || slot.qty <= 0) return;
        const def = ITEMS[slot.id];
        const weightRoom = Math.max(0, this.maxWeight - restoredWeight);
        const byWeight = def.weight > 0 ? Math.floor((weightRoom + 1e-9) / def.weight) : slot.qty;
        const qty = Math.min(slot.qty, def.stack, byWeight);
        if (qty <= 0) return;
        restored[index] = { id: slot.id, qty };
        restoredWeight += def.weight * qty;
      });
    }
    this.slots = restored;
    this.save();
    this.emit();
  }

  reset() {
    this.slots = new Array(this.maxSlots).fill(null);
    this.seed();
    this.save();
    this.emit();
  }
}
