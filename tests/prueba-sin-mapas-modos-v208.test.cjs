const fs=require('fs');const assert=require('assert');
const read=p=>fs.readFileSync(__dirname+'/../'+p,'utf8');
const index=read('index.html');
assert(index.includes('__DH_TEST_NO_MAPS_MODES'));
assert(index.includes("dead-horizon-web-test"));
assert(index.includes('Versión 208'));
for(const p of ['js/game-modes.js','js/ux-lobby-ff.js','js/lobby-pro.js','js/ux-pack.js','js/ux-room-map.js'])
  assert(read(p).includes('__DH_TEST_NO_MAPS_MODES'),p);
assert(read('js/terrain.js').includes('dead-horizon-web-test'));
assert(read('service-worker.js').includes('dh-v62-208'));
console.log('prueba sin mapas ni modos v208 ok');
