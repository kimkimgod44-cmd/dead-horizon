// CLONE XIT - Lobby: identidad única, perfil, amigos, estadísticas, rango, armas, ajustes y sala
import { WEAPONS, CHARACTERS } from './config.js';
import { LobbyPreview } from './lobby-preview.js';
import { MELEE_WEAPONS } from './melee.js';

const K_IDENTITY = 'cloneXit.identity.v1';
const K_STATS = 'cloneXit.stats.v1';
const K_WEAPONS = 'cloneXit.weaponsSeen.v1';
const K_FRIENDS = 'cloneXit.friends.v1';
const K_LEADER = 'cloneXit.leaderboard.v2';
const K_MODE = 'deadHorizon.gameMode.v1';
const K_SHOWFPS = 'cloneXit.showFps';

const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ID_RE = /^CX-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
// Acepta también IDs personalizados (letras y números mezclados, distinguen mayúsculas)
const ID_ANY_RE = /^CX-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/;
const NICK_RE = /^[A-Za-z0-9_.-]{3,16}$/;
const NAME_RE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 ._-]{2,19}$/;
const RESERVED = ['admin', 'administrador', 'moderador', 'mod', 'soporte', 'sistema', 'system', 'clonexit', 'clone_xit', 'server', 'servidor', 'null', 'undefined', 'user'];

export const RANKS = [
  { id: 'novato', name: 'Novato', xp: 0, icon: '🪖' },
  { id: 'superviviente', name: 'Superviviente', xp: 500, icon: '🛡️' },
  { id: 'veterano', name: 'Veterano', xp: 2000, icon: '⭐' },
  { id: 'cazador', name: 'Cazador de Hordas', xp: 5000, icon: '🎯' },
  { id: 'elite', name: 'Élite', xp: 10000, icon: '💠' },
  { id: 'leyenda', name: 'Leyenda del Apocalipsis', xp: 20000, icon: '👑' }
];

const CLASS_ICON = { Pistola: '🔫', Subfusil: '🔫', Fusil: '🔫', Escopeta: '🔫', Francotirador: '🎯', Ametralladora: '💥', 'Cuerpo a cuerpo': '🔪' };

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* sin datos */ }
  return fallback;
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* sin almacenamiento */ }
}
function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min ${s} s`;
}
function generateId() {
  const bytes = new Uint8Array(8);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
  const chars = Array.from(bytes, (b) => ID_ALPHABET[b % ID_ALPHABET.length]).join('');
  return `CX-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

export class LobbySystem {
  constructor(game) {
    this.game = game;
    this.mode = localStorage.getItem(K_MODE) || 'solo';
    this.apiBase = localStorage.getItem('deadHorizon.apiUrl') || 'https://zombi-servidor.onrender.com';
    this.identity = this._loadIdentity();
    this.stats = this._loadStats();
    this.weaponsSeen = readJSON(K_WEAPONS, {});
    this.friends = readJSON(K_FRIENDS, []);
    this.leaderboard = this._loadLeaderboard();
    this.activeRoom = null;
    this._wpFilter = 'Todas';
    this._tickTimer = 0;

    this._patchShowScreen();
    this._bindEvents();
    this._bindSettings();
    this.renderLobby();
    this.renderSettingsAccount();
    this.applyShowFps(localStorage.getItem(K_SHOWFPS) !== '0');
    this._renderModeState();
    try {
      this.preview = new LobbyPreview(game, document.getElementById('lobby-preview'), document.getElementById('lobby-fallback'));
    } catch (error) {
      console.warn('Vista previa 3D no disponible:', error);
      const fb = document.getElementById('lobby-fallback');
      if (fb) fb.hidden = false;
    }
    setTimeout(() => this.verifyPending(), 2500);
    setTimeout(() => this.syncFriends(), 3500);
  }

  // ------------------------------------------------------------------ datos
  _loadIdentity() {
    let data = readJSON(K_IDENTITY, null);
    // ID personalizado: abre el juego una vez con ?id=CX-XXXX-XXXX en la dirección
    const forced = new URLSearchParams(window.location.search).get('id');
    if (forced && ID_ANY_RE.test(forced) && (!data || data.id !== forced)) {
      data = Object.assign(data || {
        name: 'Superviviente', nick: 'USER' + String(Math.floor(1000 + Math.random() * 9000)),
        createdAt: Date.now(), pending: { name: true, nick: true }
      }, { id: forced });
      writeJSON(K_IDENTITY, data);
    }
    if (!data || !ID_ANY_RE.test(data.id || '')) {
      const old = readJSON('deadHorizon.userProfile.v1', null);
      data = {
        id: generateId(),
        name: old && NAME_RE.test(old.name || '') ? old.name : 'Superviviente',
        nick: 'USER' + String(Math.floor(1000 + Math.random() * 9000)),
        createdAt: Date.now(),
        pending: { name: true, nick: true }
      };
      writeJSON(K_IDENTITY, data);
    }
    return data;
  }

  _loadStats() {
    const base = { matches: 0, deaths: 0, victories: 0, kills: 0, days: 0, maxDays: 1, bestKills: 0, timeTotal: 0, maxTime: 0, distance: 0 };
    let s = readJSON(K_STATS, null);
    if (!s) {
      const old = readJSON('deadHorizon.userProfile.v1', null);
      s = { ...base };
      if (old) {
        s.kills = old.totalKills || 0;
        s.maxDays = old.maxDays || 1;
        s.maxTime = old.maxTimeSeconds || 0;
        s.timeTotal = old.maxTimeSeconds || 0;
        s.matches = old.matchesPlayed || 0;
      }
      writeJSON(K_STATS, s);
    }
    return { ...base, ...s };
  }

