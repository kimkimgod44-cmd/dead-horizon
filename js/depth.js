
const CATALOG = [
 {g:'Cuerpo y fisiología', n:15, ids:[1,15]},
 {g:'Armas y balística', n:15, ids:[16,30]},
 {g:'Munición y mantenimiento', n:12, ids:[31,42]},
 {g:'Zombis: comportamiento', n:18, ids:[43,60]},
 {g:'Zombis: anatomía', n:12, ids:[61,72]},
 {g:'Percepción y sonido', n:17, ids:[73,89]},
 {g:'Clima y tiempo', n:16, ids:[90,105-2]},
 {g:'Entorno urbano y naturaleza', n:15, ids:[104,118]},
 {g:'Edificios y puertas', n:12, ids:[119,130]},
 {g:'Vehículos', n:12, ids:[131,142]},
 {g:'Supervivencia', n:15, ids:[143,157]},
 {g:'Medicina', n:12, ids:[158,169]},
 {g:'Sobrevivientes y facciones', n:16, ids:[170,185]},
 {g:'Economía y base', n:11, ids:[186,196]},
 {g:'Interfaz y cámara', n:9, ids:[197,205]},
 {g:'Narrativa y misiones', n:7, ids:[206,212]}
];

export class DepthSystems {
  constructor(game) {
    this.game = game;
    this.enabled = true;
    this.time = 0;
    this.body = {
      pulse: 68, breath: 14, thirst: 12, hunger: 10, sleep: 8, fear: 6,
      temperature: 36.6, weight: 78, wounds: 0, headTrauma: 0, tinnitus: 0,
      nausea: 0, frostbite: 0, fever: 0, hygiene: 62, backPain: 0, stamina: 100
    };
    this.weaponState = { heat: 0, wear: 0, jammed: false, chambered: true };
    this.environmentState = { wind: 3, humidity: 55, rain: 0, season: 'otoño', visibility: 100 };
    this.ballistics = {
      dropAt: (distance, muzzleVelocity = 780) => 0.5 * 9.81 * Math.pow(distance / muzzleVelocity, 2),
      windDrift: (distance, wind, muzzleVelocity = 780) => wind * 0.12 * Math.pow(distance / muzzleVelocity, 2) * 100,
      spread: ({ stance = 'pie', moving = false, fear = 0, cold = 0, wear = 0 }) => {
        let s = 0.35;
        if (stance === 'agachado') s *= 0.65;
        if (stance === 'apoyado') s *= 0.45;
        if (moving) s *= 1.9;
        s *= 1 + fear / 140 + cold / 150 + wear / 220;
        return s;
      }
    };
    this._buildHud();
    this._bindKeys();
    document.body.classList.add('dh-depth-on');
  }

