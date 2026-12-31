// Dead Horizon - Sonido propio por tipo y por arma
import { WEAPONS } from './config.js';

const BY_ID = new Map(WEAPONS.map((w) => [w.id, w]));

const PROFILES = {
  Pistola:       { noise: [0.09, 3400, 0.36], body: ['square', 170, 55, 0.10, 0.30], tail: [0.14, 1200, 0.10], echo: 0.06 },
  Subfusil:      { noise: [0.06, 4600, 0.30], body: ['square', 230, 80, 0.07, 0.22], tail: [0.08, 1800, 0.08], echo: 0.05 },
  Fusil:         { noise: [0.14, 4200, 0.50], body: ['square', 150, 40, 0.12, 0.35], tail: [0.22, 1500, 0.16], extra: ['sawtooth', 70, 30, 0.10, 0.18], echo: 0.08 },
  Escopeta:      { noise: [0.24, 1500, 0.58], body: ['triangle', 95, 28, 0.30, 0.52], tail: [0.14, 500, 0.26], extra: ['square', 60, 24, 0.22, 0.28], pump: true, echo: 0.10 },
  Francotirador: { noise: [0.30, 2600, 0.36], body: ['sawtooth', 120, 26, 0.38, 0.34], tail: [0.55, 380, 0.20], extra: ['sine', 52, 24, 0.50, 0.30], bolt: true, echo: 0.20 },
  Ametralladora: { noise: [0.10, 2300, 0.46], body: ['square', 100, 34, 0.12, 0.40], tail: [0.16, 800, 0.14], extra: ['triangle', 62, 30, 0.12, 0.28], echo: 0.09 },
};

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}

function variant(w) {
  const id = w.id || '';
  const a = hash(id), b = hash(id + '#b'), c = hash(id + '#c');
  let pitch = 0.86 + a * 0.34;
  let cut = 0.78 + b * 0.5;
  let decay = 0.88 + c * 0.34;
  let vol = 0.92 + hash(id + '#v') * 0.16;
  const n = (w.name || '').toLowerCase();
  if (/\.50|12\.7|\.338|\.300|7\.62|\.357|\.44|\.45/.test(n)) { pitch *= 0.82; decay *= 1.12; vol *= 1.06; }
  if (/9mm|5\.7|five-seven|mp7|p90|mac-10|\.22/.test(n)) { pitch *= 1.14; cut *= 1.1; decay *= 0.92; }
  if (/vintorez|val|suppress|silenc/.test(n)) { cut *= 0.38; vol *= 0.5; decay *= 0.8; }
  if (/minigun/.test(n)) { pitch *= 0.9; decay *= 0.6; }
  return { pitch, cut, decay, vol, ring: hash(id + '#r') };
}

