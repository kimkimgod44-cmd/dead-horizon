// CLONE XIT - Selector de calidad gráfica previo al lobby (Alto / Bajo / Personalizado)
const K_CHOICE = 'cloneXit.gfxChoice';

const OPTIONS = [
  { group: 'GRÁFICOS', id: 'opt-quality', label: 'Calidad gráfica', img: 'quality', cost: 'Rendimiento: alto',
    text: 'Define la resolución a la que se dibuja el juego y hasta dónde se ve en la distancia. Más alta significa imagen más nítida, pero gasta más GPU y batería. En móviles de gama media conviene Bajo, Suave o Estándar.' },
  { id: 'opt-shadows', label: 'Sombras dinámicas', img: 'shadows', cost: 'Rendimiento: alto',
    text: 'Activa las sombras en tiempo real de personajes, vehículos y edificios. Dan profundidad y realismo, pero son de lo que más rendimiento consume. Apágalas si notas tirones.' },
  { id: 'opt-brightness', label: 'Brillo', img: 'brightness', cost: 'Sin costo de rendimiento',
    text: 'Ajusta la luminosidad general de toda la escena 3D. Súbelo si las noches se ven demasiado oscuras; bájalo si la imagen se ve lavada.' },
  { id: 'opt-gamma', label: 'Gamma', img: 'gamma', cost: 'Sin costo de rendimiento',
    text: 'Corrige las zonas medias y oscuras sin quemar las luces. Un gamma alto aclara las sombras para distinguir zombis en la oscuridad; uno bajo da un aspecto más contrastado y dramático.' },
  { id: 'opt-reflect-mode', label: 'Shaders y reflejos', img: 'reflectmode', cost: 'Rendimiento: medio a alto',
    text: 'Elige cómo se reflejan las luces y los objetos: Mojado (charcos con lluvia), Todos los materiales (PBR), RTX-like (rayos de luz, bloom y reflejos en el suelo) o Apagado para el máximo rendimiento.' },
  { id: 'opt-reflect-intensity', label: 'Intensidad de reflejos', img: 'reflectint', cost: 'Rendimiento: medio',
    text: 'Potencia de los reflejos en el suelo mojado y en superficies metálicas. Fuerte da un aspecto más cinematográfico; suave ahorra rendimiento.' },
  { id: 'opt-color', label: 'Intensidad de color', img: 'color', cost: 'Sin costo de rendimiento',
    text: 'Saturación del mundo. Bajo da un aspecto apagado y post-apocalíptico, casi en blanco y negro; alto hace más vivos el fuego, la ropa y las señales.' },
  { id: 'opt-light', label: 'Intensidad de luz', img: 'light', cost: 'Sin costo de rendimiento',
    text: 'Exposición global de la iluminación y del sol o la luna. Más luz muestra más detalle de día; menos luz aumenta la tensión por la noche.' },
  { id: 'opt-ambient', label: 'Iluminación ambiental', img: 'ambient', cost: 'Sin costo de rendimiento',
    text: 'Luz de relleno que llega a las zonas en sombra. Alta: sombras suaves y entorno visible. Baja: sombras muy negras y escenas más oscuras y angustiantes.' },
  { id: 'opt-shader', label: 'Intensidad de shaders', img: 'shader', cost: 'Rendimiento: medio',
    text: 'Fuerza de efectos como godrays (rayos de luz), bloom (resplandor alrededor del fuego y las luces) y efectos volumétricos. Más intensidad es más espectacular y más costoso.' },
  { group: 'GENERACIÓN DEL MUNDO', id: null, label: '¿Cómo se genera el mundo?', img: 'worldgen', cost: 'Información',
    text: 'El mapa mide 1920 × 1920 m y sus zonas principales son fijas. El resto de la ciudad se genera por celdas de 48 m: al acercarte se construyen las calles, las casas, los hospitales y demás edificios, y después los autos y los restos de la catástrofe. Al alejarte la celda se descarga para ahorrar memoria. Cada celda sale de su posición y de la semilla, así que con la misma semilla un lugar siempre se ve igual.' },
  { id: 'opt-world-style', label: 'Estilo de mundo', img: 'worldstyle', cost: 'Según el estilo',
    text: 'Combina una semilla con densidades de autos, restos y fuego ya preparadas: Original, Ciudad en llamas, Pueblo fantasma, Autopista del caos, Infierno total o Apocalipsis tranquilo. Si cambias cualquier ajuste a mano, el estilo pasa a Personalizado.' },
  { id: 'opt-world-radius', label: 'Distancia de generación', img: 'worldradius', cost: 'Rendimiento: alto con 3 celdas',
    text: 'Cuántas celdas alrededor de ti existen a la vez. Más celdas muestran más ciudad cerca, pero gastan memoria y GPU. En teléfonos de gama media usa Cerca o Normal.' },
  { id: 'opt-world-cars', label: 'Densidad de autos', img: 'worldcars', cost: 'Rendimiento: medio',
    text: 'Cantidad de vehículos en las calles, tanto los que puedes conducir como los de decoración. Al 0 % las calles quedan vacías; al 200 % hay muchos más autos abandonados.' },
  { id: 'opt-world-props', label: 'Densidad de restos', img: 'worldprops', cost: 'Rendimiento: medio',
    text: 'Cantidad de escombros, autos quemados o volcados, barricadas, edificios derruidos y demás restos del apocalipsis. Más restos dan más ambiente y más cobertura, pero cargan más el juego.' },
  { id: 'opt-world-fire', label: 'Fuego y humo', img: 'worldfire', cost: 'Rendimiento: medio',
    text: 'Cantidad de llamas, humo y chispas, y de luces de fuego. Apagado es lo más ligero; Alto hace los incendios más densos y espectaculares.' },
  { id: 'opt-world-seed', label: 'Semilla del mundo', img: 'worldseed', cost: 'Sin costo de rendimiento', extra: ['btn-world-random|🎲|Semilla aleatoria', 'btn-world-today|📅|Semilla del día'],
    text: 'Número que decide cómo se genera la ciudad. 0 es el mundo original. Otro número crea una ciudad distinta, con otra distribución de edificios, autos y restos. 🎲 elige una al azar y 📅 usa la semilla del día, igual para todos los jugadores ese día. Las zonas principales fijas del mapa no cambian.' },
  { id: 'opt-world-word', label: 'Semilla por palabra', img: 'worldword', cost: 'Sin costo de rendimiento',
    text: 'Escribe una palabra o frase y se convierte siempre en el mismo número de semilla. Así puedes recordar tu mundo fácilmente y compartirlo diciendo solo la palabra. Si escribes un número de hasta 6 cifras, se usa tal cual.' },
  { id: 'opt-world-code', label: 'Código del mundo', img: 'worldcode', cost: 'Sin costo de rendimiento', extra: ['btn-world-copy|📋|Copiar código'],
    text: 'Resume tu mundo completo (semilla, densidades, fuego y distancia) en un código corto como CXW-5ZL-10-10-2-2. Cópialo para compartirlo o pega el de un amigo y pulsa Enter para generar exactamente el mismo mundo. Los favoritos se guardan en Ajustes › Mundo.' }
];

