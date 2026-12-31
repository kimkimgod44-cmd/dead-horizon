// Armas realistas del arsenal de Yumi (132 modelos, silueta y miras por modelo),
// integradas al juego: mismo constructor en partida, visor de Armas y tienda.
// Eje local: X = largo (boca +X), Y = alto, Z = grosor.
import * as THREE from 'three';
const ES_PRUEBA = typeof location !== 'undefined' && location.hostname.includes('dead-horizon-web-test');
let movingSlide = null;
let movingMag = null;
let movingDrum = null;
let muzzlePoint = new THREE.Vector3(0, 0, 0);
const MAT = {
  steel: new THREE.MeshStandardMaterial({ color: 0x6a7178, roughness: 0.42, metalness: 0.75 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x383e44, roughness: 0.48, metalness: 0.70 }),
  blackPoly: new THREE.MeshStandardMaterial({ color: 0x282b2d, roughness: 0.78, metalness: 0.08 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.66, metalness: 0.0 }),
  tanPoly: new THREE.MeshStandardMaterial({ color: 0x7e6c4e, roughness: 0.74, metalness: 0.05 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb08d3e, roughness: 0.38, metalness: 0.85 }),
  opticGlass: new THREE.MeshStandardMaterial({ color: 0x1c2f3d, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.9 }),
  targetPaper: new THREE.MeshStandardMaterial({ color: 0xf5eedc, roughness: 0.9 }),
  targetRed: new THREE.MeshBasicMaterial({ color: 0xd92b2b }),
  targetBlack: new THREE.MeshBasicMaterial({ color: 0x1a1a1a })
};

function box(w, h, d, mat, x=0, y=0, z=0){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function cyl(rt, rb, h, mat, x=0, y=0, z=0, seg=24){
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// Materiales extendidos con acabados tácticos y clásicos reales
MAT.inox = new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.34, metalness: 0.85 });
MAT.silver = new THREE.MeshStandardMaterial({ color: 0x7e868d, roughness: 0.40, metalness: 0.85 });
MAT.parkerized = new THREE.MeshStandardMaterial({ color: 0x43484e, roughness: 0.52, metalness: 0.65 });
MAT.blued = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.44, metalness: 0.72 });
MAT.odGreen = new THREE.MeshStandardMaterial({ color: 0x4c5844, roughness: 0.74, metalness: 0.05 });
MAT.sovietPlum = new THREE.MeshStandardMaterial({ color: 0x3a2e30, roughness: 0.68, metalness: 0.05 });
MAT.darkWood = new THREE.MeshStandardMaterial({ color: 0x4a2f1a, roughness: 0.60, metalness: 0.0 });
MAT.redRubber = new THREE.MeshStandardMaterial({ color: 0x5a2e28, roughness: 0.85, metalness: 0.0 });
MAT.tanDark = new THREE.MeshStandardMaterial({ color: 0x68573f, roughness: 0.76, metalness: 0.05 });
MAT.coyote = new THREE.MeshStandardMaterial({ color: 0x86714f, roughness: 0.72, metalness: 0.05 });
MAT.smoke = new THREE.MeshStandardMaterial({ color: 0x2e3438, roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.88 });
MAT.gunmetal = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.30, metalness: 0.90 });
/* Solo web de prueba: texturas procedurales propias (metal pavonado con
   desgaste, polímero mate, madera con veta) sobre los materiales del arsenal. */
if (ES_PRUEBA && typeof document !== 'undefined') {
  const makeTex = (kind) => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = kind === 'wood' ? '#8a6a48' : kind === 'poly' ? '#7d7d7d' : '#9a9a9a';
    x.fillRect(0, 0, 128, 128);
    let seed = kind.length * 131 + 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 1100; i++) { const v = 90 + rnd() * 110;
      x.fillStyle = `rgba(${v},${v},${v},${0.05 + rnd() * 0.13})`;
      x.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 4, 1 + rnd() * 2); }
    if (kind === 'wood') for (let i = 0; i < 30; i++) { x.strokeStyle = `rgba(70,45,22,${0.15 + rnd() * 0.3})`; x.lineWidth = 1 + rnd() * 2;
      x.beginPath(); x.moveTo(0, rnd() * 128); x.bezierCurveTo(42, rnd() * 128, 86, rnd() * 128, 128, rnd() * 128); x.stroke(); }
    if (kind === 'metal') for (let i = 0; i < 20; i++) { x.strokeStyle = `rgba(215,222,226,${0.06 + rnd() * 0.16})`; x.lineWidth = 1;
      x.beginPath(); const y = rnd() * 128; x.moveTo(rnd() * 50, y); x.lineTo(78 + rnd() * 50, y + (rnd() - 0.5) * 6); x.stroke(); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 4;
    return t;
  };
  const texMetal = makeTex('metal'), texPoly = makeTex('poly'), texWood = makeTex('wood');
  for (const [k, m] of Object.entries(MAT)) {
    if (!m || !m.isMeshStandardMaterial) continue;
    const tex = /wood/i.test(k) ? texWood : (m.metalness > 0.3 ? texMetal : texPoly);
    m.map = tex; m.bumpMap = tex; m.bumpScale = 0.35;
  }
}
/* Colores hex pensados en sRGB: convertir a lineal para que no se laven. */
Object.keys(MAT).forEach(function(k){ if(MAT[k].color && MAT[k].color.convertSRGBToLinear) MAT[k].color.convertSRGBToLinear(); });


/* --------------------------------------------------------------
   PISTOLAS: 25 modelos reales con siluetas mecánicas únicas
-------------------------------------------------------------- */
/* ==============================================================
   MODELOS 3D CON PROPORCIONES REALES
   Eje X = largo del arma (boca hacia +X), Y = alto, Z = grosor.
   Sin placas/etiquetas, sin piezas flotantes: cada accesorio va
   montado sobre el cuerpo. Colores sobrios de arma real.
   movingSlide / movingMag / movingDrum quedan para las animaciones
   de disparo y recarga (posición base registrada en loadWeapon3D).
============================================================== */
function hash01(str, salt){
  let h = 2166136261;
  const s = String(str) + '|' + (salt || '');
  for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 100000) / 100000;
}
/* Perfil 2D (silueta lateral) extruido en Z, centrado. */
function prof(pts, depth, mat){
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for(let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
/* Cilindro a lo largo de X: rt queda en la boca (+X). */
function cylX(rt, rb, len, mat, x, y, z, seg){
  const m = cyl(rt, rb, len, mat, x, y, z, seg || 18);
  m.rotation.z = -Math.PI / 2;
  return m;
}
function cylZ(r, len, mat, x, y, z, seg){
  const m = cyl(r, r, len, mat, x, y, z, seg || 14);
  m.rotation.x = Math.PI / 2;
  return m;
}
function ball(r, mat, x, y, z){
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}
/* Empuñadura real: larga como una mano, inclinada hacia atrás, afinada. */
function gripMesh(topX, topY, len, thick, depth, mat, angle){
  const a = angle == null ? 0.32 : angle;
  const dx = Math.sin(a) * len, dy = Math.cos(a) * len;
  const bx = topX - dx, by = topY - dy;
  const t2 = thick / 2, b2 = thick * 0.42;
  return prof([
    [topX - t2, topY], [topX + t2, topY],
    [bx + b2, by], [bx - b2, by]
  ], depth, mat);
}
/* Guardamonte cerrado con gatillo, pegado al armazón. */
function triggerGuard(g, x, y, r){
  const tor = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0075, 8, 20, Math.PI), MAT.darkSteel);
  tor.position.set(x, y, 0);
  tor.rotation.z = Math.PI;
  tor.castShadow = true;
  g.add(tor);
  const tr = box(0.011, r * 1.15, 0.011, MAT.steel, x - r * 0.25, y - r * 0.35, 0);
  tr.rotation.z = 0.28;
  g.add(tr);
}
/* Cargador: grupo con origen arriba; cuelga hacia abajo.
   curve = cuánto se adelanta la punta (cargador curvo tipo AK). */
