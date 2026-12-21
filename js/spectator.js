// CLONE XIT - Modo espectador
// 1) Jugador caído en una sala: observa a sus compañeros hasta reaparecer.
// 2) Ver en vivo la partida de un amigo (al amigo solo le llega un aviso).
import * as THREE from 'three';
import { createZombie } from './characters.js';
import { ZOMBIE_TYPES } from './config.js';

const RESPAWN_SECONDS = 15;
const ZOMBIE_TYPE_KEYS = Object.keys(ZOMBIE_TYPES);

export class Spectator {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.mode = null;          // 'dead' | 'friend'
    this.targetId = null;
    this.respawnLeft = 0;
    this.pool = [];            // infectados fantasma del compañero observado
    this.zData = new Map();    // id del jugador -> { list, at }
    this.saved = null;
    this.bound = null;
    this._buildUI();
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.active && this.mode === 'friend') this.leave();
    });
  }

  // ------------------------------------------------------------ red
  bind(mp) {
    if (!mp || this.bound === mp) return;
    this.bound = mp;
    mp.getZombieSnapshot = () => this.game.zombieSnapshot();
    mp.on('spectate_started', (m) => this._onFriendStarted(m));
    mp.on('spectate_error', (m) => this.game.depth3?.showToast(m.error || 'No se pudo ver esa partida.', 3500));
    mp.on('spectate_ended', (m) => this._onFriendEnded(m));
    mp.on('spectated_by', (m) => {
      if (m && m.username) this.game.depth3?.showToast(`${m.username} te está viendo en vivo`, 4500);
    });
    mp.on('spec_zombies', (m) => {
      if (m && m.id && Array.isArray(m.z)) this.zData.set(m.id, { list: m.z, at: performance.now() });
    });
  }

  get mp() { return this.game.multiplayer; }

  // ------------------------------------------------------------ interfaz
  _buildUI() {
    const bar = document.createElement('div');
    bar.id = 'spectator-bar';
    bar.style.cssText = 'position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:95;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:rgba(8,12,10,.92);border:1px solid rgba(199,255,61,.45);color:#eef5ea;font:13px/1.25 system-ui,sans-serif;max-width:96vw;box-sizing:border-box';
    const info = document.createElement('div');
    info.style.cssText = 'flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis';
    info.innerHTML = '<b id="spec-title" style="font-size:11px;letter-spacing:1.5px;color:#c7ff3d">ESPECTADOR</b><br><span id="spec-target">-</span><small id="spec-note" style="opacity:.75;margin-left:8px"></small>';
    bar.append(info);
    const mk = (id, text, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.id = id; b.textContent = text;
      b.style.cssText = 'min-width:44px;min-height:44px;padding:0 12px;border-radius:9px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.07);color:#eef5ea;font:700 12px system-ui,sans-serif;letter-spacing:.5px';
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
      return b;
    };
    this.btnPrev = mk('spec-prev', 'ANT.', () => this.cycle(-1));
    this.btnNext = mk('spec-next', 'SIG.', () => this.cycle(1));
    this.btnMain = mk('spec-main', 'SALIR', () => this.leave());
    this.btnMain.style.background = 'rgba(199,255,61,.16)';
    this.btnMain.style.borderColor = 'rgba(199,255,61,.5)';
    bar.append(this.btnPrev, this.btnNext, this.btnMain);
    bar.style.display = 'none';
    document.body.appendChild(bar);
    this.bar = bar;
    this.elTarget = info.querySelector('#spec-target');
    this.elTitle = info.querySelector('#spec-title');
    this.elNote = info.querySelector('#spec-note');
  }

  // ------------------------------------------------------------ jugadores observables
  candidates() {
    const mp = this.mp;
    if (!mp) return [];
    const all = Array.from(mp.remotePlayers.entries());
    const alive = all.filter(([, rp]) => rp.health === undefined || rp.health > 0);
    return (alive.length ? alive : this.mode === 'friend' ? all : []).map(([id, rp]) => ({ id, rp }));
  }

  current() {
    const mp = this.mp;
    return mp && this.targetId ? mp.remotePlayers.get(this.targetId) : null;
  }

  cycle(dir) {
    const list = this.candidates();
    if (!list.length) return;
    let i = list.findIndex((c) => c.id === this.targetId);
    i = (i + dir + list.length) % list.length;
    this._setTarget(list[i].id);
  }

  _setTarget(id) {
    this.targetId = id;
    this._firstFrame = true;
    const rp = this.current();
    if (this.elTarget) this.elTarget.textContent = rp && rp.data ? rp.data.username : '-';
  }

  // ------------------------------------------------------------ entrar y salir
  _begin(mode) {
    const g = this.game;
    this.active = true;
    this.mode = mode;
    this.saved = {
      pos: g.player.position.clone(),
      visible: g.player.group.visible
    };
    g.player.group.visible = false;
    g.hud?.classList.remove('active');
    g.input.enabled = false;
    for (const z of g.zombies?.zombies || []) if (z.model) z.model.visible = false;
    this.bar.style.display = 'flex';
  }

  // Jugador caído en una sala: devuelve true si hay a quién observar
  startDead() {
    const mp = this.mp;
    if (this.active || !mp || !mp.isConnected || !mp.currentRoom) return false;
    const alive = Array.from(mp.remotePlayers.values()).some((rp) => rp.health === undefined || rp.health > 0);
    if (!alive) return false;
    this._begin('dead');
    this.respawnLeft = RESPAWN_SECONDS;
    this.elTitle.textContent = 'HAS CAIDO - ESPECTADOR';
    this.btnMain.textContent = 'REAPARECER';
    mp.watchZombies(true);
    this._setTarget(this.candidates()[0]?.id);
    return true;
  }

  // Ver en vivo la partida de un amigo
  watchFriend(name) {
    const g = this.game;
    const mp = this.mp;
    if (!mp || !mp.isConnected) { g.depth3?.showToast('Conéctate al servidor para ver partidas en vivo.', 3500); return; }
    if (mp.currentRoom) { g.depth3?.showToast('Sal de tu sala para ver la partida de un amigo.', 3500); return; }
    if (g.state === 'playing' || g.state === 'paused') return;
    this._pendingFriend = String(name || '').trim();
    mp.spectateFriend(this._pendingFriend);
  }

  _onFriendStarted(msg) {
    const keep = this.active ? this.saved : null;
    if (this.active) this._cleanup(false);
    const g = this.game;
    this._begin('friend');
    if (keep) this.saved = keep;
    g.state = 'spectating';
    Object.values(g.screens).forEach((s) => s.classList.remove('active'));
    this.elTitle.textContent = 'EN VIVO';
    this.btnMain.textContent = 'SALIR';
    this._setTarget(msg.targetId && this.mp.remotePlayers.has(msg.targetId) ? msg.targetId : this.candidates()[0]?.id);
  }

  _onFriendEnded(msg) {
    if (!this.active || this.mode !== 'friend') return;
    const reasons = { room_closed: 'La partida terminó.', disconnect: 'Se perdió la conexión.' };
    const text = reasons[msg && msg.reason];
    this.stop();
    if (text) this.game.depth3?.showToast(text, 3500);
  }

  // Botón principal de la barra
  leave() {
    if (!this.active) return;
    if (this.mode === 'dead') { this.stop(true); return; }
    this.mp?.stopSpectate();
    this.stop();
  }

  stop(respawn = false) {
    if (!this.active) return;
    const mode = this.mode;
    this._cleanup(true);
    const g = this.game;
    if (mode === 'dead') {
      this.mp?.watchZombies(false);
      g.respawnAtBase();
    } else {
      g.state = 'menu';
      g.showScreen('menu');
    }
  }

  _cleanup(restore) {
    const g = this.game;
    this.active = false;
    this.bar.style.display = 'none';
    this.targetId = null;
    for (const m of this.pool) g.scene.remove(m);
    this.pool = [];
    this.zData.clear();
    for (const z of g.zombies?.zombies || []) if (z.model) z.model.visible = true;
    if (this.saved && restore) {
      g.player.position.copy(this.saved.pos);
      g.player.group.position.copy(this.saved.pos);
      g.player.group.visible = this.saved.visible;
    }
    this.saved = null;
    if (this.mode === 'friend') this.mp?.clearRemotePlayers();
    this.mode = null;
  }

  // ------------------------------------------------------------ cada fotograma
  update(dt) {
    if (!this.active) return;
    const g = this.game;
    const mp = this.mp;
    if (!mp) { this.stop(this.mode === 'dead'); return; }
    mp.smoothRemotes(dt);

    // el observado se fue o murió: pasar a otro
    let rp = this.current();
    const stillOk = rp && (this.mode === 'friend' || rp.health === undefined || rp.health > 0);
    if (!stillOk) {
      const next = this.candidates()[0];
      if (next) this._setTarget(next.id);
      else if (this.mode === 'dead') { this.stop(true); return; }
      rp = this.current();
    }

    if (this.mode === 'dead') {
      this.respawnLeft -= dt;
      this.elNote.textContent = `Reapareces en ${Math.max(0, Math.ceil(this.respawnLeft))} s`;
      if (this.respawnLeft <= 0) { this.stop(true); return; }
    } else {
      this.elNote.textContent = `${mp.remotePlayers.size} jugador(es)`;
    }
    if (!rp) return;

    // el mundo, la lluvia y el sonido siguen a quien se observa
    const pos = rp.mesh.position;
    g.player.position.set(pos.x, pos.y, pos.z);
    g.player.group.position.copy(g.player.position);

    // cámara en tercera persona detrás del jugador
    const yaw = rp.mesh.rotation.y;
    const back = 5.2;
    const desired = new THREE.Vector3(pos.x - Math.sin(yaw) * back, pos.y + 2.9, pos.z - Math.cos(yaw) * back);
    if (this._firstFrame) { g.camera.position.copy(desired); this._firstFrame = false; }
    else g.camera.position.lerp(desired, 1 - Math.pow(0.002, dt));
    g.camera.lookAt(pos.x, pos.y + 1.4, pos.z);

    this._syncZombies(dt);
  }

  // Infectados del jugador observado (llegan 4 veces por segundo)
  _syncZombies(dt) {
    const data = this.zData.get(this.targetId);
    const fresh = data && performance.now() - data.at < 2000;
    const list = fresh ? data.list : [];
    const g = this.game;
    while (this.pool.length < list.length) {
      const m = createZombie('walker');
      m.userData.zType = 'walker';
      m.visible = false;
      g.scene.add(m);
      this.pool.push(m);
    }
    const k = 1 - Math.pow(0.0005, dt);
    for (let i = 0; i < this.pool.length; i++) {
      const m = this.pool[i];
      const z = list[i];
      if (!z) { m.visible = false; continue; }
      const type = ZOMBIE_TYPE_KEYS[z[0]] || 'walker';
      if (m.userData.zType !== type) {
        const fresh2 = createZombie(type);
        fresh2.userData.zType = type;
        fresh2.position.copy(m.position);
        g.scene.remove(m);
        g.scene.add(fresh2);
        this.pool[i] = fresh2;
        fresh2.position.set(z[1], z[2], z[3]);
        fresh2.rotation.y = z[4];
        continue;
      }
      if (!m.visible) { m.position.set(z[1], z[2], z[3]); m.rotation.y = z[4]; m.visible = true; continue; }
      m.position.x += (z[1] - m.position.x) * k;
      m.position.y += (z[2] - m.position.y) * k;
      m.position.z += (z[3] - m.position.z) * k;
      let dy = z[4] - m.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      m.rotation.y += dy * k;
    }
  }
}
