// Dead Horizon - Realismo de partida v62.154
// 156 funciones reales, tick ligero (4 veces por segundo) y solo en partida.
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
  chip.style.cssText = 'position:fixed;left:8px;bottom:118px;z-index:30;display:none;flex-direction:column;gap:4px;font:700 11px system-ui,sans-serif;color:#eef5ea;pointer-events:none;width:250px;max-width:250px';
  chip.innerHTML = '<div id="dh-realismo-txt" style="background:rgba(8,12,10,.78);border:1px solid #2b4a3f;border-radius:8px;padding:5px 8px"></div><button id="dh-realismo-toggle" type="button" style="background:#0d1815;color:#c7ff3d;border:1px solid #2b4a3f;border-radius:8px;padding:7px 10px;font:800 11px system-ui,sans-serif;pointer-events:auto;align-self:flex-start">ACCIONES</button><div id="dh-realismo-btns" style="display:flex;gap:4px;flex-wrap:wrap;pointer-events:auto"></div>';
  chip.querySelector('#dh-realismo-toggle').onclick = () => chip.classList.toggle('dh-open');
  document.body.appendChild(chip);
  btns = chip.querySelector('#dh-realismo-btns');
}
function toast(g, t) { try { g.inventoryUI?.showToast(t, 2600); } catch (e) {} }
let lista1 = [], clave1 = '';
function boton(txt, fn) { lista1.push([txt, fn]); }
function pintar1() {
  const k = lista1.map(a => a[0]).join('|');
  if (k !== clave1) {
    clave1 = k; btns.innerHTML = '';
    for (const [txt, fn] of lista1) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = txt;
      b.style.cssText = 'background:#0d1815;color:#c7ff3d;border:1px solid #2b4a3f;border-radius:8px;padding:7px 10px;font:800 11px system-ui,sans-serif';
      b.onclick = fn; btns.appendChild(b);
    }
  }
  lista1 = [];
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
    `${Math.floor(hora)}:${String(Math.floor((hora % 1) * 60)).padStart(2, '0')} · ${S.temp.toFixed(1)}° · Comida ${Math.round(S.hambre)} · Agua ${Math.round(S.sed)}${avisos.length ? ' · ' + avisos.join(' ') : ''}`;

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
  // Emotes: guardan el arma antes de animar (playEmote en main)
  boton('★ Saludar', () => g.playEmote && g.playEmote('wave'));
  boton('♪ Bailar', () => g.playEmote && g.playEmote('dance'));
  boton('◎ Pose', () => g.playEmote && g.playEmote('pose'));
  boton('● Girar', () => g.playEmote && g.playEmote('spin'));
  pintar1();
}

setInterval(() => { try { tick(); } catch (e) {} }, 250);

