// CLONE XIT - Lobby: identidad única, perfil, amigos, estadísticas, rango, armas, ajustes y sala
import { WEAPONS, CHARACTERS } from './config.js';
import { LobbyPreview } from './lobby-preview.js';
import { MELEE_WEAPONS } from './melee.js';
import { NetUI } from './net-ui.js';
import { ITEMS } from './items.js';
import { openWeaponPreview } from './weapon-preview.js';
import { AVATARS, getAvatarId, setAvatarId, paintAvatar, fillChatLine, isVerified, verifiedBadge, syncVerified, avatarChip, setSelfNames, verifiedName } from './avatars.js';

const K_IDENTITY = 'cloneXit.identity.v1';
const K_STATS = 'cloneXit.stats.v1';
const K_WEAPONS = 'cloneXit.weaponsSeen.v1';
const K_FRIENDS = 'cloneXit.friends.v1';
const K_LEADER = 'cloneXit.leaderboard.v2';
const K_STREAKS = 'cloneXit.streaks.v1';
const K_ACH = 'cloneXit.achievements.v1';
const K_PEERS = 'cloneXit.peerAchievements.v1';
const K_EXTRA = 'cloneXit.profileExtra.v1';
const K_DUO = 'cloneXit.duoProgress.v1';
const DUO_LEVELS = [0, 100, 250, 500, 900, 1500]; // puntos para cada nivel (6 en total)
const BANNERS = [
  { id: 'default', name: 'Ceniza', css: 'linear-gradient(120deg,#2b3330,#4d5a4f)' },
  { id: 'blood', name: 'Sangre', css: 'linear-gradient(120deg,#3a0f0f,#8a2b1e)' },
  { id: 'toxic', name: 'Tóxico', css: 'linear-gradient(120deg,#1d2b12,#6f9c2a)' },
  { id: 'night', name: 'Noche', css: 'linear-gradient(120deg,#0d1622,#24405e)' },
  { id: 'rust', name: 'Óxido', css: 'linear-gradient(120deg,#2a1b12,#a05a2c)' },
  { id: 'ice', name: 'Escarcha', css: 'linear-gradient(120deg,#122430,#5f8fa8)' }
];

