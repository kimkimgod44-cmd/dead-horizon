import { SerialTaskQueue } from './serial-task-queue.mjs';
import { accountScope } from './account-scope.js';
import { getApiBase } from './api-config.js';
import { compareSaveProgress } from './save-conflict.mjs';
import { trackTelemetry } from './telemetry.js';
import { createScopedLock } from './scoped-lock.mjs';
import { createCheckpointGate } from './checkpoint-gate.mjs';
export class SaveSystem {
  constructor(game, database) {
    this.game = game;
    this.database = database;
    this._cloudSaveQueue = new SerialTaskQueue();
    this._syncingCloud = createScopedLock();
    this._lastSyncStatus = '';
    this._checkpointGate = createCheckpointGate();
    this._onlineHandler = () => { if (navigator.onLine !== false) this.syncFromCloud(); };
    this._visibleHandler = () => {
      if (document.hidden) this.checkpoint();
      else if (navigator.onLine !== false) this.syncFromCloud();
    };
    this._pageHideHandler = () => this.checkpoint();
    window.addEventListener('online', this._onlineHandler);
    window.addEventListener('pagehide', this._pageHideHandler);
    document.addEventListener('visibilitychange', this._visibleHandler);
  }


  // Punto de recuperación adicional al cambiar de app/pestaña o cerrar la página.
  // Es de mejor esfuerzo: el guardado periódico sigue siendo la protección principal.
  checkpoint() {
    return this._checkpointGate.run(async () => {
      if (this.game.state !== 'playing') return false;
      try {
        await this.save('auto', 'Autoguardado');
        return true;
      } catch (error) {
        this.setSyncStatus('error', error);
        return false;
      }
    });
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
    if (session.scope === accountScope()) this._notifySavesUpdated('local-save');
    // La escritura pertenece a la base de la sesión que la inició. Si la cuenta
    // cambió mientras IndexedDB terminaba, no alteramos el estado de la sesión nueva.
    if (session.token && session.token === this.token() && session.scope === accountScope()) {
      this.setSyncStatus('pending');
      this.uploadCloud(data, session);
    }
    return data;
  }

  _notifySavesUpdated(reason = 'sync') {
    try {
      window.dispatchEvent(new CustomEvent('deadHorizon:saves-updated', {
        detail: { reason, scope: accountScope() }
      }));
    } catch (_) {}
  }

  // ---- nube (cuentas verificadas) ----
  apiBase() {
    return getApiBase();
  }
  token() {
    try { const t = localStorage.getItem('deadHorizon.authToken'); return t === 'test-local' ? null : t; } catch (e) { return null; }
  }
  setSyncStatus(status, error = null) {
    const previous = this._lastSyncStatus;
    this._lastSyncStatus = status;
    if ((status === 'offline' || status === 'error') && previous !== status) {
      trackTelemetry('save_failure', { category: status === 'offline' ? 'offline' : 'server' });
    }
    try {
      window.dispatchEvent(new CustomEvent('deadHorizon:save-status', {
        // Etiqueta con el propietario inmutable de esta instancia, no con la
        // cuenta activa en el momento de terminar una operación asíncrona.
        detail: {
          status,
          scope: this.database?.scope ?? null,
          message: error ? String(error.message || error).slice(0, 180) : ''
        }
      }));
    } catch (_) {}
    if (status === 'offline' && this.game.depth3?.showToast) {
      this.game.depth3.showToast('Sin conexión: el progreso quedó guardado en este dispositivo. Se reintentará al volver la conexión.', 5200);
    }
  }