export class GraphicsGate {
  constructor(game) {
    this.game = game;
    this.rows = [];
    this.built = false;
    this.modal = document.getElementById('modal-gfx');
    this.bind();
    this.markLast();
  }

  bind() {
    document.addEventListener('worldgen:updated', () => { if (this.built) this.refresh(); });
    document.getElementById('gate-high')?.addEventListener('click', () => this.chooseHigh());
    document.getElementById('gate-low')?.addEventListener('click', () => this.chooseLow());
    document.getElementById('gate-custom')?.addEventListener('click', () => this.openCustom());
    document.getElementById('gate-mx')?.addEventListener('click', () => this.chooseMx());
    document.getElementById('gfx-back')?.addEventListener('click', () => this.closeCustom());
    document.getElementById('gfx-apply')?.addEventListener('click', () => { this.closeCustom(); this.finish('custom'); });
  }

  markLast() {
    let last = null;
    try { last = localStorage.getItem(K_CHOICE); } catch (e) { /* sin almacenamiento */ }
    document.querySelectorAll('.gate-card').forEach((card) => {
      const tag = card.querySelector('.gate-last');
      const mine = card.dataset.choice === last;
      card.classList.toggle('last', mine);
      if (tag) tag.hidden = !mine;
    });
  }

  chooseHigh() {
    // Al elegir Altos se vuelve a encender todo lo que estaba apagado de fábrica
    try { if (this.game.perfLite && this.game.perfLite.restore) { this.game.perfLite.restore(); this.game.perfLite.run('world', true); } } catch (error) { console.warn('Restaurar efectos:', error); }
    try { this.game.perfAdvanced && this.game.perfAdvanced.allOn && this.game.perfAdvanced.allOn(); } catch (error) { console.warn('Restaurar ajustes:', error); }
    try { this.game.applyGraphicsQuality('high'); } catch (error) { console.warn('Preset alto:', error); }
    this.finish('high');
  }

