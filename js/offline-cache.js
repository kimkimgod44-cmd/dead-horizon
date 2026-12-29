// Dead Horizon - Guardar el juego en el teléfono: deja los archivos en el almacenamiento
// del navegador para que la próxima vez abra rápido y sin conexión.
(function () {
  'use strict';
  const KEY = 'dh.guardado';
  const CACHE = 'dh-juego-local-v1';
  const byId = (id) => document.getElementById(id);

  function files() {
    const list = new Set(['./', './index.html', './manifest.webmanifest']);
    ['style.css', 'ux-pack.css', 'buttons-layout.css', 'login-v2.css', 'hud-v2.css', 'extras.css']
      .forEach((f) => list.add('./css/' + f));
    const scripts = [
      'main.js','audio.js','weapons.js','player.js','zombie.js','world.js','environment.js','bases.js',
      'items.js','inventory.js','multiplayer-client.js','save-system.js','database.js','auth-client.js',
      'lobby-system.js','game-modes.js','missions.js','skills.js','vehicles.js','effects.js','ui-anim.js',
      'pwa.js','ux-pack.js','detail-pack.js','hud-editor.js','night-dark.js','auto-perf.js','dh-extras.js',
      'detail-everywhere.js','weather-details.js','real-textures.js','bullet-holes.js','blood-walls.js',
      'loading-screen.js','orientation.js','net-indicator.js','chat-ui.js','quickchat.js','voice-chat.js'
    ];
    scripts.forEach((f) => list.add('./js/' + f));
    list.add('./icons/icon-192.png');
    list.add('./icons/icon-512.png');
    return [...list];
  }

  async function store(onProgress) {
    if (!('caches' in window)) return { ok: false, reason: 'sin cache' };
    const cache = await caches.open(CACHE);
    const list = files();
    let done = 0, failed = 0;
    for (const url of list) {
      try {
        const hit = await cache.match(url);
        if (!hit) {
          const res = await fetch(url, { cache: 'reload' });
          if (res.ok) await cache.put(url, res.clone());
          else failed++;
        }
      } catch (e) { failed++; }
      done++;
      if (onProgress) onProgress(done / list.length);
    }
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* sin almacenamiento */ }
    return { ok: true, total: list.length, failed };
  }

  function label(text) {
    const b = byId('btn-dhx-save');
    if (b) b.textContent = text;
  }

  function chip() {
    const row = document.querySelector('.lb-secondary');
    if (!row || byId('btn-dhx-save')) return;
    const b = document.createElement('button');
    b.id = 'btn-dhx-save'; b.type = 'button'; b.className = 'lb-chip';
    const saved = localStorage.getItem(KEY);
    b.textContent = saved ? '▣ Guardado en el teléfono' : '▣ Guardar para jugar sin conexión';
    b.addEventListener('click', async () => {
      if (b.dataset.busy) return;
      b.dataset.busy = '1';
      label('▣ Guardando… 0 %');
      const r = await store((p) => label(`▣ Guardando… ${Math.round(p * 100)} %`));
      delete b.dataset.busy;
      label(r.ok ? '▣ Guardado en el teléfono' : '▣ No se pudo guardar');
      if (r.ok && r.failed) label(`▣ Guardado (${r.total - r.failed}/${r.total})`);
    });
    row.insertBefore(b, row.firstChild);
  }

  function autoSave() {
    // guarda en silencio la primera vez, sin molestar
    if (localStorage.getItem(KEY)) return;
    setTimeout(() => { store(null); }, 6000);
  }

  // registra el service worker desde el inicio para que la carga sin conexión funcione
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    });
  }

  chip();
  autoSave();
  window.__dhSaveLocal = store;
})();
