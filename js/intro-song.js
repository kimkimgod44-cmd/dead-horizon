// Dead Horizon - Canción de bienvenida: suena al entrar al juego (login y menús) y se apaga al empezar la partida
(function () {
  var SRC = 'audio/music/00_felices_fiestas_dead_horizon.mp3';
  var KEY = 'dh.introSong';           // '0' = apagada por el jugador
  var BASE_VOL = 0.42;   // la canción original es muy fuerte (-8,5 LUFS): se baja para no tapar los efectos
  var audio = new Audio(SRC);
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0;
  audio.setAttribute('playsinline', '');
  var want = false, started = false, fade = null, unlocked = false, lastErr = 0;

  function enabled() { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function game() { return window.__cloneXit || null; }
  function volume() {
    var r = game() && game().radio && typeof game().radio.volume === 'number' ? game().radio.volume : 0.85;
    return Math.max(0, Math.min(1, BASE_VOL * r / 0.85));
  }

  // ¿Estamos en un menú (suena) o dentro de una partida (se apaga)?
  var INGAME = { playing: 1, loading: 1, pause: 1, gameover: 1, victory: 1, inventory: 1, map: 1, missions: 1 };
  function inMenus() {
    var g = game();
    var load = document.getElementById('screen-loading');
    if (load && load.classList.contains('active')) return false;
    if (g && g.state && INGAME[g.state]) return false;
    var act = document.querySelector('.screen.active');
    if (act && /^screen-(loading|victory|gameover|pause)$/.test(act.id)) return false;
    return true;
  }
  function radioPlaying() {
    var g = game();
    return !!(g && g.radio && g.radio.isPlaying);
  }

  function fadeTo(target, ms, done) {
    clearInterval(fade);
    var from = audio.volume, t0 = performance.now();
    fade = setInterval(function () {
      var k = Math.min(1, (performance.now() - t0) / ms);
      audio.volume = Math.max(0, Math.min(1, from + (target - from) * k));
      if (k >= 1) { clearInterval(fade); if (done) done(); }
    }, 50);
  }

  function start() {
    if (started && !audio.paused) return;
    var p;
    try { p = audio.play(); } catch (e) { return; }
    if (p && p.then) {
      p.then(function () { started = true; unlocked = true; fadeTo(volume(), 1800); })
       .catch(function () { /* el navegador pide un toque: se reintenta en el primer gesto */ });
    }
  }
  function stop() {
    if (audio.paused) return;
    fadeTo(0, 900, function () { audio.pause(); });
  }

  function tick() {
    var should = enabled() && inMenus() && !radioPlaying() && !document.hidden;
    if (should && !want) { want = true; start(); }
    else if (!should && want) { want = false; stop(); }
    else if (should && audio.paused && unlocked) { start(); }
    if (should && !audio.paused && !fade) audio.volume = volume();
  }
  setInterval(tick, 500);

  // Autoplay: se intenta enseguida y, si el navegador lo bloquea, al primer toque del jugador
  function onGesture() {
    if (!enabled()) return;
    if (inMenus() && !radioPlaying()) { want = true; start(); }
  }
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(function (ev) {
    window.addEventListener(ev, function once() {
      onGesture();
      if (!audio.paused || unlocked) window.removeEventListener(ev, once, true);
    }, true);
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && !audio.paused) audio.pause();
    else if (!document.hidden) tick();
  });
  audio.addEventListener('error', function () {
    var n = Date.now(); if (n - lastErr > 5000) { lastErr = n; try { console.warn('Canción de bienvenida no disponible'); } catch (e) { /* sin consola */ } }
  });


  // Aviso visible: si el navegador bloquea el audio, un botón para activarlo con un toque
  var hint = null;
  function showHint(text, isError) {
    if (!hint) {
      hint = document.createElement('button');
      hint.type = 'button';
      hint.id = 'dh-song-hint';
      hint.style.cssText = 'position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:100000;' +
        'padding:11px 18px;border-radius:24px;border:1px solid rgba(190,200,180,.45);background:rgba(18,24,18,.92);color:#e0e5d6;' +
        'font:700 12px system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;box-shadow:0 6px 24px rgba(0,0,0,.5);';
      hint.addEventListener('click', function () {
        if (hint.dataset.error === '1') { location.reload(); return; }
        want = true; start();
        setTimeout(function () { if (!audio.paused) hideHint(); }, 600);
      });
      document.body.appendChild(hint);
    }
    hint.dataset.error = isError ? '1' : '0';
    hint.textContent = text;
    hint.style.display = '';
  }
  function hideHint() { if (hint) hint.style.display = 'none'; }
  setInterval(function () {
    if (!document.body) return;
    var blocked = enabled() && inMenus() && audio.paused && !audioFailed;
    if (!audio.paused) hideHint();
    else if (blocked && (performance.now() > 3000)) showHint('● Toca para activar la música', false);
    else if (!blocked && !audioFailed) hideHint();
  }, 700);
  var audioFailed = false;
  audio.addEventListener('error', function () {
    audioFailed = true;
    showHint('▲ No se encontró la canción (' + SRC + '). Sube la carpeta audio y recarga', true);
  });
  audio.addEventListener('playing', function () { audioFailed = false; hideHint(); });

  // Interruptor en Ajustes
  function addToggle() {
    if (document.getElementById('opt-intro-song')) return true;
    var anchor = document.getElementById('opt-radio-volume');
    var row = anchor && anchor.closest('label');
    if (!row) return false;
    var l = document.createElement('label');
    l.className = 'setting';
    l.innerHTML = '<div><strong>Canción de bienvenida</strong><small>«Felices Fiestas» suena al entrar y en los menús</small></div><input id="opt-intro-song" type="checkbox">';
    row.insertAdjacentElement('afterend', l);
    var cb = l.querySelector('input');
    cb.checked = enabled();
    cb.addEventListener('change', function () {
      try { localStorage.setItem(KEY, cb.checked ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
      if (cb.checked) { want = true; start(); } else { want = false; stop(); }
    });
    return true;
  }
  var tries = 0, t = setInterval(function () { if (addToggle() || ++tries > 60) clearInterval(t); }, 500);

  window.DHIntroSong = { audio: audio, start: start, stop: stop };
  start();   // intento inmediato (funciona si el navegador ya permite audio)
})();