  _buildHud() {
    if (document.getElementById('depth-hud')) return;
    const wrap = document.createElement('div');
    wrap.id = 'depth-hud';
    wrap.innerHTML = `
      <div class="dh-head"><span>CUERPO</span><span id="depth-clock">00:00</span></div>
      <div class="dh-row"><label>Pulso</label><div class="dh-bar"><i id="bh-pulse"></i></div><b id="bt-pulse">68</b></div>
      <div class="dh-row"><label>Respiración</label><div class="dh-bar"><i id="bh-breath"></i></div><b id="bt-breath">14</b></div>
      <div class="dh-row"><label>Sed</label><div class="dh-bar"><i id="bh-thirst"></i></div><b id="bt-thirst">12%</b></div>
      <div class="dh-row"><label>Hambre</label><div class="dh-bar"><i id="bh-hunger"></i></div><b id="bt-hunger">10%</b></div>
      <div class="dh-row"><label>Sueño</label><div class="dh-bar"><i id="bh-sleep"></i></div><b id="bt-sleep">8%</b></div>
      <div class="dh-row"><label>Temperatura</label><div class="dh-bar"><i id="bh-temp"></i></div><b id="bt-temp">36.6°</b></div>
      <div class="dh-row"><label>Miedo</label><div class="dh-bar"><i id="bh-fear"></i></div><b id="bt-fear">6%</b></div>
      <div class="dh-foot">
        <span id="depth-wind">Viento 3 km/h</span>
        <span id="depth-season">Otoño</span>
        <span id="depth-weapon">Arma estable</span>
      </div>`;
    document.body.appendChild(wrap);
    this.hud = wrap;
    const fx = document.createElement('div');
    fx.id = 'depth-fx';
    fx.innerHTML = '<div id="fx-vignette"></div><div id="fx-blur"></div><div id="fx-tinnitus"></div>';
    document.body.appendChild(fx);
  }

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyK' && !e.repeat) {
        this.hud.classList.toggle('on');
      }
      if (e.code === 'KeyL' && !e.repeat) {
        this.cycleStance();
      }
    });
  }

  cycleStance() {
    const order = ['pie', 'agachado', 'apoyado'];
    this.stance = order[(order.indexOf(this.stance || 'pie') + 1) % 3];
    if (this.game && this.game.player) this.game.player.crouching = this.stance === 'agachado';
  }

  update(dt) {
    if (!this.enabled) return;
    this.time += dt;
    const b = this.body;
    const p = this.game && this.game.player;
    const moving = p && p.velocity ? Math.hypot(p.velocity.x, p.velocity.z) : 0;
    const exertion = Math.min(1, moving / 6);
    const night = this.game && this.game.environment ? this._isNight() : false;

    const targetPulse = 62 + exertion * 85 + b.fear * 0.5 + b.fever * 8;
    b.pulse += (targetPulse - b.pulse) * Math.min(1, dt * 0.9);
    const targetBreath = 12 + exertion * 26 + b.fear * 0.2;
    b.breath += (targetBreath - b.breath) * Math.min(1, dt * 0.7);
    b.stamina = Math.max(0, Math.min(100, b.stamina + (exertion > 0.4 ? -dt * 6 : dt * 4)));
    const metab = (p && p.metabolismMult) || 1;
    b.thirst = Math.min(100, b.thirst + dt * (0.06 + exertion * 0.08) * metab);
    b.hunger = Math.min(100, b.hunger + dt * 0.035 * metab);
    b.sleep = Math.min(100, b.sleep + dt * 0.025);
    b.backPain = Math.min(100, Math.max(0, b.backPain + (b.weight > 85 ? dt * 0.4 : -dt * 0.3)));
    b.headTrauma = Math.max(0, b.headTrauma - dt * 12);
    b.tinnitus = Math.max(0, b.tinnitus - dt * 4);
    b.nausea = Math.max(0, b.nausea - dt * 3);
    b.wounds = Math.max(0, b.wounds - dt * 0.8);
    b.temperature += ((night ? 36.4 : 36.7) + (b.fever > 0 ? 1.4 : 0) - b.temperature) * Math.min(1, dt * 0.2);
    b.fear = Math.max(0, Math.min(100, b.fear + (this._zombiesNear() ? dt * 3 : -dt * 1.5)));
    if (b.thirst > 85) b.headTrauma = Math.min(14, b.headTrauma + dt * 0.6);
    this.weaponState.heat = Math.max(0, this.weaponState.heat - dt * 7);
    // Fuente unica: realismo-partida manda hambre/sed/temp/pulso
    const S=window.__dhRealismo,R=window.__dhRealismo2;
    if(S){b.hunger=Math.max(0,100-S.hambre);b.thirst=Math.max(0,100-S.sed);b.temperature=S.temp;}
    if(R&&Number.isFinite(R.pulso))b.pulse=R.pulso;
    const d3=this.game&&this.game.depth3;
    if(d3){this.environmentState.season=d3._seasonName().toLowerCase();this.environmentState.wind=Math.round(d3.wind);}
    this._syncFx();
    this._paintHud();
  }

  _isNight() {
    const h = this.game.environment.time;
    return h >= 20 || h < 5;
  }

  _zombiesNear() {
    const list = this.game && this.game.zombies ? this.game.zombies.zombies : null;
    if (!list || !this.game.player) return false;
    return list.some((z) => z.position && z.position.distanceTo(this.game.player.position) < 14);
  }

  _syncFx() {
    const b = this.body;
    const vig = document.getElementById('fx-vignette');
    const blur = document.getElementById('fx-blur');
    if (vig) vig.style.opacity = String(Math.min(0.75, (100 - b.stamina) / 220 + b.wounds / 160 + b.nausea / 180));
    if (blur) blur.style.opacity = String(Math.min(0.6, b.headTrauma / 24 + b.tinnitus / 30));
    document.body.classList.toggle('dh-tremor', b.fear > 55 || b.temperature < 35.4);
    document.body.classList.toggle('dh-tinnitus', b.tinnitus > 1);
  }

  _paintHud() {
    if (!this.hud) return;
    const b = this.body;
    const set = (id, val, pct, text) => {
      const bar = document.getElementById(id);
      if (bar) bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
      const t = document.getElementById('bt-' + id.replace('bh-', ''));
      if (t) t.textContent = text;
    };
    set('bh-pulse', b.pulse, (b.pulse - 40) / 1.4, Math.round(b.pulse));
    set('bh-breath', b.breath, b.breath * 2, Math.round(b.breath));
    set('bh-thirst', b.thirst, b.thirst, Math.round(b.thirst) + '%');
    set('bh-hunger', b.hunger, b.hunger, Math.round(b.hunger) + '%');
    set('bh-sleep', b.sleep, b.sleep, Math.round(b.sleep) + '%');
    set('bh-temp', b.temperature, (b.temperature - 34) * 33, b.temperature.toFixed(1) + '°');
    set('bh-fear', b.fear, b.fear, Math.round(b.fear) + '%');
    const wEl=document.getElementById('depth-wind'); if(wEl)wEl.textContent='Viento '+Math.round(this.environmentState.wind)+' km/h';
    const sEl=document.getElementById('depth-season'); if(sEl)sEl.textContent=this.environmentState.season.charAt(0).toUpperCase()+this.environmentState.season.slice(1);
    const clock = document.getElementById('depth-clock');
    if (clock) clock.textContent = new Date(this.time * 1000).toISOString().substr(14, 5);
  }

  onShot(info = {}) {
    const w = this.weaponState;
    w.heat = Math.min(100, w.heat + 6);
    w.wear = Math.min(100, w.wear + 0.35);
    this.body.fear = Math.min(100, this.body.fear + 2);
    this.body.tinnitus = Math.min(20, this.body.tinnitus + 3.5);
    if (w.heat > 80 && Math.random() < 0.04) w.jammed = true;
    if (w.wear > 70 && Math.random() < 0.03) w.jammed = true;
    if (info.distance > 30) this._lastShot = info;
    return { spread: this.ballistics.spread({ stance: this.stance || 'pie', fear: this.body.fear, cold: this.body.frostbite, wear: w.wear }), drop: this.ballistics.dropAt(info.distance || 20), drift: this.ballistics.windDrift(info.distance || 20, this.environmentState.wind) };
  }
}
