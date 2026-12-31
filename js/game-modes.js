// Dead Horizon - Menú de modos de juego (Fase 1)
const $ = (s, r = document) => r.querySelector(s);
const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
const set = (k, v) => { try { if (v === null || v === '') localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };

const MODES = [
  { id: 'none', icon: '▲', name: 'Normal', desc: 'Partida estándar con hordas cada 3 minutos.' },
  { id: 'endless', icon: '♾', name: 'Infinito', desc: 'Una horda tras otra: la siguiente llega a los 6 segundos.' },
  { id: 'timeattack', icon: '⏱', name: 'Contrarreloj', desc: '3 minutos para eliminar a todos los infectados que puedas.' },
  { id: 'siege', icon: '◆', name: 'Asedio', desc: 'Resiste 5 oleadas defendiendo la base.' }
];
const MODS = [
  { id: 'none', icon: '●', name: 'Sin modificador', desc: 'Dificultad normal.' },
  { id: 'realistic', icon: '☠', name: 'Realista', desc: 'Infectados +60 % de daño y sin minimapa.' },
  { id: 'night', icon: '●', name: 'Noche eterna', desc: 'Siempre de noche: usa la mira nocturna.' },
  { id: 'horde', icon: '●', name: 'Horda x10', desc: 'Oleadas gigantes y sin descanso.' },
  { id: 'weekly', icon: '★', name: 'Desafío semanal', desc: 'Cambia solo cada semana entre los 3 anteriores.' }
];

function current() {
  const mode = get('dh.endless') === '1' && (get('dh.mode') || 'none') === 'none' ? 'endless' : (get('dh.mode') || 'none');
  return { mode, mod: get('dh.mod') || 'none' };
}

function card(group, o, active) {
  return `<button type="button" class="gm-card${active ? ' active' : ''}" data-group="${group}" data-id="${o.id}">
    <i>${o.icon}</i><span><b>${o.name}</b><small>${o.desc}</small></span><em>${active ? '✓' : ''}</em></button>`;
}

function build() {
  if ($('#gm-modal')) return;
  const el = document.createElement('div');
  el.id = 'gm-modal';
  el.innerHTML = `<div class="gm-box" role="dialog" aria-label="Modos de juego">
    <div class="gm-head"><div><small>PARTIDA</small><h2>MODOS DE JUEGO</h2></div><button type="button" id="gm-close" aria-label="Cerrar">✕</button></div>
    <div class="gm-body">
      <h3>Modo</h3><div id="gm-modes" class="gm-grid"></div>
      <h3>Modificador de dificultad</h3><div id="gm-mods" class="gm-grid"></div>
    </div>
    <div class="gm-foot"><span id="gm-note">Se aplica al reiniciar el juego.</span>
      <button type="button" id="gm-apply" class="gm-btn">GUARDAR Y APLICAR</button></div></div>`;
  document.body.appendChild(el);
  let sel = current();
  const paint = () => {
    $('#gm-modes').innerHTML = MODES.map((o) => card('mode', o, sel.mode === o.id)).join('');
    $('#gm-mods').innerHTML = MODS.map((o) => card('mod', o, sel.mod === o.id)).join('');
  };
  paint();
  el.addEventListener('click', (e) => {
    const c = e.target.closest('.gm-card');
    if (c) { sel[c.dataset.group] = c.dataset.id; paint(); return; }
    if (e.target.id === 'gm-close' || e.target === el) el.classList.remove('show');
  });
  $('#gm-apply').addEventListener('click', () => {
    set('dh.endless', sel.mode === 'endless' ? '1' : null);
    set('dh.mode', sel.mode === 'timeattack' || sel.mode === 'siege' ? sel.mode : null);
    set('dh.mod', sel.mod === 'none' ? null : sel.mod);
    try { sessionStorage.setItem('dh.autoStart', '1'); } catch (e) {}
    $('#gm-note').textContent = 'Guardado. Entrando a la partida…';
    setTimeout(() => location.reload(), 350);
  });
  el._open = () => { sel = current(); paint(); $('#gm-note').textContent = 'Se aplica al reiniciar el juego.'; el.classList.add('show'); };
}

function addEntry() {
  const row = $('.lb-secondary');
  if (!row || $('#btn-game-modes')) return;
  const b = document.createElement('button');
  b.id = 'btn-game-modes'; b.type = 'button'; b.className = 'lb-chip'; b.textContent = '▶ Modos';
  b.addEventListener('click', () => { build(); $('#gm-modal')._open(); });
  row.insertBefore(b, row.firstChild);
}

if (!window.__DH_TEST_NO_MAPS_MODES) addEntry();
