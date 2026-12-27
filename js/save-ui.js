export class SaveUI {
  constructor(saveSystem, callbacks = {}) {
    this.saveSystem = saveSystem;
    this.callbacks = callbacks;
    this.slotsEl = document.getElementById('save-slots');
    this.statusEl = document.getElementById('save-db-status');
    this.allowSave = false;
    this.isOpen = false;
    this._renderVersion = 0;
    this._storageCount = 0;
    this._busy = false;
    this._status = saveSystem._lastSyncStatus || 'pending';
    window.addEventListener('deadHorizon:saves-updated', (event) => {
      // Ignora eventos tardíos de otra sesión/cuenta.
      if (!this.isOpen || this._busy || event.detail?.scope !== this.saveSystem.database.scope) return;
      this.render();
    });
    window.addEventListener('deadHorizon:save-status', (event) => {
      // Un resultado tardío de una instancia anterior no debe pintar el estado
      // de sincronización de la cuenta que esté abierta ahora.
      if (event.detail?.scope !== this.saveSystem.database.scope) return;
      this._status = event.detail?.status || 'pending';
      this.paintStatus();
    });
  }

  async open(allowSave = false) {
    this.allowSave = allowSave;
    this.isOpen = true;
    await this.render();
  }

  close() {
    this.isOpen = false;
    this._renderVersion++;
  }

  paintStatus() {
    if (!this.statusEl) return;
    const labels = {
      pending: 'sincronización pendiente',
      synced: 'nube sincronizada',
      offline: 'sin conexión · guardado local',
      error: 'error de sincronización · guardado local',
      conflict: 'revisando diferencias',
      guest: 'solo almacenamiento local'
    };
    const label = labels[this._status] || 'estado de sincronización desconocido';
    this.statusEl.textContent = `IndexedDB · ${this._storageCount} partida${this._storageCount === 1 ? '' : 's'} · ${label}`;
    this.statusEl.dataset.syncStatus = this._status;
  }

  async render() {
    if (!this.slotsEl || !this.isOpen) return;
    const version = ++this._renderVersion;
    let saves;
    try {
      saves = await this.saveSystem.list();
    } catch (error) {
      if (!this.isOpen || version !== this._renderVersion) return;
      this.slotsEl.textContent = 'No se pudieron leer las partidas locales. Tus datos no se han eliminado; vuelve a intentarlo.';
      this._status = 'error';
      this.paintStatus();
      if (this.statusEl) this.statusEl.title = String(error?.message || error).slice(0, 180);
      return;
    }
    if (!this.isOpen || version !== this._renderVersion) return;
    const byId = new Map(saves.map((save) => [save.id, save]));
    this._storageCount = saves.length;
    this.slotsEl.innerHTML = '';
    const slots = [
      { id: 'auto', name: 'AUTOGUARDADO', manual: false },
      { id: 'slot1', name: 'RANURA 01', manual: true },
      { id: 'slot2', name: 'RANURA 02', manual: true },
      { id: 'slot3', name: 'RANURA 03', manual: true }
    ];
    for (const slot of slots) {
      const save = byId.get(slot.id);
      const card = document.createElement('div');
      card.className = 'save-slot' + (save ? ' has-data' : ' empty');
      const date = save ? new Date(save.updatedAt).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '';
      const minutes = save ? Math.floor(save.playTime / 60) : 0;
      const seconds = save ? save.playTime % 60 : 0;
      const zone = save ? String(save.zone || 'ZONA 07').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) : '';
      card.innerHTML = `
        <div class="save-slot-head">
          <span class="save-slot-name">${slot.name}</span>
          <span class="save-slot-state">${save ? 'OCUPADA' : 'VACÍA'}</span>
        </div>
        ${save ? `
          <div class="save-zone">${zone}</div>
          <div class="save-details">
            <span>${date}</span>
            <span>${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')} de juego</span>
            <span>${save.stats?.kills || 0} eliminaciones</span>
          </div>
          <div class="save-actions">
            <button class="btn primary" data-load="${slot.id}">CARGAR</button>
            ${slot.manual && this.allowSave ? `<button class="btn" data-save="${slot.id}">SOBRESCRIBIR</button>` : ''}
            <button class="btn danger" data-delete="${slot.id}">ELIMINAR</button>
          </div>`
        : `<div class="save-empty-copy">Sin datos guardados.</div>
           <div class="save-actions">${slot.manual && this.allowSave ? `<button class="btn primary" data-save="${slot.id}">GUARDAR AQUÍ</button>` : '<span class="save-locked">La ranura automática se crea al jugar.</span>'}</div>`}
      `;
      this.slotsEl.appendChild(card);
    }
    this.paintStatus();
  }

  bind() {
    if (!this.slotsEl || this._bound) return;
    this._bound = true;
    this.slotsEl.addEventListener('click', async (event) => {
      if (this._busy) return;
      const loadBtn = event.target.closest('[data-load]');
      const saveBtn = event.target.closest('[data-save]');
      const deleteBtn = event.target.closest('[data-delete]');
      if (!loadBtn && !saveBtn && !deleteBtn) return;
      if (saveBtn && !this.allowSave) return;
      this._busy = true;
      this.slotsEl.querySelectorAll('button').forEach((button) => { button.disabled = true; });
      try {
        if (loadBtn && this.callbacks.onLoad) await this.callbacks.onLoad(loadBtn.dataset.load);
        else if (saveBtn && this.callbacks.onSave) await this.callbacks.onSave(saveBtn.dataset.save);
        else if (deleteBtn && this.callbacks.onDelete) await this.callbacks.onDelete(deleteBtn.dataset.delete);
      } finally {
        this._busy = false;
        if (this.isOpen) await this.render();
      }
    });
  }
}
