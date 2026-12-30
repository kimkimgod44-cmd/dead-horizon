const PerfRoomTTL = 15 * 60 * 1000;
// Dead Horizon - Cliente de Red Multijugador (WebSockets + Render + Neon)
import * as THREE from 'three';
import { createSurvivor } from './characters.js';
import { getAvatarId, rememberAvatar } from './avatars.js';
import { getWebSocketBase } from './api-config.js';

export class MultiplayerClient {
  constructor(scene, player, getAuthUser, offline = false) {
    this.offline = offline;
    this.scene = scene;
    this.getPlayer = typeof player === 'function' ? player : () => player;
    this.getAuthUser = getAuthUser;
    this.serverUrl = getWebSocketBase();
    this.socket = null;
    this.selfId = null;
    this.remotePlayers = new Map(); // id -> { mesh, data, label }
    this.sendInterval = 0.066; // 15 updates por segundo
    this.sendTimer = 0;
    this.isConnected = false;
    this.currentRoom = null;
    this.roomRevision = 0;
    this.pingMs = null;
    this.lastPingAt = 0;
    this.listeners = {};

    if (!this.offline) this.connect();
  }

  connect() {
    if (this.offline) return;
    // una sola conexión a la vez: si ya hay una abierta o conectándose, no abrir otra
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) return;
    try {
      this.socket = new WebSocket(this.serverUrl);

      this.socket.addEventListener('open', () => {
        this.isConnected = true;
        this._attempts = 0;
        console.log('Conectado al servidor multijugador global:', this.serverUrl);
        const user = this.getAuthUser() || { username: 'Superviviente_' + Math.floor(Math.random() * 999) };
        let token = null;
        try { token = localStorage.getItem('deadHorizon.authToken'); } catch (e) { /* sin almacenamiento */ }
        const pl = this.getPlayer();
        this.socket.send(JSON.stringify({
          type: 'join',
          username: user.username,
          token,
          avatar: getAvatarId(),
          x: (pl && pl.position && pl.position.x) || 0,
          y: (pl && pl.position && pl.position.y) || 0,
          z: (pl && pl.position && pl.position.z) || 0,
          yaw: (pl && pl.group && pl.group.rotation && pl.group.rotation.y) || 0
        }));
        this.startKeepAlive();
        this.emit('status', { connected: true });
        this.syncFriends();
        // Si había una sala guardada, volver a entrar automáticamente tras reconectar
        const saved = this.savedRoom();
        if (saved && !this.currentRoom) {
          clearTimeout(this._savedRoomRejoinTimer);
          this._savedRoomRejoinTimer = setTimeout(() => {
            this._savedRoomRejoinTimer = null;
            // El usuario puede haber abandonado la sala durante la espera.
            if (this.isConnected && !this.currentRoom && this.savedRoom() === saved) {
              try { this.joinRoom(saved); } catch (e) { /* sin sala */ }
            }
          }, 900);
        }
      });

      this.socket.addEventListener('message', (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.handleMessage(msg);
        } catch (err) {
          if (!(err instanceof SyntaxError)) console.warn('Mensaje de red con error:', err);
        }
      });

      this.socket.addEventListener('close', () => {
        const wasConnected = this.isConnected;
        const hadRoom = !!this.currentRoom;
        this.isConnected = false;
        this.currentRoom = null;
        this.selfId = null;
        this.streamZombies = false;
        if (this.spectating) { this.spectating = null; this.emit('spectate_ended', { reason: 'disconnect' }); }
        this.clearRemotePlayers();
        if (hadRoom) this.emit('room_left', { reason: 'disconnect' });
        if (wasConnected) this.emit('status', { connected: false });
        // reintento con espera creciente: 2 s, 4 s, 8 s ... hasta 30 s
        this._attempts = (this._attempts || 0) + 1;
        const wait = Math.min(30000, 2000 * Math.pow(2, Math.min(this._attempts - 1, 4)));
        console.log('Desconectado del servidor multijugador. Reintentando en ' + Math.round(wait / 1000) + ' s...');
        if (!this._retryTimer) {
          this._retryTimer = setTimeout(() => { this._retryTimer = null; this.connect(); }, wait);
        }
      });

