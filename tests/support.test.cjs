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
