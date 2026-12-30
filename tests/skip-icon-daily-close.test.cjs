const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('skip loading/cinematic uses skip-forward icon, not jump',()=>{
  const g=read('js/gold-232.js'); assert.match(g,/ux-ld-skip\|btn-skip-cinematic\|saltar cinematica\/i,'skip'/);
  assert.ok(g.indexOf("'skip'")<g.indexOf("[/saltar/i,'up']"));
  const y=read('js/gold-icons-yumi.js'); assert.match(y,/ux-ld-skip\|btn-skip-cinematic\|saltar cinematica\/i,'siguiente'/);
});
test('daily reward can always be closed, even after claim error',()=>{
  const u=read('js/ux-pack.js');
  assert.match(u,/ff-daily-close/); assert.match(u,/ff-daily-later/);
  assert.match(u,/ev\.target === el/); assert.match(u,/msg\.hidden = false/);
  assert.match(u,/YA RECLAMADO/);
});
