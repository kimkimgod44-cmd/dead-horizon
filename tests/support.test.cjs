const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const support = fs.readFileSync(path.join(root, 'js/support.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('soporte usa el correo oficial yuki93@muse.ai', () => {
  assert.match(support, /yuki93@muse\.ai/);
  assert.match(support, /mailto:/);
});

test('botón Soporte en el lobby y script cargado', () => {
  assert.match(index, /id="btn-support"[^>]*>✉ Soporte</);
  assert.match(index, /js\/support\.js/);
});

test('soporte cubre cuenta, baneo, compra, error y reporte', () => {
  for (const t of ['cuenta', 'baneo', 'compra', 'error', 'reporte']) {
    assert.match(support, new RegExp("'" + t + "'"));
  }
  assert.match(support, /Nunca compartas tu contraseña/);
});

test('soporte: captura adjunta con vista previa y compartir', () => {
  assert.match(support, /dh-sup-file/);
  assert.match(support, /accept="image\/\*"/);
  assert.match(support, /dh-sup-preview/);
  assert.match(support, /Capturar pantalla del juego/);
  assert.match(support, /navigator\.canShare/);
  assert.match(support, /Captura adjunta:/);
});

test('soporte: estado del servidor en vivo', () => {
  assert.match(support, /ESTADO DEL SERVIDOR/);
  assert.match(support, /\/api\/health/);
  assert.match(support, /maxPlayers/);
  assert.match(support, /Estado del servidor:/);
});

test('soporte: preguntas frecuentes completas', () => {
  assert.match(support, /PREGUNTAS FRECUENTES/);
  for (const q of ['¿Cómo gano monedas?', 'sala con código', 'Olvidé mi contraseña', 'servidor dice que está lleno']) {
    assert.ok(support.includes(q), q);
  }
});
