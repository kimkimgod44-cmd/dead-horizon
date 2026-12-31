const test=require('node:test');const assert=require('node:assert');const fs=require('fs');
const read=p=>fs.readFileSync(p,'utf8');
test('insignias dicen USAR y el clic es delegado con guardado en servidor',()=>{
 const s=read('js/ux-pack.js');
 assert.match(s,/badge-use-btn/); assert.match(s,/'USANDO' : 'USAR'/); assert.doesNotMatch(s,/data-badge-choice[^>]*>EQUIPAR/);
 assert.match(s,/card\.addEventListener\('click'/); assert.match(s,/\/api\/profile\/badge/);
 assert.match(read('css/lobby-pro.css'),/badge-use-btn\{pointer-events:auto!important/);
});
test('versión 205',()=>{assert.match(read('index.html'),/Versión 205/);assert.match(read('service-worker.js'),/dh-v62-205/);});
