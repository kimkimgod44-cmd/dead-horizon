// CLONE XIT - Vista previa 3D del personaje del jugador en el lobby
import * as THREE from 'three';
import { createSurvivor } from './characters.js';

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
      this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(26, 360 / 420, 0.1, 40);
      this.camera.position.set(0, 1.18, 5.1);
      this.camera.lookAt(0, 0.98, 0);
      this.scene.add(new THREE.HemisphereLight('#bcd0c4', '#1c211d', 1.25));
      const key = new THREE.DirectionalLight('#fff1d6', 2.2);
      key.position.set(2.6, 3.6, 3.4);
      this.scene.add(key);
      const rim = new THREE.DirectionalLight('#9fe870', 1.4);
      rim.position.set(-3, 2.4, -2.6);
      this.scene.add(rim);
      this.pivot = new THREE.Group();
      this.scene.add(this.pivot);
      this.ok = true;
    } catch (error) {
      this.ok = false;
      if (this.fallback) this.fallback.hidden = false;
      this.canvas.style.display = 'none';
      return;
    }
    this._resize();
    window.addEventListener('resize', () => this._resize());
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
  }

  _resize() {
    if (!this.ok) return;
    const w = Math.max(120, this.canvas.clientWidth || 360);
    const h = Math.max(140, this.canvas.clientHeight || 420);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _build(character) {
    if (this.model) {
      this.pivot.remove(this.model);
      this.model.traverse((o) => {
        if (o.geometry && o.geometry.dispose) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose && m.dispose());
      });
    }
    this.model = createSurvivor({
      gender: character.gender, hairColor: character.hairColor, shirt: character.shirt,
      pants: character.pants, skin: character.skin, accent: character.accent
    });
    this.model.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
    this.pivot.add(this.model);
    this.characterId = character.id;
  }

  _loop(now) {
    this._raf = requestAnimationFrame(this._loop);
    const screen = document.getElementById('screen-menu');
    if (!screen || !screen.classList.contains('active')) return;
    if (now - this.last < 33) return;
    const dt = Math.min(0.1, (now - this.last) / 1000 || 0.033);
    this.last = now;
    try {
      const character = this.game.selectedCharacter;
      if (character && character.id !== this.characterId) this._build(character);
      this.t += dt;
      if (this.model) {
        const parts = this.model.userData && this.model.userData.parts;
        this.pivot.rotation.y = Math.PI + Math.sin(this.t * 0.55) * 0.42;
        this.model.position.y = Math.sin(this.t * 1.6) * 0.012;
        if (parts && parts.torso) parts.torso.rotation.x = Math.sin(this.t * 1.6) * 0.015;
      }
      this.renderer.render(this.scene, this.camera);
      if (this.fallback && !this.fallback.hidden) this.fallback.hidden = true;
    } catch (error) {
      this.ok = false;
      cancelAnimationFrame(this._raf);
      if (this.fallback) this.fallback.hidden = false;
      this.canvas.style.display = 'none';
      console.warn('Vista previa 3D desactivada:', error);
    }
  }
}
