// Dead Horizon - Efectos visuales del lobby (brasas, ceniza, niebla, rayos de luz, relámpagos y destellos)
// Ligero: un canvas pequeño a 30 fps que solo trabaja mientras el lobby está visible.
const KEY = 'dh.lobbyFx';
const KEY_SET = 'dh.lobbyFx.set';


// Trueno sintetizado: estallido seco + retumbo grave que se apaga despacio, con eco (retardos que rebotan) y un golpe de graves
export function playThunder(ctx, out, vol = 0.8, echo = 0.6, delay = 0.31, second = 0.3) {
  const sr = ctx.sampleRate, dur = 4.2, now = ctx.currentTime;
  const buf = ctx.createBuffer(1, Math.floor(sr * dur), sr), d = buf.getChannelData(0);
  let last = 0, rumble = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / sr, white = Math.random() * 2 - 1;
    last = (last + 0.035 * white) / 1.035;                                   // ruido marrón (graves)
    rumble = (rumble + 0.012 * white) / 1.012;
    const attack = 1 - Math.exp(-t * 40);
    const env = attack * (Math.exp(-t * 0.95) * (0.75 + 0.25 * Math.sin(t * 9)) + 0.5 * Math.exp(-Math.pow(t - 1.1, 2) * 3));
    const crack = t < 0.22 ? white * Math.exp(-t * 22) * 0.9 : 0;           // chasquido inicial
    d[i] = (last * 4.2 + rumble * 2.2) * env + crack;
  }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2600, now); lp.frequency.exponentialRampToValueAtTime(140, now + 3.2); lp.Q.value = 0.7;
  const gain = ctx.createGain(); gain.gain.value = Math.max(0.02, vol) * 0.42;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.25;
  // limitador final: todo (seco, eco y graves) pasa por aquí para que nunca sature
  const bus = ctx.createGain(); const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -5; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.2;
  bus.connect(lim); lim.connect(out);
  src.connect(lp); lp.connect(gain); gain.connect(comp); comp.connect(bus);
  // eco: dos retardos con realimentación y filtro que oscurece cada rebote
  const e = Math.max(0, Math.min(1, echo));
  const nodes = [src, lp, gain, comp, bus, lim];
  if (e > 0.02) {
    const d1 = Math.max(0.05, Math.min(1.2, delay));
    const s2 = Math.max(0, Math.min(1, second));
    // [tiempo, realimentación, nivel de salida, frecuencia del filtro]: el segundo rebote es más bajo y más oscuro
    for (const [time, fb, level, cut] of [[d1, 0.5, 0.85, 650], [Math.min(1.45, d1 * 1.84), 0.42 * s2, 0.85 * s2, 420]]) {
      if (level <= 0.001) continue;
      const dl = ctx.createDelay(1.5); dl.delayTime.value = time;
      const f = ctx.createGain(); f.gain.value = fb * e * 1.15;
      const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = cut;
      const wet = ctx.createGain(); wet.gain.value = level * e;
      comp.connect(dl); dl.connect(damp); damp.connect(f); f.connect(dl); damp.connect(wet); wet.connect(bus);
      nodes.push(dl, f, damp, wet);
    }
  }
  // golpe de graves
  const osc = ctx.createOscillator(), og = ctx.createGain();
  osc.type = 'sine'; osc.frequency.setValueAtTime(62, now); osc.frequency.exponentialRampToValueAtTime(28, now + 1.6);
  og.gain.setValueAtTime(0.0001, now); og.gain.exponentialRampToValueAtTime(0.32 * vol, now + 0.05); og.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
  osc.connect(og); og.connect(bus); osc.start(now); osc.stop(now + 2.3);
  nodes.push(osc, og);
  src.start(now);
  setTimeout(() => { for (const n of nodes) { try { n.disconnect(); } catch (err) { /* ya desconectado */ } } }, (dur + 3) * 1000);
}

