// CLONE XIT - UX Pack: chat en partida, HUD sin choques, perfil nuevo, lobby interactivo, realismo
import * as THREE from 'three';
import { AVATARS, getAvatarId, setAvatarId, paintAvatar, isVerified, avatarIdFor, isDeveloper, badgeChoice, setBadgeChoice, DEV_BADGE_SRC, VERIFIED_SRC } from './avatars.js';
import { PROFILE_BANNERS } from './lobby-system.js';
import { xpFromStats, levelFromXp } from './xp-table.mjs';
import { getApiBase } from './api-config.js';
import { CHARACTERS, WEAPONS } from './config.js';
import { PROFESSIONS } from './professions.js';
import { LobbyPreview } from './lobby-preview.js';
import { initFeatures } from './ux-features.js';
import { WorldRealism } from './ux-world-realism.js';
import { aimAssist } from './ux-aim-assist.js';
import { initAnimations, ambientFx, gunSmoke, animOn } from './ux-anim.js';
import { initDamageIndicator } from './ux-damage-indicator.js';
import { initDistractions } from './ux-distractions.js';
import { initGunSfx } from './ux-gun-sfx.js';
import { initKillCounter } from './ux-killcounter.js';
import { initMapSize } from './ux-map-size.js';
import { initPlayersList } from './ux-players-list.js';
import { initShotSfx } from './ux-shot-sfx.js';
import { initWeaponSfx } from './weapon-sfx.js';
import { initMovementSfx } from './movement-sfx.js';
import { initHaptics } from './haptics.js';
import { initMatchLog } from './match-log.js';
import { initSoundStealth } from './ux-sound-stealth.js';
import { initStealth } from './ux-stealth.js';
import { initTensionMusic } from './ux-tension-music.js';
import { initVitals } from './ux-vitals.js';
import { initWeatherAudio } from './ux-weather-audio.js';
import { initWeatherZombies } from './ux-weather-zombies.js';
import { initWeather } from './ux-weather.js';
import { initWetFootsteps } from './ux-wet-footsteps.js';
import { initEconomy } from './economy.js';
import { initLobbyFF } from './ux-lobby-ff.js';
import { initLobbyFx } from './ux-lobby-fx.js';
import { initRoomMap } from './ux-room-map.js';
import { initAchTrack } from './ach-track.js';
import { initWarmup } from './ux-warmup.js';
import { createLoader, runBootSteps, warmServer, preloadAssets, loginUI, garage, baseDefense, collisions, calmZombies, hudExtras } from './ux-extra.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hash = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

function whenReady(fn) {
  const t = setInterval(() => {
    const g = window.__cloneXit;
    if (g && g.lobby && g.lobby.net && g.screens && g.camera) { clearInterval(t); try { fn(g); } catch (e) { console.warn('ux-pack', e); } }
  }, 300);
}

// ---------------------------------------------------------------- 1. CHAT EN PARTIDA
function fixChat(g) {
  const net = g.lobby.net;
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta && !/interactive-widget/.test(meta.content)) meta.content += ', interactive-widget=overlays-content';
  net._sendRoom = function (text) {
    const mp = this.mp;
    const t = String(text || '').trim().slice(0, 120);
    if (!mp || !t) return false;
    if (!(mp.currentRoom || this.lobby.activeRoom)) { this.toast('Únete a una sala para chatear.'); return false; }
    const open = mp.socket && mp.socket.readyState === 1;
    if (!open) { this.toast('Sin conexión con el servidor. Reconectando…'); try { if (typeof mp.connect === 'function') mp.connect(); } catch (e) { /* */ } return false; }
    const ok = mp.send({ type: 'chat', text: t });
    if (!ok) { this.toast('No se pudo enviar el mensaje.'); return false; }
    const w = { t, done: false };
    (this._ux = this._ux || []).push(w);
    setTimeout(() => { if (!w.done) this.toast('El servidor no entregó el mensaje. Revisa que sigas en la sala.', 3800); }, 3500);
    return true;
  };
  const bind = () => {
    if (!net.mp || net.mp._uxChat) return;
    net.mp._uxChat = true;
    net.mp.on('chat', (m) => { for (const w of (net._ux || [])) if (!w.done && w.t === String(m.text || '').trim()) { w.done = true; break; } });
  };
  setInterval(bind, 1000);
  const box = $('match-chat');
  if (box) for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'mousedown', 'click', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation());
}

// ---------------------------------------------------------------- 2. HUD SIN CHOQUES
function hudLayout(g) {
  const MOV = ['#btn-view-toggle', '#btn-flashlight', '#btn-crouch', '#btn-firemode', '#btn-suppress', '#sight-controls', '.btn-mp-quick', '.btn-mp-emote', '#build-bar', '#ux-garage', '#ux-quick', '#ux-pills', '#ux-radar', '#ux-feed'];
  const TEMP = ['#toast', '#dh-toast', '#match-chat-peek', '#combo-pill', '#scope-exit', '#boss-bar'];
  const vis = (el) => { if (!el || el.hidden) return false; const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') > 0.05; };
  let busy = false, last = 0, timer = 0;
  const hits = (a, b, p = 3) => a.l < b.r + p && a.r > b.l - p && a.t < b.b + p && a.b > b.t - p;
  const R = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  function run() {
    timer = 0; if (busy) return; busy = true; last = performance.now();
    try {
      const hud = $('hud'); const all = [];
      const clear = (el) => { if (el && el.style.translate) el.style.translate = ''; };
      MOV.forEach((s) => document.querySelectorAll(s).forEach((e) => all.push({ el: e, rect: e })));
      const chat = $('match-chat'); if (chat) all.push({ el: chat, rect: chat.querySelector('.mchat-toggle') });
      const temps = []; TEMP.forEach((s) => document.querySelectorAll(s).forEach((e) => temps.push(e)));
      all.forEach((m) => clear(m.el)); temps.forEach(clear);
      if (!hud || !hud.classList.contains('active') || (g.hudEditor && g.hudEditor.editing)) { busy = false; return; }
      const W = innerWidth, H = innerHeight, movEls = new Set(all.map((m) => m.el).concat(temps));
      const obst = [{ l: W / 2 - 46, t: H / 2 - 46, r: W / 2 + 46, b: H / 2 + 46 }];
      const isMov = (e) => movEls.has(e) || all.some((m) => m.el.contains(e) || e.contains(m.el));
      Array.from(hud.children).forEach((e) => { if (isMov(e) || !vis(e)) return; const r = R(e); if (r.w > W * 0.6 && r.h > H * 0.6) return; if (r.w > 4 && r.h > 4) obst.push(r); });
      document.querySelectorAll('#joystick, .touch-actions, .car-controls, .weapon-panel, #mission-hud, #horde-hud, #hud-compass').forEach((e) => { if (vis(e) && !isMov(e)) { const r = R(e); if (r.w > 4) obst.push(r); } });
      const place = (el, rectEl) => {
        const r = R(rectEl || el); if (r.w < 2 || !vis(rectEl || el)) return;
        if (!obst.some((o) => hits(r, o))) { obst.push(r); return; }
        for (let d = 8; d <= 260; d += 8) {
          for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, d], [d, -d], [-d, -d]]) {
            const c = { l: r.l + dx, t: r.t + dy, r: r.r + dx, b: r.b + dy };
            if (c.l < 4 || c.t < 4 || c.r > W - 4 || c.b > H - 4) continue;
            if (obst.some((o) => hits(c, o))) continue;
            el.style.translate = `${dx}px ${dy}px`; obst.push(c); return;
          }
        }
        obst.push(r);
      };
      all.forEach((m) => place(m.el, m.rect));
      temps.forEach((e) => place(e));
    } finally { busy = false; }
  }
  const sched = () => { if (timer) return; const wait = Math.max(120, 450 - (performance.now() - last)); timer = setTimeout(run, wait); };
  new MutationObserver(sched).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  addEventListener('resize', sched); addEventListener('orientationchange', () => setTimeout(sched, 300));
  setInterval(() => { if (!document.hidden && $('hud') && $('hud').classList.contains('active')) sched(); }, 1500);
}