export function initWeaponSfx(game) {
  const A = game.audio;
  if (!A) return;
  const ensure = () => { if (!A.ctx) { try { A.init && A.init(); } catch (_) {} } return A.ctx || null; };
  const out = () => A.master || (A.ctx && A.ctx.destination);

  const tone = (type, f0, f1, dur, vol, delay = 0) => {
    const c = ensure(); if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(out());
    o.start(t); o.stop(t + dur + 0.03);
  };
  const ES_PRUEBA = typeof location !== 'undefined' && location.hostname.includes('dead-horizon-web-test');
  let sharedNoise = null;
  const noise = (dur, cutoff, vol, delay = 0, type = 'lowpass') => {
    const c = ensure(); if (!c) return;
    const t = c.currentTime + delay;
    let buf;
    if (ES_PRUEBA) {
      // Buffer de ruido compartido y reusado: disparar no asigna memoria (4 GB)
      if (!sharedNoise || sharedNoise.sampleRate !== c.sampleRate) {
        sharedNoise = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const d = sharedNoise.getChannelData(0);
        let last = 0;
        for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.35 * w) / 1.35; d[i] = (w * 0.72 + last * 0.9); }
      }
      buf = sharedNoise;
    } else {
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = c.createBufferSource(); src.buffer = buf;
    if (ES_PRUEBA) src.playbackRate.value = 0.92 + Math.random() * 0.16;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = Math.max(80, cutoff);
    const g = c.createGain();
    if (ES_PRUEBA) {
      // Envolvente real: ataque instantáneo y caída exponencial, no corte seco
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0008, vol * 0.02), t + dur);
    } else g.gain.value = vol;
    src.connect(f).connect(g).connect(out());
    src.start(t, ES_PRUEBA ? Math.random() * 0.5 : 0, dur + 0.05);
  };
  const click = (f, vol = 0.09, dur = 0.05, type = 'square', delay = 0) => tone(type, f, f * 0.35, dur, vol, delay);

  const info = (id) => {
    const w = BY_ID.get(id) || { id: id || 'x', class: 'Pistola', name: '' };
    return { w, p: PROFILES[w.class] || PROFILES.Pistola, v: variant(w) };
  };

  const playShot = (id) => {
    const { p, v } = info(id);
    const [nd, nc, nv] = p.noise;
    noise(nd * v.decay, nc * v.cut, nv * v.vol);
    const [bt, b0, b1, bd, bv] = p.body;
    tone(bt, b0 * v.pitch, b1 * v.pitch, bd * v.decay, bv * v.vol);
    if (p.extra) { const [et, e0, e1, ed, ev] = p.extra; tone(et, e0 * v.pitch, e1 * v.pitch, ed * v.decay, ev * v.vol); }
    const [td, tc, tv] = p.tail;
    noise(td * v.decay, tc * v.cut, tv * v.vol, 0.02);
    if (v.ring > 0.55) tone('sine', 1500 + v.ring * 1400, 600, 0.05, 0.05 * v.vol, 0.004);
    if (p.pump) setTimeout(() => { click(900 * v.pitch, 0.09, 0.05); click(520 * v.pitch, 0.08, 0.06, 'square', 0.07); }, 330);
    if (p.bolt) setTimeout(() => { click(700 * v.pitch, 0.1, 0.06); click(1200 * v.pitch, 0.09, 0.04, 'square', 0.12); click(800 * v.pitch, 0.09, 0.05, 'square', 0.25); }, 520);
    if (ES_PRUEBA) {
      // Capas que faltaban: chasquido mecánico del ciclo y casquillo al caer
      click(2400 * v.pitch, 0.045, 0.025, 'square', 0.045);
      click(3100 * v.pitch, 0.03, 0.04, 'sine', 0.38 + v.ring * 0.25);
      tone('sine', 46 * v.pitch, 26, 0.16, 0.16 * v.vol, 0.005);
    }
    const fog = game.environment && game.environment.weather === 'fog';
    const e = p.echo * (fog ? 2 : 1);
    noise(0.25 + p.echo, 700, e, 0.13);
    noise(0.35 + p.echo, 400, e * 0.6, 0.3);
  };

  const playReload = (id) => {
    const { w, v } = info(id);
    const k = w.class;
    const f = v.pitch;
    if (k === 'Escopeta') {
      for (let i = 0; i < 3; i++) { click(900 * f, 0.09, 0.05, 'square', 0.0 + i * 0.28); tone('sine', 150, 70, 0.07, 0.1, i * 0.28 + 0.03); }
      click(520 * f, 0.1, 0.07, 'square', 0.95);
    } else if (k === 'Francotirador') {
      click(600 * f, 0.1, 0.06, 'square', 0); click(1100 * f, 0.1, 0.04, 'square', 0.22);
      tone('sine', 140, 60, 0.09, 0.12, 0.45); click(800 * f, 0.1, 0.05, 'square', 0.7); click(1300 * f, 0.1, 0.04, 'square', 0.95);
    } else if (k === 'Ametralladora') {
      tone('sine', 90, 40, 0.18, 0.2, 0); noise(0.12, 900, 0.12, 0.05);
      click(500 * f, 0.1, 0.07, 'square', 0.45); tone('sine', 110, 50, 0.1, 0.16, 0.8); click(1000 * f, 0.1, 0.05, 'square', 1.15);
      click(560 * f, 0.1, 0.06, 'square', 1.5);
    } else if (k === 'Fusil') {
      tone('sine', 140, 60, 0.07, 0.12, 0); click(1400 * f, 0.08, 0.04, 'square', 0.09);
      click(700 * f, 0.09, 0.06, 'square', 0.4); click(1650 * f, 0.09, 0.04, 'square', 0.72);
    } else if (k === 'Subfusil') {
      tone('sine', 160, 70, 0.06, 0.1, 0); click(1700 * f, 0.07, 0.03, 'square', 0.08);
      click(1100 * f, 0.08, 0.04, 'square', 0.3); click(1800 * f, 0.08, 0.03, 'square', 0.5);
    } else {
      tone('sine', 120, 55, 0.06, 0.12, 0); click(1400 * f, 0.07, 0.04, 'square', 0.09); click(1500 * f, 0.08, 0.04, 'square', 0.3);
    }
  };

  const playEmpty = (id) => {
    const { w, v } = info(id);
    const k = w.class === 'Ametralladora' || w.class === 'Escopeta' ? 0.55 : w.class === 'Subfusil' ? 1.25 : 1;
    click(2200 * k * v.pitch, 0.08, 0.03);
    click(1200 * k * v.pitch, 0.09, 0.05, 'square', 0.04);
  };

  // Sacar el arma: funda/correa + gesto propio de cada tipo
  const playDraw = (id) => {
    const { w, v } = info(id);
    const f = v.pitch;
    noise(0.1, 1800 * f, 0.09, 0, 'bandpass');
    tone('sine', 120 * f, 60, 0.08, 0.14, 0.02);
    const k = w.class;
    if (k === 'Pistola') { click(1300 * f, 0.09, 0.04, 'square', 0.1); click(800 * f, 0.08, 0.05, 'square', 0.17); }
    else if (k === 'Subfusil') { click(1500 * f, 0.08, 0.04, 'square', 0.1); noise(0.08, 4000, 0.05, 0.12, 'highpass'); click(900 * f, 0.08, 0.04, 'square', 0.2); }
    else if (k === 'Fusil') { tone('sine', 90 * f, 50, 0.1, 0.16, 0.08); click(1100 * f, 0.09, 0.05, 'square', 0.16); click(600 * f, 0.1, 0.06, 'square', 0.26); }
    else if (k === 'Escopeta') { click(900 * f, 0.1, 0.05, 'square', 0.12); click(520 * f, 0.11, 0.07, 'square', 0.32); tone('sine', 80 * f, 45, 0.1, 0.16, 0.33); }
    else if (k === 'Francotirador') { tone('sine', 85 * f, 45, 0.14, 0.18, 0.06); click(700 * f, 0.1, 0.06, 'square', 0.2); click(1250 * f, 0.1, 0.04, 'square', 0.34); }
    else { tone('sine', 70 * f, 38, 0.16, 0.22, 0.05); noise(0.14, 700, 0.12, 0.08, 'lowpass'); click(500 * f, 0.11, 0.07, 'square', 0.28); }
  };

  // Al terminar la recarga: se arma el arma
  const playReloadEnd = (id) => {
    const { w, v } = info(id);
    const f = v.pitch;
    const k = w.class;
    if (k === 'Escopeta') { click(520 * f, 0.1, 0.06, 'square', 0.02); click(900 * f, 0.1, 0.05, 'square', 0.14); tone('sine', 85 * f, 45, 0.09, 0.14, 0.15); }
    else if (k === 'Francotirador') { click(800 * f, 0.1, 0.05, 'square', 0.02); click(1300 * f, 0.1, 0.04, 'square', 0.12); }
    else if (k === 'Ametralladora') { tone('sine', 90 * f, 45, 0.12, 0.2, 0.02); click(600 * f, 0.1, 0.06, 'square', 0.1); click(1100 * f, 0.1, 0.04, 'square', 0.22); }
    else if (k === 'Pistola') { click(1500 * f, 0.09, 0.04, 'square', 0.02); click(900 * f, 0.08, 0.05, 'square', 0.09); }
    else { click(1200 * f, 0.09, 0.05, 'square', 0.02); click(700 * f, 0.1, 0.06, 'square', 0.1); click(1700 * f, 0.08, 0.03, 'square', 0.18); }
  };

  window.DHWeaponSfx = { playShot, playReload, playEmpty, playDraw, playReloadEnd, info };
  const origSwitch = A.weaponSwitch ? A.weaponSwitch.bind(A) : null;
  A.weaponSwitch = (...a) => {
    try {
      const melee = game.melee && game.melee.active;
      const cur = game.weapons && game.weapons.current;
      if (!melee && cur) { playDraw(cur.id); return; }
    } catch (_) {}
    if (origSwitch) origSwitch(...a);
  };

  A.shot = () => {
    const id = game.weapons && game.weapons.current ? game.weapons.current.id : 'x';
    try { playShot(id); } catch (_) {}
  };
}
