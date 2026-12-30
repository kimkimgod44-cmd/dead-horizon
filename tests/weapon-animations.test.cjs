const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const player = fs.readFileSync(path.join(__dirname, '../js/player.js'), 'utf8');
const main = fs.readFileSync(path.join(__dirname, '../js/main.js'), 'utf8');
const weapons = fs.readFileSync(path.join(__dirname, '../js/weapons.js'), 'utf8');
const melee = fs.readFileSync(path.join(__dirname, '../js/melee.js'), 'utf8');
test('animaciones por tipo de arma: sostener, apuntar, disparar, recargar, cambiar', () => {
  for (const cls of ['Pistola','Subfusil','Fusil','Escopeta','Francotirador','Ametralladora','Cuerpo a cuerpo'])
    assert.ok(player.includes(`'${cls}'`), cls);
  for (const token of ['WEAPON_POSES','applyHoldPose','applyReloadPose','setWeaponClass','cycleTimer'])
    assert.ok(player.includes(token), token);
  // recargas distintas: cartucho a cartucho, cerrojo, caja/cinta, corredera
  for (const token of ['Cartucho a cartucho','cerrojo','caja/cinta','corredera','bomba'])
    assert.ok(player.toLowerCase().includes(token.toLowerCase()), token);
  // el apuntado de la mira llega al personaje y la clase se informa al equipar
  assert.ok(main.includes('this.player.aiming'));
  assert.ok(main.includes('weaponPose().draw'));
  assert.ok(weapons.includes('setWeaponClass(this.current.class'));
  assert.ok(melee.includes("setWeaponClass('Cuerpo a cuerpo'"));
});
test('detalle y realismo: piezas moviles del arma y casquillo', () => {
  const kit = fs.readFileSync(path.join(__dirname, '../js/pixel-arsenal.js'), 'utf8');
  for (const token of ["part('slide'","part('pump'","part('bolt'","part('magazine'","part('belt'","part('charge'","part('shell'",
    'Puerto de expulsión','selector de fuego','Guardamonte','Freno de boca','correa','Bípode','Guardamanos ventilado','Empuñadura estriada'])
    assert.ok(kit.includes(token), token);
  // escopeta sin riel/alza optica: solo punto de mira
  assert.ok(kit.includes("cls !== 'Escopeta'"));
  for (const token of ['animateWeaponParts','curlFingers','Casquillo expulsado','balanceo'])
    assert.ok(player.toLowerCase().includes(token.toLowerCase()), token);
  assert.ok(weapons.includes('weaponParts'));
});
test('agarre: ancla con cañón al frente y poses medidas por clase', () => {
  // Con -PI/2 el cañón apuntaba hacia atrás y el arma quedaba boca abajo.
  assert.ok(player.includes('weaponMount.rotation.set(Math.PI/2,0,0)'));
  assert.ok(!player.includes('weaponMount.rotation.set(-Math.PI/2'));
  for (const token of ['yawR', 'yawL', 'torsoY:0.55', 'mount:[0,-0.29,0.28]'])
    assert.ok(player.includes(token), token);
  // Leo/Kai/Aria/Elfa conservan su modelo: el GLB genérico no les quita las poses
  assert.ok(player.includes('parts?.v7) return false'));
});
test('sin arma: guardar a manos vacías y mismas animaciones', () => {
  const index = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  for (const token of ['setUnarmed', 'applyUnarmedPose', 'applyFistGuard', 'relaxFingers', "'holster'"])
    assert.ok(player.includes(token), token);
  for (const token of ['holstered', 'holster()', 'drawCurrent()', 'data.holstered === true'])
    assert.ok(weapons.includes(token), token);
  // sin arma no se dispara, no se recarga aire y no se apunta con mira
  assert.ok(weapons.includes('!this.holstered && this.cooldown'));
  assert.ok(weapons.includes('if (this.holstered) return false; // sin arma'));
  for (const token of ['toggleUnarmed', 'unarmedNow', 'fistAttack', 'Manos vacías', 'data-unarmed'])
    assert.ok(main.includes(token) || index.includes(token), token);
  assert.ok(index.includes('data-unarmed="1"'));
  // cuerpo a cuerpo centrado en la palma y hoja al frente
  assert.ok(melee.includes('Math.PI, 0') && melee.includes('gripZ'));
});