// ---------------------------------------------------------------- 3. PERFIL NUEVO
function profile(g) {
  const lobby = g.lobby;
  const sec = document.createElement('section');
  sec.id = 'screen-profile2'; sec.className = 'screen p2-screen';
  sec.innerHTML = `
  <header class="p2-top">
    <div class="p2-me"><span class="av-slot av-sm" id="p2-top-av"></span><div><b id="p2-top-nick">USER</b><div class="p2-xp"><i id="p2-top-xp"></i></div></div><em id="p2-top-lv">Nv. 1</em></div>
    <div class="p2-coins"><span>● <b id="p2-coins">0</b></span></div>
    <h2>PERFIL</h2><button class="p2-x" id="p2-close" type="button" aria-label="Cerrar">✕</button>
  </header>
  <div class="p2-body">
    <nav class="p2-tabs" id="p2-tabs">
      <button data-t="galeria" class="on">GALERÍA</button><button data-t="resumen">RESUMEN <i>›</i></button><button data-t="historial">HISTORIAL <i>›</i></button>
      <button data-t="insignias">INSIGNIAS</button>
    </nav>
    <div class="p2-stage"><canvas id="p2-canvas" width="360" height="420"></canvas><div class="p2-plat"></div>
      <div class="p2-actions" id="p2-actions"></div></div>
    <aside class="p2-card" id="p2-card"></aside>
  </div>`;
  const ref = $('screen-profile'); ref.parentNode.insertBefore(sec, ref.nextSibling);
  g.screens.profile2 = sec;
  let preview = null, tab = 'galeria', ctx = null;
  const showSelfTop = () => {
    paintAvatar($('p2-top-av'), getAvatarId(), { verified: isVerified(lobby.identity), developer: isDeveloper(lobby.identity) });
    $('p2-top-nick').textContent = lobby.identity.nick; const li = lobby.levelInfo;
    $('p2-top-lv').textContent = 'Nv. ' + li.level; $('p2-top-xp').style.width = (li.pct || 0) + '%'; $('p2-coins').textContent = lobby.coins;
  };
  function dataSelf() {
    const li = lobby.levelInfo, rk = lobby.rank, ex = lobby.profileExtra || {}, s = lobby.stats;
    const ch = g.selectedCharacter || CHARACTERS[0]; const w = (g.weapons && g.weapons.weapons.find((x) => x.id === g.weapons.loadout[0])) || WEAPONS[0];
    const prof = g.professions && g.professions.current && PROFESSIONS[g.professions.current];
    return { self: true, nick: lobby.identity.nick, name: lobby.identity.name, id: lobby.identity.id, level: li.level, pct: li.pct || 0, rank: rk, streak: s.bestStreak || 0,
      kills: s.kills, matches: s.matches, wins: s.victories, days: s.maxDays, time: s.timeTotal, bestKills: s.bestKills, ch, weapon: w && w.name,
      ability: prof ? `${prof.icon} ${prof.name}` : 'Sin oficio', bio: ex.bio || '', banner: ex.banner || 'default', avatar: getAvatarId(), verified: isVerified(lobby.identity) };
  }
  function dataOther(nick, prof) {
    // Datos reales del servidor (ID, estadísticas sincronizadas, bio y banner).
    // Mientras carga o si ese jugador aún no sincroniza, se muestra lo que haya.
    const key = nick.toLowerCase(); const peer = (lobby.peerAchievements || {})[key];
    const s = prof && prof.stats ? prof.stats : null;
    const li = s ? levelFromXp(xpFromStats(s)) : null;
    return { self: false, nick: (prof && prof.nick) || nick, name: nick,
      id: (prof && prof.id) || '…', level: li ? li.level : '—', pct: li ? li.pct : 0,
      rank: { icon: '★', name: li ? `Superviviente Nv. ${li.level}` : (prof ? 'Sin partidas sincronizadas' : 'Cargando…'), next: null },
      unknown: !s, loading: !prof,
      streak: s ? (s.bestStreak || 0) : (peer && peer.best ? peer.best : '—'),
      kills: s ? s.kills : '—', matches: s ? s.matches : '—', wins: s ? s.victories : '—',
      days: s ? s.maxDays : '—', time: s ? s.timeTotal : '—', bestKills: s ? s.bestKills : '—',
      createdAt: prof && prof.createdAt ? prof.createdAt : null,
      ch: { name: 'Superviviente', role: 'JUGADOR' }, weapon: null, ability: '—',
      bio: (prof && prof.bio) || '', banner: (prof && prof.banner) || 'default',
      avatar: avatarIdFor ? avatarIdFor(nick) : null, verified: isVerified({ nick }) };
  }
  async function fetchOther(nick) {
    try {
      const t = lobby._token ? lobby._token() : null;
      if (!t || !lobby.apiBase) return null;
      const r = await fetch(`${lobby.apiBase}/api/users/profile?nick=${encodeURIComponent(nick)}`, { headers: { Authorization: `Bearer ${t}` } });
      if (!r.ok) return null;
      return (await r.json()).profile || null;
    } catch (e) { return null; }
  }
  const bannerCss = (id) => (PROFILE_BANNERS.find((b) => b.id === id) || PROFILE_BANNERS[0]).css;
  const stat = (l, v) => `<div class="p2-stat"><small>${l}</small><b>${v}</b></div>`;
  function render() {
    const d = ctx; const card = $('p2-card');
    const head = `<div class="p2-head" style="background:${bannerCss(d.banner)}"><span class="av-slot av-lg" id="p2-av"></span>
      <div class="p2-id"><b>${esc(d.nick)}</b><span class="p2-tag">${esc(d.ch.name.split(' ')[0].toUpperCase())}</span><span class="p2-role">${isDeveloper({ nick: d.nick }) ? 'DESARROLLADOR' : d.verified ? 'VERIFICADO' : esc(d.ch.role.toUpperCase())}</span></div>
      <div class="p2-lv"><span>Nv. ${d.level}</span><span class="p2-idc">ID ${esc(d.id)}${d.self ? ' <button id="p2-copy" type="button">⧉</button>' : ''}</span></div></div>`;
    let body = '';
    if (tab === 'galeria') {
      const nx = d.rank.next ? `${d.rank.next.name}` : 'Rango máximo';
      body = `<div class="p2-sec">CLASIFICACIÓN</div><div class="p2-rank"><span class="p2-medal">${d.rank.icon}</span><div><b>${esc(d.rank.name.toUpperCase())}</b>
        <div class="p2-stars">${d.unknown ? '' : '★'.repeat(Math.min(5, 1 + Math.floor(d.level / 20))) + '☆'.repeat(5 - Math.min(5, 1 + Math.floor(d.level / 20)))}</div></div><div class="p2-streak">RACHA <b>${d.streak}</b></div></div>
        <div class="p2-row"><span>Mis héroes</span><b>${esc(d.ch.name)}</b></div>
        <div class="p2-two"><div><small>HABILIDAD ACTIVA</small><b>${esc(d.ability)}</b></div><div><small>ARMA FAVORITA</small><b>${esc(d.weapon || '—')}</b></div></div>
        <div class="p2-bio"><span>${esc(d.bio || (d.self ? 'Escribe tu lema…' : 'Sin descripción'))}</span>${d.self ? '<button id="p2-edit-bio" type="button">✎</button>' : ''}</div>`;
    } else if (tab === 'resumen') {
      body = `<div class="p2-sec">RESUMEN</div><div class="p2-grid">${stat('Partidas', d.matches)}${stat('Victorias', d.wins)}${stat('Bajas', d.kills)}${stat('Mejor racha', d.streak)}${stat('Días máx.', d.days)}${stat('Tiempo', d.unknown ? '—' : Math.floor(d.time / 60) + ' min')}</div>`;
    } else if (tab === 'historial') {
      body = `<div class="p2-sec">RÉCORDS</div><div class="p2-list"><div><span>Más bajas en una partida</span><b>${d.bestKills}</b></div><div><span>Más días sobrevividos</span><b>${d.days}</b></div><div><span>Mejor racha de victorias</span><b>${d.streak}</b></div><div><span>Victorias totales</span><b>${d.wins}</b></div></div>`;
    } else if (tab === 'insignias') {
      if (d.self) lobby.renderProfileExtra && lobby.renderProfileExtra();
      const u = $('pf-ach-unlocked'), p = $('pf-ach-pending');
      const nickLow = String(d.nick || '').toLowerCase();
      const mine = [];
      if (isDeveloper({ nick: nickLow })) mine.push(['developer', DEV_BADGE_SRC, 'DESARROLLADOR']);
      if (isVerified({ nick: nickLow, verified: d.verified })) mine.push(['verified', VERIFIED_SRC, 'VERIFICADO']);
      const chosen = d.self ? badgeChoice({ nick: nickLow, verified: d.verified }) : '';
      const badgeCards = mine.length ? mine.map(([id, src, label]) => `<div class="badge-choice"><img src="${src}" alt="${label}"><b>${label}</b>${d.self ? `<button type="button" class="badge-use-btn" data-badge-choice="${id}" ${chosen === id ? 'disabled' : ''}>${chosen === id ? 'USANDO' : 'USAR'}</button>` : ''}</div>`).join('') + (d.self ? `<div class="badge-choice"><b>SIN INSIGNIA</b><button type="button" class="badge-use-btn" data-badge-choice="none" ${chosen === 'none' ? 'disabled' : ''}>${chosen === 'none' ? 'USANDO' : 'USAR'}</button></div>` : '') : '<small>Esta cuenta no tiene insignias especiales.</small>';
      body = `<div class="p2-sec">INSIGNIAS DE LA CUENTA</div><div class="badge-choices">${badgeCards}</div><div class="p2-sec">LOGROS</div><div class="ach-pills p2-pills">${d.self && u ? u.innerHTML : '<small>Este jugador aún no comparte sus insignias. Sus números están en RESUMEN e HISTORIAL.</small>'}</div><div class="p2-sec">PENDIENTES</div><div class="ach-pills p2-pills">${d.self && p ? p.innerHTML : ''}</div>`;
    } else if (tab === 'marcos') {
      body = d.self
        ? `<div class="p2-sec">MARCOS Y FOTOS</div><div class="p2-avs">${AVATARS.map((a) => `<button type="button" class="av-opt${a.id === d.avatar ? ' sel' : ''}" data-av="${a.id}"><span class="av-slot av-md"></span></button>`).join('')}</div>`
        : `<div class="p2-sec">SU MARCO Y FOTO</div><div class="p2-avs"><button type="button" class="av-opt sel" data-av="${esc(d.avatar || 'icono-1')}" disabled><span class="av-slot av-md"></span></button></div>`;
    } else if (tab === 'sellos') {
      body = d.self
        ? `<div class="p2-sec">SELLOS (BANNERS)</div><div class="p2-bans">${PROFILE_BANNERS.map((b) => `<button type="button" class="banner-opt${b.id === d.banner ? ' sel' : ''}" data-ban="${b.id}" style="background:${b.img ? `url('${b.img}') center/cover no-repeat,` : ''}${b.css}" title="${esc(b.name)}"></button>`).join('')}</div>`
        : `<div class="p2-sec">SU SELLO (BANNER)</div><div class="p2-bans"><button type="button" class="banner-opt sel" style="background:${bannerCss(d.banner)}" disabled></button></div>`;
    }
    card.innerHTML = head + `<div class="p2-cbody">${body}</div>`;
    paintAvatar($('p2-av'), d.avatar || 'icono-1', { verified: d.verified, developer: isDeveloper({ nick: d.nick }) });
    card.querySelectorAll('[data-av]').forEach((b) => { paintAvatar(b.querySelector('.av-slot'), b.dataset.av); b.onclick = () => { setAvatarId(b.dataset.av); lobby.renderAvatars(); g.multiplayer && g.multiplayer.sendProfile && g.multiplayer.sendProfile(); open(dataSelf()); }; });
    // v62.205: clic delegado (sobrevive re-render e iconos) + guarda en servidor.
    if (!card.dataset.badgeBound) { card.dataset.badgeBound = '1';
      card.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-badge-choice]'); if (!b || b.disabled) return;
        e.preventDefault(); e.stopPropagation();
        const choice = b.dataset.badgeChoice;
        setBadgeChoice(choice);
        try { const t = lobby._token && lobby._token();
          if (t && lobby.apiBase) await fetch(`${lobby.apiBase}/api/profile/badge`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ badge: choice }) });
        } catch (err) { /* queda guardado en el teléfono */ }
        lobby.renderAvatars && lobby.renderAvatars();
        open(dataSelf(), 'insignias');
        lobby.toast && lobby.toast(choice === 'none' ? 'Sin insignia.' : 'Insignia en uso.');
      });
    }
    card.querySelectorAll('[data-ban]').forEach((b) => { b.onclick = () => { lobby.profileExtra.banner = b.dataset.ban; lobby.saveProfileExtra(); open(dataSelf(), 'sellos'); }; });
    const cp = $('p2-copy'); if (cp) cp.onclick = () => lobby.copyId && lobby.copyId('pf-save-msg');
    const eb = $('p2-edit-bio'); if (eb) eb.onclick = () => g.showScreen('profile');
    const act = $('p2-actions');
    act.innerHTML = d.self ? '<button id="p2-inv" type="button">INVENTARIO</button><button id="p2-edit" type="button" class="hi">EDITAR PERFIL</button>'
      : '<button id="p2-add" type="button" class="hi">AGREGAR AMIGO</button><button id="p2-msg" type="button">MENSAJE</button>';
    if (d.self) { $('p2-inv').onclick = () => g.showScreen('inventory'); $('p2-edit').onclick = () => { lobby.renderProfile(); g.showScreen('profile'); }; }
    else {
      $('p2-add').onclick = () => { const i = $('fr-input'); if (i) i.value = d.nick; lobby.addFriend && lobby.addFriend(); lobby.toast && lobby.toast(`Solicitud enviada a ${d.nick}.`); };
      $('p2-msg').onclick = () => { g.showScreen('menu'); const n = lobby.net; if (n) { n.openChat(); n.pickFriend && n.pickFriend(d.nick); } };
    }
  }
  function open(d, t) {
    ctx = d; tab = t || tab; document.querySelectorAll('#p2-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    showSelfTop(); render();
    if (!g.screens.profile2.classList.contains('active')) g.showScreen('profile2');
    if (!preview) { try { preview = new LobbyPreview(g, $('p2-canvas'), null); } catch (e) { /* sin 3D */ } }
    if (preview) { preview.override = d.ch; preview.characterId = null; setTimeout(() => preview._resize && preview._resize(), 60); }
  }
  $('p2-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; document.querySelectorAll('#p2-tabs button').forEach((x) => x.classList.toggle('on', x === b)); render(); });
  $('p2-close').onclick = () => g.showScreen('menu');
  const btn = $('btn-profile');
  if (btn) btn.addEventListener('click', (e) => { e.stopImmediatePropagation(); e.preventDefault(); lobby.renderProfile && lobby.renderProfile(); tab = 'galeria'; open(dataSelf(), 'galeria'); }, true);
  lobby.inspectPlayer = (nick) => {
    if (!nick) return;
    const name = String(nick); tab = 'galeria';
    open(dataOther(name), 'galeria');
    fetchOther(name).then((prof) => {
      if (prof && ctx && !ctx.self && ctx.nick.toLowerCase() === name.toLowerCase()) open(dataOther(name, prof));
    });
  };
}

// ---------------------------------------------------------------- 4. LOBBY INTERACTIVO
function lobbyFx(g) {
  const menu = $('screen-menu'); if (!menu) return;
  const strip = menu.querySelector('.lb-quick-strip');
  const slides = [
    { img: 'assets/banners/img04.jpg', t: 'ZONA 07', s: 'Sobrevive hasta el día 1000', go: () => $('btn-play') && $('btn-play').click() },
    { img: 'assets/banners/img09.jpg', t: 'MISIONES DIARIAS', s: 'Reclama tus recompensas', go: () => $('btn-open-daily') && $('btn-open-daily').click() },
    { img: 'assets/banners/img03.jpg', t: 'TIENDA', s: 'Banners y equipo nuevos', go: () => $('btn-shop') && $('btn-shop').click() },
    { img: 'assets/banners/img17.jpg', t: 'CLANES', s: 'Únete y sube de nivel en equipo', go: () => $('btn-clans') && $('btn-clans').click() },
    { img: 'assets/banners/img05.jpg', t: 'ARSENAL', s: 'Cada arma tiene su propio estilo', go: () => $('btn-weapons') && $('btn-weapons').click() }
  ];
  const rail = document.createElement('div'); rail.id = 'ux-rail'; rail.className = 'ux-rail';
  rail.innerHTML = slides.map((s, i) => `<div class="ux-slide${i ? '' : ' on'}" style="background-image:linear-gradient(90deg,rgba(4,7,8,.85),rgba(4,7,8,.15)),url('${s.img}')"><b>${s.t}</b><small>${s.s}</small></div>`).join('') + `<div class="ux-dots">${slides.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>`;
  if (strip) strip.after(rail); else menu.prepend(rail);
  let cur = 0, tm = 0, sx = 0;
  const go = (n) => { cur = (n + slides.length) % slides.length; rail.querySelectorAll('.ux-slide').forEach((e, i) => e.classList.toggle('on', i === cur)); rail.querySelectorAll('.ux-dots i').forEach((e, i) => e.classList.toggle('on', i === cur)); };
  const auto = () => { clearInterval(tm); tm = setInterval(() => { if (menu.classList.contains('active') && animOn('lobbyfx')) go(cur + 1); }, 4500); };
  rail.addEventListener('pointerdown', (e) => { sx = e.clientX; clearInterval(tm); });
  rail.addEventListener('pointerup', (e) => { const dx = e.clientX - sx; if (Math.abs(dx) > 30) go(cur + (dx < 0 ? 1 : -1)); else slides[cur].go(); auto(); });
  auto();
  const cv = document.createElement('canvas'); cv.className = 'ux-embers'; menu.prepend(cv);
  const c2 = cv.getContext('2d'); let P = [];
  const size = () => { cv.width = menu.clientWidth || innerWidth; cv.height = menu.clientHeight || innerHeight; };
  size(); addEventListener('resize', size);
  for (let i = 0; i < 26; i++) P.push({ x: Math.random(), y: Math.random(), v: 0.0002 + Math.random() * 0.0006, r: 1 + Math.random() * 2, a: Math.random() });
  const tick = () => {
    requestAnimationFrame(tick);
    if (!menu.classList.contains('active') || document.hidden || !animOn('lobbyfx')) return;
    c2.clearRect(0, 0, cv.width, cv.height);
    for (const p of P) { p.y -= p.v * 16; p.x += Math.sin((p.y + p.a) * 9) * 0.0004; if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
      c2.fillStyle = `rgba(199,255,61,${0.15 + 0.3 * Math.abs(Math.sin(p.y * 6 + p.a))})`; c2.beginPath(); c2.arc(p.x * cv.width, p.y * cv.height, p.r, 0, 6.3); c2.fill(); }
  };
  tick();
  menu.addEventListener('pointermove', (e) => { const x = (e.clientX / innerWidth - 0.5) * 2, y = (e.clientY / innerHeight - 0.5) * 2; menu.style.setProperty('--px', x.toFixed(3)); menu.style.setProperty('--py', y.toFixed(3)); });
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('.lb-btn, .lb-chip, .lb-play'); if (!b) return;
    const r = b.getBoundingClientRect(); const s = document.createElement('span'); s.className = 'ux-ripple';
    s.style.left = (e.clientX - r.left) + 'px'; s.style.top = (e.clientY - r.top) + 'px'; b.appendChild(s); setTimeout(() => s.remove(), 600);
    if (navigator.vibrate) navigator.vibrate(8);
  });
  const chip = $('lobby-rank-chip'); if (chip) chip.addEventListener('click', () => $('btn-rank') && $('btn-rank').click());
  const nick = $('lobby-nick'); if (nick) { nick.style.cursor = 'pointer'; nick.addEventListener('click', () => $('btn-profile') && $('btn-profile').click()); }
  const stage = menu.querySelector('.lb-stage');
  if (stage) { const h = document.createElement('div'); h.className = 'ux-hint'; h.textContent = '↔ Arrastra para girar · doble toque: giro'; stage.appendChild(h); setTimeout(() => h.classList.add('off'), 6000); }
}

// ---------------------------------------------------------------- 5. REALISMO
function realism(g) {
  try {
    const r = g.renderer;
    g.scene.traverse((o) => { if (o.isLight && o.castShadow && o.shadow) { o.shadow.bias = -0.0004; o.shadow.normalBias = 0.03; } });
    const flash = new THREE.PointLight('#ffb35a', 0, 9, 2); flash.position.set(0, -50, 0); g.scene.add(flash);
    const geo = new THREE.CylinderGeometry(0.012, 0.012, 0.05, 6); const cm = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.9, roughness: 0.3 });
    const pool = []; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(geo, cm); m.visible = false; m.userData = { v: new THREE.Vector3(), life: 0 }; g.scene.add(m); pool.push(m); }
    let pi = 0, fl = 0, lt = performance.now();
    const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3();
    const orig = g.weapons.fire.bind(g.weapons);
    g.weapons.fire = function () {
      const w = orig();
      if (w) {
        g.camera.getWorldPosition(pos); g.camera.getWorldDirection(dir); right.crossVectors(dir, up).normalize();
        if (!animOn('gunfx')) return w;
        flash.position.copy(pos).addScaledVector(dir, 1.1).addScaledVector(right, 0.2).addScaledVector(up, -0.1); flash.intensity = 4; fl = 0.06;
        const c = pool[pi++ % pool.length]; c.position.copy(pos).addScaledVector(dir, 0.6).addScaledVector(right, 0.22).addScaledVector(up, -0.14);
        c.userData.v.set(0, 0, 0).addScaledVector(right, 1.6 + Math.random()).addScaledVector(up, 1.8 + Math.random()).addScaledVector(dir, -0.3); c.userData.life = 1.1; c.visible = true;
      }
      return w;
    };
    const loop = () => {
      requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(0.05, (now - lt) / 1000); lt = now;
      if (fl > 0) { fl -= dt; if (fl <= 0) { flash.intensity = 0; flash.position.y = -50; } }
      for (const c of pool) if (c.visible) { c.userData.life -= dt; c.userData.v.y -= 9.8 * dt; c.position.addScaledVector(c.userData.v, dt); c.rotation.x += dt * 14; c.rotation.z += dt * 9; if (c.userData.life <= 0 || c.position.y < 0) c.visible = false; }
    };
    loop();
  } catch (e) { console.warn('realism', e); }
}

