// CLONE XIT - Clima dinámico visible: lluvia, niebla, tormenta y control manual
export function initWeather(game) {
  const env = game.environment;
  if (!env) return;

  // Chip de estado del clima
  const chip = document.createElement('div');
  chip.id = 'weather-chip';
  chip.innerHTML = '<b id="wc-icon">☀</b><span id="wc-name">Despejado</span><small id="wc-temp">18°C</small>';
  document.body.appendChild(chip);

  // Destello de relámpago a pantalla completa
  const flash = document.createElement('div');
  flash.id = 'lightning-flash';
  document.body.appendChild(flash);

  // Capa de gotas sobre el lente
  const lens = document.createElement('canvas');
  lens.id = 'lens-drops';
  document.body.appendChild(lens);
  const lctx = lens.getContext('2d');
  const drops = [];
  const resize = () => { lens.width = window.innerWidth; lens.height = window.innerHeight; };
  resize();
  window.addEventListener('resize', resize);
  for (let i = 0; i < 26; i++) drops.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3, v: 0.01 + Math.random() * 0.03 });

  const info = {
    clear: ['☀', 'Despejado', 22],
    cloudy: ['☁', 'Nublado', 17],
    rain: ['☂', 'Lluvia', 13],
    storm: ['⚡', 'Tormenta', 11],
    fog: ['≋', 'Niebla densa', 9]
  };

  let lastStrike = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now();
    if (now - lastStrike < 90) return;
    lastStrike = now;
    if (game.state !== 'playing') { chip.style.display = 'none'; return; }
    chip.style.display = 'flex';

    const wt = env.weather || 'clear';
    const d = info[wt] || info.clear;
    document.getElementById('wc-icon').textContent = d[0];
    document.getElementById('wc-name').textContent = d[1];
    document.getElementById('wc-temp').textContent = d[2] + '°C';
    chip.classList.toggle('bad', wt === 'storm' || wt === 'rain');

    // Gotas de lluvia en el lente
    const wet = Math.min(1, (env.rainAmount || 0));
    lens.style.opacity = String(wet * 0.75);
    if (wet > 0.05) {
      lctx.clearRect(0, 0, lens.width, lens.height);
      for (const dr of drops) {
        dr.y += dr.v * (0.6 + wet);
        if (dr.y > 1.05) { dr.y = -0.05; dr.x = Math.random(); }
        const x = dr.x * lens.width, y = dr.y * lens.height;
        const g = lctx.createRadialGradient(x, y, 0, x, y, dr.r * 3);
        g.addColorStop(0, 'rgba(220,240,255,0.55)');
        g.addColorStop(1, 'rgba(180,220,255,0)');
        lctx.fillStyle = g;
        lctx.beginPath(); lctx.arc(x, y, dr.r * 3, 0, Math.PI * 2); lctx.fill();
      }
    } else lctx.clearRect(0, 0, lens.width, lens.height);

    // Relámpagos en tormenta
    if (wt === 'storm' && (env.lightningFlash || 0) > 0.4) {
      flash.style.opacity = String(Math.min(0.5, (env.lightningFlash || 0) * 0.5));
    } else flash.style.opacity = '0';
  };
  tick();

  // Control manual desde el panel de funciones
  window.DHWeather = {
    set(type) { try { return env.setManualWeather(type); } catch (_) { return 'auto'; } },
    get current() { return env.weatherMode || 'auto'; },
    labels: { auto: 'Automático', clear: 'Despejado', cloudy: 'Nublado', rain: 'Lluvia', storm: 'Tormenta', fog: 'Niebla' }
  };
}
