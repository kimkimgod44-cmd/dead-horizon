// Dead Horizon - Lobby (amigos a la derecha) y selector de mapas
import { activeMap, setActiveMap, mapInfo, terrainH } from './terrain.js';

const MAPS = [
  { id: 'original', name: 'Mundo original', desc: 'La ciudad que construimos', img: 'assets/map-original.webp' },
  { id: 'nexterra', name: 'Nexterra', desc: 'Isla grande con ciudades y ríos', img: 'assets/map-nexterra.webp' },
  { id: 'isla', name: 'Isla Delta', desc: 'Costa con colinas y bosques', img: 'assets/map-isla.webp' }
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initLobbyFF(game) {
  const menu = document.getElementById('screen-menu');
  if (!menu || menu.dataset.ff) return;
  menu.dataset.ff = '1';
  const lobby = () => game.lobby;

  setInterval(() => document.body.classList.toggle('dh-playing', game.state === 'playing'), 300);

  // ---- Selector de mapa ----
  const roomMap = () => activeMap();
  const cur = () => MAPS.find((m) => m.id === activeMap()) || MAPS[0];
  const btn = document.createElement('button');
  btn.id = 'lb-map-btn'; btn.type = 'button';
  const label = () => { const inRoom = !!(game.multiplayer && game.multiplayer.currentRoom); btn.textContent = `◎ ${cur().name}${inRoom ? ' · SALA' : ''}`; };
  label(); menu.appendChild(btn);
  const modal = document.createElement('div');
  modal.id = 'lb-map-modal';
  modal.innerHTML = '<div class="lbm-card"><div class="lbm-head"><b>◎ ELEGIR MAPA</b><button type="button" id="lbm-x">✖</button></div><div class="lbm-grid"></div></div>';
  document.body.appendChild(modal);
  const grid = modal.querySelector('.lbm-grid');
  const draw = () => {
    grid.innerHTML = MAPS.map((m) => `<button type="button" class="lbm-item${m.id === activeMap() ? ' sel' : ''}" data-map="${m.id}">
      <span class="lbm-img" style="${m.img ? `background-image:url('${m.img}')` : 'background:linear-gradient(135deg,#243126,#0d140f)'}">${m.img ? '' : '●'}</span>
      <b>${m.name}</b><small>${m.desc}</small>${m.id === activeMap() ? '<em>✔ ACTIVO</em>' : ''}</button>`).join('');
  };
  setInterval(label, 2000);
  btn.addEventListener('click', () => { draw(); modal.classList.add('show'); });
  modal.querySelector('#lbm-x').addEventListener('click', () => modal.classList.remove('show'));
  grid.addEventListener('click', (e) => {
    const it = e.target.closest('[data-map]'); if (!it) return;
    const id = it.dataset.map;
    const mp = game.multiplayer;
    if (mp && mp.currentRoom) {
      modal.classList.remove('show');
      if (id !== roomMap()) { mp.setRoomMap(id); game.depth3?.showToast?.('Pidiendo el cambio de mapa a la sala…', 2400); }
      return;
    }
    if (id === activeMap()) { modal.classList.remove('show'); return; }
    setActiveMap(id);
    modal.querySelector('.lbm-card').innerHTML = '<p style="padding:18px;text-align:center">Cargando mapa…</p>';
    setTimeout(() => location.reload(), 250);
  });

  // ---- Límite del mapa (mar profundo) ----
  if (activeMap() !== 'original') {
    let safe = null;
    setInterval(() => {
      const p = game.player && game.player.position; if (!p || game.state !== 'playing') return;
      const h = terrainH(p.x, p.z);
      if (h > -3.2) { safe = { x: p.x, z: p.z }; return; }
      if (safe) { p.x = safe.x; p.z = safe.z; game.depth3?.showToast?.('● Límite del mapa: mar profundo', 2200); }
    }, 250);
  }
}