const loader = createLoader();
try { loginUI(); } catch (e) { console.warn('login', e); }
initMapSize();
let G = null, baseXZ = null;
const waitGame = (prog) => new Promise((res) => { const t0 = performance.now(); const t = setInterval(() => { const g = window.__cloneXit; prog(Math.min(0.95, (performance.now() - t0) / 12000)); if ((g && g.lobby && g.lobby.net && g.screens && g.camera && g.zombies && g.vehicles && g.bases) || performance.now() - t0 > 25000) { clearInterval(t); G = g; res(); } }, 200); });
const feat = (label, fn) => ({ label, run: async () => { if (window.__diag) window.__diag.step(label); if (G) fn(G); } });
const MODELS = ['assets/models/survivor.glb', 'assets/models/pistol.glb', 'assets/models/rifle.glb', 'assets/models/shotgun.glb', 'models/zombie_caminante.glb', 'models/zombie_corredor.glb', 'models/perro_callejero.glb', 'models/cuervo.glb', 'models/coche_abandonado.glb', 'models/contenedor_basura.glb', 'models/poste_luz.glb'];
const IMGS = ['assets/banners/img04.jpg', 'assets/banners/img09.jpg', 'assets/banners/img03.jpg', 'assets/banners/img17.jpg', 'assets/banners/img05.jpg', 'assets/avatars/icono-1.webp', 'assets/avatars/icono-2.webp', 'assets/avatars/marco-dorado.webp', 'assets/bienvenida.webp'];
// ---------------------------------------------------------------------------------------------
// Carga por fases (lenta y suave): 1) arranque + login, 2) lobby (10 s tras elegir gráficos), 3) partida (solo el mapa elegido)
const pause = (ms) => new Promise((res) => setTimeout(res, ms));
const nextFrame = () => new Promise((res) => requestAnimationFrame(() => res()));

// FASE 1 - arranque: solo lo necesario para iniciar sesión y elegir gráficos
runBootSteps(loader, [
  { label: 'Despertando el servidor…', weight: 1, run: async () => { await warmServer()(); }, gap: 160 },
  { label: 'Preparando el motor del juego…', weight: 2, run: waitGame, gap: 160 },
  feat('Vigilando el inicio de sesión…', (g) => initWarmup(g)),
  { label: 'Listo', weight: 0.2, run: async () => { window.__ux = true; } }
]).then(() => {
  setTimeout(() => loader.hide(), 350);
  // Si ya eligió gráficos, el lobby se prepara en segundo plano sin espera:
  // perfil, funciones y demás módulos deben existir igual.
  try { if (localStorage.getItem('cloneXit.gfxChoice')) runLobbySteps(); } catch (e) { /* sin almacenamiento */ }
});

// FASE 2 - lobby: se carga poco a poco mientras corre el botón de 10 segundos
const LOBBY_STEPS = [
  feat('Preparando tu perfil…', profile), feat('Activando el chat…', fixChat), feat('Decorando el lobby…', lobbyFx),
  feat('Clima dinámico…', (g) => initWeather(g)), feat('Panel de animaciones…', initAnimations), feat('Funciones extra…', initFeatures),
  feat('Economía…', (g) => initEconomy(g)), feat('Lobby y mapas…', (g) => initLobbyFF(g)), feat('Efectos del lobby…', (g) => initLobbyFx(g)),
  feat('Mapa de la sala…', (g) => initRoomMap(g)), feat('Seguimiento de logros…', (g) => initAchTrack(g)),
  { label: 'Cargando imágenes del lobby…', run: preloadAssets(IMGS) }
];

// FASE 3 - partida: se ejecuta una sola vez, dentro de la pantalla de carga de la partida y solo para el mapa elegido
const MATCH_STEPS = [
  { label: 'Cargando modelos 3D (uno por uno)…', run: preloadAssets(MODELS) },
  feat('Ordenando el HUD…', hudLayout), feat('Afinando el realismo…', realism),
  feat('Construyendo el garaje…', (g) => { const r = garage(g); baseXZ = r; }), feat('Reforzando la base…', baseDefense), feat('Activando colisiones…', collisions), feat('Calmando a los infectados…', calmZombies),
  feat('Activando utilidades…', (g) => hudExtras(g, baseXZ || { cx: 16.5, cz: 30 })),
  feat('Efectos de ambiente…', (g) => { ambientFx(g); gunSmoke(g); }), feat('Realismo del mundo…', (g) => new WorldRealism(g)),
  feat('Salud y munición…', (g) => initVitals(g)), feat('Contador de eliminados…', () => initKillCounter()), feat('Indicador de daño…', (g) => initDamageIndicator(g)),
  feat('Lista de jugadores…', (g) => initPlayersList(g)), feat('Sonidos de recarga…', (g) => initGunSfx(g)), feat('Sonidos de disparo…', (g) => initShotSfx(g)), feat('Sonido por arma…', (g) => initWeaponSfx(g)), feat('Vibración de disparo y daño…', (g) => initHaptics(g)), feat('Registro de partidas…', (g) => initMatchLog(g)),
  feat('Música de tensión…', (g) => initTensionMusic(g)), feat('Audio del clima…', (g) => initWeatherAudio(g)), feat('Zombis y clima…', (g) => initWeatherZombies(g)),
  feat('Pisadas mojadas…', (g) => initWetFootsteps(g)), feat('Sonido al caminar y correr…', (g) => initMovementSfx(g)), feat('Oído de los zombis…', (g) => initSoundStealth(g)), feat('Distracciones…', (g) => initDistractions(g)), feat('Habilidad de sigilo…', (g) => initStealth(g))
];

async function runPhase(steps, onProgress, gap) {
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    onProgress(i / steps.length, s.label);
    try { await s.run((f) => onProgress((i + f) / steps.length, s.label)); } catch (e) { console.warn('paso', s.label, e); }
    await nextFrame(); await pause(gap);
  }
  onProgress(1, 'Listo');
}

let matchReady = null;
window.__dhMatchInit = (onProgress) => {
  if (!matchReady) matchReady = runPhase(MATCH_STEPS, onProgress || (() => {}), 70);
  return matchReady;
};

let lobbyStepsPromise = null;
function runLobbySteps(onStep) {
  if (!lobbyStepsPromise) {
    lobbyStepsPromise = (async () => {
      for (const s of LOBBY_STEPS.slice(0, -1)) {
        if (onStep) onStep(s.label);
        try { await s.run(() => {}); } catch (e) { console.warn('paso', s.label, e); }
        await nextFrame();
      }
      try { await LOBBY_STEPS[LOBBY_STEPS.length - 1].run(() => {}); } catch (e) { /* precarga opcional */ }
    })();
  }
  return lobbyStepsPromise;
}

window.__dhLobbyPrep = (go) => {
  let prepSeen = false;
  try { prepSeen = sessionStorage.getItem('dh.lobbyPrepDone') === '1'; } catch (e) { /* sin almacenamiento */ }
  if (window.__dhPrepDone || prepSeen || !G) {
    window.__dhPrepDone = true;
    runLobbySteps().then(go, go);
    return;
  }
  // v249 solo pruebas: sin overlay PREPARANDO TU LOBBY (esperaba pasos pesados
  // hasta ~86 s en GPU software); los pasos corren en segundo plano.
  if (location.hostname.indexOf('dead-horizon-web-test') === 0) {
    window.__dhPrepDone = true;
    try { sessionStorage.setItem('dh.lobbyPrepDone', '1'); } catch (e) { /* sin almacenamiento */ }
    runLobbySteps().catch(() => {});
    go();
    return;
  }
  try { sessionStorage.setItem('dh.lobbyPrepDone', '1'); } catch (e) { /* sin almacenamiento */ }
  window.__dhPrepDone = true;
  const DUR = 10000;
  const el = document.createElement('div'); el.id = 'dh-prep';
  el.innerHTML = '<div class="dh-prep-card"><h2>PREPARANDO TU LOBBY</h2><p id="dh-prep-step">Iniciando…</p>'
    + '<button id="dh-prep-btn" type="button" disabled><i id="dh-prep-fill"></i><span id="dh-prep-txt">CARGANDO LOBBY… 10 s</span></button>'
    + '<small>Se carga poco a poco para que el teléfono no se trabe.</small></div>';
  document.body.appendChild(el);
  const fill = el.querySelector('#dh-prep-fill'), txt = el.querySelector('#dh-prep-txt'), stepEl = el.querySelector('#dh-prep-step'), btn = el.querySelector('#dh-prep-btn');
  const t0 = performance.now(); let stepsDone = false, entered = false, timerDone = false;
  const isTestHost = location.hostname.indexOf('dead-horizon-web-test') === 0;
  const enter = () => { if (entered) return; entered = true; el.classList.add('off'); setTimeout(() => el.remove(), 400); go(); };
  btn.addEventListener('click', enter);
  const tick = () => {
    const el_ = performance.now() - t0, p = Math.min(1, el_ / DUR);
    fill.style.width = (p * 100).toFixed(1) + '%';
    if (p < 1) { if (isTestHost && stepsDone) stepEl.textContent = 'Terminando de preparar…'; txt.textContent = 'CARGANDO LOBBY… ' + Math.round(p * 100) + '% · ' + Math.max(1, Math.ceil((DUR - el_) / 1000)) + ' s'; requestAnimationFrame(tick); return; }
    timerDone = true; if (stepsDone) stepEl.textContent = 'Lobby listo';
    if (!stepsDone) { txt.textContent = 'TERMINANDO…'; requestAnimationFrame(tick); return; }
    txt.textContent = 'ENTRAR AL LOBBY'; btn.disabled = false; btn.classList.add('ready'); setTimeout(enter, 600);
  };
  requestAnimationFrame(tick);
  runLobbySteps((label) => { stepEl.textContent = label; }).then(() => {
    stepsDone = true;
    stepEl.textContent = (isTestHost && !timerDone) ? 'Terminando de preparar…' : 'Lobby listo';
  });
};

// Tarjetas de modo estilo FF: guardan el modo y arrancan
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('.ff-mode');
  if (!b) return;
  document.querySelectorAll('.ff-mode').forEach((x) => x.classList.toggle('sel', x === b));
  const mode = b.dataset.ffmode;
  if (mode === 'multi') {
    const mp = document.querySelector('.btn-mode-select[data-mode="multiplayer"]');
    if (mp) mp.click();
    return;
  }
  try { localStorage.setItem('dh.mode', mode); } catch (err) {}
  const solo = document.querySelector('.btn-mode-select[data-mode="solo"]');
  if (solo) solo.click();
  const play = document.getElementById('btn-play');
  if (play) play.click();
});


async function claimRewardServer(payload) {
  const token = localStorage.getItem('deadHorizon.authToken') || '';
  const r = await fetch(getApiBase() + '/api/rewards/claim', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(payload) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'No se pudo reclamar.');
  try { const w = JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1') || '{}'); w.coins = d.coins; localStorage.setItem('cloneXit.rewardWallet.v1', JSON.stringify(w)); } catch (e) {}
  return d;
}

// Recompensa diaria de 7 dias estilo FF (se reinicia una vez por semana, sin duplicados)
(function ffDaily() {
  const REWARDS = [50, 80, 100, 120, 150, 200, 300];
  const today = () => new Date().toISOString().slice(0, 10);
  const weekKey = () => {
    const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + '-W' + Math.ceil((((t - y0) / 86400000) + 1) / 7);
  };
  let st = { day: 0, last: '', week: '', claimed: [] };
  try { st = Object.assign(st, JSON.parse(localStorage.getItem('dh.daily7') || 'null') || {}); } catch (e) {}
  if (!Array.isArray(st.claimed)) st.claimed = [];
  const wk = weekKey();
  if (st.week !== wk) { st = { day: 0, last: '', week: wk, claimed: [] }; }
  try { if (sessionStorage.getItem('dh.daily7.seen') === today()) return; } catch (e) {}
  if (st.last === today() || document.getElementById('ff-daily')) return;
  const show = () => {
    if (document.getElementById('ff-daily')) return;
    const day = st.day % 7;
    const done = st.claimed.includes(day);
    const el = document.createElement('div');
    el.id = 'ff-daily';
    el.innerHTML = `<div class="box"><button type="button" class="ff-daily-close" aria-label="Cerrar recompensa diaria">✕</button><h2>RECOMPENSA DIARIA</h2><small>Se reinicia cada semana · no se puede reclamar dos veces</small>
      <div class="days">${REWARDS.map((r, i) => `<div class="day ${(i < day || st.claimed.includes(i)) ? 'done' : i === day ? 'today' : ''}"><b>●</b>Día ${i + 1}<br>${r}</div>`).join('')}</div>
      <p class="ff-daily-msg" hidden></p>
      <div class="ff-daily-actions"><button type="button" class="ff-daily-claim" ${done ? 'disabled' : ''}>${done ? 'YA RECLAMADO' : 'RECLAMAR'}</button><button type="button" class="ff-daily-later">CERRAR</button></div></div>`;
    document.body.appendChild(el);
    const closeDaily = () => { try { sessionStorage.setItem('dh.daily7.seen', today()); } catch (e) {} el.remove(); };
    el.querySelector('.ff-daily-close').onclick = closeDaily;
    el.querySelector('.ff-daily-later').onclick = closeDaily;
    el.addEventListener('click', (ev) => { if (ev.target === el) closeDaily(); });
    const btn = el.querySelector('.ff-daily-claim');
    const msg = el.querySelector('.ff-daily-msg');
    if (done) { btn.disabled = true; }
    btn.onclick = async () => {
      if (st.claimed.includes(day)) { btn.textContent = 'YA RECLAMADO'; btn.disabled = true; return; }
      btn.disabled = true;
      let added = REWARDS[day];
      try {
        const d = await claimRewardServer({ type: 'daily7', day });
        added = d.added;
        st.claimed.push(day);
        st.day = Math.max(st.day, day + 1);
        st.last = today();
        localStorage.setItem('dh.daily7', JSON.stringify(st));
      } catch (e) {
        const m = String((e && e.message) || '');
        if (/ya|reclamad|duplicad/i.test(m)) {
          if (!st.claimed.includes(day)) st.claimed.push(day);
          st.day = Math.max(st.day, day + 1); st.last = today();
          try { localStorage.setItem('dh.daily7', JSON.stringify(st)); } catch (err) {}
          btn.textContent = 'YA RECLAMADO'; btn.disabled = true;
          msg.textContent = 'Esta recompensa ya estaba reclamada. Puedes cerrar.';
        } else {
          btn.disabled = false; btn.textContent = 'REINTENTAR';
          msg.textContent = 'No se pudo reclamar. Reintenta o cierra y vuelve luego.';
        }
        msg.hidden = false;
        return;
      }
      el.querySelector('.box').innerHTML = `<button type="button" class="ff-daily-close" aria-label="Cerrar recompensa diaria">✕</button><h2>★ FELICIDADES</h2><p>Ganaste <b>● ${added} monedas</b></p><button type="button" class="ff-daily-ok">OK</button>`;
      el.querySelector('.ff-daily-close').onclick = closeDaily;
      el.querySelector('.ff-daily-ok').onclick = closeDaily;
    };
  };
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (menu && menu.classList.contains('active')) { clearInterval(iv); setTimeout(show, 900); }
  }, 700);
  setTimeout(() => clearInterval(iv), 120000);
})();

// Pase de temporada visual estilo FF en el lobby
(function ffPass() {
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (!menu || !menu.classList.contains('active') || document.getElementById('ff-pass')) return;
    clearInterval(iv);
    let xp = 0;
    try { xp = Number(JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1') || '{}').bonusXp || 0); } catch (e) {}
    const lvl = Math.min(100, Math.floor(xp / 200) + 1);
    const el = document.createElement('div');
    el.id = 'ff-pass';
    el.style.cssText = 'position:absolute;left:12px;bottom:86px;z-index:6;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#fff;padding:8px 12px;border-radius:4px;font-weight:800;font-size:13px';
    el.innerHTML = `★ PASE DE TEMPORADA<br><span style="color:#c7ff3d">Nivel ${lvl}/100</span><div style="height:6px;background:rgba(255,255,255,.2);margin-top:5px"><div style="height:100%;width:${lvl * 2}%;background:#c7ff3d"></div></div>`;
    menu.appendChild(el);
  }, 800);
  setTimeout(() => clearInterval(iv), 120000);
})();

