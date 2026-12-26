// Editor de HUD: mover, cambiar tamaño y transparencia de los paneles del juego.
// La disposición se guarda en el navegador (localStorage).

const KEY = 'deadHorizon.hudLayout';
const K_DUR = 'deadHorizon.modalDuration';

export function applyModalDuration(ms) {
  const val = Math.max(50, Math.min(800, Math.round(ms)));
  document.documentElement.style.setProperty('--modal-dur', val + 'ms');
  document.documentElement.style.setProperty('--modal-dur-out', Math.max(40, Math.round(val * 0.55)) + 'ms');
  try { localStorage.setItem(K_DUR, String(val)); } catch (e) { /* sin almacenamiento */ }
  return val;
}

export function readModalDuration() {
  let v = 220;
  try { const s = localStorage.getItem(K_DUR); if (s) v = parseInt(s, 10) || 220; } catch (e) { /* sin almacenamiento */ }
  return Math.max(50, Math.min(800, v));
}

const WIDGETS = [
  { id: 'hud-left', label: 'Vitales', sel: '.hud-left' },
  { id: 'hud-right', label: 'Munición y bajas', sel: '.hud-right' },
  { id: 'minimap', label: 'Mapa', sel: '.minimap-wrap' },
  { id: 'compass', label: 'Brújula', sel: '#hud-compass' },
  { id: 'top', label: 'Objetivo', sel: '.hud-top' },
  { id: 'weapon', label: 'Arma', sel: '.weapon-panel' },
  { id: 'mission', label: 'Misiones', sel: '#mission-hud' },
  { id: 'vehicle', label: 'Panel del vehículo', sel: '#vehicle-hud' },
  { id: 'horde', label: 'Horda', sel: '#horde-hud' },
  { id: 'bottom', label: 'Controles', sel: '.hud-bottom' },
  { id: 'joystick', label: 'Joystick', sel: '#joystick' },
  { id: 'touch', label: 'Botones táctiles', sel: '.touch-actions' },
  { id: 'fps', label: 'FPS', sel: '#fps-counter' },
  { id: 'matchchat', label: 'Chat de sala', sel: '#match-chat' },
  { id: 'car-steer', label: 'Volante (izquierda)', sel: '#car-steer' },
  { id: 'car-drive', label: 'Acelerador (derecha)', sel: '#car-drive' }
];

function readLayout() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
}
function writeLayout(layout) {
  try { localStorage.setItem(KEY, JSON.stringify(layout)); } catch (e) { /* sin almacenamiento */ }
}

export class HudEditor {
  constructor(onClose) {
    this.onClose = onClose || null;
    applyModalDuration(readModalDuration());
    this.layout = readLayout();
    this.selected = null;
    this.editing = false;
    this.bar = null;
    this.backdrop = null;
  }

  // Aplica la disposición guardada a los paneles (se llama al abrir el juego)
  applySaved() {
    WIDGETS.forEach((w) => {
      const cfg = this.layout[w.id];
      const el = document.querySelector(w.sel);
      if (!el || !cfg) return;
      this._apply(el, cfg);
    });
  }

  _apply(el, cfg) {
    if (cfg.x !== undefined) {
      el.style.position = 'fixed';
      el.style.left = cfg.x + 'px';
      el.style.top = cfg.y + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
    }
    const s = cfg.scale || 1;
    el.style.transformOrigin = 'top left';
    el.style.transform = s === 1 ? '' : `scale(${s})`;
    el.style.opacity = cfg.opacity === undefined ? '' : String(cfg.opacity);
    if (cfg.color) {
      el.style.setProperty('--hud-accent', cfg.color);
      el.style.color = cfg.color;
    } else {
      el.style.removeProperty('--hud-accent');
      el.style.color = '';
    }
  }

