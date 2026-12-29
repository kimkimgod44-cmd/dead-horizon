// CLONE XIT - UX Extra: carga por pasos, login, garaje, defensa de base, colisiones, zombis sin brillo y utilidades
import * as THREE from 'three';
import { CAR_SPECS } from './car-models.js';
import { buildStructureMesh } from './bases.js';
import { terrainH } from './terrain.js';
import { toLambert } from './glb-zombies.js';
import { animOn } from './ux-anim.js';

const $ = (id) => document.getElementById(id);
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const idle = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const toast = (g, t, ms = 3200) => { try { g.depth3.showToast(t, ms); } catch (e) { /* sin aviso */ } };
const typing = (e) => { const t = e && e.target; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };

// ------------------------------------------------------------------ pantalla de carga (paso por paso)
const TIPS = ['Las barricadas y torretas del refugio se reparan solas cuando no hay infectados cerca.', 'Pulsa 8 cerca del garaje de la base (o usa el panel) para sacar un auto al instante.', 'Los infectados oyen los disparos: usa silenciador y linterna con cuidado.',
  'La base tiene portones este y oeste: sal por ahí con el auto.', 'Pulsa P para tomar una foto de tu partida.', 'Con poco combustible el auto se detiene: repostalo en el garaje.', 'Cada arma tiene un acabado distinto: míralas en el arsenal.'];

export function createLoader() {
  const el = document.createElement('div'); el.id = 'ux-loader';
  el.innerHTML = `<div class="ux-ld-bg"></div><div class="ux-ld-card"><div class="ux-ld-logo">CX</div><h1>CLONE XIT</h1><small>APOCALYPSE ZERO</small>
    <div class="ux-ld-bar"><i id="ux-ld-fill"></i></div><div class="ux-ld-row"><span id="ux-ld-step">Iniciando…</span><b id="ux-ld-pct">0%</b></div><p id="ux-ld-tip"></p><button id="ux-ld-skip" type="button" hidden>SALTAR</button></div>`;
  document.body.appendChild(el);
  let tip = 0; const tipEl = el.querySelector('#ux-ld-tip'); const rot = () => { tipEl.textContent = '★ ' + TIPS[tip++ % TIPS.length]; }; rot(); setInterval(() => { if (!el.classList.contains('off')) rot(); }, 3500);
  const api = {
    el, shown: true,
    set(p, label) { el.querySelector('#ux-ld-fill').style.width = Math.round(p * 100) + '%'; el.querySelector('#ux-ld-pct').textContent = Math.round(p * 100) + '%'; if (label) el.querySelector('#ux-ld-step').textContent = label; },
    show(label) { el.classList.remove('off'); this.shown = true; this.set(0, label || 'Cargando…'); },
    hide() { el.classList.add('off'); this.shown = false; }
  };
  const skip = el.querySelector('#ux-ld-skip'); skip.onclick = () => api.hide(); setTimeout(() => { skip.hidden = false; }, 7000); setTimeout(() => { if (api.shown) api.hide(); }, 30000);
  return api;
}

export async function runBootSteps(loader, steps) {
  const total = steps.reduce((a, s) => a + (s.weight || 1), 0); let done = 0;
  for (const s of steps) {
    loader.set(done / total, s.label);
    try { await s.run((f) => loader.set((done + (s.weight || 1) * f) / total, s.label)); } catch (e) { console.warn('paso', s.label, e); }
    done += s.weight || 1; await frame(); await idle(s.gap ?? 16);
  }
  loader.set(1, 'Listo');
}

function netMs(url, fallback) { try { const list = performance.getEntriesByName(url); const e = list[list.length - 1]; if (e && e.duration > 0) return Math.round(e.duration); } catch (err) { /* sin medición */ } return fallback; }

