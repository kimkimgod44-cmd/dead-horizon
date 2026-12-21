// CLONE XIT - Catálogo de 21 vehículos (6 originales + 15 nuevos) con interior y suspensión
import * as THREE from 'three';
import { Bag, sharedMaterials, makeWheel } from './car-core.js';

// ====================================================================== parámetros comunes
// z = eje longitudinal (frente +), y = altura, x = lateral (izquierda +). Conducción a la izquierda (LHD).
function base(o) {
  const s = { w: 1.82, R: 0.34, wheelW: 0.24, yb: 0.2, seats: 5, mass: 1400, accel: 8.5, brake: 13, maxSpeed: 22, grip: 7.5, maxSteer: 0.55, fuelUse: 1, ...o };
  s.zr = -s.L / 2;
  s.zf = s.L / 2;
  s.axleF = s.wb / 2 + (o.axleShift || 0);
  s.axleR = -s.wb / 2 + (o.axleShift || 0);
  s.trackX = s.w / 2 - 0.1;
  s.cabW = s.w * 0.88;
  s.driverX = s.cabW / 2 - 0.4;
  s.wheels = s.wheels || [
    { lx: s.trackX, lz: s.axleF, front: true }, { lx: -s.trackX, lz: s.axleF, front: true },
    { lx: s.trackX, lz: s.axleR }, { lx: -s.trackX, lz: s.axleR }
  ];
  return s;
}