// Monedas visibles arriba en el lobby, estilo FF
(function ffCoins() {
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (!menu || !menu.classList.contains('active')) return;
    let coins = 0;
    try { coins = Number(JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1') || '{}').coins || 0); } catch (e) {}
    // v242 pruebas: saldo real del servidor (10M), no la cartera local en 0.
    if (window.__DH_TEST_NO_MAPS_MODES) {
      if (window.__dhServerCoins != null) coins = window.__dhServerCoins;
      const needCoins = window.__dhServerCoins == null || window.__dhServerGold == null;
      if (!window.__dhCoinsFetch || Date.now() - window.__dhCoinsFetch > (needCoins ? 3000 : 15000)) {
        const tok0 = localStorage.getItem('deadHorizon.authToken') || localStorage.getItem('dh.token'); const tok = tok0 === 'test-local' ? null : tok0;
        if (tok) {
          window.__dhCoinsFetch = Date.now();
          const pick = (d, k) => { const v = d && (d[k] ?? d.state?.[k] ?? d.user?.[k] ?? d.wallet?.[k]); return Number.isFinite(Number(v)) && v != null ? Number(v) : null; };
          fetch('https://zombi-servidor.onrender.com/api/shop/state', { cache: 'no-store', headers: { Authorization: 'Bearer ' + tok } })
            .then((r) => r.ok ? r.json() : null).then((d) => { const v = pick(d, 'coins'); if (v != null) window.__dhServerCoins = v; }).catch(() => {}); // v249: oro solo de /api/mail
          fetch('https://zombi-servidor.onrender.com/api/mail', { cache: 'no-store', headers: { Authorization: 'Bearer ' + tok } })
            .then((r) => r.ok ? r.json() : null).then((d) => { const g = pick(d, 'gold'); if (g != null) window.__dhServerGold = g; }).catch(() => {}); // v249: monedas solo de /api/shop/state
        }
      }
    }
    let el = document.getElementById('ff-coins');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ff-coins';
      el.style.cssText = 'position:absolute;top:10px;right:12px;z-index:7;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#c7ff3d;padding:6px 14px;border-radius:20px;font-weight:900';
      menu.appendChild(el);
    }
    el.textContent = window.__DH_TEST_NO_MAPS_MODES ? `● ${window.__dhServerCoins == null ? '…' : coins.toLocaleString('es-MX')} · ★ ${window.__dhServerGold == null ? '…' : window.__dhServerGold.toLocaleString('es-MX')}` : `● ${coins}`;
  }, 1500);
})();

// Centro DH: Historial, Eventos y Notificaciones con datos reales
(function dhHub() {
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (!menu || !menu.classList.contains('active') || document.getElementById('dh-hub-btn')) return;
    clearInterval(iv);
    const btn = document.createElement('button');
    btn.id = 'dh-hub-btn'; btn.type = 'button'; btn.textContent = '✉ Centro';
    btn.style.cssText = 'position:absolute;top:52px;right:12px;z-index:8;box-sizing:border-box;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#fff;padding:6px 14px;border-radius:20px;font-weight:900;cursor:pointer';
    menu.appendChild(btn);
    btn.onclick = () => {
      document.getElementById('dh-hub')?.remove();
      const el = document.createElement('div');
      el.id = 'dh-hub';
      el.style.cssText = 'position:fixed;inset:0;z-index:85;background:linear-gradient(180deg,#1a2440,#0d1428);color:#fff;padding:18px;overflow:auto';
      let log = [];
      try { log = JSON.parse(localStorage.getItem('cloneXit.matchLog.v1') || '[]'); } catch (e) {}
      const rows = log.slice(-30).reverse().map((e) => {
        const fecha = e.endedAt || e.updatedAt ? new Date(e.endedAt || e.updatedAt).toLocaleString('es-MX') : '—';
        return `<div style="border:1px solid rgba(245,185,33,.35);border-radius:4px;padding:10px;margin:8px 0;background:rgba(13,20,40,.8)"><b>${e.status || 'partida'}</b> · ${fecha}<br><small>⏱ ${Math.round((e.time || 0) / 60)} min · ▲ ${e.kills || 0} eliminados · ▣ Día ${e.days || 1} · ● ${e.rpDelta > 0 ? '+' : ''}${e.rpDelta || 0} PR</small></div>`;
      }).join('') || '<p>Aún no tienes partidas registradas. ¡Juega tu primera!</p>';
      el.innerHTML = `<button id="dh-hub-x" style="background:#c7ff3d;border:0;font-weight:900;padding:8px 16px;border-radius:4px;cursor:pointer">← VOLVER</button>
        <h2 style="color:#c7ff3d;letter-spacing:2px">CENTRO DEAD HORIZON</h2>
        <h3 style="color:#c7ff3d">● HISTORIAL DE PARTIDAS</h3>${rows}
        <h3 style="color:#c7ff3d">★ EVENTOS ACTIVOS</h3>
        <div style="border:1px solid rgba(245,185,33,.35);border-radius:4px;padding:10px;margin:8px 0;background:rgba(13,20,40,.8)"><b>● Recompensa diaria de 7 días</b><br><small>Entra cada día al lobby y reclama tus monedas.</small></div>
        <div style="border:1px solid rgba(245,185,33,.35);border-radius:4px;padding:10px;margin:8px 0;background:rgba(13,20,40,.8)"><b>▣ Misiones diarias</b><br><small>Completa las misiones del día desde el botón Diarias.</small></div>
        <div style="border:1px solid rgba(245,185,33,.35);border-radius:4px;padding:10px;margin:8px 0;background:rgba(13,20,40,.8)"><b>★ Desafío semanal</b><br><small>Modificador rotativo en la selección de modos.</small></div>
        <h3 style="color:#c7ff3d">● NOTIFICACIONES</h3><div id="dh-hub-mail"><p>Cargando correo…</p></div>`;
      document.body.appendChild(el);
      el.querySelector('#dh-hub-x').onclick = () => el.remove();
      fetch('https://zombi-servidor.onrender.com/api/mail', { credentials: 'include' })
        .then((r) => r.ok ? r.json() : null)
        .then((d) => {
          const box = el.querySelector('#dh-hub-mail'); if (!box) return;
          const items = (d && (d.mail || d.items)) || [];
          box.innerHTML = items.length ? items.map((m) => `<div style="border:1px solid rgba(255,255,255,.2);border-radius:4px;padding:10px;margin:8px 0"><b>${m.subject || 'Correo'}</b><br><small>${m.claimed ? 'Reclamado' : 'Sin reclamar'}${m.gold ? ' · ● ' + m.gold : ''}</small></div>`).join('')
            : '<p>Sin notificaciones nuevas.</p>';
        })
        .catch(() => { const box = el.querySelector('#dh-hub-mail'); if (box) box.innerHTML = '<p>Sin conexión con el servidor de correo.</p>'; });
    };
  }, 800);
  setTimeout(() => clearInterval(iv), 120000);
})();

// Escuadron: acceso directo a sala cooperativa (hasta 8) desde el lobby
(function dhSquad() {
  if (window.__DH_TEST_NO_MAPS_MODES) return; // v242: un solo SALA en pruebas
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (!menu || !menu.classList.contains('active') || document.getElementById('dh-squad-btn')) return;
    clearInterval(iv);
    const btn = document.createElement('button');
    btn.id = 'dh-squad-btn'; btn.type = 'button'; btn.textContent = '⚔ Sala coop';
    btn.style.cssText = 'position:absolute;top:92px;right:12px;z-index:7;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#fff;padding:6px 14px;border-radius:20px;font-weight:900;cursor:pointer';
    menu.appendChild(btn);
    btn.onclick = () => { const sala = document.getElementById('btn-lobby'); if (sala) sala.click(); };
  }, 800);
  setTimeout(() => clearInterval(iv), 120000);
})();

// Selector Solo / Duo / Escuadron en el lobby
(function dhTeamSize() {
  if (window.__DH_TEST_NO_MAPS_MODES) return;
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (!menu || !menu.classList.contains('active') || document.getElementById('dh-team')) return;
    clearInterval(iv);
    const wrap = document.createElement('div');
    wrap.id = 'dh-team';
    wrap.style.cssText = 'position:absolute;right:12px;bottom:150px;z-index:7;display:flex;flex-direction:column;gap:6px';
    wrap.innerHTML = ['SOLO', 'DÚO', 'ESCUADRÓN'].map((t, i) =>
      `<button type="button" data-team="${i}" style="background:${i === 0 ? '#f5b921' : 'rgba(13,20,40,.92)'};color:${i === 0 ? '#1a1200' : '#fff'};border:1px solid #2b4a3f;font-weight:900;padding:8px 18px;border-radius:4px;cursor:pointer;text-align:left">${t}</button>`).join('');
    menu.appendChild(wrap);
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-team]'); if (!b) return;
      wrap.querySelectorAll('button').forEach((x) => { x.style.background = 'rgba(13,20,40,.92)'; x.style.color = '#fff'; });
      b.style.background = '#f5b921'; b.style.color = '#1a1200';
      try { localStorage.setItem('dh.teamSize', b.dataset.team); } catch (err) {}
      if (b.dataset.team !== '0') { const sala = document.getElementById('btn-lobby'); if (sala) sala.click(); }
    });
  }, 800);
  setTimeout(() => clearInterval(iv), 120000);
})();

// Moneda unica: migra el saldo del telefono a la cuenta una sola vez
(function dhCoinsUnify() {
  setTimeout(async () => {
    try {
      const tok = localStorage.getItem('deadHorizon.authToken');
      if (!tok || localStorage.getItem('dh.coinsMigrated')) return;
      const w = JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1') || '{}');
      const amount = Math.max(0, Math.floor(Number(w.coins) || 0));
      const r = await fetch('https://zombi-servidor.onrender.com/api/coins/migrate', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ amount }),
      });
      if (r.ok) {
        const d = await r.json();
        localStorage.setItem('dh.coinsMigrated', '1');
        if (w && typeof w === 'object') { w.coins = d.coins; localStorage.setItem('cloneXit.rewardWallet.v1', JSON.stringify(w)); }
      }
    } catch (e) {}
  }, 4000);
})();

// Vineta cinematografica durante la partida
(function dhVignette() {
  const iv = setInterval(() => {
    if (document.getElementById('dh-vignette')) { clearInterval(iv); return; }
    const v = document.createElement('div'); v.id = 'dh-vignette';
    document.body.appendChild(v); clearInterval(iv);
  }, 1000);
  setTimeout(() => clearInterval(iv), 60000);
})();

