import * as THREE from 'three';
import { ReverbBus, WaterMuffle } from './reverb.js';

export class SpatialAudio {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.listener = null;
    this.ctx = null;
    this.buffers = {};
    this.ready = false;
    this._transientAudio = new Set();
    this._delayedAudioTimers = new Set();
  }

  init() {
    if (this.ready) {
      this.ctx.resume();
      return;
    }
    this.listener = new THREE.AudioListener();
    this.camera.add(this.listener);
    this.ctx = this.listener.context;
    this.ctx.resume();
    this.muffle = new WaterMuffle(this.ctx, this.ctx.destination);
    try { this.listener.gain.disconnect(); } catch (e) { /* ya desconectado */ }
    this.listener.gain.connect(this.muffle.input);
    this.reverb = new ReverbBus(this.ctx, this.listener.gain, this.muffle.input);
    this.buffers.growl = this.makeGrowl();
    this.buffers.pistol = this.makeShot(0.20, 900, 120);
    this.buffers.rifle = this.makeShot(0.15, 1450, 170);
    this.buffers.shotgun = this.makeShot(0.38, 620, 78);
    this.buffers.impact = this.makeNoise(0.09, 1800, 0.35);
    this.buffers.step = this.makeNoise(0.055, 240, 0.22);
    this.buffers.reload = this.makeNoise(0.06, 2200, 0.18);
    this.buffers.engine = this.makeEngine();
    this.buffers.hit_concrete = this.makeSurfaceHit('concrete');
    this.buffers.hit_metal = this.makeSurfaceHit('metal');
    this.buffers.hit_wood = this.makeSurfaceHit('wood');
    this.buffers.hit_ground = this.makeSurfaceHit('ground');
    this.buffers.ricochet = this.makeRicochet();
    this.buffers.pain = [this.makePain(0.5, 150), this.makePain(0.42, 185), this.makePain(0.6, 125)];
    this.ready = true;
  }

  makeNoise(duration, frequency, volume) {
    const length = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) * volume;
    }
    return buffer;
  }

  makeShot(duration, frequency, bodyFrequency) {
    const length = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = i / this.ctx.sampleRate;
      const env = Math.exp(-t * 28);
      const noise = (Math.random() * 2 - 1) * Math.exp(-t * 38);
      const body = Math.sin(2 * Math.PI * bodyFrequency * t) * Math.exp(-t * 16);
      data[i] = (noise * 0.8 + body * 0.55) * env;
    }
    return buffer;
  }

  makeEngine() {
    const duration = 2.0;
    const length = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = i / this.ctx.sampleRate;
      const base = Math.sin(2 * Math.PI * 44 * t) * 0.34;
      const harmonic = Math.sin(2 * Math.PI * 88 * t) * 0.18;
      const rasp = Math.sin(2 * Math.PI * 132 * t + Math.sin(t * 9) * 0.4) * 0.08;
      data[i] = (base + harmonic + rasp) * (0.86 + Math.sin(t * 17) * 0.08);
    }
    return buffer;
  }

  attachVehicleEngine(model) {
    if (!this.ready) return null;
    const sound = new THREE.PositionalAudio(this.listener);
    sound.setBuffer(this.buffers.engine);
    sound.setLoop(true);
    sound.setRefDistance(6);
    sound.setMaxDistance(70);
    sound.setRolloffFactor(1.6);
    sound.setVolume(0.001);
    model.add(sound);
    return sound;
  }

  startVehicleEngine(sound) {
    if (!sound) return;
    if (sound.userData?._engineStopTimer) {
      clearTimeout(sound.userData._engineStopTimer);
      sound.userData._engineStopTimer = null;
    }
    if (!sound.isPlaying) sound.play();
    sound.setVolume(0.2);
  }

  stopVehicleEngine(sound) {
    if (!sound) return;
    sound.setVolume(0.001);
    if (sound.userData?._engineStopTimer) clearTimeout(sound.userData._engineStopTimer);
    const stopTimer = setTimeout(() => {
      if (sound.userData) sound.userData._engineStopTimer = null;
      // No pausar si el vehículo volvió a arrancar durante el fundido.
      if (sound.isPlaying && sound.getVolume() <= 0.0011) sound.pause();
    }, 220);
    sound.userData = sound.userData || {};
    sound.userData._engineStopTimer = stopTimer;
  }

  detachVehicleEngine(sound) {
    if (!sound) return;
    if (sound.userData?._engineStopTimer) {
      clearTimeout(sound.userData._engineStopTimer);
      sound.userData._engineStopTimer = null;
    }
    try {
      if (sound.isPlaying) sound.stop();
      sound.disconnect();
    } catch (e) { /* audio ya detenido o desconectado */ }
    if (sound.parent) sound.parent.remove(sound);
  }

  updateVehicleEngine(sound, speed, throttle) {
    if (!sound || !this.ready) return;
    speed = Number.isFinite(speed) ? speed : 0;
    throttle = Number.isFinite(throttle) ? throttle : 0;
    if (sound.userData?._engineStopTimer) {
      clearTimeout(sound.userData._engineStopTimer);
      sound.userData._engineStopTimer = null;
    }
    if (!sound.isPlaying) sound.play();
    const rate = 0.65 + Math.min(1.5, Math.abs(speed) / 17);
    sound.setPlaybackRate(rate);
    sound.setVolume(0.07 + Math.min(0.2, Math.abs(speed) * 0.012) + (throttle > 0 ? 0.04 : 0));
  }

  makeGrowl() {
    const duration = 1.1;
    const length = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = i / this.ctx.sampleRate;
      const env = Math.sin(Math.PI * Math.min(1, t / duration)) * 0.6;
      const wobble = Math.sin(t * 17) * 0.18;
      const tone = Math.sin(2 * Math.PI * (62 + wobble * 30) * t);
      const rasp = (Math.random() * 2 - 1) * 0.22;
      data[i] = (tone * 0.55 + rasp) * env;
    }
    return buffer;
  }

  makeSurfaceHit(kind) {
    const rate = this.ctx.sampleRate;
    const dur = kind === 'metal' ? 0.5 : kind === 'concrete' ? 0.22 : kind === 'wood' ? 0.16 : 0.14;
    const length = Math.floor(rate * dur);
    const buffer = this.ctx.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    let lp = 0;
    const cfg = {
      concrete: { alpha: 0.55, thump: 95, ring: 0, noiseDecay: 38, thumpDecay: 30 },
      metal: { alpha: 0.85, thump: 140, ring: 1, noiseDecay: 60, thumpDecay: 40 },
      wood: { alpha: 0.28, thump: 165, ring: 0, noiseDecay: 45, thumpDecay: 26 },
      ground: { alpha: 0.12, thump: 70, ring: 0, noiseDecay: 30, thumpDecay: 22 }
    }[kind];
    for (let i = 0; i < length; i++) {
      const t = i / rate;
      lp += cfg.alpha * ((Math.random() * 2 - 1) - lp);
      let s = lp * Math.exp(-t * cfg.noiseDecay) * 0.9;
      s += Math.sin(2 * Math.PI * cfg.thump * t) * Math.exp(-t * cfg.thumpDecay) * 0.7;
      if (cfg.ring) {
        s += Math.sin(2 * Math.PI * 1830 * t) * Math.exp(-t * 9) * 0.28;
        s += Math.sin(2 * Math.PI * 2790 * t) * Math.exp(-t * 12) * 0.2;
        s += Math.sin(2 * Math.PI * 4150 * t) * Math.exp(-t * 16) * 0.12;
      }
      if (kind === 'concrete') s += (Math.random() * 2 - 1) * Math.exp(-t * 140) * 0.5;
      data[i] = Math.max(-1, Math.min(1, s));
    }
    return buffer;
  }

  makeRicochet() {
    const rate = this.ctx.sampleRate;
    const dur = 0.42;
    const length = Math.floor(rate * dur);
    const buffer = this.ctx.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < length; i++) {
      const t = i / rate;
      const f = 3200 * Math.pow(0.28, t / dur);
      phase += (2 * Math.PI * f) / rate;
      data[i] = (Math.sin(phase) * 0.55 + (Math.random() * 2 - 1) * 0.12) * Math.exp(-t * 7);
    }
    return buffer;
  }

  playSurfaceImpact(position, material = 'concrete', volume = 1) {
    if (!this.ready || !Number.isFinite(volume) || volume <= 0) return;
    const buffer = this.buffers['hit_' + material] || this.buffers.hit_concrete;
    this.playAt(position, buffer, 0.9 * volume, 4, 1.5, 0.92 + Math.random() * 0.16);
    if ((material === 'metal' || material === 'concrete') && Math.random() < (material === 'metal' ? 0.4 : 0.2)) {
      const timer = setTimeout(() => {
        this._delayedAudioTimers.delete(timer);
        if (this.ready) this.playAt(position, this.buffers.ricochet, 0.35 * volume, 5, 1.4, 0.85 + Math.random() * 0.3);
      }, 40);
      this._delayedAudioTimers.add(timer);
    }
  }

  makePain(duration, baseFreq) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const buffer = this.ctx.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < length; i++) {
      const t = i / rate;
      const p = t / duration;
      const env = Math.min(1, t / 0.03) * Math.pow(1 - p, 1.4);
      const freq = baseFreq * (1.5 - p * 0.75) * (1 + Math.sin(t * 38) * 0.06);
      phase += (2 * Math.PI * freq) / rate;
      const voiced = Math.sin(phase) * 0.5 + Math.sin(phase * 2) * 0.28 + Math.sin(phase * 3.01) * 0.14;
      const rasp = (Math.random() * 2 - 1) * 0.3 * (0.4 + p * 0.6);
      data[i] = (voiced + rasp) * env * 0.8;
    }
    return buffer;
  }

  playZombiePain(zombie, rate = 1) {
    if (!this.ready) return;
    const now = performance.now();
    if (zombie._painAt && now - zombie._painAt < 280) return;
    zombie._painAt = now;
    const list = this.buffers.pain;
    const buffer = list[Math.floor(Math.random() * list.length)];
    this.playAt(zombie.model.position.clone().setY(zombie.model.position.y + 1.4), buffer, 0.85, 5, 1.3, rate * (0.92 + Math.random() * 0.16));
  }

  attachZombie(model) {
    if (!this.ready) return;
    if (model.userData.spatialAudio) return;
    const sound = new THREE.PositionalAudio(this.listener);
    sound.setBuffer(this.buffers.growl);
    sound.setRefDistance(5);
    sound.setMaxDistance(48);
    sound.setRolloffFactor(1.45);
    sound.setVolume(0.72);
    const occFilter = this.ctx.createBiquadFilter();
    occFilter.type = 'lowpass';
    occFilter.frequency.value = 22000;
    sound.setFilter(occFilter);
    model.add(sound);
    model.userData.spatialAudio = sound;
    model.userData.occFilter = occFilter;
  }

  playZombieGrowl(zombie) {
    if (!this.ready) return;
    const sound = zombie.model.userData.spatialAudio;
    if (!sound || sound.isPlaying) return;
    const occ = this.getOcclusion(zombie.model.position);
    const filter = zombie.model.userData.occFilter;
    if (filter && Number.isFinite(occ?.cutoff)) filter.frequency.value = Math.max(20, occ.cutoff);
    const volume = Number.isFinite(occ?.vol) ? Math.max(0, Math.min(1, occ.vol)) : 1;
    sound.setVolume(0.72 * volume);
    sound.setPlaybackRate(0.78 + Math.random() * 0.42);
    sound.play();
  }

  detachZombie(model) {
    if (!model?.userData) return;
    const sound = model.userData.spatialAudio;
    const filter = model.userData.occFilter;
    if (sound) {
      try { if (sound.isPlaying) sound.stop(); } catch (e) { /* sonido ya detenido */ }
      try { sound.disconnect(); } catch (e) { /* sonido ya desconectado */ }
      try { if (sound.parent) sound.parent.remove(sound); } catch (e) { /* nodo ya retirado */ }
    }
    try { filter?.disconnect(); } catch (e) { /* filtro ya desconectado */ }
    delete model.userData.spatialAudio;
    delete model.userData.occFilter;
  }

  playGunshot(position, weaponId) {
    const buffer = this.buffers[weaponId] || this.buffers.pistol;
    this.playAt(position, buffer, 0.95, 8, 1.15);
  }

  playImpact(position) {
    this.playAt(position, this.buffers.impact, 0.7, 3, 1.7);
  }

  playFootstep(position) {
    this.playAt(position, this.buffers.step, 0.25, 1.2, 2.2);
  }

  setUnderwater(amount) {
    this.muffle?.set(amount);
  }

  getOcclusion(position) {
    if (!this.occlusionFn) return { cutoff: 22000, vol: 1, blocked: false };
    return this.occlusionFn(position);
  }

  _cleanupTransientAudio(entry) {
    if (!entry || entry.cleaned) return;
    entry.cleaned = true;
    if (entry.timer) clearTimeout(entry.timer);
    this._transientAudio.delete(entry);
    try {
      if (entry.sound.isPlaying) entry.sound.stop();
    } catch (e) { /* fuente ya detenida */ }
    try {
      if (entry.sound.parent) entry.sound.parent.remove(entry.sound);
    } catch (e) { /* nodo ya retirado */ }
    try { entry.sound.disconnect(); } catch (e) { /* nodo ya desconectado */ }
    try { entry.filter?.disconnect(); } catch (e) { /* filtro ya desconectado */ }
    try {
      if (entry.holder.parent) entry.holder.parent.remove(entry.holder);
    } catch (e) { /* contenedor ya retirado */ }
  }

  // Limpia únicamente sonidos temporales y rebotes pendientes; no toca sonidos compartidos.
  cleanupTransientAudio() {
    for (const timer of this._delayedAudioTimers) clearTimeout(timer);
    this._delayedAudioTimers.clear();
    for (const entry of [...this._transientAudio]) this._cleanupTransientAudio(entry);
  }

  playAt(position, buffer, volume, refDistance, rolloff, rate = 1) {
    if (!this.ready || !position ||
        !Number.isFinite(position.x) || !Number.isFinite(position.y) || !Number.isFinite(position.z) ||
        !buffer || !Number.isFinite(buffer.duration) || buffer.duration <= 0) return;

    const safeRate = Number.isFinite(rate) && rate > 0 ? Math.min(rate, 4) : 1;
    const safeVolume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0;
    const safeRefDistance = Number.isFinite(refDistance) && refDistance > 0 ? refDistance : 1;
    const safeRolloff = Number.isFinite(rolloff) && rolloff >= 0 ? rolloff : 1;
    const holder = new THREE.Object3D();
    holder.position.copy(position);
    const sound = new THREE.PositionalAudio(this.listener);
    let occFilter = null;
    const entry = { holder, sound, filter: null, timer: null, cleaned: false };

    try {
      sound.setBuffer(buffer);
      sound.setRefDistance(safeRefDistance);
      sound.setMaxDistance(80);
      sound.setRolloffFactor(safeRolloff);
      const occ = this.getOcclusion(position) || { blocked: false, vol: 1 };
      if (occ.blocked) {
        occFilter = this.ctx.createBiquadFilter();
        occFilter.type = 'lowpass';
        occFilter.frequency.value = Number.isFinite(occ.cutoff) ? Math.max(20, occ.cutoff) : 22000;
        sound.setFilter(occFilter);
        entry.filter = occFilter;
      }
      const occlusionVolume = Number.isFinite(occ.vol) ? Math.max(0, Math.min(1, occ.vol)) : 1;
      sound.setVolume(safeVolume * occlusionVolume);
      sound.setPlaybackRate(safeRate);
      holder.add(sound);
      this.scene.add(holder);
      this._transientAudio.add(entry);
      sound.play();

      const duration = Math.min(30000, Math.max(100, (buffer.duration / safeRate) * 1000 + 120));
      entry.timer = setTimeout(() => this._cleanupTransientAudio(entry), duration);
    } catch (error) {
      this._cleanupTransientAudio(entry);
    }
  }
}


// Protección contra coordenadas no finitas (NaN / Infinity) al chocar o volcar vehículos
if (typeof THREE !== 'undefined' && THREE.PositionalAudio) {
  const origUpdate = THREE.PositionalAudio.prototype.updateMatrixWorld;
  THREE.PositionalAudio.prototype.updateMatrixWorld = function (force) {
    try {
      const e = this.matrixWorld.elements;
      if (!Number.isFinite(e[12]) || !Number.isFinite(e[13]) || !Number.isFinite(e[14])) {
        e[12] = 0; e[13] = 0; e[14] = 0;
      }
      origUpdate.call(this, force);
    } catch (err) {
      // Ignorar excepción de audio panner con valor no finito
    }
  };
}
