const test=require('node:test');const assert=require('node:assert');const fs=require('fs');
const read=p=>fs.readFileSync(p,'utf8');
test('tooltip desarrollador no dice cuenta verificada',()=>{
 const s=read('js/avatars.js');
 assert.match(s,/data-badge="developer"/);
 assert.match(s,/data-badge="verified"/);
 assert.match(s,/<b>Desarrollador<\/b><span>Este jugador es desarrollador de Dead Horizon\.<\/span>/);
 assert.match(s,/badge\.dataset\.badge === 'developer'/);
});
test('versión 203',()=>{
 assert.match(read('index.html'),/Versión 203/);
 assert.match(read('service-worker.js'),/dh-v62-203/);
});