export const CAR_SPECS = {
  // ---- originales (ahora con el motor nuevo) ----
  interceptor: base({ id: 'interceptor', name: 'Interceptor GT', type: 'Deportivo', style: 'car', L: 4.4, w: 1.86, wb: 2.55, R: 0.34, yb: 0.14, yDeck: 0.9, yDeckEnd: 0.9, yBelt: 0.86, yHood: 0.74, yNose: 0.52, zD: -1.25, zC: -0.75, zB: 0.05, zA: 0.72, yRoof: 1.2, seats: 2, accel: 10.5, maxSpeed: 27, grip: 8.2, mass: 1350, colors: ['#7a2f27', '#27407a', '#d0d3cf'], doors: 2, spoiler: true }),
  ranger: base({ id: 'ranger', name: 'Ranger 4×4', type: 'Pickup', style: 'pickup', L: 5.2, w: 1.95, wb: 3.1, R: 0.4, wheelW: 0.3, yb: 0.3, yDeck: 1.1, yDeckEnd: 0.9, yBelt: 1.15, yHood: 1.1, yNose: 0.85, zD: -0.55, zC: -0.5, zB: 0.65, zA: 1.2, yRoof: 1.85, yBed: 0.9, bedZ: -0.6, mass: 2000, accel: 7.5, maxSpeed: 20, colors: ['#4b5b4c', '#6b6a5a', '#3b4660'], doors: 4 }),
  urban: base({ id: 'urban', name: 'Urban Sedan', type: 'Sedán', style: 'car', L: 4.55, wb: 2.65, yDeck: 0.95, yDeckEnd: 0.93, yBelt: 0.98, yHood: 0.88, yNose: 0.66, zD: -1.3, zC: -0.95, zB: 0.35, zA: 0.8, yRoof: 1.45, colors: ['#384452', '#5a2f2f', '#4f5a4a'], doors: 4 }),
  medic: base({ id: 'medic', name: 'Medic 07', type: 'Ambulancia', style: 'car', L: 5.3, w: 2.0, wb: 3.3, R: 0.38, wheelW: 0.28, yb: 0.28, yDeck: 1.3, yDeckEnd: 1.35, yBelt: 1.12, yHood: 1.05, yNose: 0.78, zD: -2.6, zC: -2.55, zB: 1.15, zA: 1.55, yRoof: 2.2, mass: 2400, accel: 7, maxSpeed: 19, colors: ['#d4d7cc'], livery: 'ambulance', doors: 2, van: true }),
  cargo: base({ id: 'cargo', name: 'Cargo Van', type: 'Furgoneta', style: 'car', L: 5.0, w: 1.95, wb: 3.0, R: 0.37, wheelW: 0.26, yb: 0.26, yDeck: 1.25, yDeckEnd: 1.3, yBelt: 1.1, yHood: 1.02, yNose: 0.76, zD: -2.45, zC: -2.4, zB: 1.1, zA: 1.45, yRoof: 2.05, mass: 2200, accel: 7.2, maxSpeed: 19.5, colors: ['#5b5141', '#8a8d86', '#3f4f63'], doors: 2, van: true, seats: 3 }),
  patrol: base({ id: 'patrol', name: 'Patrol Unit', type: 'Policial', style: 'car', L: 4.6, w: 1.92, wb: 2.75, R: 0.37, yb: 0.24, yDeck: 1.05, yDeckEnd: 1.08, yBelt: 1.1, yHood: 1.02, yNose: 0.8, zD: -2.2, zC: -1.85, zB: 0.55, zA: 1.0, yRoof: 1.75, mass: 1900, accel: 9, maxSpeed: 23, colors: ['#2e3531'], livery: 'police', doors: 4 }),

  moto: base({ id: 'moto', name: 'Moto Tracker', type: 'Motocicleta', style: 'moto', L: 2.1, w: 0.78, wb: 1.42, R: 0.32, wheelW: 0.14, yb: 0.3, yDeck: 0.85, yDeckEnd: 0.82, yBelt: 1.0, yHood: 0.86, yNose: 0.8, zD: -0.45, zC: -0.4, zB: 0.3, zA: 0.7, yRoof: 1.2, seats: 2, mass: 190, accel: 12.5, maxSpeed: 38, grip: 9.5, maxSteer: 0.62, colors: ['#b23a2a', '#242526', '#c9cbc4', '#2a4f8a'],
    wheels: [{ lx: 0, lz: 0.71, front: true }, { lx: 0, lz: -0.71 }] }),
  bici: base({ id: 'bici', name: 'Bici Urbana', type: 'Bicicleta', style: 'bici', L: 1.75, w: 0.55, wb: 1.05, R: 0.34, wheelW: 0.06, yb: 0.33, yDeck: 0.8, yDeckEnd: 0.78, yBelt: 0.95, yHood: 0.8, yNose: 0.72, zD: -0.4, zC: -0.35, zB: 0.3, zA: 0.7, yRoof: 1.15, seats: 1, mass: 85, accel: 6.2, maxSpeed: 17, grip: 11, maxSteer: 0.7, fuelUse: 0, colors: ['#3f7a4a', '#8a2f2f', '#2b3d5a', '#c9c9c1'],
    wheels: [{ lx: 0, lz: 0.53, front: true }, { lx: 0, lz: -0.53 }] }),


  aurora: base({ id: 'aurora', name: 'Aurora LX', type: 'Sedán familiar', style: 'car', L: 4.65, wb: 2.7, yDeck: 0.96, yDeckEnd: 0.94, yBelt: 0.98, yHood: 0.9, yNose: 0.68, zD: -1.35, zC: -0.95, zB: 0.35, zA: 0.85, yRoof: 1.46, colors: ['#9aa3a8', '#2f3b52', '#7a1f2a', '#d8d6cd'], doors: 4 }),
  pulse: base({ id: 'pulse', name: 'Pulse 3p', type: 'Hatchback', style: 'car', L: 3.95, w: 1.72, wb: 2.45, R: 0.31, yb: 0.2, yDeck: 0.98, yDeckEnd: 1.0, yBelt: 0.94, yHood: 0.84, yNose: 0.62, zD: -1.85, zC: -1.4, zB: 0.2, zA: 0.7, yRoof: 1.48, seats: 4, mass: 1050, accel: 8.8, maxSpeed: 21, colors: ['#d9a21b', '#2f7a5b', '#c9422d', '#4b6ed1'], doors: 2 }),
  terra: base({ id: 'terra', name: 'Terra X', type: 'SUV', style: 'car', L: 4.6, w: 1.9, wb: 2.75, R: 0.39, wheelW: 0.28, yb: 0.27, yDeck: 1.1, yDeckEnd: 1.12, yBelt: 1.12, yHood: 1.06, yNose: 0.84, zD: -2.2, zC: -1.9, zB: 0.55, zA: 1.0, yRoof: 1.8, mass: 1850, accel: 8, maxSpeed: 21, colors: ['#3d4a3a', '#7d7f7a', '#1f2428', '#8a4a2a'], doors: 4 }),
  bison: base({ id: 'bison', name: 'Bison 4x4', type: 'Pickup doble cabina', style: 'pickup', L: 5.4, w: 2.0, wb: 3.25, R: 0.42, wheelW: 0.32, yb: 0.32, yDeck: 1.12, yDeckEnd: 0.92, yBelt: 1.18, yHood: 1.14, yNose: 0.9, zD: -0.6, zC: -0.55, zB: 0.7, zA: 1.28, yRoof: 1.9, yBed: 0.92, bedZ: -0.65, mass: 2250, accel: 7.8, maxSpeed: 20.5, colors: ['#8c2c1d', '#2a3f5c', '#c8c5ba', '#33382f'], doors: 4 }),
  stallion: base({ id: 'stallion', name: 'Stallion V8', type: 'Muscle car', style: 'car', L: 4.85, w: 1.92, wb: 2.78, R: 0.36, wheelW: 0.3, yb: 0.16, yDeck: 0.99, yDeckEnd: 0.98, yBelt: 0.94, yHood: 0.97, yNose: 0.72, zD: -1.6, zC: -1.05, zB: 0.1, zA: 0.7, yRoof: 1.3, seats: 4, mass: 1700, accel: 11.5, maxSpeed: 29, grip: 7.0, colors: ['#1f4fa0', '#b11f1f', '#16181a', '#e8c21a'], doors: 2, scoop: true, stripes: true }),
  falcon: base({ id: 'falcon', name: 'Falcon RS', type: 'Cupé deportivo', style: 'car', L: 4.4, w: 1.9, wb: 2.55, R: 0.34, wheelW: 0.28, yb: 0.13, yDeck: 0.88, yDeckEnd: 0.86, yBelt: 0.84, yHood: 0.72, yNose: 0.5, zD: -1.2, zC: -0.7, zB: 0.02, zA: 0.7, yRoof: 1.17, seats: 2, mass: 1300, accel: 12, maxSpeed: 31, grip: 8.8, maxSteer: 0.6, colors: ['#e0e3e6', '#d1481f', '#121416', '#e2b21b'], doors: 2, spoiler: true }),
  cab: base({ id: 'cab', name: 'Cab 21', type: 'Taxi', style: 'car', L: 4.6, wb: 2.7, yDeck: 0.96, yDeckEnd: 0.94, yBelt: 0.98, yHood: 0.9, yNose: 0.68, zD: -1.35, zC: -0.95, zB: 0.35, zA: 0.85, yRoof: 1.47, colors: ['#e1b412'], livery: 'taxi', doors: 4 }),
  patrulla: base({ id: 'patrulla', name: 'Patrulla 12', type: 'Patrulla de policía', style: 'car', L: 4.9, w: 1.9, wb: 2.85, R: 0.36, yb: 0.2, yDeck: 0.98, yDeckEnd: 0.96, yBelt: 1.0, yHood: 0.94, yNose: 0.72, zD: -1.4, zC: -1.0, zB: 0.4, zA: 0.9, yRoof: 1.5, mass: 1750, accel: 10, maxSpeed: 26, colors: ['#e8eaea'], livery: 'police', doors: 4 }),
  cargol: base({ id: 'cargol', name: 'Cargo L', type: 'Furgón de reparto', style: 'car', L: 5.6, w: 2.0, wb: 3.45, R: 0.38, wheelW: 0.28, yb: 0.28, yDeck: 1.35, yDeckEnd: 1.4, yBelt: 1.15, yHood: 1.08, yNose: 0.8, zD: -2.75, zC: -2.7, zB: 1.3, zA: 1.7, yRoof: 2.35, mass: 2600, accel: 6.8, maxSpeed: 18.5, colors: ['#e8e8e4', '#c4412a', '#2d5a8c'], doors: 2, van: true, seats: 3, cargoRoof: true }),
  familia: base({ id: 'familia', name: 'Familia 7', type: 'Minivan', style: 'car', L: 4.95, w: 1.95, wb: 3.0, R: 0.33, yb: 0.2, yDeck: 1.12, yDeckEnd: 1.16, yBelt: 1.0, yHood: 0.95, yNose: 0.7, zD: -2.4, zC: -2.0, zB: 0.85, zA: 1.55, yRoof: 1.78, seats: 7, mass: 1900, accel: 7.8, maxSpeed: 20.5, colors: ['#8d9aa5', '#59334b', '#2c4a3a', '#d7d2c4'], doors: 4 }),
  warhog: base({ id: 'warhog', name: 'Warhog 4x4', type: 'Militar táctico', style: 'jeep', L: 4.4, w: 2.05, wb: 2.7, R: 0.45, wheelW: 0.34, yb: 0.34, seats: 4, mass: 2300, accel: 8.2, maxSpeed: 21, grip: 8.4, colors: ['#4d5538', '#6b6a4a', '#3a3f33'], doors: 0 }),
  rescate: base({ id: 'rescate', name: 'Rescate 3', type: 'Camión de bomberos', style: 'fire', L: 8.4, w: 2.5, wb: 4.6, R: 0.52, wheelW: 0.4, yb: 0.45, seats: 4, mass: 9000, accel: 5.2, brake: 10, maxSpeed: 16, grip: 6.2, maxSteer: 0.42, colors: ['#b31d17'], wheels: [
    { lx: 1.05, lz: 3.0, front: true }, { lx: -1.05, lz: 3.0, front: true },
    { lx: 1.05, lz: -1.5 }, { lx: -1.05, lz: -1.5 }, { lx: 1.05, lz: -2.9 }, { lx: -1.05, lz: -2.9 }
  ] }),
  mudanzas: base({ id: 'mudanzas', name: 'Mudanzas Express', type: 'Camión de carga', style: 'box', L: 7.4, w: 2.4, wb: 4.2, R: 0.5, wheelW: 0.36, yb: 0.42, seats: 3, mass: 6500, accel: 5.8, brake: 10.5, maxSpeed: 17, grip: 6.4, maxSteer: 0.44, colors: ['#e9e9e4', '#b33a22', '#2e6a8a'], wheels: [
    { lx: 1.0, lz: 2.6, front: true }, { lx: -1.0, lz: 2.6, front: true },
    { lx: 1.0, lz: -1.95 }, { lx: -1.0, lz: -1.95 }
  ] }),
  classic: base({ id: 'classic', name: 'Classic 66', type: 'Convertible clásico', style: 'convertible', L: 5.0, w: 1.95, wb: 2.9, R: 0.37, wheelW: 0.22, yb: 0.2, seats: 4, mass: 1750, accel: 8.0, maxSpeed: 22, grip: 7.0, colors: ['#1d6b6b', '#a52a2a', '#e5e0cf', '#2a2f6a'] }),
  bus14: base({ id: 'bus14', name: 'Bus Escolar 14', type: 'Autobús escolar', style: 'bus', L: 9.6, w: 2.5, wb: 5.2, R: 0.5, wheelW: 0.36, yb: 0.45, seats: 20, mass: 10500, accel: 4.6, brake: 9.5, maxSpeed: 15, grip: 6.0, maxSteer: 0.4, colors: ['#e0a914'], wheels: [
    { lx: 1.05, lz: 3.3, front: true }, { lx: -1.05, lz: 3.3, front: true },
    { lx: 1.05, lz: -2.4 }, { lx: -1.05, lz: -2.4 }
  ] })
};

export const NEW_MODEL_IDS = ['aurora', 'pulse', 'terra', 'bison', 'stallion', 'falcon', 'cab', 'patrulla', 'cargol', 'familia', 'warhog', 'rescate', 'mudanzas', 'classic', 'bus14'];
export const ORIGINAL_MODEL_IDS = ['interceptor', 'ranger', 'urban', 'medic', 'cargo', 'patrol'];
// modelos que aparecen repartidos por el mundo (ponderados)
export const WORLD_SPAWN_POOL = ['moto', 'moto', 'bici', 'bici', 'aurora', 'aurora', 'pulse', 'pulse', 'terra', 'terra', 'bison', 'urban', 'urban', 'stallion', 'falcon', 'cab', 'patrulla', 'cargol', 'familia', 'warhog', 'mudanzas', 'classic', 'bus14', 'cargo', 'ranger', 'rescate'];

