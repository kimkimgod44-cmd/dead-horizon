import { accountScope, ownsLegacyData } from './account-scope.js';

const LEGACY_DB_NAME = 'deadHorizonDB';
const DB_VERSION = 1;
const STORE = 'saves';

function scopedDatabaseName() {
  const scope = accountScope();
  return scope ? LEGACY_DB_NAME + '_' + scope : LEGACY_DB_NAME;
}

function openDatabase(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('No se pudo abrir la base local.'));
    request.onblocked = () => reject(new Error('La base local está bloqueada por otra pestaña.'));
  });
}

function readAllFrom(db) {
  return new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains(STORE)) return resolve([]);
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

function writeAllTo(db, rows) {
  if (!rows.length) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    rows.forEach((row) => store.put(row));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('No se pudieron migrar las partidas.'));
    tx.onabort = () => reject(tx.error || new Error('Se canceló la migración de partidas.'));
  });
}

export class GameDatabase {
  constructor() {
    this.db = null;
    this.ready = false;
    // account-scope.js ya aplica el sufijo de cuenta a localStorage; no duplicarlo aquí.
    this.fallbackKey = 'deadHorizon.saves.fallback.v1';
    this.dbName = scopedDatabaseName();
  }

  async _migrateLegacySaves() {
    // La base antigua no tenía separación por cuenta. Solo la cuenta identificada
    // como dueña de los datos locales puede heredarlos; nunca se copian a cuentas nuevas.
    if (!accountScope() || !ownsLegacyData()) return;
    const marker = 'deadHorizon.dbMigrated.v1@' + accountScope();
    if (localStorage.getItem(marker) === '1') return;
    let legacy = null;
    try {
      legacy = await openDatabase(LEGACY_DB_NAME);
      const existing = await readAllFrom(this.db);
      if (existing.length === 0) {
        const oldRows = await readAllFrom(legacy);
        if (oldRows.length) await writeAllTo(this.db, oldRows);
      }
      localStorage.setItem(marker, '1');
    } catch (error) {
      // Una migración fallida no debe impedir que el juego abra la base aislada.
      console.warn('No se pudieron migrar las partidas antiguas; se conservaron intactas.', error);
    } finally {
      if (legacy && legacy !== this.db) legacy.close();
    }
  }

  async init() {
    if (this.ready) return this;
    if (!('indexedDB' in window)) {
      this.ready = true;
      this.fallback = true;
      return this;
    }
    this.db = await openDatabase(this.dbName);
    await this._migrateLegacySaves();
    this.ready = true;
    return this;
  }

  async put(save) {
    await this.init();
    if (this.fallback) {
      const all = await this.getAll();
      const filtered = all.filter((item) => item.id !== save.id);
      filtered.push(save);
      localStorage.setItem(this.fallbackKey, JSON.stringify(filtered));
      return save;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(save);
      tx.oncomplete = () => resolve(save);
      tx.onerror = () => reject(tx.error);
    });
  }

  async get(id) {
    await this.init();
    if (this.fallback) return (await this.getAll()).find((item) => item.id === id) || null;
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async getAll() {
    await this.init();
    if (this.fallback) {
      try { return JSON.parse(localStorage.getItem(this.fallbackKey) || '[]'); }
      catch (error) { return []; }
    }
    return readAllFrom(this.db);
  }

  async delete(id) {
    await this.init();
    if (this.fallback) {
      const all = (await this.getAll()).filter((item) => item.id !== id);
      localStorage.setItem(this.fallbackKey, JSON.stringify(all));
      return true;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  close() {
    if (this.db) this.db.close();
    this.db = null;
    this.ready = false;
  }
}
