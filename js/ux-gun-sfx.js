// CLONE XIT - Sonidos de recarga y cargador vacío
export function initGunSfx(game) {
  const A = game.audio;
  if (!A) return;

  const ctx = () => {
    if (!A.ctx) { try { A.init && A.init(); } catch (_) {} }
    return A.ctx || null;
  };
  const bus = () => A.master || A.ctx.destination;

  const click = (freq = 1800, vol = 0.09, dur = 0.05, type = 'square') => {
    const c = ctx(); if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.35, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(bus());
    o.start(t); o.stop(t + dur + 0.02);
  };

  const thud = (freq = 160, vol = 0.18, dur = 0.09) => {
    const c = ctx(); if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.45, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(bus());
    o.start(t); o.stop(t + dur + 0.02);
  };

  const beep = (freq = 880, vol = 0.06, dur = 0.08) => click(freq, vol, dur, 'sine');

  // Secuencia de recarga según arma
  const playReload = (id = 'pistol') => {
    if (window.DHWeaponSfx) { try { window.DHWeaponSfx.playReload(id); return; } catch (_) {} }
    thud(120, 0.12, 0.06);
    setTimeout(() => click(1400, 0.07, 0.04), 90);
    if (id === 'shotgun') {
      setTimeout(() => click(900, 0.09, 0.05), 260);
      setTimeout(() => click(1100, 0.08, 0.05), 480);
    } else if (id === 'rifle') {
      setTimeout(() => click(700, 0.09, 0.06), 320);
      setTimeout(() => click(1650, 0.08, 0.04), 620);
    } else {
      setTimeout(() => click(1500, 0.08, 0.04), 300);
    }
  };

  const playEmpty = () => {
    if (window.DHWeaponSfx && game.weapons && game.weapons.current) { try { window.DHWeaponSfx.playEmpty(game.weapons.current.id); return; } catch (_) {} }
    click(2200, 0.08, 0.03);
    setTimeout(() => click(1200, 0.09, 0.05), 40);
    setTimeout(() => beep(520, 0.05, 0.09), 110);
  };

  const playLow = () => {
    beep(1050, 0.045, 0.06);
    setTimeout(() => beep(780, 0.04, 0.07), 110);
  };

  const playMagIn = () => { click(900, 0.1, 0.05); setTimeout(() => thud(180, 0.12, 0.07), 45); };

  let lastReloading = false, lastAmmo = -1, lastLowWarn = 0, wasEmpty = false;
  const flag = document.createElement('div');
  flag.id = 'ammo-low-flag';
  flag.textContent = 'MUNICIÓN BAJA';
  document.body.appendChild(flag);

  const tick = () => {
    requestAnimationFrame(tick);
    if (game.state !== 'playing' || !game.weapons) return;
    const w = game.weapons;
    const stats = w.currentStats || { magazine: 1 };
    const reloading = !!w.isReloading;
    const ammo = w.current ? w.current.ammo : 0;

    if (reloading && !lastReloading) playReload(w.current ? w.current.id : 'pistol');
    if (!reloading && lastReloading) { playMagIn(); if (window.DHWeaponSfx && w.current) { try { setTimeout(() => window.DHWeaponSfx.playReloadEnd(w.current.id), 110); } catch (_) {} } }

    if (ammo !== lastAmmo && lastAmmo !== -1) {
      if (ammo === 0 && lastAmmo > 0) { playEmpty(); wasEmpty = true; }
      else if (ammo > 0 && wasEmpty) { wasEmpty = false; playMagIn(); }
      // aviso de pocas balas (25% del cargador)
      if (ammo > 0 && stats.magazine >= 4 && ammo <= Math.ceil(stats.magazine * 0.25)) {
        const n = performance.now();
        if (n - lastLowWarn > 900) { lastLowWarn = n; playLow(); }
      }
    }

    const lowNow = ammo > 0 && ammo <= Math.max(2, Math.ceil(stats.magazine * 0.25));
    flag.classList.toggle('on', lowNow || ammo === 0);
    flag.textContent = ammo === 0 ? 'SIN BALAS · RECARGA' : 'MUNICIÓN BAJA';

    lastReloading = reloading;
    lastAmmo = ammo;
  };
  tick();

  window.DHGunSfx = { playReload, playEmpty, playLow, playMagIn };
}
