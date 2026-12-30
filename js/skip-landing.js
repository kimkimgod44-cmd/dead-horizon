// Dead Horizon - Arranque directo al juego, sin portada de descarga.
(function () {
  'use strict';
  function launch() {
    const btn = document.getElementById('btn-web');
    if (!btn || btn.disabled) return;
    try { btn.click(); } catch (e) { /* sin botón */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(launch, 120));
  else setTimeout(launch, 120);
  window.__dhLaunchGame = launch;
})();
