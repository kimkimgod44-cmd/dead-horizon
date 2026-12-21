// CLONE XIT - Modo juego simple: interruptores para apagar, uno por uno o todos, lo que más pesa
const KEY = 'cloneXit.perfLite.v1';
const $ = (id) => document.getElementById(id);

// Cada interruptor: on = efecto activo (normal). off = apagado para ganar FPS.
const ITEMS = {
  gfx: { label: 'Gráficos completos', off: (g, c) => { g.applyGraphicsQuality('low'); }, on: (g) => { g.applyGraphicsQuality('standard'); } },
  shadows: { label: 'Sombras', off: (g) => { g.renderer.shadowMap.enabled = false; if (g.world?.moon) g.world.moon.castShadow = false; g.renderer.shadowMap.autoUpdate = false; },
    on: (g) => { g.renderer.shadowMap.enabled = true; g.renderer.shadowMap.autoUpdate = true; if (g.world?.moon) g.world.moon.castShadow = true; const s = $('opt-shadows'); if (s) { s.checked = true; s.disabled = false; } } },
  reflect: { label: 'Reflejos y rayos de luz', off: (g) => { if (g.reflections) { g.reflections.setMode('off'); g.reflections.setIntensity(0); } },
    on: (g) => { if (g.reflections) { g.reflections.setMode('wet'); g.reflections.setIntensity(1); } } },
  filter: { label: 'Filtro de brillo y gamma', off: (g) => { g.perfNoFilter = true; if (g.canvas) g.canvas.style.filter = 'none'; },
    on: (g) => { g.perfNoFilter = false; g.applyDisplaySettings(g.displayBrightness ?? 1, g.displayGamma ?? 1); } },
  post: { label: 'Viñeta, grano y desenfoque', off: () => ctl('opt-realism', 0), on: () => ctl('opt-realism', 55) },
  rain: { label: 'Lluvia y gotas', off: (g) => { if (g.environment) { g.environment.perfNoRain = true; g.environment.rain.visible = false; } if (g.weatherFx) { g.weatherFx.enabled = false; g.weatherFx.drops = []; } },
    on: (g) => { if (g.environment) g.environment.perfNoRain = false; if (g.weatherFx) g.weatherFx.enabled = true; } },
  fog: { label: 'Niebla', off: (g) => { if (g.environment) g.environment.perfFogMul = 0.3; }, on: (g) => { if (g.environment) g.environment.perfFogMul = 1; } },
  fire: { label: 'Fuego y humo', off: () => ctl('opt-world-fire', 'off'), on: () => ctl('opt-world-fire', 'normal') },
  world: { label: 'Autos y objetos del mapa', off: () => { ctl('opt-world-cars', 0); ctl('opt-world-props', 20); }, on: () => { ctl('opt-world-cars', 100); ctl('opt-world-props', 100); } },
  detail: { label: 'Detalle de edificios', off: () => { ctl('opt-world-detail', 0); ctl('opt-world-structs', 1); }, on: () => ctl('opt-world-detail', 6) },
  camera: { label: 'Movimiento de cámara', off: () => { ctl('opt-cam-bob', 0); ctl('opt-shake', 0); }, on: () => { ctl('opt-cam-bob', 60); ctl('opt-shake', 1.2); } },
  res: { label: 'Resolución completa', off: (g) => setRes(g, 55), on: (g) => setRes(g, 100) },
  ui: { label: 'Efectos de la interfaz', off: () => document.body.classList.add('perf-flat'), on: () => document.body.classList.remove('perf-flat') }
};

function ctl(id, value) {
  const el = $(id);
  if (!el) return;
  if (el.type === 'checkbox') el.checked = !!value; else el.value = String(value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function setRes(g, pct) {
  g.resolutionScale = pct;
  if (g.applyRenderResolution) g.applyRenderResolution();
  try { localStorage.setItem('deadHorizon.resScale', String(pct)); } catch (e) { /* sin almacenamiento */ }
  const rs = $('opt-res-scale'); const rv = $('opt-res-scale-val');
  if (rs) rs.value = String(pct);
  if (rv) rv.textContent = pct + ' %';
}

export class PerfLite {
  constructor(game) {
    this.game = game;
    this.state = {};
    for (const k of Object.keys(ITEMS)) this.state[k] = true;
    try { Object.assign(this.state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* sin datos */ }
    this.bind();
    // Reaplicar lo guardado cuando el juego ya montó sus sistemas
    setTimeout(() => this.applyAll(true), 1500);
  }

  save() { try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* sin almacenamiento */ } }

  toast(t) { const d3 = this.game.depth3; if (d3 && d3.showToast) d3.showToast(t, 3200); }

  paint() {
    for (const k of Object.keys(ITEMS)) { const el = $('pl-' + k); if (el) el.checked = !!this.state[k]; }
    const off = Object.values(this.state).filter((v) => !v).length;
    const n = $('pl-count'); if (n) n.textContent = off ? `${off} de ${Object.keys(ITEMS).length} efectos apagados` : 'Todo activado';
  }

  run(k, on) {
    try { (on ? ITEMS[k].on : ITEMS[k].off)(this.game); } catch (e) { console.warn('[PerfLite]', k, e); }
  }

  set(k, on, quiet) {
    this.state[k] = on;
    this.run(k, on);
    this.save();
    this.paint();
    if (!quiet) this.toast(`${ITEMS[k].label}: ${on ? 'ACTIVADO' : 'APAGADO'}`);
  }

  applyAll(onlyOff) {
    // Si 'gfx' está apagado, aplica primero la calidad mínima para que el resto la respete
    for (const k of Object.keys(ITEMS)) { if (!this.state[k]) this.run(k, false); else if (!onlyOff) this.run(k, true); }
    this.paint();
  }

  simple() {
    for (const k of Object.keys(ITEMS)) this.state[k] = false;
    this.applyAll(false);
    this.save();
    this.toast('MODO JUEGO SIMPLE: todo apagado');
  }

  restore() {
    for (const k of Object.keys(ITEMS)) { if (!this.state[k]) { this.state[k] = true; this.run(k, true); } }
    this.paint();
    this.save();
    this.toast('Efectos restaurados');
  }

  bind() {
    for (const k of Object.keys(ITEMS)) $('pl-' + k)?.addEventListener('change', (e) => this.set(k, e.target.checked));
    $('pl-simple')?.addEventListener('click', () => this.simple());
    $('pl-restore')?.addEventListener('click', () => this.restore());
    this.paint();
  }
}
