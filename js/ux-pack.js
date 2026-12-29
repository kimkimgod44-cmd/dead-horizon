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
      <button data-t="insignias">INSIGNIAS</button><button data-t="marcos">MARCOS</button><button data-t="sellos">SELLOS</button>
    </nav>
    <div class="p2-stage"><canvas id="p2-canvas" width="360" height="420"></canvas><div class="p2-plat"></div>
      <div class="p2-actions" id="p2-actions"></div></div>
    <aside class="p2-card" id="p2-card"></aside>
  </div>`;
  const ref = $('screen-profile'); ref.parentNode.insertBefore(sec, ref.nextSibling);
  g.screens.profile2 = sec;
  let preview = null, tab = 'galeria', ctx = null;
  const showSelfTop = () => {
    paintAvatar($('p2-top-av'), getAvatarId(), { verified: isVerified(lobby.identity) });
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
      rank: { icon: '🎖️', name: li ? `Superviviente Nv. ${li.level}` : (prof ? 'Sin partidas sincronizadas' : 'Cargando…'), next: null },
      unknown: !s, loading: !prof,
      streak: s ? (s.bestStreak || 0) : (peer && peer.best ? peer.best : '—'),
      kills: s ? s.kills : '—', matches: s ? s.matches : '—', wins: s ? s.victories : '—',
      days: s ? s.maxDays : '—', time: s ? s.timeTotal : '—', bestKills: s ? s.bestKills : '—',
      createdAt: prof && prof.createdAt ? prof.createdAt : null,
      ch: { name: 'Superviviente', role: 'JUGADOR' }, weapon: null, ability: '—',
      bio: (prof && prof.bio) || '', banner: (prof && prof.banner) || 'default',
      avatar: avatarIdFor ? avatarIdFor(nick) : null, verified: !!prof };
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
      <div class="p2-id"><b>${esc(d.nick)}</b><span class="p2-tag">${esc(d.ch.name.split(' ')[0].toUpperCase())}</span><span class="p2-role">${d.verified ? 'VERIFICADO' : esc(d.ch.role.toUpperCase())}</span></div>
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
      const badgeCards = mine.length ? mine.map(([id, src, label]) => `<div class="badge-choice"><img src="${src}" alt="${label}"><b>${label}</b>${d.self ? `<button type="button" data-badge-choice="${id}" ${chosen === id ? 'disabled' : ''}>${chosen === id ? 'USANDO' : 'USAR'}</button>` : ''}</div>`).join('') + (d.self ? `<div class="badge-choice"><b>SIN INSIGNIA</b><button type="button" data-badge-choice="none" ${chosen === 'none' ? 'disabled' : ''}>${chosen === 'none' ? 'USANDO' : 'USAR'}</button></div>` : '') : '<small>Esta cuenta no tiene insignias especiales.</small>';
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
    paintAvatar($('p2-av'), d.avatar || 'icono-1', { verified: d.verified });
    card.querySelectorAll('[data-av]').forEach((b) => { paintAvatar(b.querySelector('.av-slot'), b.dataset.av); b.onclick = () => { setAvatarId(b.dataset.av); lobby.renderAvatars(); g.multiplayer && g.multiplayer.sendProfile && g.multiplayer.sendProfile(); open(dataSelf()); }; });
    card.querySelectorAll('[data-badge-choice]').forEach((b) => { b.onclick = () => { setBadgeChoice(b.dataset.badgeChoice); lobby.renderAvatars(); open(dataSelf(), 'insignias'); }; });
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
  try { sessionStorage.setItem('dh.lobbyPrepDone', '1'); } catch (e) { /* sin almacenamiento */ }
  window.__dhPrepDone = true;
  const DUR = 10000;
  const el = document.createElement('div'); el.id = 'dh-prep';
  el.innerHTML = '<div class="dh-prep-card"><h2>PREPARANDO TU LOBBY</h2><p id="dh-prep-step">Iniciando…</p>'
    + '<button id="dh-prep-btn" type="button" disabled><i id="dh-prep-fill"></i><span id="dh-prep-txt">CARGANDO LOBBY… 10 s</span></button>'
    + '<small>Se carga poco a poco para que el teléfono no se trabe.</small></div>';
  document.body.appendChild(el);
  const fill = el.querySelector('#dh-prep-fill'), txt = el.querySelector('#dh-prep-txt'), stepEl = el.querySelector('#dh-prep-step'), btn = el.querySelector('#dh-prep-btn');
  const t0 = performance.now(); let stepsDone = false, entered = false;
  const enter = () => { if (entered) return; entered = true; el.classList.add('off'); setTimeout(() => el.remove(), 400); go(); };
  btn.addEventListener('click', enter);
  const tick = () => {
    const el_ = performance.now() - t0, p = Math.min(1, el_ / DUR);
    fill.style.width = (p * 100).toFixed(1) + '%';
    if (p < 1) { txt.textContent = 'CARGANDO LOBBY… ' + Math.round(p * 100) + '% · ' + Math.max(1, Math.ceil((DUR - el_) / 1000)) + ' s'; requestAnimationFrame(tick); return; }
    if (!stepsDone) { txt.textContent = 'TERMINANDO…'; requestAnimationFrame(tick); return; }
    txt.textContent = 'ENTRAR AL LOBBY'; btn.disabled = false; btn.classList.add('ready'); setTimeout(enter, 600);
  };
  requestAnimationFrame(tick);
  runLobbySteps((label) => { stepEl.textContent = label; }).then(() => {
    stepEl.textContent = 'Lobby listo';
    stepsDone = true;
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

// Recompensa diaria de 7 dias estilo FF
(function ffDaily() {
  const REWARDS = [50, 80, 100, 120, 150, 200, 300];
  const today = () => new Date().toISOString().slice(0, 10);
  let st = { day: 0, last: '' };
  try { st = JSON.parse(localStorage.getItem('dh.daily7') || 'null') || st; } catch (e) {}
  if (st.last === today() || document.getElementById('ff-daily')) return;
  const show = () => {
    if (document.getElementById('ff-daily')) return;
    const day = st.day % 7;
    const el = document.createElement('div');
    el.id = 'ff-daily';
    el.innerHTML = `<div class="box"><h2>RECOMPENSA DIARIA</h2><small>Entra cada día y gana más monedas</small>
      <div class="days">${REWARDS.map((r, i) => `<div class="day ${i < day ? 'done' : i === day ? 'today' : ''}"><b>●</b>Día ${i + 1}<br>${r}</div>`).join('')}</div>
      <button type="button">RECLAMAR</button></div>`;
    document.body.appendChild(el);
    el.querySelector('button').onclick = async () => {
      let added = REWARDS[day];
      try { const d = await claimRewardServer({ type: 'daily7', day }); added = d.added; localStorage.setItem('dh.daily7', JSON.stringify({ day: st.day + 1, last: today() })); } catch (e) { el.querySelector('.box').innerHTML = '<h2>Ya reclamado</h2><button type="button">OK</button>'; el.querySelector('button').onclick = () => el.remove(); return; }
      el.querySelector('.box').innerHTML = `<h2>★ FELICIDADES</h2><p>Ganaste <b>● ${added} monedas</b></p><button type="button">OK</button>`;
      el.querySelector('button').onclick = () => el.remove();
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
    const lvl = Math.min(50, Math.floor(xp / 200) + 1);
    const el = document.createElement('div');
    el.id = 'ff-pass';
    el.style.cssText = 'position:absolute;left:12px;bottom:86px;z-index:6;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#fff;padding:8px 12px;border-radius:4px;font-weight:800;font-size:13px';
    el.innerHTML = `★ PASE DE TEMPORADA<br><span style="color:#c7ff3d">Nivel ${lvl}/50</span><div style="height:6px;background:rgba(255,255,255,.2);margin-top:5px"><div style="height:100%;width:${lvl * 2}%;background:#c7ff3d"></div></div>`;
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
    let el = document.getElementById('ff-coins');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ff-coins';
      el.style.cssText = 'position:absolute;top:10px;right:12px;z-index:7;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#c7ff3d;padding:6px 14px;border-radius:20px;font-weight:900';
      menu.appendChild(el);
    }
    el.textContent = `● ${coins}`;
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
    btn.style.cssText = 'position:absolute;top:52px;right:12px;z-index:7;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#fff;padding:6px 14px;border-radius:20px;font-weight:900;cursor:pointer';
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
        return `<div style="border:1px solid rgba(245,185,33,.35);border-radius:4px;padding:10px;margin:8px 0;background:rgba(13,20,40,.8)"><b>${e.status || 'partida'}</b> · ${fecha}<br><small>⏱ ${Math.round((e.time || 0) / 60)} min · 🧟 ${e.kills || 0} eliminados · 📅 Día ${e.days || 1} · 🏅 ${e.rpDelta > 0 ? '+' : ''}${e.rpDelta || 0} PR</small></div>`;
      }).join('') || '<p>Aún no tienes partidas registradas. ¡Juega tu primera!</p>';
      el.innerHTML = `<button id="dh-hub-x" style="background:#c7ff3d;border:0;font-weight:900;padding:8px 16px;border-radius:4px;cursor:pointer">← VOLVER</button>
        <h2 style="color:#c7ff3d;letter-spacing:2px">CENTRO DEAD HORIZON</h2>
        <h3 style="color:#c7ff3d">📜 HISTORIAL DE PARTIDAS</h3>${rows}
        <h3 style="color:#c7ff3d">★ EVENTOS ACTIVOS</h3>
        <div style="border:1px solid rgba(245,185,33,.35);border-radius:4px;padding:10px;margin:8px 0;background:rgba(13,20,40,.8)"><b>🎁 Recompensa diaria de 7 días</b><br><small>Entra cada día al lobby y reclama tus monedas.</small></div>
        <div style="border:1px solid rgba(245,185,33,.35);border-radius:4px;padding:10px;margin:8px 0;background:rgba(13,20,40,.8)"><b>📅 Misiones diarias</b><br><small>Completa las misiones del día desde el botón Diarias.</small></div>
        <div style="border:1px solid rgba(245,185,33,.35);border-radius:4px;padding:10px;margin:8px 0;background:rgba(13,20,40,.8)"><b>🏆 Desafío semanal</b><br><small>Modificador rotativo en la selección de modos.</small></div>
        <h3 style="color:#c7ff3d">🔔 NOTIFICACIONES</h3><div id="dh-hub-mail"><p>Cargando correo…</p></div>`;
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
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (!menu || !menu.classList.contains('active') || document.getElementById('dh-extras-btn')) return;
    clearInterval(iv);
    const btn = document.createElement('button');
    btn.id = 'dh-extras-btn'; btn.type = 'button'; btn.textContent = '◎ Ruleta';
    btn.style.cssText = 'position:absolute;top:132px;right:12px;z-index:7;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#fff;padding:6px 14px;border-radius:20px;font-weight:900;cursor:pointer';
    menu.appendChild(btn);
    btn.onclick = () => {
      document.getElementById('dh-extras')?.remove();
      const el = document.createElement('div');
      el.id = 'dh-extras';
      el.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6)'; el.innerHTML='<div class="dm-card" style="max-height:88vh;overflow-y:auto;text-align:center">'+el.innerHTML+'</div>';
      el.innerHTML = `<button id="dh-ex-x" style="background:#c7ff3d;border:0;font-weight:900;padding:8px 16px;border-radius:4px;cursor:pointer;float:left">← VOLVER</button>
        <h2 style="color:#c7ff3d">◎ RULETA DE LA SUERTE</h2>
        <div id="dh-wheel" style="width:190px;height:190px;margin:18px auto;border-radius:50%;border:8px solid #ffd453;background:conic-gradient(#8ee63a 0 45deg,#ffd453 45deg 90deg,#3dd6ff 90deg 135deg,#ff4d5e 135deg 180deg,#b06bff 180deg 225deg,#ffb020 225deg 270deg,#2ee6a8 270deg 315deg,#f2f5fb 315deg 360deg);display:flex;align-items:center;justify-content:center;color:#0b1020;font-weight:900;font-size:28px;box-shadow:0 0 34px rgba(255,212,83,.55)">◎</div>
        <button id="dh-spin" style="background:#c7ff3d;border:0;font-weight:900;padding:14px 34px;border-radius:6px;cursor:pointer;font-size:18px">GIRAR GRATIS</button>
        <p id="dh-spin-msg"></p>
        <h3 style="color:#c7ff3d">★ MASCOTA</h3><p id="dh-pet"></p>
        <button id="dh-pet-btn" style="background:rgba(255,255,255,.12);color:#fff;border:1px solid #2b4a3f;font-weight:900;padding:10px 20px;border-radius:6px;cursor:pointer">CAMBIAR MASCOTA</button>
        <h3 style="color:#c7ff3d">✉ CANJEAR CÓDIGO</h3>
        <input id="dh-code" placeholder="Código" style="padding:12px;border-radius:6px;border:1px solid #2b4a3f;background:#0d1428;color:#fff;text-align:center">
        <button id="dh-code-btn" style="background:#c7ff3d;border:0;font-weight:900;padding:12px 20px;border-radius:6px;cursor:pointer">CANJEAR</button>
        <p id="dh-code-msg"></p>
        <h3 style="color:#c7ff3d">★ EVENTOS</h3><div id="dh-events"><p>Cargando…</p></div>`;
      document.body.appendChild(el);
      el.querySelector('#dh-ex-x').onclick = () => el.remove();
      const pets = ['Perro callejero', 'Cuervo', 'Lobo', 'Búho'];
      let pet = Number(localStorage.getItem('dh.pet') || 0);
      const showPet = () => { el.querySelector('#dh-pet').textContent = pets[pet % pets.length] + ' te acompaña en el lobby.'; };
      showPet();
      el.querySelector('#dh-pet-btn').onclick = () => { pet++; localStorage.setItem('dh.pet', pet); showPet(); };
      el.querySelector('#dh-spin').onclick = async () => {
        el.querySelector('#dh-wheel').style.transition = 'transform 1.2s';
        el.querySelector('#dh-wheel').style.transform = 'rotate(' + (720 + Math.random() * 360) + 'deg)';
        try { const d = await claimRewardServer({ type: 'wheel' }); setTimeout(() => { el.querySelector('#dh-spin-msg').textContent = '¡Ganaste ' + d.added + ' monedas!'; }, 1250); }
        catch (e) { el.querySelector('#dh-spin-msg').textContent = e.message; }
      };
      el.querySelector('#dh-code-btn').onclick = async () => {
        const code = el.querySelector('#dh-code').value.trim().toUpperCase();
        try { const d = await claimRewardServer({ type: 'code', code }); el.querySelector('#dh-code-msg').textContent = '+' + d.added + ' monedas'; }
        catch (e) { el.querySelector('#dh-code-msg').textContent = e.message; }
      };
      fetch(getApiBase() + '/api/events').then((r) => r.json()).then((d) => {
        const box = el.querySelector('#dh-events'); if (!box) return;
        box.textContent=''; if ((d.events||[]).length) { for (const e of d.events) { const p=document.createElement('p'); const b=document.createElement('b'); b.textContent=e.title||''; p.append(b, document.createTextNode(' — '+(e.description||'')+' ★'+(Number(e.gold)||0))); box.appendChild(p); } } else box.textContent='Sin eventos activos. Créarlos desde tu app Admin.';
      }).catch(() => {});
    };
  }, 800);
  setTimeout(() => clearInterval(iv), 120000);
})();

// Pase de temporada con niveles y recompensas reclamables
(function dhPass() {
  const iv = setInterval(() => {
    const menu = document.getElementById('screen-menu');
    if (!menu || !menu.classList.contains('active') || document.getElementById('dh-pass-btn')) return;
    clearInterval(iv);
    const btn = document.createElement('button');
    btn.id = 'dh-pass-btn'; btn.type = 'button'; btn.textContent = '★ Pase';
    btn.style.cssText = 'position:absolute;top:172px;right:12px;z-index:7;background:rgba(13,20,40,.92);border:1px solid #2b4a3f;color:#fff;padding:6px 14px;border-radius:20px;font-weight:900;cursor:pointer';
    menu.appendChild(btn);
    btn.onclick = () => {
      document.getElementById('dh-pass')?.remove();
      let xp = 0;
      try { xp = Number(JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1') || '{}').bonusXp || 0); } catch (e) {}
      const level = Math.min(50, Math.floor(xp / 200) + 1);
      const claimed = JSON.parse(localStorage.getItem('dh.passClaimed') || '[]');
      const el = document.createElement('div');
      el.id = 'dh-pass';
      el.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6)';
      let rows = '';
      for (let i = 1; i <= 10; i++) {
        const reward = i * 50;
        const can = level >= i && !claimed.includes(i);
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;border:1px solid rgba(245,185,33,.4);border-radius:6px;padding:12px;margin:8px 0;background:rgba(13,20,40,.9)"><span><b>Nivel ${i}</b> · ● ${reward}</span><button data-lv="${i}" ${can ? '' : 'disabled'} style="background:${can ? '#f5b921' : '#555'};border:0;font-weight:900;padding:10px 18px;border-radius:6px;cursor:pointer">${claimed.includes(i) ? 'RECLAMADO' : can ? 'RECLAMAR' : 'BLOQUEADO'}</button></div>`;
      }
      el.innerHTML = `<div class="dm-card" style="max-height:88vh;overflow-y:auto;width:min(92vw,460px)"><button id="dh-pass-x" style="background:#c7ff3d;border:0;font-weight:900;padding:8px 16px;border-radius:4px;cursor:pointer">← VOLVER</button>
        <h2 style="color:#c7ff3d;text-align:center">★ PASE DE TEMPORADA</h2>
        <p style="text-align:center">Tu nivel: <b style="color:#c7ff3d">${level}</b> · XP ${xp}</p>${rows}
        <h3 style="color:#c7ff3d">★ EMOTES</h3><p style="font-size:30px;text-align:center;letter-spacing:14px">★ ◎ ▲ ● ✚ ♪</p>
        <h3 style="color:#c7ff3d">◎ LABORATORIO</h3><p>Mejora tus armas jugando: cada nivel de pase da monedas para cofres y equipo.</p></div>`;
      document.body.appendChild(el);
      el.querySelector('#dh-pass-x').onclick = () => el.remove();
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-lv]'); if (!b || b.disabled) return;
        const lv = Number(b.dataset.lv); b.disabled = true;
        try { await claimRewardServer({ type: 'pass', level: lv }); claimed.push(lv); localStorage.setItem('dh.passClaimed', JSON.stringify(claimed)); b.textContent = 'RECLAMADO'; b.style.background = '#555'; }
        catch (err) { b.textContent = err.message; }
      });
    };
  }, 800);
  setTimeout(() => clearInterval(iv), 120000);
})();