export function warmServer() {
  return async () => {
    const base = localStorage.getItem('deadHorizon.apiUrl') || 'https://zombi-servidor.onrender.com'; const t0 = performance.now();
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 9000);
    try { const r = await fetch(base + '/api/health', { cache: 'no-store', signal: ctl.signal }); window.__uxServer = { ok: r.ok, ms: netMs(base + '/api/health', Math.round(performance.now() - t0)) }; }
    catch (e) { window.__uxServer = { ok: false, ms: -1 }; }
    clearTimeout(to);
  };
}

export function preloadAssets(urls) {
  return async (prog) => {
    for (let i = 0; i < urls.length; i++) {
      const u = urls[i];
      try { if (/\.(jpe?g|png|webp)$/i.test(u)) { const im = new Image(); im.src = u; await Promise.race([im.decode ? im.decode().catch(() => {}) : idle(10), new Promise((res) => setTimeout(res, 6000))]); } else { const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 8000); try { const r = await fetch(u, { signal: ctl.signal }); await r.arrayBuffer(); } finally { clearTimeout(to); } } } catch (e) { /* sigue */ }
      prog((i + 1) / urls.length); await idle(8);
    }
  };
}

export function matchLoader(g, loader) {
  const btn = $('btn-play'); if (!btn) return;
  btn.addEventListener('click', () => {
    loader.show('Entrando a la zona…'); const t0 = performance.now(); let good = 0, last = performance.now();
    const tick = () => {
      const now = performance.now(), dt = now - last; last = now; good = dt < 42 ? good + 1 : 0;
      const el = (now - t0) / 1000; loader.set(Math.min(0.97, el / 3.5 + good / 120), good > 10 ? 'Estabilizando el mundo…' : 'Generando el mundo…');
      if ((el > 1.4 && good >= 24) || el > 6) { loader.set(1, 'Listo'); setTimeout(() => loader.hide(), 250); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// ------------------------------------------------------------------ inicio de sesion mejorado
export function loginUI() {
  const ov = $('modal-auth'); if (!ov) return;
  ov.classList.add('ux-login');
  const card = ov.querySelector('.auth-card');
  const pass = $('auth-password'), user = $('auth-email'), form = $('form-auth'), err = $('auth-error-msg');
  try { const last = localStorage.getItem('ux.lastUser'); if (last && user && !user.value) user.value = last; } catch (e) { /* */ }
  if (pass && !$('ux-eye')) {
    const eye = document.createElement('button'); eye.type = 'button'; eye.id = 'ux-eye'; eye.className = 'ux-eye'; eye.textContent = '👁'; eye.setAttribute('aria-label', 'Mostrar contraseña');
    pass.parentNode.style.position = 'relative'; pass.parentNode.appendChild(eye); eye.onclick = () => { pass.type = pass.type === 'password' ? 'text' : 'password'; eye.textContent = pass.type === 'password' ? '👁' : '🙈'; };
    const meter = document.createElement('div'); meter.className = 'ux-meter'; meter.innerHTML = '<i></i><small></small>'; pass.parentNode.appendChild(meter);
    pass.addEventListener('input', () => {
      const v = pass.value; let s = 0; if (v.length >= 8) s++; if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v) || v.length >= 12) s++;
      const reg = getComputedStyle($('field-username') || document.body).display !== 'none'; meter.style.display = reg && v ? 'block' : 'none';
      meter.firstChild.style.width = (s * 25) + '%'; meter.firstChild.style.background = ['#ff4d3a', '#ff4d3a', '#ffb347', '#c7ff3d', '#2ee6c8'][s]; meter.lastChild.textContent = ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Excelente'][s];
    });
  }
  const st = $('auth-status-label');
  const ping = async () => {
    if (!st) return; st.innerHTML = 'Servidor: <b style="color:#ffb347">comprobando…</b>';
    const s = window.__uxServer; if (s) { st.innerHTML = s.ok ? `Servidor: <b style="color:#2ee6c8">en línea (${s.ms} ms)</b>` : 'Servidor: <b style="color:#ffb347">despertando… puede tardar ~30 s</b>'; }
    try { const base = localStorage.getItem('deadHorizon.apiUrl') || 'https://zombi-servidor.onrender.com'; const t0 = performance.now(); const r = await fetch(base + '/api/health', { cache: 'no-store' }); st.innerHTML = r.ok ? `Servidor: <b style="color:#2ee6c8">en línea (${netMs(base + '/api/health', Math.round(performance.now() - t0))} ms)</b>` : 'Servidor: <b style="color:#ff4d3a">con problemas</b>'; }
    catch (e) { st.innerHTML = 'Servidor: <b style="color:#ffb347">despertando… reintentando</b>'; setTimeout(ping, 6000); }
  };
  ping();
  if (form) form.addEventListener('submit', () => { try { if (user && user.value && getComputedStyle($('field-username')).display === 'none') localStorage.setItem('ux.lastUser', user.value.trim()); } catch (e) { /* */ }
    const b = $('btn-auth-submit'); if (b) { b.classList.add('loading'); b.dataset.t = b.textContent; setTimeout(() => { b.classList.remove('loading'); }, 9000); } });
  if (err) new MutationObserver(() => { if (err.textContent.trim()) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); const b = $('btn-auth-submit'); if (b) b.classList.remove('loading'); } }).observe(err, { childList: true, characterData: true, subtree: true });
  const hint = document.createElement('p'); hint.className = 'ux-login-hint'; hint.textContent = 'Tu progreso se guarda en la nube cuando inicias sesión.'; if (form && !form.querySelector('.ux-login-hint')) form.appendChild(hint);
}

// ------------------------------------------------------------------ garaje de la base
export function garage(g) {
  const sh = g.bases.shelters.find((s) => s.id === 'spawn') || g.bases.shelters[0];
  const cx = sh.x + 16.5, cz = sh.z + 14.3; const grp = new THREE.Group(); grp.name = 'UxGarage';
  const mk = (mat, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; grp.add(m); return m; };
  const dark = new THREE.MeshStandardMaterial({ color: '#363d39', roughness: 0.7, metalness: 0.4 }), rust = new THREE.MeshStandardMaterial({ color: '#7a4c33', roughness: 0.9 }), conc = new THREE.MeshStandardMaterial({ color: '#5b6058', roughness: 0.95 });
  const hz = new THREE.MeshStandardMaterial({ color: '#d9b72a', roughness: 0.7 });
  mk(conc, 7.4, 0.1, 5, cx, 0.3, cz);
  mk(rust, 0.4, 3.4, 4.8, cx - 3.5, 1.7, cz);
  for (const s of [-1, 1]) { mk(dark, 7, 1.3, 0.3, cx, 0.65, cz + s * 2.4); mk(dark, 0.3, 3.6, 0.3, cx + 3.5, 1.8, cz + s * 2.4); }
  mk(dark, 7.8, 0.28, 5.4, cx, 3.7, cz);
  for (let i = 0; i < 6; i++) mk(hz, 0.5, 0.04, 0.5, cx + 3.2, 0.37, cz - 2.1 + i * 0.84);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#1b2420'; c.fillRect(0, 0, 512, 128); c.strokeStyle = '#c7ff3d'; c.lineWidth = 6; c.strokeRect(6, 6, 500, 116);
  c.fillStyle = '#c7ff3d'; c.font = 'bold 74px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GARAJE', 256, 68);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: tex })); sign.position.set(cx + 3.7, 4.3, cz); sign.rotation.y = Math.PI / 2; grp.add(sign);
  g.scene.add(grp);
  const col = (x0, z0, x1, z1, h = 3.4) => g.world.colliders.push(new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, h, z1)));
  col(cx - 3.7, cz - 2.4, cx - 3.3, cz + 2.4); col(cx - 3.5, cz - 2.55, cx + 3.5, cz - 2.25, 1.3); col(cx - 3.5, cz + 2.25, cx + 3.5, cz + 2.55, 1.3);
  col(cx + 3.35, cz - 2.55, cx + 3.65, cz - 2.25); col(cx + 3.35, cz + 2.25, cx + 3.65, cz + 2.55);
  const spots = Object.keys(CAR_SPECS).slice(0, 6);
  const panel = document.createElement('div'); panel.id = 'ux-garage'; panel.hidden = true;
  panel.innerHTML = `<b>▣ GARAJE</b><div class="ux-g-cars">${spots.map((k) => `<button type="button" data-car="${k}">${CAR_SPECS[k].name}</button>`).join('')}</div><button type="button" id="ux-g-service" class="hi">🔧 Reparar y repostar</button>`;
  document.body.appendChild(panel);
  let cd = 0, last = spots[0], gcar = null;
  const near = () => { const p = g.player.position; return Math.hypot(p.x - (cx + 1), p.z - cz) < 9; };
  const occupied = () => g.vehicles.vehicles.some((v) => !v.exploded && Math.hypot(v.group.position.x - cx, v.group.position.z - cz) < 2.6);
  function spawn(id) {
    if (g.player.inVehicle) return toast(g, 'Ya estás en un vehículo.');
    if (performance.now() < cd) return toast(g, 'Espera un momento para sacar otro auto.');
    if (occupied()) return toast(g, 'Hay un auto en el garaje. Súbete con E.');
    last = id; cd = performance.now() + 6000;
    if (gcar && !gcar.active && g.vehicles.vehicles.includes(gcar)) g.vehicles._remove(gcar);
    const spec = CAR_SPECS[id]; const v = g.vehicles._create(id, cx - 0.2, cz, Math.PI / 2, spec.colors[0], { name: spec.name, type: spec.type, persistent: true });
    v.fuel = 100; v.sound = g.spatial.attachVehicleEngine(v.group); gcar = v;
    g.vehicles.nearest = v; if (g.enterVehicle) g.enterVehicle(); else g.vehicles.enterNearest(); toast(g, `${spec.name} listo. ¡Sal por los portones este u oeste!`, 3600);
  }
  panel.addEventListener('click', (e) => { const b = e.target.closest('[data-car]'); if (b) spawn(b.dataset.car); if (e.target.closest('#ux-g-service')) service(); });
  function service() {
    const v = g.vehicles.active; if (!v || Math.hypot(v.group.position.x - cx, v.group.position.z - cz) > 9) return toast(g, 'Entra al garaje con el auto para repararlo.');
    v.fuel = 100; v.health = v.maxHealth; v.burning = false; toast(g, '🔧 Auto reparado y con el tanque lleno.');
  }
  addEventListener('keydown', (e) => { if (e.code === 'Digit8' && !e.repeat && !typing(e) && g.state === 'playing' && near() && !g.player.inVehicle) { e.preventDefault(); spawn(last); } });
  setInterval(() => {
    const show = g.state === 'playing' && (near() || (g.vehicles.active && Math.hypot(g.vehicles.active.group.position.x - cx, g.vehicles.active.group.position.z - cz) < 9));
    panel.hidden = !show;
    if (show) {
      // En el auto solo tiene sentido reparar; a pie solo sacar un auto.
      const cars = panel.querySelector('.ux-g-cars'); if (cars) cars.style.display = g.player.inVehicle ? 'none' : '';
      const svc = panel.querySelector('#ux-g-service'); if (svc) svc.style.display = g.player.inVehicle ? '' : 'none';
    }
  }, 400);
  return { cx, cz, spawnLast: () => spawn(last) };
}

