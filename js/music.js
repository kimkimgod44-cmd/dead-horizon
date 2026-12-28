export class CombatMusic {
  constructor(audio) {
    this.audio = audio;
    this.ctx = null;
    this.gain = null;
    this.droneGain = null;
    this.padGain = null;
    this.intensity = 0.08;
    this.target = 0.08;
    this.started = false;
    this.stepTimer = 0;
    this.step = 0;
    this.stingTimer = 0;
    this.musicVolume = 0.48;
    this.threat = 0;
    this.threatTarget = 0;
    this.tensionGain = null;
    this.horde = false;
    this.hordeStepTimer = 0;
    this.hordeStep = 0;
  }

  setHorde(active) {
    this.horde = !!active;
    if (this.horde) {
      this.setIntensity(Math.max(0.85, this.target));
      this.hordeStepTimer = 0;
    }
  }

  start() {
    if (this.started) return;
    const ctx = this.audio.ctx;
    if (!ctx) return;
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = this.musicVolume;
    this.gain.connect(this.audio.master);

    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.14;
    this.droneGain.connect(this.gain);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 210;
    filter.Q.value = 2.2;
    filter.connect(this.droneGain);

    for (const [freq, detune, level] of [[55, 0, 0.09], [82.4, -7, 0.04], [36.7, 6, 0.05]]) {
      const osc = ctx.createOscillator();
      const levelGain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      levelGain.gain.value = level;
      osc.connect(levelGain).connect(filter);
      osc.start();
    }
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.065;
    lfoGain.gain.value = 55;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();

    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0;
    this.padGain.connect(this.gain);
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 720;
    padFilter.connect(this.padGain);
    for (const [freq, type] of [[110, 'triangle'], [164.8, 'sine'], [220, 'triangle']]) {
      const osc = ctx.createOscillator();
      const level = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 9;
      level.gain.value = 0.05;
      osc.connect(level).connect(padFilter);
      osc.start();
    }
    this.buildTensionLayer();
    this.started = true;
  }

  buildTensionLayer() {
    const ctx = this.ctx;
    this.tensionGain = ctx.createGain();
    this.tensionGain.gain.value = 0;
    this.tensionGain.connect(this.gain);
    this.tensionFilter = ctx.createBiquadFilter();
    this.tensionFilter.type = 'lowpass';
    this.tensionFilter.frequency.value = 500;
    this.tensionFilter.Q.value = 1.4;
    this.tensionFilter.connect(this.tensionGain);
    this.tensionOscs = [];
    for (const [freq, level] of [[146.8, 0.05], [207.7, 0.04], [311.1, 0.025]]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 14;
      g.gain.value = level;
      osc.connect(g).connect(this.tensionFilter);
      osc.start();
      this.tensionOscs.push({ osc, base: freq });
    }
    this.shimmerGain = ctx.createGain();
    this.shimmerGain.gain.value = 0;
    this.shimmerGain.connect(this.gain);
    const shimmer = ctx.createOscillator();
    shimmer.type = 'sine';
    shimmer.frequency.value = 1568;
    const tremolo = ctx.createGain();
    tremolo.gain.value = 0.5;
    this.tremoloLfo = ctx.createOscillator();
    this.tremoloLfo.frequency.value = 3;
    const tremDepth = ctx.createGain();
    tremDepth.gain.value = 0.5;
    this.tremoloLfo.connect(tremDepth).connect(tremolo.gain);
    shimmer.connect(tremolo).connect(this.shimmerGain);
    shimmer.start();
    this.tremoloLfo.start();
    this.beatTimer = 0;
  }

  setThreat(value) {
    this.threatTarget = Math.max(0, Math.min(1, value));
  }

  updateTension(dt, active) {
    if (!this.tensionGain) return;
    const rate = this.threatTarget > this.threat ? 1 - Math.pow(0.03, dt) : 1 - Math.pow(0.35, dt);
    this.threat += (this.threatTarget - this.threat) * rate;
    const th = active ? this.threat : 0;
    const now = this.ctx.currentTime;
    this.tensionGain.gain.setTargetAtTime(th * 0.55, now, 0.4);
    this.tensionFilter.frequency.setTargetAtTime(380 + th * 1900, now, 0.5);
    this.shimmerGain.gain.setTargetAtTime(Math.max(0, th - 0.25) * 0.05, now, 0.5);
    this.tremoloLfo.frequency.setTargetAtTime(2.5 + th * 9, now, 0.4);
    for (const t of this.tensionOscs) t.osc.frequency.setTargetAtTime(t.base * (1 + th * 0.12), now, 1.2);
    if (!active || th < 0.15) return;
    this.beatTimer -= dt;
    const interval = 1.25 - th * 0.8;
    if (this.beatTimer <= 0) {
      this.beatTimer = interval;
      this.heartThump(th);
    }
  }

  heartThump(th) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (const [offset, vol] of [[0, 0.2], [0.17, 0.13]]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(70, now + offset);
      osc.frequency.exponentialRampToValueAtTime(38, now + offset + 0.14);
      gain.gain.setValueAtTime(vol * th, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(gain).connect(this.gain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    }
  }

  setVolume(value) {
    this.musicVolume = Math.max(0, Math.min(1, value));
    if (this.gain) this.gain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.2);
  }

  setIntensity(value) {
    this.target = Math.max(0, Math.min(1, value));
  }

  update(dt, active = true) {
    if (!this.started) return;
    const smoothing = this.target > this.intensity ? 1 - Math.pow(0.04, dt) : 1 - Math.pow(0.3, dt);
    this.updateTension(dt, active);
    this.intensity += (this.target - this.intensity) * smoothing;
    this.padGain.gain.setTargetAtTime(Math.max(0, (this.intensity - 0.3) * 0.15), this.ctx.currentTime, 0.35);
    this.droneGain.gain.setTargetAtTime(0.11 + this.intensity * 0.08, this.ctx.currentTime, 0.5);

    this.stingTimer -= dt;
    if (active && this.intensity > 0.72 && this.stingTimer <= 0) {
      this.stingTimer = 3.6 + Math.random() * 2.5;
      this.stringStab();
    }

    if (!active || this.intensity < 0.42) return;
    this.stepTimer -= dt;
    const interval = 0.2 - this.intensity * 0.055;
    if (this.stepTimer <= 0) {
      this.stepTimer = interval;
      this.step++;
      if (this.step % 4 === 0) this.kick();
      if (this.step % 8 === 4) this.snare();
      if (this.intensity > 0.58) this.bassPulse();
      if (this.intensity > 0.8 && this.step % 8 === 6) this.tensionPing();
    }

    // CAPA DE MÚSICA DE HORDA: tambores de guerra acelerados mientras la horda está activa
    if (this.horde) {
      this.hordeStepTimer -= dt;
      if (this.hordeStepTimer <= 0) {
        this.hordeStepTimer = 0.15;
        this.hordeStep++;
        this.warDrum(this.hordeStep % 2 === 0 ? 1 : 0.6);
        if (this.hordeStep % 4 === 0) this.warDrum(0.9, true);
        if (this.hordeStep % 8 === 0) this.hordeBrass();
      }
    }
  }

  warDrum(level = 1, deep = false) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = deep ? 62 : 88;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(deep ? 30 : 40, now + 0.22);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.34 * level, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain).connect(this.gain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  hordeBrass() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (const freq of [82.4, 123.5, 164.8]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 10;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(300, now + 1.1);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      osc.connect(filter).connect(gain).connect(this.gain);
      osc.start(now);
      osc.stop(now + 1.25);
    }
  }

  kick() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    gain.gain.setValueAtTime(0.26 * this.intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(this.gain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  snare() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const duration = 0.16;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.value = 0.13 * this.intensity;
    src.connect(filter).connect(gain).connect(this.gain);
    src.start(now);
  }

  bassPulse() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const notes = [55, 55, 65.4, 49];
    osc.frequency.value = notes[this.step % notes.length];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 330;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.07 * this.intensity, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(filter).connect(gain).connect(this.gain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  tensionPing() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = this.step % 16 === 6 ? 880 : 740;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(gain).connect(this.gain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  stringStab() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (const freq of [110, 164.8, 233.1]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 8;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 1.2);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.022, now + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
      osc.connect(filter).connect(gain).connect(this.gain);
      osc.start(now);
      osc.stop(now + 1.4);
    }
  }

  combatSting() {
    if (!this.started) return;
    this.setIntensity(Math.max(0.75, this.target));
    this.stringStab();
  }
}