function magMesh(len, width, depth, mat, curve){
  const grp = new THREE.Group();
  const ptsL = [], ptsR = [], N = 6;
  for(let i = 0; i <= N; i++){
    const t = i / N;
    const cx = curve * t * t, cy = -len * t;
    ptsL.push([cx - width / 2, cy]);
    ptsR.unshift([cx + width / 2, cy]);
  }
  grp.add(prof(ptsL.concat(ptsR), depth, mat));
  const base = box(width * 1.12, 0.022, depth * 1.12, MAT.blackPoly, curve, -len - 0.008, 0);
  base.rotation.z = Math.atan2(curve * 2, len) * 0.6;
  grp.add(base);
  for(let i = 1; i <= 3; i++){
    const t = i / 4;
    const rib = box(width * 1.03, 0.010, depth * 1.03, MAT.darkSteel, curve * t * t, -len * t, 0);
    rib.rotation.z = Math.atan2(curve * 2 * t, len) * 0.7;
    grp.add(rib);
  }
  return grp;
}
/* Miras de hierro: alza trasera + poste delantero con protecciones. */
function ironSights(g, rearX, frontX, topY, h){
  const hh = h || 0.045;
  g.add(box(0.045, hh * 0.75, 0.045, MAT.darkSteel, rearX, topY + hh * 0.32, 0));
  g.add(box(0.016, hh, 0.012, MAT.darkSteel, frontX, topY + hh * 0.5, 0));
  g.add(box(0.030, hh * 0.85, 0.007, MAT.darkSteel, frontX, topY + hh * 0.42, 0.030));
  g.add(box(0.030, hh * 0.85, 0.007, MAT.darkSteel, frontX, topY + hh * 0.42, -0.030));
  g.add(box(0.055, 0.014, 0.055, MAT.darkSteel, frontX, topY + 0.007, 0));
}
/* Punto rojo compacto montado sobre riel. */
function redDot(g, x, topY){
  g.add(box(0.085, 0.016, 0.045, MAT.darkSteel, x, topY + 0.008, 0));
  g.add(box(0.062, 0.058, 0.048, MAT.darkSteel, x, topY + 0.045, 0));
  g.add(box(0.010, 0.042, 0.036, MAT.opticGlass, x + 0.032, topY + 0.048, 0));
  g.add(cyl(0.012, 0.012, 0.020, MAT.blackPoly, x - 0.012, topY + 0.082, 0, 10));
}
/* Mira telescópica con anillas, torretas y campana. */
function scope(g, x, topY, len, r){
  const L = len || 0.34, R = r || 0.030, y = topY + 0.062;
  g.add(box(0.030, 0.045, 0.040, MAT.darkSteel, x - L * 0.30, topY + 0.022, 0));
  g.add(box(0.030, 0.045, 0.040, MAT.darkSteel, x + L * 0.30, topY + 0.022, 0));
  g.add(cylX(R, R, L, MAT.darkSteel, x, y, 0, 20));
  g.add(cylX(R * 1.45, R * 1.05, L * 0.26, MAT.darkSteel, x + L * 0.42, y, 0, 20));
  g.add(cylX(R * 1.38, R * 1.38, 0.008, MAT.opticGlass, x + L * 0.555, y, 0, 20));
  g.add(cylX(R * 1.12, R * 0.92, L * 0.20, MAT.blackPoly, x - L * 0.46, y, 0, 18));
  g.add(cyl(R * 0.72, R * 0.72, 0.034, MAT.blackPoly, x, y + R + 0.014, 0, 14));
  g.add(cylZ(R * 0.66, 0.030, MAT.blackPoly, x, y, R + 0.012, 14));
}
/* Manija de transporte con alza integrada (M16/G36/LMG). */
function carryHandle(g, x, topY, len){
  const L = len || 0.30;
  g.add(box(L, 0.030, 0.040, MAT.darkSteel, x, topY + 0.062, 0));
  g.add(box(0.035, 0.055, 0.040, MAT.darkSteel, x - L / 2 + 0.025, topY + 0.028, 0));
  g.add(box(0.035, 0.055, 0.040, MAT.darkSteel, x + L / 2 - 0.025, topY + 0.028, 0));
  g.add(box(0.018, 0.040, 0.014, MAT.darkSteel, x + L / 2 - 0.025, topY + 0.095, 0));
}
/* Boca del cañón según tipo real. Devuelve el x final de la boca. */
function muzzleDevice(g, type, x, y, r){
  const R = r || 0.020;
  if(type === 'suppressor'){
    g.add(cylX(R * 1.9, R * 1.9, 0.20, MAT.darkSteel, x + 0.085, y, 0, 20));
    g.add(cylX(R * 2.0, R * 2.0, 0.018, MAT.blackPoly, x + 0.012, y, 0, 20));
    return x + 0.185;
  }
  if(type === 'brake'){
    g.add(cylX(R * 1.75, R * 1.55, 0.11, MAT.darkSteel, x + 0.045, y, 0, 16));
    for(let i = 0; i < 3; i++)
      g.add(box(0.016, R * 3.0, R * 3.6, MAT.blackPoly, x + 0.025 + i * 0.032, y, 0));
    return x + 0.10;
  }
  if(type === 'slant'){
    const sl = cylX(R * 1.35, R * 1.5, 0.07, MAT.darkSteel, x + 0.028, y + 0.006, 0, 14);
    sl.rotation.z = -Math.PI / 2 + 0.30;
    g.add(sl);
    return x + 0.062;
  }
  if(type === 'choke'){
    g.add(cylX(R * 1.25, R * 1.4, 0.055, MAT.darkSteel, x + 0.022, y, 0, 16));
    return x + 0.050;
  }
  if(type === 'thread'){
    g.add(cylX(R * 1.15, R * 1.15, 0.035, MAT.steel, x + 0.014, y, 0, 14));
    return x + 0.032;
  }
  if(type === 'none') return x;
  /* apagallamas */
  g.add(cylX(R * 1.45, R * 1.45, 0.075, MAT.darkSteel, x + 0.032, y, 0, 14));
  for(let i = 0; i < 3; i++)
    g.add(box(0.010, R * 2.5, R * 3.0, MAT.blackPoly, x + 0.016 + i * 0.022, y, 0));
  return x + 0.070;
}
/* Bípode montado bajo el guardamanos, patas hacia abajo y adelante. */
function bipod(g, x, y, len){
  const L = len || 0.30;
  g.add(box(0.060, 0.045, 0.055, MAT.darkSteel, x, y - 0.020, 0));
  for(const s of [1, -1]){
    const leg = cyl(0.010, 0.008, L, MAT.darkSteel, x + 0.045, y - 0.04 - L / 2, s * 0.075, 10);
    leg.rotation.z = 0.16;
    leg.rotation.x = s * 0.30;
    g.add(leg);
    g.add(box(0.055, 0.014, 0.035, MAT.blackPoly, x + 0.045 + Math.sin(0.16) * L, y - 0.04 - L * 0.97, s * (0.075 + Math.sin(0.30) * L * 0.5)));
  }
}
/* Linterna bajo el guardamanos, con su montura. */
function weaponLight(g, x, y){
  g.add(box(0.035, 0.030, 0.035, MAT.darkSteel, x, y - 0.012, 0));
  g.add(cylX(0.024, 0.027, 0.105, MAT.darkSteel, x + 0.01, y - 0.045, 0, 14));
  g.add(cylX(0.021, 0.021, 0.008, MAT.opticGlass, x + 0.066, y - 0.045, 0, 14));
}