      this.socket.addEventListener('error', () => {
        this.isConnected = false;
      });
    } catch (err) {
      console.warn('No se pudo establecer conexión WebSocket directa:', err.message);
    }
  }

  // ---------------------------------------------------------- salas y chat
  on(name, fn) {
    (this.listeners[name] = this.listeners[name] || []).push(fn);
  }
  emit(name, data) {
    (this.listeners[name] || []).forEach((fn) => { try { fn(data); } catch (e) { console.warn(e); } });
  }
  send(obj) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) { this.socket.send(JSON.stringify(obj)); return true; }
    return false;
  }
  globalChat(text) {
    const t = String(text || '').trim();
    if (t) this.send({ type: 'global_chat', text: t });
  }
  dm(to, text) {
    const t = String(text || '').trim();
    if (t && to) this.send({ type: 'dm', to, text: t });
  }
  dmHistory(withName) { this.send({ type: 'dm_history', with: withName }); }
  startRoom() { this.send({ type: 'room_start' }); }
  // Mantiene viva la conexión y la sala aunque no haya nadie jugando
  startKeepAlive() {
    if (!this._keepAliveTimer) {
      this._keepAliveTimer = setInterval(() => {
        try {
          if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            const t = Date.now();
            this.socket.send(JSON.stringify({ type: 'ping', t }));
          }
        } catch (e) { /* socket cerrado */ }
      }, 15000);
    }
    if (!this._healthTimer) {
      this._healthTimer = setInterval(() => {
        try { fetch(this.serverUrl.replace(/^ws/, 'http').replace(/\/ws.*$/, '/'), { method: 'HEAD', cache: 'no-store' }).catch(() => {}); } catch (e) { /* sin red */ }
      }, 90000);
    }
  }

  // La sala guardada caduca a los 15 minutos
  static get ROOM_TTL() { return 15 * 60 * 1000; }

  savedRoomStamp() {
    try { return parseInt(localStorage.getItem('cloneXit.savedRoomAt.v1') || '0', 10); } catch (e) { return 0; }
  }

  roomRemaining() {
    // Si la sala está congelada porque hay una partida en curso, el tiempo no corre
    try {
      if (localStorage.getItem('cloneXit.savedRoomFrozen.v1') === '1') {
        const frozen = parseInt(localStorage.getItem('cloneXit.savedRoomRemain.v1') || '0', 10);
        return Math.max(0, frozen);
      }
    } catch (e) { /* sin almacenamiento */ }
    const stamp = this.savedRoomStamp();
    if (!stamp) return 0;
    return Math.max(0, PerfRoomTTL - (Date.now() - stamp));
  }

  // Detiene el contador de 15 minutos mientras se juega
  freezeRoomTimer() {
    try {
      if (localStorage.getItem('cloneXit.savedRoomFrozen.v1') === '1') return;
      const rem = this.roomRemaining();
      localStorage.setItem('cloneXit.savedRoomRemain.v1', String(rem));
      localStorage.setItem('cloneXit.savedRoomFrozen.v1', '1');
    } catch (e) { /* sin almacenamiento */ }
  }

  // Reanuda el contador al terminar la partida, con el tiempo que quedaba
  resumeRoomTimer() {
    try {
      if (localStorage.getItem('cloneXit.savedRoomFrozen.v1') !== '1') return;
      const rem = parseInt(localStorage.getItem('cloneXit.savedRoomRemain.v1') || String(PerfRoomTTL), 10);
      localStorage.setItem('cloneXit.savedRoomAt.v1', String(Date.now() - (PerfRoomTTL - rem)));
      localStorage.removeItem('cloneXit.savedRoomFrozen.v1');
      localStorage.removeItem('cloneXit.savedRoomRemain.v1');
    } catch (e) { /* sin almacenamiento */ }
  }

  isRoomTimerFrozen() {
    try { return localStorage.getItem('cloneXit.savedRoomFrozen.v1') === '1'; } catch (e) { return false; }
  }

  savedRoom() {
    let code = '';
    try { code = localStorage.getItem('cloneXit.savedRoom.v1') || ''; } catch (e) { return ''; }
    if (!code) return '';
    if (this.savedRoomStamp() && this.roomRemaining() <= 0) {
      this.clearSavedRoom();
      return '';
    }
    return code;
  }

  clearSavedRoom() {
    try {
      localStorage.removeItem('cloneXit.savedRoom.v1');
      localStorage.removeItem('cloneXit.savedRoomAt.v1');
      // No conservar un temporizador congelado al abandonar o caducar una sala.
      localStorage.removeItem('cloneXit.savedRoomFrozen.v1');
      localStorage.removeItem('cloneXit.savedRoomRemain.v1');
    } catch (e) { /* sin almacenamiento */ }
  }

  rejoinSavedRoom() {
    const code = this.savedRoom();
    if (!code) return false;
    if (this.currentRoom === code) return true;
    this.joinRoom(code);
    return true;
  }

  createRoom(difficulty = 'normal') { let map = 'original'; try { map = localStorage.getItem('cloneXit.map.v1') || 'original'; } catch (e) { /* sin almacenamiento */ } this.send({ type: 'room_create', map, difficulty }); }
  kickPlayer(name) { this.send({ type: 'room_kick', name: String(name || '') }); }
  setRoomMap(map) { this.send({ type: 'room_map', map }); }
  joinRoom(code) { this.send({ type: 'room_join', code: String(code || '').trim().toUpperCase() }); }
  inviteFriend(nick) {
    const target = String(nick || '').trim();
    if (!target) return false;
    if (this.currentRoom) {
      this.send({ type: 'room_invite', target, code: this.currentRoom });
    } else {
      this._pendingInvite = target;
      this.createRoom();
    }
    return true;
  }
  leaveRoom() {
    clearTimeout(this._savedRoomRejoinTimer);
    this._savedRoomRejoinTimer = null;
    this.clearSavedRoom();
    return this.send({ type: 'room_leave' });
  }
  listRooms() { this.send({ type: 'room_list' }); }
  // Avisa al servidor de mi foto de perfil para que los demás la vean
  sendProfile() { this.send({ type: 'set_profile', avatar: getAvatarId() }); }

  // Manda al servidor los nombres de tus amigos (para decidir quién puede ver tu partida)
  syncFriends() {
    let names = [];
    try {
      const list = JSON.parse(localStorage.getItem('cloneXit.friends.v1')) || [];
      names = list.filter((f) => f && f.status === 'aceptada').map((f) => f.nick).filter(Boolean);
    } catch (e) { /* sin lista */ }
    this.send({ type: 'set_friends', names });
  }

  // Estado de un jugador: 'playing' (se mueve en partida), 'online' (conectado) o 'offline'
  presenceOf(nick) {
    const n = String(nick || '').toLowerCase();
    if (!n || !this.isConnected) return 'offline';
    for (const rp of this.remotePlayers.values()) {
      if (rp && rp.data && String(rp.data.username || '').toLowerCase() === n) {
        return rp.lastMove && Date.now() - rp.lastMove < 6000 ? 'playing' : 'online';
      }
    }
    if (this._presence && this._presence.has(n)) return this._presence.get(n);
    return 'offline';
  }

  _showInvite(from, code) {
    document.getElementById('dh-room-invite')?.remove();
    const box = document.createElement('div');
    box.id = 'dh-room-invite';
    box.style.cssText = 'position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:9999;background:rgba(10,16,13,.94);border:1px solid rgba(199,255,61,.6);border-radius:12px;padding:14px 16px;color:#fff;font:600 15px system-ui,sans-serif;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,.5);max-width:88vw';
    const text = document.createElement('div');
    text.textContent = '✉ ' + String(from || 'Un amigo') + ' te invita a su sala';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;justify-content:center;margin-top:12px';
    const accept = document.createElement('button');
    accept.textContent = 'ACEPTAR';
    accept.style.cssText = 'background:#c7ff3d;color:#10200a;border:0;border-radius:9px;padding:10px 18px;font:700 14px system-ui,sans-serif';
    accept.onclick = () => { box.remove(); this.joinRoom(code); this.emit('invite_accepted', { from, code }); };
    const ignore = document.createElement('button');
    ignore.textContent = 'IGNORAR';
    ignore.style.cssText = 'background:transparent;color:#fff;border:1px solid rgba(255,255,255,.4);border-radius:9px;padding:10px 18px;font:700 14px system-ui,sans-serif';
    ignore.onclick = () => box.remove();
    row.append(accept, ignore);
    box.append(text, row);
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 30000);
  }

  spectateFriend(name) { this.send({ type: 'spectate_friend', target: String(name || '').trim() }); }
  stopSpectate() { this.send({ type: 'spectate_stop' }); }
  watchZombies(on) { this.send({ type: 'spec_watch', on: !!on }); }
  sendZombieHit(id, amount, head = false) {
    if (!this.currentRoom || !id) return false;
    return this.send({ type: 'zombie_hit', id: String(id), amount: Math.min(4000, Math.max(1, Math.round(Number(amount) || 0))), head: !!head });
  }

  sendZombieSnapshot(z) { if (!this.isRoomHost || !this.currentRoom || !Array.isArray(z)) return false; return this.send({ type: 'zombie_state', z: z.slice(0, 40) }); }
  sendChat(text) {
    const t = String(text || '').trim();
    if (t) this.send({ type: 'chat', text: t });
  }

  handleMessage(msg) {
    if (msg.type === 'server_full') {
      // Servidor lleno (100 jugadores): avisar una vez por minuto, sin inundar.
      const now = Date.now();
      if (!this._serverFullAt || now - this._serverFullAt > 60000) {
        this._serverFullAt = now;
        this.emit('room_error', { error: msg.error || 'Servidor lleno: ya hay 100 jugadores conectados. Intenta en unos minutos.' });
      }
      return;
    }
    if (msg.type === 'room_invite') {
      this._showInvite(msg.from, msg.code);
      return;
    }
    if (msg.type === 'invite_sent' || msg.type === 'invite_error') {
      this.emit(msg.type, msg);
      return;
    }
    if (msg.type === 'friends_presence') {
      this._presence = new Map();
      for (const f of msg.online || []) this._presence.set(String(f.nick || '').toLowerCase(), f.inRoom ? 'playing' : 'online');
      return;
    }
    if (msg.type === 'presence_update') {
      if (!this._presence) this._presence = new Map();
      const key = String(msg.nick || '').toLowerCase();
      if (msg.online) this._presence.set(key, msg.inRoom ? 'playing' : 'online');
      else this._presence.delete(key);
      this.emit('presence', msg);
      return;
    }
    if (msg.type === 'pong') {
      const sentAt = Number(msg.t);
      if (Number.isSafeInteger(sentAt) && sentAt > 0) {
        this.pingMs = Math.max(0, Date.now() - sentAt);
        this.lastPingAt = Date.now();
        this.emit('ping', { ms: this.pingMs });
      }
      return;
    }
    // fotos de perfil de los demás jugadores (las reenvía el servidor)
    if (msg.avatar) rememberAvatar(msg.username || msg.from, msg.avatar);
    if (msg.player && msg.player.avatar) rememberAvatar(msg.player.username, msg.player.avatar);
    if (Array.isArray(msg.players)) msg.players.forEach((p) => { if (p && p.avatar) rememberAvatar(p.username, p.avatar); });
    if (msg.avatars) for (const [n, a] of Object.entries(msg.avatars)) rememberAvatar(n, a);
    if (msg.type === 'room_joined') {
      if (this.currentRoom !== msg.code) this.roomRevision = 0;
      this.currentRoom = msg.code;
      if (msg.selfId) this.selfId = msg.selfId;
      this.clearRemotePlayers();
      if (msg.state) this.syncRoomSnapshot(msg.state);
      try {
        localStorage.setItem('cloneXit.savedRoom.v1', msg.code);
        localStorage.setItem('cloneXit.savedRoomAt.v1', String(Date.now()));
      } catch (e) { /* sin almacenamiento */ }
      this.emit('room_joined', msg);
      if (this._pendingInvite) {
        const target = this._pendingInvite;
        this._pendingInvite = null;
        this.send({ type: 'room_invite', target, code: msg.code });
      }
      return;
    }
    if (msg.type === 'room_left') {
      const leaving = this.currentRoom;
      this.roomRevision = 0;
      this.currentRoom = null;
      if (leaving) this.clearSavedRoom();
      this.streamZombies = false;
      this.clearRemotePlayers();
      this.emit('room_left', msg);
      return;
    }
    if (msg.type === 'room_list') { this.emit('room_list', msg); return; }
    if (msg.type === 'room_update') {
      if (msg.state) this.syncRoomSnapshot(msg.state);
      this.emit('room_update', msg);
      return;
    }
    if (msg.type === 'room_started') {
      if (msg.state) this.syncRoomSnapshot(msg.state);
      this.emit('room_started', msg);
      return;
    }
    if (msg.type === 'player_disconnected') {
      const rp = this.remotePlayers.get(msg.id);
      if (rp) { rp.data.connected = false; rp.disconnected = true; }
      this.emit('player_disconnected', msg);
      return;
    }
    if (msg.type === 'player_reconnected') {
      if (msg.state) this.syncRoomSnapshot(msg.state);
      this.emit('player_reconnected', msg);
      return;
    }
    if (msg.type === 'room_map') { this.emit('room_map', msg); return; }
    if (msg.type === 'room_kicked') {
      this.roomRevision = 0;
      this.currentRoom = null;
      this.streamZombies = false;
      try { localStorage.removeItem('cloneXit.savedRoom.v1'); } catch (e) { /* sin almacenamiento */ }
      this.clearRemotePlayers();
      this.emit('room_kicked', msg);
      return;
    }
    if (msg.type === 'room_error') { this.emit('room_error', msg); return; }
    if (msg.type === 'chat_msg') { this.emit('chat', msg); return; }
    if (msg.type === 'global_history') { this.emit('global_history', msg); return; }
    if (msg.type === 'global_chat') { this.emit('global_chat', msg); return; }
    if (msg.type === 'dm') { this.emit('dm', msg); return; }
    if (msg.type === 'dm_history') { this.emit('dm_history', msg); return; }
    if (msg.type === 'dm_error') { this.emit('dm_error', msg); return; }
    if (msg.type === 'init') {
      this.selfId = msg.selfId;
      if (msg.room) this.syncRoomSnapshot(msg.room);
      else {
        for (const p of (Array.isArray(msg.players) ? msg.players : [])) {
          if (p && p.id !== this.selfId) this.spawnRemotePlayer(p);
        }
      }
      return;
    }

    if (msg.type === 'player_joined') {
      if (msg.player && msg.player.id !== this.selfId) {
        this.spawnRemotePlayer(msg.player);
        const joined = this.remotePlayers.get(msg.player.id);
        if (joined && typeof msg.player.health === 'number' && Number.isFinite(msg.player.health)) {
          joined.health = Math.max(0, Math.min(100, msg.player.health));
        }
      }
      return;
    }

    if (msg.type === 'revive_downed' || msg.type === 'revive_up' || msg.type === 'revive_do') { this.emit(msg.type, msg); return; }
    if (msg.type === 'spectate_started') {
      this.spectating = { code: msg.code, target: msg.target, targetId: msg.targetId };
      this.currentRoom = null;
      this.roomRevision = 0;
      this.clearRemotePlayers();
      for (const p of (Array.isArray(msg.players) ? msg.players : [])) {
        this.spawnRemotePlayer(p);
        const rp = this.remotePlayers.get(p.id);
        if (rp && typeof p.health === 'number') rp.health = p.health;
      }
      this.emit('spectate_started', msg);
      return;
    }
    if (msg.type === 'spectate_error') { this.emit('spectate_error', msg); return; }
    if (msg.type === 'spectate_ended') {
      this.spectating = null;
      this.roomRevision = 0;
      this.clearRemotePlayers();
      this.emit('spectate_ended', msg);
      return;
    }
    if (msg.type === 'spectated_by') { this.emit('spectated_by', msg); return; }
    if (msg.type === 'spec_stream') { this.streamZombies = !!msg.on; return; }
    if (msg.type === 'spec_zombies') { this.emit('spec_zombies', msg); return; }
    if (msg.type === 'zombie_state') { this.lastZombieSnapshot = msg; this.emit('zombie_state', msg); return; }
    if (msg.type === 'zombie_hit') { this.emit('zombie_hit', msg); return; }
    if (msg.type === 'horde_state') { this.emit('horde_state', msg); return; }

    if (msg.type === 'supply_taken') { this.emit('supply_taken', msg); return; }
    if (msg.type === 'achievements') { this.emit('peer_achievements', msg); return; }
    if (msg.type === 'clan_chat_sent') { this.emit('clan_chat_sent', msg); return; }
    if (msg.type === 'clan_war_error') { this.emit('clan_war_error', msg); return; }
    if (msg.type === 'clan_chat_error') { this.emit('clan_chat_error', msg); return; }
    if (msg.type === 'revive_error') { this.emit('revive_error', msg); return; }
    if (msg.type === 'duo_invite') { this.emit('duo_invite', msg); return; }
    if (msg.type === 'duo_invite_error') { this.emit('duo_invite_error', msg); return; }
    if (msg.type === 'duo_invite_sent') { this.emit('duo_invite_sent', msg); return; }
    if (msg.type === 'duo_invite_accepted') { this.emit('duo_invite_accepted', msg); return; }

    if (msg.type === 'player_moved') {
      const rp = this.remotePlayers.get(msg.id);
      if (rp) {
        const incomingSeq = Number.isSafeInteger(msg.seq) ? msg.seq : null;
        const currentSeq = Number.isSafeInteger(rp.data?.seq) ? rp.data.seq : -1;
        if (incomingSeq !== null && incomingSeq <= currentSeq) return;
        rp.target = {
          x: Number.isFinite(msg.x) ? msg.x : 0,
          y: Number.isFinite(msg.y) ? msg.y : 0,
          z: Number.isFinite(msg.z) ? msg.z : 0,
          yaw: Number.isFinite(msg.yaw) ? msg.yaw : 0
        };
        const nextHealth = typeof msg.health === 'number' && Number.isFinite(msg.health)
          ? Math.max(0, Math.min(100, msg.health))
          : rp.health;
        rp.data = {
          ...rp.data,
          x: rp.target.x, y: rp.target.y, z: rp.target.z, yaw: rp.target.yaw,
          ...(incomingSeq !== null ? { seq: incomingSeq } : {}),
          ...(Number.isFinite(nextHealth) ? { health: nextHealth } : {})
        };
        if (Number.isFinite(nextHealth)) rp.health = nextHealth;
        rp.lastMove = Date.now();
        if (!rp.placed) { rp.mesh.position.set(rp.target.x, rp.target.y, rp.target.z); rp.mesh.rotation.y = rp.target.yaw; rp.placed = true; }
      }
      return;
    }

    if (msg.type === 'player_shoot') {
      const vectorOk = (v) => v && ['x', 'y', 'z'].every((k) => typeof v[k] === 'number' && Number.isFinite(v[k]));
      if (!vectorOk(msg.origin) || !vectorOk(msg.direction)) return;
      this.emit('player_shoot', msg);
      return;
    }

    if (msg.type === 'player_left') {
      this.removeRemotePlayer(msg.id);
      return;
    }
  }

  syncRoomSnapshot(state) {
    if (!state || !Array.isArray(state.players)) return;
    const incomingRevision = Number.isSafeInteger(state.revision) ? state.revision : null;
    if (incomingRevision !== null && incomingRevision < this.roomRevision) return;
    if (incomingRevision !== null) this.roomRevision = incomingRevision;
    this.roomHostId = state.hostId || null;
    this.isRoomHost = !!(this.selfId && this.roomHostId === this.selfId);
    this.emit('room_role', { hostId: this.roomHostId, isHost: this.isRoomHost });
    if (Array.isArray(state.zombies)) {
      this.lastZombieSnapshot = { hostId: this.roomHostId, seq: state.zombieSeq || 0, z: state.zombies, snapshot: true };
      this.emit('zombie_state', this.lastZombieSnapshot);
    }
    const seen = new Set();
    for (const player of state.players) {
      if (!player || !player.id || player.id === this.selfId) continue;
      seen.add(player.id);
      if (!this.remotePlayers.has(player.id)) this.spawnRemotePlayer(player);
      const rp = this.remotePlayers.get(player.id);
      if (!rp) continue;
      const incomingSeq = Number.isSafeInteger(player.seq) ? player.seq : null;
      const currentSeq = Number.isSafeInteger(rp.data?.seq) ? rp.data.seq : 0;
      const staleState = incomingSeq !== null ? incomingSeq < currentSeq : currentSeq > 0;
      // Una instantánea antigua solo puede actualizar presencia; no debe degradar datos recientes.
      if (staleState) {
        rp.disconnected = player.connected === false;
        rp.data = { ...rp.data, connected: !rp.disconnected };
        continue;
      }
      rp.data = { ...rp.data, ...player, seq: incomingSeq === null ? currentSeq : Math.max(currentSeq, incomingSeq) };
      rp.disconnected = player.connected === false;
      rp.data.connected = !rp.disconnected;
      rp.target = {
        x: Number.isFinite(player.x) ? player.x : 0,
        y: Number.isFinite(player.y) ? player.y : 0,
        z: Number.isFinite(player.z) ? player.z : 0,
        yaw: Number.isFinite(player.yaw) ? player.yaw : 0
      };
      rp.mesh.position.set(rp.target.x, rp.target.y, rp.target.z);
      rp.mesh.rotation.y = rp.target.yaw;
      rp.placed = true;
      if (typeof player.health === 'number' && Number.isFinite(player.health)) {
        rp.health = Math.max(0, Math.min(100, player.health));
      }
    }
    for (const id of Array.from(this.remotePlayers.keys())) {
      if (!seen.has(id)) this.removeRemotePlayer(id);
    }
    this.emit('room_state', state);
  }

  spawnRemotePlayer(data) {
    if (this.remotePlayers.has(data.id)) return;

    // Crear avatar 3D para el otro jugador en línea
    const mesh = createSurvivor({
      gender: data.character || 'male_athletic',
      shirt: '#5d6b73',
      pants: '#3b444a',
      skin: '#c9a78c'
    });
    mesh.position.set(data.x || 0, data.y || 0, data.z || 16);
    mesh.rotation.y = data.yaw || 0;
    this.scene.add(mesh);

    // Etiqueta flotante sobre el personaje con su nombre
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(17, 21, 18, 0.8)';
    if (typeof ctx.roundRect === 'function') ctx.roundRect(10, 10, 236, 44, 8);
    else ctx.rect(10, 10, 236, 44);
    ctx.fill();
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#d8d3c4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(data.username || '?').slice(0, 14), 128, 32);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, depthWrite: false });
    const nameSprite = new THREE.Sprite(spriteMat);
    nameSprite.position.set(0, 2.25, 0);
    nameSprite.scale.set(1.4, 0.35, 1);
    mesh.add(nameSprite);

    this.remotePlayers.set(data.id, { mesh, data, sprite: nameSprite, texture, target: null, placed: false });
  }

  _disposeRemote(rp) {
    this.scene.remove(rp.mesh);
    try {
      if (rp.texture && rp.texture.dispose) rp.texture.dispose();
      if (rp.sprite && rp.sprite.material && rp.sprite.material.dispose) rp.sprite.material.dispose();
    } catch (e) { /* recursos ya liberados */ }
  }

  removeRemotePlayer(id) {
    const rp = this.remotePlayers.get(id);
    if (rp) {
      this._disposeRemote(rp);
      this.remotePlayers.delete(id);
    }
  }

  clearRemotePlayers() {
    for (const rp of this.remotePlayers.values()) this._disposeRemote(rp);
    this.remotePlayers.clear();
  }

  // suaviza el movimiento de los demás jugadores (llegan 20 veces por segundo)
  smoothRemotes(dt) {
    const k = 1 - Math.pow(0.0005, dt);
    for (const rp of this.remotePlayers.values()) {
      const t = rp.target;
      if (!t) continue;
      const pos = rp.mesh.position;
      const dist = Math.hypot(t.x - pos.x, t.z - pos.z);
      if (dist > 20) pos.set(t.x, t.y, t.z);
      else pos.set(pos.x + (t.x - pos.x) * k, pos.y + (t.y - pos.y) * k, pos.z + (t.z - pos.z) * k);
      let dy = t.yaw - rp.mesh.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      rp.mesh.rotation.y += dy * k;
    }
  }

  update(dt) {
    this.smoothRemotes(dt);
    if (this.spectating) return; // quien mira desde fuera no envía su posición
    if (!this.isConnected || !this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    const p = this.getPlayer();
    if (!p || !p.position || !p.group) return; // el jugador aún no está listo

    // El anfitrión publica los infectados a 4 Hz, y baja el ritmo si hay muchos o la red va lenta.
    if (this.isRoomHost && this.currentRoom && this.getZombieSnapshot) {
      const alive = this._lastSnapshotCount || 0;
      const slowNet = (this.pingMs || 0) > 150;
      const interval = alive > 36 ? 0.42 : (alive > 24 || slowNet ? 0.32 : 0.25);
      this._hostZombieTimer = (this._hostZombieTimer || 0) + dt;
      if (this._hostZombieTimer >= interval) {
        this._hostZombieTimer = 0;
        try {
          const rows = this.getZombieSnapshot();
          if (Array.isArray(rows)) this._lastSnapshotCount = rows.length;
          this.sendZombieSnapshot(rows);
        } catch (e) { /* snapshot no disponible */ }
      }
    }

    // Infectados cercanos para quien nos esté viendo (4 veces por segundo)
    if (this.streamZombies && this.getZombieSnapshot) {
      this._zTimer = (this._zTimer || 0) + dt;
      if (this._zTimer >= 0.25) {
        this._zTimer = 0;
        try { this.send({ type: 'spec_zombies', z: this.getZombieSnapshot() }); } catch (e) { /* sin datos */ }
      }
    }

    this.sendTimer += dt;
    if (this.sendTimer >= this.sendInterval) {
      this.sendTimer = 0;
      const x = p.position.x, y = p.position.y, z = p.position.z, yaw = p.group.rotation.y;
      const last = this._lastSent;
      const moved = !last || Math.abs(x - last.x) > 0.01 || Math.abs(z - last.z) > 0.01 || Math.abs(y - last.y) > 0.01 || Math.abs(yaw - last.yaw) > 0.01;
      this._idle = moved ? 0 : (this._idle || 0) + this.sendInterval;
      // quieto: un aviso por segundo para que el servidor no lo dé por ausente
      if (!moved && this._idle < 1) return;
      if (!moved) this._idle = 0;
      this._lastSent = { x, y, z, yaw };
      const clamp = (v, lim) => (Number.isFinite(v) ? Math.max(-lim, Math.min(lim, Math.round(v * 100) / 100)) : 0);
      this.socket.send(JSON.stringify({
        type: 'move', x: clamp(x, 20000), y: clamp(y, 20000), z: clamp(z, 20000), yaw: clamp(yaw, 10),
        action: p.stamina < 10 ? 'exhausted' : 'move',
        health: Math.max(0, Math.round(Number(p.health) || 0))
      }));
    }
  }

  sendShoot(origin, direction, weaponId) {
    if (this.isConnected && this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({
        type: 'shoot',
        origin,
        direction,
        weapon: weaponId
      }));
    }
  }
}
