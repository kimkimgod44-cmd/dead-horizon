// Dead Horizon - Sin página web: entra directo al juego, sin la portada de descarga.
(function () {
  'use strict';
  function launch() {
    const land = document.getElementById('dh-landing');
    const btn = document.getElementById('btn-web');
    if (!btn) return;
    if (land) { land.classList.add('dh-hide'); setTimeout(() => land.remove(), 350); }
    if (btn.disabled) return;
    try { btn.click(); } catch (e) { /* sin botón */ }
  }
  // arranca solo cuando el documento ya está listo
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(launch, 120));
  else setTimeout(launch, 120);
  window.__dhLaunchGame = launch;
})();
