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
