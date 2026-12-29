// Dead Horizon - Realismo de partida v62.153
// 36 funciones reales, tick ligero (4 veces por segundo) y solo en partida.
// Sin emojis: simbolos ▲ ● ★ ◎ ♪. No toca cuentas, monedas ni progreso.
const G = () => window.__cloneXit;
const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));

const S = {
  temp: 36.6, hambre: 100, sed: 100, cansancio: 0, mojado: 0,
  calorArma: 0, fogataHasta: 0, ultimoPos: null, vel: 0,
  cdLluvia: 0, cdForraje: 0, cdRayo: 0, cdCharco: 0, cdLinterna: 0,
  cdAviso: 0, prevVy: 0, prevAmmo: null, lunaLlena: Math.random() < 0.25,
  comidaTimer: 0, iniciado: false
};
window.__dhRealismo = S;

let chip, btns;
function ui() {
  if (chip) return;
  chip = document.createElement('div');
  chip.id = 'dh-realismo';
  chip.style.cssText = 'position:fixed;left:8px;bottom:118px;z-index:54;display:none;flex-direction:column;gap:4px;font:700 11px system-ui,sans-serif;color:#eef5ea;pointer-events:none;max-width:46vw';
  chip.innerHTML = '<div id="dh-realismo-txt" style="background:rgba(8,12,10,.78);border:1px solid #2b4a3f;border-radius:8px;padding:5px 8px"></div><div id="dh-realismo-btns" style="display:flex;gap:4px;flex-wrap:wrap;pointer-events:auto"></div>';
  document.body.appendChild(chip);
  btns = chip.querySelector('#dh-realismo-btns');
}
function toast(g, t) { try { g.inventoryUI?.showToast(t, 2600); } catch (e) {} }
function boton(txt, fn) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = txt;
  b.style.cssText = 'background:#0d1815;color:#c7ff3d;border:1px solid #2b4a3f;border-radius:8px;padding:7px 10px;font:800 11px system-ui,sans-serif';
  b.onclick = fn; btns.appendChild(b);
}

