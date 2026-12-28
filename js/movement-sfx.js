// Dead Horizon - Capa de sonido al caminar y correr (ropa, equipo, respiración)
export function initMovementSfx(game) {
  const A = game.audio;
  if (!A || !A.stepSurface) return;
  const ensure = () => { if (!A.ctx) { try { A.init && A.init(); } catch (_) {} } return A.ctx || null; };
  const out = () => A.master || (A.ctx && A.ctx.destination);
  let steps = 0, lastBreath = 0, runStreak = 0;

  const noise = (dur, type, freq, q, vol, delay = 0, sweepTo = null, pan = 0) => {
    const c = ensure(); if (!c) return;
    const t = c.currentTime + delay;
    const len = Math.max(8, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain(); g.gain.value = vol * (A.stepsVol ?? 1);
    let node = src.connect(f).connect(g);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; node = node.connect(p); }
    node.connect(out());
    src.start(t);
  };
  const tone = (f0, f1, dur, vol, type = 'sine', delay = 0) => {
    const c = ensure(); if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol * (A.stepsVol ?? 1), t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(out()); o.start(t); o.stop(t + dur + 0.02);
  };

  const rustle = (vol, delay = 0) => noise(0.11, 'bandpass', 2400 + Math.random() * 1200, 0.7, vol, delay, 1500);
  const gear = (vol) => {
    noise(0.05, 'highpass', 5200, 0.8, vol * 0.7, 0.01);
    tone(2300 + Math.random() * 900, 1500, 0.07, vol * 0.35, 'triangle', 0.015);
    tone(1200 + Math.random() * 500, 800, 0.09, vol * 0.25, 'triangle', 0.03);
  };
  const pack = (vol) => { tone(95, 55, 0.09, vol, 'sine', 0.03); noise(0.08, 'lowpass', 420, 0.6, vol * 0.8, 0.03); };
  const breath = (strength) => {
    const dur = 0.28 + strength * 0.3;
    noise(dur, 'bandpass', 1050 + strength * 450, 0.8, 0.08 + strength * 0.14, 0, 650);
    noise(dur * 0.8, 'bandpass', 1800, 1.2, 0.03 + strength * 0.05, dur * 0.7, 900);
  };

  const orig = A.stepSurface.bind(A);
  A.stepSurface = (surface = 'dirt', opts = {}) => {
    orig(surface, opts);
    try {
      if (opts.land || game.state !== 'playing') return;
      const p = game.player; if (!p || p.inWater) return;
      const crouch = !!(p.crouching || opts.soft);
      const run = !!opts.sprint && !crouch;
      steps++;
      const side = steps % 2 ? 0.2 : -0.2;
      if (crouch) { rustle(0.012, 0.01); runStreak = 0; return; }
      if (!run) {
        rustle(0.022, 0.015);
        if (steps % 4 === 0) gear(0.018);
        runStreak = 0;
        return;
      }
      runStreak++;
      noise(0.05, 'lowpass', 900, 0.8, 0.12, 0, 400, side);
      tone(88, 48, 0.1, 0.12, 'sine', 0);
      rustle(0.05, 0.005);
      gear(0.05 + Math.min(0.04, runStreak * 0.003));
      if (steps % 2 === 0) pack(0.08);
      const stamina = typeof p.stamina === 'number' ? p.stamina : 100;
      const maxSt = (game.config && game.config.maxStamina) || 100;
      const tired = 1 - Math.max(0, Math.min(1, stamina / maxSt));
      const now = performance.now();
      const gap = 3200 - tired * 2300;
      if (runStreak > 5 && now - lastBreath > gap) { lastBreath = now; breath(Math.min(1, 0.25 + tired * 0.9)); }
    } catch (_) {}
  };

  window.DHMoveSfx = { breath, rustle, gear, pack };
}