/* --------------------------------------------------------------
   PISTOLAS: corredera + armazón + empuñadura de mano.
   Largo típico 0.44, alto total ~0.30 (proporción real 20x14 cm).
-------------------------------------------------------------- */
function buildPistolModel(w){
  const g = new THREE.Group();
  const id = (w.id || '').toLowerCase();
  if(/python|raging|rhino|gp100/.test(id)) return buildRevolver(w, id);

  const P = {
    len: 0.44, slide: MAT.darkSteel, frame: MAT.blackPoly, grip: MAT.blackPoly,
    hammer: false, beaver: 0.02, rail: false, magExt: 0.012, angle: 0.34,
    serr: 4, muzzle: 'none', gripLen: 0.165, slideH: 0.064
  };
  if(id.includes('m1911')) Object.assign(P, { len: 0.45, slide: MAT.parkerized, frame: MAT.parkerized, grip: MAT.wood, hammer: true, beaver: 0.035, angle: 0.30 });
  else if(id.includes('glock_19x')) Object.assign(P, { slide: MAT.tanPoly, frame: MAT.tanPoly, grip: MAT.tanDark, rail: true });
  else if(id.includes('glock_18c')) Object.assign(P, { magExt: 0.15, muzzle: 'comp' });
  else if(id.includes('glock')) Object.assign(P, { rail: true });
  else if(id.includes('beretta_m9a3')) Object.assign(P, { len: 0.46, slide: MAT.tanPoly, frame: MAT.tanPoly, grip: MAT.tanDark, hammer: true, rail: true, muzzle: 'thread' });
  else if(id.includes('beretta')) Object.assign(P, { len: 0.46, slide: MAT.blued, frame: MAT.blued, grip: MAT.darkWood, hammer: true, openTop: true });
  else if(id.includes('sig_p226')) Object.assign(P, { slide: MAT.blued, frame: MAT.darkSteel, hammer: true, beaver: 0.03 });
  else if(id.includes('sig_p320')) Object.assign(P, { frame: MAT.odGreen, grip: MAT.odGreen, rail: true });
  else if(id.includes('desert_eagle')) Object.assign(P, { len: 0.54, slide: MAT.silver, frame: MAT.silver, slideH: 0.095, gripLen: 0.20, muzzle: 'brake', rail: true });
  else if(id.includes('five_seven')) Object.assign(P, { len: 0.47, rail: true, slideH: 0.068 });
  else if(id.includes('hk_usp')) Object.assign(P, { len: 0.46, hammer: true, muzzle: 'thread', rail: true });
  else if(id.includes('hk_p30')) Object.assign(P, { rail: true, beaver: 0.03 });
  else if(id.includes('ppk')) Object.assign(P, { len: 0.35, slide: MAT.inox, frame: MAT.inox, grip: MAT.darkWood, hammer: true, gripLen: 0.132, slideH: 0.060 });
  else if(id.includes('cz_75')) Object.assign(P, { len: 0.46, slide: MAT.blued, frame: MAT.blued, grip: MAT.darkWood, hammer: true, slideH: 0.064 });
  else if(id.includes('smith')) Object.assign(P, { rail: true });
  else if(id.includes('makarov')) Object.assign(P, { len: 0.36, slide: MAT.blued, frame: MAT.blued, grip: MAT.sovietPlum, gripLen: 0.135, slideH: 0.062 });
  else if(id.includes('tokarev')) Object.assign(P, { len: 0.42, slide: MAT.blued, frame: MAT.blued, grip: MAT.darkSteel, hammer: true, gripLen: 0.175 });
  else if(id.includes('browning')) Object.assign(P, { len: 0.45, slide: MAT.blued, frame: MAT.blued, grip: MAT.wood, hammer: true });
  else if(id.includes('fn_509')) Object.assign(P, { slide: MAT.tanPoly, frame: MAT.tanPoly, grip: MAT.tanDark, rail: true, muzzle: 'thread' });
  else if(id.includes('springfield')) Object.assign(P, { frame: MAT.odGreen, grip: MAT.odGreen, rail: true });
  else if(id.includes('kel_tec')) Object.assign(P, { len: 0.47, slideH: 0.060, gripLen: 0.19, magExt: 0.03 });

  const L = P.len, x0 = -L / 2, x1 = L / 2;
  const slideTop = 0.145, slideBot = slideTop - P.slideH;
  /* Corredera (pieza móvil al disparar) */
  const slide = new THREE.Group();
  slide.add(prof([
    [x0, slideBot], [x1 - 0.035, slideBot], [x1, slideBot + P.slideH * 0.45],
    [x1, slideTop - 0.012], [x1 - 0.02, slideTop], [x0 + 0.012, slideTop], [x0, slideTop - 0.015]
  ], 0.052, P.slide));
  if(P.openTop) slide.add(box(L * 0.52, 0.016, 0.030, MAT.steel, 0.02, slideTop - 0.010, 0));
  /* Estrías de la corredera, embutidas en los costados */
  for(let i = 0; i < P.serr; i++){
    for(const s of [1, -1]){
      const st = box(0.009, P.slideH * 0.62, 0.006, MAT.blackPoly, x0 + 0.035 + i * 0.020, slideBot + P.slideH * 0.48, s * 0.027);
      st.rotation.z = 0.18;
      slide.add(st);
    }
  }
  /* Miras de hierro de pistola */
  slide.add(box(0.030, 0.026, 0.048, MAT.darkSteel, x0 + 0.028, slideTop + 0.010, 0));
  slide.add(box(0.012, 0.024, 0.012, MAT.darkSteel, x1 - 0.028, slideTop + 0.009, 0));
  g.add(slide);
  movingSlide = slide;

  /* Armazón */
  const frameBot = slideBot - 0.036;
  g.add(prof([
    [x0 + 0.01, frameBot], [x1 - 0.06, frameBot + 0.012], [x1 - 0.045, slideBot],
    [x0 + 0.01, slideBot]
  ], 0.048, P.frame));
  if(P.rail) for(let i = 0; i < 3; i++)
    g.add(box(0.016, 0.014, 0.046, MAT.darkSteel, x1 - 0.115 + i * 0.032, frameBot - 0.004, 0));
  if(P.hammer){
    const hm = box(0.018, 0.045, 0.020, MAT.darkSteel, x0 - 0.008, slideBot + 0.018, 0);
    hm.rotation.z = 0.45;
    g.add(hm);
  }
  /* Cola de castor + empuñadura */
  const gripTopX = x0 + L * 0.30, gripTopY = frameBot + 0.015;
  const beav = prof([[x0 + 0.005, gripTopY + 0.01], [gripTopX + 0.01, gripTopY + 0.01],
    [gripTopX - 0.01, gripTopY - 0.045], [x0 + 0.02, gripTopY - 0.035]], 0.046, P.frame);
  g.add(beav);
  g.add(gripMesh(gripTopX, gripTopY, P.gripLen, 0.072, 0.054, P.grip, P.angle));
  triggerGuard(g, gripTopX + 0.098, frameBot - 0.006, 0.046);
  /* Cargador: solo se ve la base (o la extensión en la 18C) */
  const mag = new THREE.Group();
  const gbX = gripTopX - Math.sin(P.angle) * P.gripLen;
  const gbY = gripTopY - Math.cos(P.angle) * P.gripLen;
  mag.position.set(gbX, gbY + 0.01, 0);
  const magBody = box(0.062, P.magExt + 0.05, 0.042, MAT.darkSteel, 0, -(P.magExt + 0.05) / 2 + 0.045, 0);
  magBody.rotation.z = P.angle;
  mag.add(magBody);
  const magBase = box(0.080, 0.020, 0.052, MAT.blackPoly, -Math.sin(P.angle) * (P.magExt + 0.01), -Math.cos(P.angle) * (P.magExt + 0.01) + 0.005, 0);
  magBase.rotation.z = P.angle;
  mag.add(magBase);
  g.add(mag);
  movingMag = mag;

  let mx = x1;
  if(P.muzzle === 'comp'){
    g.add(box(0.055, P.slideH * 0.8, 0.046, P.slide, x1 + 0.024, slideBot + P.slideH * 0.5, 0));
    g.add(box(0.012, 0.020, 0.048, MAT.blackPoly, x1 + 0.030, slideTop - 0.008, 0));
    mx = x1 + 0.052;
  } else if(P.muzzle === 'thread'){
    mx = muzzleDevice(g, 'thread', x1, slideBot + P.slideH * 0.45, 0.020);
  } else if(P.muzzle === 'brake'){
    g.add(box(0.070, P.slideH * 0.72, 0.046, P.slide, x1 + 0.032, slideBot + P.slideH * 0.5, 0));
    for(let i = 0; i < 3; i++)
      g.add(box(0.013, 0.030, 0.048, MAT.blackPoly, x1 + 0.018 + i * 0.022, slideTop - 0.016, 0));
    mx = x1 + 0.068;
  }
  muzzlePoint.set(mx, slideBot + P.slideH * 0.45, 0);
  g.userData.gripPoint = [gripTopX - Math.sin(P.angle) * P.gripLen * 0.42,
    gripTopY - Math.cos(P.angle) * P.gripLen * 0.42];
  return g;
}
/* Revólveres: cañón con banda, tambor y empuñadura curva de madera/goma. */
function buildRevolver(w, id){
  const g = new THREE.Group();
  const isRhino = id.includes('rhino'), isRaging = id.includes('raging');
  const frameMat = (isRaging || id.includes('python')) ? MAT.silver : MAT.darkSteel;
  const gripMat = isRaging ? MAT.redRubber : MAT.wood;
  const barrelLen = isRhino ? 0.34 : 0.38;
  const axisY = isRhino ? 0.055 : 0.105;
  /* Armazón */
  g.add(prof([[-0.20, -0.02], [0.02, -0.02], [0.04, 0.13], [-0.16, 0.15], [-0.20, 0.10]], 0.055, frameMat));
  /* Cañón con banda superior y punto de mira */
  const bx = 0.02 + barrelLen / 2;
  g.add(cylX(0.030, 0.036, barrelLen, frameMat, bx, axisY, 0, 18));
  g.add(box(barrelLen * 0.92, 0.020, 0.030, frameMat, bx, axisY + 0.040, 0));
  g.add(box(barrelLen * 0.55, 0.045, 0.040, frameMat, 0.02 + barrelLen * 0.28, axisY - 0.052, 0));
  g.add(box(0.014, 0.030, 0.012, MAT.darkSteel, 0.02 + barrelLen - 0.025, axisY + 0.062, 0));
  g.add(box(0.028, 0.022, 0.040, MAT.darkSteel, -0.155, 0.160, 0));
  if(isRaging) for(let i = 0; i < 3; i++)
    g.add(box(0.013, 0.026, 0.062, MAT.blackPoly, 0.02 + barrelLen - 0.075 + i * 0.026, axisY + 0.040, 0));
  /* Tambor (gira al disparar, se abre al recargar) */
  const drum = new THREE.Group();
  drum.position.set(-0.055, axisY, 0);
  drum.add(cylX(0.058, 0.058, 0.105, frameMat, 0, 0, 0, 18));
  for(let i = 0; i < 6; i++){
    const a = i / 6 * Math.PI * 2;
    drum.add(cylX(0.013, 0.013, 0.108, MAT.blackPoly, 0, Math.cos(a) * 0.036, Math.sin(a) * 0.036, 10));
  }
  g.add(drum);
  movingDrum = drum;
  /* Martillo y empuñadura curva */
  const hm = box(0.018, 0.05, 0.02, MAT.darkSteel, -0.205, 0.125, 0);
  hm.rotation.z = 0.5;
  g.add(hm);
  g.add(prof([[-0.20, 0.02], [-0.10, 0.0], [-0.13, -0.10], [-0.17, -0.20], [-0.25, -0.20],
    [-0.26, -0.10], [-0.23, 0.0]], 0.052, gripMat));
  triggerGuard(g, -0.045, -0.025, 0.048);
  muzzlePoint.set(0.02 + barrelLen, axisY, 0);
  g.userData.gripPoint = [-0.175, -0.085];
  return g;
}

