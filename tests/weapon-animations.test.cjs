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
