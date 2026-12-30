// CLONE XIT - Ajustes de generación del mundo (radio, densidades, fuego, semilla, estilos, códigos y favoritos)
const K_WORLD = 'cloneXit.worldGen';
const K_FAVS = 'cloneXit.worldFavs';
const DEFAULTS = { radius: 1, cars: 50, props: 50, fire: 'low', seed: 0, structs: 1, detail: 2 };
const FIRE_Q = { ultraopt: 0.15, off: 0, low: 0.5, normal: 1, high: 1.6 };
const FIRE_IDX = ['off', 'low', 'normal', 'high', 'ultraopt'];

export const WORLD_STYLES = {
  original: { label: 'Original', seed: 0, cars: 100, props: 100, fire: 'normal' },
  llamas: { label: 'Ciudad en llamas', seed: 4021, cars: 70, props: 180, fire: 'high' },
  fantasma: { label: 'Pueblo fantasma', seed: 1313, cars: 40, props: 60, fire: 'low' },
  caos: { label: 'Autopista del caos', seed: 8808, cars: 200, props: 90, fire: 'normal' },
  infierno: { label: 'Infierno total', seed: 6666, cars: 150, props: 200, fire: 'high' },
  calma: { label: 'Apocalipsis tranquilo', seed: 2024, cars: 80, props: 40, fire: 'low' }
};

export function hashWord(text) {
  let h = 2166136261;
  const s = String(text).trim().toLowerCase();
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 999983 + 1;
}

export function encodeWorld(c) {
  return `CXW-${c.seed.toString(36).toUpperCase()}-${Math.round(c.cars / 10)}-${Math.round(c.props / 10)}-${Math.max(0, FIRE_IDX.indexOf(c.fire))}-${c.radius}`;
}

export function decodeWorld(code) {
  const m = /^CXW-([0-9A-Z]{1,5})-(\d{1,2})-(\d{1,2})-([0-4])-([1-3])$/i.exec(String(code || '').trim());
  if (!m) return null;
  const seed = parseInt(m[1], 36);
  const cars = parseInt(m[2], 10) * 10, props = parseInt(m[3], 10) * 10;
  if (!(seed >= 0 && seed <= 999999) || cars > 200 || props > 200) return null;
  return { seed, cars, props, fire: FIRE_IDX[parseInt(m[4], 10)], radius: parseInt(m[5], 10) };
}

export function todaySeed(date = new Date()) {
  const yy = String(date.getFullYear()).slice(2), mm = String(date.getMonth() + 1).padStart(2, '0'), dd = String(date.getDate()).padStart(2, '0');
  return parseInt(yy + mm + dd, 10);
}

export class WorldSettings {
  constructor(game) {
    this.game = game;
    this.cfg = { ...DEFAULTS };
    try { Object.assign(this.cfg, JSON.parse(localStorage.getItem(K_WORLD) || '{}')); } catch (e) { /* sin datos */ }
    this.cfg = this.sanitize(this.cfg);
    this.favs = [];
    try { this.favs = JSON.parse(localStorage.getItem(K_FAVS) || '[]'); } catch (e) { this.favs = []; }
    this.timer = null;
    const $ = (id) => document.getElementById(id);
    this.els = { radius: $('opt-world-radius'), cars: $('opt-world-cars'), props: $('opt-world-props'), fire: $('opt-world-fire'), seed: $('opt-world-seed'), structs: $('opt-world-structs'), detail: $('opt-world-detail') };
    this.style = $('opt-world-style');
    this.word = $('opt-world-word');
    this.code = $('opt-world-code');
    this.pull();
    this.apply(false);
    this.bind();
    this.renderFavs();
  }

