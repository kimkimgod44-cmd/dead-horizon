// CLONE XIT - Revivir compañeros: el caído observa a su equipo y quien llega a su lado, manteniendo REVIVIR 3 s, lo levanta
const HOLD_SECONDS = 3;
const REACH = 3.4;
const STALE_MS = 30000;

export class Revive {
  constructor(game) {
    this.game = game;
    this.downed = new Map();   // nombre -> { x, z, t }
    this.hold = 0;
    this.pointerHeld = false;
    this.mp = null;
    this._buildUI();
  }

  get inRoom() { return !!(this.mp && this.mp.isConnected && this.mp.currentRoom); }

  bind(mp) {
    if (!mp || this.mp === mp) return;
    this.mp = mp;
    mp.on('revive_downed', (m) => {
      if (!m || !m.username) return;
      this.downed.set(m.username, { x: Number(m.x) || 0, z: Number(m.z) || 0, t: performance.now() });
      this.toast(`${m.username} ha caído. Acércate y mantén REVIVIR ${HOLD_SECONDS} s.`);
    });
    mp.on('revive_up', (m) => {
      if (!m || !m.username) return;
      this.downed.delete(m.username);
      this.toast(`${m.username} ha sido reanimado.`);
    });
    mp.on('revive_error', (m) => this.toast(m && m.error || 'No se pudo completar la reanimación.'));
    mp.on('revive_do', (m) => this.accept(m && m.by));
  }

  toast(text) { const d3 = this.game.depth3; if (d3 && d3.showToast) d3.showToast(text, 4200); }

  // ---- yo caigo / me levanto
  onSelfDown() {
    if (!this.inRoom) return;
    const p = this.game.player.position;
    this.mp.send({ type: 'revive_downed', x: p.x, z: p.z });
  }

  onSelfUp() {
    if (!this.inRoom) return;
    const p = this.game.player.position;
    this.mp.send({ type: 'revive_up', x: p.x, z: p.z });
  }

  // un compañero me revive
  accept(by) {
    const g = this.game;
    if (g.player.alive) return;
    const sp = g.spectator;
    if (!(sp && sp.active && sp.mode === 'dead')) return;
    sp._cleanup(true);                 // devuelve al jugador al sitio donde cayó
    if (sp.mp && sp.mp.watchZombies) sp.mp.watchZombies(false);
    const p = g.player;
    p.alive = true;
    p.health = Math.max(35, Math.round((p.maxHealth || 100) * 0.4));
    p.stamina = 60;
    p.velocityY = 0;
    p.grounded = true;
    p.hurtCooldown = 1.5;
    if (p.model) { p.model.rotation.set(0, 0, 0); p.model.position.set(0, 0, 0); }
    if (p.group) p.group.visible = true;
    if (p.playAnimation) p.playAnimation('Idle');
    g.state = 'playing';
    g.input.enabled = true;
    g.hud.classList.add('active');
    if (g.screens && g.screens.gameover) g.screens.gameover.classList.remove('active');
    const notice = document.getElementById('respawn-notice');
    if (notice) notice.classList.remove('show');
    this.toast(`${by || 'Un compañero'} te ha revivido.`);
    this.onSelfUp();
  }

  // ---- botón en pantalla
  _buildUI() {
    const b = document.createElement('button');
    b.id = 'revive-btn';
    b.type = 'button';
    b.style.cssText = 'display:none;position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:60;min-width:200px;padding:12px 18px;border-radius:12px;border:2px solid #c7ff3d;background:rgba(8,12,10,.92);color:#eef5ea;font:700 14px system-ui,sans-serif;letter-spacing:1px;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none';
    b.innerHTML = '<i id="revive-fill" style="position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(199,255,61,.35)"></i><span id="revive-text" style="position:relative">REVIVIR</span>';
    const down = (e) => { e.preventDefault(); this.pointerHeld = true; };
    const up = () => { this.pointerHeld = false; };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
    document.body.appendChild(b);
    this.btn = b;
  }

  _show(on, text, pct) {
    const b = this.btn;
    b.style.display = on ? 'block' : 'none';
    if (on) {
      b.querySelector('#revive-text').textContent = text;
      b.querySelector('#revive-fill').style.width = Math.round(Math.min(1, pct) * 100) + '%';
    }
  }

  update(dt) {
    const g = this.game;
    const now = performance.now();
    for (const [n, d] of this.downed) if (now - d.t > STALE_MS) this.downed.delete(n);
    if (!this.downed.size || g.state !== 'playing' || !g.player.alive || g.drivingVehicle) {
      if (this.btn.style.display !== 'none') this._show(false);
      this.hold = 0;
      return;
    }
    const p = g.player.position;
    let best = null, bd = REACH;
    for (const [n, d] of this.downed) {
      const dist = Math.hypot(d.x - p.x, d.z - p.z);
      if (dist < bd) { best = n; bd = dist; }
    }
    if (!best) { this._show(false); this.hold = 0; return; }
    const held = this.pointerHeld || (g.input && g.input.keys && g.input.keys.has('KeyG'));
    this.hold = held ? this.hold + dt : Math.max(0, this.hold - dt * 2);
    this._show(true, held ? `REVIVIENDO A ${best}...` : `MANTÉN PARA REVIVIR A ${best}`, this.hold / HOLD_SECONDS);
    if (this.hold >= HOLD_SECONDS) {
      this.mp.send({ type: 'revive_do', target: best });
      this.hold = 0;
      this.pointerHeld = false;
      this._show(false);
      this.toast(`Solicitud enviada para reanimar a ${best}.`);
    }
  }
}
