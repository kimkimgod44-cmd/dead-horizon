// CLONE XIT - Pisadas con eco y chapoteo cuando llueve
export function initWetFootsteps(game) {
  const A = game.audio;
  const env = game.environment;
  if (!A || !env) return;
  const ensure = () => { if (!A.ctx) { try { A.init && A.init(); } catch (_) {} } return A.ctx || null; };

  const tap = (vol, cutoff, delay = 0, wet = false) => {
    const c = ensure(); if (!c) return;
    const t = c.currentTime + delay;
    const dur = wet ? 0.16 : 0.09;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const envl = Math.exp(-i / (len * (wet ? 0.28 : 0.18)));
      d[i] = (Math.random() * 2 - 1) * envl;
    }
    const src = c.createBufferSource(); src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = wet ? 'bandpass' : 'lowpass';
    flt.frequency.value = cutoff;
    flt.Q.value = wet ? 1.6 : 0.8;
    const g = c.createGain(); g.gain.value = vol;
    src.connect(flt).connect(g).connect(A.master || c.destination);
    src.start(t);
  };

  const orig = A.stepSurface ? A.stepSurface.bind(A) : null;
  if (!orig) return;

  A.stepSurface = (surface = 'dirt', opts = {}) => {
    orig(surface, opts);
    try {
      const rain = Math.max(0, Math.min(1, env.rainAmount || 0));
      if (rain < 0.18 || game.state !== 'playing') return;
      if (!game.player || game.player.inWater) return;

      // Chapoteo inmediato sobre asfalto mojado
      tap(0.09 * rain, surface === 'metal' ? 1500 : 900, 0.01, true);

      // Eco de la calle: dos rebotes que se apagan
      tap(0.055 * rain, 700, 0.075);
      tap(0.032 * rain, 520, 0.16);
      tap(0.018 * rain, 420, 0.27);

      if (rain > 0.65) tap(0.045 * rain, 1200, 0.04, true);
    } catch (_) {}
  };
}
