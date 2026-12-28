// CLONE XIT - Modo juego simple: interruptores para apagar, uno por uno o todos, lo que más pesa
const KEY = 'cloneXit.perfLite.v2';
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
  rain: { label: 'Lluvia, nieve y clima adverso', off: (g) => {
    if (g.environment) { g.environment.perfNoRain = true; g.environment.rain.visible = false; }
    if (g.weatherFx) { g.weatherFx.enabled = false; g.weatherFx.drops = []; }
    if (g.depth3) { g.depth3.weather = { id: 'despejado', label: 'Despejado', fog: 0.0016, light: 1.0, wind: 2 }; }
  },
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
    // De fábrica: los efectos de rendimiento arrancan APAGADOS (el jugador los enciende al elegir sus gráficos); autos y objetos del mapa se quedan en lo normal
    for (const k of Object.keys(ITEMS)) this.state[k] = ['world', 'filter', 'res'].includes(k);
    try { Object.assign(this.state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* sin datos */ }
    this.bind();
    // Reaplicar lo guardado cuando el juego ya montó sus sistemas
    setTimeout(() => this.applyAll(true), 1500);
  }

  // Nombres de los efectos, en el orden en que se apagan
  get labels() { return Object.keys(ITEMS).map((k) => [k, ITEMS[k].label]); }

  save() { try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* sin almacenamiento */ } }

  toast(t) { const d3 = this.game.depth3; if (d3 && d3.showToast) d3.showToast(t, 3200); }

  paint() {
    const total = Object.keys(ITEMS).length;
    for (const k of Object.keys(ITEMS)) {
      const el = $('pl-' + k); if (el) el.checked = !!this.state[k];
      const ind = $('plc-' + k); if (ind) ind.checked = !!this.state[k];
    }
    const off = Object.values(this.state).filter((v) => !v).length;
    const n = $('pl-count'); if (n) n.textContent = off ? `${off} de ${total} efectos apagados` : 'Todo activado';
    const sum = $('plc-summary');
    if (sum) sum.textContent = off === 0 ? 'Personalizado: todo activado' : (off === total ? 'Personalizado: los 13 apagados' : `Personalizado: ${off}/${total} apagados`);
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

  async simple() {
    if (this._inProgress) return;
    this._inProgress = true;
    const keys = Object.keys(ITEMS);
    const total = keys.length;
    let done = 0;

    const wrap = $('pl-progress-wrap');
    const bar = $('pl-progress-bar');
    const countEl = $('pl-progress-count');
    const labelEl = $('pl-progress-label');
    const btn = $('pl-simple');

    if (wrap) wrap.style.display = 'block';
    if (btn) { btn.disabled = true; btn.textContent = 'DESACTIVANDO…'; }

    for (const k of keys) {
      this.state[k] = false;
      this.run(k, false);
      done++;

      if (countEl) countEl.textContent = `${done}/${total}`;
      if (bar) bar.style.width = `${Math.round((done / total) * 100)}%`;
      if (labelEl) labelEl.textContent = `DESACTIVANDO: ${ITEMS[k].label.toUpperCase()}…`;

      this.paint();
      // Pequeño retardo asíncrono (45 ms) para ceder el hilo de ejecución al motor y evitar congelamientos
      await new Promise((res) => setTimeout(res, 45));
    }

    this.save();
    if (btn) { btn.disabled = false; btn.textContent = 'DESACTIVAR TODO'; }
    if (labelEl) labelEl.textContent = '✓ 13 DE 13 EFECTOS APAGADOS';

    // Mostrar resumen de todo lo desactivado
    const summaryBox = $('pl-summary-box');
    const summaryList = $('pl-summary-list');
    if (summaryList) {
      summaryList.innerHTML = keys.map((k) => `<div>✓ <span style="color:#f1f5ee;">${ITEMS[k].label}</span>: <strong style="color:#ff6b6b;">OFF</strong></div>`).join('');
    }
    if (summaryBox) summaryBox.style.display = 'block';

    // Sonido armónico satisfactorio de confirmación
    if (this.game?.audio?.playSuccessChime) {
      this.game.audio.playSuccessChime();
    } else if (this.game?.audio?.noiseBurst) {
      this.game.audio.noiseBurst(0.25, 1200, 2.0, 0.28);
    }
    this.toast(`MODO SIMPLE: ${total}/${total} efectos desactivados para máximo rendimiento.`);
    this._inProgress = false;
    // Ocultar la barra pero mantener el resumen visible unos segundos adicionales
    setTimeout(() => {
      const barBox = bar?.parentElement;
      if (barBox) barBox.style.display = 'none';
      setTimeout(() => {
        if (wrap) wrap.style.display = 'none';
        if (barBox) barBox.style.display = 'block';
        if (summaryBox) summaryBox.style.display = 'none';
      }, 7000);
    }, 1500);
  }

  restore() {
    for (const k of Object.keys(ITEMS)) { if (!this.state[k]) { this.state[k] = true; this.run(k, true); } }
    this.paint();
    this.save();
    this.toast('Efectos restaurados');
  }

  bind() {
    for (const k of Object.keys(ITEMS)) {
      $('pl-' + k)?.addEventListener('change', (e) => this.set(k, e.target.checked));
      $('plc-' + k)?.addEventListener('change', (e) => this.set(k, e.target.checked, true));
    }
    $('pl-simple')?.addEventListener('click', () => this.simple());
    $('pl-restore')?.addEventListener('click', () => this.restore());
    this.paint();
  }
}
