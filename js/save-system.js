import { SerialTaskQueue } from './serial-task-queue.mjs';
import { accountScope } from './account-scope.js';
import { getApiBase } from './api-config.js';
export class SaveSystem {
  constructor(game, database) {
    this.game = game;
    this.database = database;
    this._cloudSaveQueue = new SerialTaskQueue();
  }

  snapshot() {
    const game = this.game;
    const character = game.selectedCharacter;
    return {
      version: 1,
      schema: 'dead-horizon-save',
      updatedAt: new Date().toISOString(),
      playTime: Math.round(game.playTime || 0),
      player: {
        x: game.player.position.x,
        y: game.player.position.y,
        z: game.player.position.z,
        rotation: game.player.group.rotation.y,
        health: game.player.health,
        stamina: game.player.stamina,
        character: character.id,
        yaw: game.yaw,
        pitch: game.pitch
      },
      weapons: game.weapons.exportData(),
      melee: game.melee.exportData(),
      inventory: game.inventory.exportData(),
      equipment: game.equipment.exportData(),
      vehicles: game.vehicles.exportData(),
      world: game.environment.exportData(),
      worldGen: game.worldSettings ? { ...game.worldSettings.cfg } : null,
      stats: {
        kills: game.zombies.kills,
        deaths: game.deathCount || 0,
        distance: game.distanceTravelled
      },
      loot: {
        opened: game.loot.exportOpened()
      },
      horde: {
        timer: game.zombies.hordeTimer,
        wave: game.zombies.hordeWave
      },
      missions: game.missions.exportData(),
      bases: game.bases.exportData(),
      crafting: game.crafting.exportData()
    };
  }

  async save(slotId, label) {
    // Captura el progreso actual antes de tomar el snapshot, incluso si el último
    // intervalo periódico de estadísticas todavía no se había ejecutado.
    if (this.game.state === 'playing') {
      this.game.lobby?.recordMatchResult(
        this.game.zombies?.kills || 0,
        this.game.environment?.day || 1,
        Math.round(this.game.playTime || 0),
        { distance: this.game.distanceTravelled || 0 }
      );
    }
    const data = this.snapshot();
    const session = { token: this.token(), scope: accountScope(), apiBase: this.apiBase() };
    data.id = slotId;
    data.label = label;
    data.zone = this.game.world.getZone(this.game.player.position.x, this.game.player.position.z);
    await this.database.put(data);
    this.uploadCloud(data, session);
    return data;
  }

  // ---- nube (cuentas verificadas) ----
  apiBase() {
    return getApiBase();
  }
  token() {
    try { const t = localStorage.getItem('deadHorizon.authToken'); return t === 'test-local' ? null : t; } catch (e) { return null; }
  }
  async uploadCloud(data, session = { token: this.token(), scope: accountScope(), apiBase: this.apiBase() }) {
    // Captura la identidad al crear el snapshot: una tarea en cola nunca toma el token
    // de otra cuenta que haya iniciado sesión mientras esperaba.
    return this._cloudSaveQueue.enqueue(async () => {
      if (!session.token || session.token !== this.token() || session.scope !== accountScope()) return;
      try {
        const response = await fetch(`${session.apiBase}/api/saves/cloud-save`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
          body: JSON.stringify({ slot: data.id, saveData: data })
        });
        // Si el servidor rechaza un guardado antiguo, recupera la versión más reciente
        // únicamente si la sesión sigue perteneciendo a la misma cuenta.
        if (response.status === 409 && session.token === this.token() && session.scope === accountScope()) {
          await this.syncFromCloud();
        }
      } catch (e) { /* sin conexión: se guarda solo en este navegador */ }
    });
  }

  // Baja de la nube las partidas que no estén en este navegador o que sean más nuevas
  async syncFromCloud() {
    const session = { token: this.token(), scope: accountScope(), apiBase: this.apiBase() };
    if (!session.token) return;
    try {
      const res = await fetch(`${session.apiBase}/api/saves/cloud-all`, { headers: { Authorization: `Bearer ${session.token}` } });
      if (!res.ok || session.token !== this.token() || session.scope !== accountScope()) return;
      const { saves } = await res.json();
      if (session.token !== this.token() || session.scope !== accountScope()) return;
      for (const row of saves || []) {
        if (session.token !== this.token() || session.scope !== accountScope()) return;
        const cloud = row.save_data;
        if (!cloud || !cloud.id) continue;
        const local = await this.database.get(cloud.id).catch(() => null);
        if (session.token !== this.token() || session.scope !== accountScope()) return;
        const cloudTime = Date.parse(cloud.updatedAt || row.updated_at || 0) || 0;
        const localTime = local ? (Date.parse(local.updatedAt) || 0) : -1;
        if (!local || cloudTime > localTime) await this.database.put(cloud);
      }
    } catch (e) { /* sin conexión */ }
  }

  async load(slotId) {
    // Una lectura iniciada por una cuenta anterior no debe restaurarse en otra sesión.
    const scope = accountScope();
    const data = await this.database.get(slotId);
    if (scope !== accountScope() || !data) return false;
    this.game.restoreSnapshot(data);
    // La partida guardada ya contiene estos totales: establecerlos como baseline
    // evita contarlos otra vez cuando vuelva a ejecutarse recordMatchResult().
    this.game.lobby?.resetRun({
      kills: this.game.zombies?.kills || 0,
      days: this.game.environment?.day || 0,
      time: Math.round(this.game.playTime || 0),
      distance: this.game.distanceTravelled || 0
    });
    return true;
  }

  async list() {
    const scope = accountScope();
    const saves = await this.database.getAll();
    // Evita que una respuesta tardía pinte partidas de la cuenta anterior.
    if (scope !== accountScope()) return [];
    return saves.sort((a, b) => {
      if (a.id === 'auto') return -1;
      if (b.id === 'auto') return 1;
      return a.id.localeCompare(b.id);
    });
  }

  async delete(slotId) {
    const scope = accountScope();
    const deleted = await this.database.delete(slotId);
    // La operación local pertenece a la base de datos de su cuenta de origen;
    // si la sesión cambió, no informamos éxito en la interfaz de la cuenta nueva.
    return scope === accountScope() ? deleted : false;
  }
}