/* --------------------------------------------------------------
   ARMA LARGA GENÉRICA por segmentos con proporciones reales:
   culata · receptor · guardamanos · cañón expuesto.
   cfg: stock, recv, hg, barrel (largos), alturas y accesorios.
-------------------------------------------------------------- */
function longGun(w, cfg){
  const g = new THREE.Group();
  const id = (w.id || '').toLowerCase();
  const v = 0.97 + hash01(id, 'len') * 0.06;
  const stockL = cfg.stock * v, recvL = cfg.recv, hgL = cfg.hg * v, barrelL = cfg.barrel * v;
  const total = stockL + recvL + hgL + barrelL;
  let x = -total / 2;
  const axisY = 0.055;
  const recvH = cfg.recvH || 0.115, recvTop = axisY + recvH / 2, recvBot = axisY - recvH / 2;
  const finish = cfg.finish || MAT.darkSteel;
  const accent = cfg.accent || MAT.blackPoly;
  const stockX0 = x, recvX0 = x + stockL, recvX1 = recvX0 + recvL;
  const hgX1 = recvX1 + hgL, barrelX1 = hgX1 + barrelL;

  /* ---- Culata ---- */
  const st = cfg.stockType || 'fixed';
  if(st === 'fixed' || st === 'wood'){
    g.add(prof([
      [stockX0, axisY + 0.045], [recvX0 + 0.02, axisY + 0.040],
      [recvX0 + 0.02, recvBot + 0.01], [stockX0 + stockL * 0.45, axisY - 0.105],
      [stockX0, axisY - 0.125]
    ], 0.052, st === 'wood' ? MAT.wood : accent));
    g.add(box(0.022, 0.175, 0.056, MAT.blackPoly, stockX0 - 0.006, axisY - 0.040, 0));
  } else if(st === 'skeleton'){
    g.add(box(stockL, 0.038, 0.045, accent, stockX0 + stockL / 2, axisY + 0.030, 0));
    const diag = box(stockL * 1.02, 0.034, 0.045, accent, stockX0 + stockL / 2, axisY - 0.055, 0);
    diag.rotation.z = Math.atan2(0.10, stockL);
    g.add(diag);
    g.add(box(0.030, 0.175, 0.052, accent, stockX0 + 0.018, axisY - 0.040, 0));
    g.add(box(0.020, 0.185, 0.056, MAT.blackPoly, stockX0 - 0.004, axisY - 0.040, 0));
  } else if(st === 'telescopic' || st === 'retractable'){
    g.add(cylX(0.021, 0.021, stockL * 0.55, MAT.darkSteel, recvX0 - stockL * 0.27, axisY + 0.028, 0, 12));
    g.add(prof([
      [stockX0, axisY + 0.055], [stockX0 + stockL * 0.52, axisY + 0.045],
      [stockX0 + stockL * 0.52, axisY - 0.020], [stockX0 + stockL * 0.30, axisY - 0.115],
      [stockX0, axisY - 0.115]
    ], 0.050, accent));
    g.add(box(0.020, 0.175, 0.054, MAT.blackPoly, stockX0 - 0.005, axisY - 0.030, 0));
  } else if(st === 'folding'){
    g.add(box(stockL * 0.92, 0.040, 0.038, MAT.darkSteel, stockX0 + stockL * 0.50, axisY + 0.032, 0));
    const low = box(stockL * 0.85, 0.034, 0.038, accent, stockX0 + stockL * 0.48, axisY - 0.045, 0);
    low.rotation.z = Math.atan2(0.07, stockL);
    g.add(low);
    g.add(box(0.032, 0.170, 0.050, accent, stockX0 + 0.020, axisY - 0.038, 0));
    g.add(cylZ(0.030, 0.070, MAT.steel, recvX0 - 0.015, axisY + 0.01, 0, 14));
  } else if(st === 'birdshead'){
    const bh = gripMesh(recvX0 - 0.02, axisY - 0.01, 0.17, 0.075, 0.052, accent, 0.62);
    g.add(bh);
  } else if(st === 'thumbhole'){
    g.add(prof([
      [stockX0, axisY + 0.050], [recvX0 + 0.03, axisY + 0.042],
      [recvX0 + 0.03, recvBot], [stockX0 + stockL * 0.55, axisY - 0.115],
      [stockX0, axisY - 0.130]
    ], 0.054, accent));
    g.add(box(0.020, 0.185, 0.058, MAT.blackPoly, stockX0 - 0.005, axisY - 0.040, 0));
  }
  if(cfg.cheek) g.add(box(stockL * 0.55, 0.030, 0.058, accent, stockX0 + stockL * 0.45, axisY + 0.062, 0));

  /* ---- Receptor ---- */
  if(cfg.bullpup){
    g.add(prof([
      [stockX0 + 0.02, axisY + 0.062], [recvX1, axisY + 0.055],
      [recvX1, recvBot + 0.01], [stockX0 + stockL * 0.6, recvBot - 0.015],
      [stockX0 + 0.02, axisY - 0.105]
    ], 0.072, finish));
  } else {
    g.add(prof([
      [recvX0, recvBot], [recvX1, recvBot + 0.012], [recvX1, recvTop - 0.015],
      [recvX1 - 0.03, recvTop], [recvX0 + 0.02, recvTop], [recvX0, recvTop - 0.02]
    ], cfg.recvDepth || 0.070, finish));
  }
  /* Puerto de expulsión y selector, embutidos en el costado */
  if(!cfg.noEject){
    g.add(box(0.085, 0.038, 0.006, MAT.blackPoly, recvX1 - 0.11, axisY + 0.018, (cfg.recvDepth || 0.070) / 2 + 0.001));
    g.add(cylZ(0.013, 0.018, MAT.steel, recvX0 + 0.10, axisY - 0.020, (cfg.recvDepth || 0.070) / 2 + 0.006, 10));
  }
  /* Corredera/cerrojo móvil (animación de disparo) */
  if(cfg.bolt){
    const bolt = new THREE.Group();
    if (ES_PRUEBA) bolt.position.set(recvX1 - 0.145, axisY + 0.005, 0);
    const ox = ES_PRUEBA ? recvX1 - 0.145 : 0, oy = ES_PRUEBA ? axisY + 0.005 : 0;
    bolt.add(cylX(0.020, 0.020, 0.13, MAT.steel, recvX1 - 0.10 - ox, axisY + 0.022 - oy, 0, 12));
    const handle = cylZ(0.009, 0.075, MAT.darkSteel, recvX1 - 0.145 - ox, axisY + 0.005 - oy, 0.055, 10);
    handle.rotation.x = Math.PI / 2 - 0.35;
    bolt.add(handle);
    bolt.add(ball(0.019, MAT.blackPoly, recvX1 - 0.145 - ox, axisY - 0.008 - oy, 0.095));
    g.add(bolt);
    movingSlide = bolt;
  } else if(cfg.charging){
    const slide = new THREE.Group();
    slide.add(box(0.10, 0.030, 0.050, MAT.steel, recvX1 - 0.09, axisY + 0.020, (cfg.recvDepth || 0.070) / 2 - 0.01));
    g.add(slide);
    movingSlide = slide;
  }

  /* ---- Guardamanos ---- */
  const hgY = axisY - 0.008, hgH = cfg.hgH || 0.088;
  if(hgL > 0.03){
    if(cfg.hgType === 'wood'){
      g.add(prof([
        [recvX1 - 0.01, hgY + hgH / 2], [hgX1, hgY + hgH * 0.32],
        [hgX1, hgY - hgH * 0.38], [recvX1 - 0.01, hgY - hgH / 2]
      ], 0.058, MAT.wood));
    } else if(cfg.hgType === 'round'){
      g.add(cylX(hgH / 2, hgH / 2, hgL, accent, recvX1 + hgL / 2, hgY, 0, 18));
    } else if(cfg.hgType === 'shroud'){
      g.add(cylX(hgH / 2, hgH / 2, hgL, finish, recvX1 + hgL / 2, hgY + 0.012, 0, 18));
      const holes = Math.max(4, Math.floor(hgL / 0.07));
      for(let i = 0; i < holes; i++) for(const s of [1, -1])
        g.add(cylZ(0.011, 0.008, MAT.blackPoly, recvX1 + 0.05 + i * (hgL - 0.09) / (holes - 1), hgY + 0.012, s * (hgH / 2 - 0.002), 10));
    } else {
      g.add(prof([
        [recvX1 - 0.01, hgY + hgH / 2], [hgX1 - 0.02, hgY + hgH / 2],
        [hgX1, hgY + hgH * 0.18], [hgX1, hgY - hgH * 0.30],
        [hgX1 - 0.03, hgY - hgH / 2], [recvX1 - 0.01, hgY - hgH / 2]
      ], 0.062, accent));
      if(cfg.vents){
        const n = cfg.vents;
        for(let i = 0; i < n; i++) for(const s of [1, -1])
          g.add(box(0.034, 0.014, 0.006, MAT.blackPoly,
            recvX1 + 0.06 + i * (hgL - 0.12) / Math.max(1, n - 1), hgY + 0.008, s * 0.032));
      }
    }
  }
  /* Tubo de gas sobre el guardamanos (AK/Galil/Saiga) */
  if(cfg.gasTube){
    g.add(cylX(0.020, 0.020, hgL * 0.92, cfg.gasWood ? MAT.wood : MAT.darkSteel, recvX1 + hgL * 0.48, axisY + 0.062, 0, 14));
    g.add(box(0.045, 0.075, 0.045, MAT.darkSteel, hgX1 - 0.02, axisY + 0.030, 0));
  }

  /* ---- Cañón expuesto ---- */
  const barrelR = cfg.barrelR || 0.017;
  if(barrelL > 0.02 && !(ES_PRUEBA && cfg.twinBarrel))
    g.add(cylX(barrelR * 0.92, barrelR * 1.12, barrelL + 0.06, MAT.darkSteel, hgX1 + barrelL / 2 - 0.02, axisY + (cfg.barrelUp || 0.012), 0, 16));
  const barrelY = axisY + (cfg.barrelUp || 0.012);
  if(cfg.frontPost) ironSights(g, recvX0 + 0.07, hgX1 + barrelL * 0.55, recvTop, 0.055);

  /* ---- Empuñadura y gatillo ---- */
  const gripX = cfg.gripX != null ? cfg.gripX : recvX0 + recvL * 0.30;
  if(cfg.grip !== false){
    g.add(gripMesh(gripX, recvBot + 0.02, cfg.gripLen || 0.175, 0.072, 0.050, cfg.gripMat || accent, 0.34));
    triggerGuard(g, gripX + 0.095, recvBot + 0.005, 0.050);
  }

  /* ---- Cargador ---- */
  const magX = cfg.magX != null ? cfg.magX : recvX1 - recvL * 0.28;
  const magType = cfg.magType || 'box';
  if(magType === 'box' || magType === 'curved' || magType === 'straight'){
    const mag = magMesh(cfg.magLen || 0.27, cfg.magW || 0.068, 0.044,
      cfg.magMat || MAT.darkSteel, magType === 'curved' ? (cfg.magCurve || 0.075) : 0.012);
    mag.position.set(magX, recvBot + 0.035, 0);
    mag.rotation.z = cfg.magAngle || 0;
    g.add(mag);
    movingMag = mag;
  } else if(magType === 'drum'){
    const drum = new THREE.Group();
    const R = cfg.drumR || 0.125;
    drum.position.set(magX, recvBot - R + 0.055, 0);
    drum.add(cylZ(R, 0.062, MAT.darkSteel, 0, 0, 0, 26));
    drum.add(cylZ(R * 0.30, 0.075, accent, 0, 0, 0, 16));
    drum.add(box(0.070, 0.090, 0.048, MAT.darkSteel, 0, R - 0.01, 0));
    g.add(drum);
    movingMag = drum;
  } else if(magType === 'boxAmmo'){
    const ammo = new THREE.Group();
    ammo.position.set(magX, recvBot - 0.085, 0.045);
    ammo.add(box(0.20, 0.19, 0.11, accent, 0, 0, 0));
    ammo.add(box(0.21, 0.030, 0.12, MAT.darkSteel, 0, 0.105, 0));
    g.add(ammo);
    movingMag = ammo;
    /* Cinta de munición del receptor a la caja */
    const belt = box(0.16, 0.028, 0.045, MAT.brass, magX - 0.02, recvBot + 0.015, 0.045);
    belt.rotation.z = 0.35;
    g.add(belt);
  } else if(magType === 'internal'){
    const floor = box(0.16, 0.035, 0.045, MAT.darkSteel, magX, recvBot - 0.012, 0);
    g.add(floor);
    movingMag = floor;
  }

  /* ---- Mira ---- */
  const sight = cfg.sight || 'irons';
  const sightX = cfg.sightX != null ? cfg.sightX : (recvX0 + recvX1) / 2;
  if(sight === 'reddot'){
    g.add(box(recvL * 0.8, 0.014, 0.042, MAT.darkSteel, sightX, recvTop + 0.007, 0));
    redDot(g, sightX + 0.02, recvTop + 0.014);
    ironSights(g, recvX0 + 0.06, hgX1 - 0.05, recvTop, 0.040);
  } else if(sight === 'scope'){
    scope(g, sightX, recvTop, cfg.scopeLen || 0.34, cfg.scopeR || 0.030);
  } else if(sight === 'carry'){
    carryHandle(g, sightX, recvTop, Math.min(0.36, recvL + hgL * 0.4));
    ironSights(g, recvX0 + 0.05, hgX1 + barrelL * 0.4, recvTop, 0.075);
  } else if(sight === 'irons'){
    ironSights(g, recvX0 + 0.07, cfg.frontSightX != null ? cfg.frontSightX : hgX1 - 0.04, recvTop, cfg.sightH || 0.048);
  }

  /* ---- Accesorios montados ---- */
  if(cfg.foregrip){
    const fg = gripMesh(recvX1 + hgL * 0.55, hgY - hgH / 2 + 0.02, 0.13, 0.058, 0.046, accent, 0.16);
    g.add(fg);
  }
  if(cfg.light) weaponLight(g, recvX1 + hgL * 0.72, hgY - hgH / 2);
  if(cfg.bipod) bipod(g, recvX1 + hgL * 0.78, hgY - hgH / 2 + 0.01, cfg.bipodLen || 0.30);

  const mx = muzzleDevice(g, cfg.muzzle || 'hider', barrelX1, barrelY, barrelR + 0.004);
  muzzlePoint.set(mx, barrelY, 0);
  g.userData.parts = { stockX0, recvX0, recvX1, hgX1, barrelX1, axisY, recvTop, recvBot, gripX, magX };
  /* Agarre real: centro de la empuñadura y bajo el guardamanos. */
  g.userData.gripPoint = [gripX - Math.sin(0.34) * 0.075, recvBot + 0.02 - Math.cos(0.34) * 0.075];
  g.userData.supportPoint = [recvX1 + hgL * 0.52, axisY - 0.088];
  return g;
}

