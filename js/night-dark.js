// CLONE XIT - Noche oscura: ajuste de cuánto oscurece de noche y apagado de brillo propio de los zombis
import { setWindowGlow } from './world.js';
import { setLampGlow } from './world-props.js';
const K = 'cloneXit.nightDark';
const $ = (id) => document.getElementById(id);

export class NightDark {
  constructor(game) {
    this.game = game;
    try { if (!localStorage.getItem('dh.gray.v1')) { localStorage.setItem(K, '97'); localStorage.setItem('dh.gray.v1', '1'); } } catch (e) { /* sin almacenamiento */ }
    let v = 97;
    try { const s = localStorage.getItem(K); if (s !== null) v = Math.max(0, Math.min(100, parseInt(s, 10) || 0)); } catch (e) { /* sin datos */ }
    this.value = v;
    this.timer = 0;
    // Brillo de los infectados: escala directa del color de sus materiales (20–100 %)
    let zb = 55;
    try { const s = localStorage.getItem('cloneXit.zombieBright.v1'); if (s !== null) zb = Math.max(20, Math.min(100, parseInt(s, 10) || 55)); } catch (e) { /* sin datos */ }
    this.bright = zb / 100;
    const zs = $('opt-zombie-bright');
    if (zs) {
      zs.value = String(zb);
      const lab = $('opt-zombie-bright-val'); if (lab) lab.textContent = zb + ' %';
      zs.addEventListener('input', () => {
        const n = parseInt(zs.value, 10) || 55;
        this.bright = n / 100;
        if (lab) lab.textContent = n + ' %';
        try { localStorage.setItem('cloneXit.zombieBright.v1', String(n)); } catch (e) { /* sin almacenamiento */ }
      });
    }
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


  // Visibilidad de un infectado según la luz que lo alcanza: en la oscuridad desaparece
  zombieVisibility(z, env, zm, game) {
    const night = Math.max(0, Math.min(1, env.nightK || 0));
    // Base: de día se ve entero; de noche cerrada casi nada
    let vis = 1 - 0.985 * night;
    if (night < 0.02) return 1;
    const zp = z.model.position;
    const pp = game.player.position;
    const dPlayer = Math.hypot(zp.x - pp.x, zp.z - pp.z);
    // Muy cerca del jugador se distingue una silueta
    if (dPlayer < 6) vis = Math.max(vis, 0.55 * (1 - dPlayer / 6));
    // Haz de la linterna
    const f = zm.flashlight;
    if (f && f.on) {
      const tx = zp.x - f.position.x, ty = zp.y + 1.0 - f.position.y, tz = zp.z - f.position.z;
      const d = Math.hypot(tx, ty, tz) || 1;
      if (d < f.range) {
        const cos = (tx * f.direction.x + ty * f.direction.y + tz * f.direction.z) / d;
        if (cos > f.cosCone - 0.04) vis = Math.max(vis, 1 - 0.6 * (d / f.range));
      }
    }
    // Zona de la base (faroles y luces)
    if (game.bases && game.bases.getShelterAt && game.bases.getShelterAt(zp.x, zp.z, 30)) vis = Math.max(vis, 0.85);
    // Fogatas y focos del mundo
    if (game.bases && game.bases.structures) {
      for (const s of game.bases.structures) {
        if (s.type !== 'campfire') continue;
        const d = Math.hypot(zp.x - s.x, zp.z - s.z);
        if (d < 12) vis = Math.max(vis, 1 - d / 12);
      }
    }
    // Vehículos con faros o zonas encendidas
    if (game.vehicles && game.vehicles.list) {
      for (const v of game.vehicles.list) {
        if (!v.lightsOn || !v.group) continue;
        const d = Math.hypot(zp.x - v.group.position.x, zp.z - v.group.position.z);
        if (d < 14) vis = Math.max(vis, 1 - d / 14);
      }
    }
    // Mira nocturna: los infectados cercanos se ven aunque no haya luz
    if (game.sights && game.sights.nvActive && dPlayer < 80) vis = Math.max(vis, 0.95 - dPlayer / 160);
    // Los jefes siempre se distinguen en la oscuridad
    if (z.isBoss) vis = Math.max(vis, 0.8);
    // Un disparo o un golpe lo delata un instante
    if (z.hitFlash > 0) vis = Math.max(vis, 0.6);
    return Math.max(0, Math.min(1, vis));
  }

  hideZombies(dt) {
    const game = this.game;
    const env = game.environment;
    const zm = game.zombies;
    if (!env || !zm || !zm.zombies) return;
    for (const z of zm.zombies) {
      if (!z.model) continue;
      if (z.state === 'dead') { if (z._hideV !== 1) this.applyHide(z, 1); continue; }
      const target = this.zombieVisibility(z, env, zm, game);
      const cur = z._hideV === undefined ? target : z._hideV;
      // Suaviza: aparece rápido con luz, se funde despacio con la oscuridad
      const rate = target > cur ? 7 : 2.4;
      const next = cur + (target - cur) * Math.min(1, dt * rate);
      if (Math.abs(next - (z._hideV ?? 2)) < 0.004 && z._hideB === this.bright) continue;
      this.applyHide(z, next);
    }
  }

  applyHide(z, v) {
    z._hideV = v;
    z._hideB = this.bright;
    if (!z._hideMats) {
      z._hideMats = [];
      z._hideSprites = [];
      z.model.traverse((o) => {
        if (o.isSprite) { z._hideSprites.push(o); return; }
        if (!o.material) return;
        for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
          if (m.color && !z._hideMats.some((e) => e.m === m)) z._hideMats.push({ m, c: m.color.clone() });
        }
      });
    }
    for (const e of z._hideMats) e.m.color.copy(e.c).multiplyScalar(v * this.bright);
    // Nombres y barras de vida solo si se ve al infectado
    for (const s of z._hideSprites) s.visible = v > 0.35;
    // Sin luz, tampoco proyecta sombra ni se dibuja si es invisible del todo
    z.model.visible = v > 0.012;
  }

  // Los ojos de los infectados no brillan solos: de noche solo se ven si hay luz cerca
  update(dt) {
    this.hideZombies(dt);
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
  }
}