// ------------------------------------------------------------------ base mas fuerte
export function baseDefense(g) {
  const B = g.bases; const sh = B.shelters.find((s) => s.id === 'spawn') || B.shelters[0];
  const spots = [[22, 7], [22, -7], [-22, 7], [-22, -8], [0, 22], [0, -22], [12, 24], [-12, 24]];
  const add = () => {
    for (const [dx, dz] of spots) {
      const x = sh.x + dx, z = sh.z + dz; const group = buildStructureMesh('turret'); group.position.set(x, 0, z); g.scene.add(group);
      const box = new THREE.Box3(new THREE.Vector3(x - 1, 0, z - 1), new THREE.Vector3(x + 1, 2.2, z + 1)); g.world.colliders.push(box);
      const s = { id: ++B.structureId, type: 'turret', x, z, rotation: 0, health: 1800, maxHealth: 1800, group, box, cooldown: Math.random(), fixed: true };
      group.userData.structure = s; B.structures.push(s);
    }
  };
  add();
  setInterval(() => { if (!B.structures.some((s) => s.fixed)) add(); }, 4000);
  setInterval(() => {
    const Z = g.zombies && g.zombies.zombies || [];
    for (const s of B.structures) {
      if (s.health >= s.maxHealth || Math.hypot(s.x - sh.x, s.z - sh.z) > 34) continue;
      if (Z.some((z) => z.state !== 'dead' && Math.hypot(z.model.position.x - s.x, z.model.position.z - s.z) < 7)) continue;
      s.health = Math.min(s.maxHealth, s.health + s.maxHealth * 0.02);
    }
  }, 1000);
}