/* --------------------------------------------------------------
   SUBFUSILES
-------------------------------------------------------------- */
function buildSMGModel(w){
  const id = (w.id || '').toLowerCase();
  const base = { stock: 0.34, recv: 0.42, hg: 0.26, barrel: 0.14, magLen: 0.30, sight: 'irons', muzzle: 'hider', charging: true };
  if(id.includes('p90')){
    const g = longGun(w, Object.assign({}, base, {
      stock: 0.30, recv: 0.62, hg: 0.10, barrel: 0.10, recvH: 0.16, bullpup: true,
      stockType: 'thumbhole', magType: 'none', sight: 'reddot', grip: false, muzzle: 'hider'
    }));
    const p = g.userData.parts;
    /* Cargador superior translúcido oscuro + empuñadura integral */
    g.add(box(0.46, 0.045, 0.055, MAT.smoke, p.recvX0 + 0.34, p.recvTop + 0.030, 0));
    g.add(box(0.46, 0.014, 0.060, MAT.darkSteel, p.recvX0 + 0.34, p.recvTop + 0.058, 0));
    g.add(gripMesh(p.recvX0 + 0.30, p.recvBot + 0.02, 0.165, 0.070, 0.050, MAT.blackPoly, 0.30));
    triggerGuard(g, p.recvX0 + 0.40, p.recvBot + 0.005, 0.048);
    const fg = gripMesh(p.hgX1 - 0.06, p.recvBot + 0.03, 0.13, 0.060, 0.046, MAT.blackPoly, 0.42);
    g.add(fg);
    return g;
  }
  if(id.includes('vector')){
    const g = longGun(w, Object.assign({}, base, {
      stock: 0.36, recv: 0.40, hg: 0.16, barrel: 0.12, recvH: 0.15, stockType: 'folding',
      sight: 'reddot', muzzle: 'suppressor', magLen: 0.34, magAngle: -0.18, vents: 3
    }));
    const p = g.userData.parts;
    g.add(prof([[p.recvX0 + 0.05, p.recvBot], [p.recvX1, p.recvBot], [p.recvX1 - 0.06, p.recvBot - 0.10],
      [p.recvX0 + 0.14, p.recvBot - 0.10]], 0.062, MAT.blackPoly));
    return g;
  }
  if(id.includes('mp5')) return longGun(w, Object.assign({}, base, {
    stock: 0.30, recv: 0.44, hg: 0.30, barrel: 0.10, stockType: 'retractable',
    hgType: 'round', magType: 'curved', magCurve: 0.045, magLen: 0.29, sightH: 0.055
  }));
  if(id.includes('mp7')) return longGun(w, Object.assign({}, base, {
    stock: 0.26, recv: 0.38, hg: 0.14, barrel: 0.08, stockType: 'retractable',
    sight: 'reddot', foregrip: true, light: true, magLen: 0.24, magW: 0.058
  }));
  if(id.includes('ump')) return longGun(w, Object.assign({}, base, {
    stock: 0.38, recv: 0.42, hg: 0.28, barrel: 0.10, stockType: 'folding',
    magType: 'straight', magLen: 0.32, vents: 3
  }));
  if(id.includes('mac_10') || id.includes('uzi')){
    const isUzi = id.includes('uzi');
    const g = longGun(w, Object.assign({}, base, {
      stock: isUzi ? 0.30 : 0.22, recv: 0.40, hg: 0.05, barrel: isUzi ? 0.14 : 0.10,
      recvH: 0.145, stockType: 'folding', finish: MAT.parkerized,
      muzzle: isUzi ? 'hider' : 'suppressor', magType: 'none', gripLen: 0.19
    }));
    const p = g.userData.parts;
    const mag = magMesh(0.22, 0.060, 0.042, MAT.darkSteel, 0.01);
    mag.position.set(p.gripX - 0.035, p.recvBot - 0.10, 0);
    mag.rotation.z = 0.34;
    g.add(mag);
    movingMag = mag;
    return g;
  }
  if(id.includes('ppsh')) return longGun(w, Object.assign({}, base, {
    stock: 0.42, recv: 0.36, hg: 0.34, barrel: 0.08, stockType: 'wood', hgType: 'shroud',
    finish: MAT.blued, magType: 'drum', drumR: 0.135, muzzle: 'none', gripMat: MAT.wood
  }));
  if(id.includes('thompson')){
    const g = longGun(w, Object.assign({}, base, {
      stock: 0.42, recv: 0.44, hg: 0.10, barrel: 0.30, stockType: 'wood',
      finish: MAT.blued, magType: 'drum', drumR: 0.13, muzzle: 'comp', gripMat: MAT.wood, foregrip: false
    }));
    const p = g.userData.parts;
    g.add(gripMesh(p.hgX1 - 0.02, p.recvBot + 0.03, 0.15, 0.062, 0.048, MAT.wood, 0.38));
    g.add(cylX(0.026, 0.026, 0.16, MAT.darkSteel, p.hgX1 + 0.06, p.axisY + 0.012, 0, 14));
    return g;
  }
  if(id.includes('sterling')){
    const g = longGun(w, Object.assign({}, base, {
      stock: 0.32, recv: 0.34, hg: 0.34, barrel: 0.08, stockType: 'folding',
      hgType: 'shroud', finish: MAT.parkerized, magType: 'none'
    }));
    const p = g.userData.parts;
    const mag = magMesh(0.30, 0.058, 0.040, MAT.darkSteel, 0.05);
    mag.position.set(p.recvX1 - 0.06, p.axisY, 0.05);
    mag.rotation.x = -Math.PI / 2 + 0.15;
    g.add(mag);
    movingMag = mag;
    return g;
  }
  if(id.includes('calico')){
    const g = longGun(w, Object.assign({}, base, {
      stock: 0.30, recv: 0.42, hg: 0.20, barrel: 0.14, stockType: 'retractable', magType: 'none'
    }));
    const p = g.userData.parts;
    g.add(cylX(0.052, 0.052, 0.44, MAT.blackPoly, p.recvX0 + 0.26, p.recvTop + 0.055, 0, 18));
    for(let i = 0; i < 4; i++)
      g.add(cylX(0.057, 0.057, 0.016, MAT.darkSteel, p.recvX0 + 0.10 + i * 0.11, p.recvTop + 0.055, 0, 18));
    return g;
  }
  if(id.includes('pp_19')) return longGun(w, Object.assign({}, base, {
    stock: 0.36, recv: 0.40, hg: 0.26, barrel: 0.12, stockType: 'folding',
    accent: MAT.sovietPlum, magType: 'curved', magCurve: 0.06, gasTube: true
  }));
  if(id.includes('colt_9mm')) return longGun(w, Object.assign({}, base, {
    stock: 0.36, recv: 0.42, hg: 0.28, barrel: 0.12, stockType: 'telescopic',
    sight: 'carry', magType: 'straight', magLen: 0.32, vents: 5
  }));
  if(id.includes('scar_sc')) return longGun(w, Object.assign({}, base, {
    stock: 0.34, recv: 0.42, hg: 0.24, barrel: 0.10, stockType: 'folding',
    finish: MAT.tanPoly, accent: MAT.tanDark, sight: 'reddot', foregrip: true, vents: 5
  }));
  if(/scorpion|mpx|mp9|mx4|pp_2000|apc9|spectre|mpk/.test(id)) return longGun(w, Object.assign({}, base, {
    stock: 0.34, recv: 0.42, hg: 0.24, barrel: 0.11,
    stockType: id.includes('mpk') ? 'fixed' : 'folding',
    sight: /spectre|mpk|pp_2000/.test(id) ? 'irons' : 'reddot',
    muzzle: id.includes('mp9') ? 'suppressor' : 'hider',
    light: /scorpion|mx4|apc9/.test(id), vents: 5,
    magType: 'curved', magCurve: 0.035
  }));
  return longGun(w, base);
}

