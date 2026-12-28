
const BUILD_STAGES = [
  { id: 'fence', label: 'Cerca', cost: 12, defense: 10 },
  { id: 'roof', label: 'Techo', cost: 10, defense: 6 },
  { id: 'door', label: 'Puerta reforzada', cost: 8, defense: 8 },
  { id: 'tower', label: 'Torre de vigilancia', cost: 18, defense: 14 }
];

const TRAPS = [
  { id: 'pit', label: 'Foso', cost: 6 },
  { id: 'wire', label: 'Alambre de púas', cost: 5 },
  { id: 'plate', label: 'Placa metálica', cost: 7 }
];

export class Depth4Systems {
  constructor(game) {
    this.game = game;
    this.base = {
      materials: 48, fuel: 12, food: 22, water: 30, defense: 0,
      built: {}, traps: {}, garden: 0, gardenGrowth: 0, generatorOn: false,
      noise: 0, storage: 60, stored: 0
    };
    this.guards = [
      { name: 'Iván', fatigue: 10, shift: 'noche' },
      { name: 'Marta', fatigue: 25, shift: 'día' }
    ];
    this.factions = [
      { id: 'comuna', name: 'La Comuna', rule: 'Comparte todo', trust: 55 },
      { id: 'guardia', name: 'La Guardia', rule: 'Cobra por protección', trust: 35 },
      { id: 'ruta', name: 'Los de la Ruta', rule: 'Comercian con mapas', trust: 45 }
    ];
    this.pendingVote = null;
    this.log = [];
    this._buildHud();
    this._bind();
  }

