// Dead Horizon - Cola offline cifrada anti-manipulación.
// Web: AES-GCM/WebCrypto, clave no extraíble en IndexedDB.
// APK: puente nativo DHNativeVault (AndroidKeyStore AES-GCM) y carpeta
// DeadHorizon dentro del almacenamiento propio de la app.
// Nunca guarda token/contraseña: el token se lee al sincronizar.
(function () {
  'use strict';
  var API = 'https://zombi-servidor.onrender.com';
  var LS_BLOB = 'deadHorizon.offlineVault.v1';
  var MAX_ITEMS = 200, MAX_BYTES = 900000;
  var queue = [], loaded = false, syncing = false, saveChain = Promise.resolve();
  var native = window.DHNativeVault || null;
  var ALLOWED = [
    /^\/api\/stats\/sync$/,
    /^\/api\/data\/cloneXit\.(stats|profileExtra)\.v1$/,
    /^\/api\/saves\/(cloud-save|match-ledger)$/
  ];

  function token() {
    try { var t = localStorage.getItem('deadHorizon.authToken'); return t && t !== 'test-local' ? t : ''; }
    catch (e) { return ''; }
  }
  function accountId() {
    try {
      var u = JSON.parse(localStorage.getItem('deadHorizon.authUser') || 'null');
      return u && (u.id || u.player_id || u.handle || u.username) ? String(u.id || u.player_id || u.handle || u.username) : '';
    } catch (e) { return ''; }
  }
  function b64(buf) {
    var bytes = new Uint8Array(buf), s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(s) {
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('dead-horizon-vault', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function idbGet(key) {
    return idb().then(function (db) { return new Promise(function (res, rej) {
      var q = db.transaction('kv').objectStore('kv').get(key);
      q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); };
    }); });
  }
  function idbPut(key, val) {
    return idb().then(function (db) { return new Promise(function (res, rej) {
      var q = db.transaction('kv', 'readwrite').objectStore('kv').put(val, key);
      q.onsuccess = function () { res(); }; q.onerror = function () { rej(q.error); };
    }); });
  }
  var keyPromise = null;
  function getKey() {
    if (!keyPromise) keyPromise = idbGet('aes-key').then(function (k) {
      if (k) return k;
      return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
        .then(function (nk) { return idbPut('aes-key', nk).then(function () { return nk; }); });
    });
    return keyPromise;
  }
  function encryptWeb(plain) {
    return getKey().then(function (key) {
      var iv = crypto.getRandomValues(new Uint8Array(12));
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(plain))
        .then(function (ct) { return JSON.stringify({ v: 1, alg: 'AES-GCM', iv: b64(iv), ct: b64(ct) }); });
    });
  }
  function decryptWeb(blob) {
    var o = JSON.parse(blob);
    if (!o || o.alg !== 'AES-GCM') throw new Error('vault-format');
    return getKey().then(function (key) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.ct));
    }).then(function (pt) { return new TextDecoder().decode(pt); });
  }
  function persist() {
    var plain = JSON.stringify({ v: 1, savedAt: Date.now(), items: queue });
    saveChain = saveChain.then(function () {
      if (native && native.saveQueue) { native.saveQueue(plain); return; }
      if (!window.crypto || !crypto.subtle) return; // sin cifrado no se guarda en claro
      return encryptWeb(plain).then(function (blob) {
        if (blob.length <= MAX_BYTES) localStorage.setItem(LS_BLOB, blob);
      });
    }).catch(function () {});
    return saveChain;
  }
  function load() {
    if (loaded) return Promise.resolve(queue);
    loaded = true;
    var p;
    try {
      if (native && native.loadQueue) p = Promise.resolve(native.loadQueue() || '');
      else {
        var blob = localStorage.getItem(LS_BLOB);
        p = blob && window.crypto && crypto.subtle ? decryptWeb(blob) : Promise.resolve('');
      }
    } catch (e) { p = Promise.resolve(''); }
    return p.then(function (plain) {
      if (plain) { var o = JSON.parse(plain); if (o && Array.isArray(o.items)) queue = o.items.slice(-MAX_ITEMS); }
      return queue;
    }).catch(function () {
      // Archivo manipulado/corrupto: AES-GCM no autentica -> se descarta, nunca se envía.
      queue = [];
      try { localStorage.removeItem(LS_BLOB); if (native && native.clearQueue) native.clearQueue(); } catch (e) {}
      return queue;
    });
  }
  function allowed(path, method) {
    return (method === 'POST' || method === 'PUT') && ALLOWED.some(function (r) { return r.test(path); });
  }
  function enqueue(path, method, body) {
    method = String(method || 'POST').toUpperCase();
    if (!allowed(path, method)) return Promise.resolve(false);
    var item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      path: path, method: method, body: body || {}, account: accountId(), at: Date.now() };
    // Snapshots idempotentes: conservar solo el más nuevo por ruta+cuenta.
    queue = queue.filter(function (q) { return !(q.path === path && q.account === item.account); });
    queue.push(item); queue = queue.slice(-MAX_ITEMS);
    return persist().then(function () { return true; });
  }
  function snapshot() {
    var stats = {}, extra = null, xp = 0;
    try { stats = JSON.parse(localStorage.getItem('cloneXit.stats.v1') || '{}'); } catch (e) {}
    try { extra = JSON.parse(localStorage.getItem('cloneXit.profileExtra.v1') || 'null'); } catch (e) {}
    try { xp = Number(JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1') || '{}').bonusXp || 0); } catch (e) {}
    var jobs = [enqueue('/api/stats/sync', 'POST',
      { xp: xp, kills: stats.kills || 0, matches: stats.matches || 0, victories: stats.victories || 0 })];
    if (extra && typeof extra === 'object')
      jobs.push(enqueue('/api/data/cloneXit.profileExtra.v1', 'PUT', { value: extra }));
    return Promise.all(jobs);
  }
  function sync() {
    if (syncing || !navigator.onLine || !token()) return Promise.resolve(false);
    syncing = true;
    return load().then(function () {
      var mine = queue.filter(function (q) { return !q.account || q.account === accountId(); });
      var chain = Promise.resolve(), sent = [];
      mine.forEach(function (item) {
        chain = chain.then(function () {
          return fetch(API + item.path, { method: item.method,
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() },
            body: JSON.stringify(item.body) }).then(function (r) {
            if (r.ok) sent.push(item.id);
            else if (r.status >= 400 && r.status < 500 && r.status !== 429) sent.push(item.id); // inválido: no reintentar eternamente
          }).catch(function () {});
        });
      });
      return chain.then(function () {
        if (sent.length) { queue = queue.filter(function (q) { return sent.indexOf(q.id) < 0; }); return persist(); }
      }).then(function () { return sent.length > 0; });
    }).catch(function () { return false; })
      .then(function (r) { syncing = false; return r; });
  }

  // Captura envíos permitidos que fallen por red y los deja en la cola cifrada.
  var rawFetch = window.fetch;
  if (rawFetch && !window.__dhVaultFetch) {
    window.__dhVaultFetch = true;
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      var path = '';
      try { path = new URL(url, location.href).pathname; } catch (e) {}
      return rawFetch.apply(this, arguments).catch(function (err) {
        if (allowed(path, method) && init && typeof init.body === 'string') {
          try { enqueue(path, method, JSON.parse(init.body)); } catch (e) {}
        }
        throw err;
      });
    };
  }

  window.addEventListener('online', function () { setTimeout(sync, 800); });
  window.addEventListener('offline', function () { load().then(snapshot); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) load().then(snapshot); });
  setInterval(function () { if (!navigator.onLine) load().then(snapshot); }, 60000);
  load().then(function () { if (navigator.onLine) setTimeout(sync, 2500); else snapshot(); });
  window.DHOfflineVault = { enqueue: enqueue, snapshot: snapshot, sync: sync,
    pending: function () { return queue.length; }, native: !!native };
})();
