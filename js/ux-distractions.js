// CLONE XIT - Distracciones lanzables con ruidos distintos (lata, botella, piedra)
import * as THREE from 'three';
import { terrainH } from './terrain.js';

const TYPES = {
  can: {
    name: 'Lata', icon: '🥫', color: '#b8b2a4', metal: 0.7, roughness: 0.45,
    radius: 26, priority: 2.4, repeats: 5, gap: 380,
    sound: 'rattle'
  },
  bottle: {
    name: 'Botella', icon: '🍾', color: '#7fa88f', metal: 0.15, roughness: 0.1,
    radius: 32, priority: 3.0, repeats: 2, gap: 120,
    sound: 'glass'
  },
  rock: {
    name: 'Piedra', icon: '🪨', color: '#6c6a63', metal: 0.05, roughness: 0.95,
    radius: 18, priority: 1.8, repeats: 1, gap: 0,
    sound: 'thud'
  }
};

export function initDistractions(game) {
  const scene = game.scene;
  const camera = game.camera;
  if (!scene || !camera) return;

  const items = [];
  let cooldown = 0;
  const stock = { can: 5, bottle: 3, rock: 8 };
  let current = 'can';

  const sfx = (kind, pos, vol = 0.35) => {
    const A = game.audio;
    if (!A) return;
    try {
      if (!A.ctx) A.init && A.init();
      const c = A.ctx; if (!c) return;
      const t = c.currentTime;
      const out = A.master || c.destination;

      const osc = (type, f0, f1, dur, v, delay = 0) => {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t + delay);
        o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + delay + dur);
        g.gain.setValueAtTime(v, t + delay);
        g.gain.exponentialRampToValueAtTime(0.0008, t + delay + dur);
        o.connect(g).connect(out);
        o.start(t + delay); o.stop(t + delay + dur + 0.02);
      };
      const noise = (dur, cutoff, v, delay = 0) => {
        const len = Math.floor(c.sampleRate * dur);
        const b = c.createBuffer(1, len, c.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const s = c.createBufferSource(); s.buffer = b;
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = cutoff; f.Q.value = 1.2;
        const g = c.createGain(); g.gain.value = v;
        s.connect(f).connect(g).connect(out);
        s.start(t + delay);
      };

      if (kind === 'rattle') {
        for (let i = 0; i < 4; i++) {
          osc('triangle', 1800 + Math.random() * 1400, 600, 0.05, vol * (1 - i * 0.18), i * 0.055);
          noise(0.03, 4200, vol * 0.35, i * 0.055);
        }
      } else if (kind === 'glass') {
        noise(0.22, 6200, vol * 0.85);
        for (let i = 0; i < 7; i++) {
          osc('sine', 2400 + Math.random() * 2600, 900, 0.12 + Math.random() * 0.2, vol * (0.35 + Math.random() * 0.4), Math.random() * 0.12);
        }
        osc('square', 420, 180, 0.08, vol * 0.5);
      } else {
        osc('sine', 170, 60, 0.14, vol * 1.2);
        noise(0.07, 900, vol * 0.6);
      }
    } catch (_) {}
  };

  const makeMesh = (kind) => {
    const cfg = TYPES[kind];
    let geo;
    if (kind === 'rock') geo = new THREE.DodecahedronGeometry(0.09, 0);
    else geo = new THREE.CylinderGeometry(0.06, 0.065, kind === 'bottle' ? 0.26 : 0.16, 8);
    const mat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: cfg.roughness, metalness: cfg.metal });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  };

  const throwObj = () => {
    if (game.state !== 'playing' || !game.player.alive) return false;
    if (cooldown > 0) return false;
    if (stock[current] <= 0) {
      // Cambia automáticamente al que sí tenga
      const alt = Object.keys(stock).find((k) => stock[k] > 0);
      if (!alt) { game.audio.emptyClick && game.audio.emptyClick(); return false; }
      current = alt;
    }
    stock[current]--;
    cooldown = TYPES[current].repeats > 2 ? 1.4 : 0.9;

    const kind = current;
    const mesh = makeMesh(kind);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    mesh.position.copy(camera.position.clone().addScaledVector(dir, 0.6));
    scene.add(mesh);

    const vel = dir.clone().multiplyScalar(kind === 'rock' ? 18 : 15);
    vel.y += kind === 'rock' ? 3.4 : 4.2;
    items.push({
      mesh, vel, kind,
      spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
      life: 9, landed: false
    });
    updateHud();
    return true;
  };

  const doNoise = (kind, pos) => {
    const cfg = TYPES[kind];
    let n = 0;
    const burst = () => {
      if (!game.zombies) return;
      game.zombies.emitNoise(pos.clone(), cfg.radius - n * 3, cfg.priority, 'distraction');
      sfx(cfg.sound, pos, 0.32 * (1 - n * 0.15));
      n++;
      if (n < cfg.repeats) setTimeout(burst, cfg.gap + Math.random() * 160);
    };
    burst();
  };

  const update = () => {
    requestAnimationFrame(update);
    const dt = 0.016;
    if (cooldown > 0) cooldown -= dt;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (!it.landed) {
        it.vel.y -= 9.8 * dt;
        it.mesh.position.addScaledVector(it.vel, dt);
        it.mesh.rotation.x += it.spin.x * dt;
        it.mesh.rotation.y += it.spin.y * dt;
        const g = terrainH(it.mesh.position.x, it.mesh.position.z);
        if (it.mesh.position.y <= g + 0.08) {
          it.mesh.position.y = g + 0.08;
          it.landed = true;
          doNoise(it.kind, it.mesh.position);
          if (it.kind === 'bottle') it.mesh.visible = false;
        }
      }
      it.life -= dt;
      if (it.life <= 0) { scene.remove(it.mesh); items.splice(i, 1); }
    }
  };
  update();

  const hud = document.createElement('div');
  hud.id = 'distraction-hud';
  hud.innerHTML = '<b id="dist-icon">🥫</b><span id="dist-count">5</span><small id="dist-name">T · LANZAR</small>';
  document.body.appendChild(hud);
  const updateHud = () => {
    document.getElementById('dist-icon').textContent = TYPES[current].icon;
    document.getElementById('dist-count').textContent = String(stock[current]);
    document.getElementById('dist-name').textContent = TYPES[current].name.toUpperCase();
    hud.classList.toggle('empty', stock[current] <= 0);
    hud.dataset.kind = current;
  };
  updateHud();

  const cycle = () => {
    const keys = Object.keys(TYPES);
    current = keys[(keys.indexOf(current) + 1) % keys.length];
    updateHud();
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyT' && !e.repeat) { e.preventDefault(); throwObj(); }
    if (e.code === 'KeyY' && !e.repeat) { e.preventDefault(); cycle(); }
  });

  const btn = document.createElement('button');
  btn.id = 'btn-throw';
  btn.className = 'touch-btn small';
  btn.textContent = '🥫';
  btn.setAttribute('aria-label', 'Lanzar objeto');
  const actions = document.querySelector('.touch-actions');
  if (actions) actions.appendChild(btn);
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); throwObj(); });
  btn.addEventListener('contextmenu', (e) => { e.preventDefault(); cycle(); });
  let holdT = null;
  btn.addEventListener('touchstart', () => { holdT = setTimeout(cycle, 550); }, { passive: true });
  btn.addEventListener('touchend', () => { if (holdT) clearTimeout(holdT); }, { passive: true });

  setInterval(() => {
    for (const k of Object.keys(stock)) if (stock[k] < 5) stock[k]++;
    updateHud();
  }, 45000);

  window.DHDistractions = {
    throw: throwObj,
    cycle,
    add(n = 1) { stock[current] = Math.min(8, stock[current] + n); updateHud(); },
    get stock() { return stock[current]; },
    get types() { return TYPES; }
  };
}
