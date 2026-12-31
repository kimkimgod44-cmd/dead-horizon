const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const icons = fs.readFileSync(path.join(root, 'js/ui-icons-pro.js'), 'utf8');
const interiors = fs.readFileSync(path.join(root, 'js/interiors.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');

test('paso 2: iconos sin escaneo continuo ni characterData', () => {
  assert.match(index, /js\/ui-icons-pro\.js/);
  assert.match(sw, /dh-v62-195/);
  assert.match(sw, /\.\/js\/ui-icons-pro\.js/);
  assert.doesNotMatch(icons, /characterData\s*:\s*true/);
  assert.match(icons, /\},250\)/);
  assert.match(icons, /addedNodes/);
});

test('paso 2: no toca login, carga ni tarjetas de personaje', () => {
  assert.match(icons, /#modal-auth,#screen-loading,#screen-boot/);
  assert.match(icons, /btn-skip-cinematic/);
  assert.match(icons, /\.char-silhouette,img,canvas,video/);
  assert.match(icons, /banner-opt/);
});

test('interiores: muebles por tipo y cofre misterioso', () => {
  for (const t of ['casa', 'hospital', 'comisaria']) assert.match(interiors, new RegExp("'" + t + "'"));
  assert.match(interiors, /COFRE MISTERIOSO/);
  assert.match(interiors, /MYSTERY/);
  assert.match(interiors, /propGroups/);
  assert.match(interiors, /GUARANTEED/);
});

test('interiores: puerta real, paredes y salida solo por la puerta', () => {
  assert.match(interiors, /h\.doorZ - p\.z/);
  assert.match(interiors, /room\.x - 4\.9/);
  assert.match(interiors, /room\.z \+ 4\.55/);
  assert.doesNotMatch(interiors, /p\.z > this\.room\.z \+ 3\) this\.exit/);
});
