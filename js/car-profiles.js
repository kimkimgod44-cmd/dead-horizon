// CLONE XIT - Catálogo de modelos de vehículos y perfiles laterales (módulo puro, sin Three.js)
// Convención: eje z = delante (+) / detrás (-); y = altura; x = ancho (+x = izquierda del conductor).

export const CAR_SPECS = {
  aurora:   { name: 'Aurora LX',       type: 'Sedán familiar',   style: 'sedan', L: 4.6,  W: 1.8,  wb: 2.7,  R: 0.33, yBot: 0.24, belt: 0.93, H: 1.45, deck: 0.96, hood: 0.86, nose: 0.72, cab: [-1.05, -0.62, 0.05, 0.62], colors: ['#7b8a96', '#3b4a63', '#8e2f2f', '#d5d6d0', '#2c3a2f'], accel: 7.2, maxSpeed: 25, mass: 1350 },
  pulse:    { name: 'Pulse 3p',        type: 'Hatchback',        style: 'hatch', L: 3.95, W: 1.72, wb: 2.5,  R: 0.31, yBot: 0.22, belt: 0.92, H: 1.5,  deck: 0.92, hood: 0.84, nose: 0.7,  cab: [-1.75, -1.6, 0.0, 0.5],    colors: ['#c9482b', '#e0b83a', '#2f6d9a', '#cfd2cc', '#4a4f55'], accel: 7.8, maxSpeed: 24, mass: 1050 },
  terra:    { name: 'Terra X',         type: 'SUV',              style: 'suv',   L: 4.7,  W: 1.92, wb: 2.85, R: 0.38, yBot: 0.32, belt: 1.08, H: 1.78, deck: 1.08, hood: 1.02, nose: 0.86, cab: [-2.1, -2.0, 0.25, 0.8],   colors: ['#2e3b32', '#3c4452', '#9a9a94', '#6a4a35', '#16181a'], accel: 7.0, maxSpeed: 25, mass: 1800 },
  bison:    { name: 'Bison 4x4',       type: 'Pickup doble cabina', style: 'pickup', L: 5.3, W: 1.96, wb: 3.25, R: 0.4, yBot: 0.34, belt: 1.1, H: 1.82, deck: 1.0, hood: 1.04, nose: 0.88, cab: [-0.5, -0.42, 0.4, 0.95], colors: ['#5a4a33', '#3a4a3a', '#9b2d28', '#b8b8b0', '#23262a'], accel: 7.0, maxSpeed: 24, mass: 2100 },
  stallion: { name: 'Stallion V8',     type: 'Muscle car',       style: 'sedan', L: 4.95, W: 1.92, wb: 2.85, R: 0.36, yBot: 0.2,  belt: 0.9,  H: 1.3,  deck: 0.96, hood: 0.92, nose: 0.7,  cab: [-0.95, -0.42, 0.2, 0.8],  colors: ['#1d4f8a', '#a02020', '#d8c23a', '#101214', '#d9dad4'], accel: 9.4, maxSpeed: 33, mass: 1700, grip: 6.2 },
  falcon:   { name: 'Falcon RS',       type: 'Cupé deportivo',   style: 'sedan', L: 4.45, W: 1.86, wb: 2.6,  R: 0.35, yBot: 0.18, belt: 0.9, H: 1.22,  deck: 0.92, hood: 0.84, nose: 0.66, cab: [-0.8, -0.2, 0.22, 0.72],  colors: ['#7a2f27', '#d2d4cc', '#1b1e22', '#c8a22c', '#2d6a4f'], accel: 10, maxSpeed: 36, mass: 1250, grip: 8.5 },
  cab21:    { name: 'Cab 21',          type: 'Taxi',             style: 'sedan', L: 4.65, W: 1.8,  wb: 2.7,  R: 0.33, yBot: 0.24, belt: 0.93, H: 1.46, deck: 0.96, hood: 0.86, nose: 0.72, cab: [-1.05, -0.62, 0.05, 0.62], colors: ['#e2b400'], taxi: true, accel: 7.0, maxSpeed: 25, mass: 1400 },
  patrulla12:{ name: 'Patrulla 12',    type: 'Patrulla',         style: 'sedan', L: 4.95, W: 1.88, wb: 2.9,  R: 0.35, yBot: 0.26, belt: 0.96, H: 1.5,  deck: 0.98, hood: 0.9,  nose: 0.76, cab: [-1.1, -0.65, 0.08, 0.66], colors: ['#14171a'], police: true, accel: 8.4, maxSpeed: 30, mass: 1800 },
  cargol:   { name: 'Cargo L',         type: 'Furgoneta de reparto', style: 'van', L: 5.3, W: 2.02, wb: 3.3, R: 0.37, yBot: 0.3, belt: 1.12, H: 2.4, colors: ['#e5e6e0', '#5b6a7a', '#7a5a2e', '#486a4a'], accel: 6.2, maxSpeed: 22, mass: 2400 },
  familia7: { name: 'Familia 7',       type: 'Minivan',          style: 'mini',  L: 4.95, W: 1.92, wb: 3.0,  R: 0.35, yBot: 0.26, belt: 1.0,  H: 1.8,  deck: 1.0, hood: 0.92, nose: 0.78, cab: [-2.35, -2.28, 0.1, 0.85],  colors: ['#8a9aa6', '#6a2e3f', '#2a4034', '#cfcfc8'], accel: 6.6, maxSpeed: 24, mass: 1900 },
  warhog:   { name: 'Warhog 4x4',      type: 'Militar táctico',  style: 'jeep',  L: 4.55, W: 2.08, wb: 2.75, R: 0.47, yBot: 0.42, belt: 1.12, H: 1.95, colors: ['#54583d', '#6b6a4a', '#3d4033'], accel: 6.8, maxSpeed: 23, mass: 2300, grip: 8.5 },
  rescate3: { name: 'Rescate 3',       type: 'Camión de bomberos', style: 'fire', L: 8.4, W: 2.55, wb: 4.9, R: 0.52, yBot: 0.5, belt: 1.5, H: 3.3, colors: ['#b3201b'], accel: 4.6, maxSpeed: 18, mass: 9000, maxSteer: 0.45 },
  mudanzas: { name: 'Mudanzas Ruiz',   type: 'Camión de carga',  style: 'boxtruck', L: 7.3, W: 2.45, wb: 4.3, R: 0.5, yBot: 0.48, belt: 1.45, H: 3.5, colors: ['#e0e1dc', '#3b5c8a', '#9a3a2a'], accel: 4.8, maxSpeed: 19, mass: 7500, maxSteer: 0.45 },
  classic66:{ name: 'Classic 66',      type: 'Convertible clásico', style: 'conv', L: 5.1, W: 1.95, wb: 3.0, R: 0.36, yBot: 0.22, belt: 0.92, H: 1.32, deck: 0.98, hood: 0.92, nose: 0.78, cab: [-0.95, -0.7, 0.1, 0.6], colors: ['#3d8c8a', '#c7433b', '#e8e0c0', '#2a2d6b'], accel: 7.4, maxSpeed: 27, mass: 1800 },
  bus14:    { name: 'Bus Escolar 14',  type: 'Autobús escolar',  style: 'bus',   L: 9.7,  W: 2.55, wb: 5.6,  R: 0.52, yBot: 0.46, belt: 1.15, H: 3.0, colors: ['#e0a800'], accel: 4.0, maxSpeed: 17, mass: 10500, maxSteer: 0.42 },
  ambulancia:{ name: 'Medic 07',       type: 'Ambulancia',       style: 'van',   L: 5.5,  W: 2.05, wb: 3.4,  R: 0.37, yBot: 0.3, belt: 1.12, H: 2.5, colors: ['#e8e9e3'], ambulance: true, accel: 6.4, maxSpeed: 23, mass: 2600 }
};

