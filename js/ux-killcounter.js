// CLONE XIT - Contador de enemigos eliminados con rachas y récord
const KEY_KC = 'ux.kills.v1';

export function initKillCounter() {
  // Web de pruebas: ya existe la caja ELIMINADOS del HUD; este panel duplicaba el contador.
  if (typeof location !== 'undefined' && location.hostname.includes('dead-horizon-web-test')) return;
  let cfg = { enabled: true, record: 0, total: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(KEY_KC) || 'null');
    if (s && typeof s === 'object') cfg = { ...cfg, ...s };
  } catch (_) {}

  const panel = document.createElement('div');
  panel.id = 'kill-counter';
  panel.innerHTML = `
    <div class="kc-head"><span>ELIMINADOS</span></div>
    <div class="kc-main"><b id="kc-count">0</b><i id="kc-pop"></i></div>
    <div class="kc-foot"><span>RACHA <b id="kc-streak">0</b></span><span>RÉCORD <b id="kc-record">0</b></span></div>`;
  document.body.appendChild(panel);

  const el = (id) => document.getElementById(id);
  let last = null, streak = 0, lastKillT = 0, session = 0;
  const save = () => { try { localStorage.setItem(KEY_KC, JSON.stringify(cfg)); } catch (_) {} };

  const applyCfg = () => { panel.style.display = cfg.enabled ? 'block' : 'none'; };
  applyCfg();
  el('kc-record').textContent = cfg.record;

  const bump = (txt) => {
    const p = el('kc-pop');
    p.textContent = txt;
    p.classList.remove('go');
    void p.offsetWidth;
    p.classList.add('go');
  };

  let t = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now();
    if (now - t < 100) return;
    t = now;
    if (!cfg.enabled) return;

    const src = el('kill-text');
    const hud = el('hud');
    const inGame = hud && getComputedStyle(hud).display !== 'none';
    panel.style.opacity = inGame ? '1' : '0';
    if (!src) return;
    const v = parseInt(String(src.textContent).replace(/[^\d]/g, ''), 10) || 0;
    if (last === null) { last = v; return; } // base: eliminados restaurados no cuentan como nuevos
    if (v > last) {
      const gained = v - last;
      session += gained;
      cfg.total += gained;
      const gap = now - lastKillT;
      streak = gap < 9000 ? streak + gained : gained;
      lastKillT = now;
      el('kc-count').textContent = session;
      el('kc-streak').textContent = streak;
      panel.classList.remove('hit');
      void panel.offsetWidth;
      panel.classList.add('hit');
      bump(gained > 1 ? '+' + gained : '+1');
      if (session > cfg.record) {
        cfg.record = session;
        el('kc-record').textContent = cfg.record;
        panel.classList.add('record');
      }
      save();
    }
    last = v;
  };
  tick();

  window.DHKills = {
    get cfg() { return cfg; },
    setEnabled(v) { cfg.enabled = !!v; applyCfg(); save(); },
    resetSession() { session = 0; streak = 0; last = 0; el('kc-count').textContent = '0'; el('kc-streak').textContent = '0'; panel.classList.remove('record'); }
  };
}
