// CLONE XIT - Animaciones a tu gusto + efectos de ambiente (polvo, humo de disparo) + color de imagen
import * as THREE from 'three';

const KEY = 'ux.anim.v1', KEY_G = 'ux.grade.v1';
export const ANIMS = [
  { id: 'screens', icon: '🎞️', name: 'Transiciones de pantalla', desc: 'Entrada suave al abrir menús y pantallas.' },
  { id: 'modals', icon: '🪟', name: 'Ventanas emergentes', desc: 'Rebote y desvanecido de ventanas y avisos.' },
  { id: 'buttons', icon: '🔘', name: 'Botones y toques', desc: 'Elevación, ondas al tocar y pulso del botón JUGAR.' },
  { id: 'lobbyfx', icon: '✨', name: 'Lobby: brasas y carrusel', desc: 'Partículas, banners que giran y movimiento al mover el dedo.' },
  { id: 'lobby3d', icon: '🧍', name: 'Personaje 3D del lobby', desc: 'Balanceo y respiración del personaje.' },
  { id: 'hud', icon: '🎯', name: 'Efectos del HUD', desc: 'Parpadeos de alertas, pulso de poca vida y destellos.' },
  { id: 'cam', icon: '🎥', name: 'Balanceo de cámara al caminar', desc: 'Vaivén al caminar y correr.' },
  { id: 'shake', icon: '💥', name: 'Sacudidas de pantalla', desc: 'Temblor al recibir daño o disparar.' },
  { id: 'gunfx', icon: '🔫', name: 'Destello, humo y casquillos', desc: 'Efectos al disparar.' },
  { id: 'ambient', icon: '🌫️', name: 'Polvo y cenizas en el aire', desc: 'Partículas flotando alrededor del jugador.' }
];
const PRESETS = {
  full: Object.fromEntries(ANIMS.map((a) => [a.id, true])),
  light: { screens: false, modals: false, buttons: false, lobbyfx: false, lobby3d: true, hud: true, cam: true, shake: true, gunfx: true, ambient: false },
  none: Object.fromEntries(ANIMS.map((a) => [a.id, false]))
};
const GRADES = { normal: { n: 'Normal', f: '' }, vivid: { n: 'Vivo', f: 'contrast(1.07) saturate(1.2) brightness(1.02)' }, cine: { n: 'Cine', f: 'contrast(1.12) saturate(0.92) brightness(0.98) sepia(0.06)' } };

let state = null, G = null, grade = 'normal', camBase = null, shakeBase = null;
const read = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return { ...PRESETS.full, ...s }; } catch (e) { /* */ } const reduce = matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; return { ...(reduce ? PRESETS.light : PRESETS.full) }; };
export const animOn = (k) => !(window.__uxAnim && window.__uxAnim[k] === false);

function apply() {
  window.__uxAnim = state;
  for (const a of ANIMS) document.body.classList.toggle('ux-no-' + a.id, !state[a.id]);
  document.body.classList.toggle('ux-anim-none', ANIMS.every((a) => !state[a.id]));
  if (G) {
    if (camBase === null && typeof G.camBobLevel === 'number') camBase = G.camBobLevel;
    if (shakeBase === null && typeof G.shakeIntensity === 'number') shakeBase = G.shakeIntensity;
    if (!state.cam) { if (typeof G.camBobLevel === 'number') G.camBobLevel = 0; } else if (camBase !== null) G.camBobLevel = camBase || 60;
    if (!state.shake) G.shakeIntensity = 0; else if (shakeBase !== null) G.shakeIntensity = shakeBase || 1.2;
  }
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* */ }
}
function applyGrade() {
  const cv = document.getElementById('game-canvas'); if (cv) cv.style.filter = GRADES[grade].f;
  try { localStorage.setItem(KEY_G, grade); } catch (e) { /* */ }
}