  start() {
    if (this.editing) return;
    this.editing = true;
    document.body.classList.add('hud-editing');
    // Limpia restos de un editor anterior que no se cerró bien
    document.querySelectorAll('#hud-edit-backdrop, #hud-edit-bar, #hud-confirm').forEach((n) => n.remove());
    // El velo queda DEBAJO del HUD (z-index 5) y no recibe toques: antes tapaba todos los botones
    // menos el contador de FPS, que está fuera del HUD.
    this.backdrop = document.createElement('div');
    this.backdrop.id = 'hud-edit-backdrop';
    Object.assign(this.backdrop.style, { position: 'fixed', inset: '0', background: 'rgba(0,0,0,.28)', zIndex: '4', pointerEvents: 'none' });
    document.body.appendChild(this.backdrop);

    this.widgets = [];
    WIDGETS.forEach((w) => {
      const el = document.querySelector(w.sel);
      if (!el) return;
      this.widgets.push({ w, el });
      // Guardar el estilo original ANTES de tocarlo (antes se guardaba ya modificado y los
      // paneles se quedaban con el borde de edición y z-index 9000 al salir)
      if (el.dataset.hudOrig === undefined) el.dataset.hudOrig = el.getAttribute('style') || '';
      el.style.zIndex = '9000';
      el.style.pointerEvents = 'auto';
      el.style.touchAction = 'none';
      el.style.outline = '2px dashed #c7ff3d';
      el.style.outlineOffset = '3px';
      el.dataset.hudEdit = w.id;
      el.addEventListener('pointerdown', this._onDown);
    });

    this._buildBar();
    window.addEventListener('click', this._blockClick, true);
    window.addEventListener('pointermove', this._onMove);
    window.addEventListener('pointerup', this._onUp);
  }

  close() {
    if (!this.editing) return;
    this.editing = false;
    this._drag = null;
    try {
      (this.widgets || []).forEach(({ el }) => {
        // quita solo lo que puso el editor; no toca el resto de estilos del panel
        for (const p of ['zIndex', 'pointerEvents', 'touchAction', 'outline', 'outlineOffset', 'boxShadow']) el.style[p] = '';
        el.removeEventListener('pointerdown', this._onDown);
        delete el.dataset.hudEdit;
      });
      this.applySaved();
      // seguridad: ningún panel puede quedar invisible tras salir
      (this.widgets || []).forEach(({ el }) => { if (el.style.opacity === '0') el.style.opacity = ''; });
    } finally {
      // pase lo que pase, el editor deja la pantalla libre
      document.body.classList.remove('hud-editing');
      document.querySelectorAll('#hud-edit-backdrop, #hud-edit-bar, #hud-confirm').forEach((n) => n.remove());
      this.backdrop = null;
      this.bar = null;
      window.removeEventListener('click', this._blockClick, true);
      window.removeEventListener('pointermove', this._onMove);
      window.removeEventListener('pointerup', this._onUp);
      this.selected = null;
      if (this.onClose) this.onClose();
    }
  }

  _restoreOriginal(el) {
    el.setAttribute('style', el.dataset.hudOrig || '');
    el.style.zIndex = '9000';
    el.style.pointerEvents = 'auto';
    el.style.touchAction = 'none';
    el.style.outline = '2px dashed #c7ff3d';
    el.style.outlineOffset = '3px';
  }

  _findWidget(el) {
    return (this.widgets || []).find((x) => x.el === el);
  }

  _select(item) {
    this.selected = item;
    (this.widgets || []).forEach(({ el }) => { el.style.boxShadow = ''; });
    if (item) item.el.style.boxShadow = '0 0 0 3px rgba(199,255,61,.5)';
    this._syncBar();
  }

  _save(item) {
    const el = item.el;
    const r = el.getBoundingClientRect();
    const cur = this.layout[item.w.id] || {};
    this.layout[item.w.id] = {
      x: Math.round(r.left), y: Math.round(r.top),
      scale: cur.scale || 1,
      opacity: cur.opacity === undefined ? 1 : cur.opacity
    };
    writeLayout(this.layout);
  }

  _onDown = (e) => {
    const item = this._findWidget(e.currentTarget);
    if (!item) return;
    e.preventDefault();
    e.stopPropagation();
    this._select(item);
    const r = item.el.getBoundingClientRect();
    // pasar a posición fija para poder arrastrarlo a cualquier lugar
    item.el.style.position = 'fixed';
    item.el.style.left = r.left + 'px';
    item.el.style.top = r.top + 'px';
    item.el.style.right = 'auto';
    item.el.style.bottom = 'auto';
    this._drag = { item, dx: e.clientX - r.left, dy: e.clientY - r.top };
  };

  _blockClick = (e) => {
    if (!this.editing) return;
    if (this.bar && this.bar.contains(e.target)) return;
    const hit = (this.widgets || []).some(({ el }) => el.contains(e.target));
    if (hit) { e.stopPropagation(); e.preventDefault(); }
  };

