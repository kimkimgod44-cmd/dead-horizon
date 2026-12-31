
// CLONE XIT - Armas 3D detalladas + vista previa giratoria
// Reemplaza el emoji ⚔ por modelos 3D procedurales de alta fidelidad y
// un visor que permite girar el arma en todos los ángulos.
import * as THREE from 'three';
import { pixelizeGroup } from './pixel-arsenal.js';
import { buildArsenalWeapon } from './arsenal-weapons.js';

// ------------------------------------------------------------------ materiales
const MAT = {
  steel: new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.32, metalness: 0.92 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.4, metalness: 0.85 }),
  polymer: new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.75, metalness: 0.1 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7, metalness: 0.0 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb08d3c, roughness: 0.35, metalness: 0.9 }),
  accent: new THREE.MeshStandardMaterial({ color: 0x8a1616, roughness: 0.55, metalness: 0.3 })
};

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// ------------------------------------------------------------------ constructores
function buildPistol() {
  const g = new THREE.Group();
  g.add(box(0.10, 0.12, 0.42, MAT.steel, 0, 0.12, 0.1));      // corredera
  g.add(box(0.09, 0.05, 0.40, MAT.darkSteel, 0, 0.05, 0.1));   // marco
  const grip = box(0.09, 0.26, 0.14, MAT.polymer, 0, -0.12, -0.10);
  grip.rotation.x = 0.28;
  g.add(grip);
  g.add(cyl(0.018, 0.018, 0.10, MAT.darkSteel, 0, 0.12, 0.30)); // cañón
  g.add(box(0.012, 0.03, 0.05, MAT.darkSteel, 0, 0.20, 0.28));  // mira
  g.add(box(0.04, 0.02, 0.06, MAT.darkSteel, 0, 0.05, 0.02));   // guardamonte
  g.add(box(0.03, 0.08, 0.03, MAT.accent, 0, -0.02, 0.02));     // gatillo
  return g;
}

function buildRifle() {
  const g = new THREE.Group();
  g.add(box(0.09, 0.11, 0.60, MAT.steel, 0, 0.12, 0.20));       // receptor
  g.add(cyl(0.022, 0.022, 0.65, MAT.darkSteel, 0, 0.14, 0.70)); // cañón
  g.add(box(0.06, 0.08, 0.30, MAT.polymer, 0, 0.04, 0.55));     // guardamanos
  const stock = box(0.07, 0.12, 0.32, MAT.polymer, 0, 0.08, -0.30);
  g.add(stock);
  const grip = box(0.07, 0.22, 0.10, MAT.polymer, 0, -0.10, -0.05);
  grip.rotation.x = 0.3; g.add(grip);
  g.add(box(0.05, 0.22, 0.10, MAT.darkSteel, 0, -0.12, 0.18));  // cargador
  g.add(box(0.04, 0.10, 0.05, MAT.darkSteel, 0, 0.24, 0.15));   // mira trasera
  g.add(box(0.02, 0.08, 0.03, MAT.darkSteel, 0, 0.24, 0.60));   // mira delantera
  g.add(box(0.03, 0.05, 0.04, MAT.accent, 0, 0.05, -0.02));     // gatillo
  return g;
}

function buildShotgun() {
  const g = new THREE.Group();
  g.add(box(0.10, 0.13, 0.45, MAT.steel, 0, 0.12, 0.05));       // recámara
  g.add(cyl(0.03, 0.03, 0.75, MAT.darkSteel, 0, 0.15, 0.62));   // cañón
  g.add(cyl(0.022, 0.022, 0.55, MAT.darkSteel, 0, 0.05, 0.55)); // tubo cargador
  g.add(box(0.09, 0.09, 0.28, MAT.wood, 0, 0.04, 0.55));        // guardamanos
  g.add(box(0.09, 0.16, 0.40, MAT.wood, 0, 0.08, -0.35));       // culata
  g.add(box(0.04, 0.05, 0.05, MAT.accent, 0, 0.03, -0.02));     // gatillo
  return g;
}

