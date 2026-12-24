// CLONE XIT - Música de tensión dinámica según enemigos cercanos
export function initTensionMusic(game) {
  const music = game.music;
  if (!music || !music.setIntensity) return;

  const R_CHASE = 28;
  const R_NEAR = 60;
  let t = 0;
  let calm = 0;

  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now();
    if (now - t < 400) return;
    t = now;
    if (game.state !== 'playing' || !game.zombies || !game.zombies.zombies) return;

    const pp = game.player.position;
    let chasing = 0, near = 0, closest = 999;
    for (const z of game.zombies.zombies) {
      if (!z || z.state === 'dead' || !z.model) continue;
      const p = z.model.position;
      const d = Math.hypot(p.x - pp.x, p.z - pp.z);
      if (d < closest) closest = d;
      if (d < R_NEAR) near++;
      if ((z.state === 'chase' || z.state === 'attack' || z.state === 'alert') && d < R_CHASE) chasing++;
    }

    const hp = game.player.health;
    let danger = 0;
    danger += Math.min(0.55, chasing * 0.16);
    danger += Math.min(0.28, near * 0.035);
    danger += closest < 10 ? 0.28 : closest < 20 ? 0.16 : closest < 35 ? 0.07 : 0;
    danger += hp < 30 ? 0.22 : hp < 55 ? 0.1 : 0;
    danger = Math.min(1, danger);

    if (danger < 0.12) {
      calm += 0.4;
      if (calm > 4) danger = 0;
    } else calm = 0;

    // Suavizado adicional en el lado del módulo para evitar saltos bruscos
    const current = typeof music.target === 'number' ? music.target : 0;
    const blend = danger > current ? 0.65 : 0.35;
    music.setIntensity(current + (danger - current) * blend);

    const bar = document.getElementById('tension-meter');
    if (bar) {
      bar.style.display = danger > 0.15 ? 'block' : 'none';
      bar.style.setProperty('--v', (danger * 100).toFixed(0) + '%');
      bar.classList.toggle('high', danger > 0.7);
    }
  };
  tick();

  const meter = document.createElement('div');
  meter.id = 'tension-meter';
  meter.innerHTML = '<span>TENSIÓN</span><i><u></u></i>';
  document.body.appendChild(meter);
  meter.style.display = 'none';
  const fill = () => {
    const u = meter.querySelector('u');
    if (u && meter.style.display !== 'none') u.style.width = getComputedStyle(meter).getPropertyValue('--v') || '0%';
    requestAnimationFrame(fill);
  };
  fill();
}
