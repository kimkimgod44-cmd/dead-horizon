
const CAUSES = [
  { test: (b, m) => m.infection > 60, text: 'Una infección sin tratar te debilitó hasta el final.' },
  { test: (b, m) => m.bleeding > 30, text: 'Perdiste demasiada sangre sin vendar la herida.' },
  { test: (b) => b.thirst > 88, text: 'La deshidratación te dejó sin fuerzas para huir.' },
  { test: (b) => b.hunger > 88, text: 'El hambre te dejó sin energía para resistir.' },
  { test: (b) => b.sleep > 90, text: 'El agotamiento te hizo reaccionar tarde.' }
];

export class Depth5Systems {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.battery = 87;
    this.phoneOn = false;
    this.soundCues = false;
    this.stats = { shots: 0, peakFear: 0, peakNoise: 0, nightsSurvived: 0, distance: 0, medicalActions: 0 };
    this._lastPos = null;
    this._summaryDone = false;
    try {
      this.soundCues = localStorage.getItem('deadHorizon.soundCues') === '1';
    } catch (error) { /* sin almacenamiento */ }
    this._buildPhone();
    this._buildCueCanvas();
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'KeyO') this.togglePhone();
      if (e.code === 'KeyV') this.toggleCues();
    });
  }

  _buildPhone() {
    const el = document.createElement('div');
    el.id = 'phone-hud';
    el.innerHTML = `
      <div class="ph-top"><span id="ph-signal">▂▄</span><span id="ph-bat">87%</span></div>
      <div id="ph-time">00:00</div>
      <div id="ph-day">Día 1</div>
      <div id="ph-note">Sin cobertura</div>`;
    document.body.appendChild(el);
    this.phone = el;
  }

  _buildCueCanvas() {
    const c = document.createElement('canvas');
    c.id = 'sound-cues';
    c.width = 360;
    c.height = 360;
    document.body.appendChild(c);
    this.cueCanvas = c;
    this.cueCtx = c.getContext('2d');
    c.classList.toggle('on', this.soundCues);
  }

  togglePhone() {
    this.phoneOn = !this.phoneOn;
    this.phone.classList.toggle('on', this.phoneOn);
  }

  toggleCues() {
    this.soundCues = !this.soundCues;
    this.cueCanvas.classList.toggle('on', this.soundCues);
    try { localStorage.setItem('deadHorizon.soundCues', this.soundCues ? '1' : '0'); } catch (error) { /* sin almacenamiento */ }
    if (this.game.depth3) this.game.depth3.showToast(`Indicadores de sonido: ${this.soundCues ? 'activados' : 'apagados'}`, 2200);
  }

  update(dt) {
    this.time += dt;
    const g = this.game;
    const p = g.player;
    if (p && !p.alive) this._wasDead = true;
    if (p && p.alive && this._wasDead) {
      this._wasDead = false;
      this.time = 0;
      this._lastPos = null;
      this.stats = { shots: 0, peakFear: 0, peakNoise: 0, nightsSurvived: 0, distance: 0, medicalActions: 0 };
    }
    if (p && p.alive) {
      if (this._lastPos) this.stats.distance += p.position.distanceTo(this._lastPos);
      this._lastPos = p.position.clone();
      this._summaryDone = false;
    }
    if (g.depth) this.stats.peakFear = Math.max(this.stats.peakFear, g.depth.body.fear);
    const drain = 0.004; // la linterna es infinita: ya no gasta la batería del teléfono
    this.battery = Math.max(0, this.battery - dt * drain * (this.phoneOn ? 3 : 1));
    if (this.phoneOn) this._paintPhone();
    if (this.soundCues) this._paintCues();
  }

  _paintPhone() {
    const env = this.game.environment;
    const hours = env ? env.time : 0;
    const hh = String(Math.floor(hours) % 24).padStart(2, '0');
    const mm = String(Math.floor((hours % 1) * 60)).padStart(2, '0');
    const set = (id, txt) => { const e = document.getElementById(id); if (e) e.textContent = txt; };
    set('ph-time', this.battery > 0 ? `${hh}:${mm}` : '--:--');
    set('ph-bat', `${Math.round(this.battery)}%`);
    set('ph-day', `Día ${env ? env.day : 1}`);
    this.phone.classList.toggle('low', this.battery < 15);
    set('ph-note', this.battery <= 0 ? 'Sin batería' : this.battery < 15 ? 'Batería baja' : 'Sin cobertura');
  }

  _paintCues() {
    const ctx = this.cueCtx;
    const w = this.cueCanvas.width;
    const c = w / 2;
    ctx.clearRect(0, 0, w, w);
    const g = this.game;
    const list = g.zombies && g.zombies.zombies;
    if (!list || !g.player) return;
    const dir = new g.camera.position.constructor();
    g.camera.getWorldDirection(dir);
    const camAngle = Math.atan2(dir.x, dir.z);
    const near = [];
    for (const z of list) {
      if (!z.position || z.state === 'dead') continue;
      const dx = z.position.x - g.player.position.x;
      const dz = z.position.z - g.player.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 26) near.push({ d, a: Math.atan2(dx, dz) });
    }
    near.sort((a, b) => a.d - b.d);
    for (const n of near.slice(0, 6)) {
      const rel = n.a - camAngle;
      const screenA = Math.PI - rel;
      const strength = 1 - n.d / 26;
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(screenA);
      ctx.beginPath();
      ctx.arc(0, 0, 150, -0.17, 0.17);
      ctx.strokeStyle = `rgba(255, ${Math.round(190 - strength * 140)}, 70, ${0.25 + strength * 0.65})`;
      ctx.lineWidth = 6 + strength * 8;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }
  }

  fillDeathSummary() {
    const g = this.game;
    const el = document.getElementById('gameover-stats');
    if (!el || this._summaryDone) return;
    this._summaryDone = true;
    const b = g.depth ? g.depth.body : { thirst: 0, hunger: 0, sleep: 0 };
    const m = g.depth2 ? g.depth2.medical : { infection: 0, bleeding: 0 };
    const hit = CAUSES.find((c) => c.test(b, m));
    const mins = Math.floor(this.time / 60);
    const secs = Math.floor(this.time % 60);
    const items = [
      ['Tiempo de supervivencia', `${mins} min ${String(secs).padStart(2, '0')} s`],
      ['Día alcanzado', String(g.environment ? g.environment.day : 1)],
      ['Infectados eliminados', String(g.zombies ? g.zombies.kills : 0)],
      ['Distancia recorrida', `${Math.round(this.stats.distance)} m`],
      ['Miedo máximo', `${Math.round(this.stats.peakFear)}%`],
      ['Clima al caer', g.depth3 ? g.depth3.weather.label : 'Desconocido']
    ];
    const cause = hit ? hit.text : 'La horda te rodeó y no pudiste escapar.';
    el.innerHTML = `<span class="go-cause">${cause}</span>` +
      '<span class="go-list">' + items.map(([k, v]) => `<span><em>${k}</em><b>${v}</b></span>`).join('') + '</span>';
  }
}