function buildSMG() {
  const g = new THREE.Group();
  g.add(box(0.10, 0.13, 0.38, MAT.steel, 0, 0.11, 0.10));
  g.add(cyl(0.02, 0.02, 0.30, MAT.darkSteel, 0, 0.12, 0.42));
  g.add(box(0.07, 0.22, 0.09, MAT.darkSteel, 0, -0.12, 0.12));  // cargador largo
  const grip = box(0.07, 0.20, 0.10, MAT.polymer, 0, -0.08, -0.06);
  grip.rotation.x = 0.3; g.add(grip);
  g.add(box(0.03, 0.06, 0.20, MAT.polymer, 0, 0.10, -0.28));    // culata plegable
  g.add(box(0.03, 0.05, 0.04, MAT.accent, 0, 0.04, 0.0));
  return g;
}

function buildSniper() {
  const g = new THREE.Group();
  g.add(box(0.08, 0.11, 0.70, MAT.steel, 0, 0.12, 0.15));
  g.add(cyl(0.02, 0.02, 0.95, MAT.darkSteel, 0, 0.14, 0.90));
  g.add(cyl(0.038, 0.038, 0.34, MAT.darkSteel, 0, 0.26, 0.15));  // mira telescópica
  g.add(box(0.04, 0.06, 0.10, MAT.darkSteel, 0, 0.20, -0.02));   // soporte mira
  g.add(box(0.04, 0.08, 0.10, MAT.darkSteel, 0, 0.20, 0.32));
  const stock = box(0.08, 0.14, 0.40, MAT.polymer, 0, 0.08, -0.35);
  g.add(stock);
  g.add(box(0.05, 0.20, 0.10, MAT.darkSteel, 0, -0.12, 0.15));
  const grip = box(0.07, 0.22, 0.10, MAT.polymer, 0, -0.08, -0.02);
  grip.rotation.x = 0.3; g.add(grip);
  return g;
}

function buildLMG() {
  const g = new THREE.Group();
  g.add(box(0.13, 0.16, 0.60, MAT.steel, 0, 0.12, 0.15));
  g.add(cyl(0.03, 0.03, 0.80, MAT.darkSteel, 0, 0.14, 0.75));
  g.add(box(0.16, 0.20, 0.22, MAT.darkSteel, 0, -0.10, 0.20));   // caja de munición
  g.add(box(0.03, 0.30, 0.03, MAT.darkSteel, 0, -0.30, 0.20));   // bípode
  g.add(box(0.03, 0.30, 0.03, MAT.darkSteel, 0.06, -0.30, 0.20));
  g.add(box(0.08, 0.14, 0.30, MAT.polymer, 0, 0.08, -0.35));
  const grip = box(0.07, 0.22, 0.10, MAT.polymer, 0, -0.08, -0.02);
  grip.rotation.x = 0.3; g.add(grip);
  return g;
}

function buildKnife() {
  const g = new THREE.Group();
  const blade = box(0.02, 0.05, 0.36, MAT.steel, 0, 0, 0.18);
  g.add(blade);
  g.add(box(0.03, 0.09, 0.10, MAT.polymer, 0, 0, -0.05));  // mango
  g.add(box(0.05, 0.03, 0.02, MAT.darkSteel, 0, 0, 0.0));  // guarda
  return g;
}

export function buildWeapon3D(kind = 'Fusil') {
  const map = {
    Pistola: buildPistol, Fusil: buildRifle, Escopeta: buildShotgun,
    Subfusil: buildSMG, Francotirador: buildSniper, Ametralladora: buildLMG,
    'Cuerpo a cuerpo': buildKnife
  };
  const g = (map[kind] || buildRifle)();
  return g;
}

// ------------------------------------------------------------------ visor giratorio
let _viewer = null;

