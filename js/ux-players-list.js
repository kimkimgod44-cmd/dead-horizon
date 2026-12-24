// CLONE XIT - Lista de jugadores vivos en línea
export function initPlayersList(game) {
  const panel = document.createElement('div');
  panel.id = 'players-online';
  panel.innerHTML = '<div class="po-head"><span>JUGADORES VIVOS</span><b id="po-count">0</b></div><div id="po-list" class="po-list"></div>';
  document.body.appendChild(panel);

  const list = panel.querySelector('#po-list');
  const count = panel.querySelector('#po-count');
  let t = 0;

  const side = (x, z) => {
    const dx = x - game.player.position.x;
    const dz = z - game.player.position.z;
    const sx = dx * Math.cos(game.yaw) - dz * Math.sin(game.yaw);
    const sy = -dx * Math.sin(game.yaw) - dz * Math.cos(game.yaw);
    const ang = Math.atan2(sx, sy);
    const d = Math.hypot(dx, dz);
    const dirs = ['FRENTE', 'FRENTE-DER', 'DERECHA', 'ATRÁS-DER', 'ATRÁS', 'ATRÁS-IZQ', 'IZQUIERDA', 'FRENTE-IZQ'];
    const idx = ((Math.round((ang + Math.PI) / (Math.PI / 4)) % 8) + 8) % 8;
    return `${dirs[idx]} · ${Math.round(d)} m`;
  };

  const render = () => {
    const mp = game.multiplayer;
    const remotes = mp && mp.remotePlayers;
    const rows = [];
    if (remotes && remotes.size) {
      for (const rp of remotes.values()) {
        if (!rp || !rp.data) continue;
        const hp = typeof rp.health === 'number' ? rp.health : 100;
        if (hp <= 0) continue;
        const u = rp.data.username || 'Superviviente';
        const p = rp.mesh ? rp.mesh.position : rp.data;
        rows.push({ name: u, hp, self: false, side: p ? side(p.x, p.z) : '', color: '#5ab0ff' });
      }
    }
    const myHp = Math.round(game.player.health);
    if (game.player.alive && myHp > 0) {
      rows.unshift({ name: (game.profile && game.profile.name) || 'TÚ', hp: myHp, self: true, side: '', color: '#c7ff3d' });
    }
    panel.style.display = rows.length > 1 ? 'block' : 'none';
    count.textContent = rows.length;
    list.innerHTML = rows.map((r) => `
      <div class="po-row${r.self ? ' self' : ''}">
        <i class="po-dot" style="background:${r.hp < 35 ? '#ff5a3a' : r.color}"></i>
        <span class="po-name">${String(r.name).slice(0, 14)}${r.self ? ' (tú)' : ''}</span>
        <b class="po-hp">${Math.round(r.hp)}</b>
        ${r.side ? `<small class="po-side">${r.side}</small>` : ''}
      </div>`).join('');
  };

  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now();
    if (now - t < 500) return;
    t = now;
    if (game.state !== 'playing') { panel.style.display = 'none'; return; }
    try { render(); } catch (_) {}
  };
  tick();
}