// ------------------------------------------------------------------ colisiones en todo el juego (poco a poco)
export function collisions(g) {
  const cols = g.world.colliders; const seen = new WeakMap(); const added = []; let queue = []; let lastFill = 0;
  const dyn = (o) => o === g.player.group || o.userData.isZombie || o.userData.wheels || o.userData.parts || o.userData.noCollide || o.userData.structure || o.isLight || o.isCamera || o.isSprite || o.isPoints || o.isLine || !o.visible;
  const covered = (c) => cols.some((b) => c.x > b.min.x && c.x < b.max.x && c.z > b.min.z && c.z < b.max.z);
  const tmp = new THREE.Box3(), size = new THREE.Vector3(), ctr = new THREE.Vector3();
  function examine(o) {
    if (dyn(o) || o.name === 'UxGarage') return;
    const info = seen.get(o);
    if (info && info.done) return;
    if (info && info.big) { if (info.n !== o.children.length) { info.n = o.children.length; for (const c of o.children) queue.push(c); } return; }
    if (o.children.length > 40 && !(info && info.sig)) { seen.set(o, { big: true, n: o.children.length }); for (const c of o.children) queue.push(c); return; }
    if (!o.isMesh && !o.isGroup && !o.isObject3D) return;
    if (!o.children.length && !o.isMesh) return;
    tmp.setFromObject(o); if (tmp.isEmpty()) return; tmp.getSize(size); tmp.getCenter(ctr);
    if (size.x > 40 || size.z > 40) { if (!info || info.n !== o.children.length) { seen.set(o, { n: o.children.length }); for (const c of o.children) queue.push(c); } return; }
    if (size.y < 0.9 || Math.max(size.x, size.z) < 0.4 || size.y > 40) { seen.set(o, { done: false, skip: true, n: 0 }); return; }
    if (covered(ctr)) { seen.set(o, { done: true }); return; }
    let hasSkin = false; o.traverse((c) => { if (c.isSkinnedMesh) hasSkin = true; });
    if (hasSkin) { seen.set(o, { done: true }); return; }
    if (!info || !info.sig) { seen.set(o, { sig: `${ctr.x.toFixed(2)},${ctr.z.toFixed(2)}`, t: performance.now() }); queue.push(o); return; }
    if (info.sig !== `${ctr.x.toFixed(2)},${ctr.z.toFixed(2)}`) { seen.set(o, { done: true }); return; }
    if (performance.now() - info.t < 1500) { queue.push(o); return; }
    if (added.length >= 450) return;
    const sx = size.x * 0.46, sz = size.z * 0.46; const box = new THREE.Box3(new THREE.Vector3(ctr.x - sx, 0, ctr.z - sz), new THREE.Vector3(ctr.x + sx, Math.min(tmp.max.y, 6), ctr.z + sz));
    cols.push(box); added.push({ o, box, x: o.position.x, z: o.position.z }); seen.set(o, { done: true });
  }
  setInterval(() => {
    if (g.state !== 'playing' || document.hidden) return;
    const t0 = performance.now();
    if (!queue.length && t0 - lastFill > 5000) { lastFill = t0; queue = g.scene.children.slice(); }
    let n = 0; while (queue.length && performance.now() - t0 < 3 && n++ < 40) { try { examine(queue.shift()); } catch (e) { /* ignora */ } }
  }, 150);
  setInterval(() => {
    for (let i = added.length - 1; i >= 0; i--) { const a = added[i]; if (!a.o.parent || Math.hypot(a.o.position.x - a.x, a.o.position.z - a.z) > 0.4) { const k = cols.indexOf(a.box); if (k !== -1) cols.splice(k, 1); seen.set(a.o, { done: true }); added.splice(i, 1); } }
  }, 2500);
}

