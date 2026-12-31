(function(){
'use strict';
  // Dead Horizon - Indicador de red: conexión, latencia y estado del multijugador
  const byId = (id) => document.getElementById(id);
  const KEY = 'dh.red';

  let el, dot, txt, pingEl, bars;
  let ping = null, online = navigator.onLine, mpState = 'off', failures = 0, timer = null;

  function build() {
    if (el) return;
    el = document.createElement('div');
    el.id = 'dh-net';
    el.innerHTML = `<img class="off-ico" src="${(window.DH_ICONS_YUMI&&window.DH_ICONS_YUMI['sin-conexion'])||''}" alt="" style="width:18px;height:18px;display:none;vertical-align:middle"><span class="dot"></span><b class="txt">Conectado</b><span class="ping">— ms</span><i class="bars"><s></s><s></s><s></s></i>`;
    document.body.appendChild(el);
    dot = el.querySelector('.dot'); el._offIco = el.querySelector('.off-ico'); txt = el.querySelector('.txt'); pingEl = el.querySelector('.ping'); bars = el.querySelector('.bars');
  }

  function paint() {
    if (!el) return;
    const bad = !online || failures >= 2;
    const level = bad ? 0 : ping === null ? 2 : ping < 90 ? 3 : ping < 200 ? 2 : 1;
    el.className = `lvl${level} show`;
    dot.className = 'dot'; if(el._offIco) el._offIco.style.display = bad ? 'inline-block' : 'none';
    txt.textContent = !online ? 'Sin conexión' : bad ? 'Red inestable' : mpState === 'in' ? 'En partida' : mpState === 'lobby' ? 'En sala' : 'Conectado';
    pingEl.textContent = bad ? '—' : ping === null ? '…' : `${Math.round(ping)} ms`;
    const ns = byId('net-status');
    if (ns && location.hostname.indexOf('dead-horizon-web-test') === 0) {
      ns.textContent = '● ' + (!online ? 'Sin conexión' : bad ? 'Red inestable' : 'Conectado');
      ns.classList.toggle('on', !bad); ns.classList.toggle('off', bad);
    }
    [...bars.children].forEach((s, i) => s.classList.toggle('on', i < level));
  }

  async function measure() {
    if (!navigator.onLine) { online = false; failures = 3; paint(); return; }
    online = true;
    const t0 = performance.now();
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 6000);
      const mf = location.hostname.indexOf('dead-horizon-web-test') === 0 ? './manifest-test.webmanifest' : './manifest.webmanifest';
      const res = await fetch(`${mf}?ping=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) throw new Error('ping ' + res.status);
      clearTimeout(to);
      ping = ping === null ? performance.now() - t0 : ping * 0.6 + (performance.now() - t0) * 0.4;
      failures = 0;
    } catch (e) {
      failures++;
      if (failures >= 2) ping = null;
    }
    paint();
  }

  function start() {
    build(); paint();
    measure();
    clearInterval(timer);
    timer = setInterval(measure, 15000);
    window.addEventListener('online', () => { online = true; failures = 0; measure(); });
    window.addEventListener('offline', () => { online = false; failures = 3; ping = null; paint(); });
    // estado del multijugador
    const hook = setInterval(() => {
      const g = window.__cloneXit;
      const mp = g && g.multiplayer;
      if (!mp) return;
      clearInterval(hook);
      if (mp.on) {
        mp.on('status', (s) => { mpState = s && s.connected && mp.currentRoom ? 'lobby' : 'off'; paint(); });
        mp.on('room_joined', () => { mpState = 'in'; paint(); });
        mp.on('room_left', () => { mpState = 'off'; paint(); });
      }
    }, 800);
  }

  if (localStorage.getItem(KEY) !== '0') start();
  window.__dhNet = { measure, paint };
})();
