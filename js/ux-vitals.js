// CLONE XIT - Panel de salud y munición siempre visible
const KEY_VIT = 'ux.vitals.v1';

export function initVitals(game) {
  let cfg = { enabled: true, compact: false };
  try {
    const s = JSON.parse(localStorage.getItem(KEY_VIT) || 'null');
    if (s && typeof s === 'object') cfg = { ...cfg, ...s };
  } catch (_) {}

  const panel = document.createElement('div');
  panel.id = 'vitals-panel';
  panel.innerHTML = `
    <div class="vp-row"><span class="vp-ico">❤</span><div class="vp-body"><b id="vp-hp">100</b><i class="vp-bar"><u id="vp-hpbar"></u></i></div></div>
    <div class="vp-row"><span class="vp-ico">⚡</span><div class="vp-body"><b id="vp-st">100</b><i class="vp-bar st"><u id="vp-stbar"></u></i></div></div>
    <div class="vp-row ammo"><span class="vp-ico">🔫</span><div class="vp-body"><b id="vp-ammo">12</b><em id="vp-res">/ 96</em></div></div>
    <div class="vp-reload" id="vp-reload">RECARGANDO…</div>`;
  document.body.appendChild(panel);

  const g = (id) => document.getElementById(id);
  const num = (id, def = 0) => {
    const el = g(id);
    if (!el) return def;
    const v = parseFloat(String(el.textContent).replace(/[^\d.-]/g, ''));
    return Number.isFinite(v) ? v : def;
  };

  const applyCfg = () => {
    panel.style.display = cfg.enabled ? 'flex' : 'none';
    panel.classList.toggle('compact', !!cfg.compact);
  };
  applyCfg();

  let t = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now();
    if (now - t < 80) return;
    t = now;
    if (!cfg.enabled) return;
    const hive = g('hud');
    const inGame = hive && (hive.classList.contains('active') || getComputedStyle(hive).display !== 'none');
    panel.style.opacity = inGame ? '1' : '0';

    const hp = num('health-text', 100);
    const st = num('stamina-text', 100);
    const am = num('ammo-text', 0);
    const rs = num('ammo-reserve', 0);
    g('vp-hp') && (g('vp-hp').textContent = Math.round(hp));
    g('vp-st') && (g('vp-st').textContent = Math.round(st));
    g('vp-hpbar').style.width = Math.max(0, Math.min(100, hp)) + '%';
    g('vp-stbar').style.width = Math.max(0, Math.min(100, st)) + '%';
    g('vp-ammo').textContent = Math.round(am);
    g('vp-res').textContent = '/ ' + Math.round(rs);
    panel.classList.toggle('low', hp <= 30);
    panel.classList.toggle('empty', am <= 0);
    const reloading = game && game.weapons && game.weapons.isReloading;
    g('vp-reload').style.display = reloading ? 'block' : 'none';
  };
  tick();

  window.DHVitals = {
    get cfg() { return cfg; },
    setEnabled(v) { cfg.enabled = !!v; applyCfg(); save(); },
    setCompact(v) { cfg.compact = !!v; applyCfg(); save(); }
  };
  function save() { try { localStorage.setItem(KEY_VIT, JSON.stringify(cfg)); } catch (_) {} }
}
