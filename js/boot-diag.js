/* Dead Horizon - Diagnóstico de arranque y registro de errores. En el panel 🧾 hay dos apartados: Diagnóstico y Errores */
(function () {
  var KEY = 'dh.diag.cur', PREV = 'dh.diag.prev', ERRK = 'dh.errors.v1';
  var t0 = performance.now();
  var cur = { v: 1, ua: navigator.userAgent, cores: navigator.hardwareConcurrency || 0, mem: navigator.deviceMemory || 0, dpr: window.devicePixelRatio || 1, scr: screen.width + 'x' + screen.height, gpu: '', clean: false, start: new Date().toISOString(), ev: [], stalls: [], maxStall: 0, last: 0, step: 'inicio', screen: '', state: '', fps: 0, heap: 0 };
  var prev = null;
  try { prev = JSON.parse(localStorage.getItem(KEY) || 'null'); if (prev) localStorage.setItem(PREV, JSON.stringify(prev)); } catch (e) { /* sin almacenamiento */ }
  function now() { return Math.round(performance.now() - t0); }
  function log(msg) { cur.ev.push(now() + ' ms · ' + msg); if (cur.ev.length > 70) cur.ev.splice(0, cur.ev.length - 70); }
  function save() { try { cur.last = now(); localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) { /* lleno */ } }
  window.__diag = { log: log, step: function (s) { cur.step = s; log('paso: ' + s); save(); } };
  try {
    var c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) { var ext = gl.getExtension('WEBGL_debug_renderer_info'); cur.gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'sin dato'; var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); }
  } catch (e) { cur.gpu = 'error'; }
  log('script de diagnóstico listo');

  // ---------- ERRORES (apartado aparte; se guardan en el teléfono entre sesiones) ----------
  var errs = [];
  try { errs = JSON.parse(localStorage.getItem(ERRK) || '[]') || []; } catch (e) { errs = []; }
  function saveErrs() { try { localStorage.setItem(ERRK, JSON.stringify(errs.slice(-30))); } catch (e) { /* lleno */ } }
  function describe(x) {
    if (x == null) return '(sin detalle)';
    if (typeof x === 'string') return x;
    if (x.message) return String(x.message);
    try { return JSON.stringify(x).slice(0, 300); } catch (e) { return String(x); }
  }
  function showOnBoot(msg) {
    var label = document.getElementById('boot-label'), boot = document.getElementById('screen-boot');
    if (label && boot && boot.classList.contains('active')) label.textContent = 'Error: ' + msg.slice(0, 120) + ' · toca 🧾';
  }
  var lastKey = '', lastAt = 0;
  function recordError(source, x) {
    var msg = describe(x), key = source + '|' + msg, stamp = Date.now();
    if (key === lastKey && stamp - lastAt < 1500) return;
    lastKey = key; lastAt = stamp;
    var existing = null;
    for (var i = errs.length - 1; i >= 0; i--) { if (errs[i].key === key) { existing = errs[i]; break; } }
    if (existing) {
      existing.n = (existing.n || 1) + 1;
      existing.t = new Date().toISOString();
      saveErrs(); updateBadge();
      return;
    }
    var st = (x && x.stack) ? String(x.stack).split('\n').slice(0, 5).join(' | ').slice(0, 500) : '';
    var scr = '', ver = '';
    try { var a = document.querySelector('.screen.active'); scr = a ? a.id : ''; var bt = document.getElementById('build-tag'); ver = bt ? bt.textContent : ''; } catch (e) { /* sin DOM */ }
    errs.push({ t: new Date().toISOString(), src: source, msg: msg.slice(0, 300), st: st, scr: scr, ver: ver, ua: navigator.userAgent.slice(0, 120), key: key, n: 1 });
    saveErrs();
    showOnBoot(msg);
    updateBadge();
  }
  var origConsoleError = console.error;
  console.error = function () {
    try {
      var first = arguments[0];
      recordError('console.error', first instanceof Error ? first : Array.prototype.slice.call(arguments).map(describe).join(' '));
    } catch (e) { /* nunca romper la consola */ }
    return origConsoleError.apply(console, arguments);
  };
  window.__dhReportError = recordError;

  window.addEventListener('error', function (e) {
    var where = String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0);
    recordError('error ' + where, e.error || e.message);
  });
  window.addEventListener('unhandledrejection', function (e) { recordError('promesa sin manejar', e.reason); });

  // ---------- DIAGNÓSTICO DE SESIÓN (rendimiento, pantalla, último paso) ----------
  window.addEventListener('error', function (e) { log('ERROR ' + (e.message || '') + ' ' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || '')); save(); });
  window.addEventListener('unhandledrejection', function (e) { log('PROMESA ' + String((e.reason && e.reason.message) || e.reason).slice(0, 120)); save(); });
  document.addEventListener('webglcontextlost', function (e) { log('CONTEXTO WEBGL PERDIDO (' + ((e.target && e.target.id) || 'canvas') + ')'); save(); }, true);
  document.addEventListener('visibilitychange', function () { log('visibilidad: ' + document.visibilityState); save(); });
  window.addEventListener('pagehide', function () { cur.clean = true; log('cierre normal'); save(); });
  try {
    new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (en) {
        var d = Math.round(en.duration);
        if (d > cur.maxStall) cur.maxStall = d;
        if (d >= 200) { cur.stalls.push(Math.round(en.startTime - t0) + ' ms: bloqueo de ' + d + ' ms'); if (cur.stalls.length > 25) cur.stalls.shift(); }
      });
    }).observe({ entryTypes: ['longtask'] });
  } catch (e) { /* sin longtask */ }
  var frames = 0, lastFps = performance.now();
  (function raf() { frames++; requestAnimationFrame(raf); })();
  var lastBeat = performance.now();
  setInterval(function () {
    var n = performance.now(), gap = n - lastBeat; lastBeat = n;
    if (gap > 1500) { cur.stalls.push(now() + ' ms: el navegador no respondió durante ' + Math.round(gap) + ' ms'); if (cur.stalls.length > 25) cur.stalls.shift(); }
    cur.fps = Math.round(frames * 1000 / Math.max(1, n - lastFps)); frames = 0; lastFps = n;
    var a = document.querySelector('.screen.active'); cur.screen = a ? a.id : '';
    var g = window.__cloneXit; cur.state = g ? g.state : '';
    cur.heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0;
    save();
  }, 5000);
  save();

  // El juego solo arranca cuando el usuario pulsa Jugar o Iniciar sesión en la landing.
  // El cargador de index.html es el único responsable de importar main.js.
  window.addEventListener('dh:game-launch', function () {
    var startedAt = performance.now();
    var timeoutMs = /Android/i.test(navigator.userAgent) ? 45000 : 30000;
    log('inicio del juego solicitado desde la página principal');
    if (window.__diag && window.__diag.step) window.__diag.step('carga de main.js');
    setTimeout(function () {
      if (!window.__cloneXit && performance.now() - startedAt >= timeoutMs) {
        recordError('arranque', 'El juego no se creó tras ' + Math.round(timeoutMs / 1000) + ' s desde que se pulsó Jugar.');
        var boot = document.getElementById('screen-boot');
        if (boot && !document.getElementById('boot-timeout-retry')) {
          var retry = document.createElement('button');
          retry.id = 'boot-timeout-retry';
          retry.type = 'button';
          retry.className = 'btn primary';
          retry.textContent = 'VOLVER A LA PÁGINA Y REINTENTAR';
          retry.style.marginTop = '18px';
          retry.addEventListener('click', function () { window.location.reload(); });
          boot.appendChild(retry);
        }
      }
    }, timeoutMs);
  });

  function report(r) {
    if (!r) return 'Sin datos de la sesión anterior.';
    var esPrueba = location.hostname.indexOf('dead-horizon-web-test') === 0;
    var bt = document.getElementById('build-tag');
    var cabecera = esPrueba ? ['Web: PRUEBA · Costa Ceniza', 'Build: ' + (bt ? bt.textContent : 'sin etiqueta') + ' · ' + location.hostname] : [];
    return ['DIAGNÓSTICO Dead Horizon'].concat(cabecera, ['Inicio: ' + r.start, 'Cierre normal: ' + (r.clean ? 'sí' : 'NO (se trabó o se cerró a la fuerza)'),
      'Duró: ' + Math.round((r.last || 0) / 1000) + ' s', 'Último paso: ' + r.step, 'Pantalla: ' + r.screen + ' · estado: ' + r.state,
      'FPS al final: ' + r.fps + ' · memoria JS: ' + r.heap + ' MB', 'Bloqueo más largo: ' + r.maxStall + ' ms',
      'GPU: ' + r.gpu, 'Equipo: ' + r.cores + ' núcleos · ' + r.mem + ' GB · pantalla ' + r.scr + ' · x' + r.dpr, 'Navegador: ' + r.ua,
      '--- bloqueos ---'], r.stalls.length ? r.stalls : ['(ninguno)'], ['--- últimos eventos ---'], r.ev.slice(-30)).join('\n');
  }
  function errorsReport() {
    if (!errs.length) return 'ERRORES\nNo hay errores registrados en este teléfono.';
    return ['ERRORES (' + errs.length + ', del más nuevo al más antiguo)'].concat(errs.slice().reverse().map(function (e) {
      return '[' + e.t + '] ' + e.src + ': ' + e.msg + ((e.n || 1) > 1 ? ' (×' + e.n + ')' : '') + '\n   pantalla: ' + e.scr + ' · ' + e.ver + '\n   ' + e.st;
    })).join('\n\n');
  }
  var btn = null, badge = null, errBtn = null, viewBtn = null, box = null, ta = null, view = 'cur';
  function updateBadge() {
    if (badge) badge.style.display = errs.length ? 'block' : 'none';
    if (errBtn) errBtn.textContent = 'Errores (' + errs.length + ')';
  }
  function paint() {
    var p = null; try { p = JSON.parse(localStorage.getItem(PREV) || 'null'); } catch (e) { /* nada */ }
    if (view === 'err') ta.value = errorsReport();
    else if (view === 'prev') ta.value = 'DIAGNÓSTICO · SESIÓN ANTERIOR\n' + report(p);
    else ta.value = 'DIAGNÓSTICO · SESIÓN ACTUAL\n' + report(cur);
    if (viewBtn) viewBtn.textContent = view === 'prev' ? 'Ver sesión actual' : 'Ver sesión anterior';
    updateBadge();
  }
  function ui() {
    btn = document.createElement('button');
    btn.id = 'dh-diag-btn'; btn.textContent = '🧾'; btn.setAttribute('aria-label', 'Diagnóstico y errores');
    btn.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:2147483000;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(10,14,12,.7);color:#fff;font-size:18px;opacity:.85;padding:0';
    badge = document.createElement('span');
    badge.style.cssText = 'position:absolute;top:-2px;right:-2px;width:10px;height:10px;border-radius:50%;background:#ff4d3d;display:none';
    btn.appendChild(badge);
    box = document.createElement('div'); box.id = 'dh-diag-box';
    box.style.cssText = 'position:fixed;inset:8% 6%;z-index:2147483001;display:none;flex-direction:column;gap:8px;padding:12px;border-radius:12px;background:rgba(8,12,10,.97);border:1px solid #3dff7a;color:#cfe;font:11px/1.35 monospace';
    ta = document.createElement('textarea'); ta.readOnly = true; ta.style.cssText = 'flex:1;background:#050807;color:#cfe;border:1px solid #234;border-radius:8px;font:10px/1.3 monospace;padding:8px;resize:none';
    var row = document.createElement('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px';
    function mk(t, f) { var b = document.createElement('button'); b.textContent = t; b.style.cssText = 'flex:1 1 30%;padding:9px;border-radius:8px;border:0;background:#c7ff3d;color:#0b1008;font-weight:700'; b.onclick = f; row.appendChild(b); return b; }
    viewBtn = mk('Ver sesión anterior', function () { view = view === 'prev' ? 'cur' : 'prev'; paint(); });
    errBtn = mk('Errores', function () { view = 'err'; paint(); });
    mk('Copiar', function () { try { navigator.clipboard.writeText(ta.value); } catch (e) { ta.select(); document.execCommand('copy'); } this.textContent = '✓ Copiado'; var s = this; setTimeout(function () { s.textContent = 'Copiar'; }, 1500); });
    mk('Borrar errores', function () { errs = []; saveErrs(); view = 'err'; paint(); });
    var restartBtn = mk('Reiniciar / actualizar web', function () {
      restartBtn.disabled = true; restartBtn.textContent = 'Limpiando caché…';
      log('reinicio web pedido desde diagnóstico: limpiando caché SW'); save();
      var jobs = [];
      try {
        if ('serviceWorker' in navigator) jobs.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
          return Promise.all(regs.map(function (r) { return r.unregister(); }));
        }));
      } catch (e) { /* sin SW */ }
      try {
        if ('caches' in window) jobs.push(caches.keys().then(function (keys) {
          return Promise.all(keys.map(function (k) { return caches.delete(k); }));
        }));
      } catch (e) { /* sin Cache Storage */ }
      // No se toca localStorage/IndexedDB: sesión, progreso y cola offline se quedan.
      Promise.all(jobs).catch(function () { /* recargar igual */ }).then(function () {
        var url = new URL(window.location.href);
        url.searchParams.set('dh-update', Date.now().toString(36));
        window.location.replace(url.toString());
      });
    });
    restartBtn.id = 'dh-diag-restart';
    mk('Cerrar', function () { box.style.display = 'none'; try { delete document.body.dataset.dhModal; } catch (e) {} });
    box.appendChild(ta); box.appendChild(row);
    btn.onclick = function () { paint(); box.style.display = 'flex'; try { document.body.dataset.dhModal = 'diag'; } catch (e) {} };
    document.body.appendChild(btn); document.body.appendChild(box);
    updateBadge();
    var tipText = errs.length ? 'Se registraron errores en el juego. Toca 🧾 → Errores para verlos.'
      : (prev && !prev.clean && prev.last > 1500) ? 'La vez anterior el juego se trabó. Toca 🧾 y copia el reporte.' : '';
    if (tipText) {
      var tip = document.createElement('div');
      tip.textContent = tipText;
      tip.style.cssText = 'position:fixed;left:48px;bottom:8px;z-index:2147483000;max-width:60%;padding:7px 10px;border-radius:8px;background:rgba(61,255,122,.92);color:#04140a;font:12px sans-serif';
      document.body.appendChild(tip); setTimeout(function () { tip.remove(); }, 15000);
    }
  }
  if (document.body) ui(); else document.addEventListener('DOMContentLoaded', ui);
})();
