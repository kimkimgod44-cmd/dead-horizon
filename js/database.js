import { accountScope, ownsLegacyData } from './account-scope.js';
import { assertDatabaseScope } from './database-scope.mjs';

const LEGACY_DB_NAME = 'deadHorizonDB';
const DB_VERSION = 1;
const STORE = 'saves';

function scopedDatabaseName(scope) {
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
    // Una instancia nunca debe cambiar de propietario silenciosamente: el juego
    // debe recargarse al cambiar de cuenta para no leer/escribir la DB anterior.
    this.scope = accountScope();
    // account-scope.js ya aplica el sufijo de cuenta a localStorage; no duplicarlo aquí.
    this.fallbackKey = 'deadHorizon.saves.fallback.v1';
    this.dbName = scopedDatabaseName(this.scope);
  }

  _assertScope() {
    assertDatabaseScope(this.scope, accountScope());
  }

  async _migrateLegacySaves() {
    this._assertScope();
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
        this._assertScope();
        if (oldRows.length) await writeAllTo(this.db, oldRows);
      }
      this._assertScope();
      localStorage.setItem(marker, '1');
    } catch (error) {
      // Una migración fallida no debe impedir que el juego abra la base aislada.
      console.warn('No se pudieron migrar las partidas antiguas; se conservaron intactas.', error);
    } finally {
      if (legacy && legacy !== this.db) legacy.close();
    }
  }

  async init() {
    this._assertScope();
    if (this.ready) return this;
    if (!('indexedDB' in window)) {
      this._assertScope();
      this.ready = true;
      this.fallback = true;
      return this;
    }
    const db = await openDatabase(this.dbName);
    try {
      this._assertScope();
    } catch (error) {
      db.close();
      throw error;
    }
    this.db = db;
    await this._migrateLegacySaves();
    this._assertScope();
    this.ready = true;
    return this;
  }

  async put(save) {
    await this.init();
    this._assertScope();
    if (this.fallback) {
      const all = await this.getAll();
      this._assertScope();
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
    this._assertScope();
    if (this.fallback) {
      const all = await this.getAll();
      this._assertScope();
      return all.find((item) => item.id === id) || null;
    }
    const result = await new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
    this._assertScope();
    return result;
  }

  async getAll() {
    await this.init();
    this._assertScope();
    if (this.fallback) {
      try {
        const rows = JSON.parse(localStorage.getItem(this.fallbackKey) || '[]');
        this._assertScope();
        return rows;
      } catch (error) {
        this._assertScope();
        return [];
      }
    }
    const rows = await readAllFrom(this.db);
    this._assertScope();
    return rows;
  }

  async delete(id) {
    await this.init();
    this._assertScope();
    if (this.fallback) {
      const all = (await this.getAll()).filter((item) => item.id !== id);
      this._assertScope();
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
