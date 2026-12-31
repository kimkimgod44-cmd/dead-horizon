// Dead Horizon - El mapa se elige desde la sala: el anfitrión decide y todos cambian al mismo mapa
import { activeMap, setActiveMap } from './terrain.js';

const NAMES = { original: 'Mundo original', nexterra: 'Nexterra', isla: 'Isla Delta', 'costa-ceniza': 'Costa Ceniza' };
export const mapName = (id) => NAMES[id] || id;

export function initRoomMap(game) {
  if (window.__DH_TEST_NO_MAPS_MODES) return;
  const mp = game.multiplayer;
  if (!mp || mp._roomMapBound) return;
  mp._roomMapBound = true;
  const toast = (t, ms = 3600) => { try { game.depth3?.showToast(t, ms); } catch (e) { /* sin aviso */ } };
  const follow = (map, why) => {
    if (!map || !NAMES[map] || map === activeMap()) return;
    let last = 0;
    try { last = Number(sessionStorage.getItem('dh.mapReloadAt') || 0); } catch (e) { /* sin sesión */ }
    if (Date.now() - last < 12000) return;
    if (game.state === 'playing') { toast(`El anfitrión eligió ${mapName(map)}. Se aplicará al volver al lobby.`); return; }
    toast(`◎ ${why || 'La sala usa'} ${mapName(map)}. Recargando…`, 2600);
    setActiveMap(map);
    try { sessionStorage.setItem('dh.mapReloadAt', String(Date.now())); } catch (e) { /* sin sesión */ }
    setTimeout(() => location.reload(), 900);
  };
  mp.on('room_joined', (m) => follow(m.map, 'La sala usa'));
  mp.on('room_update', (m) => follow(m.map, 'La sala usa'));
  mp.on('room_map', (m) => follow(m.map, `${m.by || 'El anfitrión'} eligió`));
  mp.on('room_started', (m) => follow(m.map, 'La sala usa'));
  document.addEventListener('click', (e) => { if (e.target.closest('.rmc-change')) document.getElementById('lb-map-btn')?.click(); });
  mp.on('room_error', (m) => { if (m && /mapa/i.test(m.error || '')) toast(m.error); });
}