/* --------------------------------------------------------------
   FUSILES
-------------------------------------------------------------- */
function buildRifleModel(w){
  const id = (w.id || '').toLowerCase();
  const base = { stock: 0.42, recv: 0.46, hg: 0.42, barrel: 0.22, magLen: 0.28, sight: 'reddot', muzzle: 'hider', charging: true, vents: 6 };
  if(/ak_47|ak_74m|ak_12|galil/.test(id)){
    const wood = id.includes('ak_47');
    return longGun(w, Object.assign({}, base, {
      stock: 0.44, recv: 0.44, hg: 0.34, barrel: 0.24,
      stockType: wood ? 'wood' : (id.includes('ak_12') ? 'telescopic' : 'folding'),
      hgType: wood ? 'wood' : 'box', gasTube: true, gasWood: wood,
      accent: wood ? MAT.wood : (id.includes('ak_74m') ? MAT.sovietPlum : MAT.blackPoly),
      sight: id.includes('ak_12') ? 'reddot' : 'irons', sightH: 0.060,
      muzzle: wood ? 'slant' : 'brake', magType: 'curved', magCurve: 0.085, magLen: 0.32,
      gripMat: wood ? MAT.wood : MAT.blackPoly, vents: wood ? 0 : 4
    }));
  }
  if(/aug|tavor|famas|sa80|f2000|qbz|mdr/.test(id)){
    const green = /aug|sa80/.test(id);
    return longGun(w, Object.assign({}, base, {
      stock: 0.34, recv: 0.52, hg: 0.30, barrel: 0.20, bullpup: true,
      stockType: 'thumbhole', finish: green ? MAT.odGreen : MAT.blackPoly,
      accent: green ? MAT.odGreen : MAT.blackPoly,
      sight: /aug|sa80|f2000/.test(id) ? 'scope' : (/famas|qbz/.test(id) ? 'carry' : 'reddot'),
      scopeLen: 0.26, scopeR: 0.026, magLen: 0.27, magType: 'curved', magCurve: 0.04,
      gripX: undefined, vents: 4
    }));
  }
  if(/scar/.test(id)) return longGun(w, Object.assign({}, base, {
    stock: 0.40, recv: 0.48, hg: 0.40, barrel: 0.22, stockType: 'folding',
    finish: MAT.tanPoly, accent: MAT.tanDark, recvH: 0.13,
    sight: id.includes('scar_h') ? 'scope' : 'reddot', scopeLen: 0.30,
    muzzle: id.includes('scar_h') ? 'brake' : 'hider', magLen: 0.27, cheek: true
  }));
  if(/as_val|honey/.test(id)) return longGun(w, Object.assign({}, base, {
    stock: 0.40, recv: 0.42, hg: 0.20, barrel: 0.16,
    stockType: id.includes('val') ? 'skeleton' : 'retractable',
    finish: id.includes('honey') ? MAT.tanPoly : MAT.darkSteel,
    accent: id.includes('honey') ? MAT.tanDark : MAT.darkWood,
    sight: id.includes('val') ? 'irons' : 'reddot', muzzle: 'suppressor', magLen: 0.26
  }));
  if(/g36|m16/.test(id)) return longGun(w, Object.assign({}, base, {
    stock: 0.44, recv: 0.44, hg: 0.44, barrel: id.includes('m16') ? 0.30 : 0.18,
    stockType: id.includes('m16') ? 'fixed' : 'folding', sight: 'carry',
    magType: 'curved', magCurve: 0.04, magMat: id.includes('g36') ? MAT.smoke : MAT.darkSteel
  }));
  if(/g3|fal|m14/.test(id)) return longGun(w, Object.assign({}, base, {
    stock: 0.46, recv: 0.46, hg: 0.42, barrel: 0.28, stockType: /fal|m14/.test(id) ? 'wood' : 'fixed',
    hgType: /fal|m14/.test(id) ? 'wood' : 'box',
    accent: id.includes('g3') ? MAT.odGreen : MAT.wood,
    sight: id.includes('m14') ? 'scope' : 'irons', scopeLen: 0.32,
    muzzle: 'brake', magLen: 0.26, magW: 0.074, vents: 3
  }));
  if(/mcx|acr/.test(id)) return longGun(w, Object.assign({}, base, {
    finish: MAT.tanPoly, accent: MAT.tanDark, stockType: id.includes('mcx') ? 'skeleton' : 'folding',
    muzzle: id.includes('mcx') ? 'suppressor' : 'hider', vents: 7
  }));
  if(/ar_15|m4a1|hk416|r5/.test(id)) return longGun(w, Object.assign({}, base, {
    stock: 0.40, recv: 0.44, hg: 0.40, barrel: id.includes('ar_15') ? 0.28 : 0.20,
    stockType: id.includes('ar_15') ? 'fixed' : 'telescopic',
    sight: id.includes('ar_15') ? 'irons' : 'reddot',
    foregrip: id.includes('m4a1'), light: id.includes('m4a1'),
    accent: id.includes('hk416') ? MAT.tanDark : MAT.blackPoly, vents: 6
  }));
  return longGun(w, Object.assign({}, base, { stockType: 'folding' }));
}

