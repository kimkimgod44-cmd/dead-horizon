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

    this.connect();
  }

  connect() {
    try {
      this.socket = new WebSocket(this.serverUrl);

      this.socket.addEventListener('open', () => {
        this.isConnected = true;
        console.log('Conectado al servidor multijugador global:', this.serverUrl);
        const user = this.getAuthUser() || { username: 'Superviviente_' + Math.floor(Math.random() * 999) };
        this.socket.send(JSON.stringify({
          type: 'join',
          username: user.username,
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
        console.log('Desconectado del servidor multijugador. Reintentando en 6s...');
        this.clearRemotePlayers();
        setTimeout(() => this.connect(), 6000);
      });

      this.socket.addEventListener('error', () => {
        this.isConnected = false;
      });
    } catch (err) {
      console.warn('No se pudo establecer conexión WebSocket directa:', err.message);
    }
  }

  handleMessage(msg) {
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
