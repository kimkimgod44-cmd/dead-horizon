// CLONE XIT - Funciones extra (lote 2). Se activan desde el panel ⚙ Funciones (tecla ,)
const TIPS = ['Los infectados oyen los disparos: usa silenciador si quieres pasar desapercibido.', 'Las torretas de la base te cubren: quédate cerca de ellas al recargar.', 'En el garaje (tecla 8) puedes reparar el auto y llenar el tanque.', 'Un vendaje (tecla 5) detiene el sangrado.',
  'La linterna atrae a los infectados: apágala si te estás ocultando.', 'Marca lugares importantes con ] y búscalos en el radar.', 'Con la tecla 9 vuelves a la base si no hay infectados cerca.', 'Los autos hacen ruido: úsalos para escapar, no para pasar desapercibido.', 'Pulsa 0 para ver tus estadísticas de la sesión.', 'Los portones de la base están al este y al oeste.'];
export const FEATS2 = [
  { id: 'horde', icon: '☠️', name: 'Alerta de horda', desc: 'Avisa cuando 6 o más infectados te persiguen.' },
  { id: 'alive', icon: '🧟', name: 'Infectados vivos', desc: 'Contador de infectados en el mapa.' },
  { id: 'critbeep', icon: '🚨', name: 'Pitido de vida crítica', desc: 'Alarma sonora con menos de 20 % de vida.' },
  { id: 'carnav', icon: '🧭', name: 'Brújula al auto más cercano', desc: 'Distancia y flecha al vehículo más cercano.' },
  { id: 'cardash', icon: '🏎️', name: 'Velocímetro y estado del auto', desc: 'km/h y salud del vehículo, con aviso de daño.' },
  { id: 'provis', icon: '🎒', name: 'Provisiones en pantalla', desc: 'Vendas, botiquines, comida y agua.' },
  { id: 'summary', icon: '🏁', name: 'Resumen y récords al terminar', desc: 'Panel con tu partida y tus mejores marcas.' },
  { id: 'tips', icon: '💡', name: 'Consejos de supervivencia', desc: 'Un consejo cada pocos minutos si no hay peligro.' },
  { id: 'toastq', icon: '🗨️', name: 'Avisos en fila', desc: 'Evita que los avisos se tapen entre sí o se repitan.' },
  { id: 'saver', icon: '🔋', name: 'Ahorro de batería automático', desc: 'Con menos de 20 % quita animaciones y baja la resolución.' },
  { id: 'battery', icon: '🪫', name: 'Batería en pantalla', desc: 'Nivel de batería del teléfono.', def: false },
  { id: 'fps', icon: '📈', name: 'Contador de FPS', desc: 'Fotogramas por segundo en pantalla.', def: false },
  { id: 'realclock', icon: '⌚', name: 'Hora real', desc: 'La hora de tu teléfono.', def: false },
  { id: 'mutebtn', icon: '🔇', name: 'Silencio rápido', desc: 'Botón en el menú rápido (⋯) para silenciar el juego.' }
];

