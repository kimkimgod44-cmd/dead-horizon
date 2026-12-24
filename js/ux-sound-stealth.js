// CLONE XIT - Los zombis te buscan por el sonido (oído realista y clima)
export function initSoundStealth(game) {
  const zm = game.zombies;
  const env = game.environment;
  if (!zm || !env || !zm.emitNoise) return;

  // El clima enmascara o transporta el sonido
  const maskFactor = () => {
    const rain = env.rainAmount || 0;
    if (env.weather === 'storm') return 0.62;
    if (rain > 0.55) return 1 - rain * 0.3;
    if (env.weather === 'fog') return 1.06;   // la niebla no tapa el sonido
    return 1;
  };

  const orig = zm.emitNoise.bind(zm);
  zm.emitNoise = (pos, radius, priority = 1, type = 'noise', exclude = null) => {
    const r = Math.max(2, radius * maskFactor());
    // Con lluvia intensa la dirección es más imprecisa
    const imprecision = env.rainAmount > 0.5 ? 1.9 : env.weather === 'fog' ? 0.7 : 1;
    orig(pos, r, priority, type, exclude);
    if (imprecision !== 1) {
      for (const z of zm.zombies) {
        if (!z || z.state === 'dead' || !z.lastKnown) continue;
        const dx = z.lastKnown.x - pos.x;
        const dz = z.lastKnown.z - pos.z;
        z.lastKnown.x = pos.x + dx * imprecision;
        z.lastKnown.z = pos.z + dz * imprecision;
      }
    }
  };

  let breath = 0, lastReload = false;
  const tick = () => {
    requestAnimationFrame(tick);
    if (game.state !== 'playing' || !game.player.alive) return;
    const p = game.player;
    const now = performance.now();
    if (now - breath < 100) return;
    breath = now;

    // Respiración agitada con poca salud
    if (p.health < 35) {
      if (!p._breathT || now - p._breathT > 2400) {
        p._breathT = now;
        zm.emitNoise(p.position.clone(), 7, 1, 'breath');
      }
    }
    // Jadeo al quedarte sin resistencia
    if (p.stamina < 12 && (!p._gaspT || now - p._gaspT > 1800)) {
      p._gaspT = now;
      zm.emitNoise(p.position.clone(), 9, 1.4, 'breath');
    }
    // Sonido metálico al recargar
    const reloading = !!(game.weapons && game.weapons.isReloading);
    if (reloading && !lastReload) zm.emitNoise(p.position.clone(), 6, 1.2, 'reload');
    lastReload = reloading;

    // Puertas, inventario y curitas hacen ruido al usarse
    if (game.inventoryUI && game.inventoryUI.open && (!p._invT || now - p._invT > 3000)) {
      p._invT = now;
      zm.emitNoise(p.position.clone(), 5, 0.8, 'gear');
    }
  };
  tick();

  window.DHSoundStealth = { maskFactor };
}
