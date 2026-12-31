const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const root=path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('SW no precarga CORE ni ASSETS_ALL al instalar',()=>{
  const sw=read('service-worker.js');
  const install=sw.slice(sw.indexOf("addEventListener('install'"),sw.indexOf("addEventListener('activate'"));
  assert.ok(!install.includes('CORE.map'));assert.ok(!install.includes('of ASSETS_ALL'));
  assert.match(sw,/dh-v62-2\d\d/);
});
test('iconos en tandas, no applyAll de golpe',()=>{
  const s=read('js/ui-icons-pro.js');assert.ok(!/\napplyAll\(\);/.test(s));assert.match(s,/requestIdleCallback/);
});
test('carga de módulos con respiro y versión 199',()=>{
  const h=read('index.html');assert.match(h,/Versión 2\d\d/);assert.match(h,/script\.onload = function\(\)\{ setTimeout/);
});