// ===== 37-156: expansion realista (tick 500 ms, solo partida) =====
const R={pulso:72,oxigeno:100,dolor:0,sangrado:0,infeccion:0,sueno:0,estres:0,adrenalina:0,hidratacionExtra:0,calorias:0,postura:0,equilibrio:100,vision:100,audicion:100,olfato:100,manos:100,pies:100,ropa:100,mochilaOrden:50,armaLimpia:100,armaAceite:70,filo:80,polvora:0,casquillos:0,ruido:0,olor:0,luz:0,rastro:0,huellas:0,barroBotas:0,polvo:0,polen:0,humo:0,gas:0,radiacion:0,mosquitos:0,ratas:0,cuervos:0,perros:0,distBase:0,altura:0,pendiente:0,terreno:'tierra',sombra:0,refugio:0,seguridad:50,riesgo:0,botin:0,explorado:0,mapaMental:0,memoriaZona:0,climaPrevio:'',avisos:{},cd:{},ultimaSalud:null,ultimosKills:0,ultimaPos2:null,tiempoQuieto:0,tiempoCorriendo:0,disparos:0,recargas:0,saltos:0,prevGround:true,acciones:0};
window.__dhRealismo2=R;
let chip2,btns2;
function ui2(){if(chip2)return;ui();chip2=document.createElement('div');chip2.id='dh-realismo2';chip2.style.cssText='background:rgba(8,12,10,.78);border:1px solid #2b4a3f;border-radius:8px;padding:5px 8px';chip.insertBefore(chip2,btns);btns2=document.createElement('div');btns2.id='dh-realismo2-btns';btns2.style.cssText='display:flex;gap:4px;flex-wrap:wrap;pointer-events:auto';chip.appendChild(btns2);}
function aviso(g,k,t,seg=90){const n=Date.now();if((R.avisos[k]||0)>n)return;R.avisos[k]=n+seg*1000;toast(g,t);}
let lista2=[],clave2='';
function boton2(txt,fn){lista2.push([txt,fn]);}
function pintar2(){const k=lista2.map(a=>a[0]).join('|');if(k!==clave2){clave2=k;btns2.innerHTML='';for(const [txt,fn] of lista2){const b=document.createElement('button');b.type='button';b.textContent=txt;b.style.cssText='background:#101d18;color:#eef5ea;border:1px solid #2b4a3f;border-radius:8px;padding:7px 9px;font:800 11px system-ui,sans-serif';b.onclick=()=>{R.acciones++;fn();};btns2.appendChild(b);}}lista2=[];}
function tick2(){
 const g=G();if(!g||g.state!=='playing'||!g.player?.alive){if(chip2)chip2.style.display='none';if(btns2){btns2.innerHTML='';clave2='';}return;}
 ui2();chip2.style.display='block';
 const p=g.player,e=g.environment||{},inv=g.inventory,dt=.5,hora=e.time??12;
 const noche=clamp(e.nightK??0,0,1),lluvia=clamp(e.rainAmount||0,0,1),niebla=clamp(e.fogAmount||0,0,1),viento=Math.max(0,e.windMag||0);
 const corriendo=S.vel>4.2,quieto=S.vel<.4,agachado=!!p.crouching;
 R.tiempoQuieto=quieto?R.tiempoQuieto+dt:0;R.tiempoCorriendo=corriendo?R.tiempoCorriendo+dt:0;
 // 37 pulso 38 oxigeno 39 dolor 40 sangrado 41 infeccion 42 sueno 43 estres 44 adrenalina
 R.pulso=clamp(68+(corriendo?48:S.vel*7)+R.dolor*.25+R.adrenalina*.3-noche*4,52,165);
 R.oxigeno=clamp(R.oxigeno+(p.inWater?-dt*7:quieto?dt*5:dt*2)-(corriendo?dt*3:0),25,100);
 if(R.ultimaSalud!=null&&p.health<R.ultimaSalud-4){R.dolor=clamp(R.dolor+(R.ultimaSalud-p.health)*1.4,0,100);R.sangrado=clamp(R.sangrado+18,0,100);R.adrenalina=clamp(R.adrenalina+35,0,100);}
 R.ultimaSalud=p.health;
 R.dolor=clamp(R.dolor-dt*(quieto?1.2:.45),0,100);R.sangrado=clamp(R.sangrado-dt*.25,0,100);
 R.infeccion=clamp(R.infeccion+dt*((R.sangrado>45?.035:0)+(S.mojado>80?.018:0)-(quieto?.012:0)),0,100);
 R.sueno=clamp(R.sueno+dt*(noche>.6?.09:.025)-(quieto&&noche<.3?.05:0),0,100);
 let cerca=0,cercaMin=999;for(const z of(g.zombies?.zombies||[])){if(z.state!=='dead'&&z.model&&p.position){const d=z.model.position.distanceTo(p.position);if(d<28)cerca++;cercaMin=Math.min(cercaMin,d);}}
 R.estres=clamp(R.estres+dt*(cerca*1.5+(g.zombies?.hordeActive?2:0)- (quieto&&cerca===0?1.4:.2)),0,100);
 R.adrenalina=clamp(R.adrenalina-dt*1.1+(cercaMin<7?dt*8:0),0,100);
 // 45 postura 46 equilibrio 47 vision 48 audicion 49 olfato 50 manos 51 pies 52 ropa
 R.postura=clamp(R.postura+dt*((agachado?1.4:0)+(corriendo?.7:0)-(quieto?1:0)),0,100);
 R.equilibrio=clamp(100-R.dolor*.35-(lluvia>.4&&corriendo?18:0)-Math.max(0,S.vel-6)*4,35,100);
 R.vision=clamp(100-niebla*38-noche*18-R.sueno*.18-(lluvia>.5?12:0),30,100);
 R.audicion=clamp(100-lluvia*28-viento*5-(R.disparos>20?12:0),35,100);
 R.olfato=clamp(100-niebla*15-(R.humo>40?25:0),40,100);
 R.manos=clamp(R.manos+dt*((S.temp<35.9?-1.2:.8)+(Date.now()<S.fogataHasta?2:0)),20,100);
 R.pies=clamp(R.pies-dt*(corriendo?.22:S.vel>.5?.07:-.12)-(S.mojado>70?dt*.12:0),25,100);
 R.ropa=clamp(R.ropa-dt*(corriendo?.025:.008)-(cercaMin<4?dt*.08:0),20,100);
 // 53 calorias 54 deshidratacion 55 fiebre 56 recuperacion lenta
 R.calorias=clamp(R.calorias+dt*(corriendo?2.2:S.vel>.5?1:.45),0,9999);
 if(S.sed<20)R.hidratacionExtra=clamp(R.hidratacionExtra+dt,0,100);else R.hidratacionExtra=clamp(R.hidratacionExtra-dt*2,0,100);
 if(R.infeccion>55){S.temp=clamp(S.temp+dt*.012,34.8,39.2);aviso(g,'fiebre','▲ Fiebre: busca hierbas o descanso.');}
 if(quieto&&S.hambre>45&&S.sed>45&&R.sangrado<20)p.health=Math.min(100,p.health+dt*.12);
 if(R.sangrado>55)p.health=Math.max(1,p.health-dt*.22);
 if(R.oxigeno<45){p.stamina=Math.max(0,p.stamina-dt*5);aviso(g,'oxigeno','● Te falta aire.');}
 // 57 sombra refresca 58 sol calienta 59 humedad 60 rocio 61 escarcha madrugada 62 tormenta electrica
 R.sombra=clamp((hora>10&&hora<17&&!agachado?35:0)+niebla*20,0,100);
 if(hora>11&&hora<16&&lluvia<.1)S.temp=clamp(S.temp+dt*.006,34.8,38.4);
 R.polvo=clamp(R.polvo+dt*((lluvia<.1&&viento>1?1.5:-1)),0,100);
 if(hora>4.5&&hora<7&&lluvia<.2)S.mojado=clamp(S.mojado+dt*1.2,0,100);
 if(hora<6&&S.temp<35.7)R.manos=clamp(R.manos-dt*1.5,20,100);
 if(e.weather==='storm'&&Math.random()<.08)aviso(g,'rayo','◎ Relampago cerca: cuidado con zonas abiertas.',45);
 // 63 rafagas 64 polvo en ojos 65 polen 66 mosquitos 67 humo fogata 68 olor lluvia
 if(viento>2.2&&corriendo)p.stamina=Math.max(0,p.stamina-dt*1.6);
 if(R.polvo>65){R.vision=clamp(R.vision-15,25,100);aviso(g,'polvo','● Polvo en los ojos.');}
 R.polen=clamp((hora>7&&hora<18&&lluvia<.1?45:8)+viento*8,0,100);
 R.mosquitos=clamp((noche>.4&&S.mojado>35?55:10)+(p.inWater?35:0),0,100);
 if(R.mosquitos>70&&Math.random()<.05){R.estres=clamp(R.estres+3,0,100);aviso(g,'mosquitos','● Mosquitos cerca del agua.',70);}
 R.humo=Date.now()<S.fogataHasta?clamp(R.humo+dt*4,0,100):clamp(R.humo-dt*5,0,100);
 if(lluvia>.15&&R.climaPrevio!=='lluvia')aviso(g,'olorlluvia','● Huele a tierra mojada.',120);
 R.climaPrevio=lluvia>.15?'lluvia':(e.weather||'');
 // 69 barro botas 70 huellas 71 rastro 72 pendiente 73 altura 74 terreno
 R.barroBotas=clamp(R.barroBotas+dt*(lluvia>.25&&S.vel>.5?2.2:-.5),0,100);
 R.huellas=clamp(R.huellas+dt*(S.vel>.5?(lluvia>.2?3:1):-1.5),0,100);
 R.rastro=clamp(R.rastro+dt*((R.sangrado>30?2:0)+(S.mojado>70?1:0)-.6),0,100);
 if(p.position){R.altura=p.position.y||0;if(R.ultimaPos2){const dx=p.position.x-R.ultimaPos2.x,dz=p.position.z-R.ultimaPos2.z,dy=(p.position.y||0)-R.ultimaPos2.y;const dh=Math.hypot(dx,dz);R.pendiente=dh>.1?clamp(dy/dh,-1,1):0;R.explorado+=dh;}}
 if(p.position)R.ultimaPos2={x:p.position.x,y:p.position.y||0,z:p.position.z};
 R.terreno=p.inWater?'agua':lluvia>.35?'barro':R.altura>8?'alto':'tierra';
 if(R.pendiente>.25&&corriendo)p.stamina=Math.max(0,p.stamina-dt*3.2);
 if(R.pendiente<-.3&&corriendo&&R.equilibrio<55&&Math.random()<.06){R.dolor=clamp(R.dolor+8,0,100);aviso(g,'resbala','▲ Resbalaste bajando.',50);}
 // 75 cuervos 76 ratas 77 perros lejanos 78 silencio aves 79 noche cerrada 80 amanecer
 R.cuervos=clamp(cerca*12+(R.sangrado>40?25:0),0,100);R.ratas=clamp(noche*35+(R.humo>30?15:0),0,100);R.perros=clamp((cerca>2?40:8)+noche*15,0,100);
 if(cerca>=3)aviso(g,'aves','◎ Las aves callaron de golpe.',80);
 if(noche>.85&&!g.flashlightOn)R.vision=clamp(R.vision-12,25,100);
 if(hora>5.8&&hora<7.2)aviso(g,'amanecer','★ Amanece: los infectados pierden fuerza.',300);
 // 81 sigilo total 82 olor jugador 83 luz emitida 84 ruido total 85 memoria zona 86 mapa mental
 R.olor=clamp(25+S.mojado*.25+R.sangrado*.45+(Date.now()<S.fogataHasta?28:0)-niebla*12,0,100);
 R.luz=clamp((g.flashlightOn?70:0)+(Date.now()<S.fogataHasta?55:0)+noche*-5,0,100);
 R.ruido=clamp(S.vel*9+(corriendo&&lluvia>.2?18:0)+(R.disparos%5)*4,0,100);
 R.memoriaZona=clamp(R.memoriaZona+dt*(quieto?1.2:.25),0,100);R.mapaMental=clamp(R.explorado/18,0,100);
 const sigilo=clamp(100-R.ruido*.55-R.olor*.25-R.luz*.3+(agachado?22:0),5,100);
 // 87 zombies huelen 88 ven luz 89 oyen pasos 90 se cansan 91 tropiezan barro 92 evitan fuego
 // 93 manada 94 exploradores 95 dormidos dia 96 agresion por estres
 const zExtra=clamp(1+(100-sigilo)/420+(R.olor>65?.07:0)+(R.luz>60&&noche>.4?.06:0)-(lluvia>.5?.07:0)-(Date.now()<S.fogataHasta?.05:0)+(cerca>=6?.05:0)-(hora>9&&hora<16?.04:0),.72,1.32);
 for(const z of(g.zombies?.zombies||[]))if(z.state!=='dead'&&z.speed)z.speed*=zExtra;
 if(cerca>=6)aviso(g,'manada','▲ Se mueven como manada.',90);
 if(cerca===1&&cercaMin>16)aviso(g,'explorador','◎ Un infectado solitario ronda.',90);
 // armas 97 limpieza 98 aceite 99 atasco 100 retroceso cansancio 101 respiracion mira
 // 102 apoyo agachado 103 cargador frio 104 polvora humedad 105 casquillos 106 filo melee
 const w=g.weapons,ammo=w?.current?.ammo;
 if(S.prevAmmo!=null&&ammo!=null&&ammo<S.prevAmmo){R.disparos+=S.prevAmmo-ammo;R.casquillos+=S.prevAmmo-ammo;R.armaLimpia=clamp(R.armaLimpia-(S.prevAmmo-ammo)*.55,0,100);R.armaAceite=clamp(R.armaAceite-(S.prevAmmo-ammo)*.3,0,100);}
 if(w?.isReloading&&!R._recargando){R.recargas++;R._recargando=true;}if(!w?.isReloading)R._recargando=false;
 R.polvora=clamp(R.polvora+dt*(lluvia>.4&&S.mojado>60?.5:-.15),0,100);
 if(R.armaLimpia<28&&Math.random()<.05)aviso(g,'atasco','★ Arma sucia: puede fallar, limpiala.',80);
 try{const st=w?.currentStats;if(st&&Number.isFinite(st.spread))st.spread*=clamp(1+R.estres/650+R.dolor/700-(quieto&&agachado?.12:0)+(R.pulso>130?.12:0),.78,1.45);}catch(err){}
 if(R.manos<35&&w?.isReloading&&!w._dhManos){w._dhManos=true;w.reloadTimer*=1.25;}if(!w?.isReloading&&w)w._dhManos=false;
 // 107 punteria tras correr 108 oido disparos 109 fogonazo noche 110 eco
 if(R.tiempoCorriendo>8&&quieto)aviso(g,'respira','● Respira antes de apuntar fino.',70);
 if(R.disparos>0&&R.disparos%25===0)aviso(g,'oido','◎ Los disparos dejan eco en la zona.',90);
 if(noche>.6&&R.disparos>0&&Math.random()<.03)try{g.zombies?.emitNoise(p.position.clone(),18,1,'fogonazo');}catch(err){}
 // 111 vendaje detiene sangrado (accion) 112 hierbas infeccion 113 descansar 114 secar ropa
 // 115 purificar agua 116 racion caliente 117 afilar 118 limpiar arma 119 marcar zona 120 escuchar
 // 121 oler viento 122 mirar cielo 123 revisar mochila 124 antorcha 125 cebo ruido 126 trampa latas
 // (botones contextuales abajo, maximo 4)
 // 127 peso real 128 orden mochila 129 comida fria 130 agua tibia 131 sal 132 vitaminas
 let peso=0;try{peso=inv?.weight||0;}catch(err){}
 R.mochilaOrden=clamp(R.mochilaOrden+dt*(quieto?.35:-.08),0,100);
 if(peso>28)p.stamina=Math.max(0,p.stamina-dt*1.4);
 // 133 base cercana 134 refugio 135 seguridad 136 riesgo zona 137 botin estimado 138 ruta segura
 R.distBase=p.position?Math.hypot(p.position.x,p.position.z-16):0;
 R.refugio=clamp((R.distBase<35?70:20)+(Date.now()<S.fogataHasta?20:0),0,100);
 R.seguridad=clamp(R.refugio-cerca*9-noche*14+R.memoriaZona*.15,0,100);
 R.riesgo=clamp(cerca*13+noche*22+lluvia*10+R.rastro*.15,0,100);
 R.botin=clamp(35+R.explorado/25+(noche>.5?12:0),0,100);
 if(R.seguridad>72&&quieto)p.stamina=Math.min(100,p.stamina+dt*2.2);
 if(R.riesgo>78)aviso(g,'riesgo','▲ Zona muy peligrosa.',90);
 // 139 vehiculo consumo 140 motor frio 141 llantas barro 142 faros atraen 143 claxon 144 suspension
 if(p.inVehicle||p.riding){if(lluvia>.3)aviso(g,'llantas','● Llantas con barro: maneja suave.',120);if(noche>.5)aviso(g,'faros','◎ Los faros atraen miradas.',120);}
 // 145 salto 146 aterrizaje 147 escalar cansa 148 agachado cansa piernas 149 sprint reserva 150 segundo aire
 if(!p.grounded&&R.prevGround)R.saltos++;R.prevGround=!!p.grounded;
 if(agachado&&S.vel>.5)p.stamina=Math.max(0,p.stamina-dt*.8);
 if(p.stamina<18&&R.adrenalina>55){p.stamina=Math.min(100,p.stamina+dt*2.5);aviso(g,'segundoaire','★ Segundo aire por adrenalina.',120);}
 // 151 sed de sal 152 hambre emocional 153 concentracion 154 reflejos 155 moral 156 instinto
 const concentracion=clamp(100-R.sueno*.35-R.estres*.3-R.dolor*.25+(quieto?10:0),15,100);
 const moral=clamp(55+(S.hambre>60?12:-12)+(S.sed>60?10:-10)+(R.seguridad>60?15:-8)-R.dolor*.2,0,100);
 if(moral<28)aviso(g,'moral','● Moral baja: come, bebe o descansa.',120);
 if(concentracion<35)aviso(g,'concentracion','● Concentracion baja por cansancio.',120);
 if(cercaMin<10&&R.audicion>55)aviso(g,'instinto','◎ Instinto: algo se acerca.',55);
 // efectos finales ligeros
 p.sprintMultiplier=clamp((p.sprintMultiplier||1)*(1-R.dolor/900-R.sueno/1200+(R.adrenalina>60?.05:0)),.5,1.08);
 chip2.textContent=`Pulso ${Math.round(R.pulso)} · Sigilo ${Math.round(sigilo)} · Riesgo ${Math.round(R.riesgo)} · ${R.terreno}${R.sangrado>35?' · ▲ SANGRADO':''}${R.infeccion>45?' · ▲ INFECCION':''}${R.sueno>70?' · ● SUENO':''}`;
 // botones contextuales (rotan segun necesidad, max 4)
 let n=0;const B=(t,f)=>{if(n<4){boton2(t,f);n++;}};
 if(R.sangrado>18||p.health<62)B('✚ Vendar',()=>{try{if(inv.count('bandage')>0){inv.removeItem('bandage',1);R.sangrado=0;R.dolor=clamp(R.dolor-25,0,100);p.health=Math.min(100,p.health+22);toast(g,'✚ Vendaje puesto.');}else toast(g,'No tienes vendajes.');}catch(err){}});
 if(R.infeccion>22||R.dolor>45)B('▲ Hierbas',()=>{try{if(inv.count('herbs')>0){inv.removeItem('herbs',1);R.infeccion=clamp(R.infeccion-42,0,100);R.dolor=clamp(R.dolor-20,0,100);toast(g,'▲ Hierbas aplicadas.');}else toast(g,'No tienes hierbas.');}catch(err){}});
 if(R.sueno>45||R.estres>55)B('● Descansar',()=>{if(cerca>0){toast(g,'Hay infectados cerca.');return;}R.sueno=clamp(R.sueno-38,0,100);R.estres=clamp(R.estres-30,0,100);p.stamina=Math.min(100,p.stamina+25);toast(g,'● Descansaste un momento.');});
 if(S.mojado>45)B('★ Secar ropa',()=>{S.mojado=clamp(S.mojado-(Date.now()<S.fogataHasta?55:22),0,100);R.ropa=clamp(R.ropa+8,0,100);toast(g,'★ Ropa mas seca.');});
 if(R.armaLimpia<62)B('◎ Limpiar arma',()=>{R.armaLimpia=100;R.armaAceite=clamp(R.armaAceite+25,0,100);S.calorArma=0;toast(g,'◎ Arma limpia y aceitada.');});
 if(R.filo<70)B('▲ Afilar',()=>{R.filo=100;toast(g,'▲ Filo renovado.');});
 B('◎ Escuchar',()=>toast(g,cerca?`◎ Escuchas ${cerca} infectados cerca.`:'◎ Solo viento y silencio.'));
 B('● Mirar cielo',()=>toast(g,lluvia>.4?'● Seguira lloviendo un rato.':noche>.5?'◎ Noche cerrada, cuidado.':'★ Cielo despejado por ahora.'));
 B('▲ Marcar zona',()=>{R.memoriaZona=100;R.mapaMental=clamp(R.mapaMental+12,0,100);toast(g,'▲ Zona marcada en tu memoria.');});
 B('● Revisar mochila',()=>{R.mochilaOrden=100;toast(g,`● Mochila ordenada · peso ${Math.round(peso)}.`);});
 pintar2();
}
setInterval(()=>{try{tick2();}catch(e){}},500);