  _loadLeaderboard() {
    // Solo jugadores reales: se descartan los datos de demostración que pudieran haberse guardado
    const saved = readJSON(K_LEADER, null);
    if (Array.isArray(saved)) return saved.filter((e) => e && !e.demo);
    return [];
  }

  get xp() {
    const s = this.stats;
    return Math.floor(s.kills * 10 + s.days * 100 + Math.floor(s.timeTotal / 60) * 5 + s.victories * 500);
  }

  get rank() {
    let current = RANKS[0], index = 0;
    RANKS.forEach((r, i) => { if (this.xp >= r.xp) { current = r; index = i; } });
    return { ...current, index, next: RANKS[index + 1] || null };
  }

  getId() { return this.identity.id; }

  // ------------------------------------------------------------------ pantallas
  _patchShowScreen() {
    const original = this.game.showScreen.bind(this.game);
    this.game.showScreen = (name) => {
      original(name);
      this.onScreen(name);
    };
  }

  onScreen(name) {
    if (name === 'menu') this.renderLobby();
    else if (name === 'profile') this.renderProfile();
    else if (name === 'friends') this.renderFriends();
    else if (name === 'stats') this.renderStats();
    else if (name === 'rank') this.renderRank();
    else if (name === 'weapons') this.renderWeapons();
    else if (name === 'leaderboard') this._renderLeaderboard();
    else if (name === 'lobby') { this._renderLobbyState(); this._hookMp(); if (this._mp()) this._mp().listRooms(); }
    else if (name === 'settings') this.renderSettingsAccount();
  }