// Extras FF: ruleta diaria, mascota, canjear codigo, eventos del servidor
(function dhExtras() {
  if (!document.getElementById('dh-fx-style')) {
    const st = document.createElement('style'); st.id = 'dh-fx-style';
    st.textContent = `
    .dhx-overlay{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;
      background:radial-gradient(circle at 50% 30%,rgba(20,30,20,.7),rgba(0,0,0,.82));backdrop-filter:blur(3px);animation:dhx-fade .25s ease}
    @keyframes dhx-fade{from{opacity:0}to{opacity:1}}
    .dhx-card{width:min(94vw,480px);max-height:90dvh;overflow-y:auto;padding:22px 20px 26px;border-radius:18px;
      background:linear-gradient(180deg,#141d16,#080c0a);border:1px solid rgba(226,182,90,.32);
      box-shadow:0 30px 90px rgba(0,0,0,.75),inset 0 1px rgba(255,255,255,.06);color:#e8ecdf;position:relative;
      animation:dhx-pop .3s cubic-bezier(.2,1.3,.4,1)}
    @keyframes dhx-pop{from{transform:scale(.92);opacity:0}to{transform:scale(1);opacity:1}}
    .dhx-x{position:absolute;top:12px;right:12px;width:34px;height:34px;border-radius:50%;border:0;
      background:rgba(255,255,255,.1);color:#dfe3d6;font-size:18px;font-weight:900;cursor:pointer;line-height:1;transition:.15s}
    .dhx-x:hover{background:rgba(255,90,90,.4)}
    .dhx-title{font-size:20px;letter-spacing:2px;text-align:center;color:#f3e4b8;margin:6px 0 2px;font-weight:900}
    .dhx-sub{text-align:center;color:#8a9683;font-size:11px;letter-spacing:1px;margin-bottom:14px}
    .dhx-wheel-wrap{position:relative;width:244px;height:252px;margin:6px auto 10px}
    .dhx-wheel{width:232px;height:232px;border-radius:50%;margin:0 auto;position:relative;
      border:6px solid #d9ad54;box-shadow:0 0 0 5px #0d140f,0 0 0 7px rgba(226,182,90,.4),
      0 20px 46px rgba(0,0,0,.6),inset 0 0 30px rgba(0,0,0,.45);transition:transform 4.2s cubic-bezier(.12,.86,.15,1)}
    .dhx-wheel.idle{animation:dhx-shim 3s ease-in-out infinite}
    @keyframes dhx-shim{0%,100%{box-shadow:0 0 0 5px #0d140f,0 0 0 7px rgba(226,182,90,.4),0 20px 46px rgba(0,0,0,.6),inset 0 0 30px rgba(0,0,0,.45)}
      50%{box-shadow:0 0 0 5px #0d140f,0 0 0 7px rgba(226,182,90,.75),0 20px 55px rgba(226,182,90,.25),inset 0 0 30px rgba(0,0,0,.45)}}
    .dhx-wheel:after{content:"";position:absolute;inset:0;border-radius:50%;
      background:repeating-conic-gradient(from 0deg,rgba(0,0,0,.35) 0 1deg,transparent 1deg var(--seg,36deg));
      -webkit-mask:radial-gradient(circle,transparent 62%,#000 63%);mask:radial-gradient(circle,transparent 62%,#000 63%)}
    .dhx-pointer{position:absolute;top:-16px;left:50%;transform:translateX(-50%);width:0;height:0;
      border-left:13px solid transparent;border-right:13px solid transparent;border-top:22px solid #ffd453;
      filter:drop-shadow(0 3px 4px rgba(0,0,0,.6));z-index:3}
    .dhx-hub{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:64px;height:64px;border-radius:50%;
      background:radial-gradient(circle,#1c2a1d,#0a110b);border:3px solid #d9ad54;display:flex;align-items:center;
      justify-content:center;font-size:11px;font-weight:900;letter-spacing:1px;color:#f3e4b8;z-index:3}
    .dhx-legend{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin:12px 0}
    .dhx-prize{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:11px;color:#c5ccbd;
      background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);border-radius:8px;padding:6px 9px}
    .dhx-prize .nm{display:flex;align-items:center;gap:7px}
    .dhx-prize i{width:9px;height:9px;border-radius:2px;flex:none}
    .dhx-prize b{color:#ffd453;font-size:11px}
    .dhx-primary{display:block;width:100%;margin:8px 0;background:linear-gradient(180deg,#dcf47a,#8eb42d);
      color:#101a0a;border:0;border-radius:11px;padding:15px;font-weight:900;font-size:16px;letter-spacing:1px;
      cursor:pointer;box-shadow:0 10px 26px rgba(0,0,0,.45),inset 0 1px rgba(255,255,255,.4);transition:.15s}
    .dhx-primary:not(:disabled){animation:dhx-pulse 1.8s ease-in-out infinite}
    @keyframes dhx-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.025)}}
    .dhx-primary:active{transform:scale(.97)}
    .dhx-primary:disabled{filter:grayscale(.6);opacity:.6;cursor:default;animation:none}
    .dhx-msg{text-align:center;min-height:22px;color:#f0dfae;font-weight:700;font-size:13px;margin-top:4px}
    .dhx-msg.win{animation:dhx-win .6s cubic-bezier(.2,1.5,.4,1);color:#c7ff3d;font-size:15px}
    @keyframes dhx-win{0%{transform:scale(.5);opacity:0}60%{transform:scale(1.2)}100%{transform:scale(1)}}
    .dhx-sec{font-size:12px;letter-spacing:2px;color:#d9ad54;margin:18px 0 8px;border-bottom:1px solid rgba(226,182,90,.2);padding-bottom:5px}
    .dhx-row{display:flex;gap:8px;align-items:center}
    .dhx-input{flex:1;padding:12px;border-radius:8px;border:1px solid #2b4a3f;background:#0d1428;color:#fff;text-align:center;letter-spacing:2px}
    .dhx-mini{background:rgba(255,255,255,.1);color:#fff;border:1px solid #2b4a3f;font-weight:900;padding:12px 16px;border-radius:8px;cursor:pointer;transition:.15s}
    .dhx-mini:hover{background:rgba(255,255,255,.2)}
    .dhx-pet{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:10px 12px;
      display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#c5ccbd}
    .dhx-confetti{position:fixed;pointer-events:none;width:9px;height:9px;z-index:9999;border-radius:1px;animation:dhx-fly 1.3s ease-out forwards}
    @keyframes dhx-fly{0%{transform:translate(0,0) rotate(0);opacity:1}100%{transform:translate(var(--dx),var(--dy)) rotate(540deg);opacity:0}}
    /* ---- PASE ---- */
    .dhp-head{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:10px}
    .dhp-lvl{font-size:34px;font-weight:900;color:#f3e4b8;line-height:.9}
    .dhp-lvl small{font-size:12px;color:#8a9683;font-weight:700}
    .dhp-badge{background:linear-gradient(135deg,#8a6a2e,#3a2c12);border:1px solid rgba(226,182,90,.5);
      border-radius:8px;padding:5px 10px;font-size:10px;letter-spacing:2px;color:#f3e4b8;font-weight:900}
    .dhp-bar{height:14px;border-radius:8px;background:#0b120c;border:1px solid rgba(255,255,255,.1);overflow:hidden;margin:8px 0 4px}
    .dhp-fill{height:100%;background:linear-gradient(90deg,#8eb42d,#dcf47a);box-shadow:0 0 12px rgba(200,230,120,.5);transition:width .6s}
    .dhp-xp{font-size:10px;color:#9aa392;text-align:right;letter-spacing:1px}
    .dhp-note{font-size:10px;color:#8a9683;letter-spacing:.5px;margin:4px 0 2px;line-height:1.5}
    .dhp-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
    .dhp-tier{border:1px solid rgba(226,182,90,.3);border-radius:11px;padding:10px;background:rgba(13,20,40,.85);position:relative;overflow:hidden;transition:.15s}
    .dhp-tier.locked{opacity:.5;filter:grayscale(.5)}
    .dhp-tier.ready{border-color:#c7ff3d;box-shadow:0 0 14px rgba(199,255,61,.22);animation:dhx-pulse 1.8s ease-in-out infinite}
    .dhp-tier.claimed{border-color:rgba(140,200,120,.5);background:rgba(20,40,20,.7)}
    .dhp-tier.epic{border-color:rgba(199,125,255,.55);background:linear-gradient(160deg,rgba(60,30,80,.8),rgba(20,10,30,.9))}
    .dhp-tier b{display:block;font-size:11px;letter-spacing:1px;color:#e8ecdf}
    .dhp-tier .rw{font-size:12px;font-weight:900;color:#ffd453;line-height:1.3;margin-top:2px}
    .dhp-tier button{width:100%;margin-top:7px;border:0;border-radius:7px;padding:7px;font-weight:900;font-size:10px;cursor:pointer;
      background:linear-gradient(180deg,#dcf47a,#8eb42d);color:#101a0a;letter-spacing:1px}
    .dhp-tier button:disabled{background:rgba(255,255,255,.1);color:#8a9683;cursor:default}
    .dhp-emotes{font-size:26px;text-align:center;letter-spacing:12px;color:#f3e4b8;margin:6px 0}
    .dhp-final{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .dhp-final .dhp-tier{background:linear-gradient(160deg,rgba(90,60,20,.6),rgba(20,14,6,.9))}
    `;
    document.head.appendChild(st);
  }
  function confetti(x, y) {
    const colors = ['#c7ff3d', '#ffd453', '#3dd6ff', '#ff5d7a', '#c77dff'];
    for (let i = 0; i < 26; i++) {
      const c = document.createElement('div'); c.className = 'dhx-confetti';
      c.style.left = x + 'px'; c.style.top = y + 'px';
      c.style.background = colors[i % colors.length];
      const dx = (Math.random() - 0.5) * 320, dy = (Math.random() * -260) - 40;
      c.style.setProperty('--dx', dx + 'px'); c.style.setProperty('--dy', dy + 'px');
      document.body.appendChild(c); setTimeout(() => c.remove(), 1400);
    }
  }
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (!menu || !menu.classList.contains('active') || document.getElementById('dh-extras-btn')) return;
    clearInterval(iv);
    const btn = document.createElement('button');
    btn.id = 'dh-extras-btn'; btn.type = 'button'; btn.textContent = '◎ Ruleta';
    btn.style.cssText = 'position:absolute;top:96px;right:12px;z-index:8;box-sizing:border-box;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#fff;padding:6px 14px;border-radius:20px;font-weight:900;cursor:pointer';
    menu.appendChild(btn);
    // premios con probabilidad real (%)
    const PRIZES = [
      { t: '20 monedas', c: '#8ee63a', p: 17, amount: 20 },
      { t: '50 monedas', c: '#ffd453', p: 17, amount: 50 },
      { t: '80 monedas', c: '#3dd6ff', p: 17, amount: 80 },
      { t: '100 monedas', c: '#ff8a3d', p: 17, amount: 100 },
      { t: '150 monedas', c: '#c77dff', p: 16, amount: 150 },
      { t: '200 monedas', c: '#ff5d7a', p: 16, amount: 200 }
    ];
    const seg = 360 / PRIZES.length;
    const grad = (() => {
      let stops = [];
      PRIZES.forEach((p, i) => { stops.push(`${p.c} ${i*seg}deg ${(i+1)*seg}deg`); });
      return `conic-gradient(${stops.join(',')})`;
    })();
    const totalP = PRIZES.reduce((a, b) => a + b.p, 0);
    btn.onclick = () => {
      document.getElementById('dh-extras')?.remove();
      const el = document.createElement('div');
      el.id = 'dh-extras'; el.className = 'dhx-overlay';
      el.innerHTML = `<div class="dhx-card">
        <button class="dhx-x" id="dh-ex-x">✕</button>
        <div class="dhx-title">◎ RULETA DE LA SUERTE</div>
        <div class="dhx-sub">Un giro gratis al día. El premio lo da el servidor.</div><div style="text-align:center;margin:-6px 0 10px"><span style="display:inline-block;background:linear-gradient(135deg,#ff4d6d,#ffb03d);color:#1a0d08;font-weight:900;font-size:12px;letter-spacing:1px;padding:4px 12px;border-radius:20px">1 GIRO GRATIS AL DÍA</span></div>
        <div class="dhx-wheel-wrap">
          <div class="dhx-pointer"></div>
          <div class="dhx-wheel idle" id="dh-wheel" style="background:${grad};--seg:${seg}deg"></div>
          <div class="dhx-hub">GIRA</div>
        </div>
        <div class="dhx-legend">${PRIZES.map(p => `<div class="dhx-prize"><span class="nm"><i style="background:${p.c}"></i>${p.t}</span><b>${p.p}%</b></div>`).join('')}</div>
        <button class="dhx-primary" id="dh-spin">GIRAR</button>
        <p class="dhx-msg" id="dh-spin-msg"></p>
        <div class="dhx-sec">MASCOTA</div>
        <div class="dhx-pet"><span id="dh-pet"></span><button class="dhx-mini" id="dh-pet-btn">CAMBIAR</button></div>
        <div class="dhx-sec">CANJEAR CÓDIGO</div>
        <div class="dhx-row"><input class="dhx-input" id="dh-code" placeholder="CÓDIGO"><button class="dhx-mini" id="dh-code-btn">CANJEAR</button></div>
        <p class="dhx-msg" id="dh-code-msg"></p>
        <div class="dhx-sec">EVENTOS</div>
        <div id="dh-events"><p style="font-size:12px;color:#8a9683">Cargando…</p></div>
      </div>`;
      document.body.appendChild(el);
      el.querySelector('#dh-ex-x').onclick = () => el.remove();
      const pets = ['Perro callejero', 'Cuervo', 'Lobo', 'Búho'];
      let pet = Number(localStorage.getItem('dh.pet') || 0);
      const showPet = () => { el.querySelector('#dh-pet').textContent = pets[pet % pets.length] + ' te acompaña en el lobby.'; };
      showPet();
      el.querySelector('#dh-pet-btn').onclick = () => { pet++; localStorage.setItem('dh.pet', pet); showPet(); };
      const wheel = el.querySelector('#dh-wheel');
      const spinBtn = el.querySelector('#dh-spin');
      let spinning = false, rot = 0;
      let spins = 0;
      const todayKey = new Date().toISOString().slice(0, 10);
      try {
        const savedDate = localStorage.getItem('dh.wheelDate') || '';
        if (savedDate === todayKey) {
          spins = Number(localStorage.getItem('dh.wheelSpins') || 0) || 0;
        } else {
          spins = 0;
          localStorage.setItem('dh.wheelSpins', '0');
          localStorage.setItem('dh.wheelDate', todayKey);
        }
      } catch (e) { spins = 0; }
      const refreshCost = () => { spinBtn.innerHTML = spins >= 1 ? 'YA GIRASTE HOY' : 'GIRAR GRATIS'; spinBtn.disabled = spins >= 1; };
      refreshCost();
      const pickPrize = () => {
        let r = Math.random() * totalP;
        for (let i = 0; i < PRIZES.length; i++) { if (r < PRIZES[i].p) return i; r -= PRIZES[i].p; }
        return 0;
      };
      spinBtn.onclick = async () => {
        if (spinning || spins >= 1) return;
        spinning = true; spinBtn.disabled = true; wheel.classList.remove('idle');
        el.querySelector('#dh-spin-msg').textContent = '';
        el.querySelector('#dh-spin-msg').classList.remove('win');
        try {
          const d = await claimRewardServer({ type: 'wheel' });
          const idx = Math.max(0, PRIZES.findIndex((p) => p.amount === d.added));
          const center = idx * seg + seg / 2;
          rot += 360 * 6 + (360 - center) - (rot % 360);
          wheel.style.transform = 'rotate(' + rot + 'deg)';
          setTimeout(() => {
            const m = el.querySelector('#dh-spin-msg');
            m.innerHTML = '¡Ganaste <b style="color:#ffd453">' + d.added + ' monedas</b>!';
            m.classList.add('win');
            confetti(innerWidth / 2, innerHeight / 2);
            spins = 1;
            try { localStorage.setItem('dh.wheelSpins', '1'); localStorage.setItem('dh.wheelDate', todayKey); } catch (e2) {}
            spinning = false; refreshCost();
          }, 4300);
        } catch (e) {
          const m = el.querySelector('#dh-spin-msg');
          m.textContent = e.message; spinning = false; spins = 1; refreshCost();
        }
      };
      el.querySelector('#dh-code-btn').onclick = async () => {
        const code = el.querySelector('#dh-code').value.trim().toUpperCase();
        try { const d = await claimRewardServer({ type: 'code', code }); el.querySelector('#dh-code-msg').textContent = '+' + d.added + ' monedas'; }
        catch (e) { el.querySelector('#dh-code-msg').textContent = e.message; }
      };
      fetch(getApiBase() + '/api/events').then((r) => r.json()).then((d) => {
        const box = el.querySelector('#dh-events'); if (!box) return;
        box.textContent = '';
        if ((d.events || []).length) {
          for (const e of d.events) {
            const p = document.createElement('p'); const b = document.createElement('b');
            b.textContent = e.title || ''; p.append(b, document.createTextNode(' ' + (e.desc || '')));
            p.style.cssText = 'font-size:12px;color:#c5ccbd;border-left:2px solid #d9ad54;padding-left:8px;margin:6px 0';
            box.appendChild(p);
          }
        } else { box.innerHTML = '<p style="font-size:12px;color:#8a9683">Sin eventos activos.</p>'; }
      }).catch(() => {});
    };
  }, 800);
  setTimeout(() => clearInterval(iv), 120000);
})();

// Pase de temporada: 10 niveles, recompensa del servidor (nivel x 50 monedas)
(function dhPass() {
  const COIN_CAP = 100000;
  function rewardFor(i) { return { type: 'coins', label: (i * 50) + ' monedas', amount: i * 50 }; }
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (!menu || !menu.classList.contains('active') || document.getElementById('dh-pass-btn')) return;
    clearInterval(iv);
    const btn = document.createElement('button');
    btn.id = 'dh-pass-btn'; btn.type = 'button'; btn.textContent = '★ Pase';
    btn.style.cssText = 'position:absolute;top:140px;right:12px;z-index:8;box-sizing:border-box;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#fff;padding:6px 14px;border-radius:20px;font-weight:900;cursor:pointer';
    menu.appendChild(btn);
    btn.onclick = () => {
      document.getElementById('dh-pass')?.remove();
      let xp = 0;
      try { xp = Number(JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1') || '{}').bonusXp || 0); } catch (e) {}
      const level = Math.min(10, Math.floor(xp / 200) + 1);
      const intoLevel = xp % 200;
      const pct = level >= 10 ? 100 : Math.min(100, Math.round(intoLevel / 200 * 100));
      const claimed = JSON.parse(localStorage.getItem('dh.passClaimed') || '[]');
      const el = document.createElement('div');
      el.id = 'dh-pass'; el.className = 'dhx-overlay';
      let tiers = '';
      for (let i = 1; i <= 10; i++) {
        const rw = rewardFor(i);
        const isClaimed = claimed.includes(i);
        const ready = level >= i && !isClaimed;
        const cls = isClaimed ? 'claimed' : ready ? 'ready' : 'locked';
        const state = isClaimed ? 'RECLAMADO' : ready ? 'RECLAMAR' : 'BLOQUEADO';
        tiers += `<div class="dhp-tier ${cls}"><b>NIVEL ${i}</b><div class="rw">${rw.label}</div>
          <button data-lv="${i}" ${(!ready) ? 'disabled' : ''}>${state}</button></div>`;
      }
      let finals = '';
      el.innerHTML = `<div class="dhx-card">
        <button class="dhx-x" id="dh-pass-x">✕</button>
        <div class="dhp-head">
          <div><div class="dhp-badge">TEMPORADA 1</div>
            <div class="dhp-lvl">${level}<small> / 10</small></div></div>
          <div style="text-align:right;font-size:11px;color:#9aa392">XP TOTAL<br><b style="color:#f3e4b8;font-size:15px">${xp}</b></div>
        </div>
        <div class="dhp-bar"><div class="dhp-fill" style="width:${pct}%"></div></div>
        <div class="dhp-xp">${level >= 10 ? 'NIVEL MÁXIMO ALCANZADO' : intoLevel + ' / 200 XP para el nivel ' + (level + 1)}</div>
        <div class="dhp-note">Recompensa por nivel: nivel x 50 monedas, pagadas por el servidor</div>
        <div class="dhx-sec">RECOMPENSAS 1 - 10</div>
        <div class="dhp-grid">${tiers}</div>
        
        <p style="font-size:11px;color:#8a9683;margin:6px 0 2px;line-height:1.5">Los niveles del pase suben con la XP que ganas en partidas y misiones. Las monedas de cada partida (máx. 250) y de cada misión (máx. 100) van a tu cartera.</p><div class="dhx-sec">EMOTES</div>
        <div class="dhp-emotes">★ ◎ ▲ ● ✚ ♪</div>
        <div class="dhx-sec">LABORATORIO</div>
        <p style="font-size:12px;color:#b7c3b4;line-height:1.5">Mejora tus armas jugando: cada nivel del pase entrega monedas para cofres y equipo. Cada nivel reclamado entrega sus monedas desde el servidor.</p>
      </div>`;
      document.body.appendChild(el);
      el.querySelector('#dh-pass-x').onclick = () => el.remove();
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-lv]'); if (!b || b.disabled) return;
        const lv = Number(b.dataset.lv); b.disabled = true; b.textContent = '...';
        try {
          await claimRewardServer({ type: 'pass', level: lv });
          claimed.push(lv); localStorage.setItem('dh.passClaimed', JSON.stringify(claimed));
          b.textContent = 'RECLAMADO'; b.closest('.dhp-tier').classList.remove('ready'); b.closest('.dhp-tier').classList.add('claimed');
          confetti(innerWidth / 2, innerHeight / 2);
        } catch (err) { b.textContent = err.message; b.disabled = false; }
      });
    };
  }, 800);
  setTimeout(() => clearInterval(iv), 120000);
})();

