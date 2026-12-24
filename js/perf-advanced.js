
// CLONE XIT - Rendimiento avanzado: mas de 30 ajustes individuales
const KEY = 'cloneXit.perfAdvanced.v1';

export class PerfAdvanced {
  constructor(game) {
    this.game = game;
    this.state = {};
    this.defs = this.buildDefs();
    for (const d of this.defs) this.state[d.id] = true;
    // De fábrica: todo lo gráfico apagado; las optimizaciones siguen activas
    for (const id of ['aa', 'shadows', 'shadowres', 'reflections', 'post', 'bloom', 'motion', 'vignette', 'grain', 'rain', 'fog', 'particles', 'decals', 'blood', 'lights', 'drawdist', 'lod', 'frustum', 'uiblur']) this.state[id] = false;
    try { Object.assign(this.state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* sin datos */ }
    this.injectUI();
    this.paint();
    setTimeout(() => this.applyAll(true), 1800);
  }

  save() { try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* sin almacenamiento */ } }
  toast(t) { const d3 = this.game.depth3; if (d3 && d3.showToast) d3.showToast(t, 2600); }

  buildDefs() {
    const g = () => this.game;
    const safe = (fn) => { try { fn(); } catch (e) { /* sistema no disponible */ } };
    return [
      { id: 'dynres', label: 'Resolución dinámica', desc: 'Baja y sube la resolución según los FPS', on: (v) => safe(() => { g().dynamicResolution = v; }) },
      { id: 'pixelratio', label: 'Limitar densidad de píxeles', desc: 'Evita renderizar a más de 1x en pantallas densas', on: (v) => safe(() => { g().maxPixelRatio = v ? 1 : 2; g().renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, v ? 1 : 2)); g().applyRenderResolution?.(); }) },
      { id: 'fpscap', label: 'Límite de 60 FPS', desc: 'Evita calentar el teléfono por encima de 60', on: (v) => safe(() => { g().fpsCap = v ? 60 : 0; }) },
      { id: 'aa', label: 'Antialiasing', desc: 'Suavizado de bordes en el render', on: (v) => safe(() => { if (g().renderer) { g().renderer.setPixelRatio(v ? Math.min(window.devicePixelRatio || 1, 2) : 1); } }) },
      { id: 'shadows', label: 'Sombras dinámicas', desc: 'Sombras en tiempo real del mundo', on: (v) => safe(() => { g().renderer.shadowMap.enabled = v; if (g().world?.moon) g().world.moon.castShadow = v; }) },
      { id: 'shadowres', label: 'Sombras en alta resolución', desc: 'Mapas de sombra de 2048 en vez de 512', on: (v) => safe(() => { const s = g().world?.moon?.shadow; if (s) { s.mapSize.set(v ? 2048 : 512, v ? 2048 : 512); if (s.map) { s.map.dispose(); s.map = null; } } }) },
      { id: 'staticShadow', label: 'Sombras estáticas', desc: 'Calcula la sombra una vez y no cada fotograma', on: (v) => safe(() => { g().renderer.shadowMap.autoUpdate = v ? false : true; }) },
      { id: 'reflections', label: 'Reflejos del suelo', desc: 'Reflejos en superficies mojadas', on: (v) => safe(() => { if (g().reflections) { g().reflections.setMode(v ? 'wet' : 'off'); g().reflections.setIntensity(v ? 1 : 0); } }) },
      { id: 'post', label: 'Post-procesado', desc: 'Viñeta, grano y desenfoque de pantalla', on: (v) => safe(() => { if (g().fx) g().fx.quality = v ? 1 : 0; }) },
      { id: 'bloom', label: 'Resplandor (bloom)', desc: 'Brillo alrededor de luces', on: (v) => safe(() => { if (g().fx) g().fx.bloom = v; }) },
      { id: 'motion', label: 'Desenfoque de movimiento', desc: 'Borroso al girar la cámara', on: (v) => safe(() => { if (g().fx) g().fx.motionBlur = v; }) },
      { id: 'vignette', label: 'Viñeta', desc: 'Oscurecimiento de las esquinas', on: (v) => safe(() => { if (g().fx) g().fx.vignette = v; }) },
      { id: 'grain', label: 'Grano de película', desc: 'Textura de ruido sobre la imagen', on: (v) => safe(() => { if (g().fx) g().fx.grain = v; }) },
      { id: 'rain', label: 'Lluvia', desc: 'Gotas y salpicaduras en pantalla', on: (v) => safe(() => { if (g().environment) g().environment.rain.visible = v; if (g().weatherFx) g().weatherFx.enabled = v; }) },
      { id: 'fog', label: 'Niebla volumétrica', desc: 'Niebla densa del ambiente', on: (v) => safe(() => { if (g().environment) g().environment.perfFogMul = v ? 1 : 0.3; }) },
      { id: 'particles', label: 'Partículas de ambiente', desc: 'Polvo, chispas y hojas flotando', on: (v) => safe(() => { if (g().fx) g().fx.particlesEnabled = v; }) },
      { id: 'decals', label: 'Marcas de sangre y impactos', desc: 'Manchas y agujeros persistentes', on: (v) => safe(() => { g().decalsEnabled = v; }) },
      { id: 'tracers', label: 'Trazadoras de balas', desc: 'Líneas de disparo', on: (v) => safe(() => { g().tracersEnabled = v; }) },
      { id: 'blood', label: 'Efectos de sangre', desc: 'Salpicaduras al impactar', on: (v) => safe(() => { g().bloodEnabled = v; }) },
      { id: 'lights', label: 'Luces dinámicas', desc: 'Farolas y linterna con sombra', on: (v) => safe(() => { g().maxDynamicLights = v ? 8 : 2; }) },
      { id: 'drawdist', label: 'Distancia de dibujado completa', desc: 'Si se apaga, recorta un 40% la vista', on: (v) => safe(() => { if (g().camera) { const base = g().graphics?.drawDistance || 120; g().camera.far = v ? base : base * 0.6; g().camera.updateProjectionMatrix(); } }) },
      { id: 'lod', label: 'Detalle lejano (LOD)', desc: 'Modelos detallados a distancia', on: (v) => safe(() => { g().lodBias = v ? 1 : 0.5; }) },
      { id: 'culling', label: 'Descarte fuera de cámara', desc: 'No dibuja lo que no ves', on: (v) => safe(() => { g().camera && (g().camera.layers.enableAll()); g().frustumCulling = v; }) },
      { id: 'zombiecull', label: 'Ocultar infectados lejanos', desc: 'Congela la IA y el modelo a más de 60 m', on: (v) => safe(() => { g().zombieCullDistance = v ? 60 : 999; }) },
      { id: 'aithrottle', label: 'IA a 20 Hz', desc: 'Actualiza la lógica de infectados menos veces', on: (v) => safe(() => { g().aiTickRate = v ? 20 : 60; }) },
      { id: 'physics', label: 'Física simplificada', desc: 'Menos subpasos de colisión', on: (v) => safe(() => { g().physicsSubsteps = v ? 1 : 2; }) },
      { id: 'audio', label: 'Voces de audio limitadas', desc: 'Máximo 24 sonidos simultáneos', on: (v) => safe(() => { g().maxAudioVoices = v ? 24 : 64; }) },
      { id: 'music', label: 'Música ambiental', desc: 'Banda sonora de fondo', on: (v) => safe(() => { if (g().audio) g().audio.setMusicVolume(v ? 1 : 0); }) },
      { id: 'uiblur', label: 'Desenfoque de interfaz', desc: 'Cristal esmerilado en paneles', on: (v) => safe(() => { document.body.classList.toggle('perf-no-blur', !v); }) },
      { id: 'uianim', label: 'Animaciones de interfaz', desc: 'Transiciones y rebotes de menús', on: (v) => safe(() => { document.body.classList.toggle('perf-no-anim', !v); }) },
      { id: 'texcache', label: 'Caché de texturas ligera', desc: 'Libera texturas no usadas', on: (v) => { if (!v) safe(() => { g().renderer?.renderLists?.dispose(); }); } },
      { id: 'gc', label: 'Limpieza de memoria', desc: 'Purga geometrías y materiales sueltos', on: (v) => { if (!v) safe(() => { g().renderer?.renderLists?.dispose(); g().world?.scene?.traverse?.((o) => { if (o.geometry && o.userData?.temp) o.geometry.dispose(); }); }); } },
      { id: 'bgpause', label: 'Pausa en segundo plano', desc: 'Detiene el render si sales de la app', on: (v) => safe(() => { g().pauseOnBlur = v; }) },
      { id: 'frustum', label: 'Cámara con recorte lejano', desc: 'Reduce el plano lejano al mínimo útil', on: (v) => safe(() => { if (g().camera) g().camera.far = v ? (g().graphics?.drawDistance || 120) : 500; g().camera.updateProjectionMatrix(); }) },
      { id: 'instancing', label: 'Instanciado de objetos', desc: 'Agrupa objetos repetidos en una llamada', on: (v) => safe(() => { g().useInstancing = v; }) },
      { id: 'batches', label: 'Lotes de dibujado', desc: 'Menos llamadas al GPU por fotograma', on: (v) => safe(() => { g().useBatching = v; }) },
      { id: 'power', label: 'GPU en modo alto rendimiento', desc: 'Prioriza la GPU dedicada del dispositivo', on: (v) => safe(() => { g().preferHighPerformance = v; }) },
      { id: 'dpr', label: 'Escalado suave de resolución', desc: 'Ajusta el render al 85% si hace falta', on: (v) => safe(() => { g().resolutionScale = v ? 100 : 85; g().applyRenderResolution?.(); }) }
    ];
  }

  run(id, on) {
    const d = this.defs.find((x) => x.id === id);
    if (!d) return;
    try { d.on(on); } catch (e) { /* sistema no disponible */ }
  }

  set(id, on) {
    this.state[id] = on;
    this.run(id, on);
    this.save();
    this.paint();
  }

  applyAll(onlyOff) {
    for (const d of this.defs) if (!this.state[d.id]) this.run(d.id, false);
    this.paint();
  }

  paint() {
    for (const d of this.defs) {
      const el = document.getElementById('pa-' + d.id);
      if (el) el.checked = !!this.state[d.id];
    }
    const off = Object.values(this.state).filter((v) => !v).length;
    const n = document.getElementById('pa-count');
    if (n) n.textContent = off ? `${off} de ${this.defs.length} ajustes avanzados desactivados` : `Todo activado (${this.defs.length} ajustes)`;
  }

  allOff() {
    let i = 0;
    const total = this.defs.length;
    const step = () => {
      if (i >= total) { this.save(); this.toast(`✓ ${total}/${total} ajustes avanzados desactivados`); return; }
      const d = this.defs[i];
      this.state[d.id] = false;
      this.run(d.id, false);
      i++;
      this.paint();
      setTimeout(step, 40);
    };
    step();
  }

  allOn() {
    for (const d of this.defs) { this.state[d.id] = true; this.run(d.id, true); }
    this.save();
    this.paint();
    this.toast('Ajustes avanzados restaurados');
  }

  injectUI() {
    const host = document.getElementById('perf-advanced-host');
    if (!host) return;
    const CATS = [
      { name: 'Resolución y escalado', icon: '🖥️', ids: ['dynres', 'pixelratio', 'fpscap', 'aa', 'dpr', 'drawdist', 'frustum'] },
      { name: 'Sombras', icon: '🌑', ids: ['shadows', 'shadowres', 'staticShadow'] },
      { name: 'Imagen y efectos', icon: '✨', ids: ['reflections', 'post', 'bloom', 'motion', 'vignette', 'grain', 'particles'] },
      { name: 'Clima y partículas', icon: '🌧️', ids: ['rain', 'fog', 'decals', 'tracers', 'blood'] },
      { name: 'Mundo y geometría', icon: '🏙️', ids: ['lights', 'lod', 'culling', 'zombiecull', 'instancing', 'batches'] },
      { name: 'Lógica y física', icon: '🧠', ids: ['aithrottle', 'physics', 'bgpause'] },
      { name: 'Audio e interfaz', icon: '🔊', ids: ['audio', 'music', 'uiblur', 'uianim'] },
      { name: 'Memoria y GPU', icon: '⚙️', ids: ['texcache', 'gc', 'power'] }
    ];
    const used = new Set();
    const groupsHtml = CATS.map((c) => {
      const items = c.ids.map((id) => {
        const d = this.defs.find((x) => x.id === id);
        if (!d) return '';
        used.add(id);
        return `<label class="setting">
          <div><strong>${d.label}</strong><small>${d.desc}</small></div>
          <input id="pa-${d.id}" type="checkbox" checked>
        </label>`;
      }).join('');
      const count = c.ids.filter((id) => this.defs.some((x) => x.id === id)).length;
      return `<details class="pa-group">
        <summary><span>${c.icon} ${c.name}</span><em>${count} ajustes</em></summary>
        <div class="pa-group-body">${items}</div>
      </details>`;
    }).join('');
    const leftovers = this.defs.filter((d) => !used.has(d.id));
    const extraHtml = leftovers.length ? `<details class="pa-group">
        <summary><span>🧩 Otros</span><em>${leftovers.length} ajustes</em></summary>
        <div class="pa-group-body">${leftovers.map((d) => `<label class="setting">
          <div><strong>${d.label}</strong><small>${d.desc}</small></div>
          <input id="pa-${d.id}" type="checkbox" checked>
        </label>`).join('')}</div>
      </details>` : '';

    host.innerHTML = `
      <div class="setting setting-static" style="flex-direction:column;align-items:stretch;gap:6px;">
        <div><strong>RENDIMIENTO AVANZADO (${this.defs.length} AJUSTES)</strong>
        <small id="pa-count">Todo activado</small></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="pa-all-off" class="pill">✖️ APAGAR TODO</button>
          <button type="button" id="pa-all-on" class="pill">✔️ RESTAURAR</button>
        </div>
      </div>
      ${groupsHtml}${extraHtml}`;

    for (const d of this.defs) {
      document.getElementById('pa-' + d.id)?.addEventListener('change', (e) => this.set(d.id, e.target.checked));
    }
    document.getElementById('pa-all-off')?.addEventListener('click', () => this.allOff());
    document.getElementById('pa-all-on')?.addEventListener('click', () => this.allOn());
  }
}