// ====================================================================== cuerpo genérico (coche / furgón)
function buildCarBody(bag, ib, s) {
  const { w, L, zr, zf, yb } = s;
  const lower = [[zr, yb], [zr, s.yDeck], [s.zD, s.yDeckEnd], [s.zA, s.yBelt], [zf - 0.35, s.yHood], [zf, s.yNose], [zf, yb]];
  if (s.style === 'pickup') {
    lower.splice(0, lower.length,
      [zr, yb], [zr, s.yBed], [s.bedZ, s.yBed], [s.bedZ, s.yBelt - 0.04], [s.zA, s.yBelt], [zf - 0.35, s.yHood], [zf, s.yNose], [zf, yb]);
  }
  bag.profile('paint', lower, w, 0, 0.14, 0.05);
  // bajos y faldones
  bag.box('dark', w * 0.9, 0.08, L * 0.92, 0, yb + 0.02, 0);
  for (const sx of [-1, 1]) bag.box('dark', 0.05, 0.1, Math.max(1.4, s.zA - s.zD + 0.6), sx * (w / 2 + 0.005), yb + 0.09, (s.zA + s.zD) / 2);

  // cabina acristalada
  const cabin = [[s.zD, s.yDeckEnd], [s.zC, s.yRoof], [s.zB, s.yRoof], [s.zA, s.yBelt]];
  if (s.style === 'pickup') cabin[0] = [s.bedZ, s.yBelt - 0.02];
  bag.profile('glass', cabin, s.cabW, 0, 0.05, 0.02);
  // techo y montantes
  const roofPts = [[s.zC, s.yRoof - 0.04], [s.zC + 0.03, s.yRoof + 0.03], [s.zB - 0.03, s.yRoof + 0.03], [s.zB, s.yRoof - 0.04]];
  bag.profile('paint', roofPts, s.cabW + 0.04, 0, 0.03, 0.02);
  const zr0 = s.style === 'pickup' ? s.bedZ : s.zD;
  for (const sx of [-1, 1]) {
    const x = sx * s.cabW / 2;
    bag.bar('paint', s.zA, s.yBelt, s.zB, s.yRoof, x, 0.07, 0.09);
    bag.bar('paint', zr0, s.yDeckEnd, s.zC, s.yRoof, x, 0.07, 0.11);
    const mid = (s.zB + s.zC) / 2;
    if (s.doors >= 4 || s.van) bag.box('paint', 0.07, s.yRoof - s.yBelt, 0.09, x, (s.yRoof + s.yBelt) / 2, mid);
  }

  // pasos de rueda, parachoques y parrilla
  for (const wh of s.wheels) bag.cylX('dark', s.R + 0.07, 0.02, 20, Math.sign(wh.lx) * (w / 2 + 0.006), s.R, wh.lz);
  bag.box('dark', w * 0.98, 0.22, 0.16, 0, yb + 0.14, zf - 0.04);
  bag.box('dark', w * 0.98, 0.2, 0.14, 0, yb + 0.14, zr + 0.04);
  bag.box('dark', w * 0.5, Math.max(0.14, s.yNose - yb - 0.2), 0.04, 0, yb + 0.25 + (s.yNose - yb - 0.3) / 2, zf + 0.008);
  for (let i = 0; i < 3; i++) bag.box('chrome', w * 0.48, 0.015, 0.05, 0, yb + 0.28 + i * 0.07, zf + 0.012);
  // luces
  for (const sx of [-1, 1]) {
    bag.box('headlight', 0.36, 0.13, 0.05, sx * (w / 2 - 0.34), Math.min(s.yHood, s.yNose + 0.2) - 0.12, zf - 0.015);
    bag.box('amber', 0.12, 0.07, 0.05, sx * (w / 2 - 0.12), yb + 0.3, zf - 0.015);
    bag.box('tail', 0.42, 0.13, 0.05, sx * (w / 2 - 0.3), s.yDeck - 0.14, zr + 0.012);
    bag.box('white', 0.08, 0.06, 0.05, sx * (w / 2 - 0.62), s.yDeck - 0.14, zr + 0.014);
    // espejos retrovisores
    bag.box('dark', 0.1, 0.1, 0.16, sx * (w / 2 + 0.08), s.yBelt + 0.14, s.zA - 0.18);
    bag.box('dark', 0.1, 0.03, 0.03, sx * (w / 2 + 0.03), s.yBelt + 0.08, s.zA - 0.18);
    // escape
    bag.cylZ('chrome', 0.04, 0.16, 8, sx * (w / 2 - 0.35), yb + 0.05, zr - 0.02);
  }
  // matrículas
  bag.box('white', 0.52, 0.12, 0.02, 0, yb + 0.2, zf + 0.02);
  bag.box('white', 0.52, 0.12, 0.02, 0, s.yDeck - 0.3, zr - 0.012);
  // juntas de puertas y manijas
  const seams = [s.zA - 0.22, (s.zB + s.zC) / 2, s.zD + 0.3];
  const doors = s.doors || 4;
  const seamList = doors >= 4 ? seams : (s.van ? [s.zA - 0.22] : [s.zA - 0.22, s.zD + 0.5]);
  for (const sx of [-1, 1]) {
    for (const z of seamList) bag.box('dark', 0.012, s.yBelt - yb - 0.34, 0.012, sx * (w / 2 + 0.012), (s.yBelt + yb + 0.1) / 2, z);
    bag.box('dark', 0.012, 0.012, s.zA - s.zD - 0.5, sx * (w / 2 + 0.012), s.yBelt - 0.18, (s.zA + s.zD) / 2 + 0.05);
    const handles = doors >= 4 ? [s.zA - 0.7, (s.zB + s.zC) / 2 - 0.55] : [s.zA - 0.95];
    for (const z of handles) bag.box('chrome', 0.02, 0.025, 0.12, sx * (w / 2 + 0.016), s.yBelt - 0.12, z);
  }
  // detalles de la tapa del depósito y antena
  bag.cylX('chrome', 0.05, 0.015, 10, -(w / 2 + 0.01), s.yBelt - 0.05, s.zD - 0.35);
  bag.cyl('dark', 0.006, 0.006, 0.45, 5, w * 0.28, s.yDeck + 0.2, zr + 0.25);
  // limpiaparabrisas
  for (const sx of [-0.3, 0.3]) bag.box('dark', 0.48, 0.012, 0.012, sx * s.cabW, s.yBelt + 0.035, s.zA - 0.05, 0, 0, sx > 0 ? 0.08 : -0.08);

  // capó (relieve) y detalles de estilo
  bag.box('dark', 0.012, 0.012, 0.9, w * 0.2, s.yHood + 0.012, (s.zA + zf - 0.35) / 2 + 0.1);
  bag.box('dark', 0.012, 0.012, 0.9, -w * 0.2, s.yHood + 0.012, (s.zA + zf - 0.35) / 2 + 0.1);
  if (s.scoop) {
    bag.box('dark', 0.5, 0.1, 0.75, 0, s.yHood + 0.05, (s.zA + zf) / 2 - 0.1);
    bag.box('paint2', 0.5, 0.012, 0.75, 0, s.yHood + 0.002, (s.zA + zf) / 2 - 0.1);
  }
  if (s.stripes) {
    bag.box('white', 0.34, 0.01, L - 1.2, 0, s.yHood + 0.009, (s.zA + zf) / 2 - 0.3);
    bag.box('white', 0.34, 0.01, 1.0, 0, s.yDeck + 0.01, zr + 0.65);
  }
  if (s.spoiler) {
    bag.box('dark', w * 0.92, 0.04, 0.26, 0, s.yDeck + 0.2, zr + 0.3);
    for (const sx of [-1, 1]) bag.box('dark', 0.04, 0.2, 0.14, sx * w * 0.3, s.yDeck + 0.1, zr + 0.3);
  }
  if (s.van) {
    // furgón: panel trasero con puertas y luneta pequeña
    bag.box('dark', 0.012, s.yDeck - yb - 0.5, 0.012, 0, (s.yDeck + yb) / 2, zr - 0.006);
    bag.box('dark', 0.9, 0.5, 0.012, 0, s.yDeck - 0.2, zr - 0.012);
  }
  if (s.cargoRoof) bag.box('paint', w * 0.9, 0.12, 2.2, 0, s.yRoof + 0.06, -0.6);
  if (s.style === 'pickup') {
    const wl = s.bedZ - s.zr;
    for (const sx of [-1, 1]) bag.box('paint', 0.07, 0.42, wl, sx * (w / 2 - 0.035), s.yBed + 0.2, (zr + s.bedZ) / 2);
    bag.box('paint', w - 0.04, 0.42, 0.07, 0, s.yBed + 0.2, zr + 0.035);
    bag.box('paint', w - 0.04, 0.42, 0.07, 0, s.yBed + 0.2, s.bedZ - 0.035);
    bag.box('dark', w - 0.2, 0.03, wl - 0.2, 0, s.yBed + 0.02, (zr + s.bedZ) / 2);
    bag.box('chrome', w - 0.06, 0.04, 0.05, 0, s.yBed + 0.38, s.bedZ - 0.04);
    bag.box('dark', w * 0.9, 0.08, 0.1, 0, s.yb + 0.2, zf + 0.06); // defensa
    bag.cylZ('dark', 0.03, 1.2, 6, w * 0.25, s.yRoof + 0.07, s.zB + 0.2);
    bag.box('dark', 0.1, 0.1, 0.1, w * 0.25, s.yRoof + 0.13, s.zB + 0.2);
  }

  // ======================================================== INTERIOR
  const cb = s.cabW;
  const zs = s.style === 'pickup' ? s.bedZ : s.zD;
  const floorY = yb + 0.3;
  ib.box('carpet', cb - 0.1, 0.03, s.zA - zs - 0.1, 0, floorY, (s.zA + zs) / 2);
  ib.box('dash', cb - 0.1, 0.2, 0.46, 0, s.yBelt - 0.12, s.zA - 0.28);
  ib.box('dash', cb - 0.14, 0.05, 0.3, 0, s.yBelt + 0.0, s.zA - 0.4, -0.25, 0, 0);
  ib.box('dash', 0.56, 0.14, 0.22, s.driverX, s.yBelt + 0.05, s.zA - 0.55);
  ib.cylZ('gauge', 0.075, 0.02, 14, s.driverX - 0.12, s.yBelt + 0.05, s.zA - 0.665);
  ib.cylZ('gauge', 0.075, 0.02, 14, s.driverX + 0.12, s.yBelt + 0.05, s.zA - 0.665);
  ib.box('chrome', 0.3, 0.03, 0.01, 0, s.yBelt - 0.08, s.zA - 0.52);
  for (let i = 0; i < 3; i++) ib.cylZ('chrome', 0.022, 0.02, 8, -0.2 + i * 0.1, s.yBelt - 0.13, s.zA - 0.52);
  ib.box('chrome', 0.16, 0.05, 0.02, -s.driverX * 0.45, s.yBelt - 0.02, s.zA - 0.53);
  // consola, palanca de cambios, freno de mano
  ib.box('dash', 0.22, 0.2, 0.75, 0, floorY + 0.12, s.zA - 1.15);
  ib.cyl('chrome', 0.012, 0.012, 0.2, 6, 0, floorY + 0.3, s.zA - 1.0);
  ib.add('dark', new THREE.SphereGeometry(0.03, 8, 6), 0, floorY + 0.41, s.zA - 1.0);
  ib.box('dark', 0.05, 0.08, 0.3, 0, floorY + 0.26, s.zA - 1.45);
  // pedales
  for (let i = 0; i < 3; i++) ib.box('dark', 0.07, 0.015, 0.11, s.driverX - 0.12 + i * 0.12, floorY + 0.12, s.zA - 0.62, 0.7, 0, 0);
  // asientos
  const zfs = s.zA - 1.0;
  for (const sx of [-1, 1]) {
    const x = sx * s.driverX;
    ib.box('seat', 0.5, 0.13, 0.5, x, floorY + 0.19, zfs);
    ib.box('seat', 0.5, 0.58, 0.12, x, floorY + 0.5, zfs - 0.27, -0.14, 0, 0);
    ib.box('seat', 0.22, 0.2, 0.09, x, floorY + 0.88, zfs - 0.33, -0.14, 0, 0);
    ib.box('dark', 0.05, 0.18, 0.4, x - sx * 0.2, floorY + 0.09, zfs);
  }
  if (s.zA - zs > 2.3) {
    const nrow = s.seats >= 7 ? 2 : 1;
    for (let r = 0; r < nrow; r++) {
      const z = zs + 0.55 + r * 0.95;
      ib.box('seat', cb - 0.22, 0.13, 0.5, 0, floorY + 0.19, z);
      ib.box('seat', cb - 0.22, 0.55, 0.12, 0, floorY + 0.48, z - 0.27, -0.1, 0, 0);
      for (const sx of [-0.3, 0.3]) ib.box('seat', 0.2, 0.18, 0.08, sx * cb * 0.5, floorY + 0.85, z - 0.3);
    }
  }
  // puertas interiores, techo y espejo interior
  for (const sx of [-1, 1]) {
    ib.box('dash', 0.05, 0.48, s.zA - zs - 0.5, sx * (cb / 2 - 0.04), s.yBelt - 0.3, (s.zA + zs) / 2);
    ib.box('chrome', 0.02, 0.03, 0.1, sx * (cb / 2 - 0.07), s.yBelt - 0.1, s.zA - 0.9);
  }
  ib.box('liner', cb - 0.12, 0.025, Math.abs(s.zB - s.zC) + 0.3, 0, s.yRoof - 0.06, (s.zB + s.zC) / 2);
  ib.box('dark', 0.24, 0.06, 0.04, 0.0, s.yBelt + 0.36, s.zA - 0.22);
  ib.box('dark', 0.02, 0.08, 0.02, 0.0, s.yBelt + 0.4, s.zA - 0.2);
}