// Tienda: todas las armas por categoría, skins y mejoras (límite 100,000)
(function dhShop() {
  const CAP = 100000;
  const OWN_KEY = 'dh.shopOwned';
  const MAIL_KEY = 'dh.mailClaim';
  const WEAPONS = [{"id": "m1911", "n": "M1911", "cls": "Pistola"}, {"id": "glock_17", "n": "Glock 17", "cls": "Pistola"}, {"id": "glock_19x", "n": "Glock 19X", "cls": "Pistola"}, {"id": "beretta_92fs", "n": "Beretta 92FS", "cls": "Pistola"}, {"id": "sig_p226", "n": "SIG P226", "cls": "Pistola"}, {"id": "sig_p320", "n": "SIG P320", "cls": "Pistola"}, {"id": "colt_python__357", "n": "Colt Python .357", "cls": "Pistola"}, {"id": "desert_eagle__50_ae", "n": "Desert Eagle .50 AE", "cls": "Pistola"}, {"id": "fn_five_seven", "n": "FN Five-seveN", "cls": "Pistola"}, {"id": "hk_usp__45", "n": "HK USP .45", "cls": "Pistola"}, {"id": "walther_ppk", "n": "Walther PPK", "cls": "Pistola"}, {"id": "cz_75b", "n": "CZ 75B", "cls": "Pistola"}, {"id": "smith_and_wesson_mandp9", "n": "Smith & Wesson M&P9", "cls": "Pistola"}, {"id": "taurus_raging_bull__44", "n": "Taurus Raging Bull .44", "cls": "Pistola"}, {"id": "makarov_pm", "n": "Makarov PM", "cls": "Pistola"}, {"id": "tt_33_tokarev", "n": "TT-33 Tokarev", "cls": "Pistola"}, {"id": "browning_hi_power", "n": "Browning Hi-Power", "cls": "Pistola"}, {"id": "ruger_gp100", "n": "Ruger GP100", "cls": "Pistola"}, {"id": "hk_p30", "n": "HK P30", "cls": "Pistola"}, {"id": "glock_18c_auto", "n": "Glock 18C Auto", "cls": "Pistola"}, {"id": "beretta_m9a3", "n": "Beretta M9A3", "cls": "Pistola"}, {"id": "chiappa_rhino_60ds", "n": "Chiappa Rhino 60DS", "cls": "Pistola"}, {"id": "fn_509_tactical", "n": "FN 509 Tactical", "cls": "Pistola"}, {"id": "springfield_xd_m", "n": "Springfield XD-M", "cls": "Pistola"}, {"id": "kel_tec_pmr_30", "n": "Kel-Tec PMR-30", "cls": "Pistola"}, {"id": "mp5a3", "n": "MP5A3", "cls": "Subfusil"}, {"id": "mp7a1", "n": "MP7A1", "cls": "Subfusil"}, {"id": "p90", "n": "P90", "cls": "Subfusil"}, {"id": "kriss_vector__45", "n": "KRISS Vector .45", "cls": "Subfusil"}, {"id": "ump_45", "n": "UMP-45", "cls": "Subfusil"}, {"id": "mac_10", "n": "MAC-10", "cls": "Subfusil"}, {"id": "uzi_9mm", "n": "Uzi 9mm", "cls": "Subfusil"}, {"id": "cz_scorpion_evo_3", "n": "CZ Scorpion Evo 3", "cls": "Subfusil"}, {"id": "sig_mpx", "n": "SIG MPX", "cls": "Subfusil"}, {"id": "pp_19_vityaz", "n": "PP-19 Vityaz", "cls": "Subfusil"}, {"id": "ppsh_41", "n": "PPSh-41", "cls": "Subfusil"}, {"id": "thompson_m1a1", "n": "Thompson M1A1", "cls": "Subfusil"}, {"id": "bandt_mp9", "n": "B&T MP9", "cls": "Subfusil"}, {"id": "colt_9mm_smg", "n": "Colt 9mm SMG", "cls": "Subfusil"}, {"id": "spectre_m4", "n": "Spectre M4", "cls": "Subfusil"}, {"id": "calico_m960", "n": "Calico M960", "cls": "Subfusil"}, {"id": "walther_mpk", "n": "Walther MPK", "cls": "Subfusil"}, {"id": "sterling_l2a3", "n": "Sterling L2A3", "cls": "Subfusil"}, {"id": "beretta_mx4_storm", "n": "Beretta Mx4 Storm", "cls": "Subfusil"}, {"id": "pp_2000", "n": "PP-2000", "cls": "Subfusil"}, {"id": "fn_scar_sc", "n": "FN SCAR-SC", "cls": "Subfusil"}, {"id": "apc9_pro", "n": "APC9 PRO", "cls": "Subfusil"}, {"id": "ar_15", "n": "AR-15", "cls": "Fusil"}, {"id": "m4a1_carbine", "n": "M4A1 Carbine", "cls": "Fusil"}, {"id": "ak_47", "n": "AK-47", "cls": "Fusil"}, {"id": "ak_74m", "n": "AK-74M", "cls": "Fusil"}, {"id": "ak_12", "n": "AK-12", "cls": "Fusil"}, {"id": "fn_scar_l", "n": "FN SCAR-L", "cls": "Fusil"}, {"id": "fn_scar_h_7_62", "n": "FN SCAR-H 7.62", "cls": "Fusil"}, {"id": "hk416", "n": "HK416", "cls": "Fusil"}, {"id": "steyr_aug_a3", "n": "Steyr AUG A3", "cls": "Fusil"}, {"id": "iwi_tavor_tar_21", "n": "IWI Tavor TAR-21", "cls": "Fusil"}, {"id": "g36c", "n": "G36C", "cls": "Fusil"}, {"id": "famas_f1", "n": "FAMAS F1", "cls": "Fusil"}, {"id": "sig_mcx_virtus", "n": "SIG MCX Virtus", "cls": "Fusil"}, {"id": "cz_805_bren", "n": "CZ 805 BREN", "cls": "Fusil"}, {"id": "galil_ace_22", "n": "Galil ACE 22", "cls": "Fusil"}, {"id": "as_val_9x39mm", "n": "AS Val 9x39mm", "cls": "Fusil"}, {"id": "honey_badger__300", "n": "Honey Badger .300", "cls": "Fusil"}, {"id": "m16a4", "n": "M16A4", "cls": "Fusil"}, {"id": "sa80_l85a2", "n": "SA80 L85A2", "cls": "Fusil"}, {"id": "fn_f2000", "n": "FN F2000", "cls": "Fusil"}, {"id": "qbz_95", "n": "QBZ-95", "cls": "Fusil"}, {"id": "beretta_arx160", "n": "Beretta ARX160", "cls": "Fusil"}, {"id": "hk_g3a3", "n": "HK G3A3", "cls": "Fusil"}, {"id": "fn_fal_7_62", "n": "FN FAL 7.62", "cls": "Fusil"}, {"id": "m14_tactical", "n": "M14 Tactical", "cls": "Fusil"}, {"id": "acr_bushmaster", "n": "ACR Bushmaster", "cls": "Fusil"}, {"id": "remington_r5_rgp", "n": "Remington R5 RGP", "cls": "Fusil"}, {"id": "desert_tech_mdr", "n": "Desert Tech MDR", "cls": "Fusil"}, {"id": "m870", "n": "M870", "cls": "Escopeta"}, {"id": "mossberg_590_shockwave", "n": "Mossberg 590 Shockwave", "cls": "Escopeta"}, {"id": "benelli_m4_super_90", "n": "Benelli M4 Super 90", "cls": "Escopeta"}, {"id": "spas_12", "n": "SPAS-12", "cls": "Escopeta"}, {"id": "saiga_12", "n": "Saiga-12", "cls": "Escopeta"}, {"id": "aa_12_automática", "n": "AA-12 Automática", "cls": "Escopeta"}, {"id": "winchester_model_1897", "n": "Winchester Model 1897", "cls": "Escopeta"}, {"id": "kel_tec_ksg", "n": "Kel-Tec KSG", "cls": "Escopeta"}, {"id": "dp_12_doble_cañón", "n": "DP-12 Doble Cañón", "cls": "Escopeta"}, {"id": "origin_12", "n": "Origin-12", "cls": "Escopeta"}, {"id": "remington_11_87", "n": "Remington 11-87", "cls": "Escopeta"}, {"id": "browning_auto_5", "n": "Browning Auto-5", "cls": "Escopeta"}, {"id": "fabarm_stf_12", "n": "FABARM STF 12", "cls": "Escopeta"}, {"id": "uts_15", "n": "UTS-15", "cls": "Escopeta"}, {"id": "striker_12_armsel", "n": "Striker 12 Armsel", "cls": "Escopeta"}, {"id": "beretta_1301_tactical", "n": "Beretta 1301 Tactical", "cls": "Escopeta"}, {"id": "pancor_jackhammer", "n": "Pancor Jackhammer", "cls": "Escopeta"}, {"id": "stoeger_m3000", "n": "Stoeger M3000", "cls": "Escopeta"}, {"id": "franchi_spas_15", "n": "Franchi SPAS-15", "cls": "Escopeta"}, {"id": "super_shorty_12g", "n": "Super-Shorty 12G", "cls": "Escopeta"}, {"id": "barrett_m82a1__50", "n": "Barrett M82A1 .50", "cls": "Francotirador"}, {"id": "awm__338_lapua", "n": "AWM .338 Lapua", "cls": "Francotirador"}, {"id": "cheytac_m200_intervention", "n": "CheyTac M200 Intervention", "cls": "Francotirador"}, {"id": "remington_700", "n": "Remington 700", "cls": "Francotirador"}, {"id": "m40a5", "n": "M40A5", "cls": "Francotirador"}, {"id": "svd_dragunov", "n": "SVD Dragunov", "cls": "Francotirador"}, {"id": "knight's_sr_25", "n": "Knight's SR-25", "cls": "Francotirador"}, {"id": "m24_sws", "n": "M24 SWS", "cls": "Francotirador"}, {"id": "dvl_10_saboteur", "n": "DVL-10 Saboteur", "cls": "Francotirador"}, {"id": "sv_98", "n": "SV-98", "cls": "Francotirador"}, {"id": "steyr_ssg_08", "n": "Steyr SSG 08", "cls": "Francotirador"}, {"id": "vss_vintorez", "n": "VSS Vintorez", "cls": "Francotirador"}, {"id": "mk_14_ebr", "n": "Mk 14 EBR", "cls": "Francotirador"}, {"id": "m110_sass", "n": "M110 SASS", "cls": "Francotirador"}, {"id": "heckler_and_koch_psg1", "n": "Heckler & Koch PSG1", "cls": "Francotirador"}, {"id": "desert_tech_srs", "n": "Desert Tech SRS", "cls": "Francotirador"}, {"id": "sako_trg_42", "n": "Sako TRG-42", "cls": "Francotirador"}, {"id": "walther_wa2000", "n": "Walther WA2000", "cls": "Francotirador"}, {"id": "osv_96_12_7mm", "n": "OSV-96 12.7mm", "cls": "Francotirador"}, {"id": "g28_dmr", "n": "G28 DMR", "cls": "Francotirador"}, {"id": "scar_20s", "n": "SCAR-20S", "cls": "Francotirador"}, {"id": "mosin_nagant_m91_30", "n": "Mosin-Nagant M91/30", "cls": "Francotirador"}, {"id": "m249_saw", "n": "M249 SAW", "cls": "Ametralladora"}, {"id": "m240b", "n": "M240B", "cls": "Ametralladora"}, {"id": "pkm", "n": "PKM", "cls": "Ametralladora"}, {"id": "rpk_74", "n": "RPK-74", "cls": "Ametralladora"}, {"id": "mg42", "n": "MG42", "cls": "Ametralladora"}, {"id": "mg3", "n": "MG3", "cls": "Ametralladora"}, {"id": "m60e4", "n": "M60E4", "cls": "Ametralladora"}, {"id": "negev_ng7", "n": "Negev NG7", "cls": "Ametralladora"}, {"id": "ultimax_100", "n": "Ultimax 100", "cls": "Ametralladora"}, {"id": "stoner_96_lmg", "n": "Stoner 96 LMG", "cls": "Ametralladora"}, {"id": "fn_minimi_7_62", "n": "FN Minimi 7.62", "cls": "Ametralladora"}, {"id": "hk21", "n": "HK21", "cls": "Ametralladora"}, {"id": "qjy_88", "n": "QJY-88", "cls": "Ametralladora"}, {"id": "pecheneg_bullpup", "n": "Pecheneg Bullpup", "cls": "Ametralladora"}, {"id": "minigun_m134_micro", "n": "Minigun M134 Micro", "cls": "Ametralladora"}];
  const PRICE = { 'Pistola': 700, 'Subfusil': 1400, 'Escopeta': 1700, 'Fusil': 2400, 'Francotirador': 2800, 'Ametralladora': 3200 };
  if (!document.getElementById('dh-shop-style')) {
    const st = document.createElement('style'); st.id = 'dh-shop-style';
    st.textContent = `
    .dhs-tabs{display:flex;gap:6px;margin:6px 0 12px;overflow-x:auto;padding-bottom:4px}
    .dhs-tab{flex:0 0 auto;padding:9px 12px;border:1px solid rgba(226,182,90,.3);background:rgba(255,255,255,.04);
      color:#c5ccbd;border-radius:9px;font-weight:900;font-size:10px;letter-spacing:1px;cursor:pointer;white-space:nowrap}
    .dhs-tab.on{background:linear-gradient(180deg,#dcf47a,#8eb42d);color:#101a0a;border-color:transparent}
    .dhs-balance{text-align:center;font-size:12px;color:#9aa392;margin-bottom:8px}
    .dhs-balance b{color:#ffd453;font-size:16px}
    .dhs-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .dhs-item{border:1px solid rgba(226,182,90,.28);border-radius:11px;padding:10px;background:rgba(13,20,40,.85)}
    .dhs-item.owned{border-color:rgba(140,200,120,.5);background:rgba(20,40,20,.7)}
    .dhs-item b{display:block;font-size:12px;color:#e8ecdf;line-height:1.2}
    .dhs-item small{display:block;font-size:9px;color:#8a9683;letter-spacing:.5px;margin-top:2px}
    .dhs-item .pr{font-size:13px;font-weight:900;color:#ffd453;margin:3px 0 6px}
    .dhs-item button{width:100%;border:0;border-radius:7px;padding:8px;font-weight:900;font-size:10px;cursor:pointer;
      background:linear-gradient(180deg,#dcf47a,#8eb42d);color:#101a0a;letter-spacing:1px}
    .dhs-item button:disabled{background:rgba(255,255,255,.1);color:#8a9683;cursor:default}
    .dhs-mail{background:rgba(255,255,255,.05);border:1px solid rgba(226,182,90,.25);border-radius:10px;
      padding:12px;display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#c5ccbd;margin-top:6px}
    .dhs-cap{font-size:10px;color:#8a9683;text-align:center;margin-top:8px}
    `;
    document.head.appendChild(st);
  }
  const getCoins = () => {
    const l = window.game && window.game.lobby;
    if (l && typeof l.coins === 'number') return l.coins;
    try { return Number(JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1') || '{}').coins || 0); } catch (e) { return 0; }
  };
  const setCoins = (n) => {
    n = Math.max(0, Math.min(CAP, Math.floor(n)));
    const l = window.game && window.game.lobby;
    if (l && l.setCoins) { l.setCoins(n); return; }
    try { const w = JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1') || '{}'); w.coins = n; localStorage.setItem('cloneXit.rewardWallet.v1', JSON.stringify(w)); } catch (e) {}
  };
  // Categorías de armas agrupadas por tipo
  const CATS = {};
  const GROUP = [
    { key: 'Pistolas', cls: 'Pistola' },
    { key: 'Subfusiles', cls: 'Subfusil' },
    { key: 'Escopetas', cls: 'Escopeta' },
    { key: 'Fusiles', cls: 'Fusil' },
    { key: 'Francotiradores', cls: 'Francotirador' },
    { key: 'Ametralladoras', cls: 'Ametralladora' }
  ];
  for (const g of GROUP) CATS[g.key] = WEAPONS.filter((w) => w.cls === g.cls).map((w) => ({ id: w.id, n: w.n, sub: w.cls, p: PRICE[w.cls] || 1500 }));
  CATS['Skins'] = [
    { id: 's_surv', n: 'Skin Superviviente', sub: 'Skin', p: 1200 },
    { id: 's_mil', n: 'Skin Militar', sub: 'Skin', p: 1600 },
    { id: 's_zombie', n: 'Skin Zombi élite', sub: 'Skin', p: 2200 },
    { id: 's_legend', n: 'Skin Leyenda', sub: 'Skin', p: 5000 }
  ];
  CATS['Mejoras'] = [
    { id: 'u_hp', n: '+Vida máxima', sub: 'Mejora', p: 1000 },
    { id: 'u_spd', n: '+Velocidad', sub: 'Mejora', p: 900 },
    { id: 'u_mag', n: '+Cargador', sub: 'Mejora', p: 1400 },
    { id: 'u_dmg', n: '+Daño', sub: 'Mejora', p: 2000 }
  ];
  const TAB_ORDER = ['Pistolas', 'Subfusiles', 'Escopetas', 'Fusiles', 'Francotiradores', 'Ametralladoras', 'Skins', 'Mejoras'];

  const STATS = [
    { key: 'vida', label: 'Vida máxima', max: 10, base: 600, growth: 1.6, desc: '+5 de vida por nivel' },
    { key: 'velocidad', label: 'Velocidad', max: 10, base: 550, growth: 1.6, desc: '+2% de velocidad por nivel' },
    { key: 'dano', label: 'Daño', max: 10, base: 800, growth: 1.7, desc: '+3% de daño por nivel' },
    { key: 'resistencia', label: 'Resistencia', max: 10, base: 700, growth: 1.6, desc: '+2% de resistencia al daño' },
    { key: 'municion', label: 'Munición', max: 10, base: 500, growth: 1.5, desc: '+10% de reserva por nivel' },
    { key: 'estamina', label: 'Estamina', max: 10, base: 500, growth: 1.5, desc: '+5 de estamina por nivel' }
  ];
  const STAT_KEY = 'dh.statLevels';
  const getLevels = () => { try { return JSON.parse(localStorage.getItem(STAT_KEY) || '{}'); } catch (e) { return {}; } };
  const saveLevels = (l) => { try { localStorage.setItem(STAT_KEY, JSON.stringify(l)); } catch (e) {} };
  const costFor = (s, lv) => Math.round(s.base * Math.pow(s.growth, lv));
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (!menu || !menu.classList.contains('active') || document.getElementById('dh-shop-btn')) return;
    clearInterval(iv);
    const btn = document.createElement('button');
    btn.id = 'dh-shop-btn'; btn.type = 'button'; btn.textContent = '◈ Tienda';
    btn.style.cssText = 'position:absolute;top:184px;right:12px;z-index:8;box-sizing:border-box;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#fff;padding:6px 14px;border-radius:20px;font-weight:900;cursor:pointer';
    menu.appendChild(btn);
    btn.onclick = () => {
      document.getElementById('dh-shop')?.remove();
      let owned = [];
      try { owned = JSON.parse(localStorage.getItem(OWN_KEY) || '[]'); } catch (e) { owned = []; }
      const el = document.createElement('div');
      el.id = 'dh-shop'; el.className = 'dhx-overlay';
      let tab = 'Pistolas';
      const render = () => {
        const coins = getCoins();
        let grid = '';
        if (tab === 'Mejoras') {
          const levels = getLevels();
          grid = STATS.map((s) => {
            const lv = levels[s.key] || 0;
            const maxed = lv >= s.max;
            const cost = costFor(s, lv);
            const can = coins >= cost;
            const dots = Array.from({ length: s.max }, (_, i) => `<i style="display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:2px;background:${i < lv ? '#c7ff3d' : 'rgba(255,255,255,.15)'}"></i>`).join('');
            return `<div class="dhs-item ${maxed ? 'owned' : ''}"><b>${s.label}</b><small>Nivel ${lv}/${s.max} · ${s.desc}</small>
              <div style="margin:4px 0">${dots}</div>
              <div class="pr">${maxed ? 'MÁXIMO' : '◉ ' + cost.toLocaleString()}</div>
              <button data-stat="${s.key}" ${maxed || !can ? 'disabled' : ''}>${maxed ? 'AL MÁXIMO' : can ? 'MEJORAR' : 'SIN SALDO'}</button></div>`;
          }).join('');
        } else {
          const list = CATS[tab] || [];
          grid = list.map((it) => {
            const has = owned.includes(it.id);
            const can = coins >= it.p;
            return `<div class="dhs-item ${has ? 'owned' : ''}"><b>${it.n}</b><small>${it.sub}</small><div class="pr">◉ ${it.p.toLocaleString()}</div>
              <button data-buy="${it.id}" ${has || !can ? 'disabled' : ''}>${has ? 'COMPRADO' : can ? 'COMPRAR' : 'SIN SALDO'}</button></div>`;
          }).join('');
        }
        el.innerHTML = `<div class="dhx-card">
          <button class="dhx-x" id="dh-shop-x">✕</button>
          <div class="dhx-title">◈ TIENDA</div>
          <div class="dhs-balance">Tu saldo: <b>◉ ${coins.toLocaleString()}</b> / ${CAP.toLocaleString()}</div>
          <div class="dhs-tabs">${TAB_ORDER.map((t) => `<div class="dhs-tab ${tab===t?'on':''}" data-tab="${t}">${t.toUpperCase()}</div>`).join('')}</div>
          <div class="dhs-grid">${grid}</div>
          <div class="dhx-sec">CORREO</div>
          <div class="dhs-mail"><span>Recompensa diaria por correo</span><button class="dhx-mini" id="dh-mail-btn">RECLAMAR +250</button></div>
          <div class="dhs-cap">Las monedas nunca superan el límite de ${CAP.toLocaleString()}.</div>
        </div>`;
        el.querySelector('#dh-shop-x').onclick = () => el.remove();
        el.querySelectorAll('[data-tab]').forEach((t) => t.onclick = () => { tab = t.dataset.tab; render(); });
        el.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => {
          const id = b.dataset.buy;
          const it = Object.values(CATS).flat().find((x) => x.id === id);
          const coins2 = getCoins();
          if (owned.includes(id) || coins2 < it.p) return;
          setCoins(coins2 - it.p); owned.push(id);
          try { localStorage.setItem(OWN_KEY, JSON.stringify(owned)); } catch (e) {}
          render();
        });
        el.querySelectorAll('[data-stat]').forEach((b) => b.onclick = () => {
          const key = b.dataset.stat;
          const s = STATS.find((x) => x.key === key); if (!s) return;
          const levels = getLevels();
          const lv = levels[key] || 0;
          if (lv >= s.max) return;
          const cost = costFor(s, lv);
          const coins2 = getCoins();
          if (coins2 < cost) return;
          setCoins(coins2 - cost);
          levels[key] = lv + 1; saveLevels(levels);
          render();
        });
        const mailBtn = el.querySelector('#dh-mail-btn');
        const today = new Date().toISOString().slice(0, 10);
        let claimed = '';
        try { claimed = localStorage.getItem(MAIL_KEY) || ''; } catch (e) {}
        if (claimed === today) { mailBtn.textContent = 'RECLAMADO'; mailBtn.disabled = true; }
        else mailBtn.onclick = () => {
          mailBtn.textContent = 'REVISA TU CORREO EN CENTRO';
          try { localStorage.setItem(MAIL_KEY, today); } catch (e) {}
          render();
        };
      };
      document.body.appendChild(el);
      render();
    };
  }, 800);
  setTimeout(() => clearInterval(iv), 120000);
})();

