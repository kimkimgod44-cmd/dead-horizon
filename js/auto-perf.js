// Dead Horizon - Ahorro automático (Fase 5)
// Baja la calidad sola cuando el teléfono no llega a 26 fps sostenidos.
const KEY = 'dh.autoPerf';
const enabled = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } };
const toast = (t, ms = 4200) => {
  const g = window.__cloneXit;
  if (!g) return;
  if (g.depth3 && g.depth3.showToast) g.depth3.showToast(t, ms);
  else if (g.inventoryUI && g.inventoryUI.showToast) g.inventoryUI.showToast(t, ms);
};

let frames = 0, t0 = 0, lowStreak = 0, steps = 0, active = false;

function badge(on) {
  let el = document.getElementById('auto-perf-badge');
  if (!on) { if (el) el.remove(); return; }
  if (el) return;
  el = document.createElement('div');
  el.id = 'auto-perf-badge';
  el.textContent = '▲ AHORRO';
  document.body.appendChild(el);
}

function stepDown(g) {
  steps++;
  if ((g.resolutionScale ?? 100) > 62) {
    g.resolutionScale = Math.max(62, (g.resolutionScale ?? 100) - 16);
    try { localStorage.setItem('deadHorizon.resolutionScale', String(g.resolutionScale)); } catch (e) { /* sin almacenamiento */ }
    if (g.applyRenderResolution) g.applyRenderResolution();
  } else if (g.quality !== 'low' && g.applyGraphicsQuality) {
    g.applyGraphicsQuality(g.quality === 'soft' ? 'low' : 'soft');
    g.resolutionScale = Math.max(62, g.resolutionScale ?? 100);
    if (g.applyRenderResolution) g.applyRenderResolution();
  } else {
    return false;
  }
  active = true;
  badge(true);
  toast('▲ Modo ahorro: bajé la calidad para que vaya más fluido. Puedes cambiarla en Ajustes.', 5200);
  return true;
}

function tick(now) {
  requestAnimationFrame(tick);
  if (document.hidden) return;
  const g = window.__cloneXit;
  if (!g || g.state !== 'playing' || !enabled()) { frames = 0; t0 = 0; return; }
  if (!t0) { t0 = now; frames = 0; return; }
  frames++;
  const dt = now - t0;
  if (dt < 3000) return;
  const fps = frames / (dt / 1000);
  frames = 0; t0 = now;
  if (fps < 26) lowStreak++;
  else lowStreak = Math.max(0, lowStreak - 1);
  if (lowStreak >= 2 && steps < 3) {
    lowStreak = 0;
    if (!stepDown(g)) steps = 3;
  }
}

function addChip() {
  const row = document.querySelector('.lb-secondary');
  if (!row || document.getElementById('btn-auto-perf')) return;
  const b = document.createElement('button');
  b.id = 'btn-auto-perf'; b.type = 'button'; b.className = 'lb-chip';
  const paint = () => { b.textContent = enabled() ? '▲ Ahorro auto: Sí' : '▲ Ahorro auto: No'; };
  paint();
  b.addEventListener('click', () => {
    try { localStorage.setItem(KEY, enabled() ? '0' : '1'); } catch (e) { /* sin almacenamiento */ }
    paint();
    toast(enabled() ? 'Ahorro automático activado.' : 'Ahorro automático desactivado.');
  });
  row.insertBefore(b, row.firstChild);
}

addChip();
requestAnimationFrame(tick);
