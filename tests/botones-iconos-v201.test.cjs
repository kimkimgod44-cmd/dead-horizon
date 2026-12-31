const test=require('node:test');const assert=require('node:assert');const fs=require('fs');
const read=p=>fs.readFileSync(p,'utf8');
test('ABRIR/MIRA no reviven en lobby',()=>{
 assert.doesNotMatch(read('css/buttons-clean-2026.css'),/button\.dh-gold232\{display:inline-flex!important/);
 assert.match(read('css/hud-v2.css'),/#loot-btn,#interior-prompt,#scope-exit/);
 assert.match(read('js/ui-icons-pro.js'),/b\.id==='loot-btn'/);
});
test('iconos visibles en hueco i',()=>{
 assert.match(read('js/ui-icons-pro.js'),/setProperty\('background-image',uri\(k\),'important'\)/);
});
test('sin repetidos: tienda/ruleta/pase ocultos, historial en columna',()=>{
 const s=read('js/lobby-pro.js');
 assert.match(s,/DUPLICADOS = \['dh-shop-btn', 'dh-extras-btn', 'dh-pass-btn'\]/);
 assert.match(s,/'dh-bhist-btn': \['▤', 'Historial'\]/);
});
test('versión 201',()=>{
 assert.match(read('index.html'),/Versión 201/);
 assert.match(read('service-worker.js'),/dh-v62-201/);
});
