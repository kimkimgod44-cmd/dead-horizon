
const WEATHERS = [
  { id: 'despejado', label: 'Despejado', fog: 0.0016, light: 1.0, wind: 4 },
  { id: 'lluvia', label: 'Lluvia', fog: 0.0032, light: 0.72, wind: 12 },
  { id: 'tormenta', label: 'Tormenta eléctrica', fog: 0.0044, light: 0.5, wind: 26 },
  { id: 'niebla', label: 'Niebla densa', fog: 0.011, light: 0.6, wind: 2 },
  { id: 'granizo', label: 'Granizo', fog: 0.005, light: 0.55, wind: 18 },
  { id: 'ola_calor', label: 'Ola de calor', fog: 0.0022, light: 1.15, wind: 6 },
  { id: 'sequia', label: 'Sequía', fog: 0.0028, light: 1.1, wind: 8 },
  { id: 'nieve', label: 'Nieve', fog: 0.006, light: 0.75, wind: 10 }
];

const EVENTS = [
  { id: 'heli', text: 'Un helicóptero cruza el cielo y se aleja hacia el norte.' },
  { id: 'radio', text: 'La radio emite una voz entrecortada: hay un refugio al este.' },
  { id: 'camp', text: 'Encuentras un campamento vacío, con las fogatas aún tibias.' },
  { id: 'shot', text: 'Se oyen disparos lejanos. Alguien más sigue vivo.' },
  { id: 'siren', text: 'Una alarma industrial arranca y atrae zombis hacia el sur.' },
  { id: 'supply', text: 'Un contenedor de suministros cae cerca; el ruido no pasa desapercibido.' }
];

export class Depth3Systems {
  constructor(game) {
    this.game = game;
    this.day = 1;
    this.weather = WEATHERS[0];
    this.wind = 4;
    this.humidity = 55;
    this.temperature = 21;
    this.visibility = 100;
    this.seasonIndex = 2;
    this.weatherTimer = 90;
    this.eventTimer = 150;
    this.vehicle = { heat: 0, tire: 100, brake: 100 };
    this.food = [];
    this._baseFog = null;
    this._baseLight = null;
    this._buildHud();
    this._bind();
    this._applyWeather();
  }

