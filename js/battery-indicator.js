// Dead Horizon - Indicador de batería: nivel, carga y aviso cuando queda poca
(function () {
  'use strict';
  const KEY = 'dh.bateria';
  let el, fill, txt, icon, warned = false, last = null, charging = false;

  function build() {
    if (el) return;
    el = document.createElement('div');
    el.id = 'dh-batt';
    el.innerHTML = `<span class="ico">▲</span><i class="cell"><s></s></i><b class="txt">—</b>`;
    document.body.appendChild(el);
    fill = el.querySelector('.cell s'); txt = el.querySelector('.txt'); icon = el.querySelector('.ico');
  }

  function paint() {
    if (!el || last === null) return;
    const pct = Math.round(last * 100);
    const level = charging ? 4 : pct <= 10 ? 0 : pct <= 25 ? 1 : pct <= 50 ? 2 : 3;
    el.className = `lvl${level} show${charging ? ' charging' : ''}`;
    fill.style.width = Math.max(6, pct) + '%';
    txt.textContent = charging ? `${pct}% ▲` : `${pct}%`;
    icon.textContent = charging ? '▲' : pct <= 10 ? '●' : '▲';
    if (pct <= 15 && !charging && !warned) {
      warned = true;
      const g = window.__cloneXit;
      const msg = '▲ Batería baja. Baja el brillo o activa el ahorro para no perder la partida.';
      try {
        if (g && g.depth3 && g.depth3.showToast) g.depth3.showToast(msg, 5000);
        else if (g && g.inventoryUI && g.inventoryUI.showToast) g.inventoryUI.showToast(msg, 5000);
      } catch (e) { /* sin aviso */ }
    }
    if (pct > 20) warned = false;
  }

  async function start() {
    if (localStorage.getItem(KEY) === '0') return;
    if (!navigator.getBattery) return;   // iPhone y algunos navegadores no lo permiten
    build();
    try {
      const b = await navigator.getBattery();
      const upd = () => { last = b.level; charging = b.charging; paint(); };
      upd();
      b.addEventListener('levelchange', upd);
      b.addEventListener('chargingchange', upd);
    } catch (e) { /* sin permiso */ }
  }

  start();
  window.__dhBattery = { get: () => last, charging: () => charging };
})();
