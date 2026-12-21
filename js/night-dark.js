// CLONE XIT - Noche oscura: ajuste de cuánto oscurece de noche y apagado de brillo propio de los zombis
import { setWindowGlow } from './world.js';
import { setLampGlow } from './world-props.js';
const K = 'cloneXit.nightDark';
const $ = (id) => document.getElementById(id);

export class NightDark {
  constructor(game) {
    this.game = game;
    let v = 80;
    try { const s = localStorage.getItem(K); if (s !== null) v = Math.max(0, Math.min(100, parseInt(s, 10) || 0)); } catch (e) { /* sin datos */ }
    this.value = v;
    this.timer = 0;
    this.apply();
    const slider = $('opt-night-dark');
    if (slider) {
      slider.value = String(v);
      slider.addEventListener('input', () => {
        this.value = parseInt(slider.value, 10) || 0;
        try { localStorage.setItem(K, String(this.value)); } catch (e) { /* sin almacenamiento */ }
        this.apply();
      });
    }
  }

  apply() {
    if (this.game.environment) this.game.environment.nightDark = this.value / 100;
    const l = $('opt-night-dark-val'); if (l) l.textContent = this.value + ' %';
  }

  // Los ojos de los infectados no brillan solos: de noche solo se ven si hay luz cerca
  update(dt) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.4;
    const env = this.game.environment;
    const zm = this.game.zombies;
    if (!env || !zm || !zm.zombies) return;
    // ventanas encendidas de los edificios: solo brillan cuando es de noche
    if (typeof env.daylight === 'number') {
      const g = Math.max(0, Math.min(1, (1 - env.daylight) * 1.4));
      setWindowGlow(Math.max(0.04, g));
      setLampGlow(g);
    }
    const dark = (env.nightK || 0) > 0.01;
    if (!dark && !this._wasDark) return;
    this._wasDark = dark;
    const k = 1 - 0.92 * (env.nightK || 0);
    for (const z of zm.zombies) {
      if (!z.model) continue;
      if (!z._ndMats) {
        z._ndMats = [];
        z.model.traverse((o) => {
          if (o.isSprite || !o.material) return;
          for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
            if (m.isMeshBasicMaterial) z._ndMats.push({ m, kind: 'basic', c: m.color.clone() });
            else if (m.emissive) z._ndMats.push({ m, kind: 'emi', c: m.emissive.clone() });
          }
        });
      }
      for (const e of z._ndMats) {
        if (e.kind === 'basic') e.m.color.copy(e.c).multiplyScalar(k);
        else e.m.emissive.copy(e.c).multiplyScalar(k);
      }
    }
  }
}
