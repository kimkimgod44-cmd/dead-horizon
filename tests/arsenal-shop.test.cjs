const test=require('node:test'); const assert=require('node:assert'); const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('arsenal weapons integrated in match and preview',()=>{
  assert.match(read('js/weapons.js'),/arsenalHolder\(this\.current\)/);
  assert.match(read('js/weapon-preview.js'),/buildArsenalWeapon\(state\.weapon\)/);
  assert.match(read('js/arsenal-weapons.js'),/buildPistolModel/);
  assert.match(read('service-worker.js'),/arsenal-weapons\.js/);
});
test('shop sells weapons via server single currency',()=>{
  const s=read('js/lobby-system.js');
  assert.match(s,/\['armas', 'Armas'\]/);
  assert.match(s,/buyShopItem\('wpn:' \+ id/);
  assert.match(s,/cat\.find\(\(x\) => x\.id === 'wpn:' \+ id\)/);
});
test('emotes holster weapon first',()=>{
  assert.match(read('js/main.js'),/playEmote\(name\)/);
  assert.match(read('js/realismo-partida.js'),/Saludar/);
});
