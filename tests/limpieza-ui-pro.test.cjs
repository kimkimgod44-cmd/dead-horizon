'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('sin portada ni tienda vieja ocultas; arranque directo sigue', () => {
  const html = read('index.html');
  assert.ok(!html.includes('dh-landing'));
  assert.ok(!html.includes('shop-legacy'));
  assert.ok(html.includes('id="btn-web"'));
  assert.ok(html.includes('id="btn-login-web"'));
  assert.ok(html.includes("dispatchEvent(new Event('dh:game-launch'))"));
});

test('tienda nueva con datos directos: cofres, banners, equipo y armas', () => {
  const lobby = read('js/lobby-system.js');
  assert.ok(!lobby.includes('_renderShopLegacy'));
  assert.ok(lobby.includes('_prepareShop()'));
  assert.ok(lobby.includes('_openCrate('));
  assert.ok(lobby.includes('_buyBanner('));
  assert.ok(lobby.includes('_gearItems()'));
});

test('UI PRO de Perplexity sin pisar botones dorados de Yumi', () => {
  const html = read('index.html');
  assert.ok(html.indexOf('js/gold-menus-yumi.js') < html.indexOf('js/ui-icons-pro.js'));
  assert.ok(html.includes('css/ui-pro-2026.css'));
  const icons = read('js/ui-icons-pro.js');
  assert.ok(icons.includes('b.dataset.dhPlate'));
  assert.ok(icons.includes('b.dataset.dhYumi'));
});

test('archivos muertos fuera y canciones intactas', () => {
  for (const p of ['assets/buttons', 'assets/scopes', 'gameplay-1.webp', 'config.json',
    'models/camion_abandonado.glb', 'assets/models/survivor.glb', 'js/car-profiles.js',
    'js/machine-audio.js', 'js/ux-combat-expansion.js', 'lobby-system.js']) {
    assert.ok(!fs.existsSync(path.join(root, p)), p);
  }
  assert.ok(fs.existsSync(path.join(root, 'audio/music/00_felices_fiestas_dead_horizon.mp3')));
});