// Mejoras del editor de perfil y de la vista del perfil
(function dhProfilePolish() {
  if (!document.getElementById('dh-prof-style')) {
    const st = document.createElement('style'); st.id = 'dh-prof-style';
    st.textContent = `
    .pf-msg.ok{color:#8fd46a!important}
    .pf-msg.bad{color:#ff6b6b!important}
    #pf-bio-count{display:block;text-align:right;font-size:10px;color:#8a9683;margin-top:2px}
    #screen-profile .pf-field input:focus,#screen-profile .pf-field textarea:focus{outline:1px solid rgba(199,255,61,.5);box-shadow:0 0 0 2px rgba(199,255,61,.15)}
    .p2-card{border-radius:18px;overflow:hidden;box-shadow:0 24px 70px rgba(0,0,0,.6)}
    .p2-tabs{position:sticky;top:0;z-index:3;backdrop-filter:blur(6px)}
    .p2-stat{border:1px solid rgba(226,182,90,.25);border-radius:10px;background:rgba(255,255,255,.03);padding:8px}
    .p2-stat b{color:#f3e4b8}
    `;
    document.head.appendChild(st);
  }
  function polish() {
    const bio = document.getElementById('pf-bio');
    if (bio && !document.getElementById('pf-bio-count')) {
      const c = document.createElement('em'); c.id = 'pf-bio-count'; c.className = 'pf-msg';
      bio.insertAdjacentElement('afterend', c);
      const upd = () => { c.textContent = bio.value.length + ' / 140'; };
      bio.addEventListener('input', upd); upd();
    }
    const nick = document.getElementById('pf-nick-input');
    if (nick && !nick.dataset.polished) {
      nick.dataset.polished = '1';
      const msg = document.getElementById('pf-nick-msg');
      nick.addEventListener('input', () => {
        const v = nick.value.trim();
        const ok = /^[A-Za-z0-9_.-]{3,16}$/.test(v);
        if (msg) {
          msg.textContent = ok ? 'Apodo válido' : 'Debe tener 3-16 caracteres: letras, números, _ . -';
          msg.classList.toggle('ok', ok);
          msg.classList.toggle('bad', !ok && v.length > 0);
        }
      });
    }
    const name = document.getElementById('pf-name-input');
    if (name && !name.dataset.polished) {
      name.dataset.polished = '1';
      const msg = document.getElementById('pf-name-msg');
      name.addEventListener('input', () => {
        const v = name.value.trim();
        const ok = v.length >= 2 && v.length <= 24;
        if (msg) {
          msg.textContent = ok ? 'Nombre válido' : 'El nombre debe tener entre 2 y 24 caracteres';
          msg.classList.toggle('ok', ok);
          msg.classList.toggle('bad', !ok && v.length > 0);
        }
      });
    }
  }
  const iv = setInterval(polish, 900);
  setTimeout(() => clearInterval(iv), 120000);
  document.addEventListener('click', () => setTimeout(polish, 120), true);
})();

// Barra de progreso y detalle visual en la tarjeta del clan
(function dhClanPolish() {
  function enhance() {
    const card = document.getElementById('clan-status-card');
    const lvl = document.getElementById('clan-my-level');
    if (!card || !lvl) return;
    if (card.querySelector('.dh-clan-bar')) {
      const fill = card.querySelector('.dh-clan-bar i');
      const m = /(\d+)/.exec(lvl.textContent || '');
      const n = m ? Number(m[1]) : 1;
      if (fill) fill.style.width = Math.min(100, ((n % 5) / 5 * 100) || 100) + '%';
      return;
    }
    const m = /(\d+)/.exec(lvl.textContent || '');
    const n = m ? Number(m[1]) : 1;
    const pct = Math.min(100, ((n % 5) / 5) * 100) || 100;
    const bar = document.createElement('div'); bar.className = 'dh-clan-bar';
    bar.innerHTML = '<i style="width:' + pct + '%"></i>';
    const label = document.createElement('div'); label.className = 'dh-clan-bar-label';
    label.textContent = 'Progreso al siguiente nivel de clan';
    card.appendChild(bar); card.appendChild(label);
  }
  const iv = setInterval(() => {
    if (document.getElementById('screen-clans')?.classList.contains('active')) enhance();
  }, 900);
  setTimeout(() => clearInterval(iv), 120000);
  document.addEventListener('click', () => setTimeout(enhance, 200), true);
})();

