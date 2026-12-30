const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('sin scripts dorados que escaneen botones',()=>{
  const h=read('index.html');
  for(const f of ['js/gold-232.js','js/gold-icons-yumi.js','js/gold-menus-yumi.js']) assert.ok(!h.includes(f),f);
  assert.ok(!read('service-worker.js').includes('gold-232'));
});
test('daily reward can always be closed, even after claim error',()=>{
  const u=read('js/ux-pack.js');
  assert.match(u,/ff-daily-close/); assert.match(u,/ff-daily-later/);
  assert.match(u,/ev\.target === el/); assert.match(u,/msg\.hidden = false/);
  assert.match(u,/YA RECLAMADO/);
});