// ====================================================================== interior de cabina para camiones
function cabInterior(ib, s, zA, yBelt, yRoof, cabW, floorY, seatsZ) {
  ib.box('carpet', cabW - 0.1, 0.03, 1.6, 0, floorY, zA - 0.9);
  ib.box('dash', cabW - 0.1, 0.24, 0.5, 0, yBelt - 0.12, zA - 0.3);
  ib.box('dash', 0.6, 0.15, 0.24, s.driverX, yBelt + 0.06, zA - 0.58);
  ib.cylZ('gauge', 0.08, 0.02, 14, s.driverX - 0.12, yBelt + 0.06, zA - 0.7);
  ib.cylZ('gauge', 0.08, 0.02, 14, s.driverX + 0.12, yBelt + 0.06, zA - 0.7);
  for (const sx of [-1, 1]) {
    const x = sx * s.driverX;
    ib.box('seat', 0.55, 0.14, 0.55, x, floorY + 0.3, seatsZ);
    ib.box('seat', 0.55, 0.65, 0.13, x, floorY + 0.68, seatsZ - 0.3);
    ib.box('seat', 0.24, 0.2, 0.1, x, floorY + 1.08, seatsZ - 0.33);
    ib.box('dark', 0.1, 0.3, 0.1, x, floorY + 0.12, seatsZ);
  }
  ib.box('dash', 0.25, 0.25, 0.7, 0, floorY + 0.15, seatsZ + 0.1);
  ib.cyl('chrome', 0.015, 0.015, 0.3, 6, 0, floorY + 0.4, seatsZ + 0.2);
  ib.box('liner', cabW - 0.12, 0.03, 1.4, 0, yRoof - 0.07, zA - 0.9);
}

function wheelWells(bag, s) {
  for (const wh of s.wheels) bag.cylX('dark', s.R + 0.08, 0.02, 20, Math.sign(wh.lx) * (s.w / 2 + 0.006), s.R, wh.lz);
}

