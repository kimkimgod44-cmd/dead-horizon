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
    ['El juego va con lag', 'Cierra y abre dos veces para cargar la versión nueva, o usa «Reiniciar / actualizar web» en Diagnóstico. Si sigue, repórtalo aquí con tu modelo de teléfono.']
  ];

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
      'Versión del juego: ' + (d.ver || 'desconocida'), '',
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
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
      '<button id="dh-sup-send" type="button" style="flex:1;min-width:180px;background:#c7ff3d;color:#0a120e;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:14px;cursor:pointer;">✉ ENVIAR POR CORREO</button>' +
      '<button id="dh-sup-copy" type="button" style="background:#1d2f24;color:#e8f0e4;border:1px solid rgba(255,255,255,.3);border-radius:10px;padding:12px;font-size:13px;cursor:pointer;">Copiar reporte</button></div>' +
      '<p id="dh-sup-aviso" style="font-size:12px;color:#c7ff3d;min-height:16px;margin:8px 0 0;"></p>' +
      '<h3 style="font-size:13px;color:#ffd453;margin:14px 0 4px;letter-spacing:1px;">RESPUESTAS RÁPIDAS</h3>' + faq +
      '</div>';
    document.body.appendChild(fondo);

    function aviso(txt) { document.getElementById('dh-sup-aviso').textContent = txt; }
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
      window.location.href = 'mailto:' + EMAIL +
        '?subject=' + encodeURIComponent(r.asunto) +
        '&body=' + encodeURIComponent(r.cuerpo);
      aviso('● Se abrió tu correo con el reporte listo. Solo pulsa enviar.');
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