/* --------------------------------------------------------------
   ESCOPETAS: cañón + tubo cargador + bomba. Sin ópticas:
   punto de mira (clásicas) o alza fantasma (tácticas).
-------------------------------------------------------------- */
function buildShotgunModel(w){
  const id = (w.id || '').toLowerCase();
  const tactical = /benelli|spas|saiga|aa_12|ksg|dp_12|origin|uts|striker|1301|jackhammer|fabarm|franchi/.test(id);
  const wood = /m870|winchester|remington_11|browning|stoeger|super_shorty/.test(id);
  const bullpup = /ksg|uts|jackhammer/.test(id);
  const shorty = /super_shorty|shockwave/.test(id);
  const g = longGun(w, {
    stock: shorty ? 0.10 : 0.44, recv: bullpup ? 0.52 : 0.40,
    hg: shorty ? 0.30 : 0.44, barrel: shorty ? 0.16 : 0.34,
    stockType: shorty ? 'birdshead' : (bullpup ? 'thumbhole' : (/spas_12|saiga|striker/.test(id) ? 'folding' : (wood ? 'wood' : 'fixed'))),
    finish: wood ? MAT.blued : MAT.darkSteel, accent: wood ? MAT.wood : MAT.blackPoly,
    hgType: 'none', sight: 'none', muzzle: 'choke', barrelR: 0.024, barrelUp: 0.030,
    twinBarrel: id.includes('dp_12'),
    magType: /saiga|origin|franchi/.test(id) ? 'curved' : (/aa_12|striker|jackhammer/.test(id) ? 'drum' : 'none'),
    magLen: 0.30, magCurve: 0.05, drumR: 0.125, magW: 0.075,
    gripMat: wood ? MAT.wood : MAT.blackPoly, light: /benelli|1301/.test(id), noEject: false
  });
  const p = g.userData.parts;
  const barrelY = p.axisY + 0.030, tubeY = p.axisY - 0.038;
  /* Tubo cargador bajo el cañón (no en las de cargador extraíble) */
  if(!/saiga|origin|franchi|aa_12|striker|jackhammer/.test(id)){
    g.add(cylX(0.021, 0.021, (p.barrelX1 - p.recvX1) * 0.94, MAT.darkSteel,
      (p.recvX1 + p.barrelX1) / 2, tubeY, 0, 16));
    g.add(cylX(0.026, 0.026, 0.035, MAT.blackPoly, p.barrelX1 - 0.05, tubeY, 0, 14));
  }
  /* Bomba / guardamanos móvil: solo si hay tubo cargador (en prueba, las de
     cargador extraíble/tambor llevan guardamanos fijo, sin bomba flotante) */
  const hasTube = !/saiga|origin|franchi|aa_12|striker|jackhammer/.test(id);
  const pump = new THREE.Group();
  const pumpX = p.recvX1 + (p.hgX1 - p.recvX1) * 0.45;
  const pumpMat = wood ? MAT.wood : MAT.blackPoly;
  pump.add(prof([
    [pumpX - 0.15, tubeY + 0.045], [pumpX + 0.15, tubeY + 0.045],
    [pumpX + 0.17, tubeY - 0.01], [pumpX + 0.13, tubeY - 0.052],
    [pumpX - 0.13, tubeY - 0.052], [pumpX - 0.17, tubeY - 0.01]
  ], 0.060, pumpMat));
  for(let i = 0; i < 5; i++)
    pump.add(box(0.014, 0.085, 0.064, MAT.darkSteel, pumpX - 0.11 + i * 0.055, tubeY - 0.002, 0));
  g.add(pump);
  movingSlide = (ES_PRUEBA && !hasTube) ? null : pump;
  g.userData.supportPoint = [pumpX, tubeY - 0.045];
  if(/spas_12|winchester/.test(id)){
    /* Escudo térmico perforado sobre el cañón */
    g.add(cylX(0.038, 0.038, 0.42, MAT.darkSteel, p.recvX1 + 0.26, barrelY, 0, 18));
    for(let i = 0; i < 6; i++) for(const s of [1, -1])
      g.add(cylZ(0.010, 0.008, MAT.blackPoly, p.recvX1 + 0.09 + i * 0.07, barrelY, s * 0.036, 10));
  }
  if(id.includes('dp_12')){
    for(const s of [1, -1])
      g.add(cylX(0.023, 0.025, p.barrelX1 - p.recvX1, MAT.darkSteel,
        (p.recvX1 + p.barrelX1) / 2, barrelY, s * 0.034, 16));
  }
  if(bullpup && !id.includes('jackhammer')){
    /* Segundo tubo del KSG/UTS */
    g.add(cylX(0.019, 0.019, (p.barrelX1 - p.recvX1) * 0.9, MAT.darkSteel,
      (p.recvX1 + p.barrelX1) / 2, tubeY, 0.038, 14));
  }
  /* Mira correcta de escopeta */
  if(tactical){
    const ring = cylX(0.034, 0.034, 0.018, MAT.darkSteel, p.recvX0 + 0.10, barrelY + 0.075, 0, 18);
    g.add(ring);
    g.add(cylX(0.020, 0.020, 0.022, MAT.blackPoly, p.recvX0 + 0.10, barrelY + 0.075, 0, 18));
    g.add(box(0.035, 0.050, 0.040, MAT.darkSteel, p.recvX0 + 0.10, barrelY + 0.032, 0));
    g.add(box(0.014, 0.055, 0.012, MAT.darkSteel, p.barrelX1 - 0.07, barrelY + 0.045, 0));
    g.add(box(0.028, 0.045, 0.007, MAT.darkSteel, p.barrelX1 - 0.07, barrelY + 0.040, 0.028));
    g.add(box(0.028, 0.045, 0.007, MAT.darkSteel, p.barrelX1 - 0.07, barrelY + 0.040, -0.028));
  } else {
    const ribLen = p.barrelX1 - p.recvX1 - 0.04;
    g.add(box(ribLen, 0.010, 0.024, MAT.darkSteel, p.recvX1 + ribLen / 2, barrelY + 0.030, 0));
    g.add(ball(0.011, MAT.brass, p.barrelX1 - 0.045, barrelY + 0.042, 0));
  }
  return g;
}

/* --------------------------------------------------------------
   FRANCOTIRADORES: culata, cerrojo, cañón largo y telescópica.
-------------------------------------------------------------- */
function buildSniperModel(w){
  const id = (w.id || '').toLowerCase();
  const semi = /dragunov|sr_25|vss|ebr|m110|psg1|wa2000|g28|scar_20/.test(id);
  const wood = /remington_700|dragunov|vss|psg1|wa2000|mosin/.test(id);
  const big = /barrett|osv/.test(id);
  const bullpup = /srs|wa2000/.test(id);
  const g = longGun(w, {
    stock: bullpup ? 0.30 : 0.50, recv: bullpup ? 0.50 : 0.42,
    hg: semi ? 0.40 : 0.30, barrel: big ? 0.62 : (semi ? 0.34 : 0.52),
    stockType: bullpup ? 'thumbhole' : (/dragunov|vss/.test(id) ? 'skeleton' :
      (/awm|dvl|ssg/.test(id) ? 'folding' : (wood ? 'wood' : 'fixed'))),
    finish: /awm|m40|sv_98|sako/.test(id) ? MAT.odGreen :
      (/cheytac|srs|ebr|m110|g28|scar_20/.test(id) ? MAT.tanPoly : MAT.darkSteel),
    accent: wood ? MAT.wood : (/cheytac|srs|ebr|m110|g28|scar_20/.test(id) ? MAT.tanDark :
      (/awm|m40|sv_98|sako/.test(id) ? MAT.odGreen : MAT.blackPoly)),
    hgType: semi ? 'box' : 'none', sight: 'scope',
    scopeLen: big ? 0.40 : 0.36, scopeR: big ? 0.034 : 0.030,
    muzzle: /vss|dvl|m110/.test(id) ? 'suppressor' : 'brake',
    barrelR: big ? 0.026 : 0.019, bolt: !semi, charging: semi,
    magType: /mosin|remington_700|m40|m24/.test(id) ? 'internal' : 'box',
    magLen: semi ? 0.24 : 0.17, magW: 0.072, magCurve: 0.03,
    bipod: true, bipodLen: big ? 0.34 : 0.30, cheek: !wood, vents: semi ? 6 : 0,
    gripMat: wood ? MAT.wood : MAT.blackPoly
  });
  const p = g.userData.parts;
  if(big){
    /* Freno de boca grande tipo Barrett + asa de transporte */
    g.add(box(0.16, 0.030, 0.040, MAT.darkSteel, p.recvX1 + 0.10, p.recvTop + 0.10, 0));
    g.add(box(0.030, 0.070, 0.035, MAT.darkSteel, p.recvX1 + 0.04, p.recvTop + 0.055, 0));
    g.add(box(0.030, 0.070, 0.035, MAT.darkSteel, p.recvX1 + 0.16, p.recvTop + 0.055, 0));
  }
  if(id.includes('mosin')){
    /* Guardamanos de madera hasta casi la boca */
    g.add(prof([[p.recvX1 - 0.02, p.axisY + 0.01], [p.barrelX1 - 0.10, p.axisY + 0.005],
      [p.barrelX1 - 0.10, p.axisY - 0.045], [p.recvX1 - 0.02, p.axisY - 0.055]], 0.052, MAT.wood));
  }
  return g;
}

