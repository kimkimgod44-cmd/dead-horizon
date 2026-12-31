// CLONE XIT - Interfaz de red: chat global y de amigos, salas-mundo, sala y chat dentro de la partida
import { ChatPanel, isTypingTarget } from './chat-ui.js';
import { avatarChip } from './avatars.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ROOM_MAPS = {
  original: { name: 'Mundo original', img: 'assets/map-original.webp' },
  nexterra: { name: 'Nexterra', img: 'assets/map-nexterra.webp' },
  isla: { name: 'Isla Delta', img: 'assets/map-isla.webp' },
  'costa-ceniza': { name: 'Costa Ceniza', img: 'assets/map-costa-ceniza.svg' }
};

export class NetUI {
  constructor(game, lobby) {
    this.game = game;
    this.lobby = lobby;
    this.mp = null;
    this.tab = 'global';
    this.friend = null;
    this.gMsgs = [];
    this.dms = {};
    this.unread = {};
    this.roomMsgs = [];
    this.matchUnread = 0;
    this.rooms = [];
    this.$ = (id) => document.getElementById(id);
    this._buildPanels();
    this._bindStatic();
    this.renderStatus();
    this.renderRoom();
    setInterval(() => { if (!document.hidden) this._poll(); }, 500);
    setInterval(() => this._autoRefresh(), 5000);
  }

  // ------------------------------------------------------------ utilidades
  me() {
    return this.lobby._myName ? this.lobby._myName() : '';
  }
  toast(text, ms) { this.lobby.toast(text, ms); }
  get connected() { return !!(this.mp && this.mp.isConnected); }

  _need(action) {
    if (this.connected) return true;
    this.toast('Sin conexión con el servidor. Reintentando…');
    if (this.mp && this.mp.connect) this.mp.connect();
    return false;
  }

  // ------------------------------------------------------------ construcción
  _buildPanels() {
    const blocked = (msg) => this.toast(msg, 1800);
    const globalRoot = this.$('global-chat-panel');
    if (globalRoot) {
      this.gPanel = new ChatPanel(globalRoot, {
        getSelf: () => this.me(), maxLen: 200, placeholder: 'Escribe un mensaje…',
        emptyText: 'Aún no hay mensajes. ¡Saluda a los sobrevivientes!', onBlocked: blocked,
        onSend: (text) => this._sendGlobalOrDm(text)
      });
    }
    const roomRoot = this.$('room-chat-panel');
    if (roomRoot) {
      this.rPanel = new ChatPanel(roomRoot, {
        getSelf: () => this.me(), maxLen: 120, placeholder: 'Escribe a tu sala…', compact: true,
        emptyText: 'Únete a una sala para chatear.', onBlocked: blocked,
        onSend: (text) => this._sendRoom(text)
      });
      this.rPanel.setDisabled(true, 'Únete a una sala para chatear');
    }
    const matchRoot = this.$('match-chat-panel');
    if (matchRoot) {
      this.mPanel = new ChatPanel(matchRoot, {
        getSelf: () => this.me(), maxLen: 120, placeholder: 'Mensaje a la sala…', compact: true,
        emptyText: 'Nadie ha escrito todavía.', onBlocked: blocked,
        onSend: (text) => this._sendRoom(text), onEscape: () => this.closeMatchChat()
      });
    }
  }

