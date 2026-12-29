// Dead Horizon - Paquete de mejoras: radar de zombis, vibración, rayos de luz, destello de disparo,
// casquillos, marcadores de impacto, parte de bajas, brújula a refugios y multijugador (nombres / aviso de red).
import * as THREE from 'three';
const G = () => window.__cloneXit;
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
const on = (k) => lsGet(k, '1') !== '0';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lite = () => document.body.classList.contains('dh-lite') || document.body.classList.contains('perf-flat');
const toast = (t, ms = 3200) => { const g = G(); try { if (g && g.depth3 && g.depth3.showToast) g.depth3.showToast(t, ms); } catch (e) { /* sin aviso */ } };
const wrap = (obj, name, fn) => {
  if (!obj || typeof obj[name] !== 'function' || obj[name]._dhx) return;
  const orig = obj[name].bind(obj);
  const w = (...a) => { let r; try { r = fn(orig, a); } catch (e) { r = orig(...a); } return r; };
  w._dhx = true; obj[name] = w;
};

// ---------------------------------------------------------------- DOM
const DOM = {};
function buildDom() {
  if (DOM.root) return;
  const root = document.createElement('div');
  root.id = 'dhx-root';
  root.innerHTML = `
    <div id="dhx-rays"><i></i><i></i><i></i><i></i><i></i></div>
    <div id="dhx-vignette"></div>
    <div id="dhx-lowhp"></div>
    <canvas id="dhx-radar"></canvas>
    <div id="dhx-hit"><b></b></div>
    <div id="dhx-killfeed"></div>
    <div id="dhx-shelter"><span class="a">➤</span><span class="t"></span></div>
    <div id="dhx-net">▲ CONEXIÓN PERDIDA · RECONECTANDO…</div>`;
  document.body.appendChild(root);
  DOM.root = root;
  DOM.rays = root.querySelector('#dhx-rays');
  DOM.vig = root.querySelector('#dhx-vignette');
  DOM.low = root.querySelector('#dhx-lowhp');
  DOM.radar = root.querySelector('#dhx-radar');
  DOM.hit = root.querySelector('#dhx-hit');
  DOM.feed = root.querySelector('#dhx-killfeed');
  DOM.shelter = root.querySelector('#dhx-shelter');
  DOM.net = root.querySelector('#dhx-net');
  buildAlarmEl();
  DOM.ctx = DOM.radar.getContext('2d');
  resize();
  window.addEventListener('resize', resize);
}
function resize() {
  if (!DOM.radar) return;
  const r = Math.min(window.devicePixelRatio || 1, 1.5);
  DOM.radar.width = Math.round(window.innerWidth * r);
  DOM.radar.height = Math.round(window.innerHeight * r);
  DOM.radar.style.width = window.innerWidth + 'px';
  DOM.radar.style.height = window.innerHeight + 'px';
  DOM.ratio = r;
}

