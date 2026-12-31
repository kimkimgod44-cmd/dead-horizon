// CLONE XIT - Miras (ópticas), apuntar con zoom y asistencia de puntería
import * as THREE from 'three';
const K_OPTIC = 'cloneXit.optic.v1';
const K_ASSIST = 'cloneXit.aimAssist.v1';
const K_RETICLE = 'cloneXit.reticle.v1';
const $ = (id) => document.getElementById(id);

export const OPTICS = {
  iron:   { name: 'Mira de hierro',    zoom: 1.35, reticle: 'classic', overlay: false, desc: 'Ligero acercamiento. Visión amplia.' },
  reddot: { name: 'Punto rojo',        zoom: 1.8,  reticle: 'dot',     overlay: false, desc: 'Punto luminoso: rápida para media distancia.' },
  holo:   { name: 'Holográfica',       zoom: 2.4,  reticle: 'circle',  overlay: false, desc: 'Círculo con punto: precisa y cómoda.' },
  scope2: { name: 'Telescópica 2×',    zoom: 2,    reticle: 'chevron', overlay: true,  desc: 'Zoom 2×: equilibrio entre campo de visión y precisión media.' },
  scope4: { name: 'Telescópica 4×',    zoom: 4,    reticle: 'chevron', overlay: true,  desc: 'Zoom 4×: ideal para disparar de lejos.' },
  scope8: { name: 'Francotirador 8×',  zoom: 8,    reticle: 'sniper',  overlay: true,  desc: 'Zoom 8×: largo alcance con retícula fina.' },
  acog:   { name: 'Óptica Táctica ACOG', zoom: 4.5, reticle: 'acog',   overlay: true,  scopeImg: 'assets/scopes/scope_acog.png', desc: 'Mira militar ACOG de precisión con carcasa táctica.' },
  grid:   { name: 'Balística Sniper Pro', zoom: 8.5, reticle: 'grid',  overlay: true,  scopeImg: 'assets/scopes/scope_sniper_grid.png', desc: 'Retícula balística profesional de largo alcance.' },
  mildot: { name: 'Círculo Mil-Dot',   zoom: 6.0, reticle: 'mildot', overlay: true,  scopeImg: 'assets/scopes/scope_mil_dot.png', desc: 'Lente Mil-Dot clásico con viñeteado periférico.' },
  night:  { name: 'Mira nocturna',     zoom: 3,    reticle: 'circle',  overlay: true,  nv: true, locked: true, desc: 'Visión nocturna 3×: ves a los infectados en la oscuridad.' }
};
const K_NV = 'cloneXit.nvUnlocked.v1';

// Rango de zoom ajustable de las ópticas telescópicas
export const ZOOM_RANGE = { scope4: [2, 8], scope8: [4, 14] };
const K_ZOOMS = 'cloneXit.scopeZoom.v1';

export const RETICLES = {
  classic: { name: 'Clásica' },
  dot: { name: 'Punto' },
  circle: { name: 'Círculo' },
  chevron: { name: 'Chevron' },
  sniper: { name: 'Fina' }
};

// Radio de asistencia en coordenadas de pantalla normalizadas
const ASSIST = { off: { r: 0, k: 0, slow: 1 }, low: { r: 0.07, k: 0.55, slow: 0.8 }, mid: { r: 0.12, k: 0.8, slow: 0.65 }, high: { r: 0.19, k: 0.96, slow: 0.5 } };
export const ASSIST_NAMES = { off: 'Apagada', low: 'Baja', mid: 'Media', high: 'Alta' };

