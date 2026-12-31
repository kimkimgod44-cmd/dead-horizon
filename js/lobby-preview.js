// CLONE XIT - Vista previa 3D del personaje del jugador en el lobby
import * as THREE from 'three';
import { createSurvivor } from './characters.js';
import { updateV7Physics } from './personajes-v7.js';

export class LobbyPreview {
  constructor(game, canvas, fallbackEl) {
    this.game = game;
    this.canvas = canvas;
    this.fallback = fallbackEl;
    this.ok = false;
    this.characterId = null;
    this.model = null;
    this.t = 0;
    this.last = 0;
    this._raf = 0;
    if (!canvas) throw new Error('Sin lienzo de vista previa');
    try {
      const isTestHost = location.hostname.indexOf('dead-horizon-web-test') === 0;
      this.isTestHost = isTestHost;
      // v240 solo pruebas: UN solo contexto WebGL. La previa reutiliza el
      // renderer principal y copia el resultado a un lienzo 2D; crear un
      // segundo contexto tumbaba el lobby en GPU por software/pestana vieja.
      this.shared = !!(isTestHost && game && game.renderer);
      if (this.shared) {
        this.renderer = game.renderer;
        this.ctx2d = canvas.getContext('2d');
        if (!this.ctx2d) throw new Error('Sin lienzo 2D para la previa');
        this._rtW = 180; this._rtH = 210;
        this.target = new THREE.WebGLRenderTarget(this._rtW, this._rtH, { depthBuffer: true, stencilBuffer: false });
        this._pixels = new Uint8Array(this._rtW * this._rtH * 4);
        this._off = document.createElement('canvas'); this._off.width = this._rtW; this._off.height = this._rtH;
        this._offCtx = this._off.getContext('2d');
        this._img = this._offCtx.createImageData(this._rtW, this._rtH);
      } else {
        this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isTestHost, powerPreference: 'low-power', failIfMajorPerformanceCaveat: false, stencil: false });
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      }
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(26, 360 / 420, 0.1, 40);
      this.camera.position.set(0, 0.98, 6.6);
      this.camera.lookAt(0, 0.86, 0);
      if (!this.shared) {
        this.renderer.toneMapping = THREE.NeutralToneMapping;
        this.renderer.toneMappingExposure = 1.35;
      }
      this.scene.add(new THREE.HemisphereLight('#ffffff', '#8a9a7a', 1.6));
      const key = new THREE.DirectionalLight('#ffffff', 3.2);
      key.position.set(1.6, 3.2, 4.2);
      this.scene.add(key);
      const rim = new THREE.DirectionalLight('#9fe870', 0.65);
      rim.position.set(-3, 2.4, -2.6);
      this.scene.add(rim);
      this.pivot = new THREE.Group();
      this.scene.add(this.pivot);
      this.ok = true;
    } catch (error) {
      this.ok = false;
      if (this.fallback) { this.fallback.hidden = false; this.fallback.textContent = 'Vista 3D del personaje no disponible en este navegador.'; }
      this.canvas.style.display = 'none';
      return;
    }
    if (this.isTestHost) window.addEventListener('pagehide', (e) => { if (!e.persisted) this.dispose(); });
    if (!this.shared) canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.ok = false;
      cancelAnimationFrame(this._raf);
      if (this.fallback) { this.fallback.hidden = false; this.fallback.textContent = 'Vista 3D pausada. Esperando recuperar WebGL…'; }
      this.canvas.style.display = 'none';
    });
    if (!this.shared) canvas.addEventListener('webglcontextrestored', () => {
      this.ok = true;
      if (this.fallback) this.fallback.hidden = true;
      this.canvas.style.display = '';
      this._resize();
      cancelAnimationFrame(this._raf);
      this._raf = requestAnimationFrame(this._loop);
    });
    this.userYaw = 0; this.yawVel = 0; this.dragging = false; this.override = null; this.zoom = 1;
    this._bindDrag();
    this._resize();
    window.addEventListener('resize', () => this._resize());
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
  }

  _bindDrag() {
    const cv = this.canvas; let lastX = 0, id = null;
    cv.style.touchAction = 'pan-y'; cv.style.cursor = 'grab';
    cv.addEventListener('pointerdown', (e) => { id = e.pointerId; lastX = e.clientX; this.dragging = true; this.yawVel = 0; cv.style.cursor = 'grabbing'; try { cv.setPointerCapture(id); } catch (_) {} });
    cv.addEventListener('pointermove', (e) => { if (!this.dragging || e.pointerId !== id) return; const dx = e.clientX - lastX; lastX = e.clientX; this.userYaw += dx * 0.012; this.yawVel = dx * 0.012; });
    const end = () => { this.dragging = false; cv.style.cursor = 'grab'; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('dblclick', () => { this.yawVel = 0.35; });
  }

  _resize() {
    if (!this.ok) return;
    const w = Math.max(120, this.canvas.clientWidth || 360);
    const h = Math.max(140, this.canvas.clientHeight || 420);
    if (this.shared) {
      if (this.canvas.width !== 360) this.canvas.width = 360;
      if (this.canvas.height !== 420) this.canvas.height = 420;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, location.hostname.indexOf('dead-horizon-web-test')===0 ? 1 : 2));
      this.renderer.setSize(w, h, false);
    }
    this.camera.aspect = w / h;
    this.camera.position.z = w < h ? 8.6 : 6.6; this.camera.position.y = w < h ? 1.05 : 0.98; this.camera.lookAt(0, 0.9, 0);
    this.camera.updateProjectionMatrix();
  }

  _build(character) {
    if (this.model) {
      this.pivot.remove(this.model);
      this.model.traverse((o) => {
        if (o.geometry && o.geometry.dispose) o.geometry.dispose();
      });
    }
    // v62.200: SIEMPRE Leo/Kai/Aria/Elfa (modelos v7 de Yumi), también si
    // la partida guardada trae el id/género viejo: nada de muñeco genérico.
    const KIND = { fighter_male: 'leo', male_athletic: 'leo', leo: 'leo',
      soldier: 'kai', tactical: 'kai', kai: 'kai',
      student_female: 'elfa', female_student: 'elfa', elfa: 'elfa', aria: 'aria' };
    const kind = KIND[character.gender] || KIND[character.id] ||
      KIND[String(character.name || '').toLowerCase()] || 'leo';
    this.model = createSurvivor({
      gender: kind, hairColor: character.hairColor, shirt: character.shirt,
      pants: character.pants, skin: character.skin, accent: character.accent
    });
    // Pose idle relajada (sin arma): brazos apenas separados y antebrazos
    // suaves, no el muñeco rígido con brazos pegados.
    const pp = this.model.userData && this.model.userData.parts;
    if (pp && pp.arms) { pp.arms[0].rotation.z = -0.42; pp.arms[1].rotation.z = 0.42; }
    if (pp && pp.foreL) pp.foreL.rotation.x = -0.06;
    if (pp && pp.foreR) pp.foreR.rotation.x = -0.06;
    if (pp) [pp.handL, pp.handR].forEach((h) => { if (h && h.userData.fingers) { h.userData.fingers.forEach(([a,b]) => { a.rotation.x = -0.12; b.rotation.x = -0.12; }); if (h.userData.thumb) h.userData.thumb.rotation.x = -0.35; } });
    this.model.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
    this.pivot.add(this.model);
    this.characterId = character.id; this.characterKind = kind;
  }

  _loop(now) {
    if (!this.ok) return;
    this._raf = requestAnimationFrame(this._loop);
    const screen = this.canvas.closest('.screen') || document.getElementById('screen-menu');
    if (!screen || !screen.classList.contains('active')) return;
    if (now - this.last < 33) return;
    const dt = Math.min(0.1, (now - this.last) / 1000 || 0.033);
    this.last = now;
    try {
      const character = this.override || this.game.selectedCharacter;
      if (character) { const K2={fighter_male:'leo',male_athletic:'leo',leo:'leo',soldier:'kai',tactical:'kai',kai:'kai',student_female:'elfa',female_student:'elfa',elfa:'elfa',aria:'aria'}; const k2=K2[character.gender]||K2[character.id]||K2[String(character.name||'').toLowerCase()]||'leo'; const sig=[character.id,k2,character.hairColor,character.shirt,character.pants,character.skin,character.accent].join('|'); if (sig !== this._sig) { this._sig=sig; this._build(character); } }
      this.t += dt;
      if (this.model) {
        const parts = this.model.userData && this.model.userData.parts;
        if (!this.dragging) { this.userYaw += this.yawVel; this.yawVel *= 0.94; if (Math.abs(this.yawVel) < 0.0005) this.yawVel = 0; this.userYaw *= 0.995; }
        const swayOn = !(window.__uxAnim && window.__uxAnim.lobby3d === false);
        this.pivot.rotation.y = this.userYaw + (this.dragging || this.yawVel || !swayOn ? 0 : Math.sin(this.t * 0.55) * 0.16);
        this.model.position.y = 0;
        if (parts && parts.torso) parts.torso.rotation.x = swayOn ? Math.sin(this.t * 1.6) * 0.015 : 0;
        this.model.rotation.y = this.pivot.rotation.y; updateV7Physics(this.model, dt, this.t); this.model.rotation.y = 0;
      }
      if (!this._compiled) {
        // Primer dibujo: se compilan los shaders en segundo plano (sin congelar) y se dibuja al terminar
        this._compiled = 1;
        const done = () => { this._compiled = 2; };
        try { if (this.renderer.compileAsync) this.renderer.compileAsync(this.scene, this.camera).then(done, done); else done(); } catch (e) { done(); }
        setTimeout(done, 2500);
      }
      if (this._compiled !== 2) return;
      if (this.shared) {
        const gl = this.renderer.getContext();
        if (gl && gl.isContextLost && gl.isContextLost()) {
          if (this.fallback) { this.fallback.hidden = false; this.fallback.textContent = 'Vista 3D pausada. Esperando recuperar WebGL…'; }
          return;
        }
        this._renderShared();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      if (this.fallback && !this.fallback.hidden && !this._blankFrames) this.fallback.hidden = true;
    } catch (error) {
      this.ok = false;
      cancelAnimationFrame(this._raf);
      if (this.fallback) { this.fallback.hidden = false; this.fallback.textContent = 'Vista 3D del personaje no disponible en este navegador.'; }
      this.canvas.style.display = 'none';
      console.warn('Vista previa 3D desactivada:', error);
    }
  }

  _renderShared() {
    const r = this.renderer;
    const prevTarget = r.getRenderTarget();
    const prevTone = r.toneMapping, prevExposure = r.toneMappingExposure;
    const prevClear = new THREE.Color(); r.getClearColor(prevClear);
    const prevAlpha = r.getClearAlpha();
    try {
      r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.35;
      r.setClearColor(0x000000, 0);
      r.setRenderTarget(this.target);
      r.render(this.scene, this.camera);
      r.readRenderTargetPixels(this.target, 0, 0, this._rtW, this._rtH, this._pixels);
    } finally {
      r.setRenderTarget(prevTarget);
      r.toneMapping = prevTone; r.toneMappingExposure = prevExposure;
      r.setClearColor(prevClear, prevAlpha);
    }
    const row = this._rtW * 4, data = this._img.data;
    for (let y = 0; y < this._rtH; y++) {
      data.set(this._pixels.subarray((this._rtH - 1 - y) * row, (this._rtH - y) * row), y * row);
    }
    // v242: si el render compartido sale vacio (solo el haz del anillo),
    // mostrar fallback con REINTENTAR en vez de lobby oscuro sin personaje.
    let lit = 0; for (let i = 3; i < this._pixels.length; i += 16) { if (this._pixels[i] > 12) lit++; }
    const total = this._pixels.length / 16;
    this._blankFrames = lit < total * 0.12 ? (this._blankFrames || 0) + 1 : 0;
    if (this._blankFrames > 20 && this.fallback && this.fallback.hidden) {
      this.fallback.hidden = false;
      this.fallback.textContent = 'El personaje 3D no se dibujo en este navegador.';
      const btn = document.createElement('button');
      btn.id = 'dh-webgl-retry'; btn.type = 'button'; btn.textContent = 'REINTENTAR';
      btn.addEventListener('click', () => location.reload());
      this.fallback.appendChild(btn);
    }
    this._offCtx.putImageData(this._img, 0, 0);
    this.ctx2d.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx2d.drawImage(this._off, 0, 0, this.canvas.width, this.canvas.height);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    this.ok = false;
    try { if (this.target) this.target.dispose(); } catch (_) {}
    try {
      if (this.model) this.model.traverse((o) => { if (o.geometry && o.geometry.dispose) o.geometry.dispose(); });
    } catch (_) {}
    // Solo el contexto propio se libera aqui; el compartido lo libera main.js.
    try { if (!this.shared && this.renderer) { this.renderer.dispose(); this.renderer.forceContextLoss(); } } catch (_) {}
  }
}