  _buildHud() {
    if (document.getElementById('base-hud')) return;
    const el = document.createElement('div');
    el.id = 'base-hud';
    el.innerHTML = `
      <div class="bh-head"><span>BASE</span><span>B</span></div>
      <div class="bh-grid">
        <span>Materiales</span><b id="bh-mat">48</b>
        <span>Comida</span><b id="bh-food">22</b>
        <span>Agua</span><b id="bh-water">30</b>
        <span>Combustible</span><b id="bh-fuel">12</b>
        <span>Defensa</span><b id="bh-def">0</b>
        <span>Huerto</span><b id="bh-garden">0%</b>
      </div>
      <div class="bh-sec">Construir</div>
      <div class="bh-btns" id="bh-build"></div>
      <div class="bh-sec">Trampas</div>
      <div class="bh-btns" id="bh-traps"></div>
      <div class="bh-sec">Acciones</div>
      <div class="bh-btns">
        <button data-act="generator">Generador</button>
        <button data-act="garden">Regar huerto</button>
        <button data-act="guard">Cambiar guardia</button>
        <button data-act="trade">Comerciar</button>
        <button data-act="vote">Votar</button>
      </div>
      <div class="bh-note" id="bh-note">Base sin fortificar</div>`;
    document.body.appendChild(el);
    this.hud = el;
    const buildWrap = el.querySelector('#bh-build');
    for (const s of BUILD_STAGES) {
      const b = document.createElement('button');
      b.textContent = `${s.label} (${s.cost})`;
      b.addEventListener('click', () => this.buildStage(s));
      buildWrap.appendChild(b);
    }
    const trapWrap = el.querySelector('#bh-traps');
    for (const t of TRAPS) {
      const b = document.createElement('button');
      b.textContent = `${t.label} (${t.cost})`;
      b.addEventListener('click', () => this.buildTrap(t));
      trapWrap.appendChild(b);
    }
    el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => this.action(b.dataset.act)));
    this.refreshBuildButtons();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyB' && !e.repeat) this.hud.classList.toggle('on');
    });
  }

  _note(text) {
    const n = document.getElementById('bh-note');
    if (n) n.textContent = text;
    this.log.unshift(text);
    this.log = this.log.slice(0, 8);
  }

  refreshBuildButtons() {
    if (!this.hud) return;
    const buttons = this.hud.querySelectorAll('#bh-build button');
    BUILD_STAGES.forEach((s, i) => { if (buttons[i]) buttons[i].disabled = !!this.base.built[s.id]; });
  }

  buildStage(stage) {
    if (this.base.built[stage.id]) return this._note('Ya construido');
    if (this.base.materials < stage.cost) return this._note('Faltan materiales');
    this.base.materials -= stage.cost;
    this.base.built[stage.id] = true;
    this.base.defense += stage.defense;
    this._note(`${stage.label} construida`);
    this.refreshBuildButtons();
  }

  buildTrap(trap) {
    if (this.base.materials < trap.cost) return this._note('Faltan materiales');
    this.base.materials -= trap.cost;
    this.base.traps[trap.id] = (this.base.traps[trap.id] || 0) + 1;
    this.base.defense += 3;
    this._note(`${trap.label} colocada`);
  }

  action(act) {
    if (act === 'generator') {
      this.base.generatorOn = !this.base.generatorOn;
      this._note(this.base.generatorOn ? 'Generador encendido: hace ruido' : 'Generador apagado');
    }
    if (act === 'garden') {
      if (this.base.water < 5) return this._note('Sin agua para regar');
      this.base.water -= 5;
      this.base.gardenGrowth = Math.min(100, this.base.gardenGrowth + 25);
      this._note('Huerto regado');
    }
    if (act === 'guard') {
      this.guards.forEach((g) => { g.shift = g.shift === 'día' ? 'noche' : 'día'; g.fatigue = Math.min(100, g.fatigue + 12); });
      this._note('Turnos cambiados');
    }
    if (act === 'trade') this.trade();
    if (act === 'vote') this.vote();
  }

  trade() {
    const faction = this.factions[0];
    if (this.base.food < 6) return this._note('Sin comida para comerciar');
    this.base.food -= 6;
    this.base.materials += 8;
    faction.trust = Math.min(100, faction.trust + 5);
    this._note(`Comercio con ${faction.name}: +8 materiales`);
  }

  vote() {
    const b = this.base;
    const guards = this.guards || [];
    const tired = guards.length ? guards.reduce((a, g) => a + (g.fatigue || 0), 0) / guards.length : 0;
    // Cada opción se elige según la necesidad real de la base, sin azar
    const needs = [
      { opt: 'Reforzar la base', score: (b.noise || 0) + tired * 0.4 },
      { opt: 'Salir a explorar', score: Math.max(0, 40 - (b.food || 0)) * 2 + Math.max(0, 40 - (b.water || 0)) },
      { opt: 'Aislar a los enfermos', score: (this.game.depth && this.game.depth.body ? (this.game.depth.body.nausea || 0) : 0) }
    ].sort((x, y) => y.score - x.score);
    this.pendingVote = needs[0].opt;
    // Apoyo = ánimo real de la base: comida, agua, descanso de la guardia y penalización previa
    const food = Math.min(100, (b.food || 0) * 5);
    const water = Math.min(100, b.water || 0);
    const support = Math.max(5, Math.min(95, 0.4 * food + 0.3 * water + 0.3 * (100 - tired) - (b.moralePenalty || 0)));
    this._note(`Votación: ${this.pendingVote} (${Math.round(support)}% a favor)`);
    if (support < 50) b.moralePenalty = 6;
  }

  update(dt) {
    const b = this.base;
    if (b.generatorOn) {
      b.fuel = Math.max(0, b.fuel - dt * 0.06);
      b.noise = 80;
      if (b.fuel <= 0) { b.generatorOn = false; this._note('El generador se quedó sin combustible'); }
    } else b.noise = Math.max(0, b.noise - dt * 2);
    if (b.gardenGrowth > 0) {
      b.gardenGrowth = Math.min(100, b.gardenGrowth + dt * 0.02);
      if (b.gardenGrowth >= 100) { b.food += 6; b.gardenGrowth = 0; this._note('Cosecha recogida: +6 comida'); }
    }
    b.water = Math.max(0, b.water - dt * 0.004);
    for (const g of this.guards) g.fatigue = Math.min(100, g.fatigue + dt * 0.01);
    if (this.game.depth2) {
      const starving = this.game.depth && this.game.depth.body.hunger > 85;
      if (starving) this.base.food = Math.max(0, this.base.food - dt * 0.02);
    }
    this._paint();
  }

  _paint() {
    const set = (id, txt) => { const e = document.getElementById(id); if (e) e.textContent = txt; };
    set('bh-mat', Math.round(this.base.materials));
    set('bh-food', Math.round(this.base.food));
    set('bh-water', Math.round(this.base.water));
    set('bh-fuel', Math.round(this.base.fuel));
    set('bh-def', Math.round(this.base.defense));
    set('bh-garden', Math.round(this.base.gardenGrowth) + '%');
  }
}
