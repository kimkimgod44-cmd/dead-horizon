// CLONE XIT - Los infectados reaccionan a la tormenta y a la visibilidad
export function initWeatherZombies(game) {
  const env = game.environment;
  const zm = game.zombies;
  if (!env || !zm) return;

  // Factor de ceguera por clima (además del que ya calcula el motor)
  const vision = () => {
    const w = env.weather;
    const wet = env.rainAmount || 0;
    const fog = env.fogAmount || 0;
    if (w === 'fog') return 0.34;
    if (w === 'storm') return 0.52;
    if (w === 'rain') return 0.62;
    if (w === 'cloudy') return 0.74;
    return 1 - wet * 0.15 - fog * 0.2;
  };
  window.DHZombieVision = { factor: vision };

  let lastFlash = 0, lastRumble = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    if (game.state !== 'playing' || !zm.zombies) return;
    const now = performance.now();
    if (now - lastRumble < 100) return;
    lastRumble = now;

    const storm = env.weather === 'storm' || (env.rainAmount || 0) > 0.75;
    const flash = env.lightningFlash || 0;
    const pp = game.player.position;

    // Relámpago: los zombis cercanos se sobresaltan y buscan el origen del trueno
    if (flash > 0.55 && lastFlash <= 0.55 && storm) {
      for (const z of zm.zombies) {
        if (!z || z.state === 'dead' || !z.model) continue;
        const d = Math.hypot(z.model.position.x - pp.x, z.model.position.z - pp.z);
        if (d > 55) continue;
        if (z.state === 'chase' || z.state === 'attack') continue;
        const a = Math.random() * Math.PI * 2;
        z.lastKnown = new (z.model.position.constructor)(pp.x + Math.cos(a) * (8 + Math.random() * 12), 0, pp.z + Math.sin(a) * (8 + Math.random() * 12));
        z.alertness = Math.min(1, (z.alertness || 0) + 0.35);
        zm.setState(z, z.alertness > 0.5 ? 'investigate' : 'alert');
        z.alertTimer = Math.max(z.alertTimer || 0, 4);
      }
    }
    lastFlash = flash;

    // Tormenta sostenida: la horda se agita y deambula con más agresividad
    if (storm) {
      if (Math.random() < 0.05) {
        for (const z of zm.zombies) {
          if (!z || z.state === 'dead' || !z.model) continue;
          const d = Math.hypot(z.model.position.x - pp.x, z.model.position.z - pp.z);
          if (d < 35 && (z.state === 'idle' || z.state === 'return') && Math.random() < 0.4) {
            z.alertness = Math.min(1, (z.alertness || 0) + 0.18);
            zm.setState(z, 'alert');
          }
        }
      }
      if (!zm.stormBoost) zm.stormBoost = 1.08;
    } else if (zm.stormBoost) {
      zm.stormBoost = null;
    }
  };
  tick();
}
