// Dead Horizon - Precalentado en segundo plano: compila materiales y efectos DESPUÉS de iniciar sesión,
// sin bloquear la pantalla (evita el congelamiento del primer disparo, de la linterna y de las casas)
import * as THREE from 'three';

export function initWarmup(game) {
  const r = game.renderer, scene = game.scene, cam = game.camera;
  if (!r || !scene || !cam || game._warmed) return;
  game._warmed = true;
  const modal = document.getElementById('modal-auth');
  if (modal) {
    const upd = () => { game._authBlock = !modal.classList.contains('hidden') && getComputedStyle(modal).display !== 'none'; };
    new MutationObserver(upd).observe(modal, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    upd();
  }
  const idleAudio = () => {
    const run = () => { try { if (game.spatial && !game.spatial.ready) game.spatial.init(); } catch (e) { /* sin audio */ } };
    setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(run, { timeout: 4000 }) : run()), 1500);
  };
  window.addEventListener('pointerdown', idleAudio, { once: true, capture: true });
  // El precalentado compilaba todos los materiales con las luces encendidas justo al iniciar sesión: en teléfonos y visores web débiles congelaba el juego.
  // Queda apagado; solo se activa con localStorage 'dh.warmup' = '1'.
  let on = false;
  try { on = localStorage.getItem('dh.warmup') === '1'; } catch (e) { /* sin almacenamiento */ }
  if (on) run(game).catch(() => { /* sin precalentado */ });
}

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

async function run(game) {
  const r = game.renderer, scene = game.scene, cam = game.camera;
  while (game._authBlock) await sleep(400);
  await sleep(1200);
  const compile = async () => {
    try { if (r.compileAsync) await r.compileAsync(scene, cam); else r.compile(scene, cam); } catch (e) { /* sin compilación */ }
    await sleep(60);
  };
  const stage = [];
  try { game._getMuzzleLight && game._getMuzzleLight(); } catch (e) { /* sin luz */ }
  try { game.initFlashlight && game.initFlashlight(); } catch (e) { /* sin linterna */ }
  await compile();
  try {
    const f = game.flashlight;
    if (f) { stage.push([f.main, f.main.visible], [f.fill, f.fill.visible], [f.beam, f.beam.visible]); f.main.visible = f.fill.visible = true; f.beam.visible = true; await compile(); }
  } catch (e) { /* sin linterna */ }
  try {
    const room = game.interiors && game.interiors.room;
    if (room && room.light) { stage.push([room.light, room.light.visible]); room.light.visible = true; await compile(); }
  } catch (e) { /* sin casa */ }
  for (const [o, v] of stage) o.visible = v;
  const tmp = new THREE.Group(); tmp.position.set(0, -300, 0); scene.add(tmp);
  try {
    tmp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: '#ffd18a', transparent: true, opacity: 0.82 })));
  } catch (e) { /* sin línea */ }
  const p = new THREE.Vector3(0, -300, 0);
  for (const fn of [() => game.effects.impactBurst(p, 'concrete'), () => game.effects.impactBurst(p, 'metal'), () => game.effects.bloodBurst(p, false), () => game.effects.damageNumber(p, 10, false, 'torso')]) {
    try { fn(); } catch (e) { /* sin efecto */ }
  }
  await compile();
  setTimeout(() => { scene.remove(tmp); tmp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }, 1500);
}