export function openWeaponPreview(weapon) {
  const kind = weapon && weapon.cls ? weapon.cls : 'Fusil';
  const name = weapon && weapon.name ? weapon.name : 'Arma';

  let modal = document.getElementById('weapon-preview');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'weapon-preview';
    modal.className = 'wp-preview-modal';
    modal.innerHTML = `
      <div class="wp-preview-box">
        <div class="wp-preview-head">
          <b id="wp-preview-name"></b>
          <button id="wp-preview-close" type="button" aria-label="Cerrar">✕</button>
        </div>
        <canvas id="wp-preview-canvas"></canvas>
        <p class="wp-preview-hint">Arrastra para girar · Pellizca para acercar</p>
      </div>`;
    document.body.appendChild(modal);
    const closeModal = () => {
      if (modal.classList.contains('closing')) return;
      modal.classList.add('closing');
      modal.classList.remove('open');
      const out = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--modal-dur-out')) || 200;
      setTimeout(() => modal.classList.remove('closing'), out + 30);
    };
    document.getElementById('wp-preview-close').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  }

  document.getElementById('wp-preview-name').textContent = name;
  modal.classList.remove('closing');
  modal.classList.add('open');

  const canvas = document.getElementById('wp-preview-canvas');
  initViewer(canvas, kind, weapon);
}

// Óptica 3D que se monta sobre el arma en la vista previa
function buildOptic3D(id) {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: 0x66aaff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55 });
  const red = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  if (id === 'iron') {
    g.add(box(0.012, 0.045, 0.02, MAT.darkSteel, 0, 0.255, 0.60));
    g.add(box(0.05, 0.04, 0.02, MAT.darkSteel, 0, 0.245, 0.10));
  } else if (id === 'reddot') {
    g.add(box(0.07, 0.03, 0.12, MAT.darkSteel, 0, 0.255, 0.30));
    g.add(box(0.05, 0.06, 0.012, glass, 0, 0.31, 0.34));
    g.add(box(0.012, 0.012, 0.014, red, 0, 0.31, 0.347));
  } else if (id === 'holo') {
    g.add(box(0.08, 0.035, 0.16, MAT.darkSteel, 0, 0.255, 0.30));
    g.add(box(0.012, 0.09, 0.16, MAT.darkSteel, -0.04, 0.31, 0.30));
    g.add(box(0.012, 0.09, 0.16, MAT.darkSteel, 0.04, 0.31, 0.30));
    g.add(box(0.07, 0.07, 0.01, glass, 0, 0.31, 0.36));
    g.add(box(0.012, 0.012, 0.012, red, 0, 0.31, 0.368));
  } else {
    const len = id === 'scope8' ? 0.46 : 0.32;
    const tube = cyl(0.036, 0.036, len, MAT.darkSteel, 0, 0.32, 0.28, 20); tube.rotation.x = Math.PI / 2; g.add(tube);
    const frontMat = id === 'night' ? new THREE.MeshBasicMaterial({ color: 0x39ff6b }) : MAT.steel;
    const front = cyl(0.05, 0.036, 0.09, frontMat, 0, 0.32, 0.28 + len / 2 + 0.03, 20); front.rotation.x = Math.PI / 2; g.add(front);
    const back = cyl(0.044, 0.036, 0.07, MAT.steel, 0, 0.32, 0.28 - len / 2 - 0.02, 20); back.rotation.x = Math.PI / 2; g.add(back);
    g.add(box(0.03, 0.05, 0.03, MAT.steel, 0, 0.275, 0.20)); g.add(box(0.03, 0.05, 0.03, MAT.steel, 0, 0.275, 0.38));
  }
  return g;
}

