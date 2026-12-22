import { VolumetricRtx } from './rtx-effects.js';

import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const MODES = {
  off: { label: 'Apagado', size: 0, mirror: 0, rough: 1, env: 0, always: false, bloom: false },
  wet: { label: 'Mojado (lluvia)', size: 512, mirror: 0, rough: 1, env: 1, always: false, bloom: false },
  all: { label: 'Todos los materiales', size: 512, mirror: 0.38, rough: 0.5, env: 0.85, always: true, bloom: false },
  rtx: { label: 'RTX-like', size: 1024, mirror: 0.62, rough: 0.34, env: 1.15, always: true, bloom: true }
};

const PUDDLE_SHADER = {
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uWet: { value: 0 },
    uRain: { value: 0 },
    uWaveSpeed: { value: 1.0 },
    uMirror: { value: 0 },
    uLightning: { value: 0 },
    uTint: { value: new THREE.Color('#0b1214') }
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform vec3 color;
    uniform vec3 uTint;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uWet;
    uniform float uRain;
    uniform float uWaveSpeed;
    uniform float uMirror;
    uniform float uLightning;
    varying vec4 vUv;
    varying vec3 vWorld;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0; float a = 0.5;
      for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
      return v;
    }
    vec2 rings(vec2 p) {
      vec2 cell = floor(p * 2.2);
      vec2 f = fract(p * 2.2) - 0.5;
      float h = hash(cell);
      float t = fract(uTime * (0.55 + h * 0.4) * uWaveSpeed + h * 7.0);
      float d = length(f - (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.5);
      float ring = smoothstep(0.035, 0.0, abs(d - t * 0.5)) * (1.0 - t);
      vec2 dir = normalize(f + 0.0001);
      return dir * ring;
    }
    void main() {
      float m = fbm(vWorld.xz * 0.045 + 11.0);
      float threshold = mix(0.78, 0.40, uWet);
      float mask = smoothstep(threshold, threshold + 0.07, m);
      float grain = fbm(vWorld.xz * 0.9);
      float sheet = uMirror * (0.72 + 0.28 * grain);
      mask = max(mask * clamp(uWet * 1.35, 0.0, 1.0), sheet);
      float wob = (fbm(vWorld.xz * 1.6 + uTime * 0.05) - 0.5) * 0.02 * (0.4 + uWet);
      vec2 rp = rings(vWorld.xz) * uRain;
      vec4 uv = vUv;
      uv.xy += (rp * 0.05 + vec2(wob)) * uv.w;
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;
      vec3 viewDir = normalize(cameraPosition - vWorld);
      float fres = pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 2.2);
      float strength = mix(0.35, 0.95, fres);
      vec3 col = mix(uTint, refl, strength);
      col += vec3(0.6) * length(rp) * 0.25;

      // Destello y ramificación de relámpago reflejado en el agua en tiempo real
      if (uLightning > 0.01) {
        float lBranch = smoothstep(0.06, 0.0, abs(sin(vWorld.x * 0.35 + sin(vWorld.z * 0.4) * 2.2)));
        vec3 boltColor = vec3(0.78, 0.92, 1.0) * (uLightning * 2.2 + lBranch * uLightning * 3.5);
        col += boltColor * (0.45 + fres * 0.55);
      }

      float alpha = mask * mix(0.72, 0.96, fres);
      gl_FragColor = vec4(col, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
};

export class ReflectionSystem {
  constructor(game) {
    this.game = game;
    this.mode = 'wet';
    this.wet = 0;
    this.reflector = null;
    this.composer = null;
    this.composerLoading = false;
    this._lastApplied = -1;
    this._matCache = new Map();
    this._rescan = 0;
    this._time = 0;
    this._buttons = null;
    this._slowTime = 0;
    this.intensities = { wet: 1, all: 1, rtx: 1 };
    this._lastNow = performance.now();
    try {
      const raw = localStorage.getItem('deadHorizon.reflectIntensities');
      if (raw) {
        const o = JSON.parse(raw);
        for (const k of Object.keys(this.intensities)) if (o[k] >= 0.2 && o[k] <= 1.6) this.intensities[k] = o[k];
      } else {
        const old = parseFloat(localStorage.getItem('deadHorizon.reflectIntensity'));
        if (old >= 0.2 && old <= 1.6) { this.intensities.all = old; this.intensities.rtx = old; }
      }
    } catch (error) { /* sin almacenamiento */ }
    try {
      const saved = localStorage.getItem('deadHorizon.reflectMode');
      if (saved && MODES[saved]) this.mode = saved;
    } catch (error) { /* sin almacenamiento */ }
    this.volumetric = new VolumetricRtx(this.game);
    this._initEnv();
    this._build();
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyR' && e.shiftKey && !e.repeat) this.cycle();
    });
    window.addEventListener('resize', () => this._resize());
  }

  get intensity() {
    return this.intensities[this.mode] ?? 1;
  }

  _initEnv() {
    const r = this.game.renderer;
    try {
      const pmrem = new THREE.PMREMGenerator(r);
      this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch (error) { this.envMap = null; }
    if (r.toneMapping === THREE.NoToneMapping) {
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.05;
    }
  }

  _size() {
    const base = MODES[this.mode].size;
    if (!base) return 0;
    return document.body.classList.contains('mobile') ? Math.min(base, 512) : base;
  }

  _build() {
    if (this.reflector) {
      this.game.scene.remove(this.reflector);
      if (this.reflector.dispose) this.reflector.dispose();
      this.reflector = null;
    }
    const size = this._size();
    if (!size) return;
    const geo = new THREE.PlaneGeometry(220, 220);
    const shader = {
      uniforms: THREE.UniformsUtils.clone(PUDDLE_SHADER.uniforms),
      vertexShader: PUDDLE_SHADER.vertexShader,
      fragmentShader: PUDDLE_SHADER.fragmentShader
    };
    const reflector = new Reflector(geo, { textureWidth: size, textureHeight: size, clipBias: 0.003, shader });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.y = 0.04;
    reflector.renderOrder = 2;
    reflector.material.transparent = true;
    reflector.material.depthWrite = false;
    reflector.visible = false;
    this.game.scene.add(reflector);
    this.reflector = reflector;
  }

  setMode(mode) {
    if (!MODES[mode] || mode === this.mode) return;
    this.mode = mode;
    try { localStorage.setItem('deadHorizon.reflectMode', mode); } catch (error) { /* sin almacenamiento */ }
    this._build();
    this._lastApplied = -1;
    this._rescan = 0;
    this._slowTime = 0;
    if (mode === 'rtx') { this._ensureComposer(); this.volumetric.enable(); } else { this.volumetric.disable(); }
    this._refreshButtons();
    const d3 = this.game.depth3;
    if (d3 && d3.showToast) d3.showToast('Reflejos: ' + MODES[mode].label, 2500);
  }

  setIntensity(v) {
    if (this.mode === 'off') return;
    this.intensities[this.mode] = Math.max(0.2, Math.min(1.6, v));
    try { localStorage.setItem('deadHorizon.reflectIntensities', JSON.stringify(this.intensities)); } catch (error) { /* sin almacenamiento */ }
    this._lastApplied = -1;
    this._rescan = 0;
    this._refreshButtons();
  }

  cycle() {
    const order = ['wet', 'all', 'rtx', 'off'];
    this.setMode(order[(order.indexOf(this.mode) + 1) % order.length]);
  }

  async _ensureComposer() {
    if (this.composer || this.composerLoading) return;
    this.composerLoading = true;
    try {
      const [ec, rp, bp, op] = await Promise.all([
        import('three/addons/postprocessing/EffectComposer.js'),
        import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/UnrealBloomPass.js'),
        import('three/addons/postprocessing/OutputPass.js')
      ]);
      const g = this.game;
      const size = new THREE.Vector2();
      g.renderer.getSize(size);
      const composer = new ec.EffectComposer(g.renderer);
      composer.setPixelRatio(g.renderer.getPixelRatio());
      composer.setSize(size.x, size.y);
      composer.addPass(new rp.RenderPass(g.scene, g.camera));
      this.bloom = new bp.UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.32, 0.55, 0.88);
      composer.addPass(this.bloom);
      composer.addPass(new op.OutputPass());
      this.composer = composer;
    } catch (error) {
      this.composer = null;
      const d3 = this.game.depth3;
      if (d3 && d3.showToast) d3.showToast('RTX-like: no se pudo cargar el posproceso. Se usa el modo Todos los materiales.', 4000);
      this.mode = 'all';
      this._build();
      this._refreshButtons();
    }
    this.composerLoading = false;
  }

  _resize() {
    if (!this.composer) return;
    const size = new THREE.Vector2();
    this.game.renderer.getSize(size);
    this.composer.setSize(size.x, size.y);
  }

  render() {
    if (this.mode !== 'rtx' || !this.composer) return false;
    this.composer.render();
    return true;
  }

  _attachButtons() {
    if (this._buttons) return;
    const tray = document.getElementById('tools-tray');
    if (!tray) return;
    const sep = document.createElement('div');
    sep.className = 'tray-sep';
    tray.appendChild(sep);
    const mk = (id, text, handler) => {
      const b = document.createElement('button');
      b.id = id;
      b.className = 'wide';
      b.textContent = text;
      b.addEventListener('click', handler);
      tray.appendChild(b);
      return b;
    };
    const all = mk('btn-reflect-all', '🪞 Reflejos en todo', () => this.setMode(this.mode === 'all' ? 'wet' : 'all'));
    const rtx = mk('btn-reflect-rtx', '✨ Modo RTX-like', () => this.setMode(this.mode === 'rtx' ? 'wet' : 'rtx'));
    const row = document.createElement('label');
    row.className = 'tray-slider';
    row.innerHTML = '<span><em id="reflect-int-mode"></em> <b id="reflect-int-val"></b></span><input id="reflect-int" type="range" min="20" max="160" step="5">';
    tray.appendChild(row);
    const slider = row.querySelector('input');
    slider.value = String(Math.round(this.intensity * 100));
    slider.addEventListener('input', () => this.setIntensity(parseInt(slider.value, 10) / 100));
    this._buttons = { all, rtx, slider, label: row.querySelector('#reflect-int-val'), modeLabel: row.querySelector('#reflect-int-mode') };
    this._refreshButtons();
  }

  _refreshButtons() {
    if (!this._buttons) return;
    this._buttons.all.classList.toggle('active', this.mode === 'all');
    this._buttons.rtx.classList.toggle('active', this.mode === 'rtx');
    this._buttons.all.textContent = '🪞 Reflejos en todo' + (this.mode === 'all' ? ': ON' : '');
    this._buttons.rtx.textContent = '✨ Modo RTX-like' + (this.mode === 'rtx' ? ': ON' : '');
    const off = this.mode === 'off';
    this._buttons.slider.disabled = off;
    this._buttons.slider.value = String(Math.round(this.intensity * 100));
    this._buttons.label.textContent = off ? '' : Math.round(this.intensity * 100) + '%';
    this._buttons.modeLabel.textContent = 'Intensidad · ' + MODES[this.mode].label;
  }

  _collectMaterials() {
    const set = new Set();
    this.game.scene.traverse((o) => {
      if (!o.isMesh || o === this.reflector) return;
      if (o.userData && o.userData.noReflect) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) if (m && m.isMeshStandardMaterial && !(m.userData && m.userData.noReflect)) set.add(m);
    });
    for (const m of set) {
      if (!this._matCache.has(m)) this._matCache.set(m, { rough: m.roughness, hadEnv: !!m.envMap, envInt: m.envMapIntensity });
    }
    return set;
  }

  _applyMaterials(wet) {
    const cfg = MODES[this.mode];
    const mats = this._collectMaterials();
    const on = this.mode !== 'off' && this.envMap;
    const strength = cfg.always ? 1 : wet;
    for (const m of mats) {
      const base = this._matCache.get(m);
      if (!base) continue;
      const hadEnv = !!m.envMap;
      if (on && strength > 0.02) {
        const k = this.intensity;
        const rough = cfg.always ? Math.min(1, Math.max(0.05, 1 - (1 - cfg.rough) * k)) : Math.max(0.05, 1 - wet * 0.62 * k);
        m.roughness = Math.max(0.06, base.rough * rough);
        if (!hadEnv) { m.envMap = this.envMap; m.needsUpdate = true; }
        m.envMapIntensity = strength * (cfg.always ? cfg.env * k : 1.15 * k);
      } else {
        m.roughness = base.rough;
        if (hadEnv && !base.hadEnv) { m.envMap = null; m.needsUpdate = true; }
        m.envMapIntensity = base.envInt;
      }
    }
  }

  update(dt) {
    this._time += dt;
    this._attachButtons();
    const cfg = MODES[this.mode];
    const env = this.game.environment;
    const rain = env && typeof env.rainAmount === 'number' ? env.rainAmount : 0;
    if (rain > 0.05) this.wet = Math.min(1, this.wet + dt * 0.05 * (0.4 + rain));
    else this.wet = Math.max(0, this.wet - dt * 0.008);
    this._rescan -= dt;
    const eff = cfg.always ? 1 : this.wet;
    if (Math.abs(eff - this._lastApplied) > 0.03 || this._rescan <= 0) {
      this._rescan = 8;
      this._lastApplied = eff;
      this._applyMaterials(this.wet);
    }
    if (this.bloom) {
      this.bloom.enabled = this.mode === 'rtx';
      this.bloom.strength = 0.32 * this.intensity;
    }
    this._guardFps();
    if (this.volumetric) {
      const sun = this.game.world?.moon;
      const env = this.game.environment;
      const isDay = env ? (env.time >= 5 && env.time < 20) : true;
      const sunPos = sun ? sun.position : new THREE.Vector3(-48, 70, 26);
      const sunCol = sun ? sun.color : new THREE.Color('#fff2d1');
      this.volumetric.update(dt, sunPos, isDay, sunCol, this.intensity);
    }
    const r = this.reflector;
    if (!r) return;
    const active = (cfg.always || this.wet > 0.04) && this.game.state !== 'paused';
    r.visible = active;
    if (!active) return;
    const p = this.game.player && this.game.player.position;
    if (p) {
      r.position.x = Math.round(p.x / 10) * 10;
      r.position.z = Math.round(p.z / 10) * 10;
    }
    const u = r.material.uniforms;
    u.uTime.value = this._time;
    u.uWet.value = cfg.always ? Math.max(this.wet, 0.8) : Math.min(1.2, this.wet * this.intensity);
    u.uRain.value = Math.min(1, rain * 1.4);
    u.uMirror.value = Math.min(0.95, cfg.mirror * this.intensity);
    const flash = this.game.environment ? (this.game.environment.lightningFlash || 0) : 0;
    if (u.uLightning) u.uLightning.value = flash;
    if (u.uWaveSpeed) u.uWaveSpeed.value = 1.0 + rain * 1.6;
  }

  _guardFps() {
    const now = performance.now();
    const frame = now - this._lastNow;
    this._lastNow = now;
    if (this.mode !== 'rtx' && this.mode !== 'all') { this._slowTime = 0; return; }
    if (this.game.state !== 'playing') return;
    this._slowTime = frame > 70 ? this._slowTime + frame / 1000 : Math.max(0, this._slowTime - 0.02);
    if (this._slowTime > 4) {
      const next = this.mode === 'rtx' ? 'all' : 'wet';
      const d3 = this.game.depth3;
      if (d3 && d3.showToast) d3.showToast('El equipo va lento: se baja a "' + MODES[next].label + '".', 3500);
      this.setMode(next);
    }
  }
}
