import { ReverbBus, WaterMuffle } from './reverb.js';
export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.7;
    this.stepsVol = 0.85;
    this.zombiesVol = 0.9;
    this.sfxVol = 0.8;
    this.started = false;
  }

  init() {
    if (this.started) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx({ latencyHint: 'interactive' });
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.muffle = new WaterMuffle(this.ctx, this.ctx.destination);
    this.master.connect(this.muffle.input);
    this.reverb = new ReverbBus(this.ctx, this.master, this.muffle.input);
    this.started = true;
    this.startWind();
    this.startDarkAmbientMusic();
  }

  pauseForBackground() {
    if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => {});
  }

  resumeFromBackground() {
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }

  setMusicVolume(v) {
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(v * 0.35, this.ctx.currentTime, 0.1);
    }
  }

  setStepsVolume(v) {
    this.stepsVol = Math.max(0, Math.min(1, v));
  }

  setZombiesVolume(v) {
    this.zombiesVol = Math.max(0, Math.min(1, v));
  }

  startWind() {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.11;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    this.windFilter = filter;
    this.windGain = gain;
    this.startCrickets();
    this.startWaterAmbience();
    this.startRain();
  }

  // ------------------------------------------------------------ lluvia
  // Tres capas: manto de agua ("shhh"), gotas sueltas y retumbo grave en tormenta.
  startRain() {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;
    const loop = (buffer, type, freq, q) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f).connect(g).connect(this.master);
      src.start();
      return { f, g };
    };

    // 1) Manto: ruido estéreo (canales distintos para dar amplitud)
    const bed = ctx.createBuffer(2, sr * 3, sr);
    for (let c = 0; c < 2; c++) {
      const d = bed.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < d.length; i++) { lp += 0.6 * ((Math.random() * 2 - 1) - lp); d[i] = lp; }
    }
    this.rainBed = loop(bed, 'lowpass', 6500, 0.4);

    // 2) Gotas: impactos cortos y aleatorios sobre el suelo y los techos
    const drops = ctx.createBuffer(2, sr * 2, sr);
    for (let c = 0; c < 2; c++) {
      const d = drops.getChannelData(c);
      const n = 150;
      for (let k = 0; k < n; k++) {
        const start = Math.floor(Math.random() * (d.length - 400));
        const amp = 0.25 + Math.random() * 0.75;
        const len = 80 + Math.floor(Math.random() * 260);
        for (let i = 0; i < len; i++) d[start + i] += (Math.random() * 2 - 1) * amp * Math.exp(-5 * i / len);
      }
    }
    this.rainDrops = loop(drops, 'bandpass', 3400, 0.7);

    // 3) Retumbo grave de lluvia fuerte
    const rumble = ctx.createBuffer(1, sr * 3, sr);
    const rd = rumble.getChannelData(0);
    let b = 0;
    for (let i = 0; i < rd.length; i++) { b = (b + 0.03 * (Math.random() * 2 - 1)) / 1.03; rd[i] = b * 4; }
    this.rainRumble = loop(rumble, 'lowpass', 260, 0.5);
  }

  updateRain(now, rain, indoor, active) {
    if (!this.rainBed) return;
    const r = active ? Math.max(0, Math.min(1, rain)) : 0;
    const inside = Math.max(0, Math.min(1, indoor));
    const heavy = Math.max(0, r - 0.5) * 2;
    const muffle = 1 - inside * 0.62;
    this.rainBed.g.gain.setTargetAtTime(r * 0.1 * muffle, now, 0.9);
    this.rainBed.f.frequency.setTargetAtTime(6500 - inside * 5400, now, 0.4);
    this.rainDrops.g.gain.setTargetAtTime(r * (0.07 + heavy * 0.04) * (1 - inside * 0.8), now, 0.9);
    this.rainRumble.g.gain.setTargetAtTime(heavy * 0.14 * (1 - inside * 0.35), now, 1.2);
  }

  startCrickets() {
    const ctx = this.ctx;
    this.cricketGain = ctx.createGain();
    this.cricketGain.gain.value = 0;
    this.cricketGain.connect(this.master);
    [4300, 4750, 5200].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const am = ctx.createGain();
      am.gain.value = 0;
      const lfo = ctx.createOscillator();
      lfo.type = 'square';
      lfo.frequency.value = 11 + i * 2.3;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.5;
      const slow = ctx.createOscillator();
      slow.frequency.value = 0.17 + i * 0.05;
      const slowDepth = ctx.createGain();
      slowDepth.gain.value = 0.35;
      lfo.connect(lfoDepth).connect(am.gain);
      slow.connect(slowDepth).connect(am.gain);
      const bias = ctx.createConstantSource();
      bias.offset.value = 0.45;
      bias.connect(am.gain);
      osc.connect(am).connect(this.cricketGain);
      osc.start(); lfo.start(); slow.start(); bias.start();
    });
    this.ambTimer = 6;
    this.gustPhase = Math.random() * 10;
  }

  updateAmbience(dt, env = {}) {
    if (!this.ctx || !this.windGain) return;
    const now = this.ctx.currentTime;
    const wind = env.wind ?? 0.3;
    const night = env.night ?? 0;
    const rain = env.rain ?? 0;
    const active = env.active !== false;
    this.gustPhase += dt;
    const gust = env.gust ?? (0.5 + 0.5 * Math.sin(this.gustPhase * 0.31) * Math.sin(this.gustPhase * 0.113 + 1.3));
    const level = active ? 0.07 + Math.min(1, wind / 4.2) * 0.2 + gust * 0.06 * (0.4 + wind * 0.25) : 0.02;
    this.windGain.gain.setTargetAtTime(level * (1 + night * 0.15), now, 0.8);
    this.windFilter.frequency.setTargetAtTime(260 + wind * 170 + gust * 220, now, 0.6);
    const crickets = active ? night * (1 - Math.min(1, rain * 1.4)) * 0.035 : 0;
    this.cricketGain.gain.setTargetAtTime(crickets, now, 1.5);
    this.updateRain(now, rain, env.indoor ?? 0, active);

    this.ambTimer -= dt;
    if (this.ambTimer > 0 || !active) return;
    if (rain > 0.5) { this.ambTimer = 8; return; }
    if (night > 0.6) {
      this.ambTimer = 9 + Math.random() * 16;
      if (Math.random() < 0.6) this.owlHoot(); else this.distantHowl();
    } else if (night < 0.2) {
      this.ambTimer = 4 + Math.random() * 9;
      this.birdChirp();
    } else {
      this.ambTimer = 8;
    }
  }

  owlHoot() {
    const ctx = this.ctx;
    const base = 330 + Math.random() * 60;
    const pattern = Math.random() < 0.5 ? [0, 0.34, 0.85] : [0, 0.4];
    pattern.forEach((when, idx) => {
      const t = ctx.currentTime + when;
      const long = idx === pattern.length - 1;
      const dur = long ? 0.55 : 0.2;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * 1.12, t);
      osc.frequency.exponentialRampToValueAtTime(base * (long ? 0.86 : 0.98), t + dur);
      f.type = 'lowpass';
      f.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      osc.connect(f).connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    });
  }

  distantHowl() {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    const vib = ctx.createOscillator();
    const vibDepth = ctx.createGain();
    osc.type = 'sawtooth';
    const start = 260 + Math.random() * 60;
    osc.frequency.setValueAtTime(start, t);
    osc.frequency.linearRampToValueAtTime(start * 1.7, t + 1.2);
    osc.frequency.linearRampToValueAtTime(start * 1.3, t + 2.6);
    vib.frequency.value = 5.5;
    vibDepth.gain.value = 9;
    vib.connect(vibDepth).connect(osc.frequency);
    f.type = 'lowpass';
    f.frequency.value = 650;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.028, t + 0.9);
    g.gain.linearRampToValueAtTime(0.02, t + 1.9);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 2.8);
    osc.connect(f).connect(g).connect(this.master);
    osc.start(t); vib.start(t);
    osc.stop(t + 2.9); vib.stop(t + 2.9);
  }

  birdChirp() {
    const ctx = this.ctx;
    const notes = 2 + Math.floor(Math.random() * 3);
    const base = 2600 + Math.random() * 1400;
    for (let i = 0; i < notes; i++) {
      const t = ctx.currentTime + i * 0.13;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.3), t + 0.07);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.014, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0003, t + 0.09);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  noiseBurst(duration = 0.2, frequency = 900, q = 0.7, volume = 0.25) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (!this._noiseBuffer || this._noiseBuffer.sampleRate !== ctx.sampleRate) {
      this._noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this._noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0003, t + Math.max(0.03, duration));
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + Math.max(0.03, duration) + 0.02);
  }

  meleeSwing(heavy = false) {
    this.noiseBurst(heavy ? 0.22 : 0.12, heavy ? 420 : 760, 0.9, heavy ? 0.28 : 0.16);
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 95 : 170, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 38 : 70, this.ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(heavy ? 0.16 : 0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);
    osc.connect(gain).connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.21);
  }

  meleeHit(heavy = false) {
    this.noiseBurst(0.16, heavy ? 260 : 420, 0.7, heavy ? 0.44 : 0.3);
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 72 : 110, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(28, this.ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(heavy ? 0.34 : 0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.24);
    osc.connect(gain).connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.25);
  }

  shot() {
    this.noiseBurst(0.13, 1100, 0.6, 0.55);
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(130, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(42, this.ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.14);
    osc.connect(gain).connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  reload() {
    this.noiseBurst(0.06, 2400, 1.2, 0.16);
    setTimeout(() => this.noiseBurst(0.05, 1500, 1, 0.14), 180);
  }

  reloadStage(stage, weaponId = 'pistol') {
    if (!this.ctx) this.init?.();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const shotgun = weaponId === 'shotgun';
    const rifle = weaponId === 'rifle';
    const thud = (freq, vol, dur, when = 0) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + when);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, t + when + dur);
      g.gain.setValueAtTime(vol, t + when);
      g.gain.exponentialRampToValueAtTime(0.001, t + when + dur);
      osc.connect(g).connect(this.master);
      osc.start(t + when);
      osc.stop(t + when + dur + 0.02);
    };
    const click = (freq, vol, when = 0) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t + when);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.4, t + when + 0.035);
      g.gain.setValueAtTime(vol, t + when);
      g.gain.exponentialRampToValueAtTime(0.001, t + when + 0.04);
      osc.connect(g).connect(this.master);
      osc.start(t + when);
      osc.stop(t + when + 0.05);
    };
    const later = (ms, fn) => setTimeout(fn, ms);
    const slide = (from, to, dur, vol) => {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 3;
      f.frequency.setValueAtTime(from, t);
      f.frequency.exponentialRampToValueAtTime(to, t + dur);
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(f).connect(g).connect(this.master);
      src.start(t);
    };

    if (stage === 'out') {
      if (shotgun) { click(1700, 0.07); this.noiseBurst(0.05, 1200, 1.4, 0.08); return; }
      click(1900, 0.09);
      slide(1400, 600, 0.14, 0.18);
      later(110, () => thud(110, 0.05, 0.09));
    } else if (stage === 'in') {
      if (shotgun) {
        thud(210, 0.09, 0.07);
        click(2400, 0.06, 0.02);
        later(170, () => { thud(190, 0.09, 0.07); this.noiseBurst(0.03, 2600, 2, 0.08); });
        return;
      }
      thud(rifle ? 120 : 150, 0.2, 0.12);
      click(2600, 0.1, 0.01);
      this.noiseBurst(0.04, 1800, 2, 0.12);
    } else if (stage === 'slap') {
      if (shotgun) return;
      this.noiseBurst(0.05, 700, 0.9, 0.2);
      thud(180, 0.08, 0.08);
    } else if (stage === 'rack') {
      if (shotgun) {
        slide(900, 500, 0.1, 0.2);
        click(1200, 0.12, 0.09);
        later(210, () => { slide(500, 1100, 0.1, 0.2); click(1500, 0.12, 0.09); });
      } else if (rifle) {
        slide(1000, 400, 0.12, 0.22);
        later(120, () => { click(2100, 0.14); thud(90, 0.1, 0.1); });
      } else {
        slide(1500, 700, 0.09, 0.2);
        later(95, () => { click(2300, 0.13); this.noiseBurst(0.03, 3000, 2, 0.1); });
      }
    } else if (stage === 'done') {
      click(1300, 0.04);
    }
  }

  detectAlert(distance = 20, pan = 0, type = 'walker', occ = null) {
    if (!this.ctx) return;
    const now = performance.now();
    if (this._lastDetect && now - this._lastDetect < 1400) return;
    this._lastDetect = now;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const near = Math.max(0.25, 1 - distance / 48);
    const vol = (0.07 + near * 0.16) * (occ ? occ.vol : 1);
    const screamer = type === 'screamer';
    const runner = type === 'runner';
    const brute = type === 'brute';
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) panner.pan.value = Math.max(-1, Math.min(1, pan));
    const out = ctx.createGain();
    out.gain.value = 1;
    let tail = out;
    if (occ && occ.blocked) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = occ.cutoff;
      out.connect(lp);
      tail = lp;
    }
    if (panner) tail.connect(panner).connect(this.master);
    else tail.connect(this.master);

    const base = brute ? 90 : screamer ? 520 : runner ? 330 : 210;
    const dur = screamer ? 0.9 : brute ? 0.7 : 0.55;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(base * 0.7, t);
    osc.frequency.exponentialRampToValueAtTime(base * (screamer ? 2.4 : 1.7), t + dur * 0.35);
    osc.frequency.exponentialRampToValueAtTime(base * 1.1, t + dur);
    osc2.frequency.setValueAtTime(base * 0.52, t);
    osc2.frequency.exponentialRampToValueAtTime(base * 1.2, t + dur * 0.4);
    osc2.frequency.exponentialRampToValueAtTime(base * 0.8, t + dur);
    osc2.detune.value = 18;
    f.type = 'bandpass';
    f.Q.value = 2.2;
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(screamer ? 3200 : 1900, t + dur * 0.4);
    f.frequency.exponentialRampToValueAtTime(700, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * 0.55, t + 0.05);
    g.gain.linearRampToValueAtTime(vol * 0.4, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(f);
    osc2.connect(f);
    f.connect(g).connect(out);
    osc.start(t); osc2.start(t);
    osc.stop(t + dur + 0.05); osc2.stop(t + dur + 0.05);

    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const nf = ctx.createBiquadFilter();
    nf.type = 'highpass';
    nf.frequency.value = 1800;
    const ng = ctx.createGain();
    ng.gain.value = vol * 0.5;
    src.connect(nf).connect(ng).connect(out);
    src.start(t);

    if (near > 0.5) {
      const stab = ctx.createOscillator();
      const sg = ctx.createGain();
      stab.type = 'sine';
      stab.frequency.setValueAtTime(1244, t);
      stab.frequency.exponentialRampToValueAtTime(1175, t + 0.4);
      sg.gain.setValueAtTime(0.0001, t);
      sg.gain.linearRampToValueAtTime(0.06 * near, t + 0.01);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      stab.connect(sg).connect(this.master);
      stab.start(t);
      stab.stop(t + 0.5);
    }
  }

  growl() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58 + Math.random() * 24, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(38, ctx.currentTime + 0.6);
    filter.type = 'lowpass';
    filter.frequency.value = 280;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.7);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + 0.72);
  }


  // ------------------------------------------------------------ BANDA SONORA / MÚSICA AMBIENTAL
  // Sintetizador procedural cinemático postapocalíptico: drones oscuros, acordes menores y arpegios
  startDarkAmbientMusic() {
    if (this._musicStarted || !this.ctx) return;
    this._musicStarted = true;
    const ctx = this.ctx;

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.22; // Nivel ambiental perfecto para no tapar efectos
    this.musicGain.connect(this.master);

    // 1. Dron grave continuo (Bass Drone en C menor / D menor con filtro cálido)
    const baseFreqs = [65.41, 77.78, 87.31, 98.00]; // C2, D#2, F2, G2
    this._droneOscs = [];
    baseFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = f;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 140 + idx * 30;

      // LFO sutil para respiración del dron
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.08 + idx * 0.03;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 40;
      lfo.connect(lfoG).connect(filter.frequency);

      const g = ctx.createGain();
      g.gain.value = 0.12 / (idx + 1);

      osc.connect(filter).connect(g).connect(this.musicGain);
      osc.start();
      lfo.start();
      this._droneOscs.push({ osc, filter, baseF: f });
    });

    // 2. Progresión procedural de notas melancólicas y acordes suspendidos
    const scale = [130.81, 155.56, 174.61, 196.00, 233.08, 261.63, 311.13, 349.23, 392.00]; // C3 menor pentatónica / blues
    this._nextNoteTime = ctx.currentTime + 1.0;

    const playAmbientNote = () => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const freq = scale[Math.floor(Math.random() * scale.length)];
      const dur = 4.5 + Math.random() * 3.5;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      // Leve vibrato
      osc.frequency.exponentialRampToValueAtTime(freq * (1 + (Math.random() - 0.5) * 0.008), t + dur);

      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.Q.value = 2.4;
      filt.frequency.value = freq * 1.5;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.065, t + dur * 0.35); // Ataque suave
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur); // Fade out lento

      osc.connect(filt).connect(gain).connect(this.musicGain);
      osc.start(t);
      osc.stop(t + dur);

      // Reverb si está disponible
      if (this.reverb && this.reverb.input) {
        gain.connect(this.reverb.input);
      }

      // Programar siguiente frase musical
      const nextDelay = 3.0 + Math.random() * 4.5;
      setTimeout(playAmbientNote, nextDelay * 1000);
    };

    playAmbientNote();
  }

  step() {
    this.noiseBurst(0.045, 230, 1.5, 0.06);
  }

  jumpTakeoff(surface = 'dirt') {
    if (!this.ctx) return;
    // Impulso de salto: golpe de suela contra la superficie con aire
    this.stepSurface(surface, { sprint: true, soft: false });
    this.noiseBurst(0.09, 320, 1.8, 0.14);
  }


  stepSurface(surface = 'dirt', opts = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const sprint = opts.sprint ? 1.35 : 1;
    const wet = opts.wet || 0;
    this._foot = !this._foot;
    const pan = this._foot ? 0.18 : -0.18;
    const rnd = 0.88 + Math.random() * 0.24;
    const out = ctx.createGain();
    out.gain.value = sprint * (opts.soft ? 0.45 : 1) * (opts.land ? 1.5 : 1) * (this.stepsVol ?? 1);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      out.connect(p).connect(this.master);
    } else out.connect(this.master);

    const noise = (dur, type, freq, q, vol, delay = 0, sweepTo = null) => {
      const len = Math.max(8, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.Q.value = q;
      f.frequency.setValueAtTime(freq * rnd, t + delay);
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo * rnd, t + delay + dur);
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(f).connect(g).connect(out);
      src.start(t + delay);
    };
    const thump = (freq, vol, dur, delay = 0) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * rnd, t + delay);
      osc.frequency.exponentialRampToValueAtTime(freq * rnd * 0.5, t + delay + dur);
      g.gain.setValueAtTime(vol, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
      osc.connect(g).connect(out);
      osc.start(t + delay);
      osc.stop(t + delay + dur + 0.02);
    };

    switch (surface) {
      case 'asphalt':
        noise(0.04, 'bandpass', 1500, 1.4, 0.2);
        thump(120, 0.09, 0.07);
        break;
      case 'concrete':
        noise(0.05, 'bandpass', 1000, 1.1, 0.22);
        thump(105, 0.12, 0.09);
        noise(0.03, 'highpass', 3200, 0.7, 0.05, 0.01);
        break;
      case 'gravel':
        for (let i = 0; i < 6; i++) noise(0.025, 'bandpass', 2600 + Math.random() * 2200, 2.2, 0.1, i * 0.016 + Math.random() * 0.01);
        thump(85, 0.07, 0.08);
        break;
      case 'grass':
        noise(0.14, 'lowpass', 1100, 0.6, 0.12, 0, 380);
        noise(0.06, 'bandpass', 3400, 1.2, 0.035, 0.02);
        thump(75, 0.05, 0.09);
        break;
      case 'wood':
        thump(190, 0.14, 0.1);
        noise(0.05, 'bandpass', 650, 1.6, 0.14);
        thump(95, 0.06, 0.12, 0.02);
        break;
      case 'tile':
        noise(0.03, 'bandpass', 2400, 1.8, 0.2);
        thump(140, 0.1, 0.07);
        noise(0.05, 'highpass', 4200, 0.9, 0.05, 0.012);
        thump(1250, 0.02, 0.16, 0.01);
        break;
      case 'mud':
        noise(0.16, 'lowpass', 420, 0.7, 0.2, 0, 200);
        thump(60, 0.12, 0.12);
        noise(0.07, 'bandpass', 900, 1.4, 0.08, 0.05, 500);
        break;
      case 'metal':
        noise(0.04, 'bandpass', 2000, 2, 0.16);
        thump(160, 0.09, 0.08);
        thump(980, 0.035, 0.18);
        break;
      default:
        noise(0.09, 'lowpass', 520, 0.8, 0.17);
        thump(70, 0.1, 0.1);
        noise(0.03, 'bandpass', 1700, 1.2, 0.04, 0.01);
    }
    if (opts.land) {
      thump(58, 0.2, 0.16);
      noise(0.1, 'lowpass', 700, 0.8, 0.12, 0.01, 260);
    }
    if (wet > 0.3 && surface !== 'wood') {
      noise(0.12 + wet * 0.08, 'bandpass', 2100, 1.1, 0.07 + wet * 0.1, 0.01, 750);
      if (wet > 0.65) thump(300, 0.03 + wet * 0.03, 0.12, 0.03);
    }
  }

  startWaterAmbience() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp += 0.35 * ((Math.random() * 2 - 1) - lp);
      d[i] = lp;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    this.waterFilter = ctx.createBiquadFilter();
    this.waterFilter.type = 'bandpass';
    this.waterFilter.frequency.value = 900;
    this.waterFilter.Q.value = 0.6;
    this.waterAmbGain = ctx.createGain();
    this.waterAmbGain.gain.value = 0;
    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.frequency.value = 0.37;
    lfoDepth.gain.value = 260;
    lfo.connect(lfoDepth).connect(this.waterFilter.frequency);
    lfo.start();
    src.connect(this.waterFilter).connect(this.waterAmbGain).connect(this.master);
    src.start();
  }

  setWaterProximity(prox, flow = 0, submerged = 0) {
    if (!this.waterAmbGain) return;
    const now = this.ctx.currentTime;
    const level = prox * (0.025 + Math.min(1, flow / 1.6) * 0.05) * (1 - submerged * 0.4);
    this.waterAmbGain.gain.setTargetAtTime(level, now, 0.5);
    this.waterFilter.frequency.setTargetAtTime(700 + Math.min(1, flow / 1.6) * 900, now, 0.6);
  }

  setUnderwater(amount) {
    this.muffle?.set(amount);
  }

  splash(big = true) {
    if (!this.ctx) this.init?.();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this.noiseBurst(big ? 0.45 : 0.25, big ? 900 : 1500, 0.6, big ? 0.3 : 0.16);
    setTimeout(() => this.noiseBurst(0.2, 2600, 0.8, 0.08), 70);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(big ? 220 : 340, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.25);
    g.gain.setValueAtTime(big ? 0.18 : 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  bubbles() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + i * (0.06 + Math.random() * 0.1);
      const f0 = 380 + Math.random() * 500;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * 2.1, t + 0.07);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.09);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  waterStep(sprint = false) {
    if (!this.ctx) return;
    this.noiseBurst(0.22, 700, 0.7, sprint ? 0.2 : 0.14);
    setTimeout(() => this.noiseBurst(0.12, 1900, 1, 0.05), 40);
    if (Math.random() < 0.5) setTimeout(() => this.bubbles(), 90);
  }

  emptyClick() {
    this.noiseBurst(0.035, 2100, 2.2, 0.14);
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 150;
    gain.gain.setValueAtTime(0.07, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.055);
    osc.connect(gain).connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.06);
  }

  turretAlarm(volume = 1, detune = 0) {
    if (!this.ctx) this.init?.();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.05 * volume + 0.0001, t + 0.03);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    out.connect(this.master);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const base = 640 + detune;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.linearRampToValueAtTime(base * 1.34, t + 0.14);
    osc.frequency.linearRampToValueAtTime(base, t + 0.28);
    osc.frequency.linearRampToValueAtTime(base * 1.34, t + 0.42);
    osc.frequency.linearRampToValueAtTime(base, t + 0.56);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 2.2;
    osc.connect(filter).connect(out);
    osc.start(t);
    osc.stop(t + 0.64);
  }

  // Cuenta regresiva: pitido corto; el último (final) es más largo y agudo
  countdownBeep(final = false) {
    if (!this.ctx) this.init?.();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dur = final ? 0.5 : 0.13;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(final ? 1480 : 990, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(final ? 0.22 : 0.16, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  flashlightClick(on = true) {
    if (!this.ctx) this.init?.();
    this.noiseBurst(0.03, on ? 3200 : 2200, 2.5, 0.16);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const click = (start, f0, f1, vol, dur) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f0, t + start);
      osc.frequency.exponentialRampToValueAtTime(f1, t + start + dur);
      gain.gain.setValueAtTime(vol, t + start);
      gain.gain.exponentialRampToValueAtTime(0.001, t + start + dur);
      osc.connect(gain).connect(this.master);
      osc.start(t + start);
      osc.stop(t + start + dur + 0.01);
    };
    if (on) {
      click(0, 1100, 420, 0.08, 0.04);
      click(0.05, 1500, 600, 0.06, 0.035);
      const hum = this.ctx.createOscillator();
      const hg = this.ctx.createGain();
      hum.type = 'sine';
      hum.frequency.setValueAtTime(95, t + 0.06);
      hum.frequency.exponentialRampToValueAtTime(60, t + 0.28);
      hg.gain.setValueAtTime(0.0001, t + 0.06);
      hg.gain.linearRampToValueAtTime(0.045, t + 0.09);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      hum.connect(hg).connect(this.master);
      hum.start(t + 0.06);
      hum.stop(t + 0.32);
    } else {
      click(0, 800, 300, 0.07, 0.045);
    }
  }

  weaponSwitch() {
    this.noiseBurst(0.06, 1600, 1.3, 0.1);
    setTimeout(() => this.noiseBurst(0.045, 2900, 1.5, 0.08), 70);
  }

  playerHurt() {
    this.noiseBurst(0.16, 180, 0.8, 0.3);
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(78, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(33, this.ctx.currentTime + 0.22);
    gain.gain.setValueAtTime(0.22, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.26);
    osc.connect(gain).connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.27);
  }

  heartbeat(intense = false) {
    if (!this.ctx) return;
    const thump = (delay) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(intense ? 56 : 48, this.ctx.currentTime + delay);
      osc.frequency.exponentialRampToValueAtTime(28, this.ctx.currentTime + delay + 0.16);
      gain.gain.setValueAtTime(0.0001, this.ctx.currentTime + delay);
      gain.gain.linearRampToValueAtTime(intense ? 0.3 : 0.2, this.ctx.currentTime + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + 0.2);
      osc.connect(gain).connect(this.master);
      osc.start(this.ctx.currentTime + delay);
      osc.stop(this.ctx.currentTime + delay + 0.21);
    };
    thump(0);
    thump(0.18);
  }

  zombieImpact(headshot = false, dismembered = false) {
    this.noiseBurst(headshot ? 0.11 : 0.08, headshot ? 1250 : 650, 0.7, headshot ? 0.34 : 0.22);
    if (dismembered) {
      setTimeout(() => this.noiseBurst(0.22, 380, 0.5, 0.25), 25);
    }
  }

  
  
  playSuccessChime() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Campana armónica ascendente satisfactoria (C5, E5, G5, C6)
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 3, now + idx * 0.07);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.07);
      gain.gain.linearRampToValueAtTime(0.18 / (idx + 1), now + idx * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.95);

      osc.connect(filter).connect(gain).connect(this.master);
      if (this.reverb && this.reverb.input) gain.connect(this.reverb.input);

      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 1.0);
    });
  }

  zombieNotice() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(190, ctx.currentTime + 0.18);
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.12 * (this.zombiesVol ?? 1), ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.28);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  }

  zombieBite() {
    if (!this.ctx) return;
    // Zarpazo / desgarre visceral
    this.noiseBurst(0.14, 580, 1.4, 0.22 * (this.zombiesVol ?? 1));
    this.noiseBurst(0.08, 1200, 2.0, 0.18);
  }

  zombieDeath() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Gemido final descendente + desgarre
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120 + Math.random() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.7);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.7);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16 * (this.zombiesVol ?? 1), now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.75);
    this.noiseBurst(0.18, 320, 1.8, 0.12 * (this.zombiesVol ?? 1));
  }

  thunder() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Retumbo grave y largo
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(48, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 1.8);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 1.8);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 2.05);
    // Crujido inicial
    this.noiseBurst(0.5, 900, 1.4, 0.22);
  }

  hordeRoar() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Rugido lejano de una masa de infectados
    for (const base of [58, 74, 92]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.linearRampToValueAtTime(base * 0.7, now + 2.4);
      osc.detune.value = (Math.random() - 0.5) * 14;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360, now);
      filter.frequency.linearRampToValueAtTime(150, now + 2.4);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.08 * (this.zombiesVol ?? 1), now + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
      osc.connect(filter).connect(gain).connect(this.master);
      osc.start(now);
      osc.stop(now + 2.6);
    }
  }

  zombieSpit() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    // Silbido de ácido a presión
    this.noiseBurst(0.24, 1800, 2.2, 0.18);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.22);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
    osc.connect(gain).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  }

  zombieGrowlType(type = 'walker') {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    let baseF = 60;
    let endF = 40;
    let dur = 0.65;
    let vol = 0.11;
    if (type === 'runner') {
      baseF = 120 + Math.random() * 30;
      endF = 85;
      dur = 0.45;
      vol = 0.13;
      filter.frequency.value = 480;
    } else if (type === 'brute') {
      baseF = 42 + Math.random() * 10;
      endF = 28;
      dur = 0.95;
      vol = 0.18;
      filter.frequency.value = 210;
    } else {
      baseF = 68 + Math.random() * 20;
      endF = 44;
      filter.frequency.value = 320;
    }
    osc.frequency.setValueAtTime(baseF, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(endF, ctx.currentTime + dur * 0.85);
    filter.type = 'lowpass';
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(vol * (this.zombiesVol ?? 1), ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  zombieDeath() {
    this.noiseBurst(0.5, 240, 0.55, 0.2);
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    osc.frequency.setValueAtTime(82, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(27, this.ctx.currentTime + 0.55);
    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.6);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.62);
  }

  hordeHorn() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    for (const [frequency, detune] of [[62, 0], [93, 7], [124, -5]]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(frequency * 0.82, ctx.currentTime + 2.1);
      osc.detune.value = detune;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, ctx.currentTime);
      filter.frequency.linearRampToValueAtTime(180, ctx.currentTime + 2.1);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.045, ctx.currentTime + 1.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.2);
      osc.connect(filter).connect(gain).connect(this.master);
      osc.start();
      osc.stop(ctx.currentTime + 2.25);
    }
    this.noiseBurst(1.8, 120, 0.6, 0.12);
  }

  buildComplete() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const [i, freq] of [196, 294, 392].entries()) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + i * 0.09);
      gain.gain.linearRampToValueAtTime(0.08, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.42);
      osc.connect(gain).connect(this.master);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.45);
    }
    this.noiseBurst(0.24, 520, 0.8, 0.16);
  }

  uiClick() {
    this.noiseBurst(0.025, 2800, 2.4, 0.055);
  }

  uiConfirm() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [330, 494].forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + index * 0.09);
      gain.gain.linearRampToValueAtTime(0.07, now + index * 0.09 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.09 + 0.35);
      osc.connect(gain).connect(this.master);
      osc.start(now + index * 0.09);
      osc.stop(now + index * 0.09 + 0.36);
    });
  }

  // Caja de munición: cerrojo metálico y balas cayendo
  supplyAmmo() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    this.noiseBurst(0.05, 2600, 1.6, 0.14);
    const clink = (freq, delay, vol) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + delay);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.82, t + delay + 0.09);
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.linearRampToValueAtTime(vol, t + delay + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.16);
      osc.connect(g).connect(this.master);
      osc.start(t + delay); osc.stop(t + delay + 0.18);
    };
    clink(1180, 0.02, 0.09);
    clink(1560, 0.09, 0.06);
    clink(920, 0.16, 0.05);
    this.noiseBurst(0.08, 1800, 0.9, 0.05);
  }

  // Caja de vida: chispa suave y venda que se desenrolla
  supplyHealth() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [523, 659, 784].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t + i * 0.07);
      g.gain.linearRampToValueAtTime(0.055, t + i * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.32);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.07); osc.stop(t + i * 0.07 + 0.36);
    });
    this.noiseBurst(0.22, 900, 0.7, 0.05);
  }

  // Caja mixta: las dos cosas en secuencia
  supplyMixed() {
    this.supplyAmmo();
    setTimeout(() => this.supplyHealth(), 180);
  }

  // Subida de nivel del dúo: arpegio ascendente brillante
  duoLevelUp() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.09);
      g.gain.setValueAtTime(0.0001, t + i * 0.09);
      g.gain.linearRampToValueAtTime(0.09, t + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.28);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.09); osc.stop(t + i * 0.09 + 0.32);
    });
  }

  // Alerta de dúo: el compañero se alejó demasiado
  duoAlert(urgent = false) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const beep = (freq, delay, vol, dur) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + delay);
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.linearRampToValueAtTime(vol, t + delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
      osc.connect(g).connect(this.master);
      osc.start(t + delay); osc.stop(t + delay + dur + 0.02);
    };
    beep(880, 0, 0.07, 0.16);
    beep(660, 0.17, 0.06, 0.2);
    if (urgent) beep(520, 0.34, 0.05, 0.24);
  }

  heal() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.055, this.ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.28);
    osc.connect(gain).connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.3);
  }

  thunder(panVal = 0, distance = 40) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const duration = 3.6;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate;
      const crack = t < 0.18 ? Math.sin(2 * Math.PI * 90 * t) * Math.exp(-t * 14) * 2.2 : 0;
      const env = Math.exp(-t * 0.72) * (1 - t / duration);
      const white = Math.random() * 2 - 1;
      last = last * 0.982 + white * 0.018;
      const rumble = Math.sin(2 * Math.PI * (38 - t * 4.5) * t) * 0.55;
      data[i] = (last * 4.2 + rumble + crack) * env;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    // Filtro pasa-bajos dinámico por distancia atmosférica
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.max(80, 260 - distance * 1.5);

    const gain = ctx.createGain();
    gain.gain.value = Math.min(0.65, Math.max(0.2, 0.55 - distance * 0.003));

    // Nodo de eco / reverberación en charcos y suelo mojado
    const delay = ctx.createDelay();
    delay.delayTime.value = 0.24;
    const delayGain = ctx.createGain();
    delayGain.gain.value = 0.38;

    const dryNode = ctx.createGain();
    dryNode.gain.value = 0.75;

    source.connect(filter);
    filter.connect(dryNode);
    filter.connect(delay);
    delay.connect(delayGain);
    delayGain.connect(filter); // retroalimentación suave de eco
    delay.connect(dryNode);

    dryNode.connect(gain);

    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, panVal));
      gain.connect(panner).connect(this.master);
    } else {
      gain.connect(this.master);
    }

    source.start();
  }

  // ---- motor de vehículos (síntesis en vivo: no necesita archivos)
  startEngine(kind = 'car') {
    if (!this.ctx || this.engine) return;
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = kind === 'bici' ? 900 : 640;
    filter.Q.value = 2.2;
    const osc = ctx.createOscillator();
    osc.type = kind === 'bici' ? 'sine' : 'sawtooth';
    const sub = ctx.createOscillator();
    sub.type = 'square';
    const subGain = ctx.createGain();
    subGain.gain.value = kind === 'moto' ? 0.35 : 0.22;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = kind === 'moto' ? 26 : 14;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = kind === 'bici' ? 2 : 6;
    lfo.connect(lfoGain).connect(osc.frequency);
    const base = kind === 'moto' ? 62 : kind === 'bici' ? 34 : 46;
    osc.frequency.value = base;
    sub.frequency.value = base * 0.5;
    osc.connect(filter);
    sub.connect(subGain).connect(filter);
    filter.connect(out).connect(this.master);
    osc.start(); sub.start(); lfo.start();
    this.engine = { kind, out, osc, sub, filter, lfo, base, gain: 0 };
  }

  updateEngine(speed = 0, throttle = 0, kind = 'car') {
    speed = Number.isFinite(speed) ? speed : 0;
    throttle = Number.isFinite(throttle) ? Math.max(0, Math.min(1, throttle)) : 0;
    if (!this.engine) { this.startEngine(kind); if (!this.engine) return; }
    const e = this.engine;
    const now = this.ctx.currentTime;
    const top = kind === 'moto' ? 38 : kind === 'bici' ? 17 : 30;
    const ratio = Math.min(1, Math.abs(speed) / top);
    // Marchas: el tono sube dentro de cada marcha y cae al cambiar, como un motor real
    const gears = kind === 'bici' ? 1 : kind === 'moto' ? 6 : 5;
    const gearPos = ratio * gears;
    const gear = Math.min(gears - 1, Math.floor(gearPos));
    const inGear = gears === 1 ? ratio : (gearPos - gear);
    const shiftDip = gears === 1 || inGear >= 0.06 ? 1 : 0.55;      // caída justo tras el cambio
    const tone = gears === 1 ? 0.45 + ratio * 0.95 : 0.55 + inGear * 1.5;
    const target = (e.base * (1 + tone) + throttle * (kind === 'bici' ? 4 : 14)) * shiftDip;
    // pequeño temblor de motor para que no sea un tono perfecto
    const wobble = Math.sin(now * (kind === 'moto' ? 41 : 27)) * (kind === 'bici' ? 0.4 : 1.6);
    e.osc.frequency.setTargetAtTime(target + wobble, now, 0.06);
    e.sub.frequency.setTargetAtTime(target * 0.5, now, 0.1);
    e.filter.frequency.setTargetAtTime(380 + ratio * 1400 + inGear * 260, now, 0.12);
    e.lfo.frequency.setTargetAtTime((kind === 'moto' ? 22 : 11) + ratio * 24 + inGear * 8, now, 0.12);
    const vol = (kind === 'bici' ? 0.1 : kind === 'moto' ? 0.3 : 0.22) * (0.55 + ratio * 0.45) * (0.6 + throttle * 0.4);
    e.out.gain.setTargetAtTime(Math.min(0.4, vol), now, 0.12);
    e.gain = vol;
  }

  stopEngine() {
    if (!this.engine || !this.ctx) return;
    const e = this.engine;
    this.engine = null;
    const now = this.ctx.currentTime;
    e.out.gain.setTargetAtTime(0, now, 0.12);
    setTimeout(() => { try { e.osc.stop(); e.sub.stop(); e.lfo.stop(); } catch (err) { /* ya parado */ } }, 600);
  }

  // ---- frenos y choques
  brakeSqueal(intensity = 0.6) {
    if (!this.ctx) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2400, now);
    osc.frequency.exponentialRampToValueAtTime(1500, now + 0.5);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.value = 2100; filt.Q.value = 8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.09 * intensity, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(filt).connect(g).connect(this.master);
    osc.start(now); osc.stop(now + 0.6);
    this.noiseBurst(0.4, 2600, 4, 0.05 * intensity);
  }

  crash(force = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const f = Math.min(1.4, Math.max(0.3, force));
    this.noiseBurst(0.3 * f, 180, 0.8, 0.36 * f);
    this.noiseBurst(0.12, 2600, 1.6, 0.2 * f);   // cristales y chapa
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.32);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.4 * f, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g).connect(this.master);
    osc.start(now); osc.stop(now + 0.4);
  }

  // ---- derrape: bucle de roce continuo mientras el auto patina
  startSkid() {
    if (!this.ctx || this.skid) return;
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.value = 1700; filt.Q.value = 1.4;
    const whine = ctx.createOscillator();
    whine.type = 'triangle'; whine.frequency.value = 1150;
    const whineGain = ctx.createGain(); whineGain.gain.value = 0.18;
    const out = ctx.createGain(); out.gain.value = 0;
    src.connect(filt).connect(out);
    whine.connect(whineGain).connect(out);
    out.connect(this.master);
    src.start(); whine.start();
    this.skid = { out, filt, whine, src, amount: 0 };
  }

  updateSkid(intensity = 0) {
    if (!this.ctx) return;
    if (intensity <= 0.02) {
      if (this.skid) { this.skid.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12); this.skid.amount = 0; }
      return;
    }
    this.startSkid();
    if (!this.skid) return;
    const now = this.ctx.currentTime;
    const i = Math.min(1, intensity);
    this.skid.out.gain.setTargetAtTime(0.16 + i * 0.2, now, 0.1);
    this.skid.filt.frequency.setTargetAtTime(1200 + i * 1500, now, 0.12);
    this.skid.whine.frequency.setTargetAtTime(900 + i * 620, now, 0.15);
    this.skid.amount = i;
  }

  // ---- salpicadura de las ruedas al cruzar agua
  wheelSplash(intensity = 0.6) {
    if (!this.ctx) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const i = Math.min(1.2, Math.max(0.15, intensity));
    this.noiseBurst(0.24, 1100 + Math.random() * 700, 0.7, 0.11 * i);   // agua contra el chasis
    this.noiseBurst(0.12, 3200 + Math.random() * 900, 1.2, 0.06 * i);   // gotas finas
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180 + Math.random() * 60, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12 * i, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g).connect(this.master);
    osc.start(now); osc.stop(now + 0.26);
  }

  // ---- viento al ir rápido (capa aparte del viento ambiental)
  startWindRush() {
    if (!this.ctx || this.rush) return;
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = last * 0.92 + (Math.random() * 2 - 1) * 0.08; d[i] = last * 3.2; }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 0.6;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 120;
    const out = ctx.createGain(); out.gain.value = 0;
    src.connect(hp).connect(lp).connect(out).connect(this.master);
    src.start();
    this.rush = { src, lp, out };
  }

  updateWindRush(ratio = 0, open = true) {
    if (!this.ctx) return;
    if (!open) {
      if (this.rush) this.rush.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      return;
    }
    if (!this.rush) this.startWindRush();
    if (!this.rush) return;
    const now = this.ctx.currentTime;
    const r = Math.min(1, Math.max(0, ratio));
    this.rush.out.gain.setTargetAtTime(r * 0.22, now, 0.15);
    this.rush.lp.frequency.setTargetAtTime(400 + r * 2400, now, 0.2);
  }

  // ---- turbulencias: rachas laterales que golpean la carrocería
  startTurbulence() {
    if (!this.ctx || this.turb) return;
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let v = 0;
    for (let i = 0; i < len; i++) { v = v * 0.85 + (Math.random() * 2 - 1) * 0.15; d[i] = v * 2.4; }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 720; bp.Q.value = 0.9;
    const flutter = ctx.createOscillator();          // aleteo de la racha
    flutter.type = 'sine'; flutter.frequency.value = 0.7;
    const flutterGain = ctx.createGain(); flutterGain.gain.value = 260;
    flutter.connect(flutterGain).connect(bp.frequency);
    const out = ctx.createGain(); out.gain.value = 0;
    src.connect(bp).connect(out).connect(this.master);
    src.start(); flutter.start();
    this.turb = { src, bp, flutter, out };
  }

  // gust: fuerza de la racha 0..1 | ratio: velocidad relativa 0..1
  updateTurbulence(gust = 0, ratio = 0) {
    if (!this.ctx) return;
    if (!this.turb) this.startTurbulence();
    if (!this.turb) return;
    const now = this.ctx.currentTime;
    const g = Math.min(1, Math.max(0, gust));
    const r = Math.min(1, Math.max(0, ratio));
    const amount = g * (0.35 + r * 0.65);
    this.turb.out.gain.setTargetAtTime(amount * 0.17, now, 0.25);
    this.turb.bp.frequency.setTargetAtTime(520 + g * 700 + r * 320, now, 0.3);
    this.turb.flutter.frequency.setTargetAtTime(0.5 + g * 2.1, now, 0.4);
  }

  // golpe seco de una racha fuerte contra el lateral
  gustHit(force = 0.6) {
    if (!this.ctx) return;
    const f = Math.min(1, Math.max(0.2, force));
    this.noiseBurst(0.22, 420, 0.9, 0.13 * f);
    this.noiseBurst(0.4, 1200, 0.5, 0.07 * f);
  }
}