  _bindEvents() {
    const open = (btn, screen) => document.getElementById(btn)?.addEventListener('click', () => this.game.showScreen(screen));
    open('btn-friends', 'friends');
    open('btn-profile', 'profile');
    open('btn-stats', 'stats');
    open('btn-rank', 'rank');
    open('btn-weapons', 'weapons');
    open('btn-leaderboard', 'leaderboard');
    open('btn-lobby', 'lobby');
    open('btn-settings-profile', 'profile');

    document.getElementById('btn-save-profile')?.addEventListener('click', () => this.saveProfile());
    document.getElementById('btn-copy-id')?.addEventListener('click', () => this.copyId('pf-save-msg'));
    document.getElementById('btn-fr-copy')?.addEventListener('click', () => this.copyId('fr-msg'));
    document.getElementById('btn-fr-add')?.addEventListener('click', () => this.addFriend());
    document.getElementById('fr-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.addFriend(); });
    document.getElementById('fr-recent')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-recent-add]');
      if (!btn) return;
      const input = document.getElementById('fr-input');
      if (input) input.value = btn.dataset.recentAdd;
      this.addFriend();
    });
    document.getElementById('fr-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-remove]');
      if (btn) this.removeFriend(btn.dataset.remove);
    });
    document.getElementById('wp-tabs')?.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-class]');
      if (!tab) return;
      this._wpFilter = tab.dataset.class;
      this.renderWeapons();
    });

    document.querySelectorAll('.btn-lead-filter').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.btn-lead-filter').forEach((b) => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this._renderLeaderboard(e.currentTarget.dataset.sort);
      });
    });
    document.querySelectorAll('.btn-mode-select').forEach((btn) => {
      btn.addEventListener('click', (e) => this.setGameMode(e.currentTarget.dataset.mode));
    });
    document.getElementById('btn-create-room')?.addEventListener('click', () => {
      const mp = this._mp();
      if (!mp) return this.toast('Conectando con el servidor... intenta de nuevo en unos segundos.');
      mp.createRoom();
    });
    document.getElementById('btn-join-room')?.addEventListener('click', () => {
      const mp = this._mp();
      if (!mp) return this.toast('Conectando con el servidor... intenta de nuevo en unos segundos.');
      const code = window.prompt('Introduce el código de sala (ej. CX-AB3F-7KQ2):');
      if (code && code.trim()) mp.joinRoom(code);
    });
    this._initChat();
    document.getElementById('btn-open-chat')?.addEventListener('click', () => {
      const box = document.getElementById('lobby-chat-box');
      if (!box) return;
      box.hidden = !box.hidden;
      if (!box.hidden) { this._hookMp(); this._setChatTab(this.chatTab || 'global'); }
    });
    document.getElementById('btn-close-chat')?.addEventListener('click', () => {
      const box = document.getElementById('lobby-chat-box');
      if (box) box.hidden = true;
    });
    document.getElementById('btn-room-start')?.addEventListener('click', () => {
      const mp = this._mp();
      if (!mp) return this.toast('Conectando con el servidor... intenta de nuevo en unos segundos.');
      if (!this.activeRoom) return this.toast('Crea o únete a una sala primero.');
      mp.startRoom();
    });
    document.getElementById('btn-refresh-worlds')?.addEventListener('click', () => {
      const mp = this._mp();
      if (mp) mp.listRooms();
    });
    document.getElementById('lobby-worlds')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-join-room]');
      if (btn && this._mp()) this._mp().joinRoom(btn.dataset.joinRoom);
    });
    const sendChat = () => {
      const input = document.getElementById('room-chat-input');
      if (!input || !input.value.trim()) return;
      if (!this.activeRoom) return this.toast('Únete a una sala para chatear.');
      if (this._mp()) this._mp().sendChat(input.value);
      input.value = '';
    };
    document.getElementById('btn-room-chat-send')?.addEventListener('click', sendChat);
    document.getElementById('room-chat-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChat(); });
  }

  // ------------------------------------------------------------ salas-mundo y chat
  _mp() {
    return this.game && this.game.multiplayer ? this.game.multiplayer : null;
  }

  _myName() {
    try {
      const u = JSON.parse(localStorage.getItem('deadHorizon.authUser')) || {};
      if (u.username) return u.username;
    } catch (e) { /* sin sesión */ }
    return this.identity ? this.identity.nick : '';
  }

  _initChat() {
    if (this._chatInit) return;
    this._chatInit = true;
    this.chatTab = 'global';
    this.chatFriend = null;
    this.chatGlobal = [];
    this.chatDms = {};   // amigo (minúsculas) -> mensajes
    this.unread = {};    // amigo (minúsculas) -> no leídos
    const $ = (id) => document.getElementById(id);
    $('tab-chat-global')?.addEventListener('click', () => this._setChatTab('global'));
    $('tab-chat-friends')?.addEventListener('click', () => this._setChatTab('friends'));
    $('friend-chat-select')?.addEventListener('change', (e) => {
      this.chatFriend = e.target.value || null;
      if (this.chatFriend) {
        delete this.unread[this.chatFriend.toLowerCase()];
        if (this._mp()) this._mp().dmHistory(this.chatFriend);
      }
      this._renderChat();
    });
    const send = () => {
      const input = $('chat-input');
      if (!input || !input.value.trim()) return;
      const mp = this._mp();
      if (!mp) return this.toast('Conectando con el servidor...');
      if (this.chatTab === 'global') {
        mp.globalChat(input.value);
      } else {
        if (!this.chatFriend) return this.toast('Elige un amigo con apodo para chatear.');
        mp.dm(this.chatFriend, input.value);
      }
      input.value = '';
    };
    $('btn-chat-send')?.addEventListener('click', send);
    $('chat-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
    this._setChatTab('global');
  }

  _setChatTab(tab) {
    this.chatTab = tab;
    const g = document.getElementById('tab-chat-global');
    const f = document.getElementById('tab-chat-friends');
    if (g) g.className = 'btn' + (tab === 'global' ? ' primary' : '');
    if (f) f.className = 'btn' + (tab === 'friends' ? ' primary' : '');
    const pick = document.getElementById('friend-chat-pick');
    if (pick) pick.hidden = tab !== 'friends';
    if (tab === 'friends') this._renderFriendPick();
    this._renderChat();
  }

  _renderFriendPick() {
    const sel = document.getElementById('friend-chat-select');
    if (!sel) return;
    const friends = (this.friends || []).filter((f) => f.nick);
    sel.innerHTML = friends.length
      ? friends.map((f) => `<option value="${esc(f.nick)}"${this.chatFriend === f.nick ? ' selected' : ''}>${esc(f.nick)}${this.unread[f.nick.toLowerCase()] ? ' (' + this.unread[f.nick.toLowerCase()] + ' nuevos)' : ''}</option>`).join('')
      : '<option value="">Agrega amigos por apodo para chatear</option>';
    if (!this.chatFriend && friends.length) {
      this.chatFriend = friends[0].nick;
      if (this._mp()) this._mp().dmHistory(this.chatFriend);
    }
    this._updateUnreadBadge();
  }

  _updateUnreadBadge() {
    const total = Object.values(this.unread || {}).reduce((a, b) => a + b, 0);
    const badge = document.getElementById('chat-unread');
    if (badge) { badge.textContent = String(total); badge.hidden = total === 0; }
  }

  _renderChat() {
    const log = document.getElementById('chat-log');
    if (!log) return;
    const list = this.chatTab === 'global'
      ? (this.chatGlobal || [])
      : (this.chatFriend ? ((this.chatDms || {})[this.chatFriend.toLowerCase()] || []) : []);
    if (!list.length) {
      log.innerHTML = '<p class="fr-empty">' + (this.chatTab === 'global' ? 'Aún no hay mensajes en el chat global.' : 'Sin mensajes todavía.') + '</p>';
      return;
    }
    log.innerHTML = '';
    for (const m of list) this._chatLineTo(log, m.from + ': ' + m.text, m.mine);
    log.scrollTop = log.scrollHeight;
  }

  _chatLineTo(log, text, mine) {
    const div = document.createElement('div');
    div.style.margin = '3px 0';
    div.style.color = mine ? '#9be38b' : '#e5ede3';
    div.textContent = text;
    log.appendChild(div);
  }

  _hookMp() {
    const mp = this._mp();
    if (!mp || this._mpHooked) return;
    this._mpHooked = true;
    this._initChat();
    this._hookRooms();
    mp.on('global_history', (m) => { this.chatGlobal = (m.messages || []).map((x) => ({ from: x.username, text: x.text, mine: x.username === this._myName() })); if (this.chatTab === 'global') this._renderChat(); });
    mp.on('global_chat', (m) => {
      this.chatGlobal.push({ from: m.username, text: m.text, mine: m.username === this._myName() });
      if (this.chatGlobal.length > 50) this.chatGlobal.shift();
      if (this.chatTab === 'global') this._renderChat();
    });
    mp.on('dm_history', (m) => {
      const key = String(m.with || '').toLowerCase();
      this.chatDms[key] = (m.messages || []).map((x) => ({ from: x.from, text: x.text, mine: x.from.toLowerCase() === this._myName().toLowerCase() }));
      if (this.chatTab === 'friends' && this.chatFriend && this.chatFriend.toLowerCase() === key) this._renderChat();
    });
    mp.on('dm', (m) => {
      const me = this._myName().toLowerCase();
      const mine = m.from.toLowerCase() === me;
      const other = mine ? m.to : m.from;
      const key = other.toLowerCase();
      (this.chatDms[key] = this.chatDms[key] || []).push({ from: m.from, text: m.text, mine });
      if (!mine) {
        const open = this.chatTab === 'friends' && this.chatFriend && this.chatFriend.toLowerCase() === key;
        if (open) {
          this._renderChat();
        } else {
          this.unread[key] = (this.unread[key] || 0) + 1;
          this._updateUnreadBadge();
          this.toast('💬 ' + m.from + ': ' + m.text, 4500);
        }
      } else if (this.chatTab === 'friends' && this.chatFriend && this.chatFriend.toLowerCase() === key) {
        this._renderChat();
      }
    });
    mp.on('dm_error', (m) => this.toast(m.error || 'No se pudo enviar el mensaje.'));
  }

  _hookRooms() {
    const mp = this._mp();
    if (!mp) return;
    mp.on('room_joined', (m) => {
      this.activeRoom = { code: m.code, host: m.host, players: m.players };
      this._renderLobbyState();
      this._chatLine('Entraste a la sala ' + m.code, true);
      this.toast('Sala: ' + m.code);
    });
    mp.on('room_left', () => {
      this.activeRoom = null;
      this._renderLobbyState();
      this._chatLine('Saliste de la sala', true);
    });
    mp.on('room_list', (m) => this._renderWorlds(m.rooms || []));
    mp.on('room_error', (m) => this.toast(m.error || 'No se pudo entrar a la sala.'));
    mp.on('chat', (m) => this._chatLine(m.username + ': ' + m.text));
  }

  _renderWorlds(rooms) {
    const box = document.getElementById('lobby-worlds');
    if (!box) return;
    if (!rooms.length) {
      box.innerHTML = '<p class="fr-empty">No hay salas activas. Crea una y aparecerá aquí.</p>';
      return;
    }
    box.innerHTML = rooms.map((r) => {
      const mine = this.activeRoom && this.activeRoom.code === r.code;
      const action = mine
        ? '<span class="fr-empty">Tu sala</span>'
        : (r.count < 8 ? `<button class="btn" data-join-room="${esc(r.code)}" type="button">UNIRSE</button>` : '<span class="fr-empty">Llena</span>');
      return `<div class="fr-row">
        <span class="fr-avatar">🌐</span>
        <div class="fr-info"><b>${esc(r.code)}</b><small>${r.count} jugador(es): ${esc((r.names || []).join(', '))}</small></div>
        ${action}
      </div>`;
    }).join('');
  }

  _chatLine(text, system = false) {
    const log = document.getElementById('room-chat-log');
    if (!log) return;
    const div = document.createElement('div');
    div.style.margin = '2px 0';
    div.style.color = system ? '#9be38b' : '#e5ede3';
    div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  toast(text, ms = 3200) {
    const d3 = this.game.depth3;
    if (d3 && d3.showToast) d3.showToast(text, ms);
  }

  // ------------------------------------------------------------------ lobby
  renderLobby() {
    const id = this.identity;
    const set = (el, text) => { const n = document.getElementById(el); if (n) n.textContent = text; };
    set('lobby-nick', id.nick);
    set('lobby-name', id.name);
    set('lobby-id', id.id);
    const rank = this.rank;
    set('lobby-rank-chip', `${rank.icon} ${rank.name.toUpperCase()}`);
    const badge = document.getElementById('friends-badge');
    if (badge) {
      badge.textContent = String(this.friends.length);
      badge.hidden = this.friends.length === 0;
    }
    this._renderModeState();
  }

  setGameMode(mode) {
    this.mode = mode;
    try { localStorage.setItem(K_MODE, mode); } catch (e) { /* sin almacenamiento */ }
    this._renderModeState();
    this.toast(mode === 'multiplayer' ? 'Modo Multijugador Cooperativo seleccionado' : 'Modo Solitario seleccionado');
  }

  _renderModeState() {
    document.querySelectorAll('.btn-mode-select').forEach((b) => b.classList.toggle('active', b.dataset.mode === this.mode));
    const indicator = document.getElementById('menu-mode-indicator');
    if (indicator) {
      indicator.textContent = this.mode === 'multiplayer' ? '👥 MODO MULTIJUGADOR' : '👤 MODO SOLITARIO';
      indicator.className = 'mode-badge ' + this.mode;
    }
    const multiBox = document.getElementById('lobby-multi-box');
    if (multiBox) multiBox.style.display = this.mode === 'multiplayer' ? 'block' : 'none';
  }

  _renderLobbyState() {
    this._hookMp();
    const st = document.querySelector('#lobby-room-host b');
    if (st) {
      const mp = this._mp();
      st.textContent = this.activeRoom ? 'En sala' : (mp && mp.isConnected ? 'Conectado' : 'Desconectado');
    }
    this._renderModeState();
    if (!this.activeRoom) return;
    const roomEl = document.getElementById('lobby-room-code');
    const hostEl = document.getElementById('lobby-room-host');
    const list = document.getElementById('lobby-players-list');
    if (roomEl) roomEl.textContent = this.activeRoom.code;
    if (hostEl) hostEl.textContent = 'Líder: ' + this.activeRoom.host;
    if (list) {
      list.innerHTML = [...new Set(this.activeRoom.players)].map((p) => `<div class="lobby-player-slot"><span class="slot-dot ${p.includes('...') ? 'waiting' : 'ready'}"></span><b>${esc(p)}</b></div>`).join('');
    }
  }

  // ------------------------------------------------------------------ identidad
  validateField(field, value) {
    value = String(value || '').trim();
    if (field === 'nick') {
      if (!NICK_RE.test(value)) return 'El apodo debe tener 3-16 caracteres: letras, números, _ . -';
    } else if (!NAME_RE.test(value)) {
      return 'El nombre debe tener 3-20 caracteres (letras, números, espacios, . _ -)';
    }
    const plain = value.toLowerCase().replace(/[\s._-]/g, '');
    if (RESERVED.some((r) => plain === r.replace(/[\s._-]/g, ''))) return 'Ese texto está reservado';
    return '';
  }

  async checkAvailable(field, value) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 4000);
    try {
      const url = `${this.apiBase}/api/identity/check?field=${encodeURIComponent(field)}&value=${encodeURIComponent(value)}&id=${encodeURIComponent(this.identity.id)}`;
      const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      return { available: !!json.available, offline: false };
    } catch (error) {
      return { available: true, offline: true };
    } finally {
      clearTimeout(timer);
    }
  }

  async saveProfile() {
    const nickInput = document.getElementById('pf-nick-input');
    const nameInput = document.getElementById('pf-name-input');
    const msg = document.getElementById('pf-save-msg');
    const nickMsg = document.getElementById('pf-nick-msg');
    const nameMsg = document.getElementById('pf-name-msg');
    const btn = document.getElementById('btn-save-profile');
    const show = (el, text, bad) => { if (el) { el.textContent = text; el.classList.toggle('bad', !!bad); el.classList.toggle('ok', !bad && !!text); } };
    show(msg, ''); show(nickMsg, ''); show(nameMsg, '');

    const next = { nick: nickInput.value.trim(), name: nameInput.value.trim() };
    let invalid = false;
    for (const field of ['nick', 'name']) {
      const err = this.validateField(field, next[field]);
      if (err) { show(field === 'nick' ? nickMsg : nameMsg, err, true); invalid = true; }
    }
    if (invalid) return;

    const changed = ['nick', 'name'].filter((f) => next[f].toLowerCase() !== this.identity[f].toLowerCase() || next[f] !== this.identity[f]);
    if (!changed.length) { show(msg, 'No hay cambios que guardar.'); return; }

    if (btn) btn.disabled = true;
    show(msg, 'Comprobando disponibilidad…');
    let offline = false;
    for (const field of changed) {
      if (next[field].toLowerCase() === this.identity[field].toLowerCase()) continue;
      const result = await this.checkAvailable(field, next[field]);
      if (result.offline) offline = true;
      else if (!result.available) {
        show(field === 'nick' ? nickMsg : nameMsg, field === 'nick' ? 'Ese apodo ya está en uso.' : 'Ese nombre ya está en uso.', true);
        show(msg, '');
        if (btn) btn.disabled = false;
        return;
      }
    }
    for (const field of changed) {
      this.identity[field] = next[field];
      this.identity.pending = { ...(this.identity.pending || {}), [field]: offline };
    }
    writeJSON(K_IDENTITY, this.identity);
    this.claimIdentity();
    this.renderLobby();
    this.renderProfile();
    show(document.getElementById('pf-save-msg'), offline
      ? 'Guardado. Se verificará que sea único cuando haya conexión con el servidor.'
      : 'Perfil actualizado.', false);
    if (btn) btn.disabled = false;
  }

  claimIdentity() {
    try {
      fetch(`${this.apiBase}/api/identity/claim`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: this.identity.id, name: this.identity.name, nick: this.identity.nick })
      }).catch(() => {});
    } catch (e) { /* sin red */ }
  }

  async verifyPending() {
    const p = this.identity.pending || {};
    for (const field of ['nick', 'name']) {
      if (!p[field]) continue;
      const result = await this.checkAvailable(field, this.identity[field]);
      if (result.offline) return;
      if (!result.available) {
        this.toast(`Tu ${field === 'nick' ? 'apodo' : 'nombre'} ya lo usa otro jugador. Cámbialo en Perfil.`, 6000);
        this.identity.pending[field] = false;
        this.identity[field] = field === 'nick' ? 'USER' + Math.floor(1000 + Math.random() * 9000) : 'Superviviente';
        writeJSON(K_IDENTITY, this.identity);
        this.renderLobby();
      } else {
        this.identity.pending[field] = false;
        writeJSON(K_IDENTITY, this.identity);
      }
    }
    if (!(p.nick || p.name)) return;
    this.claimIdentity();
  }

  renderProfile() {
    const id = this.identity;
    const set = (el, text) => { const n = document.getElementById(el); if (n) n.textContent = text; };
    set('pf-nick', id.nick);
    set('pf-id', id.id);
    set('pf-rank', `${this.rank.icon} ${this.rank.name}`);
    const nick = document.getElementById('pf-nick-input');
    const name = document.getElementById('pf-name-input');
    if (nick && document.activeElement !== nick) nick.value = id.nick;
    if (name && document.activeElement !== name) name.value = id.name;
    const pending = id.pending || {};
    const nm = document.getElementById('pf-nick-msg');
    const nmm = document.getElementById('pf-name-msg');
    if (nm && !nm.classList.contains('bad')) { nm.textContent = pending.nick ? 'Pendiente de verificar con el servidor' : ''; nm.classList.remove('ok'); }
    if (nmm && !nmm.classList.contains('bad')) { nmm.textContent = pending.name ? 'Pendiente de verificar con el servidor' : ''; nmm.classList.remove('ok'); }
    const char = this.game.selectedCharacter;
    const av = document.getElementById('pf-avatar');
    if (av && char) av.style.background = `radial-gradient(circle, ${char.shirt}, ${char.pants})`;
  }

  async copyId(msgId) {
    const msg = document.getElementById(msgId);
    try {
      await navigator.clipboard.writeText(this.identity.id);
      if (msg) { msg.textContent = 'ID copiado al portapapeles.'; msg.classList.remove('bad'); msg.classList.add('ok'); }
    } catch (e) {
      window.prompt('Copia tu ID:', this.identity.id);
    }
  }

  renderSettingsAccount() {
    const el = document.getElementById('settings-id');
    if (el) el.textContent = this.identity.id;
  }

  // ------------------------------------------------------------------ amigos
  async addFriend() {
    const input = document.getElementById('fr-input');
    const msg = document.getElementById('fr-msg');
    const say = (t, bad) => { if (msg) { msg.textContent = t; msg.classList.toggle('bad', !!bad); msg.classList.toggle('ok', !bad && !!t); } };
    const raw = (input.value || '').trim();
    if (!raw) { say('Escribe un ID (CX-XXXX-XXXX) o un apodo.', true); return; }
    const asId = raw.toUpperCase();
    const isId = ID_RE.test(asId);
    if (!isId && !NICK_RE.test(raw)) { say('Formato no válido. Usa un ID CX-XXXX-XXXX o un apodo de 3-16 caracteres.', true); return; }
    if ((isId && asId === this.identity.id) || (!isId && raw.toLowerCase() === this.identity.nick.toLowerCase())) { say('No puedes añadirte a ti mismo.', true); return; }
    const key = isId ? asId : raw.toLowerCase();
    if (this.friends.some((f) => f.key === key)) { say('Ya está en tu lista.', true); return; }
    const friend = { key, id: isId ? asId : '', nick: isId ? '' : raw, addedAt: Date.now(), status: 'pendiente' };
    this.friends.push(friend);
    writeJSON(K_FRIENDS, this.friends);
    input.value = '';
    say('Solicitud guardada. Se enviará cuando el servidor esté disponible.');
    this.renderFriends();
    this.renderLobby();
    this.syncFriends();
  }

  removeFriend(key) {
    this.friends = this.friends.filter((f) => f.key !== key);
    writeJSON(K_FRIENDS, this.friends);
    this.renderFriends();
    this.renderLobby();
  }

  async syncFriends() {
    let changed = false;
    for (const f of this.friends) {
      if (f.status !== 'pendiente') continue;
      try {
        const res = await fetch(`${this.apiBase}/api/friends/request`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: this.identity.id, to: f.id || f.nick })
        });
        if (!res.ok) continue;
        const json = await res.json();
        f.status = json.status || 'enviada';
        if (json.id) f.id = json.id;
        if (json.nick) f.nick = json.nick;
        changed = true;
      } catch (e) { return; }
    }
    if (changed) { writeJSON(K_FRIENDS, this.friends); this.renderFriends(); }
  }

  // Lista las cuentas creadas más recientemente (solo nombres) para añadirlas como amigos
  async loadRecentAccounts() {
    const box = document.getElementById('fr-recent');
    if (!box) return;
    let token = null;
    try { token = localStorage.getItem('deadHorizon.authToken'); } catch (e) { /* sin almacenamiento */ }
    if (!token) {
      box.innerHTML = '<p class="fr-empty">Inicia sesión para ver las cuentas recientes.</p>';
      return;
    }
    box.innerHTML = '<p class="fr-empty">Cargando cuentas...</p>';
    try {
      const res = await fetch(`${this.apiBase}/api/users/recent`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudieron cargar las cuentas.');
      const me = (this.identity && this.identity.nick ? this.identity.nick : '').toLowerCase();
      let myName = '';
      try { myName = (JSON.parse(localStorage.getItem('deadHorizon.authUser')) || {}).username || ''; } catch (e) { /* sin datos */ }
      const others = (data.users || []).filter((u) => u.nick && u.nick.toLowerCase() !== myName.toLowerCase() && u.nick.toLowerCase() !== me);
      if (!others.length) {
        box.innerHTML = '<p class="fr-empty">No hay otras cuentas creadas todavía.</p>';
        return;
      }
      box.innerHTML = '<p class="fr-recent-title">Cuentas recientes</p>' + others.map((u) => `
        <div class="fr-row">
          <span class="fr-avatar">👤</span>
          <div class="fr-info"><b>${esc(u.nick)}</b><small>Creada ${esc(new Date(u.createdAt).toLocaleDateString('es-MX'))}</small></div>
          <button class="btn" data-recent-add="${esc(u.nick)}" type="button">AÑADIR</button>
        </div>`).join('');
    } catch (err) {
      box.innerHTML = `<p class="fr-empty">${esc(err.message)}</p>`;
    }
  }

  renderFriends() {
    const set = (id, text) => { const n = document.getElementById(id); if (n) n.textContent = text; };
    set('fr-my-id', this.identity.id);
    const list = document.getElementById('fr-list');
    if (!list) return;
    if (!this.friends.length) {
      list.innerHTML = '<p class="fr-empty">Aún no tienes amigos. Comparte tu ID o añade el de un compañero.</p>';
      return;
    }
    const labels = { pendiente: 'Pendiente de envío', enviada: 'Solicitud enviada', aceptada: 'Amigos', rechazada: 'Rechazada' };
    this.loadRecentAccounts();
    list.innerHTML = this.friends.map((f) => `
      <div class="fr-row">
        <span class="fr-avatar">👤</span>
        <div class="fr-info"><b>${esc(f.nick || f.id)}</b><small>${esc(f.id || 'ID por resolver')}</small></div>
        <span class="fr-status st-${esc(f.status)}">${esc(labels[f.status] || f.status)}</span>
        <button class="btn" data-remove="${esc(f.key)}" type="button">QUITAR</button>
      </div>`).join('');
  }

  // ------------------------------------------------------------------ estadísticas y rango
  renderStats() {
    const s = this.stats;
    const kd = s.deaths > 0 ? (s.kills / s.deaths).toFixed(1) : String(s.kills);
    const cards = [
      ['💀', 'Bajas totales', s.kills],
      ['🏅', 'Mejor partida (bajas)', s.bestKills],
      ['📅', 'Días máximos', s.maxDays],
      ['⏱️', 'Mayor tiempo vivo', fmtTime(s.maxTime)],
      ['🕒', 'Tiempo total jugado', fmtTime(s.timeTotal)],
      ['🎮', 'Partidas jugadas', s.matches],
      ['☠️', 'Muertes', s.deaths],
      ['🚁', 'Extracciones', s.victories],
      ['📈', 'Bajas por muerte', kd],
      ['🧭', 'Distancia recorrida', (s.distance / 1000).toFixed(1) + ' km'],
      ['🔫', 'Armas conseguidas', `${this.ownedCount()} / ${this.allWeapons().length}`],
      ['✨', 'XP total', this.xp]
    ];
    document.getElementById('stats-grid').innerHTML = cards.map(([icon, label, value]) => `
      <div class="st-card"><span class="st-icon">${icon}</span><small>${label}</small><strong>${esc(value)}</strong></div>`).join('');
  }

  renderRank() {
    const r = this.rank;
    const set = (id, text) => { const n = document.getElementById(id); if (n) n.textContent = text; };
    set('rk-emblem', r.icon);
    set('rk-name', r.name);
    set('rk-xp', `${this.xp} XP`);
    const fill = document.getElementById('rk-fill');
    if (r.next) {
      const span = r.next.xp - r.xp;
      const pct = Math.max(0, Math.min(100, ((this.xp - r.xp) / span) * 100));
      if (fill) fill.style.width = pct + '%';
      set('rk-next', `Faltan ${r.next.xp - this.xp} XP para ${r.next.name}`);
    } else {
      if (fill) fill.style.width = '100%';
      set('rk-next', 'Has alcanzado el rango máximo.');
    }
    document.getElementById('rk-ladder').innerHTML = RANKS.map((k, i) => `
      <div class="rk-step ${i < r.index ? 'done' : ''} ${i === r.index ? 'now' : ''}">
        <span class="rk-ico">${k.icon}</span>
        <div><b>${esc(k.name)}</b><small>${k.xp} XP</small></div>
        <span class="rk-state">${i < r.index ? '✔' : i === r.index ? 'ACTUAL' : '🔒'}</span>
      </div>`).join('');
  }

  // ------------------------------------------------------------------ armas
  allWeapons() {
    const list = (WEAPONS || []).map((w) => ({ id: w.id, name: w.name, cls: w.class, damage: w.damage, rate: w.fireRate, mag: w.magazine, melee: false }));
    for (const m of MELEE_WEAPONS) list.push({ id: 'melee:' + m.id, name: m.name, cls: 'Cuerpo a cuerpo', damage: m.damage, rate: m.speed, mag: 0, melee: true });
    return list;
  }

  isOwned(id) {
    return id === 'm1911' || id === 'melee:knife' || !!this.weaponsSeen[id];
  }

  ownedCount() {
    return this.allWeapons().filter((w) => this.isOwned(w.id)).length;
  }

  currentWeaponId() {
    const g = this.game;
    if (g.melee && g.melee.active && g.melee.current) return 'melee:' + g.melee.current.id;
    return g.weapons && g.weapons.current ? g.weapons.current.id : null;
  }

  markWeapon(id) {
    if (!id) return;
    const entry = this.weaponsSeen[id];
    if (!entry) {
      this.weaponsSeen[id] = { first: Date.now(), uses: 1 };
      if (id !== 'm1911' && id !== 'melee:knife') {
        const w = this.allWeapons().find((x) => x.id === id);
        this.toast('Arma conseguida: ' + (w ? w.name : id), 3500);
      }
    } else entry.uses += 1;
    writeJSON(K_WEAPONS, this.weaponsSeen);
  }

  renderWeapons() {
    const all = this.allWeapons();
    const classes = ['Todas', ...Array.from(new Set(all.map((w) => w.cls)))];
    const cur = this.currentWeaponId();
    const tabs = document.getElementById('wp-tabs');
    tabs.innerHTML = classes.map((c) => `<button class="tab ${c === this._wpFilter ? 'active' : ''}" data-class="${esc(c)}" type="button">${esc(c)}</button>`).join('');
    const list = all.filter((w) => this._wpFilter === 'Todas' || w.cls === this._wpFilter);
    const owned = all.filter((w) => this.isOwned(w.id)).length;
    document.getElementById('wp-count').textContent = `${owned} / ${all.length} conseguidas`;
    const eq = all.find((w) => w.id === cur);
    document.getElementById('wp-equipped').textContent = 'Equipada: ' + (eq ? eq.name : 'ninguna en partida');
    document.getElementById('wp-grid').innerHTML = list.map((w) => {
      const own = this.isOwned(w.id);
      const state = w.id === cur ? 'equipped' : own ? 'owned' : 'locked';
      const label = state === 'equipped' ? 'EQUIPADA' : state === 'owned' ? 'CONSEGUIDA' : 'SIN CONSEGUIR';
      const uses = this.weaponsSeen[w.id] ? this.weaponsSeen[w.id].uses : 0;
      return `<div class="wp-card ${state}">
        <span class="wp-icon">${CLASS_ICON[w.cls] || '🔫'}</span>
        <div class="wp-info"><b>${esc(w.name)}</b><small>${esc(w.cls)}${own && w.damage ? ' · Daño ' + w.damage : ''}${own && w.mag ? ' · Cargador ' + w.mag : ''}${uses > 1 ? ' · ' + uses + ' usos' : ''}</small></div>
        <span class="wp-state">${label}</span>
      </div>`;
    }).join('');
  }

  // ------------------------------------------------------------------ ajustes
  _bindSettings() {
    const tabs = document.getElementById('settings-tabs');
    tabs?.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-tab]');
      if (!tab) return;
      tabs.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
      document.querySelectorAll('#screen-settings .tab-pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === tab.dataset.tab));
      const list = document.querySelector('#screen-settings .settings-list');
      if (list) list.scrollTop = 0;
    });
    const g = this.game;
    const radioVol = document.getElementById('opt-radio-volume');
    if (radioVol && g.radio) {
      radioVol.value = String(g.radio.volume);
      radioVol.addEventListener('input', () => {
        g.radio.setVolume(parseFloat(radioVol.value));
        const modalVol = document.getElementById('radio-volume');
        if (modalVol) modalVol.value = radioVol.value;
      });
    }
    const op = document.getElementById('opt-panel-opacity');
    if (op) {
      op.value = String(Math.round((g.panelOpacity ?? 0.55) * 100));
      op.addEventListener('input', () => g.applyPanelOpacity(parseInt(op.value, 10) / 100));
    }
    const th = document.getElementById('opt-fps-threshold');
    if (th) {
      th.value = String(g.fpsThreshold ?? 20);
      th.addEventListener('input', () => {
        g.fpsThreshold = parseInt(th.value, 10);
        try { localStorage.setItem('deadHorizon.fpsThreshold', String(g.fpsThreshold)); } catch (e) { /* sin almacenamiento */ }
        if (typeof g.savePanelConfig === 'function') g.savePanelConfig();
      });
    }
    const showFps = document.getElementById('opt-show-fps');
    if (showFps) {
      showFps.checked = localStorage.getItem(K_SHOWFPS) !== '0';
      showFps.addEventListener('change', () => this.applyShowFps(showFps.checked));
    }
    document.getElementById('btn-logout')?.addEventListener('click', () => {
      if (!window.confirm('¿Cerrar sesión? Tendrás que volver a iniciar sesión.')) return;
      try {
        localStorage.removeItem('deadHorizon.authToken');
        localStorage.removeItem('deadHorizon.authUser');
      } catch (e) { /* sin almacenamiento */ }
      location.reload();
    });
  }

  applyShowFps(show) {
    document.body.classList.toggle('fps-hidden', !show);
    try { localStorage.setItem(K_SHOWFPS, show ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
  }

  // ------------------------------------------------------------------ bucle de juego
  tick(dt) {
    this._tickTimer += dt;
    if (this._tickTimer < 1) return;
    this._tickTimer = 0;
    if (this.game.state === 'playing') this.markWeapon(this.currentWeaponId());
  }

  recordMatchResult(kills, days, timeSeconds, extra = {}) {
    const s = this.stats;
    kills = Math.max(0, Math.floor(kills || 0));
    days = Math.max(1, Math.floor(days || 1));
    timeSeconds = Math.max(0, Math.floor(timeSeconds || 0));
    s.matches += 1;
    s.kills += kills;
    s.days += days;
    s.timeTotal += timeSeconds;
    s.bestKills = Math.max(s.bestKills, kills);
    s.maxDays = Math.max(s.maxDays, days);
    s.maxTime = Math.max(s.maxTime, timeSeconds);
    s.distance += Math.max(0, Math.floor(extra.distance || 0));
    if (extra.victory) s.victories += 1; else s.deaths += 1;
    writeJSON(K_STATS, s);

    this.leaderboard.push({
      name: this.identity.nick, kills, days,
      time: `${Math.floor(timeSeconds / 60)}m ${timeSeconds % 60}s`, timeSec: timeSeconds,
      date: new Date().toLocaleDateString(), self: true
    });
    writeJSON(K_LEADER, this.leaderboard);
    this.renderLobby();
  }

  _renderLeaderboard(sortBy = 'kills') {
    const list = [...this.leaderboard];
    if (sortBy === 'days') list.sort((a, b) => b.days - a.days);
    else if (sortBy === 'time') list.sort((a, b) => (b.timeSec || 0) - (a.timeSec || 0));
    else list.sort((a, b) => b.kills - a.kills);
    const container = document.getElementById('leaderboard-rows');
    if (!container) return;
    container.innerHTML = list.slice(0, 50).map((item, idx) => `
      <div class="lead-row ${idx === 0 ? 'first' : ''} ${item.self && item.name === this.identity.nick ? 'me' : ''}">
        <span class="lead-rank">#${idx + 1}</span>
        <span class="lead-name"><strong>${esc(item.name)}</strong><small>${item.demo ? 'DEMO · ' : ''}${esc(item.date || 'Sector 07')}</small></span>
        <span class="lead-val kills">💀 ${item.kills}</span>
        <span class="lead-val days">📅 ${item.days} d</span>
        <span class="lead-val time">⏱ ${esc(item.time)}</span>
      </div>`).join('');
  }
}
