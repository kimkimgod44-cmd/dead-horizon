'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');

test('Inventario, Mapa y Partidas no actualizan el mundo detrás (v62.190)', () => {
  const update = main.slice(main.indexOf('  update(dt) {'), main.indexOf('  animate() {'));
  const cut = update.indexOf("this.state === 'inventory' || this.state === 'map' || this.state === 'saves'");
  assert.ok(cut > -1, 'corte de update presente');
  // El corte va antes de actualizar entorno/mundo/zombis.
  assert.ok(cut < update.indexOf('this.environment.update'));
  assert.ok(cut < update.indexOf('this.world.update'));
  // Pero la presencia multijugador y la música siguen vivas con el panel abierto.
  const block = update.slice(cut, cut + 700);
  assert.ok(block.includes('this.multiplayer.update(dt)'));
  assert.ok(block.includes('this.music.update(dt, false)'));
});

test('Pausa e interfaces opacas no redibujan el mundo detrás', () => {
  const animate = main.slice(main.indexOf('  animate() {'), main.indexOf('  reportRuntimeError'));
  const cut = animate.indexOf("this.state === 'paused'");
  assert.ok(cut > -1, 'pausa en el corte de render');
  for (const st of ['inventory', 'map', 'saves']) {
    assert.ok(animate.includes(`this.state === '${st}'`), st);
  }
  assert.ok(cut < animate.indexOf('this.renderer.render'), 'corte antes de render');
});

test('perfil de otro jugador entra en el corte de render del menú', () => {
  const animate = main.slice(main.indexOf('  animate() {'), main.indexOf('  reportRuntimeError'));
  assert.ok(animate.includes("'.panel-screen.active, #screen-profile2.active'"));
  // Sin tocar su fondo: no se le añade panel-screen en ux-pack.
  const ux = fs.readFileSync(path.join(root, 'js/ux-pack.js'), 'utf8');
  assert.ok(ux.includes("sec.className = 'screen p2-screen'"));
});