export function initLobbyFx(game) {
  const menu = document.getElementById('screen-menu');
  if (!menu || document.getElementById('lb-fx')) return;
  const lite = (navigator.hardwareConcurrency || 4) <= 4 || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.createElement('div');
  root.id = 'lb-fx';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '<div class="lbx-aurora a1"></div><div class="lbx-aurora a2"></div><div class="lbx-fog f1"></div><div class="lbx-fog f2"></div>'
    + '<div class="lbx-beam b1"></div><div class="lbx-beam b2"></div><canvas id="lb-fx-canvas"></canvas><canvas class="lbx-bolt"></canvas><div class="lbx-flash"></div><div class="lbx-scan"></div><div class="lbx-vig"></div>';
  menu.insertBefore(root, menu.firstChild);
  menu.classList.add('has-fx');
  if (lite) menu.classList.add('fx-lite');
  const cvs = root.querySelector('#lb-fx-canvas'), ctx = cvs.getContext('2d');
  const flash = root.querySelector('.lbx-flash');
  const boltCv = root.querySelector('.lbx-bolt');

  // ajustes: intensidad de la niebla y de los relámpagos (0-100; 100 = lo más fuerte)
  const set = { fog: 55, bolt: 70, thunder: 90, echo: 70, delay: 310, second: 30, v: 5 };
  try { const sv = JSON.parse(localStorage.getItem(KEY_SET) || '{}'); if (typeof sv.fog === 'number') set.fog = sv.fog; if (typeof sv.bolt === 'number' && sv.v >= 2) set.bolt = sv.bolt; if (sv.v >= 3) { set.thunder = sv.thunder; set.echo = sv.echo; } if (sv.v >= 4 && typeof sv.delay === 'number') set.delay = sv.delay; if (sv.v >= 5 && typeof sv.second === 'number') set.second = sv.second; } catch (e) { /* sin ajustes guardados */ }
  const applySet = () => {
    root.style.setProperty('--fog', String(Math.max(0, Math.min(100, set.fog)) / 100));
    root.style.setProperty('--bolt', String(Math.max(0, Math.min(100, set.bolt)) / 100));
    try { localStorage.setItem(KEY_SET, JSON.stringify(set)); } catch (e) { /* sin almacenamiento */ }
  };
  applySet();

  // interruptor ✨ con panel
  const right = menu.querySelector('.lb-top-right');
  let enabled = true;
  try { enabled = localStorage.getItem(KEY) !== '0'; } catch (e) { /* sin almacenamiento */ }
  const apply = () => { menu.classList.toggle('fx-off', !enabled); };
  if (right) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'lb-fx-toggle'; b.textContent = '✨'; b.title = 'Efectos del lobby';
    b.classList.toggle('off', !enabled);
    right.appendChild(b);
    const pop = document.createElement('div');
    pop.id = 'lb-fx-pop'; pop.hidden = true;
    pop.innerHTML = '<label class="row"><input type="checkbox" id="lbfx-on"> Efectos activados</label>'
      + '<label>Niebla <b id="lbfx-fog-v"></b><input type="range" id="lbfx-fog" min="0" max="100" step="5"></label>'
      + '<label>Relámpagos <b id="lbfx-bolt-v"></b><input type="range" id="lbfx-bolt" min="0" max="100" step="5"></label>'
      + '<label>Volumen del trueno <b id="lbfx-thunder-v"></b><input type="range" id="lbfx-thunder" min="0" max="100" step="5"></label>'
      + '<label>Eco del trueno <b id="lbfx-echo-v"></b><input type="range" id="lbfx-echo" min="0" max="100" step="5"></label>'
      + '<label>Retraso del eco <b id="lbfx-delay-v"></b><input type="range" id="lbfx-delay" min="100" max="900" step="10"></label>'
      + '<label>Segundo rebote <b id="lbfx-second-v"></b><input type="range" id="lbfx-second" min="0" max="100" step="5"></label>'
      + '<button type="button" id="lbfx-test">⚡ Probar relámpago</button>';
    menu.appendChild(pop);
    const $ = (id) => pop.querySelector('#' + id);
    const sync = () => {
      $('lbfx-on').checked = enabled; $('lbfx-fog').value = set.fog; $('lbfx-bolt').value = set.bolt;
      $('lbfx-thunder').value = set.thunder; $('lbfx-echo').value = set.echo; $('lbfx-delay').value = set.delay; $('lbfx-delay-v').textContent = set.delay + ' ms'; $('lbfx-second').value = set.second; $('lbfx-second-v').textContent = set.second ? set.second + '%' : 'sin segundo rebote';
      $('lbfx-thunder-v').textContent = set.thunder ? set.thunder + '%' : 'mudo'; $('lbfx-echo-v').textContent = set.echo ? set.echo + '%' : 'sin eco';
      $('lbfx-fog-v').textContent = set.fog ? set.fog + '%' : 'apagada'; $('lbfx-bolt-v').textContent = set.bolt ? set.bolt + '%' : 'apagados';
    };
    sync();
    b.addEventListener('click', (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; sync(); });
    pop.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', () => { pop.hidden = true; });
    $('lbfx-on').addEventListener('change', (e) => { enabled = e.target.checked; try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch (err) { /* sin almacenamiento */ } apply(); b.classList.toggle('off', !enabled); if (enabled) start(); });
    $('lbfx-fog').addEventListener('input', (e) => { set.fog = +e.target.value; applySet(); sync(); });
    $('lbfx-bolt').addEventListener('input', (e) => { set.bolt = +e.target.value; applySet(); sync(); });
    $('lbfx-thunder').addEventListener('input', (e) => { set.thunder = +e.target.value; applySet(); sync(); });
    $('lbfx-echo').addEventListener('input', (e) => { set.echo = +e.target.value; applySet(); sync(); });
    $('lbfx-delay').addEventListener('input', (e) => { set.delay = +e.target.value; applySet(); sync(); });
    $('lbfx-delay').addEventListener('change', () => doBolt(true));
    $('lbfx-second').addEventListener('input', (e) => { set.second = +e.target.value; applySet(); sync(); });
    $('lbfx-second').addEventListener('change', () => doBolt(true));
    $('lbfx-test').addEventListener('click', () => doBolt(true));
  }
  apply();

  // partículas
  const SCALE = 0.5;                       // el canvas se dibuja a media resolución
  let W = 0, H = 0;
  const em = [], as = [];
  let seeded = false;
  const resize = () => {
    const w = Math.floor(menu.clientWidth * SCALE), h = Math.floor(menu.clientHeight * SCALE);
    if (w < 10 || h < 10) return;
    W = w; H = h; cvs.width = W; cvs.height = H;
    if (!seeded) { seeded = true; for (const p of em) Object.assign(p, ember(true)); for (const p of as) Object.assign(p, ash(true)); }
    for (const p of em) { p.x = Math.min(p.x, W); p.y = Math.min(p.y, H); }
    for (const p of as) { p.x = Math.min(p.x, W); p.y = Math.min(p.y, H); }
  };
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(menu);
  const NE = lite ? 22 : 48, NA = lite ? 14 : 30;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function ember(init) { return { x: rnd(0, W), y: init ? rnd(0, H) : H + rnd(2, 20), r: rnd(0.8, 2.4), vy: rnd(8, 26), sw: rnd(0.4, 1.6), ph: rnd(0, 6.28), hue: Math.random() < 0.72 ? 28 : 78, life: rnd(0.5, 1) }; }
  function ash(init) { return { x: rnd(0, W), y: init ? rnd(0, H) : -rnd(2, 20), r: rnd(0.6, 1.6), vy: rnd(4, 12), vx: rnd(-6, 6), a: rnd(0.12, 0.35) }; }
  for (let i = 0; i < NE; i++) em.push(ember(true));
  for (let i = 0; i < NA; i++) as.push(ash(true));
  resize();
  let last = 0, running = false, t = 0;

  const draw = (dt) => {
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of em) {
      p.y -= p.vy * dt * SCALE * 2; p.ph += p.sw * dt;
      p.x += Math.sin(p.ph) * 9 * dt * SCALE;
      p.life -= dt * 0.05;
      if (p.y < -10 || p.life <= 0) Object.assign(p, ember(false));
      const tw = 0.55 + 0.45 * Math.sin(t * 5 + p.ph * 3), al = Math.max(0, Math.min(1, p.life)) * tw;
      const r = p.r * (SCALE * 2.2);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
      g.addColorStop(0, `hsla(${p.hue},100%,62%,${0.85 * al})`);
      g.addColorStop(0.4, `hsla(${p.hue},100%,50%,${0.28 * al})`);
      g.addColorStop(1, `hsla(${p.hue},100%,45%,0)`);
      ctx.fillStyle = g;
      ctx.fillRect(p.x - r * 4, p.y - r * 4, r * 8, r * 8);
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const p of as) {
      p.y += p.vy * dt * SCALE * 2; p.x += p.vx * dt * SCALE;
      if (p.y > H + 6 || p.x < -10 || p.x > W + 10) Object.assign(p, ash(false));
      ctx.fillStyle = `rgba(190,200,185,${p.a})`;
      ctx.fillRect(p.x, p.y, p.r * 1.4, p.r * 1.4);
    }
  };

  const frame = (now) => {
    if (!running) return;
    requestAnimationFrame(frame);
    if (now - last < 33) return;                       // máximo ~30 fps
    const dt = Math.min(0.1, (now - last) / 1000 || 0.033); last = now; t += dt;
    const t0 = performance.now();
    draw(dt);
    window.__lbFxMs = performance.now() - t0;
  };
  const visible = () => menu.classList.contains('active') && !document.hidden && enabled && !(game && game._authBlock);
  function start() { if (running || !visible()) return; if (W < 10 || H < 10) resize(); running = true; last = performance.now(); requestAnimationFrame(frame); }
  const stop = () => { running = false; };
  new MutationObserver(() => (visible() ? start() : stop())).observe(menu, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => (visible() ? start() : stop()));
  setInterval(() => (visible() ? start() : stop()), 1500);
  start();

  // relámpago visible: rayo ramificado + destello + sacudida de brillo + trueno
  function drawBolt() {
    const w = Math.max(40, Math.floor(menu.clientWidth * 0.5)), h = Math.max(40, Math.floor(menu.clientHeight * 0.5));
    boltCv.width = w; boltCv.height = h;
    const c = boltCv.getContext('2d');
    c.clearRect(0, 0, w, h);
    const path = (x, y, len, dir, branch) => {
      const pts = [[x, y]];
      const steps = branch ? 5 + Math.floor(Math.random() * 3) : 13;
      for (let i = 0; i < steps; i++) {
        x += (Math.random() - 0.5) * w * 0.07 + dir * w * 0.012;
        y += len / steps;
        pts.push([x, y]);
        if (!branch && i > 2 && i < steps - 2 && Math.random() < 0.28) path(x, y, h * (0.12 + Math.random() * 0.14), Math.random() < 0.5 ? -2.6 : 2.6, true);
      }
      strokes.push(pts);
    };
    const strokes = [];
    path(w * (0.12 + Math.random() * 0.76), -4, h * (0.55 + Math.random() * 0.35), 0, false);
    for (const [lw, col] of [[11, 'rgba(110,160,255,0.22)'], [5, 'rgba(180,210,255,0.55)'], [1.8, 'rgba(255,255,255,0.98)']]) {
      c.lineWidth = lw; c.strokeStyle = col; c.lineJoin = 'round'; c.lineCap = 'round';
      for (const pts of strokes) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); }
    }
    boltCv.classList.remove('go'); void boltCv.offsetWidth; boltCv.classList.add('go');
  }
  function thunder() {
    try {
      const a = game && game.audio;
      if (!a || !a.ctx || set.thunder <= 0) return;
      if (a.ctx.state === 'suspended') a.ctx.resume();
      if (a.ctx.state !== 'running') return;
      const vol = (set.thunder / 100) * (0.55 + 0.45 * (set.bolt / 100));
      playThunder(a.ctx, a.master || a.ctx.destination, vol, set.echo / 100, set.delay / 1000, set.second / 100);
    } catch (e) { /* sin audio */ }
  }
  function strike() {
    drawBolt();
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
    menu.classList.add('bolting'); setTimeout(() => menu.classList.remove('bolting'), 160);
    setTimeout(thunder, 180 + Math.random() * 420);
  }
  function doBolt(force) {
    if (!force && (!visible() || lite || set.bolt <= 0)) return;
    strike();
    if (Math.random() < 0.3 + set.bolt / 200) setTimeout(strike, 230);
  }
  const bolt = () => {
    const k = Math.max(0.25, set.bolt / 50);
    setTimeout(bolt, (9000 + Math.random() * 11000) / k);
    doBolt(false);
  };
  setTimeout(bolt, 4000);
}