// ====================================================================== JEEP MILITAR
function buildJeep(bag, ib, s) {
  const { w, zr, zf, yb } = s;
  bag.box('paint', w, 0.5, s.L - 1.2, 0, yb + 0.34, -0.1);
  bag.box('dark', w * 0.88, 0.1, s.L - 0.7, 0, yb + 0.06, 0);
  bag.box('paint', w * 0.94, 0.4, 1.35, 0, yb + 0.7, zf - 0.85);
  bag.box('paint', w * 0.9, 0.06, 1.3, 0, yb + 0.92, zf - 0.85, 0.05, 0, 0);
  for (const wh of s.wheels) bag.box('paint', 0.42, 0.1, 1.05, Math.sign(wh.lx) * (w / 2 - 0.12), s.R * 2 + 0.16, wh.lz);
  bag.box('dark', w * 0.96, 0.2, 0.2, 0, yb + 0.22, zf + 0.04);
  bag.box('metal', 0.5, 0.18, 0.18, 0, yb + 0.18, zf + 0.18);
  bag.cylX('metal', 0.1, 0.4, 12, 0, yb + 0.2, zf + 0.26);
  for (const sx of [-1, 1]) {
    bag.cylZ('headlight', 0.1, 0.06, 12, sx * (w / 2 - 0.32), yb + 0.8, zf - 0.17);
    bag.box('tail', 0.22, 0.12, 0.05, sx * (w / 2 - 0.2), yb + 0.7, zr + 0.01);
    bag.box('dark', 0.1, 0.1, 0.16, sx * (w / 2 + 0.1), yb + 1.18, zf - 1.6);
    bag.cylZ('chrome', 0.04, 0.2, 8, sx * 0.6, yb + 0.1, zr - 0.04);
  }
  bag.box('dark', w * 0.9, 0.04, 0.5, 0, yb + 0.85, zf - 0.35); // parrilla
  for (let i = 0; i < 5; i++) bag.box('dark', 0.03, 0.3, 0.02, -0.36 + i * 0.18, yb + 0.7, zf + 0.0);
  // parabrisas abatible y marco
  bag.box('glass', w * 0.86, 0.5, 0.03, 0, yb + 1.2, zf - 1.55, -0.28, 0, 0);
  for (const sx of [-1, 1]) bag.bar('paint', zf - 1.5, yb + 0.92, zf - 1.6, yb + 1.45, sx * w * 0.43, 0.05, 0.05);
  bag.box('paint', w * 0.86, 0.05, 0.05, 0, yb + 1.45, zf - 1.6);
  // jaula antivuelco
  for (const sx of [-1, 1]) {
    bag.bar('olive', -0.3, yb + 0.9, -0.5, yb + 1.9, sx * (w / 2 - 0.2), 0.06, 0.06);
    bag.bar('olive', -1.5, yb + 0.9, -1.4, yb + 1.9, sx * (w / 2 - 0.2), 0.06, 0.06);
    bag.box('olive', 0.06, 0.06, 1.1, sx * (w / 2 - 0.2), yb + 1.9, -0.95);
  }
  bag.box('olive', w - 0.3, 0.06, 0.06, 0, yb + 1.9, -0.5);
  bag.box('olive', w - 0.3, 0.06, 0.06, 0, yb + 1.9, -1.4);
  // caja trasera con bidón y rueda de repuesto
  bag.box('paint', 0.07, 0.42, 1.55, w / 2 - 0.05, yb + 0.8, zr + 0.95);
  bag.box('paint', 0.07, 0.42, 1.55, -w / 2 + 0.05, yb + 0.8, zr + 0.95);
  bag.box('paint', w - 0.1, 0.42, 0.07, 0, yb + 0.8, zr + 0.05);
  bag.box('olive', 0.18, 0.32, 0.46, -0.7, yb + 0.95, zr + 0.5);
  bag.box('dark', 0.2, 0.04, 0.2, -0.7, yb + 1.13, zr + 0.5);
  bag.cylZ('rubber', s.R * 0.88, 0.22, 16, 0.5, yb + 1.0, zr - 0.12);
  bag.cylZ('metal', s.R * 0.5, 0.24, 10, 0.5, yb + 1.0, zr - 0.12);
  bag.cyl('dark', 0.006, 0.006, 1.1, 5, w / 2 - 0.15, yb + 1.9, zr + 0.5);
  wheelWells(bag, s);
  // asientos y volante siempre visibles (cabina abierta)
  const floorY = yb + 0.5;
  const zfs = zf - 2.15;
  for (const sx of [-1, 1]) {
    bag.box('seat', 0.55, 0.14, 0.5, sx * 0.5, floorY + 0.16, zfs);
    bag.box('seat', 0.55, 0.55, 0.12, sx * 0.5, floorY + 0.5, zfs - 0.28);
  }
  bag.box('seat', 1.5, 0.14, 0.5, 0, floorY + 0.16, zr + 1.55);
  bag.box('seat', 1.5, 0.5, 0.1, 0, floorY + 0.45, zr + 1.28);
  bag.box('dash', w * 0.8, 0.2, 0.3, 0, floorY + 0.5, zf - 1.7);
  bag.cylZ('gauge', 0.07, 0.02, 12, 0.5, floorY + 0.56, zf - 1.86);
  bag.box('dash', 0.2, 0.2, 0.6, 0, floorY + 0.1, zfs + 0.1);
  s._eye = { x: 0.5, y: floorY + 0.95, z: zfs + 0.05 };
  s._steer = { x: 0.5, y: floorY + 0.62, z: zf - 1.9, tilt: 0.7 };
}

// ====================================================================== CAMIÓN DE BOMBEROS
function buildFire(bag, ib, s) {
  const { w, zr, zf, yb } = s;
  // chasis y cabina
  bag.box('dark', w * 0.9, 0.3, s.L - 0.6, 0, yb + 0.1, 0);
  bag.box('paint', w, 1.9, 2.1, 0, yb + 1.35, zf - 1.5);
  bag.box('paint', w * 0.96, 0.55, 0.6, 0, yb + 0.8, zf - 0.28);
  bag.box('glass', w * 0.9, 0.85, 0.04, 0, yb + 1.95, zf - 0.46, -0.18, 0, 0);
  for (const sx of [-1, 1]) bag.box('glass', 0.03, 0.8, 1.2, sx * (w / 2 + 0.005), yb + 1.95, zf - 1.55);
  bag.box('paint', w + 0.04, 0.12, 2.15, 0, yb + 2.34, zf - 1.5);
  bag.box('dark', w * 0.98, 0.3, 0.2, 0, yb + 0.35, zf + 0.02);
  bag.box('chrome', w * 0.6, 0.25, 0.04, 0, yb + 0.85, zf + 0.0);
  for (const sx of [-1, 1]) {
    bag.box('headlight', 0.3, 0.16, 0.05, sx * (w / 2 - 0.3), yb + 0.75, zf - 0.0);
    bag.box('dark', 0.12, 0.14, 0.2, sx * (w / 2 + 0.08), yb + 2.0, zf - 0.55);
  }
  // cuerpo con compartimentos
  const bz0 = zr + 0.2, bz1 = zf - 2.6;
  bag.box('paint', w, 1.65, bz1 - bz0, 0, yb + 1.28, (bz0 + bz1) / 2);
  bag.box('chrome', w + 0.02, 0.05, bz1 - bz0, 0, yb + 2.12, (bz0 + bz1) / 2);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = bz0 + 0.8 + i * 1.12;
      bag.box('metal', 0.02, 1.05, 0.95, sx * (w / 2 + 0.012), yb + 1.1, z);
      bag.box('dark', 0.025, 0.04, 0.8, sx * (w / 2 + 0.018), yb + 1.1, z);
    }
    bag.box('white', 0.015, 0.1, bz1 - bz0 - 0.2, sx * (w / 2 + 0.012), yb + 1.9, (bz0 + bz1) / 2);
    bag.box('white', 0.015, 0.1, 2.05, sx * (w / 2 + 0.012), yb + 1.9, zf - 1.5);
    // plataformas
    bag.box('chrome', 0.1, 0.03, 0.9, sx * (w / 2 + 0.05), yb + 0.45, zf - 1.3);
  }
  bag.box('dark', w - 0.2, 0.03, bz1 - bz0 - 0.1, 0, yb + 2.15, (bz0 + bz1) / 2);
  // escalera en el techo
  for (const sx of [-0.35, 0.35]) bag.box('metal', 0.07, 0.07, bz1 - bz0 + 0.5, sx, yb + 2.3, (bz0 + bz1) / 2 + 0.2);
  for (let i = 0; i < 14; i++) bag.box('metal', 0.8, 0.04, 0.04, 0, yb + 2.3, bz0 + 0.3 + i * 0.45);
  // mangueras y carretes
  bag.cylX('red', 0.3, 0.6, 14, 0, yb + 1.7, bz0 + 0.8);
  bag.cylZ('dark', 0.08, 0.5, 8, 0.0, yb + 2.35, bz1 - 0.4);
  // barra de luces
  bag.box('dark', 1.6, 0.1, 0.35, 0, yb + 2.46, zf - 1.5);
  for (const sx of [-1, 1]) {
    bag.box('redLight', 0.55, 0.12, 0.3, sx * 0.5, yb + 2.5, zf - 1.5);
    bag.box('blueLight', 0.18, 0.12, 0.3, sx * 0.15, yb + 2.5, zf - 1.5);
    bag.box('tail', 0.45, 0.2, 0.05, sx * (w / 2 - 0.3), yb + 1.1, zr + 0.01);
    bag.cylZ('chrome', 0.05, 0.2, 8, sx * 0.8, yb + 0.15, zr - 0.04);
  }
  // estabilizadores y defensas
  for (const sx of [-1, 1]) bag.box('metal', 0.5, 0.12, 0.12, sx * (w / 2 - 0.1), yb + 0.4, zr + 1.3);
  wheelWells(bag, s);
  const floorY = yb + 0.75;
  cabInterior(ib, s, zf - 0.6, yb + 1.45, yb + 2.3, w - 0.2, floorY, zf - 1.55);
  s._eye = { x: s.driverX, y: floorY + 1.15, z: zf - 1.5 };
  s._steer = { x: s.driverX, y: yb + 1.55, z: zf - 1.15, tilt: 0.95 };
}