  chooseLow() {
    try { this.game.optimizePerformance(); } catch (error) { console.warn('Preset bajo:', error); }
    this.finish('low');
  }

  // MX-Rendimiento: apaga los 13 efectos uno por uno con una barra en tiempo real
  async chooseMx() {
    if (this._mxBusy) return;
    const perf = this.game.perfLite;
    if (!perf) { this.chooseLow(); return; }
    this._mxBusy = true;
    const box = document.getElementById('gate-mx-progress');
    const bar = document.getElementById('gate-mx-bar');
    const label = document.getElementById('gate-mx-label');
    const count = document.getElementById('gate-mx-count');
    const btn = document.getElementById('gate-mx');
    if (box) box.hidden = false;
    if (btn) btn.disabled = true;
    const list = perf.labels;
    let done = 0;
    for (const [k, name] of list) {
      if (label) label.textContent = `Desactivando: ${name}…`;
      perf.state[k] = false;
      perf.run(k, false);
      done++;
      if (bar) bar.style.width = `${Math.round((done / list.length) * 100)}%`;
      if (count) count.textContent = `${done}/${list.length}`;
      await new Promise((res) => setTimeout(res, 170));
    }
    perf.save();
    perf.paint();
    if (label) label.textContent = `✓ ${list.length} de ${list.length} efectos apagados`;
    await new Promise((res) => setTimeout(res, 700));
    if (btn) btn.disabled = false;
    if (box) { box.hidden = true; if (bar) bar.style.width = '0%'; }
    this._mxBusy = false;
    this.finish('mx');
  }

  finish(choice) {
    try {
      localStorage.setItem(K_CHOICE, choice);
      const dest = `${localStorage.getItem('cloneXit.map.v1') || 'original'}|${localStorage.getItem('dh.mode') || 'none'}|${localStorage.getItem('dh.mod') || 'none'}`;
      const seen = JSON.parse(localStorage.getItem('cloneXit.gfxChoiceFor') || '{}');
      seen[dest] = choice;
      localStorage.setItem('cloneXit.gfxChoiceFor', JSON.stringify(seen));
    } catch (e) { /* sin almacenamiento */ }
    this.markLast();
    const go = () => this.game.showScreen('menu');
    // Primero se prepara el lobby poco a poco (botón de 10 s) y luego se entra
    if (typeof window.__dhLobbyPrep === 'function') window.__dhLobbyPrep(go); else go();
  }

