// Dead Horizon - Cliente de Red Multijugador (WebSockets + Render + Neon)
import * as THREE from 'three';
import { createSurvivor } from './characters.js';

export class MultiplayerClient {
  constructor(scene, player, getAuthUser) {
    this.scene = scene;
    this.getPlayer = typeof player === 'function' ? player : () => player;
    this.getAuthUser = getAuthUser;
    this.serverUrl = localStorage.getItem('deadHorizon.wsUrl') || 'wss://zombi-servidor.onrender.com';
    this.socket = null;
    this.selfId = null;
    this.remotePlayers = new Map(); // id -> { mesh, data, label }
    this.sendInterval = 0.05; // 20 updates por segundo
    this.sendTimer = 0;
    this.isConnected = false;
    this.currentRoom = null;
    this.listeners = {};

    this.connect();
  }

  connect() {
    // una sola conexión a la vez: si ya hay una abierta o conectándose, no abrir otra
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) return;
    try {
      this.socket = new WebSocket(this.serverUrl);

      this.socket.addEventListener('open', () => {
        this.isConnected = true;
        console.log('Conectado al servidor multijugador global:', this.serverUrl);
        const user = this.getAuthUser() || { username: 'Superviviente_' + Math.floor(Math.random() * 999) };
        let token = null;
        try { token = localStorage.getItem('deadHorizon.authToken'); } catch (e) { /* sin almacenamiento */ }
        this.socket.send(JSON.stringify({
          type: 'join',
          username: user.username,
          token,
          x: this.getPlayer()?.position?.x || 0,
          y: this.getPlayer()?.position?.y || 0,
          z: this.getPlayer()?.position?.z || 0,
          yaw: this.getPlayer()?.group?.rotation?.y || 0
        }));
      });

      this.socket.addEventListener('message', (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.handleMessage(msg);
        } catch (_) {}
      });

      this.socket.addEventListener('close', () => {
        this.isConnected = false;
        this.currentRoom = null;
        console.log('Desconectado del servidor multijugador. Reintentando en 6s...');
        this.clearRemotePlayers();
        if (!this._retryTimer) {
          this._retryTimer = setTimeout(() => { this._retryTimer = null; this.connect(); }, 6000);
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
    if (this.socket && this.socket.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(obj));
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
  createRoom() { this.send({ type: 'room_create' }); }
  joinRoom(code) { this.send({ type: 'room_join', code: String(code || '').trim().toUpperCase() }); }
  leaveRoom() { this.send({ type: 'room_leave' }); }
  listRooms() { this.send({ type: 'room_list' }); }
  sendChat(text) {
    const t = String(text || '').trim();
    if (t) this.send({ type: 'chat', text: t });
  }

  handleMessage(msg) {
    if (msg.type === 'room_joined') {
      this.currentRoom = msg.code;
      this.clearRemotePlayers();
      this.emit('room_joined', msg);
      return;
    }
    if (msg.type === 'room_left') {
      this.currentRoom = null;
      this.clearRemotePlayers();
      this.emit('room_left', msg);
      return;
    }
    if (msg.type === 'room_list') { this.emit('room_list', msg); return; }
    if (msg.type === 'room_started') { this.emit('room_started', msg); return; }
    if (msg.type === 'room_error') { this.emit('room_error', msg); return; }
    if (msg.type === 'chat_msg') { this.emit('chat', msg); return; }
    if (msg.type === 'global_history') { this.emit('global_history', msg); return; }
    if (msg.type === 'global_chat') { this.emit('global_chat', msg); return; }
    if (msg.type === 'dm') { this.emit('dm', msg); return; }
    if (msg.type === 'dm_history') { this.emit('dm_history', msg); return; }
    if (msg.type === 'dm_error') { this.emit('dm_error', msg); return; }
    if (msg.type === 'init') {
      this.selfId = msg.selfId;
      for (const p of msg.players) {
        if (p.id !== this.selfId) this.spawnRemotePlayer(p);
      }
      return;
    }

    if (msg.type === 'player_joined') {
      if (msg.player.id !== this.selfId) this.spawnRemotePlayer(msg.player);
      return;
    }

    if (msg.type === 'player_moved') {
      const rp = this.remotePlayers.get(msg.id);
      if (rp) {
        rp.mesh.position.set(msg.x, msg.y, msg.z);
        rp.mesh.rotation.y = msg.yaw;
      }
      return;
    }

    if (msg.type === 'player_left') {
      this.removeRemotePlayer(msg.id);
      return;
    }
  }

  spawnRemotePlayer(data) {
    if (this.remotePlayers.has(data.id)) return;

    // Crear avatar 3D para el otro jugador en línea
    const mesh = createSurvivor({
      gender: data.character || 'male_athletic',
      shirt: '#3b82f6',
      pants: '#1d4ed8',
      skin: '#e2ab88'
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
    ctx.roundRect(10, 10, 236, 44, 8);
    ctx.fill();
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#ffd453';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(data.username, 128, 32);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, depthWrite: false });
    const nameSprite = new THREE.Sprite(spriteMat);
    nameSprite.position.set(0, 2.25, 0);
    nameSprite.scale.set(1.4, 0.35, 1);
    mesh.add(nameSprite);

    this.remotePlayers.set(data.id, { mesh, data });
  }

  removeRemotePlayer(id) {
    const rp = this.remotePlayers.get(id);
    if (rp) {
      this.scene.remove(rp.mesh);
      this.remotePlayers.delete(id);
    }
  }

  clearRemotePlayers() {
    for (const [id, rp] of this.remotePlayers) {
      this.scene.remove(rp.mesh);
    }
    this.remotePlayers.clear();
  }

  update(dt) {
    if (!this.isConnected || !this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    const p = this.getPlayer();
    if (!p || !p.position || !p.group) return; // el jugador aún no está listo

    this.sendTimer += dt;
    if (this.sendTimer >= this.sendInterval) {
      this.sendTimer = 0;
      this.socket.send(JSON.stringify({
        type: 'move',
        x: p.position.x,
        y: p.position.y,
        z: p.position.z,
        yaw: p.group.rotation.y,
        action: p.stamina < 10 ? 'exhausted' : 'move',
        health: p.health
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
