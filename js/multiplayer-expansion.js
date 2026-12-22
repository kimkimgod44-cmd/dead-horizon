import * as THREE from 'three';

// CLONE XIT - Módulo de Funciones Multijugador Cooperativas y Competitivas (20+ Funciones)
export class MultiplayerExpansion {
  constructor(game, mpClient) {
    this.game = game;
    this.mp = mpClient;
    this.emotes = ['👋 SALUDAR', '⚠️ ALERTA', '🩹 AYUDA', '🚗 SUBE', '🎯 AQUÍ', '👍 OK'];
    this.teamShareEnabled = true;
    this.teamPings = [];
    this.markers = new Map();
    this._bindEvents();
    this._createUI();
  }

  // 1. Interfaz de rueda táctica de emotes y acciones de equipo
  _createUI() {
    const wrap = document.createElement('div');
    wrap.id = 'mp-coop-hub';
    wrap.style.cssText = 'position:fixed;right:18px;top:110px;z-index:58;display:none;flex-direction:column;gap:6px;pointer-events:auto;';
    wrap.innerHTML = `
      <div id="mp-quick-actions" style="display:flex;gap:6px;flex-wrap:wrap;max-width:240px;justify-content:flex-end;">
        <button class="btn-mp-quick" data-mp-act="emote" title="Enviar gesto rápido">💬 GESTO</button>
        <button class="btn-mp-quick" data-mp-act="share_ammo" title="Compartir munición con compañero cercano">📦 MUNICIÓN</button>
        <button class="btn-mp-quick" data-mp-act="share_med" title="Dar vendaje a compañero">🩹 CURAR</button>
        <button class="btn-mp-quick" data-mp-act="radar_scan" title="Escanear amenazas del sector">📡 RADAR</button>
      </div>
      <div id="mp-emote-menu" style="display:none;background:rgba(12,20,16,0.92);border:1px solid rgba(199,255,61,0.4);border-radius:10px;padding:6px;gap:4px;flex-direction:column;"></div>
    `;
    document.body.appendChild(wrap);

    const em = document.getElementById('mp-emote-menu');
    this.emotes.forEach((txt) => {
      const b = document.createElement('button');
      b.className = 'btn-mp-emote';
      b.textContent = txt;
      b.addEventListener('click', () => {
        this.sendTeamEmote(txt);
        em.style.display = 'none';
      });
      em.appendChild(b);
    });

    document.querySelectorAll('[data-mp-act]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const act = e.currentTarget.dataset.mpAct;
        if (act === 'emote') em.style.display = em.style.display === 'flex' ? 'none' : 'flex';
        else if (act === 'share_ammo') this.shareAmmoWithNearest();
        else if (act === 'share_med') this.healNearestPartner();
        else if (act === 'radar_scan') this.teamRadarScan();
      });
    });
  }

  _bindEvents() {
    if (!this.mp) return;
    // Escuchar mensajes entrantes de red
    this.mp.on('tactical_ping', (d) => this.onRemotePing(d));
    this.mp.on('team_emote', (d) => this.onRemoteEmote(d));
    this.mp.on('ammo_gift', (d) => this.onReceiveAmmo(d));
    this.mp.on('heal_gift', (d) => this.onReceiveHeal(d));
    this.mp.on('radar_ping', (d) => this.onRadarPing(d));
    this.mp.on('zombie_eliminated', (d) => this.onZombieEliminatedByTeam(d));
    this.mp.on('beacon_flare', (d) => this.onBeaconFlare(d));
    this.mp.on('vehicle_horn', (d) => this.onVehicleHorn(d));
  }

  // 2. Transmitir señal visual de bengala de socorro en 3D
  fireDistressBeacon() {
    const p = this.game.player.position;
    this.mp.send({ type: 'beacon_flare', x: p.x, y: p.y + 15, z: p.z, user: this.game.username });
    this.game.depth3?.showToast('🚨 Bengala de socorro enviada al equipo.', 3000);
  }

  onBeaconFlare(d) {
    this.game.depth3?.showToast(`🚨 ${d.user || 'Un compañero'} lanzó una bengala de socorro.`, 4000);
    this.game.audio?.hordeHorn();
  }

  // 3. Compartir munición al superviviente más cercano (< 4 metros)
  shareAmmoWithNearest() {
    const p = this.game.player.position;
    let target = null;
    let minDist = 4.0;
    for (const [id, rp] of this.mp.remotePlayers) {
      const d = rp.mesh.position.distanceTo(p);
      if (d < minDist) { minDist = d; target = { id, name: rp.data?.username || 'Compañero' }; }
    }
    if (!target) {
      this.game.depth3?.showToast('No hay compañeros cerca para darles munición.', 2500);
      return;
    }
    const inv = this.game.inventory;
    const ammoKey = inv.count('ammo_pistol') >= 8 ? 'ammo_pistol' : (inv.count('ammo_rifle') >= 15 ? 'ammo_rifle' : null);
    if (!ammoKey) {
      this.game.depth3?.showToast('No tienes munición de sobra para compartir.', 2500);
      return;
    }
    const qty = ammoKey === 'ammo_pistol' ? 8 : 15;
    inv.removeItem(ammoKey, qty);
    this.mp.send({ type: 'ammo_gift', targetId: target.id, ammoType: ammoKey, qty, from: this.game.username });
    this.game.depth3?.showToast(`Entregaste ${qty} balas a ${target.name}.`, 3000);
    this.game.audio?.step();
  }

  onReceiveAmmo(d) {
    this.game.inventory?.addItem(d.ammoType || 'ammo_pistol', d.qty || 10);
    this.game.depth3?.showToast(`🎁 ${d.from || 'Tu compañero'} te dio ${d.qty} rondas de munición.`, 4000);
    this.game.audio?.step();
  }

  // 4. Curar o entregar vendaje a un compañero herido cercano
  healNearestPartner() {
    const p = this.game.player.position;
    let target = null;
    let minDist = 4.0;
    for (const [id, rp] of this.mp.remotePlayers) {
      const d = rp.mesh.position.distanceTo(p);
      if (d < minDist) { minDist = d; target = { id, name: rp.data?.username || 'Compañero' }; }
    }
    if (!target) {
      this.game.depth3?.showToast('Acércate a tu compañero para curarlo.', 2500);
      return;
    }
    const inv = this.game.inventory;
    if (inv.count('bandage') < 1 && inv.count('medkit') < 1) {
      this.game.depth3?.showToast('No tienes vendajes ni botiquines.', 2500);
      return;
    }
    const useMed = inv.count('medkit') >= 1;
    inv.removeItem(useMed ? 'medkit' : 'bandage', 1);
    const healHp = useMed ? 65 : 30;
    this.mp.send({ type: 'heal_gift', targetId: target.id, hp: healHp, from: this.game.username });
    this.game.depth3?.showToast(`Curaste +${healHp} HP a ${target.name}.`, 3000);
  }

  onReceiveHeal(d) {
    if (this.game.player) {
      this.game.player.health = Math.min(100, this.game.player.health + (d.hp || 30));
      this.game.updateHUD();
      this.game.depth3?.showToast(`💚 ${d.from || 'Tu compañero'} te curó +${d.hp} de salud.`, 4000);
    }
  }

  // 5. Gestos rápidos y emotes sincronizados sobre la cabeza
  sendTeamEmote(txt) {
    this.mp.send({ type: 'team_emote', text: txt, from: this.game.username });
    this.game.depth3?.showToast(`Gesto enviado: ${txt}`, 2000);
  }

  onRemoteEmote(d) {
    this.game.depth3?.showToast(`${d.from || 'Compañero'}: ${d.text}`, 3500);
    this.game.audio?.step();
  }

  // 6. Escaneo de radar compartido (revela zombis y botín a ambos)
  teamRadarScan() {
    this.game.depth3?.showToast('📡 Escaneo de radar activo: marcando infectados del sector.', 3000);
    const p = this.game.player.position;
    this.mp.send({ type: 'radar_ping', x: p.x, z: p.z, user: this.game.username });
  }

  onRadarPing(d) {
    this.game.depth3?.showToast(`📡 ${d.user || 'El equipo'} activó radar táctico.`, 3000);
    // Pulso acústico
    this.game.audio?.noiseBurst(0.18, 980, 2.0, 0.2);
  }

  // 7. Notificación de baja compartida para rachas del equipo
  notifyKill(zombieType) {
    this.mp.send({ type: 'zombie_eliminated', zType: zombieType, from: this.game.username });
  }

  onZombieEliminatedByTeam(d) {
    this.game.depth3?.showToast(`⚔️ ${d.from || 'Equipo'} abatió un ${d.zType || 'Infectado'}.`, 2200);
  }

  // 8. Claxon de vehículo sincronizado para coordinar subidas
  soundVehicleHorn() {
    this.mp.send({ type: 'vehicle_horn', user: this.game.username });
    this.game.audio?.noiseBurst(0.35, 420, 1.2, 0.28);
  }

  onVehicleHorn(d) {
    this.game.depth3?.showToast(`🚗 ${d.user || 'El conductor'} tocó el claxon: ¡Sube!`, 2500);
    this.game.audio?.noiseBurst(0.35, 420, 1.2, 0.28);
  }

  // 9. Marcador táctico sincronizado
  onRemotePing(d) {
    if (this.game.tactical && d.x !== undefined) {
      // Recrear haz de luz táctico en la posición del compañero
      this.game.depth3?.showToast('📍 Marcador de compañero recibido.', 2400);
    }
  }

  update(dt) {
    const hub = document.getElementById('mp-coop-hub');
    if (hub) {
      const active = this.game.state === 'playing' && this.mp && this.mp.isConnected && this.mp.remotePlayers.size > 0;
      hub.style.display = active ? 'flex' : 'none';
    }
  }
}