  // ------------------------------------------------------------ ventana personalizada
  build() {
    if (this.built) return;
    const list = document.getElementById('gfx-list');
    if (!list) return;
    list.innerHTML = '';
    let lastGroup = null;
    for (const opt of OPTIONS) {
      const source = opt.id ? document.getElementById(opt.id) : null;
      if (opt.id && !source) continue;
      if (opt.group && opt.group !== lastGroup) {
        const head = document.createElement('div');
        head.className = 'gfx-group';
        head.textContent = opt.group;
        list.appendChild(head);
        lastGroup = opt.group;
      }
      const row = document.createElement('div');
      row.className = 'gfx-row';
      const line = document.createElement('div');
      line.className = 'gfx-line';
      const label = document.createElement('span');
      label.className = 'gfx-label';
      label.textContent = opt.label;
      const holder = document.createElement('span');
      holder.className = 'gfx-ctl';
      const value = document.createElement('span');
      value.className = 'gfx-val';
      const arrow = document.createElement('button');
      arrow.type = 'button';
      arrow.className = 'gfx-arrow';
      arrow.textContent = '→';
      arrow.setAttribute('aria-expanded', 'false');
      arrow.setAttribute('aria-label', 'Qué hace ' + opt.label);
      const control = source ? this.cloneControl(source, opt, value) : null;
      if (control) holder.appendChild(control);
      if (source && Array.isArray(opt.extra)) {
        for (const spec of opt.extra) {
          const [targetId, icon, title] = spec.split('|');
          const extra = document.createElement('button');
          extra.type = 'button';
          extra.className = 'gfx-dice';
          extra.textContent = icon;
          extra.title = title;
          extra.setAttribute('aria-label', title);
          extra.addEventListener('click', () => document.getElementById(targetId)?.click());
          holder.appendChild(extra);
        }
      }
      line.append(label, holder, value, arrow);

      const info = document.createElement('div');
      info.className = 'gfx-info';
      info.hidden = true;
      const p = document.createElement('p');
      p.textContent = opt.text;
      const cost = document.createElement('span');
      cost.className = 'gfx-cost';
      cost.textContent = opt.cost;
      const img = document.createElement('img');
      img.alt = 'Comparación visual: ' + opt.label;
      img.decoding = 'async';
      img.dataset.src = 'assets/gfx/' + opt.img + '.jpg';
      const note = document.createElement('small');
      note.textContent = 'Ilustración aproximada del efecto: izquierda, valor bajo; derecha, valor alto.';
      info.append(p, cost, img, note);

      arrow.addEventListener('click', () => {
        const open = info.hidden;
        this.rows.forEach((r) => { r.info.hidden = true; r.arrow.setAttribute('aria-expanded', 'false'); r.row.classList.remove('open'); });
        if (open) {
          if (!img.src) img.src = img.dataset.src;
          info.hidden = false;
          arrow.setAttribute('aria-expanded', 'true');
          row.classList.add('open');
          setTimeout(() => row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
        }
      });
      row.append(line, info);
      list.appendChild(row);
      this.rows.push({ opt, source, control, value, row, info, arrow });
    }
    this.built = true;
  }

  cloneControl(source, opt, valueEl) {
    let control;
    if (source.tagName === 'SELECT') {
      control = document.createElement('select');
      control.innerHTML = source.innerHTML;
    } else {
      control = document.createElement('input');
      control.type = source.type;
      if (source.type === 'text') { control.placeholder = source.placeholder || ''; control.maxLength = source.maxLength > 0 ? source.maxLength : 30; control.autocomplete = 'off'; control.spellcheck = false; }
      if (source.type === 'range') {
        control.min = source.min; control.max = source.max; control.step = source.step;
      }
    }
    control.setAttribute('aria-label', opt.label);
    const evt = source.type === 'range' ? 'input' : 'change';
    control.addEventListener(evt, () => {
      if (source.type === 'checkbox') source.checked = control.checked;
      else source.value = control.value;
      source.dispatchEvent(new Event(evt, { bubbles: true }));
      if (evt === 'input') source.dispatchEvent(new Event('change', { bubbles: true }));
      this.showValue(source, valueEl);
      setTimeout(() => this.refresh(), 90);
    });
    return control;
  }

  showValue(source, el) {
    if (source.type === 'range') el.textContent = source.value;
    else el.textContent = '';
  }

  refresh() {
    for (const r of this.rows) {
      const s = r.source, c = r.control;
      if (!s || !c) continue;
      if (s.type === 'checkbox') c.checked = s.checked;
      else if (document.activeElement !== c) c.value = s.value;
      c.disabled = !!s.disabled;
      this.showValue(s, r.value);
    }
  }

  openCustom() {
    this.build();
    this.refresh();
    this.modal?.classList.add('show');
    const list = document.getElementById('gfx-list');
    if (list) list.scrollTop = 0;
  }

  closeCustom() {
    this.modal?.classList.remove('show');
  }
}