// ====================================================================== CAMIÓN DE CARGA (caja)
function buildBoxTruck(bag, ib, s) {
  const { w, zr, zf, yb } = s;
  bag.box('dark', w * 0.88, 0.3, s.L - 0.5, 0, yb + 0.12, 0);
  // cabina
  bag.box('paint', w * 0.98, 1.65, 1.9, 0, yb + 1.1, zf - 1.35);
  bag.box('paint', w * 0.96, 0.6, 0.55, 0, yb + 0.66, zf - 0.28);
  bag.box('glass', w * 0.88, 0.8, 0.04, 0, yb + 1.62, zf - 0.42, -0.2, 0, 0);
  for (const sx of [-1, 1]) bag.box('glass', 0.03, 0.72, 1.1, sx * (w * 0.49 + 0.005), yb + 1.62, zf - 1.35);
  bag.box('dark', w * 0.98, 0.26, 0.18, 0, yb + 0.3, zf + 0.02);
  bag.box('dark', w * 0.5, 0.3, 0.04, 0, yb + 0.7, zf - 0.0);
  for (let i = 0; i < 3; i++) bag.box('chrome', w * 0.48, 0.02, 0.05, 0, yb + 0.58 + i * 0.1, zf + 0.01);
  for (const sx of [-1, 1]) {
    bag.box('headlight', 0.3, 0.14, 0.05, sx * (w / 2 - 0.28), yb + 0.7, zf - 0.0);
    bag.box('dark', 0.12, 0.3, 0.12, sx * (w / 2 + 0.12), yb + 1.7, zf - 0.55);
    bag.box('tail', 0.14, 0.4, 0.05, sx * (w / 2 - 0.15), yb + 0.9, zr + 0.01);
    bag.cylZ('chrome', 0.05, 0.2, 8, sx * 0.7, yb + 0.15, zr - 0.04);
  }
  // caja de carga
  const bz0 = zr + 0.15, bz1 = zf - 2.3;
  bag.box('paint2', w, 2.6, bz1 - bz0, 0, yb + 1.9, (bz0 + bz1) / 2);
  bag.box('metal', w + 0.02, 0.06, bz1 - bz0 + 0.02, 0, yb + 3.22, (bz0 + bz1) / 2);
  for (let i = 0; i < 8; i++) for (const sx of [-1, 1]) bag.box('metal', 0.012, 2.5, 0.03, sx * (w / 2 + 0.008), yb + 1.9, bz0 + 0.4 + i * 0.7);
  bag.box('paint', w + 0.02, 0.55, 3.2, 0, yb + 2.2, (bz0 + bz1) / 2 + 0.5);
  bag.box('dark', w - 0.2, 0.9, 0.02, 0, yb + 1.7, bz0 - 0.01);
  for (let i = 0; i < 10; i++) bag.box('metal', w - 0.25, 0.01, 0.015, 0, yb + 1.3 + i * 0.09, bz0 - 0.015);
  bag.box('metal', w, 0.08, 0.3, 0, yb + 0.35, zr - 0.05);
  wheelWells(bag, s);
  const floorY = yb + 0.6;
  cabInterior(ib, s, zf - 0.5, yb + 1.1, yb + 1.9, w * 0.9, floorY, zf - 1.5);
  s._eye = { x: s.driverX, y: floorY + 1.1, z: zf - 1.5 };
  s._steer = { x: s.driverX, y: yb + 1.2, z: zf - 1.1, tilt: 0.95 };
}

// ====================================================================== AUTOBÚS ESCOLAR
function buildBus(bag, ib, s) {
  const { w, zr, zf, yb, L } = s;
  const h = 2.5;
  bag.box('dark', w * 0.9, 0.3, L - 0.5, 0, yb + 0.1, 0);
  bag.box('paint', w, h, L - 1.5, 0, yb + 0.25 + h / 2, -0.55);
  bag.box('paint', w * 0.98, 1.2, 1.5, 0, yb + 0.9, zf - 0.75);
  bag.box('paint', w * 0.98, 0.1, L - 1.45, 0, yb + 0.28 + h, -0.55);
  // ventanas laterales
  const n = 10;
  const wl = (L - 2.4) / n;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const z = -L / 2 + 0.9 + wl * (i + 0.5);
      bag.box('glass', 0.03, 0.8, wl - 0.12, sx * (w / 2 + 0.006), yb + 1.9, z);
      bag.box('dark', 0.012, 0.04, wl - 0.1, sx * (w / 2 + 0.01), yb + 1.5, z);
    }
    bag.box('dark', 0.015, 0.08, L - 1.4, sx * (w / 2 + 0.01), yb + 1.2, -0.55);
    bag.box('dark', 0.015, 0.08, L - 1.4, sx * (w / 2 + 0.01), yb + 0.75, -0.55);
  }
  // parabrisas, luneta, puerta
  bag.box('glass', w * 0.92, 1.0, 0.04, 0, yb + 1.95, zf - 1.48, -0.1, 0, 0);
  bag.box('glass', w * 0.8, 0.8, 0.03, 0, yb + 1.9, zr + 0.14);
  bag.box('glass', 0.04, 1.5, 0.9, -w / 2 - 0.004, yb + 1.3, zf - 1.9);
  bag.box('dark', 0.03, 1.6, 0.04, -w / 2 - 0.01, yb + 1.3, zf - 1.42);
  // morro
  bag.box('dark', w * 0.98, 0.3, 0.2, 0, yb + 0.35, zf + 0.02);
  bag.box('dark', w * 0.5, 0.35, 0.04, 0, yb + 0.85, zf + 0.0);
  for (const sx of [-1, 1]) {
    bag.cylZ('headlight', 0.12, 0.06, 12, sx * (w / 2 - 0.35), yb + 0.85, zf - 0.0);
    bag.cylZ('amber', 0.08, 0.06, 10, sx * (w / 2 - 0.12), yb + 0.85, zf - 0.0);
    bag.box('tail', 0.2, 0.28, 0.04, sx * (w / 2 - 0.2), yb + 0.9, zr + 0.01);
    // luces de parada superiores
    bag.cylZ('redLight', 0.08, 0.05, 10, sx * (w / 2 - 0.35), yb + 2.6, zf - 1.5);
    bag.cylZ('amber', 0.08, 0.05, 10, sx * (w / 2 - 0.15), yb + 2.6, zf - 1.5);
    bag.box('dark', 0.16, 0.3, 0.1, sx * (w / 2 + 0.14), yb + 1.9, zf - 0.7);
    bag.cylZ('chrome', 0.06, 0.2, 8, sx * 0.9, yb + 0.15, zr - 0.04);
  }
  // señal de stop (lado del conductor)
  bag.cyl('red', 0.2, 0.2, 0.02, 8, w / 2 + 0.25, yb + 1.5, zf - 2.2, 0, 0, Math.PI / 2);
  bag.box('metal', 0.04, 0.04, 0.3, w / 2 + 0.1, yb + 1.5, zf - 2.2);
  bag.box('white', 0.015, 0.1, L - 1.4, -w / 2 - 0.012, yb + 1.0, -0.55);
  wheelWells(bag, s);
  // interior: filas de asientos y pasillo
  const floorY = yb + 0.5;
  ib.box('carpet', w - 0.2, 0.03, L - 2.0, 0, floorY, -0.4);
  for (let r = 0; r < 9; r++) {
    const z = -L / 2 + 1.1 + r * 0.82;
    for (const sx of [-1, 1]) {
      for (const k of [0.62, 1.0]) {
        ib.box('seatTan', 0.45, 0.12, 0.5, sx * k, floorY + 0.4, z);
        ib.box('seatTan', 0.45, 0.6, 0.1, sx * k, floorY + 0.78, z - 0.25);
      }
    }
  }
  ib.box('dash', w - 0.2, 0.3, 0.5, 0, floorY + 0.95, zf - 1.6);
  ib.box('dash', 0.7, 0.2, 0.3, s.driverX, floorY + 1.05, zf - 1.9);
  ib.cylZ('gauge', 0.09, 0.02, 14, s.driverX, floorY + 1.1, zf - 2.06);
  ib.box('seat', 0.6, 0.16, 0.6, s.driverX, floorY + 0.42, zf - 2.5);
  ib.box('seat', 0.6, 0.7, 0.14, s.driverX, floorY + 0.8, zf - 2.8);
  ib.box('dark', 0.1, 0.4, 0.1, s.driverX, floorY + 0.2, zf - 2.5);
  ib.box('liner', w - 0.2, 0.03, L - 1.6, 0, yb + 0.15 + h, -0.55);
  s._eye = { x: s.driverX, y: floorY + 1.45, z: zf - 2.5 };
  s._steer = { x: s.driverX, y: floorY + 1.0, z: zf - 2.15, tilt: 1.1 };
}

