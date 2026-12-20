export class ReverbBus {
  constructor(ctx, input, output) {
    this.ctx = ctx;
    this.send = ctx.createGain();
    this.send.gain.value = 1;
    input.connect(this.send);
    this.layers = [0.45, 1.1, 2.4].map((seconds, i) => {
      const convolver = ctx.createConvolver();
      convolver.buffer = ReverbBus.makeImpulse(ctx, seconds, 2.6 + i * 0.4, 5200 - i * 1400);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      this.send.connect(convolver);
      convolver.connect(gain);
      gain.connect(output);
      return { seconds, gain };
    });
    this.params = { wet: 0, size: 0 };
  }

  static makeImpulse(ctx, seconds, decay, cutoff) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      const alpha = Math.min(1, (2 * Math.PI * cutoff) / rate);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        lp += alpha * ((Math.random() * 2 - 1) - lp);
        const fade = Math.pow(1 - t, decay);
        data[i] = lp * fade;
      }
      const taps = 5 + Math.floor(seconds * 3);
      for (let k = 0; k < taps; k++) {
        const pos = Math.floor((0.004 + Math.random() * 0.045 * seconds * 6) * rate);
        if (pos < length) data[pos] += (Math.random() < 0.5 ? -1 : 1) * (0.5 - k / (taps * 2));
      }
    }
    return buffer;
  }

  // wet: 0..1 cantidad de eco, size: 0..1 tamaño de la sala (0 pequeña, 1 enorme)
  setParams(wet, size) {
    this.params.wet = wet;
    this.params.size = size;
    const now = this.ctx.currentTime;
    const weights = [
      Math.max(0, 1 - size * 2),
      1 - Math.abs(size - 0.5) * 2,
      Math.max(0, size * 2 - 1)
    ];
    this.layers.forEach((layer, i) => {
      layer.gain.gain.setTargetAtTime(Math.max(0, wet) * Math.max(0, weights[i]) * 0.9, now, 0.35);
    });
  }
}

export class WaterMuffle {
  constructor(ctx, destination) {
    this.ctx = ctx;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 22000;
    this.filter.Q.value = 0.7;
    this.gain = ctx.createGain();
    this.gain.gain.value = 1;
    this.filter.connect(this.gain);
    this.gain.connect(destination);
    this.input = this.filter;
    this.amount = 0;
  }

  // amount: 0 (aire) .. 1 (totalmente sumergido)
  set(amount) {
    if (Math.abs(amount - this.amount) < 0.005) return;
    this.amount = amount;
    const now = this.ctx.currentTime;
    const freq = 22000 * Math.pow(420 / 22000, amount);
    this.filter.frequency.setTargetAtTime(freq, now, 0.08);
    this.filter.Q.setTargetAtTime(0.7 + amount * 1.2, now, 0.1);
    this.gain.gain.setTargetAtTime(1 - amount * 0.5, now, 0.1);
  }
}
