import { ITEMS } from './items.js';

export const STATIONS = {
  field: { name: 'Campo', icon: '⌁' },
  campfire: { name: 'Fogata', icon: '△' },
  workbench: { name: 'Mesa de trabajo', icon: '▤' }
};

export const RECIPES = [
  {
    id: 'bandage', name: 'Vendaje de campo', tier: 1, station: 'field', xp: 8,
    output: { id: 'bandage', qty: 2 }, time: 1.2,
    requirements: [{ id: 'cloth', qty: 2 }, { id: 'herbs', qty: 1 }],
    desc: 'Gasas improvisadas con tela limpia y extracto vegetal.'
  },
  {
    id: 'medkit', name: 'Kit médico', tier: 1, station: 'field', xp: 14,
    output: { id: 'medkit', qty: 1 }, time: 2.2,
    requirements: [{ id: 'cloth', qty: 3 }, { id: 'herbs', qty: 2 }, { id: 'scrap', qty: 1 }],
    desc: 'Suministros de trauma para recuperar 75 puntos de salud.'
  },
  {
    id: 'food', name: 'Ración sellada', tier: 1, station: 'campfire', xp: 10,
    output: { id: 'food', qty: 1 }, time: 1.4,
    requirements: [{ id: 'water', qty: 1 }, { id: 'herbs', qty: 1 }, { id: 'cloth', qty: 1 }],
    desc: 'Comida preparada al fuego para una incursión prolongada.'
  },
  {
    id: 'ammo_pistol', name: 'Munición 9 mm', tier: 1, station: 'field', xp: 9,
    output: { id: 'ammo_pistol', qty: 12 }, time: 1.6,
    requirements: [{ id: 'scrap', qty: 2 }, { id: 'chemicals', qty: 1 }],
    desc: 'Doce cartuchos de pistola ensamblados a mano.'
  },
  {
    id: 'suppressor_kit', name: 'Silenciador universal', tier: 1, station: 'workbench', xp: 30,
    output: { id: 'suppressor_kit', qty: 1 }, time: 4,
    requirements: [{ id: 'scrap', qty: 6 }, { id: 'electronics', qty: 1 }, { id: 'cloth', qty: 2 }],
    desc: 'Tubo con cámaras de expansión y relleno de tela. Se instala al usarlo.'
  },
  {
    id: 'nv_scope', name: 'Mira nocturna', tier: 1, station: 'workbench', xp: 40,
    output: { id: 'nv_scope', qty: 1 }, time: 5,
    requirements: [{ id: 'electronics', qty: 4 }, { id: 'scrap', qty: 5 }, { id: 'chemicals', qty: 2 }, { id: 'cloth', qty: 1 }],
    desc: 'Óptica de visión nocturna con intensificador casero. Se instala al usarla.'
  },
  {
    id: 'ammo_rifle', name: 'Munición 5.56', tier: 1, station: 'workbench', xp: 12,
    output: { id: 'ammo_rifle', qty: 30 }, time: 2.4,
    requirements: [{ id: 'scrap', qty: 3 }, { id: 'chemicals', qty: 2 }],
    desc: 'Treinta cartuchos de fusil con carga recalibrada.'
  },
  {
    id: 'ammo_shotgun', name: 'Cartuchos 12 G', tier: 1, station: 'workbench', xp: 11,
    output: { id: 'ammo_shotgun', qty: 6 }, time: 2.0,
    requirements: [{ id: 'scrap', qty: 2 }, { id: 'chemicals', qty: 2 }, { id: 'cloth', qty: 1 }],
    desc: 'Seis cartuchos de escopeta con taco de tela.'
  },
  {
    id: 'bandage_batch', name: 'Lote de vendajes', tier: 2, station: 'campfire', xp: 22,
    output: { id: 'bandage', qty: 4 }, time: 2.6,
    requirements: [{ id: 'cloth', qty: 6 }, { id: 'herbs', qty: 3 }],
    desc: 'Producción por lotes. Requiere nivel 2 de fabricación.'
  },
  {
    id: 'medkit_batch', name: 'Kit de trauma doble', tier: 2, station: 'workbench', xp: 30,
    output: { id: 'medkit', qty: 2 }, time: 3.3,
    requirements: [{ id: 'cloth', qty: 5 }, { id: 'herbs', qty: 4 }, { id: 'scrap', qty: 2 }],
    desc: 'Dos kits médicos ensamblados con vendajes reforzados.'
  },
  {
    id: 'ammo_rifle_ap', name: 'Munición 5.56 AP', tier: 2, station: 'workbench', xp: 26,
    output: { id: 'ammo_rifle', qty: 45 }, time: 3.1,
    requirements: [{ id: 'scrap', qty: 4 }, { id: 'chemicals', qty: 3 }],
    desc: 'Lote de alta densidad con proyectil perforante.'
  },
  {
    id: 'ration_pack', name: 'Pack de raciones', tier: 2, station: 'campfire', xp: 24,
    output: { id: 'food', qty: 3 }, time: 3.0,
    requirements: [{ id: 'water', qty: 2 }, { id: 'herbs', qty: 2 }, { id: 'cloth', qty: 2 }],
    desc: 'Tres raciones selladas para una expedición larga.'
  },
  {
    id: 'ammo_pistol_match', name: '9 mm de precisión', tier: 3, station: 'workbench', xp: 40,
    output: { id: 'ammo_pistol', qty: 24 }, time: 3.4,
    requirements: [{ id: 'scrap', qty: 3 }, { id: 'chemicals', qty: 2 }],
    desc: 'Munición seleccionada. Requiere nivel 5 de fabricación.'
  },
  {
    id: 'ammo_shotgun_heavy', name: '12 G de asedio', tier: 3, station: 'workbench', xp: 46,
    output: { id: 'ammo_shotgun', qty: 12 }, time: 3.7,
    requirements: [{ id: 'scrap', qty: 4 }, { id: 'chemicals', qty: 4 }, { id: 'cloth', qty: 2 }],
    desc: 'Carga pesada para detener brutos y abrir paso.'
  }
];

