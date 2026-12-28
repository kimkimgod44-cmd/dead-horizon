let deferredPrompt = null;

// Pedir almacenamiento permanente: que el navegador no borre el juego guardado.
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persisted().then((ok) => { if (!ok) navigator.storage.persist().catch(() => {}); }).catch(() => {});
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').then((reg) => {
      if (reg && reg.update) reg.update().catch(() => {});
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloaded || !navigator.serviceWorker.controller) return;
        reloaded = true;
        if (document.getElementById('screen-menu')?.classList.contains('active') || !document.querySelector('.screen.active')) location.reload();
      });
    }).catch((error) => {
      console.warn('Service worker no registrado:', error);
    });
  });
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event;
  const button = document.getElementById('btn-install');
  if (button) button.hidden = false;
});

window.addEventListener('appinstalled', () => {
  const button = document.getElementById('btn-install');
  if (button) button.hidden = true;
  deferredPrompt = null;
});

document.addEventListener('DOMContentLoaded', () => {
  const button = document.getElementById('btn-install');
  if (!button) return;
  button.addEventListener('click', async () => {
    if (!deferredPrompt) {
      alert('Abre el juego en Chrome para Android o Edge y usa «Instalar aplicación» desde el menú del navegador. También puedes añadirlo a la pantalla de inicio.');
      return;
    }
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    button.hidden = true;
  });
  if (window.matchMedia('(display-mode: standalone)').matches) button.hidden = true;
});
