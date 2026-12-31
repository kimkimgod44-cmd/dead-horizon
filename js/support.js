// Soporte Dead Horizon: correo oficial yuki93@muse.ai
(function () {
  var EMAIL = 'yuki93@muse.ai';
  var TIPOS = [
    ['cuenta', 'Cuenta / inicio de sesión'],
    ['baneo', 'Baneo o suspensión (apelación)'],
    ['compra', 'Compra / tienda / monedas'],
    ['error', 'Error, lag o congelamiento'],
    ['reporte', 'Reportar a un jugador'],
    ['otro', 'Otro tema']
  ];
  var FAQ = [
    ['No me llega el correo de verificación', 'Revisa spam/promociones. El enlace caduca en 24 horas; si caducó, intenta iniciar sesión para recibir uno nuevo.'],
    ['Mi cuenta fue baneada o suspendida', 'Elige «Baneo o suspensión» y cuéntanos qué pasó. No crees cuentas alternas: puede extender la sanción.'],
    ['Compré algo y no aparece', 'Elige «Compra / tienda» e incluye el artículo, la fecha y tu ID de jugador.'],
    ['El juego va con lag', 'Cierra y abre dos veces para cargar la versión nueva, o usa «Reiniciar / actualizar web» en Diagnóstico. Si sigue, repórtalo aquí con tu modelo de teléfono.'],
    ['¿Cómo gano monedas?', 'Jugando, en misiones y con regalos de amigos (máximo 150). Sirven para cofres, armas, banners y equipo en la tienda.'],
    ['Compré un arma y no la veo', 'Entra a Armas para equiparla en su ranura, o desde Tienda → Armas pulsa equipar. Si no aparece, repórtalo como compra con tu ID.'],
    ['¿Cómo entro a una sala con código?', 'En Sala y modo de juego escribe el código que te compartieron y pulsa Unirse. Cada sala admite hasta 8 jugadores.'],
    ['No tengo internet, ¿puedo jugar?', 'Lo que necesita internet se bloquea sin conexión; solo queda lo jugable sin conexión y se sincroniza al volver la red.'],
    ['Olvidé mi contraseña o no puedo entrar', 'Verifica que tu correo esté confirmado y revisa spam. Si sigue, elige «Cuenta / inicio de sesión» y escribe desde el correo de tu cuenta.'],
    ['¿Cómo elijo mi insignia?', 'Donde sale «insignia» puedes ver las de tu cuenta y elegir cuál usar junto a tu nombre.'],
    ['El servidor dice que está lleno', 'El límite es de 100 jugadores conectados a la vez. Espera unos minutos y vuelve a intentar; arriba puedes ver el estado del servidor.']
  ];
  var API = (function () {
    var host = String(window.location.hostname || '').toLowerCase();
    if (['dead-horizon-isolated-web.onrender.com', 'dead-horizon-auth-staging.onrender.com',
      'dead-horizon-pr40-preview.onrender.com'].indexOf(host) >= 0) {
      return 'https://zombi-servidor-isolated-test.onrender.com';
    }
    try {
      var override = localStorage.getItem('deadHorizon.apiUrl');
      if (override) return String(override).replace(/\/$/, '');
    } catch (e) { /* sin almacenamiento */ }
    return 'https://zombi-servidor.onrender.com';
  })();
  var estadoServidor = 'sin consultar';
  var captura = null; // {file, nombre} adjunta al reporte

  function datosJugador() {
    var nick = (document.getElementById('lobby-nick') || {}).textContent || '';
    var id = (document.getElementById('lobby-id') || {}).textContent || '';
    var ver = (document.getElementById('build-tag') || {}).textContent || '';
    return { nick: nick.trim(), id: id.trim(), ver: ver.trim() };
  }

  function construirReporte(tipo, mensaje) {
    var d = datosJugador();
    var etiqueta = tipo;
    TIPOS.forEach(function (t) { if (t[0] === tipo) etiqueta = t[1]; });
    var asunto = '[Dead Horizon · Soporte] ' + etiqueta + (d.id ? ' · ' + d.id : '');
    var cuerpo = [
      'Hola, equipo de Dead Horizon:', '',
      'Tipo de problema: ' + etiqueta,
      'Jugador: ' + (d.nick || '(sin sesión)'),
      'ID de jugador: ' + (d.id || '(sin sesión)'),
      'Versión del juego: ' + (d.ver || 'desconocida'),
      'Estado del servidor: ' + estadoServidor,
      'Captura adjunta: ' + (captura ? captura.nombre : 'ninguna'), '',
      'Mi problema:', mensaje || '(escribe aquí qué pasó)', '',
      '— Enviado desde el soporte dentro del juego'
    ].join('\n');
    return { asunto: asunto, cuerpo: cuerpo };
  }

  function abrir() {
    cerrar();
    var d = datosJugador();
    var fondo = document.createElement('div');
    fondo.id = 'dh-support';
    fondo.setAttribute('role', 'dialog');
    fondo.setAttribute('aria-label', 'Soporte de Dead Horizon');
    fondo.style.cssText = 'position:fixed;inset:0;z-index:99990;background:rgba(4,8,6,.88);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;';
    var opciones = TIPOS.map(function (t) {
      return '<option value="' + t[0] + '">' + t[1] + '</option>';
    }).join('');
    var faq = FAQ.map(function (f) {
      return '<details style="margin:6px 0;"><summary style="cursor:pointer;color:#c7ff3d;font-size:13px;">' + f[0] + '</summary>' +
        '<p style="margin:4px 0 8px;font-size:12px;color:#cfd8cc;line-height:1.45;">' + f[1] + '</p></details>';
    }).join('');
    fondo.innerHTML =
      '<div style="width:min(560px,96vw);max-height:94vh;overflow:auto;background:linear-gradient(180deg,#14201a,#0a120e);border:1px solid rgba(199,255,61,.45);border-radius:14px;padding:16px 18px;color:#e8f0e4;font-family:inherit;box-sizing:border-box;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
      '<h2 style="margin:0;font-size:19px;letter-spacing:1px;color:#ffd453;">✉ SOPORTE</h2>' +
      '<span style="font-size:11px;color:#9fb39a;">Dead Horizon</span>' +
      '<button id="dh-sup-close" type="button" aria-label="Cerrar soporte" style="margin-left:auto;background:none;border:1px solid rgba(255,255,255,.3);color:#fff;border-radius:8px;width:34px;height:34px;font-size:16px;cursor:pointer;">✕</button></div>' +
      '<p style="font-size:13px;line-height:1.5;color:#cfd8cc;">¿Problemas con tu cuenta, un baneo, una compra o un error? Escríbenos a ' +
      '<a href="mailto:' + EMAIL + '" style="color:#c7ff3d;font-weight:700;">' + EMAIL + '</a> ' +
      '<button id="dh-sup-copy-mail" type="button" style="background:#1d2f24;color:#c7ff3d;border:1px solid rgba(199,255,61,.4);border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;">Copiar correo</button></p>' +
      '<p style="font-size:11px;color:#ffb3a7;">▲ Nunca compartas tu contraseña. El equipo de Dead Horizon jamás te la pedirá por correo.</p>' +
      '<label style="display:block;font-size:12px;color:#9fb39a;margin-top:10px;">Tipo de problema' +
      '<select id="dh-sup-tipo" style="display:block;width:100%;margin-top:4px;padding:9px;border-radius:8px;background:#0d1712;color:#fff;border:1px solid rgba(255,255,255,.25);font-size:14px;">' + opciones + '</select></label>' +
      '<label style="display:block;font-size:12px;color:#9fb39a;margin-top:10px;">Cuéntanos qué pasó' +
      '<textarea id="dh-sup-msg" rows="4" maxlength="1500" placeholder="Ejemplo: ayer compré un arma en la tienda y no aparece en mi colección…" style="display:block;width:100%;margin-top:4px;padding:9px;border-radius:8px;background:#0d1712;color:#fff;border:1px solid rgba(255,255,255,.25);font-size:14px;box-sizing:border-box;resize:vertical;"></textarea></label>' +
      '<p style="font-size:11px;color:#8c9d8c;">Se adjuntan solos tu jugador (' + (d.nick || 'sin sesión') + '), tu ID (' + (d.id || '—') + ') y la versión del juego.</p>' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px;background:#0d1712;border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:9px 11px;">' +
      '<span style="font-size:12px;color:#9fb39a;">● ESTADO DEL SERVIDOR</span>' +
      '<span id="dh-sup-server" style="font-size:12px;color:#cfd8cc;">Consultando…</span>' +
      '<button id="dh-sup-server-refresh" type="button" style="margin-left:auto;background:#1d2f24;color:#c7ff3d;border:1px solid rgba(199,255,61,.4);border-radius:6px;padding:4px 10px;font-size:11px;cursor:pointer;">Actualizar</button></div>' +
      '<label style="display:block;font-size:12px;color:#9fb39a;margin-top:10px;">Captura del problema (opcional)' +
      '<input id="dh-sup-file" type="file" accept="image/*" style="display:block;width:100%;margin-top:4px;padding:8px;border-radius:8px;background:#0d1712;color:#fff;border:1px solid rgba(255,255,255,.25);font-size:13px;box-sizing:border-box;"></label>' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px;">' +
      '<button id="dh-sup-shot" type="button" style="background:#1d2f24;color:#e8f0e4;border:1px solid rgba(255,255,255,.3);border-radius:8px;padding:8px 12px;font-size:12px;cursor:pointer;">◎ Capturar pantalla del juego</button>' +
      '<span id="dh-sup-file-name" style="font-size:11px;color:#8c9d8c;">Sin captura. Al enviar por correo, adjúntala si tu correo lo pide.</span></div>' +
      '<img id="dh-sup-preview" alt="Vista previa de la captura" style="display:none;max-width:100%;max-height:180px;border-radius:10px;margin-top:8px;border:1px solid rgba(255,255,255,.25);">' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
      '<button id="dh-sup-send" type="button" style="flex:1;min-width:180px;background:#c7ff3d;color:#0a120e;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:14px;cursor:pointer;">✉ ENVIAR POR CORREO</button>' +
      '<button id="dh-sup-copy" type="button" style="background:#1d2f24;color:#e8f0e4;border:1px solid rgba(255,255,255,.3);border-radius:10px;padding:12px;font-size:13px;cursor:pointer;">Copiar reporte</button></div>' +
      '<p id="dh-sup-aviso" style="font-size:12px;color:#c7ff3d;min-height:16px;margin:8px 0 0;"></p>' +
      '<h3 style="font-size:13px;color:#ffd453;margin:14px 0 4px;letter-spacing:1px;">PREGUNTAS FRECUENTES</h3>' + faq +
      '</div>';
    document.body.appendChild(fondo);

    function aviso(txt) { document.getElementById('dh-sup-aviso').textContent = txt; }
    function pintarCaptura() {
      var nombre = document.getElementById('dh-sup-file-name');
      var prev = document.getElementById('dh-sup-preview');
      if (!captura) { nombre.textContent = 'Sin captura.'; prev.style.display = 'none'; return; }
      nombre.textContent = '● Captura lista: ' + captura.nombre;
      try { prev.src = URL.createObjectURL(captura.file); prev.style.display = 'block'; } catch (e) { prev.style.display = 'none'; }
    }
    document.getElementById('dh-sup-file').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) { aviso('▲ La captura debe ser una imagen.'); return; }
      if (f.size > 10 * 1024 * 1024) { aviso('▲ La captura pesa más de 10 MB; elige una más ligera.'); return; }
      captura = { file: f, nombre: f.name };
      pintarCaptura();
    });
    document.getElementById('dh-sup-shot').addEventListener('click', function () {
      var canvas = document.querySelector('canvas');
      if (!canvas || !canvas.toBlob) { aviso('▲ No hay pantalla del juego para capturar; sube una captura de tu teléfono.'); return; }
      try {
        canvas.toBlob(function (blob) {
          if (!blob) { aviso('▲ No se pudo capturar; sube una captura de tu teléfono.'); return; }
          var nombre = 'dead-horizon-captura.png';
          captura = { file: new File([blob], nombre, { type: 'image/png' }), nombre: nombre };
          pintarCaptura();
          aviso('● Captura del juego lista para adjuntar.');
        }, 'image/png');
      } catch (e) { aviso('▲ No se pudo capturar; sube una captura de tu teléfono.'); }
    });
    function consultarServidor() {
      var el = document.getElementById('dh-sup-server');
      if (!el) return;
      el.textContent = 'Consultando…';
      var t0 = Date.now();
      var ctl = ('AbortController' in window) ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, 8000) : null;
      fetch(API + '/api/health', { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json(); })
        .then(function (h) {
          if (timer) clearTimeout(timer);
          var ms = Date.now() - t0;
          var lleno = h.maxPlayers && h.players >= h.maxPlayers;
          estadoServidor = (h.status === 'online' ? 'en línea' : h.status) +
            ' · jugadores ' + h.players + '/' + h.maxPlayers +
            ' · base de datos ' + (h.database === 'ready' ? 'lista' : h.database) + ' · ' + ms + ' ms';
          el.innerHTML = '<b style="color:' + (lleno ? '#ffd453' : '#c7ff3d') + '">' +
            (lleno ? '▲ Lleno' : '● En línea') + '</b> · ' + h.players + '/' + h.maxPlayers +
            ' jugadores · base de datos ' + (h.database === 'ready' ? 'lista' : h.database) + ' · ' + ms + ' ms';
        })
        .catch(function () {
          if (timer) clearTimeout(timer);
          estadoServidor = 'sin respuesta (revisa tu internet)';
          el.innerHTML = '<b style="color:#ffb3a7;">▲ Sin respuesta</b> · revisa tu internet o inténtalo en unos minutos';
        });
    }
    document.getElementById('dh-sup-server-refresh').addEventListener('click', consultarServidor);
    consultarServidor();
    fondo.addEventListener('click', function (e) { if (e.target === fondo) cerrar(); });
    document.getElementById('dh-sup-close').addEventListener('click', cerrar);
    document.getElementById('dh-sup-copy-mail').addEventListener('click', function () {
      copiar(EMAIL).then(function () { aviso('● Correo copiado: ' + EMAIL); });
    });
    document.getElementById('dh-sup-copy').addEventListener('click', function () {
      var r = construirReporte(document.getElementById('dh-sup-tipo').value,
        document.getElementById('dh-sup-msg').value.trim());
      copiar('Para: ' + EMAIL + '\nAsunto: ' + r.asunto + '\n\n' + r.cuerpo)
        .then(function () { aviso('● Reporte copiado. Pégalo en un correo a ' + EMAIL); });
    });
    document.getElementById('dh-sup-send').addEventListener('click', function () {
      var msg = document.getElementById('dh-sup-msg').value.trim();
      if (!msg) { aviso('▲ Escribe primero qué pasó para poder ayudarte.'); return; }
      var r = construirReporte(document.getElementById('dh-sup-tipo').value, msg);
      if (captura && navigator.canShare && navigator.share) {
        var datos = { title: r.asunto, text: 'Para: ' + EMAIL + '\n\n' + r.cuerpo, files: [captura.file] };
        if (navigator.canShare(datos)) {
          navigator.share(datos).then(function () {
            aviso('● Elige tu correo y envíalo a ' + EMAIL + ' con la captura adjunta.');
          }).catch(function () { /* cancelado por el jugador */ });
          return;
        }
      }
      window.location.href = 'mailto:' + EMAIL +
        '?subject=' + encodeURIComponent(r.asunto) +
        '&body=' + encodeURIComponent(r.cuerpo);
      aviso(captura ? '● Se abrió tu correo: adjunta la captura (' + captura.nombre + ') y pulsa enviar.' : '● Se abrió tu correo con el reporte listo. Solo pulsa enviar.');
    });
  }

  function copiar(texto) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(texto).catch(function () { return copiarViejo(texto); });
    }
    return Promise.resolve(copiarViejo(texto));
  }
  function copiarViejo(texto) {
    var ta = document.createElement('textarea');
    ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* sin portapapeles */ }
    ta.remove();
  }

  function cerrar() {
    var el = document.getElementById('dh-support');
    if (el) el.remove();
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#btn-support')) abrir();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') cerrar();
  });

  window.DHSupport = { abrir: abrir, cerrar: cerrar, email: EMAIL, construirReporte: construirReporte };
})();
