// CLONE XIT - Uso rápido (curar, comer, beber) y combo de bajas con marcador en la mira
export class QuickUse {
  constructor(game) {
    this.game = game;
    this.timer = 0;
    this.combo = 0;
    this.comboTime = 0;
    this.lastKills = 0;
    this.runTime = 0;
    this.runKills = 0;
    this.bestCombo = 0;
    this.prevState = null;
    this._build();
    window.addEventListener('keydown', (e) => {
      if (game.state !== 'playing' || e.repeat) return;
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.code === 'Digit5') this.use('heal');
      if (e.code === 'Digit6') this.use('food');
      if (e.code === 'Digit7') this.use('water');
    });
  }

  _build() {
    const bar = document.createElement('div');
    bar.id = 'quick-use';
    bar.innerHTML = `
      <button type="button" data-qu="heal" aria-label="Curarme"><span>💊</span><i>0</i></button>
      <button type="button" data-qu="food" aria-label="Comer"><span>🍖</span><i>0</i></button>
      <button type="button" data-qu="water" aria-label="Beber"><span>💧</span><i>0</i></button>`;
    document.body.appendChild(bar);
    bar.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-qu]');
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      this.use(b.dataset.qu);
    });
    this.bar = bar;
    const mark = document.createElement('div');
    mark.id = 'kill-marker';
    mark.textContent = '✕';
    document.body.appendChild(mark);
    this.mark = mark;
    const combo = document.createElement('div');
    combo.id = 'combo-pill';
    document.body.appendChild(combo);
    this.comboEl = combo;
    const sum = document.createElement('div');
    sum.id = 'run-summary';
    document.body.appendChild(sum);
    this.sumEl = sum;
    sum.addEventListener('click', () => sum.classList.remove('on'));
  }

  fmt(sec) {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  showSummary() {
    if (this.runTime < 5) return;
    this.sumEl.innerHTML = `<b>RESUMEN DE SUPERVIVENCIA</b>
      <div><span>⏱ Tiempo vivo</span><strong>${this.fmt(this.runTime)}</strong></div>
      <div><span>☠ Infectados eliminados</span><strong>${this.runKills}</strong></div>
      <div><span>🔥 Mejor combo</span><strong>×${Math.max(1, this.bestCombo)}</strong></div>
      <div><span>💀 Muertes totales</span><strong>${this.game.deathCount || 0}</strong></div>
      <small>Toca para cerrar</small>`;
    this.sumEl.classList.add('on');
    clearTimeout(this._sumT);
    this._sumT = setTimeout(() => this.sumEl.classList.remove('on'), 7000);
    this.runTime = 0; this.runKills = 0; this.bestCombo = 0; this.combo = 0;
  }

  pick(kind) {
    const inv = this.game.inventory;
    if (!inv) return null;
    if (kind === 'heal') {
      const missing = 100 - (this.game.player ? this.game.player.health : 100);
      const order = missing >= 55 ? ['medkit', 'bandage'] : ['bandage', 'medkit'];
      return order.find((id) => inv.has(id)) || null;
    }
    if (kind === 'food') return ['food', 'food_conserved'].find((id) => inv.has(id)) || null;
    return inv.has('water') ? 'water' : null;
  }

  use(kind) {
    const g = this.game;
    if (g.state !== 'playing') return;
    const id = this.pick(kind);
    if (!id) {
      const names = { heal: 'vendajes ni kits médicos', food: 'comida', water: 'agua' };
      g.depth3?.showToast(`No tienes ${names[kind]}.`, 1800);
      return;
    }
    g.useItem(id);
    this.refresh();
  }

  refresh() {
    const inv = this.game.inventory;
    if (!inv) return;
    const n = {
      heal: inv.count('bandage') + inv.count('medkit'),
      food: inv.count('food') + inv.count('food_conserved'),
      water: inv.count('water')
    };
    this.bar.querySelectorAll('[data-qu]').forEach((b) => {
      const c = n[b.dataset.qu];
      b.querySelector('i').textContent = String(c);
      b.classList.toggle('empty', c === 0);
    });
  }

  onKills(delta) {
    this.combo += delta;
    this.runKills += delta;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.comboTime = 6;
    this.mark.classList.remove('on');
    void this.mark.offsetWidth;
    this.mark.classList.add('on');
    if (this.combo >= 2) {
      this.comboEl.textContent = `COMBO ×${this.combo}`;
      this.comboEl.classList.add('on');
      this.comboEl.classList.remove('pop');
      void this.comboEl.offsetWidth;
      this.comboEl.classList.add('pop');
    }
  }

  update(dt) {
    const st = this.game.state;
    if (this.prevState === 'playing' && (st === 'dying' || st === 'gameover')) this.showSummary();
    this.prevState = st;
    const playing = st === 'playing';
    if (playing) this.runTime += dt;
    this.bar.classList.toggle('on', playing);
    if (!playing) { this.comboEl.classList.remove('on'); return; }
    this.timer -= dt;
    if (this.timer <= 0) { this.timer = 0.4; this.refresh(); }
    if (this.comboTime > 0) {
      this.comboTime -= dt;
      if (this.comboTime <= 0) { this.combo = 0; this.comboEl.classList.remove('on'); }
    }
  }
}
