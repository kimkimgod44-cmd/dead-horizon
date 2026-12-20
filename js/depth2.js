
const ARCHETYPES = [
  { id: 'blind', label: 'Ciego', chance: 0.08 },
  { id: 'armored', label: 'Con armadura', chance: 0.12 },
  { id: 'crawler', label: 'Arrastrándose', chance: 0.07 },
  { id: 'frail', label: 'Débil', chance: 0.15 },
  { id: 'howler', label: 'Aullador', chance: 0.09 },
  { id: 'brute', label: 'Corpulento', chance: 0.06 }
];

export class Depth2Systems {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.medical = {
      wounds: [], bleeding: 0, infection: 0, fever: 0, pain: 0,
      splinted: false, antibiotics: 0, bandages: 0, sutures: 0
    };
    this.actions = { last: '', cooldown: 0 };
    this.perception = { stance: 'pie', surface: 'asfalto', noise: 0, visibility: 100 };
    this.base = { food: 22, water: 30, materials: 48, fuel: 12, morale: 70, defense: 35 };
    this.survivors = [
      { name: 'Marta', role: 'médica', loyalty: 65, brave: 40, honest: 85 },
      { name: 'Iván', role: 'explorador', loyalty: 50, brave: 80, honest: 55 },
      { name: 'Rocío', role: 'cocinera', loyalty: 70, brave: 30, honest: 90 }
    ];
    this._tagZombies();
    this._buildHud();
    this._bind();
  }

  _tagZombies() {
    const mgr = this.game && this.game.zombies;
    if (!mgr || !mgr.zombies) return;
    for (const z of mgr.zombies) {
      if (!z.dhType) {
        const roll = Math.random();
        let acc = 0;
        for (const a of ARCHETYPES) {
          acc += a.chance;
          if (roll <= acc) { z.dhType = a.id; break; }
        }
        if (!z.dhType) z.dhType = 'normal';
        z.dhStagger = 0;
        z.dhArmor = z.dhType === 'armored' ? 0.45 : 0;
        z.dhLegs = z.dhType === 'crawler' ? 0 : 2;
        z.dhArms = 2;
        z.dhRegen = z.dhType === 'frail' ? 0 : 0.6;
      }
    }
  }

  _buildHud() {
    if (document.getElementById('med-hud')) return;
    const el = document.createElement('div');
    el.id = 'med-hud';
    el.innerHTML = `
      <div class="mh-head"><span>ESTADO MÉDICO</span><span id="mh-close">J</span></div>
      <div class="mh-line"><span>Sangrado</span><b id="mh-bleed">0%</b></div>
      <div class="mh-line"><span>Infección</span><b id="mh-infect">0%</b></div>
      <div class="mh-line"><span>Fiebre</span><b id="mh-fever">36.6°</b></div>
      <div class="mh-line"><span>Dolor</span><b id="mh-pain">0%</b></div>
      <div class="mh-actions">
        <button data-act="bandage">Vendar</button>
        <button data-act="suture">Suturar</button>
        <button data-act="antibiotic">Antibiótico</button>
        <button data-act="splint">Entablillar</button>
        <button data-act="drink">Beber</button>
        <button data-act="eat">Comer</button>
        <button data-act="sleep">Dormir</button>
      </div>
      <div class="mh-note" id="mh-note">Sin heridas abiertas</div>`;
    document.body.appendChild(el);
    this.hud = el;
    el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => this.doAction(b.dataset.act)));
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyJ' && !e.repeat) this.hud.classList.toggle('on');
      if (e.code === 'KeyG' && !e.repeat) this.game.player && (this.game.player.crouching = !this.game.player.crouching);
    });
  }

  doAction(act) {
    const body = this.game.depth ? this.game.depth.body : null;
    const m = this.medical;
    let note = '';
    if (this.actions.cooldown > 0) return;
    this.actions.cooldown = 1.2;
    if (act === 'bandage') { m.bleeding = Math.max(0, m.bleeding - 45); m.bandages++; note = 'Vendaje aplicado'; }
    if (act === 'suture') { m.bleeding = 0; m.infection = Math.max(0, m.infection - 10); m.pain = Math.min(100, m.pain + 12); note = 'Herida suturada sin anestesia'; }
    if (act === 'antibiotic') { m.infection = Math.max(0, m.infection - 55); m.fever = Math.max(0, m.fever - 0.9); note = 'Antibiótico administrado'; }
    if (act === 'splint') { m.splinted = true; note = 'Pierna entablillada'; }
    if (act === 'drink' && body) { body.thirst = Math.max(0, body.thirst - 40); note = body.thirst > 10 ? 'Agua sin hervir: riesgo de diarrea' : 'Hidratado'; if (body.thirst > 10) m.infection = Math.min(100, m.infection + 8); }
    if (act === 'eat' && body) { body.hunger = Math.max(0, body.hunger - 35); body.nausea = Math.min(100, body.nausea + (Math.random() < 0.2 ? 25 : 0)); note = 'Comida consumida'; }
    if (act === 'sleep' && body) { body.sleep = Math.max(0, body.sleep - 70); body.fear = Math.max(0, body.fear - 20); note = 'Descanso breve'; }
    const n = document.getElementById('mh-note');
    if (n) n.textContent = note;
  }

  update(dt) {
    this.time += dt;
    this.actions.cooldown = Math.max(0, this.actions.cooldown - dt);
    this._tagZombies();
    this._updateZombies(dt);
    this._updateMedical(dt);
    this._updateSurvivors(dt);
    this._paint();
  }

  _updateZombies(dt) {
    const mgr = this.game && this.game.zombies;
    const player = this.game && this.game.player;
    if (!mgr || !mgr.zombies || !player) return;
    const night = this.game.environment && (this.game.environment.time >= 20 || this.game.environment.time < 5);
    const lit = this.game.flashlightOn;
    for (const z of mgr.zombies) {
      if (!z.position || z.state === 'dead') continue;
      const distinct = z.position.distanceTo(player.position);
      let scale = 1;
      if (z.dhType === 'frail') scale *= 0.82;
      if (z.dhType === 'crawler') scale *= 0.42;
      if (z.dhType === 'brute') scale *= 1.12;
      if (distinct > 22 && !lit) scale *= 0.9;
      if (lit && distinct < 30) scale *= 1.15;
      if (night) scale *= 1.04;
      if (z.dhStagger > 0) {
        z.dhStagger -= dt;
        scale = 0;
        if (z.dhStagger <= 0) z.dhStagger = 0;
      } else if (scale > 0 && Math.random() < dt * 0.05) {
        z.dhStagger = 0.35 + Math.random() * 0.5;
      }
      z.speed = (z.baseSpeed || 1) * scale;
      if (z.dhType === 'blind' && distinct < 9 && !lit) z.speed *= 0.4;
      if (z.health < z.maxHealth * 0.25 && z.dhRegen && z.dhLegs > 0) z.health = Math.min(z.maxHealth, z.health + dt * z.dhRegen);
    }
  }

  _updateMedical(dt) {
    const m = this.medical;
    m.bleeding = Math.max(0, m.bleeding - dt * 0.25);
    if (m.bleeding > 25) m.infection = Math.min(100, m.infection + dt * 0.35);
    if (m.infection > 50) {
      m.fever = Math.min(40.5, m.fever + dt * 0.02);
      if (this.game.depth) this.game.depth.body.fever = m.fever > 37.6 ? 1 : 0;
    }
    if (this.game.depth) {
      const b = this.game.depth.body;
      m.pain = Math.max(0, Math.min(100, m.pain + (b.fear > 60 ? dt * 1.2 : -dt * 0.6)));
    }
  }

  _updateSurvivors(dt) {
    const b = this.game.depth ? this.game.depth.body : null;
    const starving = b && b.hunger > 80;
    for (const s of this.survivors) {
      s.loyalty = Math.max(0, Math.min(100, s.loyalty + (starving ? -dt * 0.08 : dt * 0.01)));
    }
    this.base.morale = Math.max(0, Math.min(100, this.base.morale - dt * 0.01));
  }

  _paint() {
    const m = this.medical;
    const set = (id, txt) => { const e = document.getElementById(id); if (e) e.textContent = txt; };
    set('mh-bleed', Math.round(m.bleeding) + '%');
    set('mh-infect', Math.round(m.infection) + '%');
    set('mh-fever', (m.fever || 36.6).toFixed(1) + '°');
    set('mh-pain', Math.round(m.pain) + '%');
  }
}