export const NEW_MODEL_IDS = ['aurora', 'pulse', 'terra', 'bison', 'stallion', 'falcon', 'cab21', 'patrulla12', 'cargol', 'familia7', 'warhog', 'rescate3', 'mudanzas', 'classic66', 'bus14'];

// Posiciones de rueda (x lateral, z longitudinal) de un modelo
export function wheelLayout(spec) {
  const zf = spec.wb * 0.5 + (spec.style === 'bus' || spec.style === 'fire' || spec.style === 'boxtruck' ? 0.9 : 0);
  const zr = -spec.wb * 0.5 + (spec.style === 'bus' || spec.style === 'fire' || spec.style === 'boxtruck' ? 0.9 : 0);
  const half = spec.W / 2 - 0.2;
  const front = zf - (spec.style === 'bus' ? 0.9 : 0);
  const rear = zr - (spec.style === 'bus' ? 0.9 : 0);
  const out = [];
  for (const sx of [1, -1]) out.push({ lx: sx * half, lz: front, front: true });
  for (const sx of [1, -1]) out.push({ lx: sx * half, lz: rear, front: false });
  return out;
}

// Línea superior aproximada del cuerpo (para limitar el tamaño de los arcos de rueda)
function topAt(spec, z) {
  const L2 = spec.L / 2;
  const [zRB, , , zFB] = spec.cab || [-1, -1, 1, 1];
  const line = [[-L2, spec.deck || spec.belt], [zRB, spec.deck || spec.belt], [zFB, spec.belt], [L2 - 0.55, spec.hood || spec.belt], [L2, spec.nose || spec.belt - 0.2]];
  if (z <= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) {
    if (z <= line[i][0]) {
      const [z0, y0] = line[i - 1], [z1, y1] = line[i];
      const t = z1 === z0 ? 0 : (z - z0) / (z1 - z0);
      return y0 + (y1 - y0) * t;
    }
  }
  return line[line.length - 1][1];
}