  _onMove = (e) => {
    if (!this._drag) return;
    const { item, dx, dy } = this._drag;
    const r = item.el.getBoundingClientRect();
    const x = Math.min(Math.max(0, e.clientX - dx), window.innerWidth - Math.min(r.width, window.innerWidth));
    const y = Math.min(Math.max(0, e.clientY - dy), window.innerHeight - Math.min(r.height, window.innerHeight));
    item.el.style.left = x + 'px';
    item.el.style.top = y + 'px';
  };

  _onUp = () => {
    if (!this._drag) return;
    this._save(this._drag.item);
    this._drag = null;
  };

  _buildBar() {
    const bar = document.createElement('div');
    bar.id = 'hud-edit-bar';
    Object.assign(bar.style, {
      position: 'fixed', left: '8px', top: '8px', zIndex: '9100', width: 'min(250px, 42vw)', maxHeight: '86vh', overflowY: 'auto',
      background: 'rgba(8,12,9,.94)', border: '1px solid rgba(199,255,61,.4)', borderRadius: '10px',
      padding: '8px', color: '#e5ede3', fontFamily: 'sans-serif', fontSize: '11px'
    });
    bar.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <b id="hud-edit-name" style="color:#c7ff3d;">Toca un panel para elegirlo y muévelo</b>
        <button id="hud-edit-done" type="button" style="padding:5px 10px;background:#c7ff3d;color:#111;border:0;border-radius:6px;font-weight:bold;font-size:11px;">LISTO</button>
      </div>
      <div id="hud-edit-controls" style="margin-top:8px;display:none;">
        <label>Tamaño <span id="hud-edit-scale-val"></span>
          <input id="hud-edit-scale" type="range" min="50" max="160" step="5" style="width:100%;"></label>
        <label style="display:block;margin-top:6px;">Transparencia <span id="hud-edit-op-val"></span>
          <input id="hud-edit-op" type="range" min="0" max="100" step="5" style="width:100%;"></label>
        <label style="display:block;margin-top:6px;">Color
          <input id="hud-edit-color" type="color" value="#7fe0c0" style="width:100%;height:26px;border:0;background:none;"></label>
        <label style="display:block;margin-top:6px;">Animación de ventanas <span id="hud-edit-dur-val"></span>
          <input id="hud-edit-dur" type="range" min="50" max="800" step="10" style="width:100%;"></label>
        <div style="display:flex;gap:8px;margin-top:8px;">
          <button id="hud-edit-default" type="button" style="flex:1;padding:6px;background:#c7ff3d;color:#111;border:0;border-radius:6px;font-weight:bold;font-size:11px;">Valores por defecto</button>
        </div>
        <div style="display:flex;gap:8px;margin-top:6px;">
          <button id="hud-edit-reset" type="button" style="flex:1;padding:6px;background:#16231d;color:#d8efe4;border:1px solid rgba(199,255,61,.45);border-radius:6px;font-size:11px;">Restablecer panel</button>
          <button id="hud-edit-resetall" type="button" style="flex:1;padding:6px;background:#16231d;color:#d8efe4;border:1px solid rgba(199,255,61,.45);border-radius:6px;font-size:11px;">Restablecer todo</button>
        </div>
      </div>`;
    document.body.appendChild(bar);
    this.bar = bar;

    bar.querySelector('#hud-edit-done').addEventListener('click', () => this.close());
    bar.querySelector('#hud-edit-scale').addEventListener('input', (e) => this._setStyle('scale', Number(e.target.value) / 100));
    bar.querySelector('#hud-edit-op').addEventListener('input', (e) => this._setStyle('opacity', Number(e.target.value) / 100));
    bar.querySelector('#hud-edit-color').addEventListener('input', (e) => this._setStyle('color', e.target.value));
    bar.querySelector('#hud-edit-dur').addEventListener('input', (e) => {
      const v = applyModalDuration(Number(e.target.value));
      bar.querySelector('#hud-edit-dur-val').textContent = v + ' ms';
    });
    bar.querySelector('#hud-edit-default').addEventListener('click', () => {
      const targets = this.selected ? [this.selected] : (this.widgets || []);
      this._confirm('¿Restablecer los valores por defecto?', () => {
        targets.forEach(({ w, el }) => {
          delete this.layout[w.id];
          this._restoreOriginal(el);
        });
        writeLayout(this.layout);
        this._syncBar();
      });
    });
    bar.querySelector('#hud-edit-reset').addEventListener('click', () => {
      if (!this.selected) return;
      const sel = this.selected;
      this._confirm('¿Restablecer este panel?', () => {
        delete this.layout[sel.w.id];
        writeLayout(this.layout);
        this._restoreOriginal(sel.el);
        this._syncBar();
      });
    });
    bar.querySelector('#hud-edit-resetall').addEventListener('click', () => {
      this._confirm('¿Restablecer todo el HUD?', () => {
        this.layout = {};
        writeLayout(this.layout);
        (this.widgets || []).forEach(({ el }) => this._restoreOriginal(el));
        this._select(null);
      });
    });
    this._syncBar();
  }

  _confirm(message, onYes) {
    const old = document.getElementById('hud-confirm');
    if (old) old.remove();
    const wrap = document.createElement('div');
    wrap.id = 'hud-confirm';
    Object.assign(wrap.style, {
      position: 'fixed', inset: '0', zIndex: '9200', display: 'flex',
      alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,.55)'
    });
    const box = document.createElement('div');
    Object.assign(box.style, {
      width: 'min(86vw, 320px)', background: '#0d1512', color: '#e5ede3',
      border: '1px solid rgba(199,255,61,.4)', borderRadius: '12px', padding: '16px',
      fontFamily: 'sans-serif', fontSize: '14px', textAlign: 'center'
    });
    box.innerHTML = `<p style="margin:0 0 14px;">${message}</p>`;
    const row = document.createElement('div');
    Object.assign(row.style, { display: 'flex', gap: '10px' });
    const no = document.createElement('button');
    no.type = 'button'; no.textContent = 'Cancelar';
    Object.assign(no.style, { flex: '1', padding: '9px', borderRadius: '6px', border: '1px solid #2c3a34', background: 'transparent', color: '#cfe8dd' });
    const yes = document.createElement('button');
    yes.type = 'button'; yes.textContent = 'Restablecer';
    Object.assign(yes.style, { flex: '1', padding: '9px', borderRadius: '6px', border: '0', background: '#c7ff3d', color: '#111', fontWeight: 'bold' });
    const close = () => {
      wrap.classList.add('closing');
      const out = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--modal-dur-out')) || 200;
      setTimeout(() => wrap.remove(), out + 30);
    };
    no.addEventListener('click', close);
    yes.addEventListener('click', () => { close(); onYes(); });
    row.append(no, yes);
    box.appendChild(row);
    wrap.appendChild(box);
    document.body.appendChild(wrap);
  }

  _setStyle(kind, value) {
    if (!this.selected) return;
    const id = this.selected.w.id;
    const el = this.selected.el;
    const cur = this.layout[id] || {};
    if (!cur.x && cur.x !== 0) {
      const r = el.getBoundingClientRect();
      cur.x = Math.round(r.left); cur.y = Math.round(r.top);
    }
    if (kind === 'scale') cur.scale = value;
    if (kind === 'opacity') cur.opacity = value;
    if (kind === 'color') cur.color = value;
    this.layout[id] = cur;
    writeLayout(this.layout);
    this._apply(el, cur);
    this._syncBar();
  }

  _syncBar() {
    if (!this.bar) return;
    const name = this.bar.querySelector('#hud-edit-name');
    const controls = this.bar.querySelector('#hud-edit-controls');
    if (!this.selected) {
      name.textContent = 'Toca un panel para elegirlo y muévelo';
      controls.style.display = 'none';
      return;
    }
    const cfg = this.layout[this.selected.w.id] || {};
    name.textContent = this.selected.w.label;
    controls.style.display = 'block';
    const s = Math.round((cfg.scale || 1) * 100);
    const o = Math.round((cfg.opacity === undefined ? 1 : cfg.opacity) * 100);
    this.bar.querySelector('#hud-edit-scale').value = String(s);
    this.bar.querySelector('#hud-edit-scale-val').textContent = s + '%';
    this.bar.querySelector('#hud-edit-op').value = String(o);
    this.bar.querySelector('#hud-edit-op-val').textContent = o + '%';
    this.bar.querySelector('#hud-edit-color').value = cfg.color || '#7fe0c0';
    const dur = readModalDuration();
    const durEl = this.bar.querySelector('#hud-edit-dur');
    if (durEl) { durEl.value = String(dur); }
    const durVal = this.bar.querySelector('#hud-edit-dur-val');
    if (durVal) durVal.textContent = dur + ' ms';
  }
}