  sanitize(values = {}) {
    const number = (value, fallback) => Number.isFinite(Number(value)) ? Math.floor(Number(value)) : fallback;
    const fire = ['ultraopt', 'off', 'low', 'normal', 'high'].includes(values.fire) ? values.fire : DEFAULTS.fire;
    return {
      radius: Math.max(1, Math.min(3, number(values.radius, DEFAULTS.radius))),
      cars: Math.max(0, Math.min(200, number(values.cars, DEFAULTS.cars))),
      props: Math.max(0, Math.min(200, number(values.props, DEFAULTS.props))),
      fire,
      seed: Math.max(0, Math.min(999999, number(values.seed, DEFAULTS.seed))),
      structs: Math.max(1, Math.min(13, number(values.structs, DEFAULTS.structs))),
      detail: Math.max(0, Math.min(12, number(values.detail, DEFAULTS.detail)))
    };
  }

  toast(text, ms = 2400) {
    const d3 = this.game.depth3;
    if (d3 && d3.showToast) d3.showToast(text, ms);
  }

  pull() {
    const e = this.els, c = this.cfg;
    if (e.radius) e.radius.value = String(c.radius);
    if (e.cars) e.cars.value = String(c.cars);
    if (e.props) e.props.value = String(c.props);
    if (e.fire) e.fire.value = c.fire;
    if (e.seed) e.seed.value = String(c.seed);
    if (e.structs) e.structs.value = String(c.structs ?? 1);
    if (e.detail) e.detail.value = String(c.detail ?? 6);
    this.updateDerived();
  }

  read() {
    const e = this.els, c = this.cfg;
    if (e.radius) c.radius = parseInt(e.radius.value, 10) || 2;
    if (e.cars) c.cars = parseInt(e.cars.value, 10);
    if (e.props) c.props = parseInt(e.props.value, 10);
    if (e.fire) c.fire = e.fire.value;
    if (e.seed) c.seed = Math.max(0, Math.min(999999, Math.floor(Number(e.seed.value) || 0)));
    if (e.structs) c.structs = Math.max(1, Math.min(13, parseInt(e.structs.value, 10) || 1));
    if (e.detail) c.detail = Math.max(0, Math.min(12, parseInt(e.detail.value, 10)));
    if (!Number.isFinite(c.cars)) c.cars = 100;
    if (!Number.isFinite(c.props)) c.props = 100;
  }

  // estilo y código dependen del resto de ajustes
  updateDerived() {
    const c = this.cfg;
    if (this.style) {
      const found = Object.keys(WORLD_STYLES).find((k) => { const s = WORLD_STYLES[k]; return s.seed === c.seed && s.cars === c.cars && s.props === c.props && s.fire === c.fire; });
      this.style.value = found || 'custom';
    }
    if (this.code && document.activeElement !== this.code) this.code.value = encodeWorld(c);
  }

  apply(rebuild) {
    const c = this.cfg, g = this.game;
    if (g.urban && g.urban.applyWorldGen) {
      g.urban.applyWorldGen({ radius: c.radius, cars: c.cars / 100, props: c.props / 100, seed: c.seed, structs: c.structs ?? 1, detail: c.detail ?? 6, rebuild: !!rebuild });
    }
    if (g.fx) g.fx.quality = FIRE_Q[c.fire] ?? 1;
    try { localStorage.setItem(K_WORLD, JSON.stringify(c)); } catch (e) { /* sin almacenamiento */ }
    this.updateDerived();
    document.dispatchEvent(new CustomEvent('worldgen:updated'));
  }