  _buildHud() {
    if (document.getElementById('world-hud')) return;
    const el = document.createElement('div');
    el.id = 'world-hud';
    el.innerHTML = `
      <div class="wh-head"><span>MUNDO</span><span>U</span></div>
      <div class="wh-line"><span>Clima</span><b id="wh-weather">Despejado</b></div>
      <div class="wh-line"><span>Estación</span><b id="wh-season">Verano</b></div>
      <div class="wh-line"><span>Viento</span><b id="wh-wind">4 km/h</b></div>
      <div class="wh-line"><span>Visibilidad</span><b id="wh-vis">100%</b></div>
      <div class="wh-line"><span>Temperatura</span><b id="wh-temp">21°</b></div>
      <div class="wh-line"><span>Día</span><b id="wh-day">1</b></div>
      <div class="wh-line"><span>Vehículo</span><b id="wh-vehicle">Sin usar</b></div>`;
    document.body.appendChild(el);
    this.hud = el;
    const toast = document.createElement('div');
    toast.id = 'dh-toast';
    document.body.appendChild(toast);
    this.toast = toast;
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyU' && !e.repeat) this.hud.classList.toggle('on');
    });
  }

  showToast(text, ms = 6000) {
    if (!this.toast) return;
    if (document.body.classList.contains('a11y-subtitles')) {
      const captions = document.getElementById('a11y-subtitle');
      if (captions) {
        captions.textContent = String(text);
        captions.classList.add('show');
        clearTimeout(this._subtitleTimer);
        this._subtitleTimer = setTimeout(() => captions.classList.remove('show'), Math.max(2500, ms));
      }
    }
    this.toast.textContent = text;
    this.toast.classList.add('on');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toast.classList.remove('on'), ms);
  }

  _applyWeather() {
    const w = this.weather;
    const scene = this.game && this.game.scene;
    if (scene && scene.fog) {
      if (this._baseFog === null) this._baseFog = scene.fog.density;
      scene.fog.density = w.fog;
    }
    if (w.id === 'tormenta' && this.game && this.game.environment) {
      if (this.game.environment.sunLight) this.game.environment.sunLight.intensity *= 0.55;
    }
    this.visibility = Math.max(12, Math.min(100, 100 - w.fog * 7000));
    this.wind = w.wind + Math.random() * 3;
  }

  _pickWeather() {
    const season = this.seasonIndex;
    const pool = season === 0 ? ['nieve', 'niebla', 'despejado', 'tormenta']
      : season === 1 ? ['lluvia', 'niebla', 'despejado', 'granizo']
      : season === 2 ? ['despejado', 'ola_calor', 'sequia', 'tormenta']
      : ['lluvia', 'niebla', 'despejado', 'granizo'];
    const id = pool[Math.floor(Math.random() * pool.length)];
    this.weather = WEATHERS.find((w) => w.id === id) || WEATHERS[0];
    this.weatherTimer = 150 + Math.random() * 180;
    this._applyWeather();
    this.showToast(`El clima cambia: ${this.weather.label}`);
  }

  _seasonName() {
    return ['Invierno', 'Primavera', 'Verano', 'Otoño'][this.seasonIndex];
  }

  update(dt) {
    this.day = this.game.environment ? (this.game.environment.day||1) : 1;
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) this._pickWeather();
    this.eventTimer -= dt;
    if (this.eventTimer <= 0) {
      this.eventTimer = 180 + Math.random() * 240;
      const ev = EVENTS[Math.floor(Math.random() * EVENTS.length)];
      this.showToast(ev.text, 8000);
    }
    this.humidity = Math.max(20, Math.min(98, this.humidity + dt * 0.02 * (this.weather.id === 'lluvia' ? 1 : -0.4)));
    const targetTemp = 14 + (this.seasonIndex === 2 ? 12 : this.seasonIndex === 0 ? -6 : 4) + (this.weather.id === 'ola_calor' ? 9 : this.weather.id === 'nieve' ? -4 : 0);
    this.temperature += (targetTemp - this.temperature) * Math.min(1, dt * 0.02);
    const env=this.game.environment;
    if(env&&Number.isFinite(env.windMag))this.wind=Math.max(1,Math.round(env.windMag*4));
    this._vehicleTick(dt);
    this._paint();
  }

  _vehicleTick(dt) {
    const v = this.game.vehicles && this.game.vehicles.active;
    if (!v) { this.vehicle.heat = Math.max(0, this.vehicle.heat - dt * 2); return; }
    const speed = Math.abs(v.speed || 0);
    this.vehicle.heat = Math.min(100, this.vehicle.heat + dt * (0.4 + speed * 0.03));
    this.vehicle.tire = Math.max(0, this.vehicle.tire - dt * 0.02 * speed);
    this.vehicle.brake = Math.max(0, this.vehicle.brake - dt * 0.015 * speed);
    if (this.vehicle.heat > 92 && speed > 2) v.speed *= Math.pow(0.6, dt);
    if (this.vehicle.tire < 25) v.speed *= Math.pow(0.85, dt);
  }

  _paint() {
    const set = (id, txt) => { const e = document.getElementById(id); if (e) e.textContent = txt; };
    set('wh-weather', this.weather.label);
    set('wh-season', this._seasonName());
    set('wh-wind', Math.round(this.wind) + ' km/h');
    set('wh-vis', Math.round(this.visibility) + '%');
    set('wh-temp', Math.round(this.temperature) + '°');
    set('wh-day', String(this.day));
    const v = this.game.vehicles && this.game.vehicles.active;
    set('wh-vehicle', v ? `Calor ${Math.round(this.vehicle.heat)}% · Llanta ${Math.round(this.vehicle.tire)}%` : 'Sin usar');
  }
}
