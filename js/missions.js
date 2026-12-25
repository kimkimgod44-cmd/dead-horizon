import { ITEMS } from './items.js';

export const MISSIONS = [
  {
    id: 'safehouse', title: 'Un techo seguro', type: 'reach',
    desc: 'Llega al Refugio Alpha y asegura el perímetro.',
    objective: 'Alcanza el Refugio Alpha', target: 1,
    rewards: [{ id: 'scrap', qty: 6 }, { id: 'bandage', qty: 2 }]
  },
  {
    id: 'cleanup', title: 'Limpieza del sector', type: 'kill',
    desc: 'Reduce la presencia infectada alrededor del refugio.',
    objective: 'Elimina 10 infectados', target: 10,
    rewards: [{ id: 'ammo_rifle', qty: 30 }, { id: 'food', qty: 1 }]
  },
  {
    id: 'supplies', title: 'Suministros críticos', type: 'collect',
    desc: 'Reúne materiales para fortificar el refugio.',
    objective: 'Consigue 10 de chatarra y 6 de tela', target: 2,
    requirements: [{ id: 'scrap', qty: 10 }, { id: 'cloth', qty: 6 }],
    rewards: [{ id: 'wood', qty: 8 }, { id: 'chemicals', qty: 3 }]
  },
  {
    id: 'fortify', title: 'Fortificar el refugio', type: 'build',
    desc: 'Construye defensas dentro de la zona segura.',
    objective: 'Construye 3 estructuras', target: 3,
    rewards: [{ id: 'electronics', qty: 3 }, { id: 'ammo_shotgun', qty: 8 }]
  },
  {
    id: 'holdout', title: 'Resistir la noche', type: 'horde',
    desc: 'Sobrevive al siguiente asedio de la horda.',
    objective: 'Supera una horda completa', target: 1,
    rewards: [{ id: 'medkit', qty: 2 }, { id: 'ammo_rifle', qty: 60 }, { id: 'scrap', qty: 12 }]
  }
];

export class MissionManager {
  constructor(inventory, onUpdate, onToast) {
    this.inventory = inventory;
    this.onUpdate = onUpdate;
    this.onToast = onToast;
    this.onComplete = null;
    this.index = 0;
    this.progress = 0;
    this.completed = [];
    this.active = MISSIONS[0];
    this.finished = false;
    this.lastHorde = null;
  }

  get tracker() {
    if (this.finished || !this.active) return null;
    return {
      title: this.active.title,
      objective: this.active.objective,
      progress: this.progress,
      target: this.active.target
    };
  }

  reset() {
    this.index = 0;
    this.progress = 0;
    this.completed = [];
    this.active = MISSIONS[0];
    this.finished = false;
    this.notify();
  }

  notify() {
    if (this.onUpdate) this.onUpdate(this);
  }

  advance() {
    const mission = this.active;
    this.completed.push(mission.id);
    for (const reward of mission.rewards) this.inventory.addItem(reward.id, reward.qty);
    if (this.onToast) {
      this.onToast(`MISIÓN COMPLETADA · ${mission.title}. Recompensas recibidas.`, 4200);
    }
    if (this.onComplete) this.onComplete(mission);
    this.index++;
    this.progress = 0;
    if (this.index >= MISSIONS.length) {
      this.finished = true;
      this.active = null;
    } else {
      this.active = MISSIONS[this.index];
    }
    this.notify();
  }

  addProgress(amount = 1) {
    if (!this.active || this.finished) return;
    const delta = Number(amount);
    if (!Number.isFinite(delta) || delta <= 0) return;
    this.progress = Math.min(this.active.target, Math.max(0, this.progress) + Math.floor(delta));
    if (this.progress >= this.active.target) this.advance();
    else this.notify();
  }

  notifyKill(amount = 1) {
    if (this.active?.type === 'kill') this.addProgress(amount);
  }

  notifyShelter(shelterId) {
    if (this.active?.type === 'reach' && shelterId === 'alpha') this.addProgress(1);
  }

  checkInventory() {
    if (this.active?.type !== 'collect') return;
    const done = this.active.requirements.every((req) => this.inventory.count(req.id) >= req.qty);
    if (done) this.addProgress(this.active.target);
  }

  notifyBuild(amount = 1) {
    if (this.active?.type === 'build') this.addProgress(amount);
  }

  notifyHordeEnd() {
    if (this.active?.type === 'horde') this.addProgress(1);
  }

  exportData() {
    return { index: this.index, progress: this.progress, completed: [...this.completed], finished: this.finished };
  }

  importData(data) {
    if (!data || typeof data !== 'object') return;
    const index = Number(data.index);
    this.index = Number.isFinite(index) ? Math.max(0, Math.min(MISSIONS.length, Math.floor(index))) : 0;
    const knownIds = new Set(MISSIONS.map((mission) => mission.id));
    this.completed = Array.isArray(data.completed)
      ? [...new Set(data.completed.filter((id) => typeof id === 'string' && knownIds.has(id)))]
      : [];
    this.finished = data.finished === true || this.index >= MISSIONS.length;
    this.active = this.finished ? null : MISSIONS[this.index];
    const progress = Number(data.progress);
    this.progress = this.active && Number.isFinite(progress)
      ? Math.max(0, Math.min(this.active.target, progress)) : 0;
    this.notify();
  }
}