/* --------------------------------------------------------------
   AMETRALLADORAS: receptor grande, caja/tambor, bípode, hierro.
-------------------------------------------------------------- */
function buildLMGModel(w){
  const id = (w.id || '').toLowerCase();
  if(id.includes('minigun')){
    const g = new THREE.Group();
    g.add(prof([[-0.40, -0.075], [0.05, -0.075], [0.10, 0.02], [0.05, 0.115], [-0.36, 0.115], [-0.42, 0.02]], 0.11, MAT.darkSteel));
    g.add(box(0.30, 0.045, 0.060, MAT.blackPoly, -0.18, 0.185, 0));
    g.add(box(0.035, 0.060, 0.050, MAT.darkSteel, -0.30, 0.145, 0));
    g.add(box(0.035, 0.060, 0.050, MAT.darkSteel, -0.06, 0.145, 0));
    g.add(gripMesh(-0.34, -0.08, 0.17, 0.070, 0.052, MAT.blackPoly, 0.30));
    triggerGuard(g, -0.24, -0.09, 0.048);
    const barrels = new THREE.Group();
    barrels.position.set(0.08, 0.02, 0);
    for(let i = 0; i < 6; i++){
      const a = i / 6 * Math.PI * 2;
      barrels.add(cylX(0.016, 0.016, 0.62, MAT.darkSteel, 0.31, Math.cos(a) * 0.052, Math.sin(a) * 0.052, 12));
    }
    barrels.add(cylX(0.075, 0.075, 0.035, MAT.blackPoly, 0.10, 0, 0, 20));
    barrels.add(cylX(0.075, 0.075, 0.030, MAT.blackPoly, 0.52, 0, 0, 20));
    g.add(barrels);
    movingSlide = barrels;
    const ammo = new THREE.Group();
    ammo.position.set(-0.12, -0.205, 0);
    ammo.add(box(0.32, 0.19, 0.15, MAT.odGreen, 0, 0, 0));
    ammo.add(box(0.35, 0.035, 0.17, MAT.darkSteel, 0, 0.125, 0));
    g.add(ammo);
    movingMag = ammo;
    muzzlePoint.set(0.72, 0.02, 0);
    return g;
  }
  const drum = /mg42|mg3|ultimax/.test(id);
  const wood = /pkm|rpk|mg42/.test(id);
  const g = longGun(w, {
    stock: 0.44, recv: 0.50, hg: /mg42|mg3/.test(id) ? 0.52 : 0.38,
    barrel: /rpk/.test(id) ? 0.42 : 0.26, recvH: 0.14, recvDepth: 0.085,
    stockType: /pkm/.test(id) ? 'skeleton' : (/negev|minimi/.test(id) ? 'folding' : (wood ? 'wood' : 'fixed')),
    finish: /mg42/.test(id) ? MAT.parkerized : MAT.darkSteel,
    accent: wood ? MAT.wood : (/hk21/.test(id) ? MAT.odGreen : MAT.blackPoly),
    hgType: /mg42|mg3/.test(id) ? 'shroud' : 'box', hgH: 0.10,
    sight: /m249|minimi|qjy|pecheneg|m60/.test(id) ? 'carry' : 'irons', sightH: 0.055,
    muzzle: /rpk/.test(id) ? 'slant' : 'hider', barrelR: 0.021,
    magType: drum ? 'drum' : (/rpk/.test(id) ? 'curved' : 'boxAmmo'),
    drumR: 0.135, magLen: 0.36, magCurve: 0.09, magW: 0.072,
    bipod: true, bipodLen: 0.34, charging: true, vents: 6,
    gripMat: wood ? MAT.wood : MAT.blackPoly
  });
  const p = g.userData.parts;
  if(/m249|minimi|m240|negev|stoner/.test(id)){
    /* Asa de transporte sobre el cañón */
    g.add(box(0.20, 0.028, 0.045, MAT.blackPoly, p.hgX1 - 0.08, p.recvTop + 0.085, 0));
    g.add(box(0.030, 0.060, 0.040, MAT.darkSteel, p.hgX1 - 0.16, p.recvTop + 0.045, 0));
    g.add(box(0.030, 0.060, 0.040, MAT.darkSteel, p.hgX1 - 0.01, p.recvTop + 0.045, 0));
  }
  return g;
}

const CLASS_LEN = { Pistola:0.42, Subfusil:0.78, Fusil:0.98, Escopeta:1.0, Francotirador:1.28, Ametralladora:1.08 };
export function buildArsenalWeapon(weapon){
  movingSlide = null; movingMag = null; movingDrum = null;
  muzzlePoint = new THREE.Vector3(0,0,0);
  const w = { id: weapon.id, name: weapon.name, cls: weapon.class || weapon.cls || 'Fusil' };
  let gun;
  if(w.cls === 'Pistola') gun = buildPistolModel(w);
  else if(w.cls === 'Francotirador') gun = buildSniperModel(w);
  else if(w.cls === 'Escopeta') gun = buildShotgunModel(w);
  else if(w.cls === 'Subfusil') gun = buildSMGModel(w);
  else if(w.cls === 'Ametralladora') gun = buildLMGModel(w);
  else gun = buildRifleModel(w);
  gun.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(gun);
  const size = bbox.getSize(new THREE.Vector3());
  const center = bbox.getCenter(new THREE.Vector3());
  const grip = gun.userData.gripPoint ? new THREE.Vector3(gun.userData.gripPoint[0], gun.userData.gripPoint[1], 0)
    : new THREE.Vector3(bbox.min.x + size.x*0.34, center.y - size.y*0.1, 0);
  const support = gun.userData.supportPoint ? new THREE.Vector3(gun.userData.supportPoint[0], gun.userData.supportPoint[1], 0)
    : new THREE.Vector3(bbox.min.x + size.x*0.56, center.y, 0);
  const parts = {};
  const reg = (name, obj) => { if(obj){ obj.userData.base = obj.position.clone(); parts[name]=obj; } };
  if(w.cls === 'Escopeta') reg('pump', movingSlide);
  else if(w.cls === 'Francotirador') reg('bolt', movingSlide);
  else reg('slide', movingSlide);
  reg('magazine', movingMag);
  reg('drum', movingDrum);
  // Casquillo expulsado (oculto hasta disparar), como en el arsenal
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,0.04,8), MAT.brass);
  shell.position.set(grip.x + size.x*0.12, muzzlePoint.y + 0.03, 0.07);
  shell.visible = false; gun.add(shell); reg('shell', shell);
  gun.userData.parts = parts;
  gun.userData.grip = grip; gun.userData.support = support;
  gun.userData.muzzle = muzzlePoint.clone();
  gun.userData.size = size; gun.userData.center = center;
  gun.userData.targetLen = CLASS_LEN[w.cls] || 0.98;
  if (ES_PRUEBA) {
    // Proporciones reales por modelo: nada de escala fija que iguale una PPK y una Desert Eagle
    const idl = String(w.id || '').toLowerCase();
    let k = 0.90 + hash01(idl, 'len') * 0.20;
    if (/ppk|deringer|lc9|shield|g42|p365/.test(idl)) k = 0.74;
    else if (/desert|raging|python|gp100|rhino/.test(idl)) k = 1.10;
    else if (/barrett|osv|cheytac/.test(idl)) k = 1.14;
    else if (/minigun/.test(idl)) k = 1.08;
    else if (/super_shorty|shockwave/.test(idl)) k = 0.80;
    else if (/mosin|mg42|pkm/.test(idl)) k = 1.09;
    gun.userData.targetLen *= k;
  }
  gun.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=false; } });
  return gun;
}
// Holder orientado como el juego (largo en +Z, boca al frente), empuñadura en el origen.
export function arsenalHolder(weapon){
  const gun = buildArsenalWeapon(weapon);
  const s = gun.userData.targetLen / Math.max(0.05, gun.userData.size.x);
  gun.scale.setScalar(s);
  gun.position.set(-gun.userData.grip.x*s, -gun.userData.grip.y*s, 0);
  const holder = new THREE.Group(); holder.name='ArsenalWeapon';
  const rot = new THREE.Group(); rot.rotation.y = -Math.PI/2; rot.add(gun); holder.add(rot);
  holder.userData.parts = gun.userData.parts;
  holder.userData.box = { L: gun.userData.targetLen, H: gun.userData.size.y*s, W: gun.userData.size.z*s, axisX:true };
  holder.userData.gun = gun;
  return holder;
}
