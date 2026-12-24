// CLONE XIT - Lluvia y relámpagos afectan el sonido
export function initWeatherAudio(game) {
  const A = game.audio;
  const env = game.environment;
  if (!A || !env) return;
  const ensure = () => { if (!A.ctx) { try { A.init && A.init(); } catch (_) {} } return A.ctx || null; };

  // 1) Filtro de aire húmedo: apaga los agudos durante la lluvia
  let rainFilter = null;
  const setupFilter = () => {
    const c = ensure(); if (!c || !A.master) return false;
    if (rainFilter) return true;
    rainFilter = c.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value = 22000;
    rainFilter.Q.value = 0.6;
    try { A.master.disconnect(); } catch (_) {}
    A.master.connect(rainFilter);
    rainFilter.connect(A.muffle ? A.muffle.input : c.destination);
    return true;
  };

  // 2) Truenos sintetizados
  const thunder = (power = 1) => {
    const c = ensure(); if (!c) return;
    const t = c.currentTime;
    const dur = 2.4 + Math.random() * 2.2;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0, crack = 0;
      for (let i = 0; i < len; i++) {
        const n = Math.random() * 2 - 1;
        lp += 0.02 * (n - lp);
        crack += 0.35 * (n - crack);
        const fadeIn = Math.min(1, i / (c.sampleRate * 0.05));
        const fadeOut = Math.pow(1 - i / len, 1.8);
        d[i] = (lp * 3.4 + crack * 0.5 * Math.exp(-i / (c.sampleRate * 0.09))) * fadeIn * fadeOut;
      }
    }
    const src = c.createBufferSource(); src.buffer = buf;
    const flt = c.createBiquadFilter(); flt.type = 'lowpass';
    flt.frequency.setValueAtTime(900 + power * 500, t);
    flt.frequency.exponentialRampToValueAtTime(120, t + dur * 0.8);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28 + power * 0.22, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(flt).connect(g).connect(A.master || c.destination);
    src.start(t);
    const sub = c.createOscillator(); const sg = c.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(58, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + dur * 0.7);
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.exponentialRampToValueAtTime(0.14 + power * 0.1, t + 0.12);
    sg.gain.exponentialRampToValueAtTime(0.0008, t + dur * 0.85);
    sub.connect(sg).connect(A.master || c.destination);
    sub.start(t); sub.stop(t + dur);
  };

  let lastFlash = 0, thunderCd = 0, lastTick = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now();
    if (now - lastTick < 80) return;
    lastTick = now;
    if (game.state !== 'playing') return;
    setupFilter();

    const rain = Math.max(0, Math.min(1, env.rainAmount || 0));
    if (rainFilter) {
      const freq = 22000 * Math.pow(4200 / 22000, rain);
      rainFilter.frequency.setTargetAtTime(freq, A.ctx.currentTime, 0.35);
    }

    const flash = env.lightningFlash || 0;
    if (flash > 0.55 && lastFlash <= 0.55 && now > thunderCd) {
      thunderCd = now + 2200;
      const dist = 0.35 + Math.random() * 1.6;
      setTimeout(() => thunder(0.6 + Math.random() * 0.4), dist * 1000);
    }
    lastFlash = flash;
  };
  tick();

  window.DHWeatherAudio = { thunder };
}
