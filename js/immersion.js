// Dead Horizon - Inmersión: reloj de pulsera, mapa de papel y HUD mínimo.
// El reloj y el mapa muestran la información en el mundo, no como número flotante.
(function () {
  'use strict';
  const byId = (id) => document.getElementById(id);
  const G = () => window.__cloneXit;
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hudMin = () => lsGet('dh.hudMin', '0') === '1';

  // ---------------------------------------------------------------- reloj de pulsera
  let watch, wTime, wDay, wPhase;
  function buildWatch() {
    if (watch) return;
    watch = document.createElement('div');
    watch.id = 'dh-watch';
    watch.innerHTML = `
      <div class="strap top"></div>
      <div class="face">
        <div class="hands"><i class="h"></i><i class="m"></i></div>
        <div class="dial"><s>12</s><s>3</s><s>6</s><s>9</s></div>
        <b class="tm">--:--</b>
        <small class="dy">DÍA 1</small>
        <span class="ph">☀</span>
      </div>
      <div class="strap bottom"></div>`;
    document.body.appendChild(watch);
    wTime = watch.querySelector('.tm'); wDay = watch.querySelector('.dy'); wPhase = watch.querySelector('.ph');
  }
  let watchT = 0;
  function tickWatch(dt) {
    const g = G();
    if (!g || !g.environment || !watch) return;
    const h = Number(g.environment.time);
    if (!Number.isFinite(h)) return;
    watchT += dt;
    if (watchT < 0.5) return;
    watchT = 0;
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    wTime.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    wDay.textContent = `DÍA ${g.environment.day || 1}`;
    const night = h < 6 || h > 20;
    wPhase.textContent = night ? '🌙' : h < 8 || h > 18 ? '🌇' : '☀';
    watch.classList.toggle('night', night);
    watch.style.setProperty('--h', String((h % 12) / 12));
    watch.style.setProperty('--m', String((h % 1)));
    watch.classList.toggle('show', g.state === 'playing' && !document.body.classList.contains('dh-map-open'));
  }

  // ---------------------------------------------------------------- mapa de papel
  let mapEl, mapCanvas, mapOpen = false;
  function buildMap() {
    if (mapEl) return;
    mapEl = document.createElement('div');
    mapEl.id = 'dh-papermap';
    mapEl.innerHTML = `
      <div class="sheet">
        <header><b>MAPA DE LA ZONA 07</b><button type="button" class="x" aria-label="Cerrar mapa">✕</button></header>
        <canvas></canvas>
        <footer><span class="pos">—</span><span class="tip">Toca fuera para cerrar</span></footer>
      </div>`;
    document.body.appendChild(mapEl);
    mapCanvas = mapEl.querySelector('canvas');
    mapEl.querySelector('.x').addEventListener('click', () => toggleMap(false));
    mapEl.addEventListener('click', (e) => { if (e.target === mapEl) toggleMap(false); });
  }
  function toggleMap(force) {
    buildMap();
    mapOpen = typeof force === 'boolean' ? force : !mapOpen;
    document.body.classList.toggle('dh-map-open', mapOpen);
    if (mapOpen) { drawMap(); }
    if (watch) watch.classList.remove('show');
  }
  function drawMap() {
    const g = G(); if (!g || !g.player || !mapCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.min(window.innerWidth - 40, 520), h = Math.min(window.innerHeight - 150, 560);
    mapCanvas.width = w * dpr; mapCanvas.height = h * dpr;
    mapCanvas.style.width = w + 'px'; mapCanvas.style.height = h + 'px';
    const c = mapCanvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#cfc7ae'; c.fillRect(0, 0, w, h);
    // grano de papel
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(120,110,88,${0.02 + Math.random() * 0.05})`;
      c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    // cuadrícula tenue
    c.strokeStyle = 'rgba(90,88,70,.22)'; c.lineWidth = 1;
    for (let x = 0; x < w; x += 34) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y < h; y += 34) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    const scale = Math.min(w, h) / 430;
    const px = g.player.position.x, pz = g.player.position.z;
    const cx = w / 2, cy = h / 2;
    const toMap = (x, z) => ({ x: cx + (x - px) * scale, y: cy + (z - pz) * scale });
    // caminos
    c.strokeStyle = 'rgba(92,84,64,.55)'; c.lineWidth = 10;
    for (const [x1, z1, x2, z2] of [[-400, -20, 400, -20], [-20, -400, -20, 400], [-260, 120, 260, 120]]) {
      const a = toMap(x1, z1), b = toMap(x2, z2);
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
    c.setLineDash([6, 6]); c.strokeStyle = 'rgba(92,84,64,.35)'; c.lineWidth = 3;
    for (const [x1, z1, x2, z2] of [[-160, -220, 180, 200], [-220, 200, 210, -180]]) {
      const a = toMap(x1, z1), b = toMap(x2, z2);
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
    c.setLineDash([]);
    // refugios
    const shelters = (g.bases && g.bases.shelters) || [];
    for (const s of shelters) {
      const p = toMap(s.x, s.z);
      c.fillStyle = 'rgba(74,88,66,.9)'; c.beginPath(); c.arc(p.x, p.y, s.big ? 9 : 6, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(60,70,54,.9)'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#3f4a3a'; c.font = '700 10px "Barlow Condensed",sans-serif'; c.textAlign = 'center';
      c.fillText((s.name || '').toUpperCase(), p.x, p.y - 11);
    }
    // aliados
    if (g.multiplayer && g.multiplayer.remotePlayers) {
      for (const rp of g.multiplayer.remotePlayers.values()) {
        if (!rp.mesh) continue;
        const p = toMap(rp.mesh.position.x, rp.mesh.position.z);
        c.fillStyle = '#5c7480'; c.beginPath(); c.arc(p.x, p.y, 4, 0, Math.PI * 2); c.fill();
      }
    }
    // jugador con rumbo
    const yaw = Number(g.yaw || 0);
    c.save(); c.translate(cx, cy); c.rotate(-yaw);
    c.fillStyle = '#8f3a31'; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill();
    c.restore();
    // rosa de los vientos
    c.strokeStyle = 'rgba(70,66,52,.8)'; c.fillStyle = 'rgba(70,66,52,.9)'; c.lineWidth = 1.5;
    const rx = w - 34, ry = 34;
    c.beginPath(); c.arc(rx, ry, 16, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(rx, ry - 13); c.lineTo(rx, ry + 13); c.moveTo(rx - 13, ry); c.lineTo(rx + 13, ry); c.stroke();
    c.font = '700 9px "Barlow Condensed",sans-serif'; c.textAlign = 'center';
    c.fillText('N', rx, ry - 18); c.fillText('S', rx, ry + 25);
    // doblez del papel
    const grd = c.createLinearGradient(w / 2 - 12, 0, w / 2 + 12, 0);
    grd.addColorStop(0, 'rgba(80,72,54,0)'); grd.addColorStop(0.5, 'rgba(80,72,54,.16)'); grd.addColorStop(1, 'rgba(80,72,54,0)');
    c.fillStyle = grd; c.fillRect(w / 2 - 12, 0, 24, h);
    const grd2 = c.createLinearGradient(0, h / 2 - 10, 0, h / 2 + 10);
    grd2.addColorStop(0, 'rgba(80,72,54,0)'); grd2.addColorStop(0.5, 'rgba(80,72,54,.12)'); grd2.addColorStop(1, 'rgba(80,72,54,0)');
    c.fillStyle = grd2; c.fillRect(0, h / 2 - 10, w, 20);
    const pos = mapEl.querySelector('.pos');
    const hs = shelters.map((s) => ({ d: Math.hypot(s.x - px, s.z - pz), n: s.name })).sort((a, b) => a.d - b.d)[0];
    if (pos && hs) pos.textContent = `Estás aquí · ${hs.n} a ${Math.round(hs.d)} m`;
  }

  // ---------------------------------------------------------------- HUD mínimo
  function applyHudMin() {
    document.body.classList.toggle('hud-min', hudMin());
  }

  function chips() {
    const row = document.querySelector('.lb-secondary');
    if (row && !byId('btn-dhx-hudmin')) {
      const b = document.createElement('button');
      b.id = 'btn-dhx-hudmin'; b.type = 'button'; b.className = 'lb-chip';
      const paint = () => { b.textContent = `HUD: ${hudMin() ? 'Mínimo' : 'Completo'}`; };
      b.addEventListener('click', () => { lsSet('dh.hudMin', hudMin() ? '0' : '1'); paint(); applyHudMin(); });
      paint(); row.insertBefore(b, row.firstChild);
    }
    if (row && !byId('btn-dhx-mapa')) {
      const b = document.createElement('button');
      b.id = 'btn-dhx-mapa'; b.type = 'button'; b.className = 'lb-chip'; b.textContent = '🗺️ Mapa de papel';
      b.addEventListener('click', () => toggleMap(true));
      row.insertBefore(b, row.firstChild);
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mapOpen) toggleMap(false);
    if ((e.key === 'm' || e.key === 'M') && G() && G().state === 'playing') toggleMap();
  });

  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    buildWatch();
    tickWatch(dt);
    if (mapOpen && Math.floor(now / 500) !== Math.floor((now - dt * 1000) / 500)) drawMap();
    if (byId('btn-map-hud') && !byId('btn-map-hud').dataset.dhw) {
      byId('btn-map-hud').dataset.dhw = '1';
      byId('btn-map-hud').addEventListener('click', (e) => { e.stopImmediatePropagation(); toggleMap(true); }, true);
    }
  }
  chips(); applyHudMin(); requestAnimationFrame(loop);
  window.__dhMap = { open: () => toggleMap(true), close: () => toggleMap(false) };
})();
