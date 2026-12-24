// CLONE XIT - Indicador direccional de daño (arcos rojos)
export function initDamageIndicator(game) {
  const host = document.createElement('div');
  host.id = 'dmg-arcs';
  document.body.appendChild(host);
  const pool = [];
  let lastT = 0;

  const arc = () => {
    let a = pool.find((x) => !x.busy);
    if (!a) {
      const el = document.createElement('i');
      el.className = 'dmg-arc';
      host.appendChild(el);
      a = { el, busy: false, t: 0 };
      pool.push(a);
    }
    return a;
  };

  const spawn = (angleRad, strength = 1) => {
    const now = performance.now();
    if (now - lastT < 40) return;
    lastT = now;
    const a = arc();
    a.busy = true;
    a.t = 1.1;
    a.el.style.transform = `translate(-50%,-50%) rotate(${angleRad}rad)`;
    a.el.style.opacity = String(0.55 + Math.min(0.45, strength));
    a.el.classList.remove('fade');
    void a.el.offsetWidth;
  };

  const orig = game.showDirectionalDamage.bind(game);
  game.showDirectionalDamage = () => {
    orig();
    try {
      const s = game.player.lastDamageSource;
      if (!s) return;
      const dx = s.x - game.player.position.x;
      const dz = s.z - game.player.position.z;
      const sx = dx * Math.cos(game.yaw) - dz * Math.sin(game.yaw);
      const sy = -dx * Math.sin(game.yaw) - dz * Math.cos(game.yaw);
      const angle = Math.atan2(sx, sy);
      const strength = Math.min(1, Math.hypot(dx, dz) < 6 ? 0.7 : 0.35);
      spawn(angle, strength);
    } catch (_) {}
  };

  const tick = () => {
    requestAnimationFrame(tick);
    for (const a of pool) {
      if (!a.busy) continue;
      a.t -= 0.016;
      a.el.style.opacity = String(Math.max(0, a.t / 1.1) * 0.85);
      if (a.t <= 0) { a.busy = false; a.el.style.opacity = '0'; }
    }
  };
  tick();
}
