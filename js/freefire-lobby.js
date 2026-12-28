
/* ============================================================
   DEAD HORIZON — CINEMATIC LOBBY PACK
   Ambiente procedural, interfaz sonora, polvo, niebla y parallax.
   No modifica el estado del juego ni los sistemas de guardado.
   ============================================================ */
(function () {
  'use strict';

  var menu = document.getElementById('screen-menu');
  if (!menu || menu.dataset.fhReal === '1') return;
  menu.dataset.fhReal = '1';

  var reduceMotion = false;
  try { reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  /* ---------- Capas visuales ---------- */
  var cinema = document.createElement('div');
  cinema.className = 'fh-cinematic';
  cinema.setAttribute('aria-hidden', 'true');
  cinema.innerHTML =
    '<div class="fh-bg"></div>' +
    '<div class="fh-fog fh-fog-a"></div>' +
    '<div class="fh-fog fh-fog-b"></div>' +
    '<div class="fh-light"></div>' +
    '<canvas class="fh-embers"></canvas>' +
    '<div class="fh-grain"></div>' +
    '<div class="fh-scan"></div>' +
    '<div class="fh-vignette"></div>' +
    '<i class="fh-frame tl"></i><i class="fh-frame tr"></i>' +
    '<i class="fh-frame bl"></i><i class="fh-frame br"></i>';
  menu.insertBefore(cinema, menu.firstChild);

  var light = cinema.querySelector('.fh-light');
  var canvas = cinema.querySelector('.fh-embers');

  /* ---------- Botón de ambiente ---------- */
  var audioBtn = document.createElement('button');
  audioBtn.id = 'fh-audio';
  audioBtn.type = 'button';
  audioBtn.title = 'Activar o silenciar el ambiente';
  audioBtn.setAttribute('aria-label', 'Activar o silenciar el ambiente');
  audioBtn.textContent = '♪';
  var topRight = menu.querySelector('.lb-top-right');
  if (topRight) topRight.appendChild(audioBtn);

  /* ---------- Audio procedural ---------- */
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null;
  var master = null;
  var ambientBus = null;
  var enabled = true;
  var ambientStarted = false;
  var eventTimer = 0;
  try { enabled = localStorage.getItem('dh.fh.ambient') !== '0'; } catch (e) {}

  function paintAudioBtn() {
    audioBtn.textContent = enabled ? '♪' : '×';
    audioBtn.classList.toggle('off', !enabled);
    audioBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  }
  paintAudioBtn();

  function makeNoiseBuffer(seconds) {
    var len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      last = (last + 0.018 * white) / 1.018;
      data[i] = last * 3.2;
    }
    return buf;
  }

  function ambientLoop() {
    if (!ctx || ambientStarted) return;
    ambientStarted = true;

    var noise = ctx.createBufferSource();
    noise.buffer = makeNoiseBuffer(7);
    noise.loop = true;
    var windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 380;
    windFilter.Q.value = 0.58;
    var windGain = ctx.createGain();
    windGain.gain.value = 0.17;
    noise.connect(windFilter).connect(windGain).connect(ambientBus);
    noise.start();

    var rumble = ctx.createBufferSource();
    rumble.buffer = makeNoiseBuffer(5);
    rumble.loop = true;
    var low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 105;
    var lowGain = ctx.createGain();
    lowGain.gain.value = 0.18;
    rumble.connect(low).connect(lowGain).connect(ambientBus);
    rumble.start();

    [41.5, 55, 82.5].forEach(function (hz, i) {
      var osc = ctx.createOscillator();
      osc.type = i === 2 ? 'triangle' : 'sine';
      osc.frequency.value = hz;
      osc.detune.value = i === 1 ? -7 : (i === 2 ? 6 : 0);
      var g = ctx.createGain();
      g.gain.value = i === 2 ? 0.015 : 0.027;
      osc.connect(g).connect(ambientBus);
      osc.start();
    });

    scheduleEvent();
  }

  function scheduleEvent() {
    clearTimeout(eventTimer);
    if (!ctx || !enabled) return;
    var wait = 8500 + Math.random() * 15000;
    eventTimer = setTimeout(function () {
      if (!enabled || document.hidden) { scheduleEvent(); return; }
      var pick = Math.random();
      if (pick < 0.46) distantMetal();
      else if (pick < 0.76) distantGroan();
      else farHowl();
      scheduleEvent();
    }, wait);
  }

  function distantMetal() {
    if (!ctx) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator();
    var bp = ctx.createBiquadFilter();
    var g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(170 + Math.random() * 130, t);
    osc.frequency.exponentialRampToValueAtTime(72, t + 0.55);
    bp.type = 'bandpass';
    bp.frequency.value = 740;
    bp.Q.value = 8;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.024, t + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    osc.connect(bp).connect(g).connect(ambientBus);
    osc.start(t); osc.stop(t + 0.86);
  }

  function distantGroan() {
    if (!ctx) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator();
    var lp = ctx.createBiquadFilter();
    var g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(82, t);
    osc.frequency.linearRampToValueAtTime(57, t + 1.3);
    lp.type = 'lowpass';
    lp.frequency.value = 310;
    lp.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.018, t + 0.24);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    osc.connect(lp).connect(g).connect(ambientBus);
    osc.start(t); osc.stop(t + 1.78);
  }

  function farHowl() {
    if (!ctx) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    var lp = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, t);
    osc.frequency.linearRampToValueAtTime(465, t + 0.5);
    osc.frequency.linearRampToValueAtTime(205, t + 1.9);
    lp.type = 'lowpass'; lp.frequency.value = 950;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.012, t + 0.42);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
    osc.connect(lp).connect(g).connect(ambientBus);
    osc.start(t); osc.stop(t + 2.15);
  }

  function ensureAudio() {
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? 0.72 : 0.0001;
      master.connect(ctx.destination);

      ambientBus = ctx.createGain();
      ambientBus.gain.value = 0.20;
      ambientBus.connect(master);
      ambientLoop();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function clickSound(heavy) {
    if (!enabled || !ctx) return;
    var t = ctx.currentTime + 0.005;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 132 : 210, t);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 42 : 95, t + (heavy ? 0.28 : 0.07));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(heavy ? 0.11 : 0.045, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (heavy ? 0.34 : 0.085));
    osc.connect(g).connect(master);
    osc.start(t); osc.stop(t + (heavy ? 0.36 : 0.1));

    if (heavy) {
      var n = ctx.createBufferSource();
      n.buffer = makeNoiseBuffer(0.2);
      var hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 720;
      var ng = ctx.createGain();
      ng.gain.setValueAtTime(0.055, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      n.connect(hp).connect(ng).connect(master);
      n.start(t); n.stop(t + 0.19);
    }
  }

  function setAmbient(on) {
    enabled = !!on;
    try { localStorage.setItem('dh.fh.ambient', enabled ? '1' : '0'); } catch (e) {}
    paintAudioBtn();
    if (enabled) ensureAudio();
    if (master && ctx) {
      var t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(enabled ? 0.72 : 0.0001, t, 0.08);
    }
    scheduleEvent();
  }

  audioBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    setAmbient(!enabled);
    if (enabled) clickSound(false);
  });

  menu.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    ensureAudio();
    if (b.id === 'fh-audio') return;
    clickSound(b.id === 'btn-play');
  }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) {
      ctx.suspend();
    } else if (enabled) {
      ctx.resume();
      scheduleEvent();
    }
  });

  /* ---------- Polvo y brasas ---------- */
  if (canvas && !reduceMotion) {
    var c2d = canvas.getContext('2d');
    if (c2d) {
      var motes = [];
      var w = 0, h = 0, dpr = 1, raf = 0;
      var count = window.innerWidth < 700 ? 17 : 27;

      function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        w = menu.clientWidth || window.innerWidth;
        h = menu.clientHeight || window.innerHeight;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      function spawn(initial) {
        return {
          x: Math.random() * w,
          y: initial ? Math.random() * h : h + 15 + Math.random() * 55,
          r: 0.55 + Math.random() * 1.7,
          vx: -0.08 + Math.random() * 0.20,
          vy: -0.08 - Math.random() * 0.34,
          a: 0.06 + Math.random() * 0.34,
          amber: Math.random() > 0.72,
          phase: Math.random() * Math.PI * 2
        };
      }

      function build() {
        resize();
        motes = [];
        for (var i = 0; i < count; i++) motes.push(spawn(true));
      }

      function draw(now) {
        c2d.clearRect(0, 0, w, h);
        for (var i = 0; i < motes.length; i++) {
          var p = motes[i];
          p.x += p.vx + Math.sin(now * 0.00028 + p.phase) * 0.09;
          p.y += p.vy;
          if (p.y < -20 || p.x < -24 || p.x > w + 24) motes[i] = spawn(false);
          c2d.beginPath();
          c2d.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          c2d.fillStyle = p.amber ? 'rgba(255,166,58,' + p.a + ')' : 'rgba(217,232,183,' + (p.a * 0.72) + ')';
          c2d.fill();
        }
        raf = requestAnimationFrame(draw);
      }

      function start() { if (!raf) raf = requestAnimationFrame(draw); }
      function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

      build();
      window.addEventListener('resize', build, { passive: true });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          if (entries[0].isIntersecting) start(); else stop();
        }, { threshold: 0.02 }).observe(menu);
      } else start();
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) stop(); else start();
      });
    }
  }

  /* ---------- Parallax suave ---------- */
  if (!reduceMotion && light && window.matchMedia('(pointer:fine)').matches) {
    var px = 0, py = 0, tx = 0, ty = 0, moving = false;
    menu.addEventListener('pointermove', function (e) {
      var r = menu.getBoundingClientRect();
      tx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
      ty = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
      if (!moving) { moving = true; requestAnimationFrame(step); }
    }, { passive: true });
    menu.addEventListener('pointerleave', function () { tx = 0; ty = 0; }, { passive: true });
    function step() {
      px += (tx - px) * 0.08;
      py += (ty - py) * 0.08;
      light.style.transform = 'translate(calc(-50% + ' + (px * 20).toFixed(2) + 'px), calc(-50% + ' + (py * 13).toFixed(2) + 'px))';
      if (Math.abs(px - tx) > 0.002 || Math.abs(py - ty) > 0.002) requestAnimationFrame(step);
      else moving = false;
    }
  }
})();