  _bindStatic() {
    const on = (id, ev, fn) => { const el = this.$(id); if (el) el.addEventListener(ev, fn); };
    on('btn-open-chat', 'click', () => this.openChat());
    on('btn-close-chat', 'click', () => this.closeChat());
    on('chat-modal', 'click', (e) => { if (e.target === this.$('chat-modal')) this.closeChat(); });
    on('tab-chat-global', 'click', () => this.setTab('global'));
    on('tab-chat-friends', 'click', () => this.setTab('friends'));
    const chips = this.$('friend-chat-chips');
    if (chips) chips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-friend]');
      if (b) this.pickFriend(b.dataset.friend);
      if (e.target.closest('[data-go-friends]')) { this.closeChat(); this.game.showScreen('friends'); }
    });
    on('btn-create-room', 'click', () => { if (this._need()) { this.lobby.setGameMode('multiplayer'); this.mp.createRoom(this.$('room-difficulty')?.value || 'normal'); } });

    // Compartir el código de sala por mensaje (WhatsApp, etc.)
    on('btn-room-share', 'click', async () => {
      const code = (this.mp.currentRoom || this.mp.savedRoom() || '').toString();
      if (!code) return this.toast('Todavía no tienes una sala.');
      const text = `¡Únete a mi partida de Dead Horizon! Código de sala: ${code}`;
      try {
        if (navigator.share) { await navigator.share({ title: 'Dead Horizon', text }); }
        else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); this.toast('Código copiado para enviar por mensaje.'); }
        else this.toast(`Código de sala: ${code}`);
      } catch (e) { /* el usuario canceló */ }
    });

    // Volver a la sala guardada sin escribir el código
    on('btn-room-rejoin', 'click', () => {
      const code = this.mp.savedRoom();
      if (!code) return this.toast('No hay sala guardada.');
      if (!this._need()) return;
      this.lobby.setGameMode('multiplayer');
      this.mp.joinRoom(code);
      this.toast(`Volviendo a la sala ${code}…`);
    });
    const paintRejoin = () => {
      if (!this.mp) return;
      const b = this.$('btn-room-rejoin');
      const saved = this.mp.savedRoom ? this.mp.savedRoom() : '';
      if (b) { b.hidden = !saved; if (saved) b.textContent = `VOLVER A ${saved}`; }
    };
    paintRejoin();
    setInterval(paintRejoin, 4000);

    // Cuenta atrás de 15 minutos de vida de la sala
    const paintTtl = () => {
      const el = this.$('lobby-room-ttl');
      if (!el) return;
      if (!this.mp) { el.textContent = '—'; return; }
      if (this.mp.isRoomTimerFrozen && this.mp.isRoomTimerFrozen()) {
        el.textContent = 'EN PARTIDA';
        el.style.color = '#3dd6ff';
        el.classList.remove('ttl-warning');
        return;
      }
      const rem = this.mp.roomRemaining ? this.mp.roomRemaining() : 0;
      if (!this.mp.currentRoom && !this.mp.savedRoom()) { el.textContent = '—'; el.style.color = ''; return; }
      if (rem <= 0) { el.textContent = 'CADUCADA'; el.style.color = '#ff4d5e'; return; }
      const m = Math.floor(rem / 60000);
      const s = Math.floor((rem % 60000) / 1000);
      el.textContent = `${m}:${String(s).padStart(2, '0')}`;
      el.style.color = rem < 120000 ? '#ff4d5e' : (rem < 300000 ? '#ffb020' : '#c7ff3d');

      // Advertencia 1 minuto antes de expirar
      const roomKey = this.mp.currentRoom || this.mp.savedRoom() || '';
      if (rem <= 60000 && rem > 0) {
        if (this._ttlWarnedFor !== roomKey + ':' + Math.ceil(rem / 60000)) {
          el.classList.add('ttl-warning');
          if (this._ttlWarnedFor !== roomKey + ':final') {
            this._ttlWarnedFor = roomKey + ':final';
            this.toast('▲ La sala caduca en 1 minuto. Comparte el código o crea otra.');
            if (this.game?.audio?.noiseBurst) this.game.audio.noiseBurst(0.25, 420, 1.4, 0.2);
          }
        }
      } else {
        el.classList.remove('ttl-warning');
      }
      if (rem <= 0 && this.mp.currentRoom) {
        this.mp.leaveRoom?.();
        this.toast('La sala caducó tras 15 minutos. Crea una nueva.');
      }
    };
    paintTtl();
    setInterval(paintTtl, 1000);
    // Al volver a la app, si la sala caducó se descarta
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        if (this.mp && this.mp.savedRoom && !this.mp.savedRoom() && this.mp.clearSavedRoom) this.mp.clearSavedRoom();
        paintTtl();
      }
    });
    const join = () => {
      const input = this.$('room-code-input');
      const code = (input ? input.value : '').trim().toUpperCase();
      if (!code) return this.toast('Escribe el código de la sala.');
      if (!this._need()) return;
      this.lobby.setGameMode('multiplayer');
      this.mp.joinRoom(code);
    };
    on('btn-join-room', 'click', join);
    const codeInput = this.$('room-code-input');
    if (codeInput) {
      codeInput.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') join(); });
      codeInput.addEventListener('keyup', (e) => e.stopPropagation());
    }
    on('btn-room-leave', 'click', () => { if (this.mp && this.mp.currentRoom) this.mp.leaveRoom(); });
    on('btn-room-copy', 'click', async () => {
      if (!this.lobby.activeRoom) return;
      const code = this.lobby.activeRoom.code;
      try { await navigator.clipboard.writeText(code); this.toast('Código copiado: ' + code, 2200); }
      catch (e) { window.prompt('Copia el código de la sala:', code); }
    });
    on('btn-room-start', 'click', () => {
      if (!this.lobby.activeRoom) return this.toast('Crea o únete a una sala primero.');
      if (this._need()) this.mp.startRoom();
    });
    on('btn-refresh-worlds', 'click', () => this.refreshRooms(true));
    const worlds = this.$('lobby-worlds');
    if (worlds) worlds.addEventListener('click', (e) => {
      const b = e.target.closest('[data-join-room]');
      if (!b || !this._need()) return;
      this.lobby.setGameMode('multiplayer');
      this.mp.joinRoom(b.dataset.joinRoom);
    });
    // chat dentro de la partida
    on('btn-match-chat-toggle', 'click', () => (this.$('match-chat-body').hidden ? this.openMatchChat() : this.closeMatchChat()));
    on('btn-match-chat-close', 'click', () => this.closeMatchChat());
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Enter' || e.repeat || isTypingTarget(e.target)) return;
      if (this.game.state === 'playing' && this.mp && this.mp.currentRoom) { e.preventDefault(); this.openMatchChat(); }
    });
  }

  // ------------------------------------------------------------ conexión
  attach(mp) {
    if (this.mp === mp) return;
    this.mp = mp;
    mp.on('status', () => this.renderStatus());
    mp.on('room_joined', (m) => this._onRoomJoined(m));
    mp.on('room_left', (m) => this._onRoomLeft(m));
    mp.on('room_update', (m) => this._onRoomUpdate(m));
    mp.on('room_list', (m) => { this.rooms = m.rooms || []; this._syncRoomFromList(); this.renderWorlds(); });
    mp.on('ping', () => this.renderWorlds());
    mp.on('room_map', (m) => { if (this.lobby.activeRoom) { this.lobby.activeRoom.map = m.map; this._roomSystem((m.by || 'El anfitrión') + ' eligió el mapa ' + ((ROOM_MAPS[m.map] || {}).name || m.map)); this.renderRoom(); } });
    mp.on('room_kicked', (m) => { this.toast('Fuiste expulsado de la sala por ' + (m.by || 'el anfitrión') + '.'); });
    mp.on('room_error', (m) => this.toast(m.error || 'No se pudo entrar a la sala.'));
    mp.on('room_started', (m) => { if (this.lobby.activeRoom) { this.lobby.activeRoom.started = true; this.renderRoom(); } this._roomSystem('La partida está por comenzar…'); });
    mp.on('chat', (m) => this._onRoomChat(m));
    mp.on('global_history', (m) => {
      this.gMsgs = (m.messages || []).map((x) => this._toMsg(x.username, x.text, x.ts));
      if (this.tab === 'global') this.gPanel && this.gPanel.setMessages(this.gMsgs);
    });
    mp.on('global_chat', (m) => {
      const msg = this._toMsg(m.username, m.text, m.ts);
      this.gMsgs.push(msg);
      if (this.gMsgs.length > 80) this.gMsgs.shift();
      if (this.tab === 'global' && this.gPanel) this.gPanel.add(msg);
      else if (!msg.mine && !this._chatOpen()) this._bumpChip(1);
    });
    mp.on('dm_history', (m) => {
      const key = String(m.with || '').toLowerCase();
      this.dms[key] = (m.messages || []).map((x) => this._toMsg(x.from, x.text, x.ts));
      if (this.tab === 'friends' && this.friend && this.friend.toLowerCase() === key && this.gPanel) this.gPanel.setMessages(this.dms[key]);
    });
    mp.on('dm', (m) => this._onDm(m));
    mp.on('dm_error', (m) => this.toast(m.error || 'No se pudo enviar el mensaje.'));
    this.renderStatus();
  }

  renderStatus() {
    const ok = this.connected;
    const isTestHost = location.hostname.indexOf('dead-horizon-web-test') === 0;
    const label = ok ? 'Conectado' : (isTestHost && navigator.onLine ? 'En línea' : 'Sin conexión');
    for (const id of ['chat-conn', 'net-status', 'room-conn']) {
      const el = this.$(id);
      if (!el) continue;
      el.textContent = '● ' + label;
      el.classList.toggle('on', ok);
      el.classList.toggle('off', !ok);
    }
    const st = this.$('lobby-room-state');
    if (st) st.textContent = this.lobby.activeRoom ? 'En sala' : (ok ? 'Conectado' : (isTestHost && navigator.onLine ? 'En línea' : 'Desconectado'));
    if (this.gPanel) {
      const noFriend = this.tab === 'friends' && !this.friend;
      this.gPanel.setDisabled(!ok || noFriend, !ok ? 'Sin conexión con el servidor' : 'Elige un amigo');
    }
  }

  _toMsg(from, text, ts) {
    const name = String(from || '?');
    return { from: name, text: String(text || ''), mine: name.toLowerCase() === this.me().toLowerCase(), ts: ts || Date.now() };
  }

  // ------------------------------------------------------------ chat global y amigos
  _chatOpen() { const m = this.$('chat-modal'); return !!(m && m.classList.contains('show')); }

  openChat() {
    const m = this.$('chat-modal');
    if (!m) return;
    m.classList.add('show');
    this._bumpChip(0, true);
    this.setTab(this.tab);
    this.renderStatus();
    if (this.gPanel && this.connected) setTimeout(() => this.gPanel.focus(), 80);
  }

  closeChat() { const m = this.$('chat-modal'); if (m) m.classList.remove('show'); }

  setTab(tab) {
    this.tab = tab;
    this.$('tab-chat-global')?.classList.toggle('active', tab === 'global');
    this.$('tab-chat-friends')?.classList.toggle('active', tab === 'friends');
    const pick = this.$('friend-chat-pick');
    if (pick) pick.hidden = tab !== 'friends';
    if (tab === 'friends') this._renderFriendChips();
    if (!this.gPanel) return;
    if (tab === 'global') {
      this.gPanel.emptyText = 'Aún no hay mensajes. ¡Saluda a los sobrevivientes!';
      this.gPanel.setMessages(this.gMsgs);
      this.gPanel.setDisabled(!this.connected, 'Sin conexión con el servidor');
    } else {
      this.gPanel.emptyText = this.friend ? 'Sin mensajes todavía. ¡Escríbele!' : 'Elige un amigo para chatear.';
      this.gPanel.setMessages(this.friend ? (this.dms[this.friend.toLowerCase()] || []) : []);
      this.gPanel.setDisabled(!this.connected || !this.friend, this.friend ? 'Sin conexión con el servidor' : 'Elige un amigo');
    }
  }

  _friends() { return (this.lobby.friends || []).filter((f) => f.nick); }

  _renderFriendChips() {
    const box = this.$('friend-chat-chips');
    if (!box) return;
    const friends = this._friends();
    if (!friends.length) {
      box.innerHTML = '<span class="cx-hint">Aún no tienes amigos con apodo. </span><button type="button" class="cx-link" data-go-friends>Agregar amigos</button>';
      return;
    }
    if (!this.friend) this.pickFriend(friends[0].nick, true);
    box.innerHTML = friends.map((f) => {
      const n = this.unread[f.nick.toLowerCase()] || 0;
      const sel = this.friend && this.friend.toLowerCase() === f.nick.toLowerCase();
      return `<button type="button" class="cx-chip${sel ? ' active' : ''}" data-friend="${esc(f.nick)}">${esc(f.nick)}${n ? `<i class="cx-badge">${n}</i>` : ''}</button>`;
    }).join('');
    this._updateUnread();
  }

  pickFriend(nick, silent) {
    this.friend = nick;
    delete this.unread[nick.toLowerCase()];
    if (this.connected) this.mp.dmHistory(nick);
    if (!silent) { this._renderFriendChips(); this.setTab('friends'); }
  }

  _updateUnread() {
    const total = Object.values(this.unread).reduce((a, b) => a + b, 0);
    const badge = this.$('chat-unread');
    if (badge) { badge.textContent = String(total); badge.hidden = total === 0; }
    this._bumpChip(0);
  }

  _bumpChip(n, reset) {
    const chip = this.$('chat-chip-badge');
    if (!chip) return;
    this._chipCount = reset ? 0 : (this._chipCount || 0) + n;
    const dm = Object.values(this.unread).reduce((a, b) => a + b, 0);
    const total = this._chipCount + dm;
    chip.textContent = String(total);
    chip.hidden = total === 0;
  }

  _sendGlobalOrDm(text) {
    if (!this._need()) return false;
    if (this.tab === 'global') { this.mp.globalChat(text); return true; }
    if (!this.friend) { this.toast('Elige un amigo para chatear.'); return false; }
    this.mp.dm(this.friend, text);
    return true;
  }

  _onDm(m) {
    const me = this.me().toLowerCase();
    const mine = String(m.from || '').toLowerCase() === me;
    const other = String(mine ? m.to : m.from || '');
    const key = other.toLowerCase();
    const msg = this._toMsg(m.from, m.text, m.ts);
    (this.dms[key] = this.dms[key] || []).push(msg);
    const open = this._chatOpen() && this.tab === 'friends' && this.friend && this.friend.toLowerCase() === key;
    if (open) { this.gPanel.add(msg); return; }
    if (!mine) {
      this.unread[key] = (this.unread[key] || 0) + 1;
      this._updateUnread();
      if (this._chatOpen() && this.tab === 'friends') this._renderFriendChips();
      this.toast('● ' + m.from + ': ' + m.text, 4200);
    }
  }

  // ------------------------------------------------------------ salas
  _onRoomJoined(m) {
    const first = !this.lobby.activeRoom || this.lobby.activeRoom.code !== m.code;
    this.lobby.activeRoom = { code: m.code, host: m.host, mode: m.mode || 'cooperativo', difficulty: m.difficulty || 'normal', map: m.map || 'original', started: !!m.started, players: [...new Set(m.players || [])] };
    this.lobby.setGameMode('multiplayer');
    if (first) {
      this.roomMsgs = [];
      this.rPanel && this.rPanel.clear();
      this.mPanel && this.mPanel.clear();
      this._roomSystem('Entraste a la sala ' + m.code);
      this.toast('Sala: ' + m.code);
    }
    this.renderRoom();
    this.refreshRooms();
  }

  _onRoomLeft(m) {
    const was = !!this.lobby.activeRoom;
    this.lobby.activeRoom = null;
    this.roomMsgs = [];
    if (was) {
      this._roomSystem(m && m.reason === 'disconnect' ? 'Se perdió la conexión con el servidor' : 'Saliste de la sala');
      if (m && m.reason === 'disconnect') this.toast('Se perdió la conexión. Reconectando…');
    }
    this.renderRoom();
    this.closeMatchChat();
  }

  _onRoomUpdate(m) {
    if (!this.lobby.activeRoom || (m.code && m.code !== this.lobby.activeRoom.code)) return;
    if (Array.isArray(m.players)) this.lobby.activeRoom.players = [...new Set(m.players)];
    if (m.host) this.lobby.activeRoom.host = m.host;
    if (m.map) this.lobby.activeRoom.map = m.map;
    if (m.mode) this.lobby.activeRoom.mode = m.mode;
    if (m.difficulty) this.lobby.activeRoom.difficulty = m.difficulty;
    if (typeof m.started === 'boolean') this.lobby.activeRoom.started = m.started;
    this.renderRoom();
  }

  _syncRoomFromList() {
    const cur = this.lobby.activeRoom;
    if (!cur) return;
    const r = this.rooms.find((x) => x.code === cur.code);
    if (!r || !Array.isArray(r.names)) return;
    const before = cur.players.join('|');
    const after = [...new Set(r.names)];
    if (before === after.join('|')) return;
    const joined = after.filter((n) => !cur.players.includes(n));
    const left = cur.players.filter((n) => !after.includes(n));
    cur.players = after;
    joined.forEach((n) => { if (n !== this.me()) this._roomSystem(n + ' entró a la sala'); });
    left.forEach((n) => this._roomSystem(n + ' salió de la sala'));
    this.renderRoom();
  }

  refreshRooms(manual) {
    if (!this.connected) { if (manual) this._need(); this.renderWorlds(); return; }
    this.mp.listRooms();
  }

  _autoRefresh() {
    const screen = this.$('screen-lobby');
    if (screen && screen.classList.contains('active')) this.refreshRooms();
  }

  onLobbyOpen() {
    this.renderStatus();
    this.renderRoom();
    this.refreshRooms();
  }

  renderRoom() {
    const room = this.lobby.activeRoom;
    const set = (id, text) => { const el = this.$(id); if (el) el.textContent = text; };
    set('lobby-room-code', room ? room.code : 'SIN SALA');
    set('lobby-room-leader', room ? (room.host || '—') : '—');
    const mi = ROOM_MAPS[(room && room.map) || 'original'] || ROOM_MAPS.original;
    set('lobby-room-map', room ? mi.name : '—');
    set('lobby-room-mode', room ? 'Cooperativo' : '—');
    set('lobby-room-difficulty', room ? ({ facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' }[room.difficulty] || 'Normal') : '—');
    const pingFresh = this.mp && this.mp.lastPingAt && Date.now() - this.mp.lastPingAt < 30000;
    set('lobby-room-ping', pingFresh ? Math.round(this.mp.pingMs) + ' ms' : '—');
    const card = this.$('lobby-room-mapcard');
    const isHost = !!(room && room.host && String(room.host).toLowerCase() === this.me().toLowerCase());
    if (card) {
      card.hidden = !room;
      const img = card.querySelector('.rmc-img');
      if (img) { img.style.backgroundImage = mi.img ? `url('${mi.img}')` : 'linear-gradient(135deg,#243126,#0d140f)'; img.textContent = mi.img ? '' : '●'; }
      const nm = card.querySelector('.rmc-name'); if (nm) nm.textContent = mi.name;
      const chg = card.querySelector('.rmc-change'); if (chg) chg.hidden = !isHost;
      const note = card.querySelector('.rmc-note'); if (note) note.textContent = isHost ? 'Tú eliges el mapa de la sala.' : 'El anfitrión elige el mapa.';
    }
    set('lobby-room-state', room ? (room.started ? 'En partida' : 'En sala') : (this.connected ? 'Conectado' : 'Desconectado'));
    const list = this.$('lobby-players-list');
    if (list) {
      if (!room) {
        list.innerHTML = '<div class="lobby-player-slot"><span class="slot-dot waiting"></span><em>Crea una sala o únete a una con su código.</em></div>';
      } else {
        const me = this.me().toLowerCase();
        if (!list._kickBound) {
          list._kickBound = true;
          list.addEventListener('click', (e) => {
            const b = e.target.closest('[data-kick]'); if (!b) return;
            if (window.confirm('¿Expulsar a ' + b.dataset.kick + ' de la sala?')) this.mp.kickPlayer(b.dataset.kick);
          });
        }
        list.innerHTML = room.players.map((p) => {
          const host = room.host && p.toLowerCase() === String(room.host).toLowerCase();
          const you = p.toLowerCase() === me;
          return `<div class="lobby-player-slot"><span class="slot-dot ready"></span>${avatarChip(p, 'sm')}<b>${esc(p)}</b>${host ? ' <span class="cx-tag">★ líder</span>' : ''}${you ? ' <span class="cx-tag you">tú</span>' : ''}${(isHost && !you) ? ` <button class="btn danger kick-btn" type="button" data-kick="${esc(p)}">EXPULSAR</button>` : ''}</div>`;
        }).join('');
      }
    }
    const leave = this.$('btn-room-leave'); if (leave) leave.disabled = !room;
    const copy = this.$('btn-room-copy'); if (copy) copy.disabled = !room;
    const start = this.$('btn-room-start'); if (start) start.disabled = !room;
    if (this.rPanel) this.rPanel.setDisabled(!room || !this.connected, room ? 'Sin conexión con el servidor' : 'Únete a una sala para chatear');
    this.renderWorlds();
    this.lobby._renderModeState && this.lobby._renderModeState();
  }

  renderWorlds() {
    const box = this.$('lobby-worlds');
    if (!box) return;
    if (!this.connected) { box.innerHTML = '<p class="fr-empty">Sin conexión con el servidor. Reintentando…</p>'; return; }
    const rooms = this.rooms || [];
    if (!rooms.length) { box.innerHTML = '<p class="fr-empty">No hay salas activas. Crea una y aparecerá aquí.</p>'; return; }
    const cur = this.lobby.activeRoom;
    const pingFresh = this.mp && this.mp.lastPingAt && Date.now() - this.mp.lastPingAt < 30000;
    const pingLabel = pingFresh ? `Ping servidor: ${Math.round(this.mp.pingMs)} ms` : 'Ping servidor: —';
    const difficultyName = (value) => ({ facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' }[value] || 'Normal');
    box.innerHTML = rooms.map((r) => {
      const mine = cur && cur.code === r.code;
      const maxPlayers = Number(r.maxPlayers) || 8;
      const full = r.count >= maxPlayers;
      const action = mine ? '<span class="cx-tag you">tu sala</span>'
        : full ? '<span class="cx-tag">llena</span>'
        : `<button class="btn" data-join-room="${esc(r.code)}" type="button">UNIRSE</button>`;
      const status = r.expiresAt ? 'Vacía · se elimina en ' + Math.max(0, Math.ceil((r.expiresAt - Date.now()) / 60000)) + ' min' : r.started ? 'En partida' : 'Esperando';
      return `<div class="fr-row room-browser-row">
        <span class="fr-avatar">●</span>
        <div class="fr-info"><b>${esc(r.code)} · ${esc(r.host || 'Sin anfitrión')}</b>
          <small>${r.count}/${maxPlayers} jugadores · ${esc(r.mode === 'cooperativo' ? 'Cooperativo' : (r.mode || 'Cooperativo'))} · ${esc(difficultyName(r.difficulty))} · ${esc(ROOM_MAPS[r.map]?.name || 'Mundo original')} · ${esc(status)} · ${esc(pingLabel)}</small>
          <small class="room-browser-players">${esc((r.names || []).join(', '))}</small>
        </div>
        ${action}
      </div>`;
    }).join('');
  }

  _sendRoom(text) {
    if (!this.lobby.activeRoom) { this.toast('Únete a una sala para chatear.'); return false; }
    if (!this._need()) return false;
    this.mp.sendChat(text);
    return true;
  }

  _roomSystem(text) {
    const msg = { system: true, text, ts: Date.now() };
    this.roomMsgs.push(msg);
    this.rPanel && this.rPanel.add(msg);
    this.mPanel && this.mPanel.add(msg);
  }

  _onRoomChat(m) {
    const msg = this._toMsg(m.username, m.text, m.ts);
    this.roomMsgs.push(msg);
    this.rPanel && this.rPanel.add(msg);
    this.mPanel && this.mPanel.add(msg);
    const body = this.$('match-chat-body');
    if (!msg.mine && body && body.hidden) {
      this.matchUnread += 1;
      this._renderMatchBadge();
      this._peek(msg);
    }
  }

  // ------------------------------------------------------------ chat dentro de la partida
  _renderMatchBadge() {
    const c = this.$('match-chat-count');
    if (!c) return;
    c.textContent = String(this.matchUnread);
    c.hidden = this.matchUnread === 0;
  }

  _peek(msg) {
    const el = this.$('match-chat-peek');
    if (!el) return;
    el.textContent = msg.from + ': ' + msg.text;
    el.hidden = false;
    clearTimeout(this._peekTimer);
    this._peekTimer = setTimeout(() => { el.hidden = true; }, 4200);
  }

  openMatchChat() {
    const box = this.$('match-chat'), body = this.$('match-chat-body');
    if (!box || !body || box.hidden) return;
    body.hidden = false;
    this.matchUnread = 0;
    this._renderMatchBadge();
    const peek = this.$('match-chat-peek'); if (peek) peek.hidden = true;
    this.mPanel && this.mPanel._scrollBottom();
    setTimeout(() => this.mPanel && this.mPanel.focus(), 60);
  }

  closeMatchChat() {
    const body = this.$('match-chat-body');
    if (body) body.hidden = true;
  }

  _poll() {
    const box = this.$('match-chat');
    if (!box) return;
    const g = this.game;
    const inGame = (g.state === 'playing' || g.state === 'paused') && !(g.hudEditor && g.hudEditor.editing);
    const show = !!(this.mp && this.mp.currentRoom && inGame);
    if (box.hidden === show) box.hidden = !show;
    if (!show) this.closeMatchChat();
    this.renderStatus();
  }
}
