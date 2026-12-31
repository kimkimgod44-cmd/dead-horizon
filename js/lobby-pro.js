/* DEAD HORIZON — Lobby Pro: coloca en su zona cada botón que otros módulos inyectan con posición absoluta.
   No cambia lógica: mueve los mismos nodos (con sus eventos) y les da clases. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const ICONS = { 'dh-hub-btn': ['●', 'Centro'], 'dh-squad-btn': ['⚔', 'Sala'], 'dh-bhist-btn': ['▤', 'Historial'] };
  const DUPLICADOS = ['dh-shop-btn', 'dh-extras-btn', 'dh-pass-btn']; // Tienda ya esta a la izquierda; Ruleta/Pase ya son tarjetas

  function ensureDocks(menu) {
    let l = $('#lp-dock-l', menu), r = $('#lp-dock-r', menu);
    if (!l) { l = document.createElement('div'); l.id = 'lp-dock-l'; menu.appendChild(l); }
    if (!r) { r = document.createElement('div'); r.id = 'lp-dock-r'; menu.appendChild(r); }
    return [l, r];
  }

  function tidy() {
    const menu = $('#screen-menu');
    if (!menu) return;
    const right = $('.lb-right', menu);
    const [dockL, dockR] = ensureDocks(menu);

    if (right) {
      Object.keys(ICONS).forEach((id) => { if (id === 'dh-squad-btn' && window.__DH_TEST_NO_MAPS_MODES) { const s = document.getElementById(id); if (s) s.remove(); return; }
        const b = document.getElementById(id);
        if (!b || b.dataset.lp) return;
        b.dataset.lp = '1';
        b.removeAttribute('style');
        b.classList.add('lb-btn', 'lp-util');
        b.innerHTML = '<i>' + ICONS[id][0] + '</i><span>' + ICONS[id][1] + '</span>';
        right.appendChild(b);
      });
    }
    DUPLICADOS.forEach((id) => { const b = document.getElementById(id); if (b && b.style.display !== 'none') { b.style.display = 'none'; b.setAttribute('aria-hidden', 'true'); } });
    const team = document.getElementById('dh-team');
    if (team && !team.dataset.lp) {
      team.dataset.lp = '1';
      team.removeAttribute('style');
      dockR.appendChild(team);
      const mark = (n) => team.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.team === String(n)));
      let saved = '0'; try { saved = localStorage.getItem('dh.teamSize') || '0'; } catch (e) { /* sin almacenamiento */ }
      mark(saved);
      team.addEventListener('click', (e) => { const b = e.target.closest('[data-team]'); if (b) mark(b.dataset.team); });
    }
    const pass = document.getElementById('ff-pass');
    if (pass && pass.parentElement !== dockL) { pass.removeAttribute('style'); dockL.appendChild(pass); }
    buildMatch(dockR);
    buildCards(menu);
    const coins = document.getElementById('ff-coins');
    if (coins && !window.__DH_TEST_NO_MAPS_MODES) coins.style.display = 'none'; // v242: saldos servidor visibles en pruebas
  }


  // ---------- Panel de partida: mapa + modo en una sola tarjeta ----------
  const MAP_IMG = { 'Mundo original': 'assets/map-original.webp', 'Nexterra': 'assets/map-nexterra.webp', 'Isla Delta': 'assets/map-isla.webp' };
  const MODES = ['SOLO', 'DÚO', 'ESCUADRÓN'];
  const SIZES = ['1 jugador', '2 jugadores', '4 jugadores'];

  function buildMatch(dockR) {
    if (window.__DH_TEST_NO_MAPS_MODES) return;
    if (document.getElementById('lp-match')) return;
    const mapBtn = document.getElementById('lb-map-btn');
    const team = document.getElementById('dh-team');
    if (!mapBtn || !team) return;
    const card = document.createElement('div');
    card.id = 'lp-match';
    card.innerHTML = '<div class="lpm-head"><b>PARTIDA</b><span id="lpm-state">LISTO</span></div>'
      + '<button type="button" id="lpm-map" class="lpm-map"><span class="lpm-thumb"></span>'
      + '<span class="lpm-txt"><small>MAPA</small><b id="lpm-map-name">Mundo original</b></span><em>CAMBIAR ›</em></button>'
      + '<div class="lpm-tabs"></div><div class="lpm-foot" id="lpm-foot"></div>';
    dockR.appendChild(card);
    team.removeAttribute('style');
    card.querySelector('.lpm-tabs').appendChild(team);
    card.querySelector('#lpm-map').addEventListener('click', () => mapBtn.click());
    mapBtn.setAttribute('aria-hidden', 'true');
    const sync = () => {
      const raw = (mapBtn.textContent || '').replace('◎', '').trim();
      const inRoom = /·\s*SALA/i.test(raw);
      const name = raw.replace(/·\s*SALA/i, '').trim() || 'Mundo original';
      const nameEl = card.querySelector('#lpm-map-name'); if (nameEl.textContent !== name) nameEl.textContent = name;
      const th = card.querySelector('.lpm-thumb');
      const img = MAP_IMG[name];
      th.style.backgroundImage = img ? "url('" + img + "')" : '';
      th.classList.toggle('noimg', !img);
      card.classList.toggle('in-room', inRoom);
      const st = card.querySelector('#lpm-state'); st.textContent = inRoom ? 'EN SALA' : 'LISTO';
      const on = team.querySelector('button.on');
      const i = on ? Number(on.dataset.team) : 0;
      card.querySelector('#lpm-foot').textContent = (MODES[i] || 'SOLO') + ' · ' + (SIZES[i] || SIZES[0]);
    };
    sync();
    setInterval(sync, 700);
    team.addEventListener('click', () => setTimeout(sync, 0));
  }

  // ---------- Columna de tarjetas: Recompensa, Pase, Misiones, Ruleta (solo lectura de datos locales) ----------
  const REWARDS7 = [50, 80, 100, 120, 150, 200, 300];
  const readJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const dayKeyLocal = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const click = (id) => { const b = document.getElementById(id); if (b) b.click(); };
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function buildCards(menu) {
    if (document.getElementById('lp-cards')) return;
    const box = document.createElement('aside');
    box.id = 'lp-cards';
    box.setAttribute('aria-label', 'Eventos y progreso');
    box.innerHTML =
      '<button type="button" class="lpc" id="lpc-daily" data-go="dh-hub-btn"><i>★</i><span class="lpc-t"><small>RECOMPENSA DIARIA</small><b id="lpc-daily-v">—</b></span><em class="lpc-dot" hidden></em><div class="lpc-days" id="lpc-days"></div></button>'
      + '<button type="button" class="lpc" id="lpc-pass" data-go="dh-pass-btn"><i><img class="pass-ico" src="assets/pass-icon-t.png" alt=""></i><span class="lpc-t"><small>PASE DE TEMPORADA</small><b id="lpc-pass-v">Nivel 1/50</b></span><div class="lpc-bar"><u id="lpc-pass-bar"></u></div></button>'
      + '<button type="button" class="lpc" id="lpc-miss" data-go="btn-open-daily"><i>▣</i><span class="lpc-t"><small>MISIONES DIARIAS</small><b id="lpc-miss-v">0/3</b></span><div class="lpc-chk" id="lpc-chk"></div><small class="lpc-sub" id="lpc-miss-sub"></small></button>'
      + '<button type="button" class="lpc lpc-mini" id="lpc-wheel" data-go="dh-extras-btn"><i>●</i><span class="lpc-t"><small>RULETA</small><b>Girar</b></span></button>';
    menu.appendChild(box);
    box.addEventListener('click', (e) => { const c = e.target.closest('[data-go]'); if (c) click(c.dataset.go); });
    paintCards(); paintDots();
    setInterval(() => { paintCards(); paintDots(); }, 1500);
  }

  function paintCards() {
    const $id = (i) => document.getElementById(i);
    if (!$id('lp-cards')) return;
    // Recompensa diaria (misma clave y regla que el cartel de reclamo)
    const st = readJSON('dh.daily7', { day: 0, last: '' });
    const todayUtc = new Date().toISOString().slice(0, 10);
    const claimed = st.last === todayUtc;
    const idx = (claimed ? st.day - 1 : st.day) % 7;
    const dayN = ((idx % 7) + 7) % 7;
    $id('lpc-daily-v').innerHTML = claimed
      ? 'Día ' + (dayN + 1) + '/7 ✓'
      : 'Día ' + (dayN + 1) + '/7 · <span class="px-ico coin" style="display:inline-block"></span>+' + REWARDS7[dayN];
    $id('lpc-daily').classList.toggle('ready', !claimed);
    $id('lpc-daily').querySelector('.lpc-dot').hidden = claimed;
    $id('lpc-days').innerHTML = REWARDS7.map((r, i) => '<u class="' + (i < (claimed ? dayN + 1 : dayN) ? 'done' : i === dayN && !claimed ? 'now' : '') + '"></u>').join('');
    // Pase: misma fórmula que el botón original (200 XP por nivel, máximo 50)
    const xp = Number((readJSON('cloneXit.rewardWallet.v1', {}) || {}).bonusXp || 0);
    const lvl = Math.min(50, Math.floor(xp / 200) + 1);
    const pct = lvl >= 50 ? 100 : Math.round(((xp % 200) / 200) * 100);
    $id('lpc-pass-v').textContent = 'Nivel ' + lvl + '/50';
    $id('lpc-pass-bar').style.width = pct + '%';
    // Misiones del día
    const d = readJSON('cloneXit.daily.v1', null);
    const fresh = d && d.date === dayKeyLocal() && Array.isArray(d.missions) ? d.missions : [];
    const done = fresh.filter((m) => m && m.done).length;
    $id('lpc-miss-v').textContent = done + '/3';
    $id('lpc-chk').innerHTML = [0, 1, 2].map((i) => '<u class="' + (fresh[i] && fresh[i].done ? 'done' : '') + '"></u>').join('');
    const n = new Date(); const end = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
    const mins = Math.max(0, Math.round((end - n) / 60000));
    $id('lpc-miss-sub').textContent = 'Reinicia en ' + Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min';
    $id('lpc-miss').classList.toggle('ready', done < 3);
  }

  // ---------- Puntos de aviso (solo lectura de datos locales) ----------
  function setDot(el, on, n) {
    if (!el) return;
    let d = el.querySelector(':scope > .lp-dot');
    if (!on) { if (d) d.remove(); return; }
    if (!d) { d = document.createElement('em'); d.className = 'lp-dot'; el.appendChild(d); }
    d.textContent = n && n > 1 ? String(Math.min(9, n)) : '';
    d.classList.toggle('plain', !(n && n > 1));
  }
  function paintDots() {
    const st = readJSON('dh.daily7', { day: 0, last: '' });
    const rewardReady = st.last !== new Date().toISOString().slice(0, 10);
    const d = readJSON('cloneXit.daily.v1', null);
    const list = d && d.date === dayKeyLocal() && Array.isArray(d.missions) ? d.missions : [];
    const pending = list.length ? list.filter((m) => m && !m.done).length : 3;
    setDot(document.getElementById('dh-hub-btn'), rewardReady, 0);
    setDot(document.getElementById('btn-open-daily'), pending > 0, pending);
    setDot(document.getElementById('btn-missions'), pending > 0, pending);
  }

  // Moneda pixel art en la cabecera de la tienda (reemplaza el emoji fijo)
  function paintShopHead() {
    document.querySelectorAll('#screen-shop .panel-head span').forEach((s) => {
      if (s.dataset.px || s.textContent.trim() !== '◉') return;
      s.dataset.px = '1'; s.innerHTML = '<i class="px-ico coin"></i>';
    });
  }

  function boot() {
    tidy(); paintShopHead();
    const menu = $('#screen-menu');
    if (menu) new MutationObserver(() => requestAnimationFrame(tidy)).observe(menu, { childList: true });
    let n = 0;
    const iv = setInterval(() => { tidy(); paintShopHead(); if (++n > 120) clearInterval(iv); }, 800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();

// Ajustes que eran adorno: conectar y guardar
(function(){
  var ids=['ex-vibrate','ex-lefty','ex-dynres','ex-battery','opt-sfx-volume','opt-zoom-scope4','opt-zoom-scope8'];
  function apply(){
    var lefty=document.getElementById('ex-lefty');
    document.body.classList.toggle('lefty-mode', !!(lefty&&lefty.checked));
    window.__dhSettings={};
    ids.forEach(function(id){var el=document.getElementById(id); if(el) window.__dhSettings[id]=el.type==='checkbox'?el.checked:el.value;});
    var z4=document.getElementById('opt-zoom-scope4'),z4v=document.getElementById('opt-zoom-scope4-v');
    if(z4&&z4v)z4v.textContent=z4.value+'×';
    var z8=document.getElementById('opt-zoom-scope8'),z8v=document.getElementById('opt-zoom-scope8-v');
    if(z8&&z8v)z8v.textContent=z8.value+'×';
  }
  ids.forEach(function(id){
    var el=document.getElementById(id); if(!el)return;
    try{var saved=localStorage.getItem('dh-set-'+id); if(saved!==null){ if(el.type==='checkbox')el.checked=saved==='1'; else el.value=saved; }}catch(e){}
    el.addEventListener('change',function(){ try{localStorage.setItem('dh-set-'+id, el.type==='checkbox'?(el.checked?'1':'0'):el.value);}catch(e){} apply(); });
    el.addEventListener('input',apply);
  });
  apply();
})();

// Estadísticas al servidor
(function(){
  function sync(){
    try{
      var token=localStorage.getItem('deadHorizon.authToken')||localStorage.getItem('dh.token')||'';
      if(!token)return;
      var stats={}; try{stats=JSON.parse(localStorage.getItem('cloneXit.stats.v1')||'{}');}catch(e){}
      var xp=0; try{xp=Number(JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1')||'{}').bonusXp||0);}catch(e){}
      fetch('https://zombi-servidor.onrender.com/api/stats/sync',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({xp:xp,kills:stats.kills||0,matches:stats.matches||0,victories:stats.victories||0})}).catch(function(){});
    }catch(e){}
  }
  setTimeout(sync,4000); setInterval(sync,120000);
})();