  schedule(message = 'Mundo regenerado con los nuevos ajustes') {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.apply(true);
      this.toast(message);
    }, 450);
  }

  setValues(v) {
    Object.assign(this.cfg, v);
    this.pull();
    this.schedule();
  }

  bind() {
    const onChange = () => { this.read(); this.schedule(); };
    Object.values(this.els).forEach((el) => el && el.addEventListener('change', onChange));
    const $ = (id) => document.getElementById(id);
    const labs = () => {
      const sv = $('opt-world-structs-val'), dv = $('opt-world-detail-val');
      if (sv) sv.textContent = '×' + this.cfg.structs;
      if (dv) dv.textContent = this.cfg.detail + '/13';
    };
    labs();
    this.els.structs?.addEventListener('input', () => { this.cfg.structs = parseInt(this.els.structs.value, 10) || 1; labs(); });
    this.els.detail?.addEventListener('input', () => { this.cfg.detail = parseInt(this.els.detail.value, 10) || 0; labs(); });

    this.style?.addEventListener('change', () => {
      const s = WORLD_STYLES[this.style.value];
      if (s) this.setValues({ seed: s.seed, cars: s.cars, props: s.props, fire: s.fire });
    });

    $('btn-world-random')?.addEventListener('click', () => {
      const seed = 1 + Math.floor(Math.random() * 999998);
      this.setValues({ seed });
      this.toast('Semilla aleatoria: ' + seed);
    });
    $('btn-world-today')?.addEventListener('click', () => {
      const seed = todaySeed();
      this.setValues({ seed });
      this.toast('Semilla del día: ' + seed);
    });

    this.word?.addEventListener('change', () => {
      const text = this.word.value.trim();
      if (!text) return;
      const seed = /^\d{1,6}$/.test(text) ? parseInt(text, 10) : hashWord(text);
      this.setValues({ seed });
      this.toast(`«${text}» → semilla ${seed}`);
    });

    this.code?.addEventListener('change', () => {
      const parsed = decodeWorld(this.code.value);
      if (!parsed) {
        this.toast('Código no válido. Formato: CXW-5ZL-10-10-2-2', 3200);
        this.code.value = encodeWorld(this.cfg);
        return;
      }
      this.setValues(parsed);
    });
    $('btn-world-copy')?.addEventListener('click', async () => {
      const text = encodeWorld(this.cfg);
      try { await navigator.clipboard.writeText(text); this.toast('Código copiado: ' + text, 3000); }
      catch (e) { window.prompt('Copia el código del mundo:', text); }
    });

    $('btn-world-save')?.addEventListener('click', () => {
      const name = (window.prompt('Nombre para este mundo:', 'Mundo ' + this.cfg.seed) || '').trim().slice(0, 24);
      if (!name) return;
      this.favs = this.favs.filter((f) => f.name.toLowerCase() !== name.toLowerCase());
      this.favs.unshift({ name, seed: this.cfg.seed, cars: this.cfg.cars, props: this.cfg.props, fire: this.cfg.fire, radius: this.cfg.radius });
      this.favs = this.favs.slice(0, 12);
      this.saveFavs();
      this.toast('Mundo guardado en favoritos');
    });
    $('world-favs')?.addEventListener('click', (e) => {
      const use = e.target.closest('[data-use]');
      const del = e.target.closest('[data-del]');
      if (use) { const f = this.favs[parseInt(use.dataset.use, 10)]; if (f) this.setValues({ seed: f.seed, cars: f.cars, props: f.props, fire: f.fire, radius: f.radius || this.cfg.radius }); }
      if (del) { this.favs.splice(parseInt(del.dataset.del, 10), 1); this.saveFavs(); }
    });

    $('btn-world-reset')?.addEventListener('click', () => {
      this.cfg = { ...DEFAULTS };
      this.pull();
      this.apply(true);
    });
  }

  saveFavs() {
    try { localStorage.setItem(K_FAVS, JSON.stringify(this.favs)); } catch (e) { /* sin almacenamiento */ }
    this.renderFavs();
  }

  renderFavs() {
    const box = document.getElementById('world-favs');
    if (!box) return;
    if (!this.favs.length) { box.innerHTML = '<p class="fr-empty">Aún no guardaste ningún mundo.</p>'; return; }
    const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    box.innerHTML = this.favs.map((f, i) => `
      <div class="fav-row">
        <div class="fav-info"><b>${esc(f.name)}</b><small>Semilla ${f.seed} · autos ${f.cars}% · restos ${f.props}% · fuego ${esc(f.fire)}</small></div>
        <button class="btn" data-use="${i}" type="button">USAR</button>
        <button class="btn danger" data-del="${i}" type="button" aria-label="Borrar">✕</button>
      </div>`).join('');
  }
}