// ====================================================================== CONVERTIBLE CLÁSICO
function buildConvertible(bag, ib, s) {
  const { w, zr, zf, yb, L } = s;
  const lower = [[zr, yb], [zr, 0.98], [zr + 0.9, 0.96], [-0.9, 0.9], [-0.9, 0.78], [0.1, 0.78], [0.15, 0.94], [zf - 0.5, 1.0], [zf, 0.84], [zf, yb]];
  bag.profile('paint', lower, w, 0, 0.1, 0.05);
  bag.box('dark', w * 0.9, 0.08, L * 0.92, 0, yb + 0.02, 0);
  // aletas traseras
  for (const sx of [-1, 1]) {
    bag.box('paint', 0.08, 0.28, 0.9, sx * (w / 2 - 0.06), 1.05, zr + 0.55, 0.0, 0, sx * 0.12);
    bag.box('chrome', 0.02, 0.03, L - 1.0, sx * (w / 2 + 0.012), 0.72, 0.1);
    bag.box('tail', 0.34, 0.14, 0.05, sx * (w / 2 - 0.3), 0.9, zr + 0.01);
    bag.cylZ('headlight', 0.12, 0.07, 14, sx * (w / 2 - 0.34), 0.86, zf - 0.02);
    bag.box('chrome', 0.14, 0.05, 0.04, sx * (w / 2 - 0.1), yb + 0.32, zf);
    bag.cylZ('chrome', 0.05, 0.2, 8, sx * 0.55, yb + 0.07, zr - 0.04);
  }
  bag.box('chrome', w * 0.96, 0.1, 0.1, 0, yb + 0.22, zf - 0.04);
  bag.box('chrome', w * 0.96, 0.1, 0.1, 0, yb + 0.22, zr + 0.04);
  bag.box('dark', w * 0.6, 0.22, 0.04, 0, 0.58, zf + 0.0);
  for (let i = 0; i < 5; i++) bag.box('chrome', 0.02, 0.2, 0.05, -0.28 + i * 0.14, 0.58, zf + 0.012);
  bag.box('white', 0.5, 0.12, 0.02, 0, yb + 0.2, zf + 0.02);
  bag.box('white', 0.5, 0.12, 0.02, 0, 0.62, zr - 0.012);
  for (const wh of s.wheels) bag.cylX('dark', s.R + 0.07, 0.02, 20, Math.sign(wh.lx) * (w / 2 + 0.006), s.R, wh.lz);
  // parabrisas
  const zA = 0.15;
  bag.box('glass', w * 0.88, 0.42, 0.03, 0, 1.12, zA - 0.2, -0.55, 0, 0);
  bag.box('chrome', w * 0.9, 0.04, 0.05, 0, 1.33, zA - 0.35);
  for (const sx of [-1, 1]) {
    bag.bar('chrome', zA, 0.94, zA - 0.4, 1.33, sx * w * 0.44, 0.04, 0.04);
    bag.box('dark', 0.1, 0.09, 0.14, sx * (w / 2 + 0.06), 1.05, zA + 0.05);
  }
  // asientos siempre visibles
  const floorY = 0.62;
  bag.box('dash', w - 0.1, 0.22, 0.4, 0, 0.88, zA + 0.08);
  bag.box('chrome', w - 0.2, 0.025, 0.02, 0, 0.99, zA - 0.12);
  bag.cylZ('gauge', 0.08, 0.02, 14, 0.45, 0.94, zA - 0.13);
  bag.cylZ('gauge', 0.08, 0.02, 14, 0.25, 0.94, zA - 0.13);
  for (const sx of [-1, 1]) {
    bag.box('seatTan', 0.52, 0.13, 0.5, sx * 0.45, floorY + 0.2, zA - 0.9);
    bag.box('seatTan', 0.52, 0.6, 0.12, sx * 0.45, floorY + 0.52, zA - 1.15, -0.12, 0, 0);
  }
  bag.box('seatTan', w - 0.3, 0.13, 0.5, 0, floorY + 0.2, zr + 1.35);
  bag.box('seatTan', w - 0.3, 0.55, 0.12, 0, floorY + 0.5, zr + 1.08);
  bag.box('carpet', w - 0.2, 0.03, 3.0, 0, floorY, -0.7);
  bag.box('dash', 0.22, 0.18, 0.7, 0, floorY + 0.1, zA - 1.0);
  // capota plegada tras los asientos
  bag.box('dark', w - 0.2, 0.2, 0.55, 0, 1.0, zr + 0.8);
  s._eye = { x: 0.45, y: floorY + 0.9, z: zA - 0.85 };
  s._steer = { x: 0.45, y: floorY + 0.58, z: zA - 0.18, tilt: 0.8 };
}

// ====================================================================== LIBREAS
function addLivery(bag, ib, s) {
  const w = s.w;
  if (s.livery === 'police') {
    bag.box('dark', 1.0, 0.07, 0.28, 0, s.yRoof + 0.085, (s.zB + s.zC) / 2);
    for (const sx of [-1, 1]) {
      bag.box(sx > 0 ? 'blueLight' : 'redLight', 0.42, 0.09, 0.26, sx * 0.28, s.yRoof + 0.13, (s.zB + s.zC) / 2);
      bag.box('dark', 0.012, s.yBelt - s.yb - 0.5, (s.zB + s.zC) / 2 - s.zD - 0.1, sx * (w / 2 + 0.014), s.yb + 0.38 + (s.yBelt - s.yb - 0.5) / 2, (s.zD + (s.zB + s.zC) / 2) / 2);
      bag.box('white', 0.012, 0.1, 1.2, sx * (w / 2 + 0.016), s.yBelt - 0.28, s.zA - 0.9);
    }
    bag.box('dark', w * 0.8, 0.28, 0.1, 0, s.yb + 0.34, s.zf + 0.07);
    for (let i = -2; i <= 2; i++) bag.box('dark', 0.05, 0.3, 0.05, i * 0.22, s.yb + 0.3, s.zf + 0.1);
    bag.box('amber', 0.2, 0.05, 0.04, 0, s.yHood - 0.02, s.zf - 0.4);
  } else if (s.livery === 'taxi') {
    bag.box('sign', 0.55, 0.14, 0.24, 0, s.yRoof + 0.1, (s.zB + s.zC) / 2);
    bag.box('dark', 0.58, 0.02, 0.26, 0, s.yRoof + 0.03, (s.zB + s.zC) / 2);
    for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) bag.box(i % 2 ? 'dark' : 'white', 0.012, 0.07, 0.24, sx * (w / 2 + 0.014), s.yBelt - 0.38, s.zD + 0.1 + i * 0.26);
  } else if (s.livery === 'ambulance') {
    for (const sx of [-1, 1]) {
      bag.box('red', 0.014, 0.14, s.zA - s.zD, sx * (w / 2 + 0.014), s.yBelt - 0.2, (s.zA + s.zD) / 2);
      bag.box('red', 0.016, 0.5, 0.14, sx * (w / 2 + 0.016), s.yBelt + 0.38, (s.zA + s.zD) / 2);
      bag.box('red', 0.016, 0.14, 0.5, sx * (w / 2 + 0.016), s.yBelt + 0.38, (s.zA + s.zD) / 2);
    }
    bag.box('dark', 1.2, 0.07, 0.3, 0, s.yRoof + 0.05, s.zA - 0.6);
    for (const sx of [-1, 1]) bag.box(sx > 0 ? 'blueLight' : 'redLight', 0.5, 0.1, 0.28, sx * 0.3, s.yRoof + 0.1, s.zA - 0.6);
    bag.box('red', 0.5, 0.14, 0.02, 0, s.yDeck - 0.6, s.zr - 0.014);
    bag.box('red', 0.14, 0.5, 0.02, 0, s.yDeck - 0.6, s.zr - 0.014);
  }
}


