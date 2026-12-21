// CLONE XIT - Estado del cuerpo: sangrado, infección y fiebre con tratamiento
const K = 'cloneXit.status.v1';
const REACH_TEXT = 'Usa una venda o hierbas para curarte';

export class Status {
  constructor(game) {
    this.game = game;
    this.bleeding = 0;     // segundos de sangrado restantes
    this.infection = 0;    // 0..100
    this.fever = 0;        // 0..100 (baja el aguante)
    this.tick = 0;
    this.cool = 0;
    this._buildUI();
    window.addEventListener('cx:hurt', (e) => this.onHurt(e.detail));
  }

  get inv() { return this.game.inventory; }
  toast(t) { const d3 = this.game.depth3; if (d3 && d3.showToast) d3.showToast(t, 4200); }

  onHurt(amount) {
    const p = this.game.player;
    const resist = (p && p.bleedResist) || 0;
    if (Math.random() < 0.3 * (1 - resist)) this.bleeding = Math.max(this.bleeding, 8 + Math.random() * 7);
    this.infection = Math.min(100, this.infection + Math.max(0.5, (Number(amount) || 5) * 0.09 * (1 - resist * 0.5)));
  }

  _buildUI() {
    const wrap = document.createElement('div');
    wrap.id = 'status-hud';
    wrap.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:55;display:none;flex-direction:column;gap:6px;align-items:center';
    wrap.innerHTML = '<div id="status-chips" style="display:flex;gap:6px"></div><button id="status-heal" type="button" style="padding:9px 16px;border-radius:10px;border:1px solid #c7ff3d;background:rgba(8,12,10,.9);color:#eef5ea;font:700 12px system-ui,sans-serif">CURAR</button>';
    document.body.appendChild(wrap);
    this.wrap = wrap;
    wrap.querySelector('#status-heal').addEventListener('click', () => this.treat());
  }

  chip(text, color) { return `<span style="padding:3px 8px;border-radius:8px;background:rgba(0,0,0,.55);border:1px solid ${color};color:${color};font:700 11px system-ui,sans-serif">${text}</span>`; }

  render() {
    const chips = [];
    if (this.bleeding > 0) chips.push(this.chip('SANGRANDO', '#ff6b57'));
    if (this.infection >= 25) chips.push(this.chip(`INFECCIÓN ${Math.round(this.infection)}%`, '#d8b45a'));
    if (this.fever >= 25) chips.push(this.chip(`FIEBRE ${Math.round(this.fever)}%`, '#ff9d5c'));
    this.wrap.style.display = chips.length ? 'flex' : 'none';
    this.wrap.querySelector('#status-chips').innerHTML = chips.join('');
    const inv = this.inv;
    const has = inv && (inv.count('bandage') > 0 || inv.count('herbs') > 0);
    this.wrap.querySelector('#status-heal').style.opacity = has ? '1' : '0.45';
    this.wrap.querySelector('#status-heal').title = has ? REACH_TEXT : 'No tienes vendas ni hierbas';
  }

  // Curar: primero sangrado (venda), luego infección (hierbas)
  treat() {
    const inv = this.inv; if (!inv) return;
    if (this.bleeding > 0 && inv.count('bandage') > 0) {
      inv.removeItem('bandage', 1); this.bleeding = 0; this.toast('Venda puesta: sangrado detenido.'); return;
    }
    if (this.infection > 0 && inv.count('herbs') > 0) {
      inv.removeItem('herbs', 1); this.infection = Math.max(0, this.infection - 45); this.toast('Hierbas aplicadas: la infección baja.'); return;
    }
    if (this.fever > 0 && inv.count('water') > 0) {
      inv.removeItem('water', 1); this.fever = Math.max(0, this.fever - 35); this.toast('Bebiste agua: la fiebre baja.'); return;
    }
    this.toast('No tienes nada para curar eso.');
  }

  update(dt) {
    const g = this.game;
    if (g.state !== 'playing') { this.render(); return; }
    const p = g.player;
    if (p && p.alive) {
      if (this.bleeding > 0) {
        this.bleeding = Math.max(0, this.bleeding - dt);
        this.tick += dt;
        if (this.tick >= 1) { this.tick = 0; p.health = Math.max(0, p.health - 1.5); if (p.health <= 0) p.alive = false; }
      }
      this.infection = Math.max(0, this.infection - dt * 0.12);
      this.fever = Math.min(100, this.infection > 60 ? this.infection - 40 : this.fever);
      // la fiebre reduce la recuperación de aguante (hasta -30 %)
      p.staminaRegenMult = Math.max(0.4, ((p.staminaRegenMult || 1) * 1) - (this.fever / 100) * 0.3);
    }
    this.cool -= dt;
    if (this.cool <= 0) { this.cool = 0.25; this.render(); }
  }
}