export const SALVAGE = {
  bandage: [{ id: 'cloth', qty: 1 }],
  medkit: [{ id: 'cloth', qty: 2 }, { id: 'herbs', qty: 1 }],
  food: [{ id: 'water', qty: 1 }],
  ammo_pistol: [{ id: 'scrap', qty: 1 }],
  ammo_rifle: [{ id: 'scrap', qty: 1 }, { id: 'chemicals', qty: 1 }],
  ammo_shotgun: [{ id: 'scrap', qty: 1 }, { id: 'cloth', qty: 1 }]
};

export class CraftingSystem {
  constructor(inventory) {
    this.inventory = inventory;
    this.level = 1;
    this.xp = 0;
    this.stations = new Set(['field']);
    this.onLevelUp = null;
  }

  get xpToNext() {
    return this.level * 70;
  }

  get levelProgress() {
    return Math.min(1, this.xp / this.xpToNext);
  }

  setStations(stations) {
    this.stations = new Set(['field', ...stations]);
  }

  hasStation(recipe) {
    return this.stations.has(recipe.station);
  }

  isUnlocked(recipe) {
    return recipe.tier <= Math.ceil(this.level / 2);
  }

  canCraft(recipe) {
    return this.hasStation(recipe) && this.isUnlocked(recipe) &&
      recipe.requirements.every((req) => this.inventory.count(req.id) >= req.qty);
  }

  missing(recipe) {
    return recipe.requirements.filter((req) => this.inventory.count(req.id) < req.qty)
      .map((req) => ({ ...req, missing: req.qty - this.inventory.count(req.id) }));
  }

  craftTime(recipe) {
    return recipe.time * Math.max(0.55, 1 - (this.level - 1) * 0.045);
  }

  start(recipe) {
    if (!this.canCraft(recipe) || !this.inventory.canAdd(recipe.output.id, recipe.output.qty)) return false;
    for (const req of recipe.requirements) this.inventory.removeItem(req.id, req.qty);
    return true;
  }

  rollQuality() {
    const roll = Math.random() + Math.min(0.18, this.level * 0.018);
    if (roll > 1.08) return { id: 'master', name: 'Maestro', bonus: 2, color: '#ffd453' };
    if (roll > 0.82) return { id: 'refined', name: 'Refinado', bonus: 1, color: '#7ee8ff' };
    return { id: 'common', name: 'Común', bonus: 0, color: '#a9b6a8' };
  }

  finish(recipe) {
    const quality = this.rollQuality();
    const qty = recipe.output.qty + quality.bonus;
    const added = this.inventory.addItem(recipe.output.id, qty);
    const xpGain = (recipe.xp || 10) + (quality.id === 'master' ? 12 : quality.id === 'refined' ? 5 : 0);
    this.addXp(xpGain);
    return { added, quality, qty, xp: xpGain };
  }

  addXp(amount) {
    this.xp += amount;
    let leveled = false;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      leveled = true;
    }
    if (leveled && this.onLevelUp) this.onLevelUp(this.level);
    return leveled;
  }

  canDisassemble(itemId) {
    return Boolean(SALVAGE[itemId]);
  }

  disassemble(itemId) {
    const yields = SALVAGE[itemId];
    if (!yields || this.inventory.count(itemId) < 1) return null;
    if (!yields.every((entry) => this.inventory.canAdd(entry.id, entry.qty))) return { error: 'space' };
    this.inventory.removeItem(itemId, 1);
    for (const entry of yields) this.inventory.addItem(entry.id, entry.qty);
    this.addXp(3);
    return { yields };
  }

  exportData() {
    return { level: this.level, xp: this.xp };
  }

  importData(data) {
    if (!data) return;
    this.level = Math.max(1, Number(data.level) || 1);
    this.xp = Math.max(0, Number(data.xp) || 0);
  }
}

export function recipeName(id) {
  return ITEMS[id]?.name || id;
}