export function initFeatures2(g, api) {
  const { on, toast, haptic, st, mmss } = api; const playing = () => g.state === 'playing';
  const pills = (window.__uxPillList = window.__uxPillList || []);
  const arrowTo = (x, z) => { const p = g.player.position; const d = { x: 0, z: 0 }; const v = g.camera.getWorldDirection(new g.camera.position.constructor()); d.x = v.x; d.z = v.z; const ang = Math.atan2(x - p.x, z - p.z) - Math.atan2(d.x, d.z); return '↑↗→↘↓↙←↖'[Math.round((((ang % 6.2832) + 6.2832) % 6.2832) / 0.7854) % 8]; };
  const pill = (c, t) => `<span class="${c}">${t}</span>`;

  // ---- horda, vivos, vehiculos, provisiones, hora, fps, bateria
  let hordeCd = 0, fps = 60, frames = 0, ft = performance.now(), batt = null, carWarn = false;
  (function loop() { requestAnimationFrame(loop); frames++; const n = performance.now(); if (n - ft >= 1000) { fps = Math.round((frames * 1000) / (n - ft)); frames = 0; ft = n; } })();
  if (navigator.getBattery) navigator.getBattery().then((b) => { batt = b; }).catch(() => {});
  pills.push(() => {
    if (!playing()) return ''; let h = ''; const Z = g.zombies.zombies;
    if (on('horde')) { const n = Z.filter((z) => z.state === 'chase' || z.state === 'attack').length; if (n >= 6) { h += pill('z', `☠ HORDA ${n}`); if (performance.now() > hordeCd) { hordeCd = performance.now() + 30000; toast('☠ ¡Una horda te persigue! Busca la base o un auto.', 3600); haptic([60, 40, 60]); } } }
    if (on('alive')) h += pill('b', `🧟 ${g.zombies.aliveCount}`);
    const v = g.vehicles.active;
    if (on('carnav') && !v) { let best = null, bd = 150; for (const c of g.vehicles.vehicles) { if (c.exploded) continue; const d = Math.hypot(c.group.position.x - g.player.position.x, c.group.position.z - g.player.position.z); if (d < bd && d > 4) { bd = d; best = c; } } if (best) h += pill('b', `🚗 ${Math.round(bd)} m ${arrowTo(best.group.position.x, best.group.position.z)}`); }
    if (on('cardash') && v) { const hp = Math.round((v.health / v.maxHealth) * 100); h += pill('b', `🏎 ${Math.round(Math.abs(v.speed) * 3.6)} km/h`) + pill(hp < 30 ? 'z' : 'b', `🔧 ${hp}%`); if (hp < 30 && !carWarn) { carWarn = true; toast('🔧 El auto está muy dañado.', 2400); } if (hp > 50) carWarn = false; }
    if (on('provis') && g.inventory) { const c = (id) => g.inventory.count(id); h += pill('b', `🩹${c('bandage') + c('medkit')} 🍖${c('food') + c('food_conserved')} 💧${c('water')}`); }
    if (on('battery') && batt) h += pill(batt.level < 0.2 && !batt.charging ? 'z' : 'b', `${batt.charging ? '⚡' : '🔋'} ${Math.round(batt.level * 100)}%`);
    if (on('fps')) h += pill(fps < 25 ? 'z' : 'b', `📈 ${fps} FPS`);
    if (on('realclock')) h += pill('b', '⌚ ' + new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }));
    return h;
  });

  // ---- pitido de vida critica y consejos
  let tipAt = performance.now() + 180000;
  setInterval(() => {
    if (!playing()) return; const p = g.player;
    if (on('critbeep') && p.alive && p.health < 20) { try { g.audio.noiseBurst(0.07, 1100, 2, 0.12); } catch (e) { /* */ } }
    const now = performance.now();
    if (on('tips') && now > tipAt && !g.vehicles.active && !g.zombies.zombies.some((z) => z.state !== 'dead' && Math.hypot(z.model.position.x - p.position.x, z.model.position.z - p.position.z) < 25)) { tipAt = now + 180000; toast('💡 ' + TIPS[Math.floor(Math.random() * TIPS.length)], 4200); }
  }, 1800);

  // ---- avisos en fila (no se tapan ni se repiten)
  const d3 = g.depth3;
  if (d3 && d3.showToast && !d3.__uxQ) {
    d3.__uxQ = true; const orig = d3.showToast.bind(d3); const q = []; let busy = 0, last = '', lastT = 0;
    d3.showToast = function (text, ms = 3000) {
      if (!on('toastq')) return orig(text, ms);
      const n = performance.now(); if (text === last && n - lastT < 2500) return; last = text; lastT = n;
      if (n < busy) { if (q.length >= 3) q.shift(); q.push([text, ms]); return; }
      busy = n + Math.min(ms, 2600); orig(text, ms);
    };
    setInterval(() => { if (q.length && performance.now() >= busy) { const [t, ms] = q.shift(); busy = performance.now() + Math.min(ms, 2600); orig(t, ms); } }, 200);
  }

  // ---- resumen y records
  const KEY = 'ux.records.v1'; let rec = {}; try { rec = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* */ }
  const sum = document.createElement('div'); sum.id = 'ux-sum'; sum.hidden = true; document.body.appendChild(sum);
  let base = null, prev = null, runStart = 0;
  setInterval(() => {
    const s = g.state; if (s === 'playing' && prev !== 'playing' && prev !== 'paused') { base = { ...st }; runStart = performance.now(); }
    prev = s;
    const over = (g.screens.gameover && g.screens.gameover.classList.contains('active')) || (g.screens.victory && g.screens.victory.classList.contains('active')) || s === 'victory';
    if (over && base && on('summary')) {
      const k = st.kills - base.kills, hs = st.heads - base.heads, sh = st.shots - base.shots, hi = st.hits - base.hits, t = Math.round((performance.now() - runStart) / 1000), dist = Math.round(st.dist - base.dist), acc = sh ? Math.min(100, Math.round((hi / sh) * 100)) : 0;
      const nr = []; if (k > (rec.kills || 0)) { rec.kills = k; nr.push('Más bajas'); } if (t > (rec.time || 0)) { rec.time = t; nr.push('Más tiempo vivo'); } if (acc > (rec.acc || 0) && sh > 10) { rec.acc = acc; nr.push('Mejor precisión'); } rec.runs = (rec.runs || 0) + 1;
      try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) { /* */ }
      const row = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`;
      sum.innerHTML = `<div class="ux-an-card"><div class="ux-an-head"><b>🏁 RESUMEN DE LA PARTIDA</b><button type="button" id="ux-sum-x">✕</button></div><div class="ux-st-list">${row('Bajas', k)}${row('Headshots', hs)}${row('Precisión', acc + ' %')}${row('Distancia', dist + ' m')}${row('Tiempo', mmss(t))}</div>${nr.length ? `<div class="ux-an-sec">🏆 NUEVOS RÉCORDS: ${nr.join(' · ')}</div>` : ''}<div class="ux-an-sec">TUS RÉCORDS</div><div class="ux-st-list">${row('Más bajas', rec.kills || 0)}${row('Más tiempo vivo', mmss(rec.time || 0))}${row('Mejor precisión', (rec.acc || 0) + ' %')}${row('Partidas', rec.runs)}</div></div>`;
      sum.hidden = false; document.getElementById('ux-sum-x').onclick = () => { sum.hidden = true; }; base = null;
    }
  }, 700);
  sum.addEventListener('click', (e) => { if (e.target === sum) sum.hidden = true; });

  // ---- ahorro de bateria
  let saverOn = false, memo = null, auto = false, prPrev = null;
  const IDS = ['screens', 'modals', 'buttons', 'lobbyfx', 'hud', 'ambient', 'gunfx'];
  const setSaver = (v, byAuto) => {
    if (v === saverOn) return; saverOn = v; const A = window.uxAnimations; if (!A) return;
    if (v) { memo = { ...(window.__uxAnim || {}) }; IDS.forEach((i) => A.set(i, false)); try { prPrev = g.renderer.getPixelRatio(); g.renderer.setPixelRatio(Math.min(prPrev, 1)); } catch (e) { /* */ } auto = !!byAuto; toast('🔋 Ahorro de batería activado.', 2400); }
    else { if (memo) IDS.forEach((i) => A.set(i, memo[i] !== false)); try { if (prPrev) g.renderer.setPixelRatio(prPrev); } catch (e) { /* */ } toast('🔋 Ahorro de batería desactivado.', 2000); }
    const b = document.getElementById('ux-q-saver'); if (b) b.classList.toggle('on', saverOn);
  };
  setInterval(() => { if (!on('saver') || !batt) return; if (!saverOn && batt.level < 0.2 && !batt.charging) setSaver(true, true); else if (saverOn && auto && (batt.charging || batt.level > 0.3)) setSaver(false); }, 5000);

  // ---- botones del menu rapido
  let muted = false, vol = 0.7;
  setInterval(() => {
    const q = document.getElementById('ux-q-body'); if (!q) return;
    if (!document.getElementById('ux-q-saver')) { const b = document.createElement('button'); b.id = 'ux-q-saver'; b.type = 'button'; b.textContent = '🔋 Ahorro'; b.onclick = () => setSaver(!saverOn, false); q.appendChild(b); }
    if (on('mutebtn') && !document.getElementById('ux-q-mute')) { const b = document.createElement('button'); b.id = 'ux-q-mute'; b.type = 'button'; b.textContent = '🔇 Silencio'; b.onclick = () => { try { if (!muted) { vol = g.audio.volume || 0.7; g.audio.setVolume(0); } else g.audio.setVolume(vol); muted = !muted; b.textContent = muted ? '🔊 Activar sonido' : '🔇 Silencio'; } catch (e) { /* */ } }; q.appendChild(b); }
  }, 1500);
}