export function mountWeaponViewer(canvas, kind, optic = null, weapon = null) {
  const isTestHost = location.hostname.indexOf('dead-horizon-web-test') === 0;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTestHost, alpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: false, stencil: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTestHost ? 1 : 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const key = new THREE.DirectionalLight(0xfff2d1, 2.2); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x88bbff, 1.1); rim.position.set(-4, 2, -3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 40), new THREE.MeshBasicMaterial({ color: 0x1c2a22, transparent: true, opacity: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.55; scene.add(floor);

  const holder = new THREE.Group(); scene.add(holder);
  let model = null;
  const state = { yaw: 0.6, pitch: 0.15, dist: 3.4, drag: false, lx: 0, ly: 0, pinch: 0, kind, optic, weapon };

  const rebuild = () => {
    if (model) holder.remove(model);
    model = new THREE.Group();
    let weapon = null;
    if (state.weapon && state.kind !== 'Cuerpo a cuerpo') {
      try { weapon = buildArsenalWeapon(state.weapon); } catch (e) { weapon = null; }
    }
    if (!weapon) { weapon = buildWeapon3D(state.kind); pixelizeGroup(weapon, state.kind); }
    model.add(weapon);
    if (state.optic && state.optic !== 'iron' && state.kind !== 'Cuerpo a cuerpo' && state.kind !== 'Escopeta' && !state.weapon) model.add(buildOptic3D(state.optic));
    const _bb0 = new THREE.Box3().setFromObject(model); const _sz = _bb0.getSize(new THREE.Vector3()); model.scale.setScalar(1.55 / Math.max(0.2, _sz.x, _sz.z));
    // centra el arma
    const bb = new THREE.Box3().setFromObject(model);
    const c = bb.getCenter(new THREE.Vector3());
    model.position.sub(c);
    holder.add(model);
  };
  rebuild();

  const resize = () => {
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 220;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();

  const pt = (e) => (e.touches ? e.touches[0] : e);
  const onDown = (e) => { state.drag = true; state.lx = pt(e).clientX; state.ly = pt(e).clientY; };
  const onMove = (e) => {
    if (e.touches && e.touches.length === 2) {
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      if (state.pinch) state.dist = Math.max(1.8, Math.min(6, state.dist - (d - state.pinch) * 0.012));
      state.pinch = d; if (e.cancelable) e.preventDefault(); return;
    }
    if (!state.drag) return;
    const x = pt(e).clientX, y = pt(e).clientY;
    state.yaw += (x - state.lx) * 0.01;
    state.pitch = Math.max(-1.2, Math.min(1.2, state.pitch + (y - state.ly) * 0.01));
    state.lx = x; state.ly = y;
    if (e.cancelable) e.preventDefault();
  };
  const onUp = () => { state.drag = false; state.pinch = 0; };
  const onWheel = (e) => { state.dist = Math.max(1.8, Math.min(6, state.dist + e.deltaY * 0.003)); e.preventDefault(); };
  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  canvas.addEventListener('touchstart', onDown, { passive: true });
  canvas.addEventListener('touchmove', onMove, { passive: false });
  canvas.addEventListener('touchend', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', resize);

  let raf = 0, dead = false;
  const loop = () => {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (!canvas.isConnected || canvas.clientWidth === 0) return;
    if (canvas.clientWidth !== renderer.domElement.clientWidth || renderer.getSize(new THREE.Vector2()).x !== canvas.clientWidth) resize();
    if (!state.drag) state.yaw += 0.006;
    holder.rotation.y = state.yaw;
    holder.rotation.x = state.pitch * 0.5;
    camera.position.set(0, 0.5, state.dist);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  };
  loop();

  return {
    setWeapon(k, o, w) { state.kind = k; if (o !== undefined) state.optic = o; if (w !== undefined) state.weapon = w; rebuild(); },
    setOptic(o) { state.optic = o; rebuild(); },
    dispose() {
      dead = true; cancelAnimationFrame(raf);
      canvas.removeEventListener('mousedown', onDown);
      canvas.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('touchstart', onDown);
      canvas.removeEventListener('touchmove', onMove);
      canvas.removeEventListener('touchend', onUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', resize);
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (_) {}
    }
  };
}

function initViewer(canvas, kind, weapon) {
  if (_viewer) { _viewer.dispose(); _viewer = null; }
  _viewer = mountWeaponViewer(canvas, kind, null, weapon);
}
