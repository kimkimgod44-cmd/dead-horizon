// CLONE XIT - Funciones extra (cada una se puede activar o desactivar en el panel J)
import * as THREE from 'three';

import { FEATS2, initFeatures2 } from './ux-features2.js';
import { FEATS3, initFeatures3 } from './ux-features3.js';
const KEY = 'ux.feat.v1', KEY_T = 'ux.touch.v1';
export const FEATS = [
  { id: 'autoheal', icon: '🩹', name: 'Autocuración de emergencia', desc: 'Usa vendaje o botiquín solo cuando tu vida baja de 30 %.' },
  { id: 'autoreload', icon: '🔁', name: 'Recarga automática', desc: 'Recarga cuando el cargador se vacía.' },
  { id: 'lowammo', icon: '🔸', name: 'Aviso de munición baja', desc: 'Etiqueta en pantalla con el cargador casi vacío.' },
  { id: 'dmgnum', icon: '💢', name: 'Números de daño', desc: 'Muestra el daño sobre cada infectado golpeado.' },
  { id: 'hitmark', icon: '✕', name: 'Marcador de impacto', desc: 'X en la mira al acertar y sonido breve.' },
  { id: 'hpbars', icon: '❤️', name: 'Barras de vida de infectados', desc: 'Solo en los heridos y cercanos.' },
  { id: 'radar', icon: '📡', name: 'Radar de infectados', desc: 'Mapa circular con infectados, autos, base y marcadores.' },
  { id: 'dmgdir', icon: '🧭', name: 'Dirección del daño', desc: 'Flecha roja hacia donde te atacan.' },
  { id: 'feed', icon: '📜', name: 'Registro de eventos', desc: 'Bajas, headshots y vehículos en la esquina.' },
  { id: 'clock', icon: '🕒', name: 'Reloj y aviso de noche', desc: 'Hora del juego y aviso al anochecer y amanecer.' },
  { id: 'safepill', icon: '🛡️', name: 'Etiqueta de zona segura', desc: 'Te avisa cuando estás dentro de un refugio.' },
  { id: 'timer', icon: '⏱️', name: 'Tiempo de partida', desc: 'Cronómetro de supervivencia.' },
  { id: 'markers', icon: '📍', name: 'Marcadores (tecla ])', desc: 'Pon hasta 4 marcas con distancia. Shift+] borra la última.' },
  { id: 'stats', icon: '📊', name: 'Estadísticas de sesión (tecla 0)', desc: 'Bajas, precisión, distancia, daño recibido y más.' },
  { id: 'autopause', icon: '⏸️', name: 'Pausa al salir de la app', desc: 'Pausa si cambias de pestaña o aplicación.' },
  { id: 'wakelock', icon: '💡', name: 'Pantalla siempre encendida', desc: 'No se apaga mientras juegas.' },
  { id: 'haptics', icon: '📳', name: 'Vibración', desc: 'Vibra al recibir daño y al eliminar infectados.' },
  { id: 'autosave', icon: '💾', name: 'Autoguardado cada 4 min', desc: 'Guarda la ranura "Autoguardado" mientras juegas.' },
  { id: 'touch', icon: '🖐️', name: 'Controles táctiles a tu medida', desc: 'Tamaño y transparencia de joystick y botones.' },
  ...FEATS2,
  ...FEATS3
];
const DEF = Object.fromEntries(FEATS.map((f) => [f.id, f.def !== false]));
let S = { ...DEF }, T = { scale: 100, opacity: 100, sens: 100, smooth: 30, deadzone: 10 }, G = null;
const load = () => { try { S = { ...DEF, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; } catch (e) { /* */ } try { T = { ...T, ...(JSON.parse(localStorage.getItem(KEY_T)) || {}) }; } catch (e) { /* */ } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); localStorage.setItem(KEY_T, JSON.stringify(T)); } catch (e) { /* */ } };
const on = (id) => S[id] !== false;
const $ = (id) => document.getElementById(id);
const toast = (t, ms = 2600) => { try { G.depth3.showToast(t, ms); } catch (e) { /* */ } };
const typing = (e) => { const t = e.target; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const st = { kills: 0, heads: 0, shots: 0, hits: 0, dist: 0, taken: 0, time: 0, cars: 0, dealt: 0 };
const markers = [];
const proj = new THREE.Vector3();
const toScreen = (v) => { proj.copy(v).project(G.camera); return { x: (proj.x * 0.5 + 0.5) * innerWidth, y: (-proj.y * 0.5 + 0.5) * innerHeight, front: proj.z < 1 && proj.z > -1 }; };

function applyTouch() {
  const r = document.documentElement.style; r.setProperty('--ux-touch', String(T.scale / 100)); r.setProperty('--ux-touch-op', String(T.opacity / 100));
  document.body.classList.toggle('ux-touch-on', on('touch'));
}

export function initFeatures(g) {
  G = g; load();
  const root = document.createElement('div'); root.id = 'ux-fx-root'; document.body.appendChild(root);
  const hitm = document.createElement('div'); hitm.id = 'ux-hitm'; hitm.textContent = '✕'; root.appendChild(hitm);
  const feed = document.createElement('div'); feed.id = 'ux-feed'; root.appendChild(feed);
  const radar = document.createElement('canvas'); radar.id = 'ux-radar'; radar.width = radar.height = 120; root.appendChild(radar);
  const arrows = document.createElement('div'); arrows.id = 'ux-arrows'; root.appendChild(arrows);
  const bars = []; for (let i = 0; i < 8; i++) { const b = document.createElement('div'); b.className = 'ux-hpbar'; b.innerHTML = '<i></i>'; b.hidden = true; root.appendChild(b); bars.push(b); }
  const mk = []; for (let i = 0; i < 4; i++) { const m = document.createElement('div'); m.className = 'ux-mark'; m.hidden = true; root.appendChild(m); mk.push(m); }
  const playing = () => g.state === 'playing';

  // ---- registro de eventos
  const logFeed = (txt, cls = '') => { if (!on('feed')) return; const d = document.createElement('div'); d.className = 'ux-feed-i ' + cls; d.textContent = txt; feed.prepend(d); while (feed.children.length > 4) feed.lastChild.remove(); setTimeout(() => d.remove(), 4500); };
  const haptic = (ms) => { if (on('haptics') && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* */ } } };

  // ---- golpes: numeros de daño, marcador, estadisticas
  const origD = g.zombies.damage.bind(g.zombies);
  g.zombies.damage = function (z, amount, info) {
    const was = z && z.state;
    const r = origD(z, amount, info);
    try {
      if (r && was !== 'dead' && r.damage > 0) {
        st.hits++; st.dealt += r.damage;
        if (on('dmgnum')) {
          const p = z.model.position.clone(); p.y += 1.9; const s = toScreen(p);
          if (s.front) { const d = document.createElement('div'); d.className = 'ux-dmg' + (r.killed ? ' k' : ''); d.textContent = Math.round(r.damage); d.style.left = (s.x + (Math.random() * 30 - 15)) + 'px'; d.style.top = s.y + 'px'; root.appendChild(d); setTimeout(() => d.remove(), 800); }
        }
        if (on('hitmark')) { hitm.className = r.killed ? 'k' : ''; void hitm.offsetWidth; hitm.classList.add('on'); try { g.audio.noiseBurst(0.035, r.killed ? 900 : 1900, 3, 0.09); } catch (e) { /* */ } }
        if (r.killed) {
          st.kills++; const head = !!z.headLost; if (head) st.heads++;
          logFeed(`☠ ${head ? 'Headshot · ' : ''}${({ walker: 'Caminante', runner: 'Corredor', brute: 'Bruto', spitter: 'Escupidor', screamer: 'Gritón' })[z.type] || 'Infectado'}`, head ? 'h' : '');
          haptic(18);
        }
      }
    } catch (e) { /* */ }
    return r;
  };
  const origF = g.weapons.fire.bind(g.weapons);
  g.weapons.fire = function () { const w = origF(); if (w) st.shots++; return w; };

  // ---- pills (reloj, municion, zona segura, tiempo)
  let night = null, runStart = 0, prev = null, runT = 0;
  window.__uxPillExtra = () => {
    if (!playing()) return '';
    let h = '';
    if (on('clock') && g.environment) { const t = g.environment.time || 0; const hh = Math.floor(t) % 24, mm = Math.floor((t % 1) * 60); h += `<span class="b">${g.environment.isNight ? '🌙' : '☀️'} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</span>`; }
    if (on('timer')) h += `<span class="b">⏱ ${mmss(runT)}</span>`;
    if (on('safepill') && g.bases.getShelterAt(g.player.position.x, g.player.position.z)) h += '<span class="b">🛡 ZONA SEGURA</span>';
    try { for (const f of (window.__uxPillList || [])) h += f(); } catch (e) { /* */ }
    const w = g.weapons && g.weapons.current; if (on('lowammo') && w && w.ammo <= Math.max(2, Math.floor(g.weapons.currentStats.magazine * 0.25))) h += `<span class="z">🔸 MUNICIÓN ${w.ammo}/${w.reserveAmmo}</span>`;
    return h;
  };

  // ---- logica periodica
  let lastHp = null, healCd = 0, reloadCd = 0, saveAt = performance.now() + 240000, lastPos = null, lastTick = performance.now(), veh = false;
  setInterval(() => {
    const now = performance.now(), dt = (now - lastTick) / 1000; lastTick = now;
    const state = g.state;
    if (state === 'playing') { if (prev !== 'playing' && prev !== 'paused') { runT = 0; st.time += 0; } runT += dt; st.time += dt; }
    prev = state;
    if (!playing()) { lastHp = null; lastPos = null; return; }
    const p = g.player;
    if (lastPos) { const d = Math.hypot(p.position.x - lastPos.x, p.position.z - lastPos.z); if (d < 30) st.dist += d; } lastPos = p.position.clone();
    if (lastHp !== null && p.health < lastHp - 0.4) { st.taken += lastHp - p.health; haptic(45); if (on('dmgdir')) showDir(); }
    lastHp = p.health;
    if (on('autoheal') && p.alive && p.health < 30 && now > healCd && g.quickUse && g.quickUse.pick('heal')) { healCd = now + 9000; g.quickUse.use('heal'); toast('🩹 Autocuración usada.'); logFeed('🩹 Autocuración'); }
    const w = g.weapons && g.weapons.current;
    if (on('autoreload') && w && w.ammo === 0 && w.reserveAmmo > 0 && !g.weapons.isReloading && now > reloadCd && !p.inVehicle) { reloadCd = now + 1200; g.input.actions.reload = true; }
    if (on('clock') && g.environment) { const n = !!g.environment.isNight; if (night !== null && n !== night) { toast(n ? '🌙 Anochece: los infectados son más peligrosos.' : '🌅 Amanece: tienes más visibilidad.', 3600); logFeed(n ? '🌙 Anochece' : '🌅 Amanece'); } night = n; }
    const inCar = !!g.vehicles.active; if (inCar && !veh) { st.cars++; logFeed('🚗 Vehículo en marcha'); } veh = inCar;
    if (on('autosave') && now > saveAt) { saveAt = now + 240000; if (!g.multiplayer || !g.multiplayer.currentRoom) { const run = () => { try { g.saveSystem && g.saveSystem.save('auto', 'Autoguardado').then(() => toast('💾 Autoguardado.', 1800)).catch(() => {}); } catch (e) { /* */ } }; if (window.requestIdleCallback) { requestIdleCallback(run, { timeout: 2000 }); } else { setTimeout(run, 200); } } }
  }, 250);

  // ---- direccion del daño
  function showDir() {
    const Z = g.zombies.zombies; let best = null, bd = 5;
    for (const z of Z) { if (z.state !== 'attack' && z.state !== 'chase') continue; const d = Math.hypot(z.model.position.x - g.player.position.x, z.model.position.z - g.player.position.z); if (d < bd) { bd = d; best = z; } }
    if (!best) return; const dir = new THREE.Vector3(); g.camera.getWorldDirection(dir);
    const ang = Math.atan2(best.model.position.x - g.player.position.x, best.model.position.z - g.player.position.z) - Math.atan2(dir.x, dir.z);
    const a = document.createElement('i'); a.className = 'ux-arrow'; a.style.transform = `rotate(${-ang}rad) translateY(-30vmin)`; arrows.appendChild(a); setTimeout(() => a.remove(), 900);
  }

  // ---- barras de vida + marcadores (proyeccion)
  let lastDraw = 0;
  const draw = (now) => {
    requestAnimationFrame(draw); if (now - lastDraw < 33) return; lastDraw = now;
    if (!playing()) { bars.forEach((b) => { b.hidden = true; }); mk.forEach((m) => { m.hidden = true; }); return; }
    let n = 0;
    if (on('hpbars')) for (const z of g.zombies.zombies) {
      if (n >= bars.length) break; if (z.state === 'dead' || z.health >= z.maxHealth) continue;
      const d = Math.hypot(z.model.position.x - g.player.position.x, z.model.position.z - g.player.position.z); if (d > 18) continue;
      const p = z.model.position.clone(); p.y += 2.25; const s = toScreen(p); if (!s.front) continue;
      const b = bars[n++]; b.hidden = false; b.style.left = s.x + 'px'; b.style.top = s.y + 'px'; b.firstChild.style.width = Math.max(2, (z.health / z.maxHealth) * 100) + '%';
    }
    for (let i = n; i < bars.length; i++) bars[i].hidden = true;
    for (let i = 0; i < mk.length; i++) {
      const m = mk[i], d = markers[i]; if (!d || !on('markers')) { m.hidden = true; continue; }
      const s = toScreen(d.pos); const dist = Math.hypot(d.pos.x - g.player.position.x, d.pos.z - g.player.position.z);
      m.hidden = false; m.textContent = `◆ M${i + 1} · ${Math.round(dist)} m`;
      let x = s.x, y = s.y; if (!s.front) { x = innerWidth - x; y = innerHeight * 0.5; }
      m.style.left = Math.max(30, Math.min(innerWidth - 60, x)) + 'px'; m.style.top = Math.max(60, Math.min(innerHeight - 90, y)) + 'px';
    }
  };
  requestAnimationFrame(draw);

  // ---- radar
  const rc = radar.getContext('2d'); const dir2 = new THREE.Vector3();
  setInterval(() => {
    radar.style.display = playing() && on('radar') ? 'block' : 'none'; if (!playing() || !on('radar')) return;
    const W = 120, R = 60, range = 32, p = g.player.position; g.camera.getWorldDirection(dir2); const yaw = Math.atan2(dir2.x, dir2.z);
    rc.clearRect(0, 0, W, W); rc.save(); rc.beginPath(); rc.arc(R, R, R - 2, 0, 6.3); rc.fillStyle = 'rgba(6,14,12,.62)'; rc.fill(); rc.strokeStyle = 'rgba(199,255,61,.5)'; rc.lineWidth = 2; rc.stroke(); rc.clip();
    rc.strokeStyle = 'rgba(199,255,61,.15)'; rc.beginPath(); rc.arc(R, R, R * 0.5, 0, 6.3); rc.moveTo(R, 0); rc.lineTo(R, W); rc.moveTo(0, R); rc.lineTo(W, R); rc.stroke();
    const dot = (wx, wz, col, r) => { const dx = wx - p.x, dz = wz - p.z; const c = Math.cos(yaw), s = Math.sin(yaw); let rx = dx * c - dz * s, ry = -(dx * s + dz * c); const d = Math.hypot(rx, ry); if (d > range) { rx *= range / d; ry *= range / d; } rc.fillStyle = col; rc.beginPath(); rc.arc(R + (rx / range) * (R - 6), R + (ry / range) * (R - 6), r, 0, 6.3); rc.fill(); };
    for (const z of g.zombies.zombies) if (z.state !== 'dead') dot(z.model.position.x, z.model.position.z, z.state === 'chase' || z.state === 'attack' ? '#ff4d3a' : '#ff9a3a', z.state === 'chase' ? 3.2 : 2.4);
    for (const v of g.vehicles.vehicles) if (!v.exploded) dot(v.group.position.x, v.group.position.z, '#4fd1ff', 2.6);
    const sh = g.bases.shelters[0]; if (sh) dot(sh.x, sh.z, '#c7ff3d', 3.4); markers.forEach((m) => dot(m.pos.x, m.pos.z, '#ffd453', 3));
    rc.restore(); rc.fillStyle = '#fff'; rc.beginPath(); rc.moveTo(R, R - 6); rc.lineTo(R - 4, R + 4); rc.lineTo(R + 4, R + 4); rc.closePath(); rc.fill();
  }, 120);

  // ---- vigilancia: pausa al salir y pantalla encendida
  let lock = null;
  const wl = async () => { if (!on('wakelock') || !navigator.wakeLock) return; try { if (playing() && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (!playing() && lock) { await lock.release(); lock = null; } } catch (e) { /* */ } };
  setInterval(wl, 3000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (on('autopause') && playing()) { try { g.togglePause(true); } catch (e) { /* */ } } } else { lock = null; wl(); } });

  // ---- panel de estadisticas
  const sp = document.createElement('div'); sp.id = 'ux-stats'; sp.hidden = true; document.body.appendChild(sp);
  const showStats = () => {
    const acc = st.shots ? Math.min(100, Math.round((st.hits / st.shots) * 100)) : 0;
    const row = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`;
    sp.innerHTML = `<div class="ux-an-card"><div class="ux-an-head"><b>📊 ESTADÍSTICAS DE LA SESIÓN</b><button type="button" id="ux-st-x">✕</button></div><div class="ux-st-list">${row('Bajas', st.kills)}${row('Headshots', st.heads)}${row('Disparos', st.shots)}${row('Impactos', st.hits)}${row('Precisión', acc + ' %')}${row('Daño causado', Math.round(st.dealt))}${row('Daño recibido', Math.round(st.taken))}${row('Distancia a pie', Math.round(st.dist) + ' m')}${row('Tiempo jugado', mmss(st.time))}${row('Vehículos usados', st.cars)}</div><div class="ux-an-pre"><button type="button" id="ux-st-reset">REINICIAR</button></div></div>`;
    sp.hidden = false; $('ux-st-x').onclick = () => { sp.hidden = true; }; $('ux-st-reset').onclick = () => { Object.keys(st).forEach((k) => { st[k] = 0; }); showStats(); };
  };
  sp.addEventListener('click', (e) => { if (e.target === sp) sp.hidden = true; });

  // ---- panel de funciones
  const pn = document.createElement('div'); pn.id = 'ux-feat'; pn.hidden = true;
  pn.innerHTML = `<div class="ux-an-card"><div class="ux-an-head"><b>⚙ FUNCIONES DEL JUEGO</b><button type="button" id="ux-ft-x">✕</button></div>
    <div class="ux-an-pre"><button type="button" data-all="1">ACTIVAR TODAS</button><button type="button" data-all="0">DESACTIVAR TODAS</button></div><div class="ux-an-list" id="ux-ft-list"></div>
    <div class="ux-an-sec">MÁS OPCIONES DEL LOBBY</div>
    <div id="ux-ft-lobby"></div>
    <div class="ux-an-sec">CONTROLES TÁCTILES Y SENSIBILIDAD</div>
    <label class="ux-sl">Sensibilidad de cámara <input type="range" id="ux-t-sens" min="40" max="250" step="5"><b id="ux-t-sens-v"></b></label>
    <label class="ux-sl">Suavizado de giro <input type="range" id="ux-t-smooth" min="0" max="80" step="5"><b id="ux-t-smooth-v"></b></label>
    <label class="ux-sl">Zona muerta del joystick <input type="range" id="ux-t-dead" min="4" max="28" step="2"><b id="ux-t-dead-v"></b></label>
    <label class="ux-sl">Tamaño de botones <input type="range" id="ux-t-scale" min="70" max="140" step="5"><b id="ux-t-scale-v"></b></label>
    <label class="ux-sl">Transparencia <input type="range" id="ux-t-op" min="30" max="100" step="5"><b id="ux-t-op-v"></b></label>
    <div class="ux-an-sec">AYUDA DE APUNTADO AUTOMÁTICA</div>
    <label class="ux-an-row"><span class="ux-an-ic">🎯</span><span class="ux-an-tx"><b>Mira asistida</b><small>Atrae ligeramente los disparos hacia el zombi más cercano a la mira.</small></span><input type="checkbox" id="ux-aim-on"></label>
    <label class="ux-sl">Fuerza del imán <input type="range" id="ux-aim-str" min="0" max="100" step="5"><b id="ux-aim-str-v"></b></label>
    <label class="ux-sl">Radio de detección <input type="range" id="ux-aim-rad" min="3" max="18" step="1"><b id="ux-aim-rad-v"></b></label>
    <div class="ux-an-sec">ESTILO DE LA MIRA</div>
    <div class="xh-swatches" id="xh-swatches"></div>
    <label class="ux-sl">Color personalizado <input type="color" id="ux-xh-color" value="#eaf2df" style="height:28px;padding:0;border:none;background:none"></label>
    <label class="ux-sl">Forma <select id="ux-xh-style" class="ux-sel"><option value="cross">Cruz clásica</option><option value="dot">Punto central</option><option value="circle">Círculo</option><option value="chevron">Chevrón táctico</option><option value="tstyle">T invertida</option><option value="thin">Cruz fina</option></select></label>
    <label class="ux-sl">Tamaño <input type="range" id="ux-xh-size" min="60" max="160" step="5"><b id="ux-xh-size-v"></b></label>
    <div class="ux-an-sec">SALUD Y MUNICIÓN</div>
    <label class="ux-an-row"><span class="ux-an-ic">❤</span><span class="ux-an-tx"><b>Panel siempre visible</b><small>Muestra salud, resistencia y munición en una tarjeta limpia.</small></span><input type="checkbox" id="ux-vit-on"></label>
    <label class="ux-an-row"><span class="ux-an-ic">▭</span><span class="ux-an-tx"><b>Modo compacto</b><small>Reduce el panel para no tapar el campo de visión.</small></span><input type="checkbox" id="ux-vit-compact"></label>
    <div class="ux-an-sec">CLIMA</div>
    <label class="ux-sl">Condición <select id="ux-weather" class="ux-sel"><option value="auto">Automático</option><option value="clear">Despejado</option><option value="cloudy">Nublado</option><option value="rain">Lluvia</option><option value="storm">Tormenta</option><option value="fog">Niebla densa</option></select></label>
    <small>La lluvia moja el lente, la niebla reduce la visibilidad y la tormenta produce relámpagos.</small>
    <div class="ux-an-sec">CONTADOR DE ELIMINADOS</div>
    <label class="ux-an-row"><span class="ux-an-ic">☠</span><span class="ux-an-tx"><b>Mostrar contador</b><small>Lleva la cuenta de bajas de la partida, tu racha y el récord.</small></span><input type="checkbox" id="ux-kc-on"></label>
    <div class="ux-an-pre"><button type="button" id="ux-kc-reset">↺ Reiniciar contador de partida</button></div>
    <div class="ux-an-sec">MINIMAPA</div>
    <label class="ux-sl">Tamaño del mapa <input type="range" id="ux-map-size" min="90" max="260" step="5"><b id="ux-map-size-v"></b></label>
    <div class="ux-an-pre" style="gap:6px"><button type="button" id="ux-map-tl">↖ Arriba izq.</button><button type="button" id="ux-map-tr">Arriba der. ↗</button></div>
    <div class="ux-an-pre" style="gap:6px"><button type="button" id="ux-map-bl">↙ Abajo izq.</button><button type="button" id="ux-map-br">Abajo der. ↘</button></div>
    <div class="ux-an-pre"><button type="button" id="ux-map-reset">↺ Restablecer posición</button></div>
    <small>También puedes arrastrar el mapa con el asa ⠿ en su esquina.</small>
    <div class="ux-an-pre"><button type="button" id="ux-ft-stats">📊 VER ESTADÍSTICAS</button></div><small>Atajos: 0 estadísticas · ] marcador · , funciones · . animaciones · / ayuda</small></div>`;
  document.body.appendChild(pn);
  const list = pn.querySelector('#ux-ft-list');
  const render = () => { list.innerHTML = FEATS.map((f) => `<label class="ux-an-row"><span class="ux-an-ic">${f.icon}</span><span class="ux-an-tx"><b>${f.name}</b><small>${f.desc}</small></span><input type="checkbox" data-f="${f.id}" ${on(f.id) ? 'checked' : ''}><i class="ux-sw"></i></label>`).join(''); $('ux-t-scale').value = T.scale; $('ux-t-op').value = T.opacity; $('ux-t-sens').value = T.sens || 100;
    if (window.DHAimAssist) {
      const a = window.DHAimAssist.cfg;
      const onBox = $('ux-aim-on'); if (onBox) onBox.checked = !!a.enabled;
      $('ux-aim-str').value = a.strength; $('ux-aim-str-v').textContent = a.strength + '%';
      $('ux-aim-rad').value = Math.round(a.radius * 100); $('ux-aim-rad-v').textContent = Math.round(a.radius * 100) + '%';
      const sw = $('xh-swatches');
      if (sw && !sw.childElementCount) {
        const COLORS = ['#eaf2df', '#c7ff3d', '#ff5a3a', '#2ee6c8', '#ffd453', '#ff4fd8', '#5ab0ff'];
        COLORS.forEach((col) => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'xh-swatch'; b.dataset.col = col;
          b.style.background = col;
          b.addEventListener('click', () => {
            a.cfg.xhColor = col; a.applyCrosshair(); a.save();
            $('ux-xh-color').value = col;
            sw.querySelectorAll('.xh-swatch').forEach(x => x.classList.toggle('sel', x.dataset.col === col));
          });
          sw.appendChild(b);
        });
      }
      if (sw) sw.querySelectorAll('.xh-swatch').forEach(x => x.classList.toggle('sel', x.dataset.col === a.cfg.xhColor));
      const colIn = $('ux-xh-color'); if (colIn) colIn.value = a.cfg.xhColor || '#eaf2df';
      const stSel = $('ux-xh-style'); if (stSel) stSel.value = a.cfg.xhStyle || 'cross';
      $('ux-xh-size').value = a.cfg.xhSize || 100; $('ux-xh-size-v').textContent = (a.cfg.xhSize || 100) + '%';
      if (window.DHMapSize) { $('ux-map-size').value = window.DHMapSize.cfg.size; $('ux-map-size-v').textContent = window.DHMapSize.cfg.size + 'px'; }
      if (window.DHVitals) { $('ux-vit-on').checked = !!window.DHVitals.cfg.enabled; $('ux-vit-compact').checked = !!window.DHVitals.cfg.compact; }
      if (window.DHKills) { $('ux-kc-on').checked = !!window.DHKills.cfg.enabled; }
      if (window.DHWeather) $('ux-weather').value = window.DHWeather.current;
    } $('ux-t-smooth').value = T.smooth !== undefined ? T.smooth : 30; $('ux-t-dead').value = T.deadzone || 10;
    $('ux-t-scale-v').textContent = T.scale + '%'; $('ux-t-op-v').textContent = T.opacity + '%'; $('ux-t-sens-v').textContent = (T.sens || 100) + '%'; $('ux-t-smooth-v').textContent = (T.smooth !== undefined ? T.smooth : 30) + '%'; $('ux-t-dead-v').textContent = (T.deadzone || 10) + '%'; };
  list.addEventListener('change', (e) => { const i = e.target.closest('input[data-f]'); if (!i) return; S[i.dataset.f] = i.checked; save(); applyTouch(); if (i.dataset.f === 'wakelock') wl(); });
  pn.querySelectorAll('[data-all]').forEach((b) => { b.onclick = () => { FEATS.forEach((f) => { S[f.id] = b.dataset.all === '1'; }); save(); render(); applyTouch(); }; });
  pn.addEventListener('input', (e) => {
    if (e.target.id === 'ux-t-scale') { T.scale = +e.target.value; $('ux-t-scale-v').textContent = T.scale + '%'; }
    if (e.target.id === 'ux-t-op') { T.opacity = +e.target.value; $('ux-t-op-v').textContent = T.opacity + '%'; }
    if (e.target.id === 'ux-t-sens') { T.sens = +e.target.value; $('ux-t-sens-v').textContent = T.sens + '%'; if (G) G.sensitivity = 2.0 * (T.sens / 100); }
    if (e.target.id === 'ux-t-smooth') { T.smooth = +e.target.value; $('ux-t-smooth-v').textContent = T.smooth + '%'; }
    if (e.target.id === 'ux-t-dead') { T.deadzone = +e.target.value; $('ux-t-dead-v').textContent = T.deadzone + '%'; }
    if (window.DHAimAssist) {
      const a = window.DHAimAssist;
      if (e.target.id === 'ux-aim-on') { a.cfg.enabled = e.target.checked; a.save(); }
      if (e.target.id === 'ux-aim-str') { a.cfg.strength = +e.target.value; $('ux-aim-str-v').textContent = a.cfg.strength + '%'; a.save(); }
      if (e.target.id === 'ux-aim-rad') { a.cfg.radius = (+e.target.value) / 100; $('ux-aim-rad-v').textContent = (+e.target.value) + '%'; a.save(); }
      if (e.target.id === 'ux-xh-color') { a.cfg.xhColor = e.target.value; a.applyCrosshair(); a.save(); }
      if (e.target.id === 'ux-xh-style') { a.cfg.xhStyle = e.target.value; a.applyCrosshair(); a.save(); }
      if (e.target.id === 'ux-xh-size') { a.cfg.xhSize = +e.target.value; $('ux-xh-size-v').textContent = a.cfg.xhSize + '%'; a.applyCrosshair(); a.save(); }
      if (window.DHMapSize) {
        if (e.target.id === 'ux-map-size') { window.DHMapSize.set(+e.target.value); $('ux-map-size-v').textContent = window.DHMapSize.cfg.size + 'px'; }
      }
      if (window.DHVitals) {
        if (e.target.id === 'ux-vit-on') window.DHVitals.setEnabled(e.target.checked);
        if (e.target.id === 'ux-vit-compact') window.DHVitals.setCompact(e.target.checked);
      }
      if (window.DHKills && e.target.id === 'ux-kc-on') window.DHKills.setEnabled(e.target.checked);
      if (window.DHWeather && e.target.id === 'ux-weather') window.DHWeather.set(e.target.value);
    }
    save(); applyTouch();
  });
  pn.addEventListener('click', (e) => {
    if (!window.DHMapSize) return;
    const id = e.target && e.target.id;
    if (id === 'ux-map-tl') window.DHMapSize.setCorner('tl');
    if (id === 'ux-map-tr') window.DHMapSize.setCorner('tr');
    if (id === 'ux-map-bl') window.DHMapSize.setCorner('bl');
    if (id === 'ux-map-br') window.DHMapSize.setCorner('br');
    if (id === 'ux-map-reset') window.DHMapSize.reset();
    if (id === 'ux-kc-reset' && window.DHKills) window.DHKills.resetSession();
  });
  const open = () => { render(); pn.hidden = false; }, close = () => { pn.hidden = true; };
  $('ux-ft-x').onclick = close; pn.addEventListener('click', (e) => { if (e.target === pn) close(); }); $('ux-ft-stats').onclick = () => { close(); showStats(); };
  const LOBBY_EXTRA = ['btn-dhx-tex','btn-dhx-alarma','btn-dhx-clima','btn-dhx-detail','btn-dhx-vibe','btn-dhx-radar','btn-dhx-rays','btn-dhx-hudmin','btn-dhx-mapa','btn-dhx-orient','btn-auto-perf','btn-dhx-save','btn-anim-open','btn-saves','btn-leaderboard','btn-radio-menu','btn-show-tutorial','btn-open-daily','btn-training','btn-copy-id','btn-quick-mute','btn-quick-theme','btn-install'];
  const place = () => {
    const chips = document.querySelector('#screen-menu .lb-secondary'); if (chips && !$('btn-feat-open')) { const b = document.createElement('button'); b.id = 'btn-feat-open'; b.type = 'button'; b.className = 'lb-chip'; b.textContent = '⚙ Funciones'; b.onclick = open; chips.appendChild(b); }
    // La barra inferior queda corta: interruptores y duplicados se mudan aquí,
    // conservando su botón y su función (solo cambia de sitio).
    const host = $('ux-ft-lobby');
    if (host) for (const id of LOBBY_EXTRA) { const el = $(id); if (el && el.parentNode !== host) host.appendChild(el); }
    const q = $('ux-q-body'); if (q && !$('ux-q-feat')) { const b = document.createElement('button'); b.id = 'ux-q-feat'; b.type = 'button'; b.textContent = '⚙ Funciones'; b.onclick = open; q.appendChild(b); const s2 = document.createElement('button'); s2.id = 'ux-q-stats'; s2.type = 'button'; s2.textContent = '📊 Estadísticas'; s2.onclick = showStats; q.appendChild(s2); }
    const stg = $('screen-settings'); if (stg && !$('btn-feat-settings')) { const b = document.createElement('button'); b.id = 'btn-feat-settings'; b.type = 'button'; b.className = 'btn'; b.textContent = '⚙ FUNCIONES DEL JUEGO'; b.style.margin = '10px 0'; b.onclick = open; stg.appendChild(b); }
  };
  place(); setInterval(place, 1500);
  addEventListener('keydown', (e) => {
    if (typing(e) || e.repeat) return;
    if (e.code === 'Comma') pn.hidden ? open() : close();
    else if (e.code === 'Digit0' && on('stats') && (playing() || g.state === 'paused')) sp.hidden ? showStats() : (sp.hidden = true);
    else if (e.code === 'BracketRight' && on('markers') && playing()) {
      if (e.shiftKey) { markers.pop(); toast('📍 Marcador borrado.', 1500); return; }
      if (markers.length >= 4) markers.shift(); const p = g.player.position; markers.push({ pos: new THREE.Vector3(p.x, p.y, p.z) }); toast(`📍 Marcador M${markers.length} puesto.`, 1800); logFeed(`📍 Marcador M${markers.length}`);
    }
  });
  try { initFeatures2(g, { on, toast, haptic, st, mmss }); } catch (e) { console.warn('features2', e); }
    try { initFeatures3(g, { on, toast, haptic, st, mmss }); } catch (e) { console.warn('features3', e); }
  applyTouch();
  window.uxFeatures = { open, close, stats: st, markers, set: (id, v) => { S[id] = !!v; save(); } };
}
