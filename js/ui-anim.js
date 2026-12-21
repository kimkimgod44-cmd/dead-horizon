// CLONE XIT - Animaciones suaves al abrir y cerrar cualquier interfaz
// Observa las pantallas (.screen) y ventanas (.modal-backdrop): al perder su estado
// abierto añade la clase "leaving" para que se vea la animación de salida antes de ocultarse.
const SELECTOR = '.screen, .modal-backdrop';
const OPEN = { 'screen': 'active', 'modal-backdrop': 'show' };

function openClass(el) {
  return el.classList.contains('modal-backdrop') ? OPEN['modal-backdrop'] : OPEN.screen;
}

function outMs() {
  const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--modal-dur-out'));
  return Number.isFinite(v) && v > 0 ? v : 120;
}

export function initUiAnimations() {
  if (typeof document === 'undefined' || window.__uiAnimBound) return;
  window.__uiAnimBound = true;

  const observer = new MutationObserver((records) => {
    for (const rec of records) {
      const el = rec.target;
      if (!(el instanceof HTMLElement) || !el.matches(SELECTOR)) continue;
      const cls = openClass(el);
      const was = (rec.oldValue || '').split(/\s+/).includes(cls);
      const now = el.classList.contains(cls);
      if (was && !now) {
        el.classList.add('leaving');
        clearTimeout(el.__leaveTimer);
        el.__leaveTimer = setTimeout(() => el.classList.remove('leaving'), outMs() + 40);
      } else if (!was && now) {
        clearTimeout(el.__leaveTimer);
        el.classList.remove('leaving');
      }
    }
  });
  observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
}
