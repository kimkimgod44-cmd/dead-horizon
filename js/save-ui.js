export class SaveUI {
  constructor(saveSystem, callbacks = {}) {
    this.saveSystem = saveSystem;
    this.callbacks = callbacks;
    this.slotsEl = document.getElementById('save-slots');
    this.statusEl = document.getElementById('save-db-status');
    this.allowSave = false;
  }

  async open(allowSave = false) {
    this.allowSave = allowSave;
    await this.render();
  }

  async render() {
    if (!this.slotsEl) return;
    const saves = await this.saveSystem.list();
    const byId = new Map(saves.map((save) => [save.id, save]));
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
      card.innerHTML = `
        <div class="save-slot-head">
          <span class="save-slot-name">${slot.name}</span>
          <span class="save-slot-state">${save ? 'OCUPADA' : 'VACÍA'}</span>
        </div>
        ${save ? `
          <div class="save-zone">${save.zone || 'ZONA 07'}</div>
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
    if (this.statusEl) this.statusEl.textContent = `Base de datos: IndexedDB · ${saves.length} partida${saves.length === 1 ? '' : 's'} almacenada${saves.length === 1 ? '' : 's'}`;
  }

  bind() {
    this.slotsEl.addEventListener('click', async (event) => {
      const loadBtn = event.target.closest('[data-load]');
      const saveBtn = event.target.closest('[data-save]');
      const deleteBtn = event.target.closest('[data-delete]');
      if (loadBtn) {
        if (this.callbacks.onLoad) await this.callbacks.onLoad(loadBtn.dataset.load);
        await this.render();
      } else if (saveBtn) {
        if (!this.allowSave) return;
        if (this.callbacks.onSave) await this.callbacks.onSave(saveBtn.dataset.save);
        await this.render();
      } else if (deleteBtn) {
        if (this.callbacks.onDelete) await this.callbacks.onDelete(deleteBtn.dataset.delete);
        await this.render();
      }
    });
  }
}
