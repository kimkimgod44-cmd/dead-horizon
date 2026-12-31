const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const root=path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('iconos: ::before nunca en botones con estructura (no recorta texto)',()=>{
  const s=read('js/ui-icons-pro.js');
  assert.match(s,/dh-icon-i/);                       // icono dentro del hueco <i>
  assert.match(s,/b\.children\.length&&!\(b\.children\.length===1/); // estructura = sin ::before
  assert.ok(!s.includes("e.style.display='none'"));  // ya no esconde el <i>
  assert.match(s,/touch-btn/);                       // HUD táctil intacto
});
test('CSS botones: icono 20px, hueco <i> acotado, chips sin desbordar',()=>{
  const c=read('css/buttons-clean-2026.css');
  assert.match(c,/width:20px!important;height:20px!important/);
  assert.match(c,/i\.dh-icon-i/);assert.match(c,/lb-chip\.dh-gold232/);
  assert.ok(!/width:34px!important;height:34px!important;margin-right:8px/.test(c));
});
test('personaje lobby: Leo/Kai/Aria/Elfa v7, sin lavado de color',()=>{
  const lp=read('js/lobby-preview.js');
  assert.match(lp,/fighter_male: 'leo'/);assert.match(lp,/ACESFilmicToneMapping/);
  assert.ok(!lp.includes("1.25));\n      const key"));
  const css=read('css/lobby-pro.css');assert.ok(!css.includes('brightness(1.18)'));
  const ch=read('js/characters.js');assert.match(ch,/male_athletic: 'leo'/);
});
test('versión 200',()=>{
  assert.match(read('index.html'),/Versión 200/);
  assert.match(read('service-worker.js'),/dh-v62-200/);
});
