// Dead Horizon - Registro de partidas (siempre activo, guardado cada pocos segundos)
const KEY = 'cloneXit.matchLog.v1';
const MAX = 200;
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h} h ${m} min` : m ? `${m} min ${x} s` : `${x} s`; };

import { scoreMatch } from './rank-system.mjs';

export function initMatchLog(game) {
  if (window.DHMatchLog) return window.DHMatchLog;
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const write = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); localStorage.setItem(KEY + '.at', String(Date.now())); } catch (e) { /* sin almacenamiento */ } };
  const lobby = () => game.lobby;
  const now = () => Date.now();
  let currentId = null;
  let lastWrite = 0;

  const applyRank = (e, died, victory) => {
    const l = lobby();
    if (!l || typeof l.addRankPoints !== 'function' || e.rpApplied) return null;
    const sc = scoreMatch({ time: e.time, kills: e.kills, distance: e.distance, explored: e.explored || 0, days: e.days, died, victory });
    const r = l.addRankPoints(sc.delta);
    e.rpApplied = true; e.rpDelta = sc.delta; e.rpAfter = r.after;
    e.rpParts = sc.parts;
    try {
      const up = r.rankAfter.index > r.rankBefore.index, down = r.rankAfter.index < r.rankBefore.index;
      const sign = sc.delta > 0 ? '+' : '';
      const txt = `🏅 Rango: ${sign}${sc.delta} PR · ${r.rankAfter.name} (${r.after} PR)` + (up ? ' · ¡SUBISTE DE RANGO!' : down ? ' · bajaste de rango' : '');
      game.depth3 && game.depth3.showToast && game.depth3.showToast(txt, 5200);
    } catch (_) {}
    return sc;
  };

  // Partidas que quedaron "en curso" en una sesión anterior se cierran como interrumpidas (cuentan como derrota)
  const sessionStart = now();
  const closeStale = () => {
    const list = read(); let ch = false;
    for (const e of list) {
      if (e.status === 'curso' && (e.updatedAt || 0) < sessionStart) {
        e.status = 'interrumpida'; e.endedAt = e.updatedAt; ch = true;
        if (lobby() && !e.rpApplied) applyRank(e, true, false);
      }
    }
    if (ch) write(list);
    return ch;
  };
  closeStale();
  let staleTries = 0;
  const staleTimer = setInterval(() => {
    // Si el perfil aún no estaba listo al abrir, se reintenta sin perder la partida
    const list = read();
    const pend = list.some((e) => e.status === 'interrumpida' && !e.rpApplied);
    if (!pend || ++staleTries > 30) { clearInterval(staleTimer); return; }
    if (!lobby() || typeof lobby().addRankPoints !== 'function') return;
    for (const e of list) if (e.status === 'interrumpida' && !e.rpApplied) applyRank(e, true, false);
    write(list);
  }, 2000);

  // Exploración: celdas de 60 m distintas que visitó el jugador en la partida
  const cellsByRun = new Map();
  const sampleExplore = () => {
    try {
      const l = lobby(); if (!l || !l._runId || !game.player || game.state !== 'playing') return;
      const p = game.player.position; if (!p) return;
      let set = cellsByRun.get(l._runId); if (!set) { set = new Set(); cellsByRun.set(l._runId, set); }
      set.add(Math.floor(p.x / 60) + ',' + Math.floor(p.z / 60));
    } catch (_) {}
  };
  setInterval(sampleExplore, 2000);

  const upsert = (data, final) => {
    const l = lobby(); if (!l) return;
    const id = l._runId || currentId; if (!id) return;
    currentId = id;
    const list = read();
    let e = list.find((x) => x.id === id);
    const t = now();
    if (!e) {
      e = { id, startedAt: t - Math.round((data.time || 0) * 1000), kills: 0, days: 1, time: 0, distance: 0, status: 'curso', weapon: '', events: [] };
      list.push(e);
    }
    e.kills = Math.max(e.kills, data.kills || 0);
    e.days = Math.max(e.days, data.days || 1);
    e.time = Math.max(e.time, data.time || 0);
    e.distance = Math.max(e.distance, Math.round(data.distance || 0));
    e.explored = Math.max(e.explored || 0, (cellsByRun.get(id) || { size: 0 }).size);
    e.updatedAt = t;
    try {
      const w = game.weapons && game.weapons.current;
      if (w) e.weapon = w.name || w.id || e.weapon;
    } catch (_) {}
    if (final === 'victoria') { e.status = 'victoria'; e.endedAt = t; applyRank(e, false, true); }
    else if (final === 'muerte') { e.status = 'muerte'; e.endedAt = t; e.deaths = (e.deaths || 0) + 1; applyRank(e, true, false); }
    write(list);
    lastWrite = t;
  };

  const snapshot = () => ({
    kills: (game.zombies && game.zombies.kills) || 0,
    days: (game.environment && game.environment.day) || 1,
    time: Math.round(game.playTime || 0),
    distance: game.distanceTravelled || 0
  });

  const wrapLobby = () => {
    const l = lobby();
    if (!l || l._mlogWrapped) return !!(l && l._mlogWrapped);
    if (typeof l.recordMatchResult !== 'function') return false;
    const orig = l.recordMatchResult.bind(l);
    l.recordMatchResult = (kills, days, secs, extra = {}) => {
      const out = orig(kills, days, secs, extra);
      try {
        upsert({ kills, days, time: secs, distance: extra.distance },
          extra.victory ? 'victoria' : extra.death ? 'muerte' : null);
      } catch (_) {}
      return out;
    };
    if (typeof l.renderStats === 'function') {
      const origRender = l.renderStats.bind(l);
      l.renderStats = (...a) => { const r = origRender(...a); try { render(); } catch (_) {} return r; };
    }
    l._mlogWrapped = true;
    return true;
  };

  function render() {
    const grid = document.getElementById('stats-grid');
    if (!grid) return;
    let box = document.getElementById('match-log');
    if (!box) {
      box = document.createElement('section');
      box.id = 'match-log';
      box.style.cssText = 'margin:16px auto 0;max-width:1100px;padding:0 4px;';
      const anchor = document.getElementById('stats-source') || grid;
      anchor.insertAdjacentElement('afterend', box);
    }
    const list = read().slice().sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
    const at = Number(localStorage.getItem(KEY + '.at')) || 0;
    const tot = list.reduce((a, e) => ({ kills: a.kills + (e.kills || 0), time: a.time + (e.time || 0), dist: a.dist + (e.distance || 0), v: a.v + (e.status === 'victoria' ? 1 : 0), d: a.d + (e.status === 'muerte' ? 1 : 0) }), { kills: 0, time: 0, dist: 0, v: 0, d: 0 });
    const badge = { curso: ['EN CURSO', '#7fe0c0'], victoria: ['VICTORIA', '#c7ff3d'], muerte: ['MUERTE', '#ff6b5a'], interrumpida: ['INTERRUMPIDA', '#ffb347'] };
    const rows = list.slice(0, 60).map((e, i) => {
      const [txt, col] = badge[e.status] || badge.interrumpida;
      const d = new Date(e.startedAt || 0);
      return `<div class="st-card" style="text-align:left;padding:10px 12px;display:block;">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
          <b style="font-size:12px;">#${list.length - i} · ${esc(d.toLocaleDateString('es-MX'))} ${esc(d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }))}</b>
          <span style="font-size:10px;letter-spacing:.1em;color:${col};border:1px solid ${col};border-radius:10px;padding:1px 8px;">${txt}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:4px 10px;font-size:12px;margin-top:6px;opacity:.9;">
          <span>☠ Bajas: <b>${e.kills || 0}</b></span><span>▣ Día: <b>${e.days || 1}</b></span>
          <span>⏱ Tiempo: <b>${esc(fmtTime(e.time))}</b></span><span>🧭 Distancia: <b>${((e.distance || 0) / 1000).toFixed(2)} km</b></span>
          <span>◎ Explorado: <b>${e.explored || 0} zonas</b></span>${typeof e.rpDelta === 'number' ? `<span style="color:${e.rpDelta >= 0 ? '#c7ff3d' : '#ff6b5a'}">🏅 PR: <b>${e.rpDelta > 0 ? '+' : ''}${e.rpDelta}</b></span>` : '<span></span>'}
          ${e.weapon ? `<span style="grid-column:1/-1">⚔ Última arma: <b>${esc(e.weapon)}</b></span>` : ''}
        </div></div>`;
    }).join('');
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <h3 style="margin:0;font-size:14px;letter-spacing:.14em;">REGISTRO DE PARTIDAS</h3>
        <span style="font-size:11px;color:#7fe0c0;">● Registro activo 24/7 · último guardado ${at ? esc(new Date(at).toLocaleTimeString('es-MX')) : 'aún sin partidas'}</span>
      </div>
      <p style="font-size:11px;opacity:.75;margin:0 0 10px;">Se guarda solo, cada pocos segundos y al cerrar o ocultar la app. ${list.length} partida${list.length === 1 ? '' : 's'} · ${tot.v} victoria${tot.v === 1 ? '' : 's'} · ${tot.d} muerte${tot.d === 1 ? '' : 's'} · ${tot.kills} bajas · ${esc(fmtTime(tot.time))}.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px;">${rows || '<div class="lead-empty">Todavía no hay partidas registradas. Juega una y aparecerá aquí.</div>'}</div>`;
  }

  // Guardado continuo: cada 5 s mientras se juega, y al ocultar o cerrar la app
  const tick = () => {
    wrapLobby();
    if (game.state === 'playing' && lobby() && lobby()._runId) {
      try { upsert(snapshot(), null); } catch (_) {}
    }
  };
  setInterval(tick, 5000);
  const flush = () => { try { if (game.state === 'playing') upsert(snapshot(), null); } catch (_) {} };
  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  const boot = setInterval(() => { if (wrapLobby()) clearInterval(boot); }, 800);
  wrapLobby();

  window.DHMatchLog = { read, render, flush, upsert };
  return window.DHMatchLog;
}