  async uploadCloud(data, session = { token: this.token(), scope: accountScope(), apiBase: this.apiBase() }, resolveConflict = true) {
    const outcome = await this._cloudSaveQueue.enqueue(async () => {
      if (!session.token || session.token !== this.token() || session.scope !== accountScope()) return { stale: true };
      let lastError = null;
      const isCurrentSession = () => session.token === this.token() && session.scope === accountScope();
      for (let attempt = 0; attempt < 3; attempt++) {
        if (!isCurrentSession()) return { stale: true };
        try {
          const response = await fetch(`${session.apiBase}/api/saves/cloud-save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
            body: JSON.stringify({ slot: data.id, saveData: data })
          });
          if (!isCurrentSession()) return { stale: true };
          if (response.status === 409) return { conflict: true };
          if (!response.ok) {
            const body = await response.json().catch(() => ({}));
            if (!isCurrentSession()) return { stale: true };
            const error = new Error(body.error || `No se pudo sincronizar (HTTP ${response.status}).`);
            error.status = response.status;
            if (response.status < 500 && response.status !== 429) return { error };
            throw error;
          }
          return { ok: true };
        } catch (error) {
          if (!isCurrentSession()) return { stale: true };
          lastError = error;
          if (attempt < 2) {
            await new Promise((resolve) => setTimeout(resolve, 500 * (2 ** attempt)));
            if (!isCurrentSession()) return { stale: true };
          }
        }
      }
      return isCurrentSession() ? { error: lastError || new Error('No se pudo sincronizar.') } : { stale: true };
    });
    if (session.token !== this.token() || session.scope !== accountScope() || outcome?.stale) return false;
    if (outcome?.ok) { this.setSyncStatus('synced'); return true; }
    if (outcome?.conflict) {
      this.setSyncStatus('conflict');
      if (resolveConflict) await this.syncFromCloud();
      return false;
    }
    this.setSyncStatus(outcome?.error?.status ? 'error' : 'offline', outcome?.error);
    return false;
  }

  // Resuelve conflictos por progreso y, si empatan, por fecha de actualización.
  async syncFromCloud({ uploadLocal = true } = {}) {
    const session = { token: this.token(), scope: accountScope(), apiBase: this.apiBase() };
    if (!session.token || !this._syncingCloud.acquire(session.scope)) return false;
    let allUploaded = true;
    let savesChanged = false;
    try {
      const res = await fetch(`${session.apiBase}/api/saves/cloud-all`, {
        headers: { Authorization: `Bearer ${session.token}` }
      });
      if (!res.ok) throw new Error(`No se pudieron consultar los guardados (HTTP ${res.status}).`);
      const { saves } = await res.json();
      if (session.token !== this.token() || session.scope !== accountScope()) return false;
      const localRows = await this.database.getAll();
      if (session.token !== this.token() || session.scope !== accountScope()) return false;
      const localById = new Map(localRows.map((row) => [row.id, row]));
      const cloudById = new Map();

      for (const row of saves || []) {
        if (session.token !== this.token() || session.scope !== accountScope()) return false;
        let cloud = row.save_data;
        if (typeof cloud === 'string') { try { cloud = JSON.parse(cloud); } catch (_) { continue; } }
        if (!cloud || !cloud.id) continue;
        if (!cloud.updatedAt && row.updated_at) cloud.updatedAt = row.updated_at;
        cloudById.set(cloud.id, cloud);
        const local = localById.get(cloud.id);
        if (!local || compareSaveProgress(local, cloud) < 0) {
          await this.database.put(cloud);
          if (session.token !== this.token() || session.scope !== accountScope()) return false;
          savesChanged = true;
          continue;
        }
        if (uploadLocal) {
          const winner = { ...local, updatedAt: new Date().toISOString() };
          await this.database.put(winner);
          if (session.token !== this.token() || session.scope !== accountScope()) return false;
          savesChanged = true;
          if (!await this.uploadCloud(winner, session, false)) allUploaded = false;
        }
      }

      if (uploadLocal) {
        for (const local of localRows) {
          if (session.token !== this.token() || session.scope !== accountScope()) return false;
          if (cloudById.has(local.id)) continue;
          if (!await this.uploadCloud(local, session, false)) allUploaded = false;
        }
      }
      if (savesChanged) this._notifySavesUpdated('cloud-sync');
      if (allUploaded) this.setSyncStatus('synced');
      else this.setSyncStatus('conflict');
      return allUploaded;
    } catch (error) {
      if (session.token === this.token() && session.scope === accountScope()) this.setSyncStatus('offline', error);
      return false;
    } finally {
      this._syncingCloud.release(session.scope);
    }
  }

  async load(slotId) {
    // Una lectura iniciada por una cuenta anterior no debe restaurarse en otra sesión.
    const scope = accountScope();
    const data = await this.database.get(slotId);
    if (scope !== accountScope() || !data) return false;
    this.game.restoreSnapshot(data);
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
    if (deleted && scope === accountScope()) this._notifySavesUpdated('local-delete');
    // La operación local pertenece a la base de datos de su cuenta de origen;
    // si la sesión cambió, no informamos éxito en la interfaz de la cuenta nueva.
    return scope === accountScope() ? deleted : false;
  }
}