// ====================================================================== MOTO Y BICICLETA
function buildMoto(bag, ib, s) {
  const L = s.L, R = s.R, yb = s.yBot;
  // chasis y depósito
  bag.box('paint', 0.34, 0.3, L * 0.46, 0, yb + 0.52, 0.02);
  bag.box('paint', 0.42, 0.22, L * 0.3, 0, yb + 0.72, 0.05);
  bag.box('dark', 0.5, 0.05, 0.18, 0, yb + 1.02, 0.05);           // manillar
  bag.box('seat', 0.32, 0.12, 0.72, 0, yb + 0.44, -0.42);          // asiento
  bag.box('dark', 0.2, 0.34, L * 0.5, 0, yb + 0.34, -0.05);        // motor
  bag.cyl('dark', R * 0.55, R * 0.55, 0.12, 14, 0, yb + R * 0.55, L * 0.45, 0, 0, Math.PI / 2);
  bag.cyl('dark', R * 0.55, R * 0.55, 0.12, 14, 0, yb + R * 0.55, -L * 0.45, 0, 0, Math.PI / 2);
  bag.box('headlight', 0.24, 0.16, 0.1, 0, yb + 0.86, L * 0.5);
  bag.box('red', 0.16, 0.09, 0.06, 0, yb + 0.62, -L * 0.5);
  for (const sx of [-1, 1]) bag.box('chrome', 0.05, 0.5, 0.05, sx * 0.22, yb + 0.8, 0.02);
  s._eye = { x: 0, y: yb + 1.25, z: 0.1 };
  s._steer = { x: 0, y: yb + 1.02, z: 0.3, tilt: 1.2 };
}

function buildBici(bag, ib, s) {
  const L = s.L, R = s.R, yb = s.yBot;
  const tube = (x1, y1, z1, x2, y2, z2, thick = 0.045) => {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
    const len = Math.hypot(dx, dy, dz);
    bag.box('paint', thick, len, thick, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, Math.atan2(dy, Math.hypot(dx, dz)) * Math.sign(dz || 1), 0, dx ? Math.atan2(dx, dy) : 0);
  };
  tube(0, yb + 0.5, -0.42, 0, yb + 0.95, 0.36);      // tubo diagonal
  tube(0, yb + 0.5, -0.42, 0, yb + 0.98, -0.34);     // tubo del sillín
  tube(0, yb + 0.98, -0.34, 0, yb + 0.95, 0.36);     // tubo superior
  bag.box('seat', 0.16, 0.09, 0.34, 0, yb + 1.0, -0.36);
  bag.box('dark', 0.5, 0.04, 0.06, 0, yb + 0.98, 0.34);           // manillar
  bag.cyl('dark', R * 0.5, R * 0.5, 0.08, 16, 0, yb + R * 0.5, L * 0.45, 0, 0, Math.PI / 2);
  bag.cyl('dark', R * 0.5, R * 0.5, 0.08, 16, 0, yb + R * 0.5, -L * 0.45, 0, 0, Math.PI / 2);
  bag.box('chrome', 0.28, 0.06, 0.4, 0, yb + 0.62, -0.5);          // parrilla
  s._eye = { x: 0, y: yb + 1.22, z: 0.12 };
  s._steer = { x: 0, y: yb + 1.0, z: 0.3, tilt: 1.2 };
}

// ====================================================================== CONSTRUCCIÓN E INSTANCIACIÓN
const GEO_CACHE = new Map();
let SHARED = null;

function geometriesFor(spec) {
  if (GEO_CACHE.has(spec.id)) return GEO_CACHE.get(spec.id);
  const s = { ...spec };
  const bag = new Bag();
  const ib = new Bag();
  const style = s.style;
  if (style === 'jeep') buildJeep(bag, ib, s);
  else if (style === 'fire') buildFire(bag, ib, s);
  else if (style === 'box') buildBoxTruck(bag, ib, s);
  else if (style === 'bus') buildBus(bag, ib, s);
  else if (style === 'convertible') buildConvertible(bag, ib, s);
  else if (style === 'moto') buildMoto(bag, ib, s);
  else if (style === 'bici') buildBici(bag, ib, s);
  else {
    buildCarBody(bag, ib, s);
    const floorY = s.yb + 0.3;
    s._eye = { x: s.driverX, y: floorY + 0.84, z: s.zA - 0.95 };
    s._steer = { x: s.driverX, y: s.yBelt + 0.06, z: s.zA - 0.62, tilt: 0.95 };
  }
  addLivery(bag, ib, s);
  const sb = new Bag();
  sb.torus('dark', 0.17, 0.02, 0, 0, 0);
  sb.cyl('dark', 0.035, 0.035, 0.04, 10, 0, 0, 0, Math.PI / 2, 0, 0);
  sb.box('dark', 0.3, 0.025, 0.02, 0, 0, 0);
  sb.box('dark', 0.025, 0.15, 0.02, 0, -0.08, 0);
  const entry = { body: bag.build(), interior: ib.build(), steer: sb.build(), eye: s._eye, steerPos: s._steer, cargo: s };
  GEO_CACHE.set(spec.id, entry);
  return entry;
}

export function buildCar(specId, paintColor) {
  const spec = CAR_SPECS[specId] || CAR_SPECS.urban;
  if (!SHARED) SHARED = sharedMaterials();
  const M = SHARED;
  const geo = geometriesFor(spec);
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const color = paintColor || spec.colors[0];
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.62 });
  const paint2 = spec.livery === 'police' && spec.colors[0] !== '#e8eaea'
    ? new THREE.MeshStandardMaterial({ color: '#e8eaea', roughness: 0.4, metalness: 0.4 })
    : new THREE.MeshStandardMaterial({ color: '#16181a', roughness: 0.5, metalness: 0.4 });
  const pick = (key) => (key === 'paint' ? paint : key === 'paint2' ? (spec.id === 'mudanzas' ? paint : paint2) : M[key] || M.dark);
  if (spec.id === 'mudanzas') { /* caja blanca, cabina de color */ }
  for (const [key, g] of geo.body) {
    let material = pick(key);
    if (spec.id === 'mudanzas' && key === 'paint2') material = M.white;
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = key !== 'glass';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const interior = new THREE.Group();
  for (const [key, g] of geo.interior) interior.add(new THREE.Mesh(g, pick(key)));
  group.add(interior);

  // volante y aguja del velocímetro
  const steerOuter = new THREE.Group();
  steerOuter.position.set(geo.steerPos.x, geo.steerPos.y, geo.steerPos.z);
  steerOuter.rotation.x = -geo.steerPos.tilt;
  const steerInner = new THREE.Group();
  for (const [key, g] of geo.steer) steerInner.add(new THREE.Mesh(g, pick(key)));
  steerOuter.add(steerInner);
  interior.add(steerOuter);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.06, 0.004), M.redLight);
  needle.position.set(geo.steerPos.x - 0.12, geo.steerPos.y - 0.02, geo.steerPos.z - 0.08);
  needle.geometry.translate(0, 0.025, 0);
  interior.add(needle);

  // ruedas
  const wheels = [];
  for (const wh of spec.wheels) {
    const w = makeWheel(spec.R, spec.wheelW, M);
    w.pivot.position.set(wh.lx, spec.R, wh.lz);
    if (wh.lx < 0) w.pivot.rotation.y = 0;
    group.add(w.pivot);
    wheels.push({ pivot: w.pivot, spin: w.spin, lx: wh.lx, lz: wh.lz, front: !!wh.front });
  }
  group.userData = {
    specId: spec.id, wheels: wheels.map((w) => w.spin), frontWheels: wheels.filter((w) => w.front).map((w) => w.pivot),
    wheelInfo: wheels, interior, steer: steerInner, needle, paint, eye: geo.eye, headlightMat: M.headlight
  };
  return group;
}

export function disposeCar(group) {
  const ud = group.userData || {};
  if (ud.paint) ud.paint.dispose();
}

export { buildCarBody };
