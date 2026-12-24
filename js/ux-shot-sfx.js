// CLONE XIT - Disparos con capas de sonido por arma
export function initShotSfx(game) {
  const A = game.audio;
  if (!A) return;

  const ensure = () => {
    if (!A.ctx) { try { A.init && A.init(); } catch (_) {} }
    return A.ctx || null;
  };
  const out = () => A.master || (A.ctx && A.ctx.destination);

  const tone = (type, f0, f1, dur, vol, delay = 0) => {
    const c = ensure(); if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(out());
    o.start(t); o.stop(t + dur + 0.03);
  };

  const noise = (dur, cutoff, vol, delay = 0) => {
    const c = ensure(); if (!c) return;
    const t = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = cutoff;
    const g = c.createGain(); g.gain.value = vol;
    src.connect(flt).connect(g).connect(out());
    src.start(t);
  };

  const playShot = (id = 'pistol') => {
    if (id === 'shotgun') {
      noise(0.22, 1600, 0.55);
      tone('triangle', 95, 28, 0.28, 0.5);
      tone('square', 60, 24, 0.2, 0.28);
      noise(0.12, 500, 0.25, 0.02);
      setTimeout(() => { noise(0.04, 2600, 0.12); tone('square', 900, 300, 0.05, 0.07); }, 360);
    } else if (id === 'rifle') {
      noise(0.14, 4200, 0.5);
      tone('square', 150, 40, 0.12, 0.35);
      noise(0.2, 1600, 0.16, 0.03);
      tone('sawtooth', 70, 30, 0.09, 0.18);
    } else {
      noise(0.1, 3200, 0.36);
      tone('square', 160, 55, 0.1, 0.3);
      noise(0.14, 1200, 0.1, 0.02);
    }
    // Eco del entorno (rebote lejano)
    const echoVol = game.environment && game.environment.weather === 'fog' ? 0.12 : 0.06;
    noise(0.25, 700, echoVol, 0.13);
    noise(0.35, 400, echoVol * 0.6, 0.3);
  };

  A.shot = () => {
    const id = game.weapons && game.weapons.current ? game.weapons.current.id : 'pistol';
    try { playShot(id); } catch (_) {}
  };

  window.DHShotSfx = { playShot };
}