// Logros por rachas largas de victorias
const STREAK_ACHIEVEMENTS = [
  { id: 'streak3', need: 3, name: 'En racha', desc: 'Gana 3 partidas seguidas', icon: '🔥',
    reward: { ammo_pistol: 40, bandage: 2, scrap: 10 } },
  { id: 'streak5', need: 5, name: 'Imparable', desc: 'Gana 5 partidas seguidas', icon: '🔥',
    reward: { ammo_rifle: 60, medkit: 1, electronics: 6, cloth: 8 } },
  { id: 'streak10', need: 10, name: 'Leyenda urbana', desc: 'Gana 10 partidas seguidas', icon: '💀',
    reward: { ammo_rifle: 120, ammo_shotgun: 30, medkit: 2, scrap: 30, fuel_can: 1 } },
  { id: 'streak25', need: 25, name: 'Intocable', desc: 'Gana 25 partidas seguidas', icon: '👑',
    reward: { ammo_rifle: 200, ammo_pistol: 150, ammo_shotgun: 60, medkit: 4, vest_tactical: 1, backpack_expedition: 1 } }
];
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
    this.streaks = readJSON(K_STREAKS, []) || [];
    this.achievements = readJSON(K_ACH, {}) || {};
    this.peerAchievements = readJSON(K_PEERS, {}) || {};
    this.profileExtra = readJSON(K_EXTRA, {}) || { banner: 'default', bio: '', duo: null };
    this.duoProgress = readJSON(K_DUO, {}) || {};
    this.syncStreaksCloud();
    this.syncStatsCloud();
    window.addEventListener('online', () => {
      this.syncStatsCloud();
      this._cloudSaveStats();
    });
    const mp0 = this._mp && this._mp();
    if (mp0 && !this._peerBound) {
      this._peerBound = true;
      mp0.on('peer_achievements', (msg) => this.receiveAchievements(msg));
      mp0.on('duo_invite', (msg) => {
        if (msg.to && msg.to.toLowerCase() !== this.identity.nick.toLowerCase()) return;
        if (msg.accepted) {
          this.profileExtra.duo = { nick: msg.from, id: null, since: Date.now() };
          this.duoData(msg.from);
          writeJSON(K_EXTRA, this.profileExtra);
          this.saveDuoProgress();
          this.renderDuo();
          this.game.depth3?.showToast(`${msg.from} aceptó tu invitación de dúo.`, 4000);
          return;
        }
        this.receiveDuoInvite(msg);
      });
    }
    document.addEventListener('click', (e) => {
      const btn = e.target.closest?.('[data-claim]');
      if (btn) this.claimAchievement(btn.dataset.claim);
      const cmp = e.target.closest?.('[data-compare]');
      if (cmp) this.renderComparison(cmp.dataset.compare);
      const ban = e.target.closest?.('[data-banner]');
      if (ban) {
        this.profileExtra.banner = ban.dataset.banner;
        writeJSON(K_EXTRA, this.profileExtra);
        this.renderProfileExtra();
      }
    });
    this.activeRoom = null;
    window.addEventListener('pagehide', () => this.saveDuoProgress());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.saveDuoProgress();
    });
    this._wpFilter = 'Todas';
    this._tickTimer = 0;

    this._patchShowScreen();
    this._bindEvents();
    this.net = new NetUI(game, this);
    if (game.multiplayer) this.net.attach(game.multiplayer);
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
    setInterval(() => this.syncFriends(), 30000);
    syncVerified(this.apiBase).then(() => { if (this.built !== false) this.renderAvatars(); });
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
    let bonus = 0;
    try { bonus = Number(localStorage.getItem('cloneXit.bonusXp')) || 0; } catch (e) { /* sin datos */ }
    return Math.floor(s.kills * 10 + s.days * 100 + Math.floor(s.timeTotal / 60) * 5 + s.victories * 500 + bonus);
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
    else if (name === 'profile') {
      this.renderProfile();
      if (!this._pendingConflict) document.getElementById('pf-sync-conflict')?.classList.remove('show');
      let pending = false;
      try { pending = localStorage.getItem('deadHorizon.cloudPending') === '1'; } catch (e) { /* sin almacenamiento */ }
      if (!this._token()) this._setSyncStatus('guest');
      else if (pending) this._setSyncStatus('pending');
      else this._setSyncStatus('ok');
    }
    else if (name === 'friends') this.renderFriends();
    else if (name === 'stats') { this.renderStats(); this.syncStatsCloud(); }
    else if (name === 'rank') this.renderRank();
    else if (name === 'weapons') this.renderWeapons();
    else if (name === 'leaderboard') { this._renderLeaderboard(); this._renderStreaks(); this._renderAchievements(); this.syncStreaksCloud(); }
    else if (name === 'lobby') { this._renderModeState(); if (this.net) this.net.onLobbyOpen(); }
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
    document.getElementById('btn-conflict-cloud')?.addEventListener('click', () => this._resolveConflict(true));
    document.getElementById('btn-conflict-local')?.addEventListener('click', () => this._resolveConflict(false));
    document.getElementById('btn-sync-stats')?.addEventListener('click', async () => {
      const btn = document.getElementById('btn-sync-stats');
      const msg = document.getElementById('pf-sync-msg');
      if (!this._token()) {
        if (msg) { msg.textContent = 'Inicia sesión para sincronizar con la nube.'; msg.className = 'pf-msg error'; }
        return;
      }
      if (btn) { btn.disabled = true; btn.textContent = 'SINCRONIZANDO…'; }
      this._setSyncStatus('syncing');
      if (msg) { msg.textContent = ''; msg.className = 'pf-msg'; }
      try {
        await this._cloudSaveStats();
        await this.syncStatsCloud();
        await this._cloudSaveStreaks();
        await this.syncStreaksCloud();
        this.renderStats();
        const now = Date.now();
        try { localStorage.setItem('deadHorizon.lastSyncAt', String(now)); localStorage.removeItem('deadHorizon.cloudPending'); } catch (e) { /* sin almacenamiento */ }
        this._setSyncStatus('ok', now);
        if (msg) { msg.textContent = 'Estadísticas sincronizadas con la nube.'; msg.className = 'pf-msg ok'; }
        this.game.audio?.uiConfirm?.();
      } catch (e) {
        if (msg) { msg.textContent = 'No se pudo sincronizar. Revisa tu conexión.'; msg.className = 'pf-msg error'; }
        this._setSyncStatus('pending');
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'SINCRONIZAR AHORA'; }
      }
    });
    document.getElementById('btn-save-bio')?.addEventListener('click', () => this.saveProfileExtra());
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
      const watch = e.target.closest('[data-watch]');
      if (watch) { this.game.spectator?.watchFriend(watch.dataset.watch); return; }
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

  toast(text, ms = 3200) {
    const d3 = this.game.depth3;
    if (d3 && d3.showToast) d3.showToast(text, ms);
  }

  // ------------------------------------------------------------------ lobby
  renderLobby() {
    const id = this.identity;
    const set = (el, text) => { const n = document.getElementById(el); if (n) n.textContent = text; };
    { const n = document.getElementById('lobby-nick'); if (n) n.innerHTML = verifiedName(id.nick); }
    set('lobby-name', id.name);
    set('lobby-id', id.id);
    this.renderAvatars();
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
    const changed = this.mode !== mode;
    this.mode = mode;
    try { localStorage.setItem(K_MODE, mode); } catch (e) { /* sin almacenamiento */ }
    this._renderModeState();
    if (changed) this.toast(mode === 'multiplayer' ? 'Modo Multijugador Cooperativo seleccionado' : 'Modo Solitario seleccionado');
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
    this._renderModeState();
    if (this.net) this.net.renderRoom();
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

  // Resumen público de logros que se comparte con la sala
  publicAchievements() {
    const unlocked = STREAK_ACHIEVEMENTS.filter((a) => this.achievements[a.id]).map((a) => a.id);
    return {
      nick: this.identity.nick,
      unlocked,
      total: unlocked.length,
      best: this.stats.bestStreak || 0,
      updatedAt: Date.now()
    };
  }

  shareAchievements() {
    const mp = this._mp && this._mp();
    if (!mp || !mp.currentRoom) return;
    mp.send({ type: 'achievements', payload: this.publicAchievements() });
  }

  receiveAchievements(msg) {
    const p = msg?.payload;
    if (!p || !p.nick) return;
    this.peerAchievements[String(p.nick).toLowerCase()] = p;
    writeJSON(K_PEERS, this.peerAchievements);
    this.renderPeerAchievements();
  }

  // Comparación lado a lado de logros con otro jugador
  renderComparison(nick) {
    const box = document.getElementById('pf-compare');
    if (!box) return;
    const p = this.peerAchievements[String(nick).toLowerCase()];
    if (!p) { box.innerHTML = ''; box.classList.remove('show'); return; }
    const mine = this.achievements || {};
    const theirs = p.unlocked || [];
    const rows = STREAK_ACHIEVEMENTS.map((a) => {
      const me = !!mine[a.id];
      const you = theirs.includes(a.id);
      const mark = (ok) => `<span class="${ok ? 'cmp-ok' : 'cmp-no'}">${ok ? '✔' : '✘'}</span>`;
      return `<div class="cmp-row ${me && you ? 'both' : ''}">
        <span class="cmp-name">${a.icon} ${a.name}<small>${a.desc}</small></span>
        ${mark(me)}${mark(you)}
      </div>`;
    }).join('');
    const dif = (p.total || 0) - Object.keys(mine).length;
    const verdict = dif === 0 ? 'Van empatados'
      : dif > 0 ? `${esc(nick)} va adelante por ${dif} logro${dif === 1 ? '' : 's'}`
      : `Vas adelante por ${-dif} logro${dif === -1 ? '' : 's'}`;
    box.innerHTML = `
      <div class="cmp-head">
        <div><b>TÚ</b><small>Mejor racha: ${this.stats.bestStreak || 0}</small></div>
        <div class="cmp-title">COMPARACIÓN<br><small>${verdict}</small></div>
        <div><b>${esc(nick)}</b><small>Mejor racha: ${p.best || 0}</small></div>
      </div>
      <div class="cmp-grid">
        <div class="cmp-col-head"></div><div class="cmp-col-head">TÚ</div><div class="cmp-col-head">${esc(nick)}</div>
        ${rows}
      </div>
      <button class="btn" type="button" id="btn-cmp-close" style="margin-top:8px;width:100%;">CERRAR COMPARACIÓN</button>`;
    box.classList.add('show');
    document.getElementById('btn-cmp-close')?.addEventListener('click', () => {
      box.classList.remove('show'); box.innerHTML = '';
    });
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  renderProfileExtra() {
    const ex = this.profileExtra;
    const banner = BANNERS.find((b) => b.id === ex.banner) || BANNERS[0];
    const bEl = document.getElementById('pf-banner');
    if (bEl) bEl.style.background = banner.css;
    const desc = document.getElementById('pf-bio');
    if (desc && document.activeElement !== desc) desc.value = ex.bio || '';
    const picker = document.getElementById('pf-banner-picker');
    if (picker) {
      picker.innerHTML = BANNERS.map((b) => `<button type="button" class="banner-opt${b.id === ex.banner ? ' sel' : ''}" data-banner="${b.id}" style="background:${b.css}" title="${b.name}"></button>`).join('');
    }
    const total = Object.keys(this.achievements || {}).length;
    const totalEl = document.getElementById('pf-ach-total');
    if (totalEl) totalEl.textContent = `${total} / ${STREAK_ACHIEVEMENTS.length}`;
    // Logros separados: desbloqueados y pendientes
    const unlocked = STREAK_ACHIEVEMENTS.filter((a) => this.achievements[a.id]);
    const pending = STREAK_ACHIEVEMENTS.filter((a) => !this.achievements[a.id]);
    const uEl = document.getElementById('pf-ach-unlocked');
    const pEl = document.getElementById('pf-ach-pending');
    if (uEl) uEl.innerHTML = unlocked.length ? unlocked.map((a) => `<span class="ach-pill">${a.icon} ${a.name}</span>`).join('') : '<small>Ninguno todavía</small>';
    if (pEl) pEl.innerHTML = pending.length ? pending.map((a) => `<span class="ach-pill locked">${a.icon} ${a.name} · ${this.stats.bestStreak || 0}/${a.need}</span>`).join('') : '<small>Todos desbloqueados</small>';
    this.renderDuo();
  }

  saveProfileExtra() {
    const desc = document.getElementById('pf-bio');
    if (desc) this.profileExtra.bio = String(desc.value || '').slice(0, 140);
    writeJSON(K_EXTRA, this.profileExtra);
    this.game.depth3?.showToast('Perfil actualizado: banner y descripción guardados.', 3200);
  }

  // Dúo dinámico: emparejarse con un jugador de la sala
  duoKey(nick) { return String(nick || '').toLowerCase(); }

  duoData(nick) {
    const k = this.duoKey(nick);
    if (!this.duoProgress[k]) this.duoProgress[k] = { points: 0, level: 1, since: Date.now() };
    return this.duoProgress[k];
  }

  duoLevelInfo(points) {
    let lvl = 1;
    for (let i = 0; i < DUO_LEVELS.length; i++) if (points >= DUO_LEVELS[i]) lvl = i + 1;
    const isMax = lvl >= 6;
    const cur = DUO_LEVELS[lvl - 1] || 0;
    const next = isMax ? cur : DUO_LEVELS[lvl];
    const pct = isMax ? 100 : Math.max(0, Math.min(100, ((points - cur) / (next - cur)) * 100));
    return { level: lvl, isMax, cur, next, pct, need: isMax ? 0 : next - points };
  }

  addDuoPoints(amount) {
    const duo = this.profileExtra.duo;
    if (!duo || !duo.nick) return;
    const d = this.duoData(duo.nick);
    const before = this.duoLevelInfo(d.points).level;
    d.points += Math.max(0, Math.round(amount));
    d.updatedAt = Date.now();
    const info = this.duoLevelInfo(d.points);
    d.level = info.level;
    writeJSON(K_DUO, this.duoProgress);
    if (info.level > before) {
      this.game.depth3?.showToast(`DÚO NIVEL ${info.level} con ${duo.nick}: ${this.duoLevelName(info.level)}`, 5200);
      this.showDuoLevelUp(info.level, duo.nick);
      this.game.audio?.duoLevelUp?.();
    }
    this.renderDuo();
  }

  showDuoLevelUp(level, nick) {
    const box = document.getElementById('duo-levelup');
    if (!box) return;
    const lvl = document.getElementById('dlu-level');
    const name = document.getElementById('dlu-name');
    const perk = document.getElementById('dlu-perk');
    if (lvl) lvl.textContent = `NIVEL ${level}`;
    if (name) name.textContent = `Con ${nick} · ${this.duoLevelName(level)}`;
    if (perk) {
      const text = this.duoPerkText(level);
      perk.textContent = text !== 'ninguno todavía' ? 'Bono: ' + text : '';
    }
    box.classList.remove('show');
    void box.offsetWidth;
    box.classList.add('show');
    clearTimeout(this._duoLevelTimer);
    this._duoLevelTimer = setTimeout(() => box.classList.remove('show'), 1800);
  }

  saveDuoProgress() {
    try {
      writeJSON(K_DUO, this.duoProgress);
      writeJSON(K_EXTRA, this.profileExtra);
    } catch (e) { /* sin almacenamiento */ }
  }

  duoPerkText(lvl) {
    const p = [];
    if (lvl >= 2) p.push('+' + [0, 0, 15, 25, 35, 50][lvl - 1] + ' vida');
    if (lvl >= 3) p.push('+' + [0, 0, 0, 20, 30, 40][lvl - 1] + ' estamina');
    if (lvl >= 4) p.push('-' + Math.round([0, 0, 0, 0.08, 0.12, 0.18][lvl - 1] * 100) + '% daño recibido');
    if (lvl >= 5) p.push('botiquín y venda al empezar');
    if (lvl >= 6) p.push('munición extra al empezar');
    return p.length ? p.join(' · ') : 'ninguno todavía';
  }

  duoPerks() {
    const duo = this.profileExtra.duo;
    const lvl = duo ? this.duoLevelInfo(this.duoData(duo.nick).points).level : 1;
    return {
      level: lvl,
      health: [0, 0, 15, 25, 35, 50][lvl - 1],
      stamina: [0, 0, 0, 20, 30, 40][lvl - 1],
      resist: [0, 0, 0, 0.08, 0.12, 0.18][lvl - 1],
      kit: lvl >= 5,
      ammo: lvl >= 6
    };
  }

  duoLevelName(lvl) {
    return ['Conocidos', 'Compañeros', 'De confianza', 'Sincronizados', 'Inseparables', 'Leyenda'][lvl - 1] || 'Conocidos';
  }

  renderDuo() {
    const box = document.getElementById('pf-duo');
    if (!box) return;
    const duo = this.profileExtra.duo;
    if (duo) {
      const d = this.duoData(duo.nick);
      const info = this.duoLevelInfo(d.points);
      box.innerHTML = `<div class="duo-card active">
        <div><small>DÚO DINÁMICO · NIVEL ${info.level}/6</small><b>${esc(duo.nick)}</b><small>${this.duoLevelName(info.level)} · ${d.points} pts</small></div>
        <button class="btn" type="button" id="btn-duo-leave">SALIR DEL DÚO</button>
        <div class="duo-level">
          <div class="duo-bar"><i style="width:${info.pct.toFixed(1)}%"></i></div>
          <small>${info.isMax ? 'Nivel máximo alcanzado' : info.need + ' pts para el nivel ' + (info.level + 1)}</small>
          <small class="duo-perks">Bonos: ${this.duoPerkText(info.level)}</small>
        </div>
      </div>`;
      document.getElementById('btn-duo-leave')?.addEventListener('click', () => {
        this.profileExtra.duo = null;
        writeJSON(K_EXTRA, this.profileExtra);
        this.renderDuo();
        this.game.depth3?.showToast('Saliste del dúo dinámico.', 2800);
      });
      return;
    }
    const mp = this._mp && this._mp();
    const inRoom = !!(mp && mp.isConnected && mp.currentRoom && mp.remotePlayers && mp.remotePlayers.size);
    const players = inRoom ? [...mp.remotePlayers.values()].map((rp) => rp.data?.username).filter(Boolean) : [];
    const pending = this.pendingDuoInvite;
    box.innerHTML = `<div class="duo-card">
      <div><small>DÚO DINÁMICO</small><b>${inRoom ? 'Hay jugadores disponibles' : 'Necesitas una sala con alguien'}</b><small>Se empareja contigo un compañero de la sala para sobrevivir en pareja</small></div>
      <button class="btn primary" type="button" id="btn-duo-create" ${inRoom ? '' : 'disabled'}>CREAR DÚO</button>
    </div>
    ${inRoom ? `<div class="duo-invite">
      <small>INVITAR A UN JUGADOR ESPECÍFICO</small>
      <div class="duo-invite-row">
        <select id="pf-duo-select">${players.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select>
        <button class="btn" type="button" id="btn-duo-invite">INVITAR</button>
      </div>
    </div>` : ''}
    ${pending ? `<div class="duo-card pending">
      <div><small>INVITACIÓN RECIBIDA</small><b>${esc(pending.from)}</b><small>Te invita a formar un dúo dinámico</small></div>
      <button class="btn primary" type="button" id="btn-duo-accept">ACEPTAR</button>
      <button class="btn" type="button" id="btn-duo-reject">RECHAZAR</button>
    </div>` : ''}`;
    document.getElementById('btn-duo-create')?.addEventListener('click', () => this.createDuo());
    document.getElementById('btn-duo-invite')?.addEventListener('click', () => {
      const sel = document.getElementById('pf-duo-select');
      if (sel && sel.value) this.inviteDuo(sel.value);
    });
    document.getElementById('btn-duo-accept')?.addEventListener('click', () => this.acceptDuoInvite());
    document.getElementById('btn-duo-reject')?.addEventListener('click', () => {
      this.pendingDuoInvite = null;
      this.renderDuo();
    });
  }

  // Invitar a un jugador concreto de la sala
  inviteDuo(nick) {
    const mp = this._mp && this._mp();
    if (!mp || !mp.currentRoom) { this.game.depth3?.showToast('Necesitas estar en una sala para invitar.', 2800); return; }
    if (!nick) return;
    mp.send?.({ type: 'duo_invite', from: this.identity.nick, to: nick });
    this.game.depth3?.showToast(`Invitación de dúo enviada a ${nick}.`, 3400);
    this._lastDuoInvite = { nick, at: Date.now() };
  }

  receiveDuoInvite(msg) {
    const from = msg?.from;
    if (!from) return;
    this.pendingDuoInvite = { from, at: Date.now() };
    this.game.depth3?.showToast(`${from} te invita a un dúo dinámico. Acéptalo en tu perfil.`, 5000);
    this.renderDuo();
  }

  acceptDuoInvite() {
    const p = this.pendingDuoInvite;
    if (!p) return;
    this.profileExtra.duo = { nick: p.from, id: null, since: Date.now() };
    writeJSON(K_EXTRA, this.profileExtra);
    this.pendingDuoInvite = null;
    this._mp()?.send?.({ type: 'duo_invite', from: this.identity.nick, to: p.from, accepted: true });
    this.renderDuo();
    this.game.depth3?.showToast(`DÚO DINÁMICO FORMADO CON ${p.from}.`, 4000);
  }

  createDuo() {
    const mp = this._mp && this._mp();
    const list = mp && mp.remotePlayers ? [...mp.remotePlayers.values()] : [];
    if (!list.length) { this.game.depth3?.showToast('No hay nadie en la sala para formar un dúo.', 3000); return; }
    // Elegir al jugador más cercano para que el dúo sea dinámico de verdad
    const p = this.game.player?.position;
    let best = list[0], bestD = Infinity;
    for (const rp of list) {
      if (!rp.mesh || !p) continue;
      const d = Math.hypot(rp.mesh.position.x - p.x, rp.mesh.position.z - p.z);
      if (d < bestD) { bestD = d; best = rp; }
    }
    const nick = best.data?.username || 'Compañero';
    this.profileExtra.duo = { nick, id: best.data?.id || null, since: Date.now() };
    writeJSON(K_EXTRA, this.profileExtra);
    this.renderDuo();
    mp.send?.({ type: 'duo_request', from: this.identity.nick });
    this.game.depth3?.showToast(`DÚO DINÁMICO CREADO CON ${nick}. Manténganse juntos para sobrevivir.`, 4200);
  }

  renderPeerAchievements() {
    const box = document.getElementById('pf-peer-achievements');
    if (!box) return;
    const friends = (this.friends || []).map((f) => f.nick).filter(Boolean);
    const names = new Set([...friends, ...Object.values(this.peerAchievements).map((p) => p.nick)]);
    const rows = [...names].map((nick) => {
      const p = this.peerAchievements[nick.toLowerCase()];
      const achs = p ? STREAK_ACHIEVEMENTS.filter((a) => (p.unlocked || []).includes(a.id)) : [];
      const icons = achs.length ? achs.map((a) => `<span title="${a.name}">${a.icon}</span>`).join(' ') : '';
      return `<div class="peer-ach-row">
        <div class="peer-ach-name"><b>${esc(nick)}</b><small>${p ? (p.total ? p.total + '/4 logros · mejor racha ' + p.best : 'Sin logros todavía') : 'Sin datos: juega con él en una sala'}</small></div>
        <div class="peer-ach-icons">${icons || '<span class="dim">—</span>'}</div>
        ${p ? `<button class="ach-claim" style="background:linear-gradient(180deg,#9fd8ff,#4a9fd8);color:#04121c;" data-compare="${esc(nick)}">COMPARAR</button>` : ''}
      </div>`;
    });
    box.innerHTML = rows.length ? rows.join('') : '<div class="peer-ach-row"><small>Agrega amigos o juega en una sala para ver sus logros.</small></div>';
  }

  renderProfile() {
    const id = this.identity;
    const set = (el, text) => { const n = document.getElementById(el); if (n) n.textContent = text; };
    { const n = document.getElementById('pf-nick'); if (n) n.innerHTML = verifiedName(id.nick); }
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
    this.renderAvatars();
    this.renderProfileExtra();
    this.shareAchievements();
    this.renderPeerAchievements();
  }

  _accountName() {
    try { return (JSON.parse(localStorage.getItem('deadHorizon.authUser')) || {}).username || ''; } catch (e) { return ''; }
  }

  renderAvatars() {
    const cur = getAvatarId();
    const ok = isVerified(this.identity);
    setSelfNames(this.identity && this.identity.nick, this.identity && this.identity.name, this._accountName && this._accountName());
    paintAvatar(document.getElementById('pf-avatar'), cur, { verified: ok });
    paintAvatar(document.getElementById('lobby-avatar'), cur, { verified: ok });
    for (const elId of ['pf-verified', 'lobby-verified']) {
      const b = document.getElementById(elId);
      if (!b) continue;
      b.hidden = !ok;
      b.innerHTML = ok ? verifiedBadge() : '';
    }
    const picker = document.getElementById('pf-avatar-picker');
    if (picker) {
      picker.innerHTML = AVATARS.map((a) => `<button type="button" class="av-opt${a.id === cur ? ' sel' : ''}" data-avatar="${a.id}" aria-label="${a.label}"><span class="av-slot av-md"></span></button>`).join('');
      picker.querySelectorAll('.av-opt').forEach((btn) => {
        paintAvatar(btn.querySelector('.av-slot'), btn.dataset.avatar);
        btn.addEventListener('click', () => { setAvatarId(btn.dataset.avatar); this.renderAvatars(); this.game?.multiplayer?.sendProfile?.(); });
      });
    }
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
    const existing = this.friends.find((f) => f.key === key);
    if (existing) {
      const stateMsg = {
        aceptada: 'Ya son amigos. No hace falta enviar otra solicitud.',
        enviada: 'Solicitud ya enviada. Espera a que la acepte o rechace.',
        pendiente: 'Solicitud pendiente de envío. Se reintentará sola.',
        rechazada: 'Ese jugador rechazó tu solicitud. Pulsa «Reenviar» si quieres intentarlo otra vez.'
      };
      say(stateMsg[existing.status] || 'Ya está en tu lista.', true);
      return;
    }
    const friend = { key, id: isId ? asId : '', nick: isId ? '' : raw, addedAt: Date.now(), status: 'pendiente' };
    this.friends.push(friend);
    writeJSON(K_FRIENDS, this.friends);
    if (this.game && this.game.multiplayer && this.game.multiplayer.syncFriends) this.game.multiplayer.syncFriends();
    input.value = '';
    say('Solicitud guardada. Se enviará cuando el servidor esté disponible.');
    this.renderFriends();
    this.renderLobby();
    this.syncFriends();
  }

  removeFriend(key) {
    this.friends = this.friends.filter((f) => f.key !== key);
    writeJSON(K_FRIENDS, this.friends);
    if (this.game && this.game.multiplayer && this.game.multiplayer.syncFriends) this.game.multiplayer.syncFriends();
    this.renderFriends();
    this.renderLobby();
  }

  async syncFriends() {
    let changed = false;
    for (const f of this.friends) {
      if (f.status === 'aceptada' || f.status === 'rechazada') continue;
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
          ${avatarChip(u.nick, 'md')}
          <div class="fr-info"><b>${verifiedName(u.nick)}</b><small>Creada ${esc(new Date(u.createdAt).toLocaleDateString('es-MX'))}</small></div>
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
    list.innerHTML = this.friends.map((f) => {
      const resend = f.status === 'rechazada'
        ? `<button class="btn primary" data-resend="${esc(f.key)}" type="button">REINTENTAR</button>`
        : '';
      return `
      <div class="fr-row">
        ${avatarChip(f.nick || f.id, 'md')}
        <div class="fr-info"><b>${esc(f.nick || f.id)}${isVerified(f) ? ' ' + verifiedBadge() : ''}</b><small>${esc(f.id || 'ID por resolver')}</small></div>
        <span class="fr-status st-${esc(f.status)}">${esc(labels[f.status] || f.status)}</span>
        ${resend}
        ${f.nick && f.status !== 'rechazada' ? `<button class="btn" data-watch="${esc(f.nick)}" type="button">VER EN VIVO</button>` : ''}
        <button class="btn" data-remove="${esc(f.key)}" type="button">QUITAR</button>
      </div>`;
    }).join('');
    list.querySelectorAll('[data-resend]').forEach((btn) => {
      btn.addEventListener('click', () => this.resendFriend(btn.dataset.resend));
    });
  }

  resendFriend(key) {
    const f = this.friends.find((x) => x.key === key);
    if (!f) return;
    f.status = 'pendiente';
    writeJSON(K_FRIENDS, this.friends);
    if (this.game && this.game.multiplayer && this.game.multiplayer.syncFriends) this.game.multiplayer.syncFriends();
    this.toast('Reintentando solicitud a ' + (f.nick || f.id));
    this.renderFriends();
    this.syncFriends();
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
      return `<div class="wp-card ${state}" data-wp-id="${esc(w.id)}">
        <span class="wp-icon wp-3d" data-kind="${esc(w.cls)}">3D</span>
        <div class="wp-info"><b>${esc(w.name)}</b><small>${esc(w.cls)}${own && w.damage ? ' · Daño ' + w.damage : ''}${own && w.mag ? ' · Cargador ' + w.mag : ''}${uses > 1 ? ' · ' + uses + ' usos' : ''}</small></div>
        <span class="wp-state">${label}</span>
        <button class="wp-preview-btn" type="button" data-preview="${esc(w.id)}" title="Vista previa 3D">Ver</button>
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

  // Reinicia el seguimiento de la partida actual (se llama al empezar)
  resetRun() {
    this._run = { kills: 0, days: 0, time: 0, distance: 0 };
    this._runCounted = false;
    this._runVictory = false;
  }

  recordMatchResult(kills, days, timeSeconds, extra = {}) {
    if (!this._run) this.resetRun();
    const r = this._run;
    kills = Math.max(0, Math.floor(kills || 0));
    days = Math.max(1, Math.floor(days || 1));
    timeSeconds = Math.max(0, Math.floor(timeSeconds || 0));
    const dist = Math.max(0, Math.floor(extra.distance || 0));

    // Solo se suma lo nuevo desde la última vez: evitar dobles conteos
    const dKills = Math.max(0, kills - r.kills);
    const dDays = Math.max(0, days - r.days);
    const dTime = Math.max(0, timeSeconds - r.time);
    const dDist = Math.max(0, dist - r.distance);
    r.kills = Math.max(r.kills, kills);
    r.days = Math.max(r.days, days);
    r.time = Math.max(r.time, timeSeconds);
    r.distance = Math.max(r.distance, dist);

    const s = this.stats;
    s.kills += dKills;
    s.days += dDays;
    s.timeTotal += dTime;
    s.distance += dDist;
    s.bestKills = Math.max(s.bestKills, kills);
    s.maxDays = Math.max(s.maxDays, days);
    s.maxTime = Math.max(s.maxTime, timeSeconds);

    if (!this._runCounted) { s.matches += 1; this._runCounted = true; }

    if (extra.victory && !this._runVictory) {
      s.victories += 1;
      s.victoryStreak = (s.victoryStreak || 0) + 1;
      s.bestStreak = Math.max(s.bestStreak || 0, s.victoryStreak);
      this._runVictory = true;
    } else if (extra.death) {
      s.deaths += 1;
      s.victoryStreak = 0;
    }

    writeJSON(K_STATS, s);
    this._recordStreak();
    this._cloudSaveStats();

    if (extra.victory || extra.death) {
      this.leaderboard.push({
        name: this.identity.nick, kills, days,
        time: `${Math.floor(timeSeconds / 60)}m ${timeSeconds % 60}s`, timeSec: timeSeconds,
        date: new Date().toLocaleDateString(), self: true
      });
      writeJSON(K_LEADER, this.leaderboard);
    }
    this.renderLobby();
  }

  // Racha actual y mejor racha por jugador
  _recordStreak() {
    const id = this.getId();
    const s = this.stats;
    let row = this.streaks.find((r) => r.id === id);
    if (!row) { row = { id, name: this.identity.nick, victories: 0, best: 0, current: 0, updatedAt: Date.now() }; this.streaks.push(row); }
    row.name = this.identity.nick;
    row.victories = s.victories || 0;
    row.current = s.victoryStreak || 0;
    row.best = Math.max(row.best || 0, s.bestStreak || 0);
    row.updatedAt = Date.now();
    writeJSON(K_STREAKS, this.streaks);
    this._checkStreakAchievements();
    this._renderStreaks();
    this._renderAchievements();
    this._cloudSaveStreaks();
  }

  _checkStreakAchievements() {
    const best = this.stats.bestStreak || 0;
    let unlockedNow = null;
    for (const a of STREAK_ACHIEVEMENTS) {
      if (best >= a.need && !this.achievements[a.id]) {
        this.achievements[a.id] = { unlockedAt: Date.now(), best };
        unlockedNow = a;
      }
    }
    if (unlockedNow) {
      writeJSON(K_ACH, this.achievements);
      this.game.depth3?.showToast(`LOGRO DESBLOQUEADO: ${unlockedNow.name} · ${unlockedNow.desc}`, 5200);
      this.game.audio?.uiConfirm?.();
    }
  }

  claimAchievement(id) {
    const a = STREAK_ACHIEVEMENTS.find((x) => x.id === id);
    const st = this.achievements[id];
    if (!a || !st) { this.game.depth3?.showToast('Ese logro todavía no está desbloqueado.', 2800); return; }
    if (st.claimed) { this.game.depth3?.showToast('Ya reclamaste esta recompensa.', 2600); return; }
    const inv = this.game.inventory;
    if (!inv) return;
    const got = [];
    for (const [itemId, qty] of Object.entries(a.reward || {})) {
      const added = inv.addItem(itemId, qty);
      if (added > 0) got.push(`${ITEMS[itemId]?.name || itemId} ×${added}`);
    }
    st.claimed = true;
    st.claimedAt = Date.now();
    this.achievements[id] = st;
    writeJSON(K_ACH, this.achievements);
    this._cloudSaveStreaks();
    this._renderAchievements();
    this.game.audio?.uiConfirm?.();
    this.game.depth3?.showToast(`RECOMPENSA DE «${a.name}»: ${got.join(' · ')}`, 5000);
    this.game.updateMissionHUD?.();
  }

  _renderAchievements() {
    const box = document.getElementById('streak-achievements');
    if (!box) return;
    const best = this.stats.bestStreak || 0;
    box.innerHTML = STREAK_ACHIEVEMENTS.map((a) => {
      const got = !!this.achievements[a.id];
      const claimed = got && this.achievements[a.id]?.claimed;
      const state = !got ? `${best}/${a.need}` : claimed ? 'RECLAMADO' : 'RECLAMAR';
      return `<div class="ach-card ${got ? 'unlocked' : ''} ${claimed ? 'claimed' : ''}">
        <span class="ach-icon">${a.icon}</span>
        <div class="ach-info"><b>${a.name}</b><small>${a.desc}</small></div>
        ${got && !claimed
          ? `<button class="ach-claim" data-claim="${a.id}">${state}</button>`
          : `<span class="ach-state">${state}</span>`}
      </div>`;
    }).join('');
  }

  // ---- rachas en la nube (usa el mismo guardado en la nube de las partidas) ----
  _apiBase() { return localStorage.getItem('deadHorizon.apiUrl') || 'https://zombi-servidor.onrender.com'; }
  _token() { try { return localStorage.getItem('deadHorizon.authToken'); } catch (e) { return null; } }

  _showConflict(cloud, cloudTime) {
    const box = document.getElementById('pf-sync-conflict');
    const txt = document.getElementById('pf-conflict-text');
    if (!box) return;
    this._pendingConflict = { cloud, cloudTime };
    if (txt) {
      const f = (n) => Number(n || 0).toLocaleString('es-ES');
      txt.textContent = `Teléfono: ${f(this.stats.kills)} bajas, ${f(this.stats.victories)} extracciones. Nube: ${f(cloud.kills)} bajas, ${f(cloud.victories)} extracciones. Elige qué progreso conservar.`;
    }
    box.classList.add('show');
    this._setSyncStatus('pending');
  }

  _resolveConflict(useCloud) {
    if (!this._pendingConflict) return;
    const { cloud } = this._pendingConflict;
    if (useCloud) {
      const base = { ...this.stats };
      for (const [k, v] of Object.entries(cloud)) if (typeof v === 'number') base[k] = v;
      this.stats = base;
      try { writeJSON(K_STATS, this.stats); } catch (e) { /* sin almacenamiento */ }
    }
    this._pendingConflict = null;
    this._conflictResolvedAt = Date.now();
    document.getElementById('pf-sync-conflict')?.classList.remove('show');
    const msg = document.getElementById('pf-conflict-msg');
    if (msg) { msg.textContent = useCloud ? 'Se conservó el progreso de la nube.' : 'Se conservó el progreso del teléfono.'; msg.className = 'pf-msg ok'; }
    this.renderStats();
    this.renderProfile();
    this._cloudSaveStats();
    const now = Date.now();
    try { localStorage.setItem('deadHorizon.lastSyncAt', String(now)); } catch (e) { /* sin almacenamiento */ }
    this._setSyncStatus('ok', now);
  }

  _setSyncStatus(state, time) {
    const box = document.getElementById('pf-sync-status');
    const txt = document.getElementById('pf-sync-text');
    const last = time || (() => { try { return parseInt(localStorage.getItem('deadHorizon.lastSyncAt'), 10) || 0; } catch (e) { return 0; } })();
    const label = {
      ok: last ? 'Sincronizado · ' + new Date(last).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Sincronizado',
      syncing: 'Sincronizando…',
      pending: 'Cambios pendientes de subir',
      offline: 'Sin conexión a la nube',
      guest: 'Inicia sesión para sincronizar'
    }[state] || 'Sin sincronizar todavía';
    if (txt) txt.textContent = label;
    if (box) box.className = 'sync-status ' + (state === 'idle' ? '' : state);
  }

  // Petición con reintentos automáticos ante fallos de red o servidor
  async _cloudFetch(url, options = {}, tries = 3) {
    let wait = 1200;
    for (let i = 0; i < tries; i++) {
      try {
        const res = await fetch(url, options);
        if (res.ok || (res.status < 500 && res.status !== 429)) return res;
      } catch (e) { /* red caída: se reintenta */ }
      if (i < tries - 1) await new Promise((r) => setTimeout(r, wait));
      wait *= 2;
    }
    try { localStorage.setItem('deadHorizon.cloudPending', '1'); } catch (e) { /* sin almacenamiento */ }
    this._setSyncStatus('pending');
    return null;
  }

  // ---- Estadísticas en la nube (mismo guardado que rachas) ----
  async _cloudSaveStats() {
    const token = this._token();
    if (!token) return;
    const payload = {
      id: 'stats', label: 'Estadísticas del perfil',
      updatedAt: new Date().toISOString(),
      stats: this.stats,
      identity: this.identity?.id || this.getId()
    };
    const res = await this._cloudFetch(`${this._apiBase()}/api/saves/cloud-save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ slot: 'stats', saveData: payload })
    });
    if (res && res.ok) {
      try { localStorage.setItem('deadHorizon.lastSyncAt', String(Date.now())); } catch (e) { /* sin almacenamiento */ }
      this._setSyncStatus('ok');
      try {
        if (localStorage.getItem('deadHorizon.cloudPending') === '1') {
          localStorage.removeItem('deadHorizon.cloudPending');
          this.game.depth3?.showToast('Conexión recuperada: progreso sincronizado.', 3000);
        }
      } catch (e) { /* sin almacenamiento */ }
    }
  }

  async syncStatsCloud() {
    const token = this._token();
    if (!token) return;
    try {
      const res = await this._cloudFetch(`${this._apiBase()}/api/saves/cloud-all`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res || !res.ok) return;
      const { saves } = await res.json();
      const row = (saves || []).find((s) => s.save_data && s.save_data.id === 'stats');
      if (!row || !row.save_data.stats) return;
      const cloud = row.save_data.stats;
      const local = this.stats;
      const keys = ['kills', 'timeTotal', 'distance', 'victories', 'days', 'matches'];
      const cloudAhead = keys.some((k) => (Number(cloud[k]) || 0) > (Number(local[k]) || 0) + 0);
      const localAhead = keys.some((k) => (Number(local[k]) || 0) > (Number(cloud[k]) || 0) + 0);
      if (cloudAhead && localAhead && !(this._conflictResolvedAt && Date.now() - this._conflictResolvedAt < 90000)) {
        const cloudTime = Date.parse(row.save_data.updatedAt || row.updated_at || 0) || 0;
        this._showConflict(cloud, cloudTime);
        return;
      }
      const merged = { ...local };
      for (const [k, v] of Object.entries(cloud)) {
        if (typeof v !== 'number') continue;
        merged[k] = Math.max(Number(local[k]) || 0, Number(v) || 0);
      }
      this.stats = { ...local, ...merged };
      writeJSON(K_STATS, this.stats);
      if (this.game.state === 'menu' || this.game.state === 'profile' || this.game.state === 'stats') this.renderStats();
      this._cloudSaveStats();
    } catch (e) { /* sin conexión */ }
  }

  async _cloudSaveStreaks() {
    const token = this._token();
    if (!token) return;
    const payload = {
      id: 'streaks', label: 'Rachas y logros', updatedAt: new Date().toISOString(),
      streaks: this.streaks, achievements: this.achievements,
      identity: this.identity?.id || this.getId()
    };
    try {
      await fetch(`${this._apiBase()}/api/saves/cloud-save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ slot: 'streaks', saveData: payload })
      });
    } catch (e) { /* sin conexión: queda solo en el dispositivo */ }
  }

  async syncStreaksCloud() {
    const token = this._token();
    if (!token) return;
    try {
      const res = await fetch(`${this._apiBase()}/api/saves/cloud-all`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return;
      const { saves } = await res.json();
      const row = (saves || []).find((s) => s.save_data && s.save_data.id === 'streaks');
      if (!row) { this._renderAchievements(); return; }
      const cloud = row.save_data;
      const cloudTime = Date.parse(cloud.updatedAt || row.updated_at || 0) || 0;
      const localRow = this.streaks.find((r) => r.id === this.getId());
      const localTime = localRow ? Date.parse(localRow.updatedAt || 0) || 0 : -1;
      if (cloudTime > localTime) {
        // Mezclar rachas de la nube con las de este dispositivo
        for (const r of cloud.streaks || []) {
          const idx = this.streaks.findIndex((x) => x.id === r.id);
          if (idx === -1) this.streaks.push(r);
          else if ((r.best || 0) > (this.streaks[idx].best || 0)) this.streaks[idx] = { ...this.streaks[idx], ...r };
        }
        this.achievements = { ...(cloud.achievements || {}), ...this.achievements };
        writeJSON(K_STREAKS, this.streaks);
        writeJSON(K_ACH, this.achievements);
      }
      this._renderStreaks();
      this._renderAchievements();
    } catch (e) { /* sin conexión */ }
  }

  _renderStreaks() {
    const body = document.getElementById('streak-rows');
    if (!body) return;
    const list = [...this.streaks].filter((r) => r && !r.demo).sort((a, b) => (b.best || 0) - (a.best || 0) || (b.victories || 0) - (a.victories || 0));
    if (!list.length) {
      body.innerHTML = '<div class="lead-row empty"><span class="lead-rank">—</span><span class="lead-name"><strong>Sin rachas todavía</strong><small>Gana una partida para empezar tu racha</small></span><span class="lead-val">0</span><span class="lead-val">0</span><span class="lead-val">0</span></div>';
      return;
    }
    body.innerHTML = list.slice(0, 25).map((r, idx) => `
      <div class="lead-row ${idx === 0 ? 'first' : ''} ${r.id === this.getId() ? 'me' : ''}">
        <span class="lead-rank">#${idx + 1}</span>
        ${avatarChip(r.name, 'sm')}<span class="lead-name"><strong>${esc(r.name)}</strong><small>${r.current > 0 ? 'Racha activa: ' + r.current : 'Sin racha activa'}</small></span>
        <span class="lead-val kills">${r.victories || 0}</span>
        <span class="lead-val streak">🔥 ${r.best || 0}</span>
        <span class="lead-val">${r.current || 0}</span>
      </div>`).join('');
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
        ${avatarChip(item.name, 'sm')}<span class="lead-name"><strong>${esc(item.name)}</strong><small>${item.demo ? 'DEMO · ' : ''}${esc(item.date || 'Sector 07')}</small></span>
        <span class="lead-val kills">💀 ${item.kills}</span>
        <span class="lead-val days">📅 ${item.days} d</span>
        <span class="lead-val time">⏱ ${esc(item.time)}</span>
      </div>`).join('');
  }
}
