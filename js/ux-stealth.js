// CLONE XIT - Habilidad de sigilo: moverse sin hacer ruido
export function initStealth(game) {
  const zm = game.zombies;
  const env = game.environment;
  if (!zm || !zm.emitNoise) return;

  const cfg = { duration: 8, cooldown: 45 };
  let active = 0, cd = 0, wasActive = false;

  // Mientras está activo, los ruidos de pasos casi desaparecen
  const orig = zm.emitNoise.bind(zm);
  zm.emitNoise = (pos, radius, priority = 1, type = 'noise', exclude = null) => {
    let r = radius;
    if (active > 0) {
      if (type === 'footstep' || type === 'step' || type === 'breath' || type === 'gear' || type === 'reload') {
        r = radius * 0.12;
      } else {
        r = radius * 0.75; // disparos siguen sonando, pero algo más apagados
      }
    }
    return orig(pos, r, active > 0 ? priority * 0.6 : priority, type, exclude);
  };

  // Reduce la probabilidad de ser visto
  window.DHStealth = {
    visionFactor: () => (active > 0 ? 0.55 : 1),
    get active() { return active > 0; },
    get cooldown() { return cd; }
  };

  const activate = () => {
    if (game.state !== 'playing' || !game.player.alive) return false;
    if (active > 0 || cd > 0) return false;
    if (game.player.stamina < 15) { game.audio.emptyClick && game.audio.emptyClick(); return false; }
    active = cfg.duration;
    cd = cfg.cooldown;
    hud.classList.add('on');
    if (game.audio) {
      try {
        if (!game.audio.ctx) game.audio.init && game.audio.init();
        const c = game.audio.ctx;
        if (c) {
          const o = c.createOscillator(); const g = c.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(320, c.currentTime);
          o.frequency.exponentialRampToValueAtTime(90, c.currentTime + 0.4);
          g.gain.setValueAtTime(0.08, c.currentTime);
          g.gain.exponentialRampToValueAtTime(0.0008, c.currentTime + 0.45);
          o.connect(g).connect(game.audio.master || c.destination);
          o.start(); o.stop(c.currentTime + 0.5);
        }
      } catch (_) {}
    }
    return true;
  };

  const hud = document.createElement('div');
  hud.id = 'stealth-hud';
  hud.innerHTML = '<b id="stl-ico">👤</b><span id="stl-txt">SIGILO</span><i><u id="stl-bar"></u></i>';
  document.body.appendChild(hud);

  const btn = document.createElement('button');
  btn.id = 'btn-stealth';
  btn.className = 'touch-btn small';
  btn.textContent = '👤';
  btn.setAttribute('aria-label', 'Habilidad de sigilo');
  const actions = document.querySelector('.touch-actions');
  if (actions) actions.appendChild(btn);
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); activate(); });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyV' && !e.repeat) { e.preventDefault(); activate(); }
  });

  let last = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now();
    if (now - last < 90) return;
    last = now;
    if (game.state !== 'playing') { hud.style.display = 'none'; return; }
    hud.style.display = 'flex';
    const dt = 0.09;

    if (active > 0) {
      active = Math.max(0, active - dt);
      if (wasActive && active === 0) {
        hud.classList.remove('on');
        wasActive = false;
        game.player.stealth = false;
      } else wasActive = true;
      game.player.stealth = true;
    } else if (cd > 0) {
      cd = Math.max(0, cd - dt);
      game.player.stealth = false;
    }

    const ready = active > 0 || cd <= 0;
    const pct = active > 0 ? (active / cfg.duration) * 100 : 100 - (cd / cfg.cooldown) * 100;
    document.getElementById('stl-bar').style.width = Math.max(0, Math.min(100, pct)) + '%';
    document.getElementById('stl-txt').textContent = active > 0 ? 'SIGILO ' + Math.ceil(active) + 's' : (cd > 0 ? 'RECARGA ' + Math.ceil(cd) + 's' : 'LISTO · V');
    hud.classList.toggle('ready', ready);
    hud.classList.toggle('cool', active <= 0 && cd > 0);
  };
  tick();
}
