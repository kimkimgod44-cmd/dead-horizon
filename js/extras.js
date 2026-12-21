// CLONE XIT - Extras: vibración al recibir daño, modo zurdo, resolución dinámica y ahorro de batería
const K = 'cloneXit.extras.v1';
const $ = (id) => document.getElementById(id);
const DEFAULTS = { vibrate: true, lefty: false, dynres: true, battery: true };

export class Extras {
  constructor(game) {
    this.game = game;
    this.cfg = { ...DEFAULTS };
    try { Object.assign(this.cfg, JSON.parse(localStorage.getItem(K) || '{}')); } catch (e) { /* sin datos */ }
    this.acc = 0;
    this.cool = 0;
    this.userScale = null;
    this.battWarned = false;
    this.battSaved = false;
    for (const k of Object.keys(DEFAULTS)) {
      const el = $('ex-' + k);
      if (!el) continue;
      el.checked = !!this.cfg[k];
      el.addEventListener('change', () => { this.cfg[k] = el.checked; this.save(); this.apply(); });
    }
    window.addEventListener('cx:hurt', (e) => this.onHurt(e.detail));
    this.apply();
    this.initBattery();
  }

  save() { try { localStorage.setItem(K, JSON.stringify(this.cfg)); } catch (e) { /* sin almacenamiento */ } }

  apply() {
    document.body.classList.toggle('lefty', !!this.cfg.lefty);
    if (!this.cfg.dynres && this.userScale !== null) { this._setScale(this.userScale); this.userScale = null; }
  }

  toast(t) { const d3 = this.game.depth3; if (d3 && d3.showToast) d3.showToast(t, 4200); }

  onHurt(amount) {
    if (!this.cfg.vibrate || !navigator.vibrate) return;
    try { navigator.vibrate(Math.max(25, Math.min(140, Math.round(20 + (Number(amount) || 5) * 2)))); } catch (e) { /* sin vibración */ }
  }

  // ---- batería
  initBattery() {
    if (!navigator.getBattery) return;
    navigator.getBattery().then((b) => {
      const check = () => {
        const pct = Math.round(b.level * 100);
        if (b.charging) { this.battWarned = false; return; }
        if (pct <= 20 && !this.battWarned) { this.battWarned = true; this.toast(`Batería baja: ${pct} %`); }
        if (this.cfg.battery && pct <= 15 && !this.battSaved) {
          this.battSaved = true;
          const pl = this.game.perfLite;
          if (pl && pl.simple) { pl.simple(); this.toast(`Ahorro de batería (${pct} %): se apagaron los efectos pesados. Puedes restaurarlos en Ajustes.`); }
        }
      };
      b.addEventListener('levelchange', check);
      b.addEventListener('chargingchange', check);
      check();
    }).catch(() => { /* sin API de batería */ });
  }

  // ---- resolución dinámica
  _scale() { return Number(this.game.resolutionScale) || 100; }
  _setScale(v) {
    const g = this.game;
    g.resolutionScale = v;
    if (g.applyRenderResolution) g.applyRenderResolution();
    const rs = $('opt-res-scale'); const rv = $('opt-res-scale-val');
    if (rs) rs.value = String(v);
    if (rv) rv.textContent = v + ' %';
  }

  update(dt) {
    if (!this.cfg.dynres) return;
    const g = this.game;
    if (g.state !== 'playing') return;
    this.acc += dt;
    this.cool -= dt;
    if (this.acc < 2) return;
    this.acc = 0;
    const h = g._fpsHistory;
    if (!h || h.length < 4 || this.cool > 0) return;
    const avg = h.slice(-4).reduce((s, v) => s + v, 0) / 4;
    const cur = this._scale();
    if (avg < 17 && cur > 45) {
      if (this.userScale === null) this.userScale = cur;
      this._setScale(Math.max(45, cur - 5));
      this.cool = 4;
    } else if (avg > 32 && this.userScale !== null && cur < this.userScale) {
      this._setScale(Math.min(this.userScale, cur + 5));
      this.cool = 6;
      if (this._scale() >= this.userScale) this.userScale = null;
    }
  }
}