export function initAnimations(g) {
  G = g; state = read(); try { grade = localStorage.getItem(KEY_G) || 'normal'; } catch (e) { /* */ } if (!GRADES[grade]) grade = 'normal';
  const ov = document.createElement('div'); ov.id = 'ux-anim'; ov.hidden = true;
  ov.innerHTML = `<div class="ux-an-card"><div class="ux-an-head"><b>🎬 ANIMACIONES E IMAGEN</b><button type="button" id="ux-an-x">✕</button></div>
    <div class="ux-an-pre"><button type="button" data-p="full">COMPLETO</button><button type="button" data-p="light">REDUCIDO</button><button type="button" data-p="none">NINGUNO</button></div>
    <div class="ux-an-list" id="ux-an-list"></div>
    <div class="ux-an-sec">COLOR DE IMAGEN</div><div class="ux-an-pre" id="ux-an-grade">${Object.entries(GRADES).map(([k, v]) => `<button type="button" data-g="${k}">${v.n.toUpperCase()}</button>`).join('')}</div>
    <small>Se guarda en este dispositivo. Menos animaciones = menos consumo de batería.</small></div>`;
  document.body.appendChild(ov);
  const list = ov.querySelector('#ux-an-list');
  const render = () => {
    list.innerHTML = ANIMS.map((a) => `<label class="ux-an-row"><span class="ux-an-ic">${a.icon}</span><span class="ux-an-tx"><b>${a.name}</b><small>${a.desc}</small></span><input type="checkbox" data-a="${a.id}" ${state[a.id] ? 'checked' : ''}><i class="ux-sw"></i></label>`).join('');
    ov.querySelectorAll('#ux-an-grade button').forEach((b) => b.classList.toggle('on', b.dataset.g === grade));
  };
  list.addEventListener('change', (e) => { const i = e.target.closest('input[data-a]'); if (!i) return; state[i.dataset.a] = i.checked; apply(); });
  ov.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { state = { ...PRESETS[b.dataset.p] }; apply(); render(); }; });
  ov.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => { grade = b.dataset.g; applyGrade(); render(); }; });
  const open = () => { render(); ov.hidden = false; }, close = () => { ov.hidden = true; };
  ov.querySelector('#ux-an-x').onclick = close; ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  addEventListener('keydown', (e) => { const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return; if (e.code === 'Period' && !e.repeat) ov.hidden ? open() : close(); });
  apply(); applyGrade();
  const chipHost = document.querySelector('#screen-menu .lb-secondary');
  if (chipHost && !document.getElementById('btn-anim-open')) { const b = document.createElement('button'); b.id = 'btn-anim-open'; b.type = 'button'; b.className = 'lb-chip'; b.textContent = '🎬 Animaciones'; b.onclick = open; chipHost.appendChild(b); }
  const addQuick = () => { const q = document.getElementById('ux-q-body'); if (q && !document.getElementById('ux-q-anim')) { const b = document.createElement('button'); b.id = 'ux-q-anim'; b.type = 'button'; b.textContent = '🎬 Animaciones'; b.onclick = open; q.appendChild(b); return true; } return !!document.getElementById('ux-q-anim'); };
  const t = setInterval(() => { if (addQuick()) clearInterval(t); }, 800);
  const stg = document.getElementById('screen-settings');
  if (stg && !document.getElementById('btn-anim-settings')) { const b = document.createElement('button'); b.id = 'btn-anim-settings'; b.type = 'button'; b.className = 'btn'; b.textContent = '🎬 ANIMACIONES E IMAGEN'; b.style.margin = '10px 0'; b.onclick = open; stg.appendChild(b); }
  window.uxAnimations = { open, close, set: (id, v) => { state[id] = !!v; apply(); } };
}

// ---------------------------------------------------------------- polvo y cenizas
export function ambientFx(g) {
  const N = 140, R = 16, H = 9; const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3);
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c = cv.getContext('2d'); const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 32, 32);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: 0.07, map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.32, depthWrite: false, color: '#cdd3c6', sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.visible = false; pts.userData.noCollide = true; pts.renderOrder = 5; g.scene.add(pts);
  const cp = new THREE.Vector3(); let init = false, lt = performance.now();
  for (let i = 0; i < N; i++) { vel[i * 3] = (Math.random() - 0.5) * 0.25; vel[i * 3 + 1] = -0.03 - Math.random() * 0.12; vel[i * 3 + 2] = (Math.random() - 0.5) * 0.25; }
  const loop = () => {
    requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(0.05, (now - lt) / 1000); lt = now;
    const on = animOn('ambient') && g.state === 'playing' && !document.hidden; pts.visible = on; if (!on) return;
    g.camera.getWorldPosition(cp);
    for (let i = 0; i < N; i++) {
      const k = i * 3;
      if (!init) { pos[k] = cp.x + (Math.random() - 0.5) * 2 * R; pos[k + 1] = cp.y + (Math.random() - 0.4) * H; pos[k + 2] = cp.z + (Math.random() - 0.5) * 2 * R; }
      pos[k] += (vel[k] + Math.sin(now * 0.0004 + i) * 0.08) * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += (vel[k + 2] + Math.cos(now * 0.0003 + i) * 0.08) * dt;
      if (Math.abs(pos[k] - cp.x) > R) pos[k] = cp.x - Math.sign(pos[k] - cp.x) * R * 0.95;
      if (Math.abs(pos[k + 2] - cp.z) > R) pos[k + 2] = cp.z - Math.sign(pos[k + 2] - cp.z) * R * 0.95;
      if (pos[k + 1] < cp.y - 3) pos[k + 1] = cp.y + H * 0.6; else if (pos[k + 1] > cp.y + H) pos[k + 1] = cp.y - 2;
    }
    init = true; geo.attributes.position.needsUpdate = true;
  };
  loop();
}

// ---------------------------------------------------------------- humo del cañon
export function gunSmoke(g) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); const gr = c.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(210,210,210,.9)'); gr.addColorStop(1, 'rgba(120,120,120,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv); const pool = [];
  for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.userData = { life: 0, vy: 0 }; s.userData.noCollide = true; g.scene.add(s); pool.push(s); }
  let pi = 0, lt = performance.now(); const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3();
  const orig = g.weapons.fire.bind(g.weapons);
  g.weapons.fire = function () {
    const w = orig();
    if (w && animOn('gunfx')) {
      g.camera.getWorldPosition(pos); g.camera.getWorldDirection(dir); right.crossVectors(dir, up).normalize();
      const s = pool[pi++ % pool.length]; s.position.copy(pos).addScaledVector(dir, 1.2).addScaledVector(right, 0.18).addScaledVector(up, -0.1); s.scale.setScalar(0.18); s.userData.life = 0.9; s.userData.vy = 0.5 + Math.random() * 0.4; s.material.opacity = 0.5; s.visible = true;
    }
    return w;
  };
  const loop = () => { requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(0.05, (now - lt) / 1000); lt = now;
    for (const s of pool) if (s.visible) { s.userData.life -= dt; s.position.y += s.userData.vy * dt; s.scale.addScalar(dt * 0.9); s.material.opacity = Math.max(0, s.userData.life / 0.9 * 0.5); if (s.userData.life <= 0) s.visible = false; } };
  loop();
}