// ------------------------------------------------------------------ zombis sin brillo
export function calmZombies(g) {
  const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  setInterval(() => {
    const Z = g.zombies && g.zombies.zombies; if (!Z) return;
    for (const z of Z) {
      if (!z.model || z.model.userData.uxCalm === 2) continue;
      z.model.userData.uxCalm = 2;
      z.model.traverse((o) => {
        if (!o.isMesh || !o.material || (o.userData && o.userData.isEye)) return;
        o.material = Array.isArray(o.material) ? o.material.map(toLambert) : toLambert(o.material);
        o.userData.noReflect = true;
        for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
          if (m.userData && m.userData.uxCalm) continue; m.userData = m.userData || {}; m.userData.uxCalm = true;
          if (m.emissive && !(z.hitFlash > 0)) m.emissive.setRGB(0, 0, 0);
          if ('emissiveIntensity' in m) m.emissiveIntensity = 0; m.emissiveMap = null;
          if ('envMapIntensity' in m) m.envMapIntensity = 0; m.envMap = null;
          if ('metalness' in m) m.metalness = 0; if ('roughness' in m) m.roughness = Math.max(0.92, m.roughness || 0);
          if ('clearcoat' in m) m.clearcoat = 0; if ('sheen' in m) m.sheen = 0; if ('specularIntensity' in m) m.specularIntensity = 0;
          if (m.color) { const l = lum(m.color); if (l > 1.7) m.color.multiplyScalar(1.7 / l); }
          m.toneMapped = true; m.needsUpdate = true;
        }
      });
    }
  }, 700);
}

