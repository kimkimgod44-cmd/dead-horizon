const DB_NAME = 'deadHorizonDB';
const DB_VERSION = 1;
const STORE = 'saves';

export class GameDatabase {
  constructor() {
    this.db = null;
    this.ready = false;
    this.fallbackKey = 'deadHorizon.saves.fallback.v1';
  }

  async init() {
    if (this.ready) return this;
    if (!('indexedDB' in window)) {
      this.ready = true;
      this.fallback = true;
      return this;
    }
    this.db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt');
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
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
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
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
}