// Borde inferior con pasos de rueda (arcos) entre z0 y z1 sobre y = yBot
function lowerEdge(spec, z0, z1) {
  const wl = wheelLayout(spec);
  const wheels = [wl[2].lz, wl[0].lz].sort((a, b) => a - b);
  const out = [[z0, spec.yBot]];
  for (const zc of wheels) {
    const top = topAt(spec, zc);
    const Ra = Math.max(spec.R + 0.03, Math.min(spec.R + 0.09, top - spec.R - 0.05));
    const dy = spec.yBot - spec.R;
    const half = Math.sqrt(Math.max(0.0001, Ra * Ra - dy * dy));
    out.push([zc - half, spec.yBot]);
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const ang = Math.PI - (i / steps) * Math.PI;
      out.push([zc + Ra * Math.cos(ang), spec.R + Ra * Math.sin(ang)]);
    }
    out.push([zc + half, spec.yBot]);
  }
  out.push([z1, spec.yBot]);
  return out;
}

// Perfil lateral del cuerpo inferior (polígono cerrado, en sentido trasero → delantero por arriba)
export function bodyProfile(spec) {
  const L2 = spec.L / 2;
  const { yBot, belt, deck, hood, nose } = spec;
  const [zRB, zRT, zFT, zFB] = spec.cab;
  const pts = [];
  // borde inferior, de atrás hacia delante
  const low = lowerEdge(spec, -L2 + 0.18, L2 - 0.2);
  // trasera
  pts.push([-L2, yBot + 0.1]);
  pts.push([-L2, (spec.style === 'sedan' || spec.style === 'conv' ? deck - 0.14 : belt - 0.06)]);
  if (spec.style === 'pickup') {
    pts.length = 0;
    pts.push([-L2, yBot + 0.1]);
    pts.push([-L2, deck]);
    pts.push([zRB, deck]);
    pts.push([zRB + 0.03, belt]);
  } else if (spec.style === 'sedan' || spec.style === 'conv') {
    pts.push([-L2 + 0.25, deck]);
    pts.push([zRB, deck]);
    if (spec.style === 'sedan') pts.push([zRB + 0.04, belt]);
  } else if (spec.style === 'hatch' || spec.style === 'suv' || spec.style === 'mini') {
    pts.push([-L2 + 0.12, belt]);
  }
  pts.push([zFB, belt]);
  pts.push([L2 - 0.55, hood]);
  pts.push([L2 - 0.12, nose + 0.04]);
  pts.push([L2, nose - 0.1]);
  pts.push([L2, yBot + 0.1]);
  // borde inferior (de delante hacia atrás)
  const lowRev = low.slice().reverse();
  for (const p of lowRev) pts.push(p);
  return pts;
}

// Perfil de la cabina (invernadero) sobre la línea de cintura
export function cabinProfile(spec) {
  const [zRB, zRT, zFT, zFB] = spec.cab;
  return [[zRB, spec.belt], [zRT, spec.H], [zFT, spec.H], [zFB, spec.belt]];
}

// ---- utilidades de verificación ----
export function polygonArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}
function segIntersect(p, q, r, s) {
  const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
  if (Math.abs(d) < 1e-12) return false;
  const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d;
  const u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
  return t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9;
}
export function isSimplePolygon(pts) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(i - j) <= 1 || (i === 0 && j === n - 1)) continue;
      if (segIntersect(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return false;
    }
  }
  return true;
}
