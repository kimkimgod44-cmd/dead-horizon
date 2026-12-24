// CLONE XIT - Tamaño y posición del minimapa ajustables (arrastrable)
const KEY_MAP = 'ux.map.v1';

export function initMapSize() {
  let cfg = { size: 156, x: null, y: null };
  try {
    const s = JSON.parse(localStorage.getItem(KEY_MAP) || 'null');
    if (s && typeof s === 'object') cfg = { ...cfg, ...s };
  } catch (_) {}

  const wrap = () => document.querySelector('.minimap-wrap');

  const applyPos = () => {
    const el = wrap();
    if (!el) return;
    if (cfg.x === null || cfg.y === null) {
      el.style.left = '';
      el.style.top = '';
      el.style.right = '';
      return;
    }
    const r = el.getBoundingClientRect();
    const maxX = Math.max(0, window.innerWidth - r.width - 6);
    const maxY = Math.max(0, window.innerHeight - r.height - 6);
    el.style.right = 'auto';
    el.style.left = Math.min(maxX, Math.max(6, cfg.x * window.innerWidth)) + 'px';
    el.style.top = Math.min(maxY, Math.max(6, cfg.y * window.innerHeight)) + 'px';
  };

  const applySize = () => {
    document.documentElement.style.setProperty('--map-size', cfg.size + 'px');
  };

  const save = () => {
    try { localStorage.setItem(KEY_MAP, JSON.stringify(cfg)); } catch (_) {}
  };

  const apply = () => {
    applySize();
    applyPos();
    ensureGrip();
  };

  // Asa de arrastre sobre el minimapa
  const ensureGrip = () => {
    const el = wrap();
    if (!el || el.querySelector('.map-grip')) return;
    const grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'map-grip';
    grip.title = 'Arrastrar mapa';
    grip.textContent = '⠿';
    el.appendChild(grip);
    el.style.pointerEvents = el.style.pointerEvents || 'none';
    grip.style.pointerEvents = 'auto';

    let dragging = false;
    const move = (e) => {
      if (!dragging) return;
      const r = el.getBoundingClientRect();
      const maxX = Math.max(0, window.innerWidth - r.width - 6);
      const maxY = Math.max(0, window.innerHeight - r.height - 6);
      const px = Math.min(maxX, Math.max(6, e.clientX - r.width / 2));
      const py = Math.min(maxY, Math.max(6, e.clientY - r.height / 2));
      cfg.x = px / window.innerWidth;
      cfg.y = py / window.innerHeight;
      el.style.right = 'auto';
      el.style.left = px + 'px';
      el.style.top = py + 'px';
      e.preventDefault();
    };
    const up = () => { if (!dragging) return; dragging = false; save(); applyPos(); };
    grip.addEventListener('pointerdown', (e) => {
      dragging = true;
      try { grip.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
      e.stopPropagation();
    });
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
    window.addEventListener('resize', applyPos);
  };

  apply();
  const iv = setInterval(() => { applyPos(); ensureGrip(); if (wrap()) clearInterval(iv); }, 700);

  window.DHMapSize = {
    get cfg() { return cfg; },
    set(size) {
      cfg.size = Math.max(90, Math.min(260, size));
      apply(); save();
    },
    setCorner(corner) {
      const pad = 14;
      cfg.x = corner.includes('r') ? (window.innerWidth - cfg.size - pad) / window.innerWidth : pad / window.innerWidth;
      cfg.y = corner.includes('b') ? (window.innerHeight - cfg.size - pad) / window.innerHeight : pad / window.innerHeight;
      apply(); save();
    },
    reset() { cfg.x = null; cfg.y = null; apply(); save(); },
    apply
  };
}