// Lista visual de miembros del clan (avatares, rol y aporte)
(function dhClanMembers() {
  if (!document.getElementById('dh-clan-members-style')) {
    const st = document.createElement('style'); st.id = 'dh-clan-members-style';
    st.textContent = `
    #clan-members-card{margin-top:14px;border-radius:16px;overflow:hidden;
      background:linear-gradient(160deg,rgba(20,28,20,.96),rgba(8,12,10,.98));
      border:1px solid rgba(199,255,61,.18);box-shadow:0 18px 44px rgba(0,0,0,.5)}
    #clan-members-card .lead-filter-bar{padding:12px 16px;background:linear-gradient(90deg,rgba(199,255,61,.1),transparent);
      border-bottom:1px solid rgba(199,255,61,.15);font-weight:900;letter-spacing:1px}
    .dh-member{display:grid;grid-template-columns:40px 1fr auto;gap:10px;align-items:center;
      padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.06)}
    .dh-member:last-child{border-bottom:0}
    .dh-member:hover{background:rgba(199,255,61,.04)}
    .dh-mav{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;
      font-weight:900;color:#101a0a;background:linear-gradient(135deg,#c7ff3d,#7a9a2a);font-size:15px;box-shadow:0 4px 10px rgba(0,0,0,.4)}
    .dh-member.leader .dh-mav{background:linear-gradient(135deg,#ffd453,#c98a1a)}
    .dh-mname{font-size:13px;font-weight:800;color:#e8ecdf;line-height:1.2}
    .dh-mrole{display:inline-block;font-size:9px;letter-spacing:1px;font-weight:900;padding:1px 7px;border-radius:20px;margin-top:2px}
    .dh-mrole.leader{background:rgba(255,212,83,.16);color:#ffd453;border:1px solid rgba(255,212,83,.4)}
    .dh-mrole.officer{background:rgba(125,200,255,.14);color:#7dc8ff;border:1px solid rgba(125,200,255,.35)}
    .dh-mrole.member{background:rgba(255,255,255,.08);color:#b7c3b4;border:1px solid rgba(255,255,255,.12)}
    .dh-mpts{font-size:11px;color:#9aa392;text-align:right}
    .dh-mpts b{display:block;color:#c7ff3d;font-size:13px}
    .dh-mbar{height:4px;border-radius:4px;background:rgba(255,255,255,.1);margin-top:4px;overflow:hidden}
    .dh-mbar i{display:block;height:100%;background:linear-gradient(90deg,#8eb42d,#c7ff3d)}
    `;
    document.head.appendChild(st);
  }
  function paint() {
    const status = document.getElementById('clan-status-card');
    if (!status) return;
    let card = document.getElementById('clan-members-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'clan-members-card'; card.className = 'leaderboard-card';
      card.innerHTML = '<div class="lead-filter-bar"><span>MIEMBROS DEL CLAN</span><span id="clan-members-count" style="margin-left:auto;color:#c7ff3d"></span></div><div id="clan-members-rows"></div>';
      status.insertAdjacentElement('afterend', card);
    }
    const lobby = window.game && window.game.lobby;
    const clan = lobby && lobby._serverMyClan;
    const me = lobby && lobby.identity ? lobby.identity.nick : 'Tú';
    const rowsEl = card.querySelector('#clan-members-rows');
    const countEl = card.querySelector('#clan-members-count');
    let members = (clan && Array.isArray(clan.members) && clan.members.length) ? clan.members : null;
    if (!members) {
      const total = clan ? (Number(clan.count) || 1) : 1;
      members = [{ nick: me, role: 'leader', points: 0 }];
      for (let i = 1; i < total; i++) members.push({ nick: 'Miembro ' + (i + 1), role: 'member', points: 0 });
    }
    const maxPts = Math.max(1, ...members.map((m) => Number(m.points ?? m.contribution ?? 0)));
    rowsEl.innerHTML = members.map((m) => {
      const role = (m.role || 'member').toLowerCase();
      const roleLabel = role === 'leader' ? 'LÍDER' : (role === 'officer' || role === 'oficial') ? 'OFICIAL' : 'MIEMBRO';
      const roleCls = role === 'leader' ? 'leader' : (role === 'officer' || role === 'oficial') ? 'officer' : 'member';
      const nick = m.nick || m.name || 'Jugador';
      const pts = Number(m.points ?? m.contribution ?? 0);
      const pct = Math.round(pts / maxPts * 100);
      return `<div class="dh-member ${roleCls}">
        <div class="dh-mav">${String(nick).slice(0, 1).toUpperCase()}</div>
        <div><div class="dh-mname">${String(nick).slice(0, 16)}</div>
          <span class="dh-mrole ${roleCls}">${roleLabel}</span></div>
        <div class="dh-mpts"><b>${pts.toLocaleString()}</b>aporte
          <div class="dh-mbar"><i style="width:${pct}%"></i></div></div>
      </div>`;
    }).join('');
    if (countEl) countEl.textContent = members.length + ' / ' + (Number(clan && clan.max) || 10);
  }
  const iv = setInterval(() => {
    if (document.getElementById('screen-clans')?.classList.contains('active')) paint();
  }, 900);
  setTimeout(() => clearInterval(iv), 120000);
  document.addEventListener('click', () => setTimeout(paint, 250), true);
})();

// Ranking global de clanes con filtros por nivel
(function dhClanRanking() {
  if (!document.getElementById('dh-clan-rank-style')) {
    const st = document.createElement('style'); st.id = 'dh-clan-rank-style';
    st.textContent = `
    #clan-rank-card{margin-top:14px;border-radius:16px;overflow:hidden;
      background:linear-gradient(160deg,rgba(26,22,12,.96),rgba(10,9,6,.98));
      border:1px solid rgba(255,212,83,.25);box-shadow:0 18px 44px rgba(0,0,0,.5)}
    #clan-rank-card .lead-filter-bar{padding:12px 16px;background:linear-gradient(90deg,rgba(255,212,83,.12),transparent);
      border-bottom:1px solid rgba(255,212,83,.2);font-weight:900;letter-spacing:1px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .dh-rank-filters{display:flex;gap:5px;margin-left:auto;flex-wrap:wrap}
    .dh-rank-filter{font-size:9px;font-weight:900;letter-spacing:.5px;padding:3px 8px;border-radius:20px;cursor:pointer;
      background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);color:#b7c3b4}
    .dh-rank-filter.on{background:linear-gradient(180deg,#dcf47a,#8eb42d);color:#101a0a;border-color:transparent}
    .dh-rank-row{display:grid;grid-template-columns:44px 1fr auto auto;gap:10px;align-items:center;
      padding:11px 14px;border-bottom:1px solid rgba(255,255,255,.06)}
    .dh-rank-row:last-child{border-bottom:0}
    .dh-rank-row:hover{background:rgba(255,212,83,.05)}
    .dh-rank-row.mine{background:rgba(199,255,61,.08);border-left:3px solid #c7ff3d}
    .dh-rank-pos{font-size:16px;font-weight:900;color:#8a9683;text-align:center}
    .dh-rank-row.top1 .dh-rank-pos{color:#ffd453}
    .dh-rank-row.top2 .dh-rank-pos{color:#cfd8dc}
    .dh-rank-row.top3 .dh-rank-pos{color:#cd8b4a}
    .dh-rank-tag{display:inline-block;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);
      border-radius:6px;padding:1px 6px;font-size:10px;font-weight:900;color:#c7ff3d;margin-right:6px}
    .dh-rank-name{font-size:13px;font-weight:800;color:#e8ecdf}
    .dh-rank-sub{font-size:10px;color:#8a9683;margin-top:2px}
    .dh-rank-lv{font-size:11px;color:#ffd453;font-weight:900}
    .dh-rank-sc{text-align:right;font-size:11px;color:#9aa392}
    .dh-rank-sc b{display:block;color:#c7ff3d;font-size:13px}
    `;
    document.head.appendChild(st);
  }
  const FILTERS = [
    { id: 'all', label: 'TODOS', test: () => true },
    { id: 'a', label: 'NV 1-5', test: (lv) => lv >= 1 && lv <= 5 },
    { id: 'b', label: 'NV 6-10', test: (lv) => lv >= 6 && lv <= 10 },
    { id: 'c', label: 'NV 11-20', test: (lv) => lv >= 11 && lv <= 20 },
    { id: 'd', label: 'NV 21+', test: (lv) => lv >= 21 }
  ];
  let filter = 'all';
  function score(c) {
    const lv = Number(c.level) || 1; const cnt = Number(c.count) || 0; const buff = c.buff ? 1 : 0;
    return lv * 1000 + cnt * 100 + buff * 50;
  }
  function paint() {
    const status = document.getElementById('clan-status-card');
    if (!status) return;
    let card = document.getElementById('clan-rank-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'clan-rank-card'; card.className = 'leaderboard-card';
      card.innerHTML = '<div class="lead-filter-bar"><span>◆ RANKING GLOBAL DE CLANES</span><div class="dh-rank-filters"></div></div><div id="clan-rank-rows"></div>';
      const after = document.getElementById('clan-members-card') || status;
      after.insertAdjacentElement('afterend', card);
    }
    const lobby = window.game && window.game.lobby;
    const clans = (lobby && Array.isArray(lobby._serverClans)) ? lobby._serverClans.slice() : [];
    const mine = lobby && lobby._serverMyClan;
    const fbar = card.querySelector('.dh-rank-filters');
    if (fbar && !fbar.dataset.built) {
      fbar.dataset.built = '1';
      fbar.innerHTML = FILTERS.map((fl) => `<span class="dh-rank-filter ${fl.id === filter ? 'on' : ''}" data-filter="${fl.id}">${fl.label}</span>`).join('');
      fbar.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => {
        filter = b.dataset.filter;
        fbar.querySelectorAll('[data-filter]').forEach((x) => x.classList.toggle('on', x.dataset.filter === filter));
        paint();
      }));
    }
    const rowsEl = card.querySelector('#clan-rank-rows');
    if (!clans.length) {
      rowsEl.innerHTML = '<div class="dh-rank-row"><div class="dh-rank-pos">—</div><div class="dh-rank-name">Sin clanes en el ranking todavía.</div></div>';
      return;
    }
    const fl = FILTERS.find((x) => x.id === filter) || FILTERS[0];
    const list = clans.filter((c) => fl.test(Number(c.level) || 1)).sort((a, b) => score(b) - score(a));
    rowsEl.innerHTML = list.slice(0, 60).map((c, i) => {
      const lv = Number(c.level) || 1; const cnt = Number(c.count) || 0; const max = Number(c.max) || 10;
      const isMine = mine && String(c.id) === String(mine.id);
      const posCls = i === 0 ? 'top1' : i === 1 ? 'top2' : i === 2 ? 'top3' : '';
      return `<div class="dh-rank-row ${posCls} ${isMine ? 'mine' : ''}">
        <div class="dh-rank-pos">${i + 1}</div>
        <div><div class="dh-rank-name"><span class="dh-rank-tag">[${String(c.tag || 'CLAN').slice(0, 6)}]</span>${String(c.name || 'Clan').slice(0, 24)}</div>
          <div class="dh-rank-sub">${cnt}/${max} miembros · ${String(c.buff || 'Sin ventaja').slice(0, 28)}</div></div>
        <div class="dh-rank-lv">NV. ${lv}</div>
        <div class="dh-rank-sc"><b>${score(c).toLocaleString()}</b>puntos</div>
      </div>`;
    }).join('') || '<div class="dh-rank-row"><div class="dh-rank-pos">—</div><div class="dh-rank-name">Ningún clan en este rango de nivel.</div></div>';
  }
  const iv = setInterval(() => { if (document.getElementById('screen-clans')?.classList.contains('active')) paint(); }, 900);
  setTimeout(() => clearInterval(iv), 120000);
  document.addEventListener('click', () => setTimeout(paint, 300), true);
})();

// Recompensas semanales del clan
(function dhClanWeekly() {
  const KEY = 'dh.clanWeekly';
  const week = () => { const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-W' + Math.ceil((((t - y0) / 86400000) + 1) / 7); };
  const MILESTONES = [
    { pts: 1000, coins: 300 }, { pts: 2500, coins: 600 }, { pts: 5000, coins: 1200 }, { pts: 10000, coins: 2500 }
  ];
  function state() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function paint() {
    const status = document.getElementById('clan-status-card'); if (!status) return;
    let card = document.getElementById('clan-weekly-card');
    if (!card) {
      card = document.createElement('div'); card.id = 'clan-weekly-card'; card.className = 'leaderboard-card';
      card.style.cssText = 'margin-top:14px;border-radius:16px;border:1px solid rgba(125,200,255,.25);background:linear-gradient(160deg,rgba(16,24,32,.96),rgba(8,10,12,.98));overflow:hidden';
      const after = document.getElementById('clan-rank-card') || status;
      after.insertAdjacentElement('afterend', card);
    }
    const s = state(); const wk = week();
    if (s.week !== wk) { s.week = wk; s.pts = 0; s.claimed = []; save(s); }
    const pts = s.pts || 0;
    const rows = MILESTONES.map((m, i) => {
      const done = pts >= m.pts; const claimed = (s.claimed || []).includes(i);
      return `<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 14px;border-bottom:1px solid rgba(255,255,255,.06)">
        <span style="font-size:12px;color:#c5ccbd">${m.pts.toLocaleString()} puntos </span>
        <button data-claim="${i}" ${(!done || claimed) ? 'disabled' : ''} style="border:0;border-radius:7px;padding:6px 12px;font-weight:900;font-size:10px;cursor:pointer;${claimed ? 'background:rgba(255,255,255,.1);color:#8a9683' : done ? 'background:linear-gradient(180deg,#dcf47a,#8eb42d);color:#101a0a' : 'background:rgba(255,255,255,.06);color:#8a9683'}">${claimed ? 'RECLAMADO' : done ? 'RECLAMAR' : 'BLOQUEADO'}</button></div>`;
    }).join('');
    card.innerHTML = `<div class="lead-filter-bar" style="padding:12px 16px;border-bottom:1px solid rgba(125,200,255,.2);font-weight:900;letter-spacing:1px;color:#cfe6ff">◆ RECOMPENSAS SEMANALES DEL CLAN</div>
      <div style="padding:10px 14px;font-size:11px;color:#9aa392">Puntos de clan esta semana: <b style="color:#7dc8ff">${pts.toLocaleString()}</b></div>
      ${rows}`;
    card.querySelectorAll('[data-claim]').forEach((b) => b.onclick = () => {
      const i = Number(b.dataset.claim); const m = MILESTONES[i];
      if (!m || pts < m.pts || (s.claimed || []).includes(i)) return;
      s.claimed = (s.claimed || []).concat(i); save(s);
      paint();
    });
  }
  const iv = setInterval(() => { if (document.getElementById('screen-clans')?.classList.contains('active')) paint(); }, 900);
  setTimeout(() => clearInterval(iv), 120000);
  document.addEventListener('click', () => setTimeout(paint, 300), true);
})();

// Sección de historial de batallas
(function dhBattleHistory() {
  const KEY = 'dh.battleLog';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  const log = (entry) => { const l = read(); l.unshift(entry); localStorage.setItem(KEY, JSON.stringify(l.slice(0, 30)));
    try { const wk = (() => { const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-W' + Math.ceil((((t - y0) / 86400000) + 1) / 7); })();
      const cs = JSON.parse(localStorage.getItem('dh.clanWeekly') || '{}');
      if (cs.week !== wk) { cs.week = wk; cs.pts = 0; cs.claimed = []; }
      cs.pts = (cs.pts || 0) + (entry.result === 'victoria' ? 250 : 100);
      localStorage.setItem('dh.clanWeekly', JSON.stringify(cs)); } catch (e) {} };
  window.dhLogBattle = log;
  // Registrar victorias y derrotas al pulsar los botones finales
  document.addEventListener('click', (e) => {
    const t = e.target.closest('#btn-retry, #btn-victory-continue, #screen-victory .btn');
    if (!t) return;
    const isVictory = !!document.querySelector('#screen-victory.active');
    const text = (document.getElementById(isVictory ? 'victory-stats' : 'gameover-stats')?.textContent || '').slice(0, 120);
    log({ result: isVictory ? 'victoria' : 'derrota', text, date: new Date().toISOString() });
  }, true);
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (!menu || !menu.classList.contains('active') || document.getElementById('dh-bhist-btn')) return;
    clearInterval(iv);
    const btn = document.createElement('button');
    btn.id = 'dh-bhist-btn'; btn.type = 'button'; btn.textContent = '▤ Historial';
    btn.style.cssText = 'position:absolute;top:228px;right:12px;z-index:8;box-sizing:border-box;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#fff;padding:6px 14px;border-radius:20px;font-weight:900;cursor:pointer';
    menu.appendChild(btn);
    btn.onclick = () => {
      document.getElementById('dh-bhist')?.remove();
      const el = document.createElement('div'); el.id = 'dh-bhist'; el.className = 'dhx-overlay';
      const list = read();
      const rows = list.length ? list.map((b) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:10px;border-radius:10px;margin-bottom:6px;background:rgba(255,255,255,.04);border-left:3px solid ${b.result === 'victoria' ? '#c7ff3d' : '#ff6b6b'}">
        <div><b style="color:${b.result === 'victoria' ? '#c7ff3d' : '#ff8a8a'}">${b.result.toUpperCase()}</b>
          <div style="font-size:11px;color:#9aa392">${new Date(b.date).toLocaleString()}</div></div>
        <div style="font-size:11px;color:#c5ccbd;text-align:right;max-width:55%">${String(b.text || '').slice(0, 60)}</div>
      </div>`).join('') : '<p style="color:#8a9683;font-size:12px;text-align:center">Aún no hay batallas registradas. Juega una partida.</p>';
      el.innerHTML = `<div class="dhx-card"><button class="dhx-x" id="dh-bhist-x">✕</button>
        <div class="dhx-title">▤ HISTORIAL DE BATALLAS</div>
        <div class="dhx-sub">Tus últimas partidas</div>${rows}</div>`;
      document.body.appendChild(el);
      el.querySelector('#dh-bhist-x').onclick = () => el.remove();
    };
  }, 800);
  setTimeout(() => clearInterval(iv), 120000);
})();
