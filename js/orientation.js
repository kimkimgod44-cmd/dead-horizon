// Dead Horizon - Orientación a elección: automática (sigue el giro del teléfono),
// horizontal fija o vertical fija. Usa el bloqueo del sistema cuando se puede y,
// si no, muestra un aviso claro para girar el teléfono.
const KEY = 'dh.orientacion';
const byId = (id) => document.getElementById(id);
const MODES = ['auto', 'landscape', 'portrait'];
const LABEL = { auto: '🔄 Automática', landscape: '↔ Horizontal', portrait: '↕ Vertical' };

function get() { try { const v = localStorage.getItem(KEY); return MODES.includes(v) ? v : 'auto'; } catch (e) { return 'auto'; } }
function set(mode) { try { localStorage.setItem(KEY, mode); } catch (e) { /* sin almacenamiento */ } }

async function lock(mode) {
  try {
    const so = screen.orientation;
    if (so && so.lock && mode !== 'auto') await so.lock(mode);
  } catch (e) { /* el navegador no permite bloquear fuera de pantalla completa */ }
}

function banner() {
  let el = byId('dh-rotate');
  if (!el) {
    el = document.createElement('div');
    el.id = 'dh-rotate';
    el.innerHTML = '<span class="ico">📱</span><b>Gira el teléfono</b><small>Este juego se juega mejor en horizontal</small>';
    document.body.appendChild(el);
  }
  return el;
}

function apply() {
  const mode = get();
  document.body.classList.remove('force-portrait', 'force-landscape', 'orient-auto');
  document.body.classList.add('orient-' + mode);
  // girar el juego cuando la pantalla no coincide y el sistema no deja bloquear
  const landscape = window.innerWidth > window.innerHeight;
  const mismatch = (mode === 'landscape' && !landscape) || (mode === 'portrait' && landscape);
  document.body.classList.toggle('rotate-stage', mismatch);
  banner().classList.toggle('show', mismatch);
  const g = window.__cloneXit;
  if (g && g.resize) { try { setTimeout(() => g.resize(), 260); } catch (e) { /* sin redimensionar */ } }
}

function chip() {
  const row = document.querySelector('.lb-secondary');
  if (!row || byId('btn-dhx-orient')) return;
  const b = document.createElement('button');
  b.id = 'btn-dhx-orient'; b.type = 'button'; b.className = 'lb-chip';
  const paint = () => { b.textContent = `Pantalla: ${LABEL[get()]}`; };
  b.addEventListener('click', () => {
    const i = MODES.indexOf(get());
    const next = MODES[(i + 1) % MODES.length];
    set(next);
    lock(next);
    paint(); apply();
  });
  paint();
  row.insertBefore(b, row.firstChild);
}

window.addEventListener('orientationchange', () => setTimeout(apply, 260));
window.addEventListener('resize', () => apply());
chip();
apply();
lock(get());


// ---------------------------------------------------------------- pantalla completa
function fsSupported() {
  return !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
}
function isFs() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
async function toggleFs() {
  try {
    if (isFs()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } else {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      // al entrar, si el jugador eligió horizontal, se intenta fijar de lado
      const mode = get();
      if (mode !== 'auto') { await new Promise((r) => setTimeout(r, 250)); await lock(mode); }
    }
  } catch (e) { /* el navegador no lo permitió */ }
  paintFs();
  setTimeout(apply, 300);
}
function paintFs() {
  const b = byId('btn-dhx-full'); if (!b) return;
  b.textContent = isFs() ? '⛶ Pantalla completa: Sí' : '⛶ Pantalla completa';
  b.classList.toggle('on', isFs());
}
function fsChip() {
  const row = document.querySelector('.lb-secondary');
  if (!row || byId('btn-dhx-full') || !fsSupported()) return;
  const b = document.createElement('button');
  b.id = 'btn-dhx-full'; b.type = 'button'; b.className = 'lb-chip';
  b.addEventListener('click', toggleFs);
  row.insertBefore(b, row.firstChild);
  paintFs();
}
document.addEventListener('fullscreenchange', paintFs);
document.addEventListener('webkitfullscreenchange', paintFs);
fsChip();
window.__dhToggleFullscreen = toggleFs;