// ---------------------------------------------------------------- vibración (visual + háptica)
const S = { trauma: 0, lastHeart: 0, lastShot: 0, ringA: 0 };
function shake(mag) { if (!on('dh.vibe')) return; S.trauma = Math.min(1, S.trauma + mag); }
function haptic(p) { if (!on('dh.vibe')) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* sin vibración */ } }
function applyShake(dt) {
  const g = G(); if (!g || !g.canvas) return;
  if (S.trauma <= 0.001 || lite()) { if (S.shaking) { g.canvas.style.transform = ''; S.shaking = false; } S.trauma = 0; return; }
  const t2 = S.trauma * S.trauma;
  const x = (Math.random() - 0.5) * 2 * 7 * t2, y = (Math.random() - 0.5) * 2 * 5 * t2, r = (Math.random() - 0.5) * 2 * 0.7 * t2;
  g.canvas.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(1.025)`;
  S.shaking = true;
  S.trauma = Math.max(0, S.trauma - dt * 1.9);
}

// ---------------------------------------------------------------- destello de boca de cañón y casquillos
let flashLight = null; const casings = [];
const _f = new THREE.Vector3(), _r = new THREE.Vector3();
function camBasis(cam) {
  cam.getWorldDirection(_f); _r.set(-_f.z, 0, _f.x).normalize();
}
function muzzleFlash() {
  const g = G(); if (!g || !g.scene || !g.camera || lite()) return;
  try {
    if (!flashLight) { flashLight = new THREE.PointLight('#ffdca8', 0, 14, 2); g.scene.add(flashLight); }
    camBasis(g.camera);
    flashLight.position.copy(g.camera.position).addScaledVector(_f, 1.1).addScaledVector(_r, 0.2); flashLight.position.y -= 0.12;
    flashLight.intensity = 70; flashLight.userData.t = 0.06;
  } catch (e) { /* sin luces */ }
}
const casingGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.032, 6);
const casingMat = new THREE.MeshStandardMaterial({ color: '#8d8466', metalness: 0.8, roughness: 0.4 });
function ejectCasing() {
  const g = G(); if (!g || !g.scene || !g.camera || lite() || casings.length >= 10) return;
  try {
    camBasis(g.camera);
    const m = new THREE.Mesh(casingGeo, casingMat);
    m.position.copy(g.camera.position).addScaledVector(_f, 0.5).addScaledVector(_r, 0.18); m.position.y -= 0.14;
    const v = new THREE.Vector3().copy(_r).multiplyScalar(1.8 + Math.random() * 0.8); v.y = 1.6 + Math.random() * 0.8; v.addScaledVector(_f, -0.3);
    m.userData.v = v; m.userData.t = 1.1;
    g.scene.add(m); casings.push(m);
  } catch (e) { /* sin casquillos */ }
}
function stepCasings(dt) {
  const g = G(); if (!g) return;
  if (flashLight && flashLight.userData.t > 0) { flashLight.userData.t -= dt; if (flashLight.userData.t <= 0) flashLight.intensity = 0; }
  for (let i = casings.length - 1; i >= 0; i--) {
    const m = casings[i], v = m.userData.v;
    v.y -= 9.8 * dt; m.position.addScaledVector(v, dt); m.rotation.x += 14 * dt; m.rotation.z += 9 * dt;
    m.userData.t -= dt;
    if (m.position.y < 0.02) { m.position.y = 0.02; v.set(0, 0, 0); }
    if (m.userData.t <= 0) { g.scene.remove(m); casings.splice(i, 1); }
  }
}

// ---------------------------------------------------------------- marcador de impacto y parte de bajas
function hitMarker(kill, head) {
  if (!DOM.hit) return;
  DOM.hit.className = kill ? 'kill' : (head ? 'head' : '');
  void DOM.hit.offsetWidth; DOM.hit.classList.add('show');
}
function feed(text, cls = '') {
  if (!DOM.feed) return;
  const d = document.createElement('div'); d.className = 'row ' + cls; d.textContent = text;
  DOM.feed.prepend(d);
  while (DOM.feed.children.length > 4) DOM.feed.lastChild.remove();
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 500); }, 3200);
}

// ---------------------------------------------------------------- radar de zombis alrededor de la mira
const COL = { walker: '#c9bfae', runner: '#d08a5a', brute: '#b5523d', spitter: '#9fb06a', screamer: '#c9a24a', bloater: '#d9a441', climber: '#9a86c2' };
let fwd = null;
function drawRadar() {
  const g = G(), ctx = DOM.ctx; if (!g || !ctx) return;
  const W = DOM.radar.width, H = DOM.radar.height, k = DOM.ratio || 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  if (g.state !== 'playing' || !g.camera || !g.player) { S.ringA = 0; return; }
  ctx.scale(k, k);
  const w = window.innerWidth, h = window.innerHeight, cx = w / 2, cy = h * 0.5, R = Math.min(w, h) * 0.235;
  const V = THREE.Vector3; fwd = fwd || new V(); g.camera.getWorldDirection(fwd);
  const fx = fwd.x, fz = fwd.z, fl = Math.hypot(fx, fz) || 1, ux = fx / fl, uz = fz / fl, rx = -uz, rz = ux;
  const px = g.player.position.x, pz = g.player.position.z;
  let near = 0, threat = 0, closest = 999;
  const marks = [];
  if (on('dh.radar') && g.zombies && g.zombies.zombies) {
    for (const z of g.zombies.zombies) {
      if (z.state === 'dead' || !z.model) continue;
      const dx = z.model.position.x - px, dz = z.model.position.z - pz, d = Math.hypot(dx, dz);
      if (d > 45) continue;
      const th = Math.atan2(dx * rx + dz * rz, dx * ux + dz * uz);
      marks.push([th, d, z.type]);
      near++; closest = Math.min(closest, d);
      threat += (z.type === 'brute' ? 3 : z.type === 'bloater' ? 2.5 : z.type === 'runner' || z.type === 'climber' ? 1.6 : 1) * (d < 15 ? 2 : d < 30 ? 1.2 : 0.6);
    }
  }
  S.ringA += ((near ? 1 : 0) - S.ringA) * 0.18;
  if (S.ringA > 0.02) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(210,205,190,${0.10 * S.ringA})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 - Math.PI / 2;
      ctx.strokeStyle = `rgba(210,205,190,${0.18 * S.ringA})`; ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (R - (i % 3 === 0 ? 7 : 4)), cy + Math.sin(a) * (R - (i % 3 === 0 ? 7 : 4)));
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
    }
    const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 160);
    for (const [th, d, type] of marks) {
      const prox = 1 - d / 45, a = th - Math.PI / 2, half = 0.07 + prox * 0.12;
      ctx.strokeStyle = COL[type] || COL.walker; ctx.globalAlpha = clamp(0.25 + prox * 0.75, 0.2, 1) * S.ringA * (d < 14 ? pulse : 1);
      ctx.lineWidth = 3 + prox * 6;
      ctx.beginPath(); ctx.arc(cx, cy, R + 3 + prox * 3, a - half, a + half); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // aliados: marcador en el anillo y nombre sobre ellos
  const mp = g.multiplayer;
  if (mp && mp.remotePlayers && mp.remotePlayers.size) {
    const cam = g.camera;
    for (const rp of mp.remotePlayers.values()) {
      if (!rp.mesh) continue;
      const p = rp.mesh.position, dx = p.x - px, dz = p.z - pz, d = Math.hypot(dx, dz);
      const name = String((rp.data && rp.data.username) || '?').slice(0, 12);
      const hp = clamp(Number(rp.health ?? (rp.data && rp.data.health) ?? 100), 0, 100);
      const pv = new V(p.x, p.y + 2.05, p.z).project(cam);
      const sx = (pv.x * 0.5 + 0.5) * w, sy = (-pv.y * 0.5 + 0.5) * h;
      if (pv.z < 1 && sx > 20 && sx < w - 20 && sy > 20 && sy < h - 20 && d < 90) {
        ctx.font = '700 11px "Barlow Condensed",sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(sx - 24, sy + 6, 48, 5);
        ctx.fillStyle = hp > 50 ? '#9db39b' : hp > 25 ? '#c9a24a' : '#b5523d'; ctx.fillRect(sx - 23, sy + 7, 46 * hp / 100, 3);
        ctx.fillStyle = '#d8d6cc'; ctx.fillText(`${Math.round(d)} m`, sx, sy + 22);
      } else if (d > 4) {
        const th = Math.atan2(dx * rx + dz * rz, dx * ux + dz * uz), a = th - Math.PI / 2;
        const ex = cx + Math.cos(a) * (R + 16), ey = cy + Math.sin(a) * (R + 16);
        ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
        ctx.fillStyle = '#8fb0aa'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill(); ctx.restore();
        ctx.font = '700 10px "Barlow Condensed",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#b9cfca';
        ctx.fillText(name.slice(0, 6), ex + Math.cos(a) * 18, ey + Math.sin(a) * 18 + 3);
      }
    }
  }
  // etiquetas bajo el anillo
  ctx.textAlign = 'center';
  let y = cy + R + 18;
  if (near && on('dh.radar')) {
    const lvl = threat > 14 ? 'ALTA' : threat > 6 ? 'MEDIA' : 'BAJA';
    ctx.fillStyle = lvl === 'ALTA' ? '#c4523b' : lvl === 'MEDIA' ? '#c9a24a' : '#b8b4a6';
    ctx.font = '800 12px "Barlow Condensed",sans-serif';
    ctx.fillText(`AMENAZA ${lvl} · ${near} CERCA · ${Math.round(closest)} m`, cx, y); y += 16;
  }
  const wp = g.weapons && g.weapons.current;
  if (wp && Number.isFinite(wp.ammo) && wp.magazine && !g.weapons.isReloading) {
    const blink = Math.sin(performance.now() / 220) > -0.2;
    if (wp.ammo === 0 && blink) { ctx.fillStyle = '#c4523b'; ctx.font = '800 13px "Barlow Condensed",sans-serif'; ctx.fillText('SIN BALAS · RECARGA', cx, y); }
    else if (wp.ammo > 0 && wp.ammo <= Math.ceil(wp.magazine * 0.2) && blink) { ctx.fillStyle = '#c9a24a'; ctx.font = '800 12px "Barlow Condensed",sans-serif'; ctx.fillText('MUNICIÓN BAJA', cx, y); }
  }
}

// ---------------------------------------------------------------- estado lento (rayos, viñeta, vida baja, refugio, noche)
let wasNight = null;
function slowTick() {
  const g = G(); if (!g || !DOM.root) return;
  const playing = g.state === 'playing';
  DOM.root.classList.toggle('on', playing);
  if (!playing) return;
  const env = g.environment || {};
  const day = clamp(env.daylight ?? 1, 0, 1), cloud = clamp(env.cloudAmount ?? 0, 0, 1), rain = clamp(env.rainAmount ?? 0, 0, 1), fog = clamp(env.fogAmount ?? 0, 0, 1);
  const sunny = day * (1 - cloud * 0.8) * (1 - rain * 0.9);
  const moon = (1 - day) * (1 - cloud) * 0.12;
  const op = on('dh.rays') && !lite() ? clamp(sunny * 0.55 + moon + fog * 0.1 * day, 0, 0.6) : 0;
  DOM.rays.style.opacity = op.toFixed(2);
  DOM.rays.classList.toggle('moon', day < 0.35);
  const hp = Number(g.player && g.player.health);
  if (Number.isFinite(hp)) {
    const k = clamp((38 - hp) / 38, 0, 1);
    DOM.low.style.opacity = (k * 0.95).toFixed(2);
    DOM.low.classList.toggle('beat', k > 0);
    if (hp > 0 && hp < 30 && performance.now() - S.lastHeart > 1100) { S.lastHeart = performance.now(); haptic([38, 90, 38]); shake(0.08); }
  }
  // brújula al refugio más cercano
  try {
    const sh = g.bases && g.bases.shelters; const px = g.player.position.x, pz = g.player.position.z;
    if (sh && sh.length) {
      let best = null, bd = 1e9;
      for (const s of sh) { const d = Math.hypot(s.x - px, s.z - pz); if (d < bd) { bd = d; best = s; } }
      if (best && bd > 22 && fwd) {
        const dx = best.x - px, dz = best.z - pz, fl = Math.hypot(fwd.x, fwd.z) || 1, ux = fwd.x / fl, uz = fwd.z / fl;
        const th = Math.atan2(dx * -uz + dz * ux, dx * ux + dz * uz);
        DOM.shelter.querySelector('.a').style.transform = `rotate(${(th - Math.PI / 2).toFixed(2)}rad)`;
        DOM.shelter.querySelector('.t').textContent = `${best.name.toUpperCase()} · ${Math.round(bd)} m`;
        DOM.shelter.classList.add('show');
      } else DOM.shelter.classList.remove('show');
    }
  } catch (e) { /* sin refugios */ }
  // aviso de noche / amanecer
  const night = day < 0.25;
  if (wasNight === null) wasNight = night;
  else if (night !== wasNight) {
    wasNight = night;
    toast(night ? '● Cae la noche. Oscuridad total: usa la linterna y busca luz.' : '● Amanece. Ya se ve algo.', 4200);
  }
}


// ---------------------------------------------------------------- alarma de proximidad
const AL = { on: false, level: 0, lastBeep: 0, lastNear: 0, cooldown: 0 };
const ALARM_KEY = 'dh.alarma';
const alarmOn = () => { try { return localStorage.getItem(ALARM_KEY) !== '0'; } catch (e) { return true; } };
function alarmTick(now) {
  const g = G(); if (!g || g.state !== 'playing' || !g.player || !g.zombies) return;
  if (!alarmOn()) { if (AL.on) { AL.on = false; AL.level = 0; } return; }
  const px = g.player.position.x, pz = g.player.position.z;
  let near = 0, closest = 999, threat = 0;
  for (const z of g.zombies.zombies) {
    if (z.state === 'dead' || !z.model) continue;
    const d = Math.hypot(z.model.position.x - px, z.model.position.z - pz);
    if (d < 32) {
      near++; closest = Math.min(closest, d);
      threat += (z.type === 'brute' ? 3 : z.type === 'bloater' ? 2.5 : z.type === 'runner' ? 1.8 : 1) * (1 - d / 40);
    }
  }
  const level = threat > 9 || closest < 10 ? 3 : threat > 4 || closest < 18 ? 2 : near > 0 ? 1 : 0;
  if (level > 0) AL.lastNear = now;
  const active = level > 0 || (now - AL.lastNear < 6000 && AL.level > 0);
  if (level !== AL.level) {
    AL.level = level;
    AL.on = active;
    if (level === 3 && !AL.armed) { AL.armed = true; try { g.audio && g.audio.hordeHorn && g.audio.hordeHorn(0.55); } catch (e) { /* sin audio */ } }
    if (level < 3) AL.armed = false;
  }
  if (!active) return;
  const gap = level === 3 ? 850 : level === 2 ? 1600 : 2800;
  if (now - AL.lastBeep >= gap) {
    AL.lastBeep = now;
    try {
      const a = g.audio;
      if (a && a.turretAlarm) a.turretAlarm(level === 3 ? 1.1 : level === 2 ? 0.7 : 0.45, level === 3 ? 60 : level === 2 ? 0 : -40);
    } catch (e) { /* sin audio */ }
    if (level === 3) haptic([30, 60, 30]);
  }
  if (DOM.alarm) {
    DOM.alarm.className = `lvl${level} show`;
    DOM.alarm.textContent = level === 3 ? '▲ PELIGRO · INFECTADOS ENCIMA' : level === 2 ? `▲ ALERTA · ${near} INFECTADO${near === 1 ? '' : 'S'} CERCA` : closest > 200 ? '· SIN MOVIMIENTO CERCA ·' : `· MOVIMIENTO · ${Math.round(closest)} m`;
  }
}
function buildAlarmEl() {
  if (DOM.alarm) return;
  const d = document.createElement('div'); d.id = 'dh-alarm';
  document.body.appendChild(d); DOM.alarm = d;
}

// ---------------------------------------------------------------- enganches al juego
function install(g) {
  if (g._dhxInstalled) return; g._dhxInstalled = true;
  wrap(g, 'shoot', (o, a) => {
    const w = g.weapons && g.weapons.current; const before = w ? w.ammo : 0;
    const r = o(...a);
    if (w && w.ammo < before) { S.lastShot = performance.now(); const heavy = w.id === 'shotgun'; shake(heavy ? 0.34 : 0.17); haptic(heavy ? 22 : 10); muzzleFlash(); ejectCasing(); }
    return r;
  });
  if (g.player) wrap(g.player, 'damage', (o, a) => { const r = o(...a); shake(0.55); haptic([35, 25, 60]); return r; });
  if (g.audio) { wrap(g.audio, 'crash', (o, a) => { shake(0.65); haptic([70, 30, 110]); return o(...a); }); }
  if (g.zombies) {
    wrap(g.zombies, 'damage', (o, a) => {
      const r = o(...a);
      if (performance.now() - S.lastShot < 500) {
        const info = a[2] || {};
        hitMarker(r && r.killed, info.zone === 'head');
      }
      return r;
    });
    wrap(g.zombies, 'kill', (o, a) => {
      const z = a[0]; const alive = z && z.state !== 'dead';
      const r = o(...a);
      if (alive && z && z.config) {
        const head = !!a[1];
        feed(`☠ ${z.config.name || z.type}${head ? ' · CABEZA' : ''}${z.isBoss ? ' · JEFE' : ''}`, head ? 'head' : '');
        if (z.type === 'bloater') shake(0.4);
        if (performance.now() - S.lastShot < 600) hitMarker(true, head);
      }
      return r;
    });
  }
  const mp = g.multiplayer;
  if (mp && mp.on && !mp._dhxBound) {
    mp._dhxBound = true;
    mp.on('status', (s) => { if (DOM.net) DOM.net.classList.toggle('show', !!(mp.currentRoom && s && s.connected === false)); });
    mp.on('player_disconnected', (m) => feed(`▲ ${m && m.username ? m.username : 'Un aliado'} perdió la conexión`));
    mp.on('player_reconnected', (m) => feed(`✔ ${m && m.username ? m.username : 'Un aliado'} volvió`));
  }
}

let last = performance.now(), slowT = 0, radarT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const g = G();
  if (!g) return;
  if (!g._dhxInstalled && g.zombies && g.player && g.camera) { buildDom(); install(g); }
  if (!DOM.root) return;
  if (document.hidden) return;
  applyShake(dt); stepCasings(dt);
  radarT += dt; if (radarT >= 0.033) { radarT = 0; drawRadar(); }
  slowT += dt; if (slowT >= 0.4) { slowT = 0; slowTick(); }
  if (now - (S.lastAlarm || 0) > 260) { S.lastAlarm = now; alarmTick(now); }
}

// ---------------------------------------------------------------- interruptores en el lobby
function chip(id, key, label, onMsg, offMsg) {
  const row = document.querySelector('.lb-secondary');
  if (!row || document.getElementById(id)) return;
  const b = document.createElement('button');
  b.id = id; b.type = 'button'; b.className = 'lb-chip';
  const paint = () => { b.textContent = `${label}: ${on(key) ? 'Sí' : 'No'}`; };
  paint();
  b.addEventListener('click', () => { lsSet(key, on(key) ? '0' : '1'); paint(); toast(on(key) ? onMsg : offMsg); if (key === 'dh.vibe' && on(key)) haptic(30); });
  row.insertBefore(b, row.firstChild);
}
function chips() {
  chip('btn-dhx-rays', 'dh.rays', '● Rayos de luz', 'Rayos de luz activados.', 'Rayos de luz desactivados.');
  chip('btn-dhx-radar', 'dh.radar', '● Radar de zombis', 'Radar de zombis activado.', 'Radar de zombis desactivado.');
  chip('btn-dhx-vibe', 'dh.vibe', '● Vibración', 'Vibración activada.', 'Vibración desactivada.');
  chip('btn-dhx-detail', 'dh.detail', '● Suciedad y escombros', 'Detalle del mundo activado.', 'Detalle del mundo desactivado.');
  chip('btn-dhx-clima', 'dh.clima', '● Niebla y clima', 'Niebla y clima detallado activados.', 'Niebla y clima detallados desactivados.');
  chip('btn-dhx-alarma', 'dh.alarma', '● Alarma de zombis', 'Alarma sonora activada.', 'Alarma sonora desactivada.');
  chip('btn-dhx-tex', 'dh.texturas', '● Texturas realistas', 'Texturas activadas.', 'Texturas desactivadas.');
}
chips();
requestAnimationFrame(frame);
