
// CLONE XIT - Armas 3D detalladas + vista previa giratoria
// Reemplaza el emoji 🔫 por modelos 3D procedurales de alta fidelidad y
// un visor que permite girar el arma en todos los ángulos.
import * as THREE from 'three';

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
  initViewer(canvas, kind);
}

function initViewer(canvas, kind) {
  if (_viewer) { _viewer.dispose(); _viewer = null; }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(1.6, 1.1, 2.2);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const key = new THREE.DirectionalLight(0xfff2d1, 2.2); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x88bbff, 1.1); rim.position.set(-4, 2, -3); scene.add(rim);

  const model = buildWeapon3D(kind);
  model.scale.setScalar(1.6);
  scene.add(model);

  const state = { yaw: 0.6, pitch: 0.2, dist: 3.4, drag: false, lx: 0, ly: 0 };

  const resize = () => {
    const w = canvas.clientWidth || 300;
    const h = canvas.clientHeight || 220;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();

  const onDown = (e) => { state.drag = true; state.lx = e.touches ? e.touches[0].clientX : e.clientX; state.ly = e.touches ? e.touches[0].clientY : e.clientY; };
  const onMove = (e) => {
    if (!state.drag) return;
    const x = e.touches ? e.touches[0].clientX : e.clientX;
    const y = e.touches ? e.touches[0].clientY : e.clientY;
    state.yaw += (x - state.lx) * 0.01;
    state.pitch += (y - state.ly) * 0.01;
    state.pitch = Math.max(-1.2, Math.min(1.2, state.pitch));
    state.lx = x; state.ly = y;
    if (e.cancelable) e.preventDefault();
  };
  const onUp = () => { state.drag = false; };

  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  canvas.addEventListener('touchstart', onDown, { passive: true });
  canvas.addEventListener('touchmove', onMove, { passive: false });
  canvas.addEventListener('touchend', onUp);
  window.addEventListener('resize', resize);

  let raf;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!state.drag) state.yaw += 0.006;
    model.rotation.y = state.yaw;
    model.rotation.x = state.pitch;
    const cy = Math.cos(state.pitch);
    camera.position.set(Math.sin(state.yaw) * 0 + 1.8, 0.9 + state.pitch * 0.6, state.dist);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  };
  loop();

  _viewer = {
    dispose() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('mousedown', onDown);
      canvas.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('touchstart', onDown);
      canvas.removeEventListener('touchmove', onMove);
      canvas.removeEventListener('touchend', onUp);
      window.removeEventListener('resize', resize);
      renderer.dispose();
    }
  };
}
