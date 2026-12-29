// CLONE XIT - Modos de disparo (semi / ráfaga / auto) y silenciador universal
const K_MODE = 'cloneXit.fireMode.v1';
const K_SUP = 'cloneXit.suppressor.v1';
const K_SUP_ON = 'cloneXit.suppressorOn.v1';
const $ = (id) => document.getElementById(id);
const LABEL = { auto: 'AUTO', semi: 'SEMI', burst: 'RÁF' };
const FULL = { auto: 'Automático', semi: 'Semiautomático', burst: 'Ráfaga de 3' };

export class FireModes {
  constructor(game) {
    this.game = game;
    this.mode = 'auto';
    try { const m = localStorage.getItem(K_MODE); if (LABEL[m]) this.mode = m; } catch (e) { /* sin datos */ }
    this.unlocked = false; this.on = false;
    try { this.unlocked = localStorage.getItem(K_SUP) === '1'; this.on = this.unlocked && localStorage.getItem(K_SUP_ON) === '1'; } catch (e) { /* sin datos */ }
    this.held = false;
    this.burstLeft = 0;
    this.lastWeapon = null;
    this.build();
    window.addEventListener('keydown', (e) => {
      if (game.state !== 'playing' || e.repeat) return;
      if (e.code === 'KeyH') this.cycle();
      if (e.code === 'KeyU') this.toggleSuppressor();
    });
    this.paint();
  }

  toast(t) { const d3 = this.game.depth3; if (d3 && d3.showToast) d3.showToast(t, 1800); }

  // Modos permitidos según la clase de arma
  allowed() {
    const cls = (this.game.weapons && this.game.weapons.current && this.game.weapons.current.class) || '';
    if (cls === 'Escopeta' || cls === 'Francotirador') return ['semi'];
    if (cls === 'Pistola') return ['semi', 'auto'];
    return ['semi', 'burst', 'auto'];
  }
  get effective() { const a = this.allowed(); return a.includes(this.mode) ? this.mode : (a.includes('semi') && this.mode === 'burst' ? 'semi' : a[a.length - 1]); }

  cycle() {
    const a = this.allowed();
    if (a.length < 2) { this.toast('Esta arma solo dispara en semiautomático (acción manual)'); return; }
    const cur = this.effective;
    this.mode = a[(a.indexOf(cur) + 1) % a.length];
    try { localStorage.setItem(K_MODE, this.mode); } catch (e) { /* sin almacenamiento */ }
    this.burstLeft = 0;
    this.paint();
    this.toast(`⚔ ${FULL[this.mode]}`);
  }

  get spreadMult() { const m = this.effective; return m === 'semi' ? 0.8 : m === 'burst' ? 0.9 : 1; }
  get noiseMult() { return this.on ? 0.3 : 1; }
  get damageMult() { return this.on ? 0.92 : 1; }

  unlockSuppressor() {
    if (this.unlocked) return false;
    this.unlocked = true; this.on = true;
    try { localStorage.setItem(K_SUP, '1'); localStorage.setItem(K_SUP_ON, '1'); } catch (e) { /* sin almacenamiento */ }
    this.paint();
    return true;
  }
  toggleSuppressor() {
    if (!this.unlocked) { this.toast('◆ Silenciador bloqueado: encuéntralo, fabrícalo o cómpralo en la tienda'); return; }
    this.on = !this.on;
    try { localStorage.setItem(K_SUP_ON, this.on ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
    this.paint();
    this.toast(this.on ? '♪ Silenciador puesto: disparos 70 % menos ruidosos, −8 % daño' : '♪ Silenciador quitado');
  }

  build() {
    let box = $('sight-controls');
    if (!box) { box = document.createElement('div'); box.id = 'sight-controls'; ($('hud') || document.body).appendChild(box); }
    const mode = document.createElement('button');
    mode.id = 'btn-firemode'; mode.type = 'button'; mode.className = 'touch-btn small'; mode.setAttribute('aria-label', 'Modo de disparo');
    const sup = document.createElement('button');
    sup.id = 'btn-suppress'; sup.type = 'button'; sup.className = 'touch-btn small'; sup.setAttribute('aria-label', 'Silenciador'); sup.textContent = '♪';
    box.appendChild(mode); box.appendChild(sup);
    for (const b of [mode, sup]) b.addEventListener('pointerdown', (e) => e.stopPropagation());
    mode.addEventListener('click', (e) => { e.stopPropagation(); this.cycle(); });
    sup.addEventListener('click', (e) => { e.stopPropagation(); this.toggleSuppressor(); });
  }

  paint() {
    const m = $('btn-firemode'); if (m) m.textContent = LABEL[this.effective];
    const s = $('btn-suppress');
    if (s) { s.classList.toggle('pressed', this.on); s.classList.toggle('locked', !this.unlocked); }
  }

  // Decide si en este fotograma se intenta disparar
  pull(dt, fire) {
    const g = this.game;
    const w = g.weapons && g.weapons.current;
    if (w !== this.lastWeapon) { this.lastWeapon = w; this.burstLeft = 0; this.paint(); }
    const mode = this.effective;
    const edge = fire && !this.held;
    this.held = fire;
    if (edge) this._bufferAt = performance.now();
    if (mode === 'auto') return fire;
    if (mode === 'semi') {
      if (edge) return true;
      if (this._bufferAt && performance.now() - this._bufferAt < 180 && g.weapons.canFire) {
        this._bufferAt = 0;
        return true;
      }
      return false;
    }
    if (edge) this.burstLeft = 3;
    if (this.burstLeft > 0) {
      if (g.weapons.canFire) { this.burstLeft--; return true; }
      if (g.weapons.current.ammo <= 0) { this.burstLeft = 0; return true; }
    }
    return false;
  }
}