function tick() {
  const g = G();
  if (!g || g.state !== 'playing' || !g.player?.alive) { if (chip) chip.style.display = 'none'; return; }
  ui(); chip.style.display = 'flex';
  const p = g.player, e = g.environment || {}, inv = g.inventory;
  const dt = 0.25, hora = e.time ?? 12;
  const noche = clamp(e.nightK ?? (hora < 6 || hora > 19 ? 1 : 0), 0, 1);
  const lluvia = clamp(e.rainAmount || 0, 0, 1), niebla = clamp(e.fogAmount || 0, 0, 1);
  const viento = Math.max(0, e.windMag || 0);

  // velocidad real del jugador
  if (S.ultimoPos && p.position) {
    const d = Math.hypot(p.position.x - S.ultimoPos.x, p.position.z - S.ultimoPos.z);
    S.vel = d / dt;
  }
  if (p.position) S.ultimoPos = { x: p.position.x, z: p.position.z };
  const corriendo = S.vel > 4.2, quieto = S.vel < 0.4;

  // 1 temperatura corporal  2 frio de madrugada  3 calor de mediodia
  const ambiente = 36.6 - noche * 1.1 - lluvia * 0.9 + (hora > 11 && hora < 16 ? 0.5 : 0)
    + (Date.now() < S.fogataHasta ? 1.6 : 0) - S.mojado * 0.004;
  S.temp += (ambiente - S.temp) * 0.02;
  // 4 mojarse con lluvia  5 secarse con sol/fogata
  S.mojado = clamp(S.mojado + (lluvia > 0.15 ? lluvia * 2.2 : -(noche ? 0.5 : 1.4) - (Date.now() < S.fogataHasta ? 3 : 0)) * dt, 0, 100);
  // 6 hambre gradual  7 sed gradual (mas con calor y corriendo)
  S.hambre = clamp(S.hambre - dt * (corriendo ? 0.055 : 0.03), 0, 100);
  S.sed = clamp(S.sed - dt * ((hora > 11 && hora < 16 ? 0.09 : 0.05) + (corriendo ? 0.06 : 0)), 0, 100);
  // 8 cansancio al correr  9 descanso quieto
  S.cansancio = clamp(S.cansancio + (corriendo ? dt * 1.6 : quieto ? -dt * 2.4 : -dt * 0.7), 0, 100);
  // 10 peso de mochila
  let peso = 0;
  try { for (const id of ['scrap','cloth','food','water','bandage','herbs','ammo_pistol','ammo_rifle','ammo_shotgun','fuel_can']) peso += inv?.count(id) || 0; } catch (err) {}
  const carga = clamp(peso / 90, 0, 0.35);
  // efectos sobre aguante y velocidad
  p.sprintMultiplier = clamp((p.sprintMultiplier || 1) * 0 + 1 - carga - S.cansancio / 500
    - (S.hambre < 25 ? 0.12 : 0) - (S.sed < 25 ? 0.12 : 0) - (S.temp < 35.8 ? 0.1 : 0), 0.55, 1.05);
  // 11 barro con lluvia: correr cansa mas
  if (lluvia > 0.3 && corriendo) p.stamina = Math.max(0, p.stamina - dt * 3);
  // 12 viento empuja leve
  if (viento > 1.6 && p.position) { p.position.x += Math.cos(e.windAngle || 0) * viento * 0.012; p.position.z += Math.sin(e.windAngle || 0) * viento * 0.012; }
  // 13 nadar cansa  14 agua enfria
  if (p.inWater) { p.stamina = Math.max(0, p.stamina - dt * 4); S.temp = Math.max(34.8, S.temp - dt * 0.05); S.mojado = 100; }
  // 15 dano por caida
  if (S.prevVy < -9 && p.grounded) { p.health = Math.max(1, p.health - Math.min(28, (-S.prevVy - 9) * 3)); toast(g, '▲ Caida dura: te lastimaste.'); }
  S.prevVy = p.velocityY || 0;
  // 16 hambre/sed extremas bajan salud despacio
  if (S.hambre <= 0 || S.sed <= 0) p.health = Math.max(1, p.health - dt * 0.35);

  // zombies: 17 noche mas rapidos  18 amanecer lentos  19 niebla los despista
  // 20 agachado sigilo  21 olor a sangre  22 luna llena los activa
  const zMult = 1 + noche * 0.14 + (S.lunaLlena && noche > 0.5 ? 0.08 : 0)
    - (hora > 5.5 && hora < 8 ? 0.12 : 0) - niebla * 0.16
    - (p.crouching ? 0.1 : 0) + (p.health < 35 ? 0.1 : 0);
  for (const z of (g.zombies?.zombies || [])) {
    if (z.state !== 'dead' && z.baseSpeed) z.speed = z.baseSpeed * clamp(zMult, 0.6, 1.35);
  }
  // 23 pasos corriendo hacen ruido  24 charcos en lluvia
  S.cdCharco -= dt;
  if (corriendo && S.cdCharco <= 0) {
    S.cdCharco = lluvia > 0.2 ? 1.2 : 2.4;
    try { g.zombies?.emitNoise(p.position.clone(), lluvia > 0.2 ? 14 : 9, 1, 'pasos'); } catch (err) {}
  }
  // 25 linterna de noche atrae miradas
  S.cdLinterna -= dt;
  if (g.flashlightOn && noche > 0.4 && S.cdLinterna <= 0) {
    S.cdLinterna = 6;
    try { g.zombies?.emitNoise(p.position.clone(), 11, 1, 'luz'); } catch (err) {}
  }
  // 26 rayos de tormenta atraen infectados lejos de ti
  S.cdRayo -= dt;
  if ((e.weather === 'storm' || lluvia > 0.8) && S.cdRayo <= 0 && Math.random() < 0.3) {
    S.cdRayo = 14;
    try {
      const lejos = p.position.clone(); lejos.x += 35; lejos.z -= 28;
      g.zombies?.emitNoise(lejos, 45, 3, 'trueno'); toast(g, '◎ Un trueno atrajo infectados lejos de aqui.');
    } catch (err) {}
  }
  // 27 aviso de infectados cerca (pajaros / silencio)
  S.cdAviso -= dt;
  let cerca = 0;
  for (const z of (g.zombies?.zombies || [])) {
    if (z.state !== 'dead' && z.model && p.position && z.model.position.distanceTo(p.position) < 22) cerca++;
  }
  if (cerca >= 4 && S.cdAviso <= 0) { S.cdAviso = 25; toast(g, `▲ Silencio raro: ${cerca} infectados cerca.`); }

  // armas: 28 se calienta al disparar  29 se enfria  30 dispersion por calor/correr
  // 31 punteria fina quieto y agachado  32 manos frias recargan lento
  const w = g.weapons, ammo = w?.current?.ammo;
  if (S.prevAmmo != null && ammo != null && ammo < S.prevAmmo) S.calorArma = clamp(S.calorArma + (S.prevAmmo - ammo) * 7, 0, 100);
  S.prevAmmo = ammo;
  S.calorArma = clamp(S.calorArma - dt * (lluvia > 0.2 ? 9 : 5), 0, 100);
  try {
    const st = w?.currentStats;
    if (st && Number.isFinite(st.spread)) {
      st.spread *= 1 + S.calorArma / 220 + (corriendo ? 0.35 : 0) - (quieto && p.crouching ? 0.18 : 0);
    }
    if (w?.isReloading && S.temp < 35.9 && !w._dhFrio) { w._dhFrio = true; w.reloadTimer *= 1.35; }
    if (!w?.isReloading) w._dhFrio = false;
  } catch (err) {}

  // 33 comida se echa a perder con el tiempo (muy lento, aviso previo)
  S.comidaTimer += dt;
  if (S.comidaTimer > 1500) {
    S.comidaTimer = 0;
    try { if ((inv?.count('food') || 0) > 1) { inv.removeItem('food', 1); toast(g, '● Una racion se echo a perder.'); } } catch (err) {}
  }

  // HUD compacto + acciones contextuales
  const avisos = [];
  if (S.temp < 35.8) avisos.push('▲ FRIO');
  if (S.mojado > 55) avisos.push('● MOJADO');
  if (S.hambre < 30) avisos.push('● HAMBRE');
  if (S.sed < 30) avisos.push('● SED');
  if (S.cansancio > 70) avisos.push('▲ CANSANCIO');
  if (S.calorArma > 65) avisos.push('★ ARMA CALIENTE');
  if (S.lunaLlena && noche > 0.5) avisos.push('◎ LUNA LLENA');
  chip.querySelector('#dh-realismo-txt').textContent =
    `${Math.floor(hora)}:${String(Math.floor((hora % 1) * 60)).padStart(2, '0')} · ${S.temp.toFixed(1)}° · Hambre ${Math.round(S.hambre)} · Sed ${Math.round(S.sed)}${avisos.length ? ' · ' + avisos.join(' ') : ''}`;

  btns.innerHTML = '';
  S.cdLluvia -= dt; S.cdForraje -= dt;
  // 34 recolectar agua de lluvia
  if (lluvia > 0.25 && S.cdLluvia <= 0) boton('● Recoger lluvia', () => {
    S.cdLluvia = 45; try { inv.addItem('water', 1); toast(g, '● Recogiste agua de lluvia.'); } catch (err) {}
  });
  // 35 forrajear hierbas
  if (S.cdForraje <= 0 && !p.inWater) boton('▲ Forrajear', () => {
    S.cdForraje = 60;
    if (Math.random() < 0.55) { try { inv.addItem('herbs', 1); toast(g, '▲ Encontraste hierbas.'); } catch (err) {} }
    else toast(g, '▲ Nada util por aqui.');
    try { g.zombies?.emitNoise(p.position.clone(), 7, 1, 'forraje'); } catch (err) {}
  });
  // 36 fogata con chatarra y tela: calienta y seca
  if (Date.now() >= S.fogataHasta) boton('★ Fogata', () => {
    try {
      if ((inv.count('scrap') || 0) >= 2 && (inv.count('cloth') || 0) >= 1) {
        inv.removeItem('scrap', 2); inv.removeItem('cloth', 1);
        S.fogataHasta = Date.now() + 180000; toast(g, '★ Fogata encendida: calienta y seca.');
        g.zombies?.emitNoise(p.position.clone(), 16, 1, 'fogata');
      } else toast(g, 'Fogata: necesitas 2 chatarra y 1 tela.');
    } catch (err) {}
  });
  // comer / beber desde el chip
  if (S.hambre < 70) boton('● Comer', () => {
    try { if (inv.count('food') > 0) { inv.removeItem('food', 1); S.hambre = clamp(S.hambre + 55, 0, 100); toast(g, '● Comiste una racion.'); } else toast(g, 'No tienes comida.'); } catch (err) {}
  });
  if (S.sed < 70) boton('● Beber', () => {
    try { if (inv.count('water') > 0) { inv.removeItem('water', 1); S.sed = clamp(S.sed + 60, 0, 100); toast(g, '● Bebiste agua.'); } else toast(g, 'No tienes agua.'); } catch (err) {}
  });
}

setInterval(() => { try { tick(); } catch (e) {} }, 250);