export class Sights {
  constructor(game) {
    this.game = game;
    this.nvUnlocked = false;
    try { this.nvUnlocked = localStorage.getItem(K_NV) === '1'; } catch (e) { /* sin datos */ }
    this.optic = this.load(K_OPTIC, 'iron', OPTICS);
    if (this.optic === 'night' && !this.nvUnlocked) this.optic = 'iron';
    this.assist = this.load(K_ASSIST, 'mid', ASSIST);
    this.reticleOverride = this.load(K_RETICLE, 'auto', { auto: 1, ...RETICLES });
    this.zooms = {};
    try { const z = JSON.parse(localStorage.getItem(K_ZOOMS) || '{}'); for (const k of Object.keys(ZOOM_RANGE)) if (z[k] >= ZOOM_RANGE[k][0] && z[k] <= ZOOM_RANGE[k][1]) this.zooms[k] = z[k]; } catch (e) { /* sin datos */ }
    this.aiming = false;
    this.zoom = 1;
    this.baseFov = game.camera ? game.camera.fov : 58;
    this.target = null;
    this.nvActive = false;
    this.timer = 0;
    this.spreadMult = 1;
    this.initTouchScale();
    this.buildUI();
    this.bindSettings();
    this.paint();
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyZ' && game.state === 'playing' && !e.repeat) this.toggleAim();
      if (e.code === 'KeyN' && game.state === 'playing' && !e.repeat) this.cycleOptic();
      if (e.code === 'Equal' || e.code === 'NumpadAdd') this.stepZoom(1);
      if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.stepZoom(-1);
    });
    window.addEventListener('wheel', (e) => { if (this.aiming && ZOOM_RANGE[this.optic]) { this.stepZoom(e.deltaY < 0 ? 1 : -1); e.preventDefault(); } }, { passive: false });
  }

  initTouchScale() {
    let v = 100;
    try { const s = parseInt(localStorage.getItem('cloneXit.touchScale.v1'), 10); if (s >= 70 && s <= 150) v = s; } catch (e) { /* sin datos */ }
    const apply = (n) => {
      document.documentElement.style.setProperty('--ts', (n / 100).toFixed(2));
      const l = $('opt-touch-size-val'); if (l) l.textContent = n + ' %';
    };
    apply(v);
    const sl = $('opt-touch-size');
    if (sl) {
      sl.value = String(v);
      sl.addEventListener('input', () => {
        const n = parseInt(sl.value, 10) || 100;
        apply(n);
        try { localStorage.setItem('cloneXit.touchScale.v1', String(n)); } catch (e) { /* sin almacenamiento */ }
      });
    }
  }

  load(key, def, table) {
    try { const v = localStorage.getItem(key); if (v && table[v]) return v; } catch (e) { /* sin datos */ }
    return def;
  }
  save(key, v) { try { localStorage.setItem(key, v); } catch (e) { /* sin almacenamiento */ } }
  toast(t) { const d3 = this.game.depth3; if (d3 && d3.showToast) d3.showToast(t, 1800); }

  // Solo web de prueba: mira y zoom máximo por clase según Yumi
  // (pistola ^, escopeta punto rojo, subfusil/fusil x4, franco/ametralladora x8).
  _testCls() {
    if (typeof location === 'undefined' || !location.hostname.includes('dead-horizon-web-test')) return '';
    return this.game.weapons && this.game.weapons.current ? this.game.weapons.current.class : '';
  }
  _maxZoom() {
    const cls = this._testCls();
    if (cls === 'Escopeta') return 1.8;
    if (cls === 'Pistola') return 2;
    if (cls === 'Subfusil' || cls === 'Fusil') return 4;
    if (cls === 'Francotirador' || cls === 'Ametralladora') return 8;
    return 99;
  }
  get opt() {
    const o = OPTICS[this.optic] || OPTICS.iron;
    const zoom = Math.min(this.zooms[this.optic] || o.zoom, this._maxZoom());
    return zoom === o.zoom ? o : { ...o, zoom };
  }

  setScopeZoom(id, v) {
    const r = ZOOM_RANGE[id]; if (!r) return;
    const cap = this._testCls() ? (id === 'scope4' ? 4 : 8) : r[1];
    this.zooms[id] = Math.round(Math.max(r[0], Math.min(cap, v)) * 2) / 2;
    this.save(K_ZOOMS, JSON.stringify(this.zooms));
    this.paint();
    document.dispatchEvent(new CustomEvent('cx-optic-changed', { detail: id }));
  }
  // Rueda / botones durante la mira: acerca o aleja la óptica activa
  stepZoom(dir) {
    const r = ZOOM_RANGE[this.optic]; if (!r || !this.aiming) return false;
    this.setScopeZoom(this.optic, this.opt.zoom + dir * 0.5);
    this.toast(`◎ Zoom ${this.opt.zoom}×`);
    return true;
  }
  get reticle() { return this.reticleOverride === 'auto' ? this.opt.reticle : this.reticleOverride; }

  isLocked(id) { return !!(OPTICS[id] && OPTICS[id].locked && !this.nvUnlocked); }
  unlockNight() {
    if (this.nvUnlocked) return false;
    this.nvUnlocked = true;
    try { localStorage.setItem(K_NV, '1'); } catch (e) { /* sin almacenamiento */ }
    this.paint();
    document.dispatchEvent(new CustomEvent('cx-optic-changed', { detail: 'night' }));
    return true;
  }

  setOptic(id) {
    if (!OPTICS[id]) return false;
    if (this.isLocked(id)) { this.toast('◆ Mira nocturna bloqueada: encuéntrala, fabrícala, tómala de la base o cómprala en la tienda'); return false; }
    this.optic = id;
    this.save(K_OPTIC, id);
    this.paint();
    document.dispatchEvent(new CustomEvent('cx-optic-changed', { detail: id }));
    return true;
  }
  allowedOptics() {
    let ids = Object.keys(OPTICS).filter((k) => !this.isLocked(k));
    const cls = this._testCls();
    if (cls) {
      const byClass = {
        Pistola: ['iron', 'reddot', 'holo', 'scope2'],
        Escopeta: ['iron', 'reddot'],
        Subfusil: ['iron', 'reddot', 'holo', 'scope2', 'scope4', 'night'],
        Fusil: ['iron', 'reddot', 'holo', 'scope2', 'scope4', 'acog', 'night'],
        Francotirador: ['iron', 'reddot', 'holo', 'scope2', 'scope4', 'acog', 'mildot', 'scope8', 'grid', 'night'],
        Ametralladora: ['iron', 'reddot', 'holo', 'scope2', 'scope4', 'acog', 'mildot', 'scope8', 'grid', 'night']
      };
      if (byClass[cls]) ids = ids.filter((k) => byClass[cls].includes(k));
    }
    return ids;
  }
  // Al cambiar de arma la óptica guardada puede no valer para la nueva clase:
  // se corrige en el acto para que el zoom no se quede pegado (p. ej. 8x en escopeta).
  enforceOpticForWeapon() {
    const cls = this.game.weapons && this.game.weapons.current ? this.game.weapons.current.class : '';
    if (this._opticCls === cls && this._opticIds && this._opticIds.includes(this.optic)) return;
    this._opticCls = cls;
    const ids = this.allowedOptics();
    this._opticIds = ids;
    if (ids.length && !ids.includes(this.optic)) {
      this.optic = ids[0];
      this.zoom = Math.min(this.zoom, this.opt.zoom);
      this.paint();
    }
  }
  cycleOptic() {
    const ids = this.allowedOptics();
    if (!ids.includes(this.optic)) this.optic = ids[0];
    this.setOptic(ids[(ids.indexOf(this.optic) + 1) % ids.length]);
    this.toast(`◎ ${this.opt.name} · ${this.opt.zoom}×`);
  }
  toggleAim(force) {
    this.enforceOpticForWeapon();
    const g = this.game;
    if (g.state !== 'playing' || !g.player.alive || g.drivingVehicle) { this.aiming = false; this.paint(); return; }
    this.aiming = force === undefined ? !this.aiming : !!force;
    this.paint();
  }

  buildUI() {
    const hud = $('hud') || document.body;
    // Botones táctiles: apuntar y cambiar mira
    const wrap = document.createElement('div');
    wrap.id = 'sight-controls';
    wrap.innerHTML = `
      <button id="btn-aim" class="touch-btn small" data-label="APUNTAR" type="button" aria-label="Apuntar">◎</button>
      <button id="btn-optic" class="touch-btn small" data-label="MIRA" type="button" aria-label="Cambiar mira"><span id="optic-zoom">1×</span></button>
      <div id="zoom-step"><button id="btn-zoom-in" class="touch-btn small" data-label="ZOOM +" type="button" aria-label="Acercar">➕</button><button id="btn-zoom-out" class="touch-btn small" data-label="ZOOM −" type="button" aria-label="Alejar">➖</button></div>`;
    hud.appendChild(wrap);
    $('btn-aim').addEventListener('click', (e) => { e.stopPropagation(); this.toggleAim(); });
    $('btn-optic').addEventListener('click', (e) => { e.stopPropagation(); this.cycleOptic(); });
    $('btn-zoom-in').addEventListener('click', (e) => { e.stopPropagation(); this.stepZoom(1); });
    $('btn-zoom-out').addEventListener('click', (e) => { e.stopPropagation(); this.stepZoom(-1); });
    for (const id of ['btn-aim', 'btn-optic', 'btn-zoom-in', 'btn-zoom-out']) $(id).addEventListener('pointerdown', (e) => e.stopPropagation());

    // Superposición de visor telescópico
    const ov = document.createElement('div');
    ov.id = 'scope-overlay';
    ov.innerHTML = `
      <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">
        <defs>
          <radialGradient id="dh-lens" cx="50%" cy="50%" r="50%">
            <stop offset="70%" stop-color="rgba(120,180,255,0.03)"/>
            <stop offset="100%" stop-color="rgba(0,0,0,0.35)"/>
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="99" fill="url(#dh-lens)" stroke="rgba(0,0,0,.95)" stroke-width="2.4"/>
        <circle cx="100" cy="100" r="94" fill="none" stroke="rgba(255,255,255,.10)" stroke-width="0.5"/>
        <line x1="6" y1="100" x2="194" y2="100" stroke="rgba(0,0,0,.85)" stroke-width="0.7"/>
        <line x1="100" y1="6" x2="100" y2="194" stroke="rgba(0,0,0,.85)" stroke-width="0.7"/>
        <g stroke="rgba(0,0,0,.85)" stroke-width="0.7">
          <line x1="88" y1="112" x2="112" y2="112"/><line x1="91" y1="124" x2="109" y2="124"/>
          <line x1="93" y1="136" x2="107" y2="136"/><line x1="95" y1="148" x2="105" y2="148"/>
          <line x1="88" y1="88" x2="112" y2="88"/><line x1="91" y1="76" x2="109" y2="76"/>
          <line x1="93" y1="64" x2="107" y2="64"/><line x1="95" y1="52" x2="105" y2="52"/>
        </g>
        <g stroke="rgba(0,0,0,.85)" stroke-width="0.7">
          <line x1="112" y1="94" x2="112" y2="106"/><line x1="124" y1="96" x2="124" y2="104"/>
          <line x1="136" y1="97" x2="136" y2="103"/><line x1="148" y1="98" x2="148" y2="102"/>
          <line x1="88" y1="94" x2="88" y2="106"/><line x1="76" y1="96" x2="76" y2="104"/>
          <line x1="64" y1="97" x2="64" y2="103"/><line x1="52" y1="98" x2="52" y2="102"/>
        </g>
        <g fill="rgba(0,0,0,.85)">
          <circle cx="100" cy="100" r="0.9"/>
          <circle cx="112" cy="112" r="0.8"/><circle cx="124" cy="124" r="0.8"/>
          <circle cx="88" cy="112" r="0.8"/><circle cx="76" cy="124" r="0.8"/>
        </g>
        <circle cx="100" cy="100" r="2.2" fill="none" stroke="rgba(255,59,48,.95)" stroke-width="0.9"/>
        <circle cx="100" cy="100" r="0.7" fill="#ff3b30"/>
        <line x1="100" y1="100" x2="100" y2="52" stroke="rgba(255,59,48,.5)" stroke-width="0.5"/>
      </svg>`;
    document.body.appendChild(ov);

    // Botón visible para salir de la mira
    const ex = document.createElement('button');
    ex.id = 'scope-exit'; ex.type = 'button'; ex.textContent = '✖ MIRA';
    ex.addEventListener('pointerdown', (e) => e.stopPropagation());
    ex.addEventListener('click', (e) => { e.stopPropagation(); this.toggleAim(false); });
    document.body.appendChild(ex);

    // Marca de objetivo (asistencia de puntería)
    const lock = document.createElement('div');
    lock.id = 'aim-lock';
    lock.innerHTML = '<i></i><i></i><i></i><i></i>';
    document.body.appendChild(lock);
  }

  paint() {
    const g = this.game;
    document.body.classList.toggle('is-aiming', this.aiming);
    const z = $('optic-zoom'); if (z) z.textContent = `${this.opt.zoom}×`;
    const zs = $('zoom-step'); if (zs) zs.style.display = this.aiming && ZOOM_RANGE[this.optic] ? 'flex' : 'none';
    const a = $('btn-aim'); if (a) a.classList.toggle('pressed', this.aiming);
    const ch = document.querySelector('.crosshair');
    if (ch) ch.dataset.reticle = this.reticle;
    document.querySelectorAll('[data-optic-pick]').forEach((b) => { b.classList.toggle('active', b.dataset.opticPick === this.optic); b.classList.toggle('locked', this.isLocked(b.dataset.opticPick)); });
    document.querySelectorAll('[data-reticle-pick]').forEach((b) => b.classList.toggle('active', b.dataset.reticlePick === this.reticleOverride));
    const as = $('opt-aim-assist'); if (as) as.value = this.assist;
  }

  bindSettings() {
    document.querySelectorAll('[data-optic-pick]').forEach((b) => b.addEventListener('click', () => { this.setOptic(b.dataset.opticPick); this.toast(`◎ ${this.opt.name}`); }));
    document.querySelectorAll('[data-reticle-pick]').forEach((b) => b.addEventListener('click', () => {
      this.reticleOverride = b.dataset.reticlePick;
      this.save(K_RETICLE, this.reticleOverride);
      this.paint();
    }));
    for (const id of Object.keys(ZOOM_RANGE)) {
      const sl = $('opt-zoom-' + id);
      if (!sl) continue;
      sl.value = String(this.zooms[id] || OPTICS[id].zoom);
      const lab = $('opt-zoom-' + id + '-v'); if (lab) lab.textContent = sl.value + '×';
      sl.addEventListener('input', () => { this.setScopeZoom(id, parseFloat(sl.value)); if (lab) lab.textContent = this.zooms[id] + '×'; });
    }
    $('opt-aim-assist')?.addEventListener('change', (e) => {
      this.assist = ASSIST[e.target.value] ? e.target.value : 'mid';
      this.save(K_ASSIST, this.assist);
      this.toast(`Asistencia de puntería: ${ASSIST_NAMES[this.assist]}`);
    });
  }

  // Mejor objetivo cercano a la retícula (coordenadas normalizadas)
  findTarget() {
    const g = this.game;
    const cfg = ASSIST[this.assist];
    this.target = null;
    if (!cfg || cfg.r <= 0 || !g.zombies || !g.camera) return;
    const eagle = g.skills ? g.skills.eff('ojo') : 0;
    const radius = cfg.r * (this.aiming ? 1.25 : 0.7) * (1 + eagle * 0.03);
    const aspect = g.camera.aspect || 1.8;
    const camPos = g.camera.getWorldPosition(new THREE.Vector3());
    let best = null;
    for (const z of g.zombies.zombies) {
      if (z.state === 'dead' || !z.model || !z.model.visible) continue;
      if (z._hideV !== undefined && z._hideV < 0.3) continue;
      const head = z.model.userData && z.model.userData.parts && z.model.userData.parts.head;
      const p = new THREE.Vector3();
      if (head) head.getWorldPosition(p); else p.copy(z.model.position).setY(z.model.position.y + 1.5);
      // apunta al pecho alto: más fácil de acertar
      p.y -= 0.28;
      const dist = camPos.distanceTo(p);
      if (dist > 120 || dist < 1.5) continue;
      const v = p.clone().project(g.camera);
      if (v.z > 1 || v.z < -1) continue;
      const d = Math.hypot(v.x * aspect, v.y);
      if (d > radius * (1 + 3 / Math.max(6, dist))) continue;
      if (g.rayWorldHit) {
        const dir = p.clone().sub(camPos).normalize();
        const wall = g.rayWorldHit(camPos.clone(), dir, dist);
        if (wall && wall.distance < dist - 1.6) continue;
      }
      const score = d + dist * 0.0006;
      if (!best || score < best.score) best = { z, ndcX: v.x, ndcY: v.y, dist, score };
    }
    this.target = best;
  }

  // Desplazamiento que se suma a la dirección del disparo para acercarla al objetivo
  assistOffset() {
    const cfg = ASSIST[this.assist];
    if (!this.target || !cfg || cfg.k <= 0) return { x: 0, y: 0 };
    const eagle = this.game.skills ? this.game.skills.eff('ojo') : 0;
    const k = Math.min(1, cfg.k + eagle * 0.01);
    return { x: this.target.ndcX * k, y: this.target.ndcY * k };
  }

  update(dt) {
    this.enforceOpticForWeapon();
    const g = this.game;
    const alive = g.player && g.player.alive && g.state === 'playing' && !g.drivingVehicle && !g.isCinematic;
    if (!alive) {
      if (this.aiming) { this.aiming = false; this.paint(); }
    }
    const targetZoom = this.aiming ? this.opt.zoom : 1;
    this.zoom += (targetZoom - this.zoom) * Math.min(1, dt * 10);
    if (Math.abs(this.zoom - 1) < 0.002 && !this.aiming) this.zoom = 1;
    if (g.camera && alive) {
      const rad = (this.baseFov * Math.PI) / 360;
      const fov = (2 * Math.atan(Math.tan(rad) / this.zoom) * 180) / Math.PI;
      if (Math.abs(g.camera.fov - fov) > 0.01) { g.camera.fov = fov; g.camera.updateProjectionMatrix(); }
    } else if (g.camera && Math.abs(g.camera.fov - this.baseFov) > 0.01 && !alive) {
      g.camera.fov = this.baseFov; g.camera.updateProjectionMatrix();
    }
    // Menos dispersión y giro más fino al apuntar con zoom
    this.spreadMult = this.aiming ? 1 / (1 + (this.zoom - 1) * 0.38) : 1;
    let look = 1 / Math.pow(this.zoom, 0.85);
    // Búsqueda de objetivo unas 14 veces por segundo
    this.timer -= dt;
    if (this.timer <= 0) { this.timer = 0.07; if (alive) this.findTarget(); else this.target = null; }
    if (this.target && ASSIST[this.assist]) look *= ASSIST[this.assist].slow;
    g.lookMult = look;
    // Superposición del visor
    const ov = $('scope-overlay');
    const showScope = this.aiming && this.opt.overlay && this.zoom > this.opt.zoom * 0.8;
    if (ov) {
      ov.dataset.optic = this.optic;
      ov.classList.toggle('on', !!showScope);
      let img = ov.querySelector('.scope-custom-art');
      if (this.opt.scopeImg) {
        if (!img) {
          img = document.createElement('img');
          img.className = 'scope-custom-art';
          ov.appendChild(img);
        }
        if (img.dataset.src !== this.opt.scopeImg) { img.dataset.src = this.opt.scopeImg; img.src = this.opt.scopeImg; }
        img.style.display = showScope ? 'block' : 'none';
      } else if (img) {
        img.style.display = 'none';
      }
    }
    document.body.classList.toggle('scope-on', !!(this.aiming && this.opt.overlay));
    this.nvActive = !!(this.aiming && this.opt.nv && this.zoom > 1.6);
    document.body.classList.toggle('nv-on', this.nvActive);
    // Marca de objetivo
    const lock = $('aim-lock');
    if (lock) {
      if (this.target && ASSIST[this.assist].r > 0 && alive) {
        const sx = (this.target.ndcX * 0.5 + 0.5) * window.innerWidth;
        const sy = (-this.target.ndcY * 0.5 + 0.5) * window.innerHeight;
        const size = Math.max(26, Math.min(90, 900 / Math.max(8, this.target.dist)));
        lock.style.cssText = `display:block;left:${sx}px;top:${sy}px;width:${size}px;height:${size}px;`;
      } else lock.style.display = 'none';
    }
  }
}