// ------------------------------------------------------------------ HUD extra, foto, atajos
export function hudExtras(g, baseXZ) {
  const wrap = document.createElement('div'); wrap.id = 'ux-pills'; document.body.appendChild(wrap);
  const low = document.createElement('div'); low.id = 'ux-lowhp'; document.body.appendChild(low);
  const q = document.createElement('div'); q.id = 'ux-quick';
  q.innerHTML = '<button id="ux-q-toggle" type="button" aria-label="Más">⋯</button><div id="ux-q-body" hidden><button id="ux-q-car" type="button">▣ Sacar auto</button><button id="ux-q-photo" type="button">📸 Foto</button><button id="ux-q-base" type="button">🏠 Base</button><button id="ux-q-help" type="button">❔ Atajos</button></div>';
  document.body.appendChild(q);
  const help = document.createElement('div'); help.id = 'ux-help'; help.hidden = true;
  help.innerHTML = '<div><b>ATAJOS</b><p>8 · Sacar auto (cerca del garaje)</p><p>9 · Volver a la base (cada 2 min)</p><p>0 · Estadísticas de la sesión</p><p>] · Poner marcador (Shift+] borra)</p><p>P · Foto de la partida</p><p>, · Funciones del juego</p><p>. · Animaciones e imagen</p><p>/ · Esta ayuda</p><button type="button" id="ux-help-x">CERRAR</button></div>'; document.body.appendChild(help);
  const inGame = () => g.state === 'playing';
  const photo = () => {
    try {
      const r = g.renderer; if (!(g.reflections && g.reflections.render && g.reflections.render())) r.render(g.scene, g.camera);
      r.domElement.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'clone-xit-' + Date.now() + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
      const f = document.createElement('div'); f.className = 'ux-flash'; document.body.appendChild(f); setTimeout(() => f.remove(), 450); toast(g, '📸 Foto guardada.');
    } catch (e) { toast(g, 'No se pudo tomar la foto.'); }
  };
  let baseCd = 0;
  const goBase = () => {
    if (!inGame() || g.player.inVehicle) return toast(g, 'No puedes volver desde aquí.');
    if (performance.now() < baseCd) return toast(g, `Espera ${Math.ceil((baseCd - performance.now()) / 1000)} s para volver a la base.`);
    const Z = g.zombies.zombies; if (Z.some((z) => z.state !== 'dead' && Math.hypot(z.model.position.x - g.player.position.x, z.model.position.z - g.player.position.z) < 25)) return toast(g, 'Hay infectados cerca. Aléjate primero.');
    baseCd = performance.now() + 120000; const x = baseXZ.cx - 6, z = baseXZ.cz - 10; g.player.position.set(x, terrainH(x, z), z); g.player.group.position.copy(g.player.position); toast(g, '🏠 Estás en la base.');
  };
  $('ux-q-car').onclick = () => { if (baseXZ.spawnLast) baseXZ.spawnLast(); else toast(g, 'El garaje está en la base.'); }; $('ux-q-photo').onclick = photo; $('ux-q-base').onclick = goBase; $('ux-q-help').onclick = () => { help.hidden = false; };
  $('ux-q-toggle').onclick = () => { const b = $('ux-q-body'); b.hidden = !b.hidden; }; $('ux-help-x').onclick = () => { help.hidden = true; };
  addEventListener('keydown', (e) => { if (typing(e) || e.repeat) return; if (e.code === 'KeyP' && inGame()) photo(); else if (e.code === 'Digit9' && inGame()) goBase(); else if (e.code === 'Slash') help.hidden = !help.hidden; });
  let lowFuel = false; const pill = (c, t) => `<span class="${c}">${t}</span>`;
  setInterval(() => {
    const on = inGame(); wrap.style.display = on ? 'flex' : 'none'; q.style.display = on ? 'flex' : 'none'; low.style.opacity = '0'; if (!on) return;
    const p = g.player.position; const d = Math.hypot((baseXZ.cx || 0) - (p.x || 0), (baseXZ.cz || 0) - (p.z || 0)); const dir = new THREE.Vector3(); g.camera.getWorldDirection(dir);
    const ang = Math.atan2(baseXZ.cx - p.x, baseXZ.cz - p.z) - Math.atan2(dir.x, dir.z); const arrow = '↑↗→↘↓↙←↖'[((Math.round(((ang % 6.2832) + 6.2832) % 6.2832 / 0.7854)) % 8)];
    const Z = (g.zombies.zombies || []).filter((z) => z.state !== 'dead' && Math.hypot(z.model.position.x - p.x, z.model.position.z - p.z) < 14).length;
    let h = pill('b', `🏠 BASE ${Number.isFinite(d) ? Math.round(d) : 0} m ${arrow || '↑'}`); if (Z) h += pill('z', `▲ ${Z} cerca`);
    const v = g.vehicles.active; if (v) { if (v.fuel < 15 && !lowFuel) { lowFuel = true; toast(g, '⛽ Combustible bajo. Repostar en el garaje.'); } if (v.fuel > 30) lowFuel = false; h += pill(v.fuel < 15 ? 'z' : 'b', `⛽ ${Math.round(v.fuel)}%`); }
    try { if (window.__uxPillExtra) h += window.__uxPillExtra(); } catch (e) { /* */ }
    if (wrap._lastH !== h) { wrap._lastH = h; wrap.innerHTML = h; }
    const hp = g.player.health; if (g.player.alive && hp < 35) low.style.opacity = String(Math.min(0.9, (35 - hp) / 35 + 0.15 + (animOn('hud') ? 0.15 * Math.sin(performance.now() / 260) : 0)));
  }, 250);
}
