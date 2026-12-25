// CLONE XIT - Audio dinámico de maquinaria industrial (Web Audio API)
export class MachineAudio {
  constructor(game) {
    this.game = game;
    this.machines = [];
    this.enabled = true;
    this._timer = 0;
    this.interior = null;
    this._reverbTimer = 0;
  }

  setInterior(kind) {
    this.interior = kind || null;
  }

  addMachine(x, z, cell, opts = {}) {
    if (this.machines.some((m) => m.cell === cell && Math.abs(m.x - x) < 1 && Math.abs(m.z - z) < 1)) return;
    this.machines.push({
      x, z, cell, running: !!opts.running, load: opts.load ?? 0.35,
      nodes: null, gain: 0.0001, targetGain: 0.0001, pan: 0, basePitch: opts.pitch ?? 46,
      indoor: opts.indoor || 'factory'
    });
  }

  _disposeNodes(nodes, stopAt = undefined) {
    if (!nodes) return;
    const sources = [nodes.osc1, nodes.osc2, nodes.noise];
    for (const source of sources) {
      if (!source) continue;
      try {
        source.onended = () => {
          try { source.disconnect(); } catch (e) { /* ya desconectado */ }
        };
        source.stop(stopAt);
      } catch (e) {
        try { source.disconnect(); } catch (ignored) { /* ya desconectado */ }
      }
    }
    for (const node of [nodes.oscGain, nodes.noiseGain, nodes.filter, nodes.gain, nodes.panner]) {
      if (!node) continue;
      try { node.disconnect(); } catch (e) { /* ya desconectado */ }
    }
  }

  removeCell(cell) {
    for (const m of this.machines.slice()) {
      if (m.cell !== cell) continue;
      this._disposeNodes(m.nodes);
      m.nodes = null;
      const i = this.machines.indexOf(m);
      if (i !== -1) this.machines.splice(i, 1);
    }
  }

  setRunningAt(x, z, running, radius = 6) {
    for (const m of this.machines) {
      if (Math.hypot(m.x - x, m.z - z) <= radius) m.running = running;
    }
  }

  setLoadAt(x, z, load, radius = 10) {
    for (const m of this.machines) {
      if (Math.hypot(m.x - x, m.z - z) <= radius) m.load = Math.max(0, Math.min(1, load));
    }
  }

  _build(m) {
    const audio = this.game.audio;
    const ctx = audio && audio.ctx;
    if (!ctx) return null;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 280;
    filter.Q.value = 2.2;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = m.basePitch;
    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = m.basePitch * 2.02;
    const oscGain = ctx.createGain();
    oscGain.gain.value = 0.55;

    // Ruido mecánico filtrado (rodamientos y cadena)
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 0.6;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.18;

    osc1.connect(oscGain).connect(filter);
    osc2.connect(oscGain);
    noise.connect(noiseGain).connect(filter);
    filter.connect(gain);

    let panner = null;
    if (ctx.createStereoPanner) {
      panner = ctx.createStereoPanner();
      gain.connect(panner).connect(audio.master);
    } else {
      gain.connect(audio.master);
    }
    osc1.start(); osc2.start(); noise.start();
    m.nodes = { osc1, osc2, noise, gain, filter, panner, oscGain, noiseGain };
    return m.nodes;
  }

  update(dt) {
    if (!this.enabled) return;
    const audio = this.game.audio;
    if (!audio || !audio.started || !audio.ctx) return;
    const p = this.game.player && this.game.player.position;
    if (!p) return;
    this._timer -= dt;
    if (this._timer > 0) return;
    this._timer = 0.1;

    // Acústica de sala: reverberación industrial solo bajo techo
    this._reverbTimer -= 0.1;
    if (this._reverbTimer <= 0 && audio.reverb) {
      this._reverbTimer = 0.6;
      const inside = this.interior;
      const size = inside === 'mall' ? 0.95 : inside === 'hospital' ? 0.7 : inside === 'station' ? 0.8 : inside === 'factory' ? 0.65 : 0.2;
      if (inside) audio.reverb.setParams(0.3, size);
      else audio.reverb.setParams(0, 0);
    }

    let dirX = 0, dirZ = 0;
    if (this.game.camera) {
      const d = new this.game.camera.position.constructor();
      this.game.camera.getWorldDirection(d);
      dirX = d.x; dirZ = d.z;
    }
    const rightX = -dirZ, rightZ = dirX;

    for (const m of this.machines) {
      if (!m.nodes) this._build(m);
      if (!m.nodes) continue;
      const dx = m.x - p.x, dz = m.z - p.z;
      const dist = Math.hypot(dx, dz);
      const near = Math.max(0, 1 - dist / 48);
      const level = m.running ? 0.26 : 0.03;
      const occluded = !this.interior || this.interior !== (m.indoor || 'factory');
      const wallFactor = occluded ? 0.45 : 1;
      m.targetGain = Math.min(0.4, level * near * near * (0.7 + m.load * 0.6) * wallFactor);
      const t = audio.ctx.currentTime;
      m.nodes.gain.gain.setTargetAtTime(m.targetGain, t, 0.18);

      const speed = m.running ? 1 + m.load * 0.35 + Math.sin(t * 0.7 + m.basePitch) * 0.02 : 0.35;
      m.nodes.osc1.frequency.setTargetAtTime(m.basePitch * speed, t, 0.3);
      m.nodes.osc2.frequency.setTargetAtTime(m.basePitch * 2.02 * speed, t, 0.3);
      const indoor = this.interior ? 1.35 : 1;
      const wallCut = occluded ? 0.55 : 1;
      m.nodes.filter.frequency.setTargetAtTime(((m.running ? 260 : 110) + near * 420 + m.load * 260) * indoor * wallCut, t, 0.25);

      if (m.nodes.panner) {
        const lateral = dist > 0.01 ? (dx * rightX + dz * rightZ) / dist : 0;
        m.nodes.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, lateral)), t, 0.1);
      }
      m.pan = m.targetGain;
    }
  }

  // Apaga el zumbido industrial por completo y libera los osciladores
  muteHum() {
    this.enabled = false;
    const audio = this.game.audio;
    const now = audio && audio.ctx ? audio.ctx.currentTime : 0;
    for (const m of this.machines) {
      m.targetGain = 0.0001;
      m.running = false;
      if (!m.nodes) continue;
      try {
        m.nodes.gain.gain.cancelScheduledValues(now);
        m.nodes.gain.gain.setTargetAtTime(0.0001, now, 0.15);
      } catch (e) { /* contexto cerrado */ }
      this._disposeNodes(m.nodes, now + 0.6);
      m.nodes = null;
    }
  }

  unmuteHum() {
    this.enabled = true;
  }

  stopAll() {
    for (const m of this.machines) {
      m.running = false;
    }
  }
}
