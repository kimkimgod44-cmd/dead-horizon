import * as THREE from 'three';
// Personajes de personajes-41_1__1_0kfa.html de Yumi (Leo, Kai, Aria, Elfa), integrados solo en web de pruebas v62.232.
// Modelo exacto personajes-3d-v7.html de Yumi (Leo, Kai, Aria, Elfa), adaptado al juego.
// ================= UTILIDADES =================
function mat(color, rough = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, flatShading: false });
}
function box(w, h, d, m, x, y, z, parent, shadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}
function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const soft = (x, l) => l * Math.tanh(x / l);
function S(k, d) { return { x: 0, v: 0, k, d }; }
function step(sp, target, dt) {
  const n = 3, h = dt / n;
  for (let i = 0; i < n; i++) {
    const a = sp.k * (target - sp.x) - sp.d * sp.v;
    sp.v += a * h;
    sp.x += sp.v * h;
  }
}

const DEF = {
  aLabd: 0.10, aLfwd: 0, aLflex: 0.12, aLfz: 0, aLtw: 0, aLwr: 0, aLwz: 0, aLhd: 0.3, aRhd: 0.3,
  aRabd: 0.10, aRfwd: 0, aRflex: 0.12, aRfz: 0, aRtw: 0, aRwr: 0, aRwz: 0,
  lLfwd: 0, lLknee: 0, lRfwd: 0, lRknee: 0,
  crouch: 0, bobY: 0,
  bRx: 0, bRy: 0, bRz: 0, uRx: 0, uRy: 0, uRz: 0,
  hRx: 0, hRy: 0, hRz: 0
};

function loft(keys, m, n) {
  const y0 = keys[0][0], y1 = keys[keys.length - 1][0], st = (y1 - y0) / n, out = [];
  const f = (y, i) => { for (let k = 0; k < keys.length - 1; k++) { if (y <= keys[k + 1][0]) { const a = keys[k], b = keys[k + 1], u = (y - a[0]) / (b[0] - a[0]); return a[i] + (b[i] - a[i]) * u; } } return keys[keys.length - 1][i]; };
  for (let i = 0; i < n; i++) { const a = y0 + i * st, mid = a + st / 2; out.push({ y0: a, y1: a + st + 0.005, w: f(mid, 1), d: f(mid, 2), m }); }
  return out;
}

function addSec(R, g, o) {
  R.sec.push({
    g, sx: S(o.k || 55, o.d || 5), sz: S(o.k || 55, o.d || 5),
    gx: o.gx || 0, gb: o.gb || 0, gf: o.gf || 0, gd: o.gd || 0, gw: o.gw || 0, gl: o.gl || 0,
    side: o.side || 1, leg: o.leg || null, cloth: !!o.cloth, anchor: !!o.anchor, lx: o.lx === undefined ? 1.2 : o.lx, lxn: o.lxn === undefined ? 0.9 : o.lxn, lz: o.lz === undefined ? 0.9 : o.lz, imp: o.imp === undefined ? 1 : o.imp,
    bx: g.rotation.x, bz: g.rotation.z
  });
}
function addBust(R, g, o) {
  // Ambos lados con el MISMO resorte y bien amortiguado: antes cada lado
  // tenia k/d distintos y al saltar uno subia mas que el otro (se veia
  // deformado/desparejo).
  R.bust.push({ g, side: o.side, by: g.position.y, bx: g.position.x, bz: g.position.z,
    y: S(42, 3.6), y2: S(34, 3.2), x: S(44, 4), z: S(42, 4) });
}
function addJig(R, g, o) {
  R.jig.push({ g, s: S(o.k || 120, o.d || 4.5), by: g.position.y, gain: o.gain || 1, amp: o.amp || 0.45, sc: o.sc || 0.7 });
}

// ================= PIEZAS GENERICAS =================
const WHITE = mat(0xfff8ee, 0.5), PUPIL = mat(0x101418, 0.4), LASH = mat(0x15161c);

function buildHand(s, skin, shade, light) {
  const h = new THREE.Group();
  h.userData.fingers = [];
  box(0.17 * s, 0.15 * s, 0.12 * s, skin, 0, -0.075 * s, 0, h, false);
  box(0.15 * s, 0.03 * s, 0.10 * s, shade, 0, -0.005 * s, 0, h, false);
  const l1 = [0.075, 0.085, 0.082, 0.065], l2 = [0.06, 0.07, 0.068, 0.052];
  for (let i = 0; i < 4; i++) {
    const fx = (-0.0585 + i * 0.039) * s;
    const g1 = new THREE.Group();
    g1.position.set(fx, -0.15 * s, 0.005 * s);
    h.add(g1);
    box(0.036 * s, l1[i] * s, 0.054 * s, skin, 0, -l1[i] * s / 2, 0, g1, false);
    const g2 = new THREE.Group();
    g2.position.set(0, -l1[i] * s, 0);
    g1.add(g2);
    box(0.034 * s, l2[i] * s, 0.052 * s, skin, 0, -l2[i] * s / 2, 0, g2, false);
    box(0.030 * s, 0.03 * s, 0.056 * s, light, 0, (-l2[i] + 0.015) * s, 0.002, g2, false);
    h.userData.fingers.push([g1, g2]);
  }
  const gt = new THREE.Group();
  gt.position.set(0, -0.05 * s, 0.07 * s);
  gt.rotation.x = -0.35;
  h.add(gt);
  box(0.05 * s, 0.11 * s, 0.05 * s, skin, 0, -0.055 * s, 0, gt, false);
  h.userData.thumb = gt;
  return h;
}
function curlHand(hand, c) {
  hand.userData.fingers.forEach(([a, b], i) => {
    const v = 1 + 0.06 * (i - 1.5);
    a.rotation.x = -(0.10 + c * 1.15) * v;
    b.rotation.x = -(0.10 + c * 1.25) * v;
  });
  hand.userData.thumb.rotation.x = -0.35 - c * 0.5;
}

function buildLeg(R, side) {
  const c = R.cfg, H = R.H;
  const leg = new THREE.Group();
  leg.position.set(side * c.legX, H, 0);
  R.body.add(leg);
  const t1 = c.thigh * 0.45, t2 = c.thigh * 0.33, t3 = c.thigh * 0.22;
  box(c.thighW, t1, c.thighD, c.pantM, 0, -t1 / 2, 0, leg);
  box(c.thighW * 0.94, t2, c.thighD * 0.95, c.pantM, 0, -t1 - t2 / 2, 0, leg);
  box(c.thighW * 0.84, t3, c.thighD * 0.88, c.pantM, 0, -t1 - t2 - t3 / 2, 0, leg);
  box(c.thighW * 0.55, 0.12, 0.03, c.pantL, 0, -c.thigh + 0.06, c.thighD * 0.43, leg, false);
  for (let i = 0; i < c.folds; i++) {
    const fx = (i / Math.max(1, c.folds - 1) - 0.5) * c.thighW * 0.7;
    const fl = 0.25 + ((i * 37) % 5) * 0.08;
    box(0.025, fl, 0.02, c.pantD, fx, -0.22 - ((i * 13) % 4) * 0.12 - fl / 2, c.thighD / 2 + 0.005, leg, false);
  }
  if (c.folds) {
    box(c.thighW * 0.7, 0.02, 0.02, c.pantD, 0, -c.thigh + 0.18, c.thighD / 2 + 0.005, leg, false);
    box(c.thighW * 0.55, 0.02, 0.02, c.pantD, 0, -c.thigh + 0.28, c.thighD / 2 + 0.005, leg, false);
  }
  box(c.thighW * 0.25, c.thigh * 0.6, 0.02, c.pantL, -side * c.thighW * 0.15, -c.thigh * 0.45, c.thighD / 2 + 0.004, leg, false);
  const calf = new THREE.Group();
  calf.position.set(0, -c.thigh, 0);
  leg.add(calf);
  const upH = c.calf * 0.45;
  box(c.calfW, upH, c.calfD, c.calfM || c.pantM, 0, -upH / 2, 0, calf);
  if (c.bulge) box(c.calfW * (1 + c.bulge), upH * 0.6, c.calfD * (1 + c.bulge), c.calfM || c.pantM, 0, -upH * 0.42, -0.03, calf);
  const cuff = new THREE.Group();
  cuff.position.set(0, -upH, 0);
  calf.add(cuff);
  const lowH = c.calf - upH - c.shoeH;
  box(c.cuffW, lowH, c.cuffD, c.calfM || c.pantM, 0, -lowH / 2, 0, cuff);
  box(c.cuffW + 0.02, 0.05, c.cuffD + 0.02, c.pantD, 0, -lowH + 0.025, 0, cuff, false);
  if (c.folds) box(0.03, lowH * 0.7, 0.02, c.pantD, side * 0.06, -lowH * 0.5, c.cuffD / 2 + 0.005, cuff, false);
  if (c.cuffGain > 0) addSec(R, cuff, { cloth: true, k: 70, d: 6, gl: c.cuffGain, leg: side < 0 ? 'L' : 'R', gb: c.cuffGain * 0.3, gf: c.cuffGain * 0.4, side, imp: 0.4 });

  const sh = c.shoe;
  const sg = new THREE.Group();
  sg.position.set(0, -c.calf, 0);
  calf.add(sg);
  const z0 = sh.L * 0.5 - c.calfD * 0.5;
  box(sh.w, c.shoeH * 0.62, sh.L, sh.up, 0, c.shoeH * 0.38, z0, sg);
  box(sh.w * 0.96, c.shoeH * 0.45, c.calfD * 0.95, sh.collar || sh.up, 0, c.shoeH * 0.78, 0, sg);
  box(sh.w + 0.02, 0.07, sh.L + 0.04, sh.sole, 0, 0.035, z0, sg);
  box(sh.w, 0.12, 0.22, sh.toe, 0, 0.13, z0 + sh.L / 2 - 0.11, sg, false);
  for (let i = 0; i < 3; i++) box(sh.w * 0.55, 0.025, 0.04, sh.lace, 0, c.shoeH * 0.70, z0 + 0.10 - i * 0.09, sg, false);
  box(sh.w * 0.2, c.shoeH * 0.5, 0.03, sh.accent, side * sh.w * 0.46, c.shoeH * 0.5, z0 - 0.05, sg, false);
  leg.userData.calf = calf;
  leg.userData.shoe = sg;
  return leg;
}

function limbSeg(p, y0, y1, w, d, sl, sM, kM) {
  const a = Math.min(y1, sl);
  if (a > y0 + 0.001) box(w + 0.03, a - y0, d + 0.03, sM, 0, -(y0 + a) / 2, 0, p);
  const b2 = Math.max(y0, sl);
  if (y1 > b2 + 0.001) box(w, y1 - b2, d, kM, 0, -(b2 + y1) / 2, 0, p);
}

function buildArm(R, side) {
  const c = R.cfg;
  const arm = new THREE.Group();
  arm.rotation.order = 'YXZ';
  arm.position.set(side * c.shX, R.H + c.shY, 0);
  arm.userData.bx = arm.position.x;
  arm.userData.by = arm.position.y;
  R.upper.add(arm);
  box(c.upW + 0.10, 0.34, c.upD + 0.10, c.shM, 0, -0.05, 0, arm);
  box(c.upW + 0.02, 0.12, c.upD + 0.12, c.shM, 0, 0.10, 0, arm, false);
  if (c.puff) {
    box(c.upW + 0.08 + c.puff, 0.36, c.upD + 0.08 + c.puff, c.shM, 0, -0.08, 0, arm);
    box(c.upW + 0.06 + c.puff, 0.10, c.upD + 0.10 + c.puff, c.sleeveD, 0, -0.28, 0, arm, false);
  }
  const sl = c.sleeve;
  limbSeg(arm, 0, c.up * 0.4, c.upW, c.upD, sl, c.sleeveM, c.skinM);
  limbSeg(arm, c.up * 0.4, c.up, c.upW * 0.86, c.upD * 0.88, sl, c.sleeveM, c.skinM);
  box(c.upW + 0.06, 0.04, c.upD + 0.06, c.sleeveD, 0, -Math.min(sl, c.up), 0, arm, false);
  if (c.muscle) {
    box(c.upW * 0.35, c.up * 0.35, 0.03, c.skinShadeM, c.upW * 0.18, -sl - (c.up - sl) * 0.4, c.upD / 2 + 0.005, arm, false);
    box(c.upW * 0.5, 0.05, 0.03, c.skinShadeM, 0, -c.up + 0.10, c.upD / 2 + 0.005, arm, false);
    box(c.upW * 0.3, c.up * 0.3, 0.03, c.skinLightM, -c.upW * 0.15, -sl - (c.up - sl) * 0.3, c.upD / 2 + 0.006, arm, false);
  }
  const fore = new THREE.Group();
  fore.position.set(0, -c.up, 0);
  arm.add(fore);
  const slF = c.longSleeve ? c.fore : 0;
  box(c.upW * 0.82, 0.14, c.upD * 0.82, c.longSleeve ? c.sleeveM : c.skinM, 0, 0, 0, fore, false);
  limbSeg(fore, 0, c.fore * 0.4, c.foreW, c.foreD, slF, c.sleeveM, c.skinM);
  limbSeg(fore, c.fore * 0.4, c.fore, c.foreW * 0.8, c.foreD * 0.82, slF, c.sleeveM, c.skinM);
  if (c.longSleeve) {
    box(c.foreW * 0.9, 0.12, c.foreD * 0.9, c.cuffM || c.sleeveD, 0, -c.fore + 0.07, 0, fore, false);
    for (let i = 0; i < 3; i++) box(c.foreW + 0.04, 0.02, c.foreD + 0.04, c.sleeveD, 0, -0.10 - i * 0.07, 0, fore, false);
  } else if (c.muscle) {
    box(c.foreW * 0.3, c.fore * 0.45, 0.03, c.skinShadeM, c.foreW * 0.2, -c.fore * 0.3, c.foreD / 2 + 0.005, fore, false);
    box(0.03, c.fore * 0.5, 0.03, c.skinShadeM, -c.foreW * 0.2, -c.fore * 0.55, c.foreD / 2 - 0.02, fore, false);
    box(c.foreW * 0.5, 0.04, 0.03, c.skinLightM, 0, -c.fore * 0.15, c.foreD / 2 + 0.005, fore, false);
  }
  const hand = buildHand(c.hs, c.skinM, c.skinShadeM, c.skinLightM);
  hand.position.y = -c.fore;
  fore.add(hand);
  arm.userData.fore = fore;
  arm.userData.hand = hand;
  return arm;
}

function buildFace(R, head) {
  const c = R.cfg, f = c.face, hw = c.hw, hh = c.hh, hd = c.hd, sk = c.skinM, z = hd / 2;
  const F = { f, eyes: [], corners: [] };
  R.face = F;
  box(hw, hh, hd, sk, 0, hh / 2, 0, head);
  box(hw * 0.82, 0.18, hd * 0.86, sk, 0, 0.07, 0.02, head);
  box(hw * 0.7, 0.05, hd * 0.7, c.skinShadeM, 0, -0.02, 0.02, head, false);
  [-1, 1].forEach(s => {
    box(0.10, 0.26, 0.16, sk, s * (hw / 2 + 0.04), hh * 0.5, 0, head, false);
    box(0.05, 0.14, 0.08, c.skinShadeM, s * (hw / 2 + 0.07), hh * 0.5, 0.01, head, false);
    const e = { s };
    e.white = box(f.ew, f.eh, 0.05, WHITE, s * f.ex, f.ey, z, head, false);
    e.iris = box(f.iw, f.ih, 0.04, f.irisM, s * f.ex, f.ey - 0.005, z + 0.03, head, false);
    e.pupil = box(f.iw * 0.5, f.ih * 0.55, 0.03, PUPIL, s * f.ex, f.ey - 0.005, z + 0.05, head, false);
    e.shine = box(0.045, 0.045, 0.02, WHITE, s * f.ex + 0.03, f.ey + 0.03, z + 0.067, head, false);
    e.lid = box(f.ew + 0.05, f.lidT, 0.045, f.lidM, s * f.ex, f.ey + f.eh / 2 - f.lidT * 0.35, z + 0.012, head, false);
    e.br = box(f.bw, f.bt, 0.05, f.browM, s * f.ex, f.by, z + 0.006, head, false);
    e.br.rotation.z = s * f.btilt;
    if (f.lash) {
      e.lash = box(f.ew + 0.07, 0.05, 0.04, LASH, s * f.ex, f.ey + f.eh / 2, z + 0.02, head, false);
      e.flick = box(0.08, 0.05, 0.04, LASH, s * (f.ex + f.ew / 2 + 0.02), f.ey + f.eh / 2 - 0.01, z + 0.02, head, false);
      e.flick.rotation.z = -s * 0.5;
    }
    e.bl = box(0.13, 0.06, 0.03, c.blushM, s * 0.33, f.ey - 0.2, z + 0.004, head, false);
    F.eyes.push(e);
  });
  box(0.10, 0.15, 0.10, c.skinShadeM, 0, f.ey - 0.19, z + 0.04, head, false);
  box(0.05, 0.05, 0.04, c.skinLightM, 0, f.ey - 0.14, z + 0.08, head, false);
  F.mouth = box(f.mw, 0.04, 0.03, f.lipM, 0, f.my, z + 0.006, head, false);
  F.inner = box(f.mw * 0.75, 0.04, 0.03, mat(0x4a1218), 0, f.my, z + 0.016, head, false);
  F.inner.visible = false;
  if (f.lips) F.lip2 = box(f.mw * 0.8, 0.045, 0.03, f.lipM, 0, f.my - 0.045, z + 0.006, head, false);
  [-1, 1].forEach(s => {
    const m = box(0.06, 0.035, 0.03, f.lipM, s * (f.mw / 2 + 0.01), f.my + 0.02, z + 0.006, head, false);
    F.corners.push({ s, m });
  });
  R.ex = { oL: 1, oR: 1, bYL: 0, bYR: 0, bT: 0, sm: 0, mo: 0, mw: 0, bl: 0, lx: 0, ly: 0 };
  R.blink = { clock: 0, next: 2.5, ph: -1 };
}

function makeRig(cfg) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const R = { cfg, root, body, H: cfg.thigh + cfg.calf, sec: [], jig: [], bust: [], pRx: 0, pRy: 0, pRz: 0, trail: [], cur: { ...DEF },
    sp: { squash: S(90, 7), head: S(80, 6), armL: S(70, 5), armR: S(70, 5), legJ: S(110, 5) } };
  const H = R.H;
  R.legL = buildLeg(R, -1);
  R.legR = buildLeg(R, 1);
  box(cfg.pelW, 0.34, cfg.pelD, cfg.pantM, 0, H - 0.02, 0, body);
  const pivot = new THREE.Group();
  pivot.position.set(0, H, 0);
  body.add(pivot);
  const upper = new THREE.Group();
  upper.position.set(0, -H, 0);
  pivot.add(upper);
  R.pivot = pivot; R.upper = upper;
  cfg.torso.forEach(s => box(s.w, s.y1 - s.y0, s.d, s.m, 0, H + (s.y0 + s.y1) / 2, 0, upper));
  box(cfg.neckW, 0.28, cfg.neckD, cfg.skinM, 0, H + cfg.torsoH + 0.04, 0, upper);
  box(cfg.neckW * 0.9, 0.08, cfg.neckD * 0.9, cfg.skinShadeM, 0, H + cfg.torsoH + 0.10, 0.01, upper, false);
  [-1, 1].forEach(s => {
    const tz = box(cfg.shX * 0.9, 0.18, cfg.neckD + 0.12, cfg.trapM || cfg.torso[cfg.torso.length - 1].m, s * cfg.shX * 0.42, H + cfg.torsoH - 0.03, -0.02, upper);
    tz.rotation.z = -s * 0.24;
  });
  R.armL = buildArm(R, -1);
  R.armR = buildArm(R, 1);
  const head = new THREE.Group();
  head.position.set(0, H + cfg.torsoH + 0.16, 0);
  upper.add(head);
  R.head = head;
  buildFace(R, head);
  cfg.hair(R, head);
  cfg.decor(R);
  addExtras(R);
  // Props de demostracion omitidos: en el juego se sostienen armas/objetos reales.
  return R;
}

function skinSet(base, shade, light) { return { skinM: mat(base), skinShadeM: mat(shade), skinLightM: mat(light) }; }

// ================= LEO · atletico, ropa holgada =================
const leoTee = mat(0xe0232e), leoTeeD = mat(0xa81620), leoTeeL = mat(0xf04a4a);
const leoPant = mat(0x2f6fd0), leoPantD = mat(0x1f4f9e), leoPantL = mat(0x4f8fe8);
const cfgLeo = Object.assign({
  name: 'LEO · ATLÉTICO', camY: 2.6, scale: 1.0,
  thigh: 0.95, calf: 0.95, legX: 0.31, thighW: 0.52, thighD: 0.52, calfW: 0.48, calfD: 0.48, cuffW: 0.54, cuffD: 0.54, shoeH: 0.24,
  pantM: leoPant, pantD: leoPantD, pantL: leoPantL, folds: 7, cuffGain: 0.55,
  shoe: { w: 0.42, L: 0.80, up: mat(0x17171c), collar: mat(0x1f1f26), sole: mat(0xf2f2f6), toe: mat(0xf2f2f6), lace: mat(0xdadde8), accent: mat(0xf2f2f6) },
  pelW: 1.04, pelD: 0.60, torsoH: 1.45,
  torso: loft([[0.10, 0.90, 0.52], [0.40, 0.94, 0.54], [0.70, 1.08, 0.59], [1.00, 1.22, 0.63], [1.30, 1.30, 0.58], [1.45, 1.22, 0.50]], leoTee, 12),
  neckW: 0.38, neckD: 0.36,
  shX: 0.78, shY: 1.32, up: 0.74, upW: 0.33, upD: 0.35, sleeve: 0.42, sleeveM: leoTee, sleeveD: leoTeeD, shM: leoTee,
  fore: 0.70, foreW: 0.28, foreD: 0.29, hs: 1.1, muscle: true, longSleeve: false,
  hw: 1.0, hh: 1.0, hd: 0.92, blushM: mat(0xe8908a),
  face: { ew: 0.22, eh: 0.15, ex: 0.24, ey: 0.58, iw: 0.13, ih: 0.13, irisM: mat(0x6a7048, 0.4), lidT: 0.075, lidM: mat(0x2a1a12),
    bw: 0.30, bt: 0.07, by: 0.73, btilt: 0.22, browM: mat(0x2a1810), mw: 0.16, my: 0.2, lipM: mat(0xae6a58) },
  style: { stride: 0.9, arm: 0.8, sway: 1.25, bob: 1.0, armOut: 0.03 }
}, skinSet(0xf2c49b, 0xe0a878, 0xffd9b8));
cfgLeo.hair = function (R, head) {
  const c = R.cfg, g = new THREE.Group();
  head.add(g);
  const r = rng(7);
  const ms = [mat(0x3b2418), mat(0x4b2f1f), mat(0x2b1a12), mat(0x5b3a27)];
  box(1.06, 0.30, 0.98, ms[2], 0, c.hh - 0.05, 0, g);
  box(1.04, 0.60, 0.20, ms[2], 0, c.hh * 0.58, -0.40, g);
  [-1, 1].forEach(s => box(0.12, 0.42, 0.52, ms[2], s * 0.53, c.hh * 0.62, -0.05, g));
  const py = c.hh - 0.05;
  const cg = new THREE.Group();
  cg.position.set(0, py, 0);
  g.add(cg);
  for (let i = 0; i < 56; i++) {
    const th = r() * Math.PI * 2, ph = r() * 1.25;
    const x = Math.sin(ph) * Math.cos(th) * 0.57, z = Math.sin(ph) * Math.sin(th) * 0.55, y = py + Math.cos(ph) * 0.30;
    if (z > 0.28 && y < c.hh + 0.02) continue;
    const sz = 0.17 + r() * 0.13;
    const m = box(sz, sz, sz, ms[(r() * 4) | 0], x, y - py, z, cg, false);
    m.rotation.set(r(), r(), r());
  }
  for (let i = 0; i < 7; i++) {
    const sz = 0.16 + r() * 0.08;
    const m = box(sz, sz * 0.9, sz, ms[(r() * 4) | 0], -0.40 + i * 0.13, c.hh - 0.12 - (i % 2) * 0.05 - py, 0.42, cg, false);
    m.rotation.set(r(), r(), r());
  }
  addSec(R, cg, { k: 90, d: 7, gx: 0.02, gb: 0.10, lx: 0.07, lxn: 0.07, lz: 0.05 });
  addJig(R, cg, { gain: 1.0, amp: 0.30, sc: 0.35, k: 130, d: 5 });
};
cfgLeo.decor = function (R) {
  const c = R.cfg, b = R.upper, H = R.H;
  box(0.52, 0.08, 0.46, leoTeeL, 0, H + 1.42, 0.02, b, false);
  box(0.40, 0.05, 0.36, c.skinShadeM, 0, H + 1.455, 0.04, b, false);
  [-1, 1].forEach(s => {
    const g = new THREE.Group();
    g.position.set(s * 0.30, H + 1.0, 0.31);
    b.add(g);
    box(0.52, 0.34, 0.10, leoTeeL, 0, 0, 0, g, false);
    box(0.52, 0.035, 0.08, leoTeeD, 0, -0.19, 0, g, false);
    addJig(R, g, { gain: 0.35, amp: 0.3, sc: 0.3, k: 140, d: 6 });
  });
  box(0.025, 0.42, 0.02, leoTeeD, 0, H + 0.64, 0.295, b, false);
  [0.80, 0.62, 0.46].forEach(y => box(0.50, 0.022, 0.02, leoTeeD, 0, H + y, 0.285, b, false));
  for (let i = 0; i < 4; i++) {
    const w = box(0.22, 0.022, 0.02, leoTeeD, -0.2 + i * 0.12, H + 0.30 + (i % 2) * 0.05, 0.275, b, false);
    w.rotation.z = (i % 2 ? 0.3 : -0.3);
  }
  box(1.08, 0.20, 0.64, leoPantD, 0, H + 0.06, 0, b);
  for (let i = 0; i < 6; i++) box(0.03, 0.14, 0.02, leoPant, -0.4 + i * 0.16, H + 0.06, 0.325, b, false);
  [-1, 1].forEach(s => {
    const g = new THREE.Group();
    g.position.set(s * 0.09, H + 0.05, 0.33);
    b.add(g);
    box(0.03, 0.32, 0.03, mat(0xdcdce2), 0, -0.16, 0, g, false);
    addSec(R, g, { cloth: true, k: 40, d: 3.5, gb: 1.0, gf: 0.8, gx: 0.3, side: s, imp: 1.2 });
  });
  box(0.07, 0.07, 0.04, mat(0xdcdce2), 0, H + 0.05, 0.33, b, false);
  box(c.foreW + 0.06, 0.10, c.foreD + 0.06, mat(0x15151a), 0, -c.fore + 0.16, 0, R.armR.userData.fore, false);
  box(c.foreW + 0.07, 0.03, c.foreD + 0.07, mat(0x30303a), 0, -c.fore + 0.2, 0, R.armR.userData.fore, false);
  R.trail = [[R.armL.userData.hand, 0, -0.2, 0], [R.armR.userData.hand, 0, -0.2, 0]];
};

// ================= KAI · delgado, sudadera y jeans =================
const kHood = mat(0xf5821f), kHoodD = mat(0xd96a10), kHoodL = mat(0xffa04d);
const kJeans = mat(0x2f6fd0), kJeansD = mat(0x1f4f9e), kJeansL = mat(0x4f8fe8);
const cfgKai = Object.assign({
  name: 'KAI · DELGADO', camY: 2.75, scale: 1.0,
  thigh: 1.0, calf: 1.0, legX: 0.24, thighW: 0.35, thighD: 0.37, calfW: 0.30, calfD: 0.32, cuffW: 0.31, cuffD: 0.33, shoeH: 0.30,
  pantM: kJeans, pantD: kJeansD, pantL: kJeansL, folds: 3, cuffGain: 0.08,
  shoe: { w: 0.34, L: 0.74, up: mat(0xf4f4f6), collar: mat(0xf4f4f6), sole: mat(0xe2e2e8), toe: mat(0xffffff), lace: mat(0xc9ccd8), accent: mat(0xd64545) },
  pelW: 0.86, pelD: 0.50, torsoH: 1.40,
  torso: [{ y0: 0.00, y1: 0.16, w: 0.96, d: 0.56, m: kHoodD }].concat(loft([[0.16, 0.90, 0.54], [0.50, 0.86, 0.50], [0.90, 0.96, 0.54], [1.40, 1.08, 0.52]], kHood, 9)),
  neckW: 0.30, neckD: 0.30,
  shX: 0.68, shY: 1.26, up: 0.78, upW: 0.27, upD: 0.29, sleeve: 0.78, sleeveM: kHood, sleeveD: kHoodD, shM: kHood,
  fore: 0.74, foreW: 0.24, foreD: 0.26, hs: 1.0, muscle: false, longSleeve: true,
  hw: 0.92, hh: 0.98, hd: 0.86, blushM: mat(0xd98a7a),
  face: { ew: 0.22, eh: 0.17, ex: 0.22, ey: 0.58, iw: 0.13, ih: 0.14, irisM: mat(0x4a3220, 0.4), lidT: 0.05, lidM: mat(0x2a1c14),
    bw: 0.26, bt: 0.05, by: 0.76, btilt: -0.06, browM: mat(0x15151a), mw: 0.22, my: 0.22, lipM: mat(0xa8584c), smile: 0.5 },
  style: { stride: 1.15, arm: 1.1, sway: 0.9, bob: 1.1, armOut: 0.0 }
}, skinSet(0xe8b088, 0xd19468, 0xf7c9a3));
cfgKai.hair = function (R, head) {
  const c = R.cfg, g = new THREE.Group();
  head.add(g);
  const r = rng(21);
  const hm = mat(0x1a1a20), hl = mat(0x2d2d36);
  box(0.98, 0.28, 0.92, hm, 0, c.hh - 0.04, -0.02, g);
  box(0.98, 0.60, 0.14, hm, 0, c.hh * 0.55, -0.40, g);
  [-1, 1].forEach(s => box(0.07, 0.34, 0.56, mat(0x101015), s * 0.50, c.hh * 0.62, -0.04, g, false));
  const qf = new THREE.Group();
  qf.position.set(0.05, c.hh + 0.04, 0.18);
  g.add(qf);
  const q = box(0.74, 0.22, 0.46, hm, 0, 0.1, 0.05, qf);
  q.rotation.x = -0.22;
  box(0.50, 0.12, 0.30, hl, 0.08, 0.20, 0.08, qf, false);
  for (let i = 0; i < 6; i++) {
    const sp = box(0.14, 0.2, 0.14, i % 2 ? hm : hl, -0.35 + i * 0.14, 0.04 + r() * 0.1, 0.30 + r() * 0.1, qf, false);
    sp.rotation.set(-0.5 - r() * 0.3, 0, (r() - 0.5) * 0.6);
  }
  addSec(R, qf, { k: 60, d: 5, gx: 0.05, gb: 0.25, gf: 0.1, lx: 0.22, lxn: 0.12, lz: 0.12 });
  for (let i = 0; i < 5; i++) {
    const m = box(0.16, 0.20, 0.10, hm, -0.38 + i * 0.19, c.hh - 0.16, 0.46, g, false);
    m.rotation.z = (r() - 0.5) * 0.5;
  }
  const gm = mat(0x0e0e12);
  const f = c.face;
  [-1, 1].forEach(s => {
    const z = c.hd / 2 + 0.07;
    box(0.30, 0.03, 0.03, gm, s * f.ex, f.ey + 0.15, z, head, false);
    box(0.30, 0.03, 0.03, gm, s * f.ex, f.ey - 0.15, z, head, false);
    box(0.03, 0.30, 0.03, gm, s * (f.ex - 0.15), f.ey, z, head, false);
    box(0.03, 0.30, 0.03, gm, s * (f.ex + 0.15), f.ey, z, head, false);
    box(0.03, 0.03, 0.46, gm, s * (c.hw / 2 + 0.01), f.ey + 0.02, z - 0.23, head, false);
  });
  box(0.12, 0.03, 0.03, gm, 0, f.ey + 0.08, c.hd / 2 + 0.07, head, false);
};
cfgKai.decor = function (R) {
  const c = R.cfg, b = R.upper, H = R.H;
  box(0.90, 0.30, 0.52, kJeans, 0, H - 0.02, 0, b);
  box(0.52, 0.10, 0.34, kHoodD, 0, H + 1.40, 0.02, b, false);
  box(0.44, 0.06, 0.28, c.skinShadeM, 0, H + 1.43, 0.04, b, false);
  const pk = new THREE.Group();
  pk.position.set(0, H + 0.62, 0.28);
  b.add(pk);
  box(0.74, 0.34, 0.06, kHoodD, 0, -0.17, 0, pk);
  box(0.80, 0.05, 0.07, kHoodL, 0, 0, 0, pk, false);
  box(0.02, 0.26, 0.07, kHood, 0, -0.17, 0, pk, false);
  addSec(R, pk, { cloth: true, k: 70, d: 6, gb: 0.25, gx: 0.12, imp: 0.4 });
  for (let i = 0; i < 6; i++) box(0.9, 0.018, 0.02, kHoodD, 0, H + 0.2 + i * 0.015 * 0 + 0.0, 0.0, b, false);
  const hood = new THREE.Group();
  hood.position.set(0, H + 1.42, -0.24);
  b.add(hood);
  box(0.80, 0.34, 0.30, kHood, 0, -0.05, 0, hood);
  box(0.62, 0.20, 0.22, kHoodD, 0, -0.18, 0.02, hood, false);
  addSec(R, hood, { cloth: true, k: 55, d: 5, gx: 0.25, gb: 0.6, gf: 0.2, imp: 0.8 });
  const ring = box(0.58, 0.16, 0.50, kHoodL, 0, H + 1.43, 0.0, b, false);
  [-1, 1].forEach(s => {
    const g = new THREE.Group();
    g.position.set(s * 0.12, H + 1.22, 0.29);
    b.add(g);
    box(0.035, 0.46, 0.035, mat(0xefe6cf), 0, -0.23, 0, g, false);
    box(0.06, 0.06, 0.06, mat(0xefe6cf), 0, -0.48, 0, g, false);
    addSec(R, g, { cloth: true, k: 35, d: 3, gb: 1.1, gf: 1.0, gx: 0.3, side: s, imp: 1.3 });
  });
  for (let i = 0; i < 5; i++) {
    const w = box(0.24, 0.02, 0.02, kHoodD, -0.3 + i * 0.15, H + 0.95 - (i % 2) * 0.06, 0.285, b, false);
    w.rotation.z = (i % 2 ? 0.35 : -0.35);
  }
  box(0.03, 0.10, 0.02, kJeansL, 0, H - 0.20, 0.26, b, false);
  R.trail = [[R.armL.userData.hand, 0, -0.2, 0], [R.armR.userData.hand, 0, -0.2, 0], [hood, 0, -0.3, 0]];
};

// ================= ARIA · atletica, chaqueta de mezclilla =================
const aTank = mat(0xf4f4f8), aTankD = mat(0xd2d2dc), aDen = mat(0x6b8fb8), aDenD = mat(0x52739a), aDenL = mat(0x86a8cf);
const aLeg = mat(0x7b4fd0), aLegD = mat(0x5b34a8), aLegL = mat(0x9a6fe8);
const cfgAria = Object.assign({
  name: 'ARIA · ATLÉTICA', camY: 2.4, scale: 1.0,
  thigh: 0.92, calf: 0.92, legX: 0.29, thighW: 0.52, thighD: 0.52, calfW: 0.33, calfD: 0.35, cuffW: 0.33, cuffD: 0.35, shoeH: 0.24, bulge: 0.14,
  pantM: aLeg, pantD: aLegD, pantL: aLegL, folds: 0, cuffGain: 0,
  shoe: { w: 0.34, L: 0.72, up: mat(0xf4f4f8), collar: mat(0xf4f4f8), sole: mat(0xffffff), toe: mat(0xffffff), lace: mat(0xd6d8e2), accent: mat(0xf07aa0) },
  pelW: 1.14, pelD: 0.66, torsoH: 1.30,
  torso: [{ y0: 0.00, y1: 0.26, w: 1.10, d: 0.66, m: aLegD }].concat(loft([[0.26, 0.94, 0.60], [0.50, 0.68, 0.44], [0.72, 0.76, 0.48], [1.00, 0.96, 0.57], [1.16, 0.96, 0.52], [1.30, 0.86, 0.46]], aTank, 10)),
  neckW: 0.26, neckD: 0.26,
  shX: 0.68, shY: 1.12, up: 0.70, upW: 0.23, upD: 0.25, sleeve: 0.70, sleeveM: aDen, sleeveD: aDenD, shM: aDen,
  fore: 0.66, foreW: 0.20, foreD: 0.22, hs: 0.92, muscle: false, longSleeve: true,
  hw: 0.94, hh: 0.94, hd: 0.86, blushM: mat(0xee8f93),
  face: { ew: 0.26, eh: 0.22, ex: 0.22, ey: 0.54, iw: 0.17, ih: 0.19, irisM: mat(0x7a5230, 0.4), lidT: 0.05, lidM: mat(0x3a2218),
    bw: 0.24, bt: 0.04, by: 0.76, btilt: -0.12, browM: mat(0x2a170f), mw: 0.18, my: 0.20, lipM: mat(0xc4545f), lips: true, smile: 0.25, lash: true, blush: true },
  style: { stride: 1.0, arm: 0.9, sway: 1.5, bob: 1.0, armOut: 0.0 }
}, skinSet(0xf4c39c, 0xe2a87c, 0xffdabf));
cfgAria.hair = function (R, head) {
  const c = R.cfg, g = new THREE.Group();
  head.add(g);
  const hm = mat(0x3a2218), hl = mat(0x5a3826), hd = mat(0x2a170f);
  box(0.98, 0.28, 0.92, hm, 0, c.hh - 0.04, -0.02, g);
  box(0.98, 0.64, 0.14, hm, 0, c.hh * 0.56, -0.40, g);
  const bl = [0.26, 0.34, 0.30, 0.38, 0.30];
  bl.forEach((l, i) => {
    const m = box(0.22, l, 0.10, i % 2 ? hm : hl, -0.40 + i * 0.2, c.hh - 0.12 - l / 2 + 0.06, 0.45, g, false);
    m.rotation.z = 0.18;
  });
  box(1.00, 0.10, 0.10, hm, 0, c.hh - 0.06, 0.45, g, false);
  [-1, 1].forEach(s => {
    const lg = new THREE.Group();
    lg.position.set(s * 0.50, c.hh * 0.84, 0.10);
    head.add(lg);
    box(0.11, 0.72, 0.36, hm, 0, -0.36, 0, lg);
    box(0.04, 0.6, 0.05, hl, -s * 0.03, -0.34, 0.18, lg, false);
    addSec(R, lg, { k: 60, d: 5, gx: 0.10, gb: 0.35, gf: 0.5, gd: 0.5, side: s, lx: 0.28, lxn: 0.12, lz: 0.4 });
  });
  const tie = new THREE.Group();
  tie.position.set(0, c.hh * 0.86, -0.47);
  head.add(tie);
  // Coleta recta | (pedido de Yumi): vertical hacia abajo en reposo,
  // con sus fisicas al girar/tocar; se afina hacia la punta, con liga.
  const sm = (col, rough) => new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: 0.02, flatShading: false });
  const pM = sm(0x3a2218, 0.62), pD = sm(0x2a170f, 0.7), pL = sm(0x6b4530, 0.5);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.062, 12, 24), sm(0xc0405a, 0.55));
  band.rotation.x = 1.12;
  band.castShadow = true;
  tie.add(band);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), band.material);
  knot.position.set(0, 0.06, -0.15);
  knot.scale.set(1.15, 0.8, 0.8);
  tie.add(knot);
  let parent = tie, prevLen = 0;
  const radii = [[0.20, 0.185], [0.185, 0.165], [0.165, 0.14], [0.14, 0.11], [0.11, 0.055]];
  const lens = [0.44, 0.44, 0.42, 0.40, 0.38];
  const curve = [0, 0, 0, 0, 0]; // reposo: recta vertical |, sin curva
  for (let i = 0; i < 5; i++) {
    const len = lens[i], r0 = radii[i][0], r1 = radii[i][1];
    const pg = new THREE.Group();
    pg.position.set(0, i ? -prevLen : -0.06, 0);
    pg.rotation.x = curve[i];
    parent.add(pg);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len + 0.12, 18, 1), i % 2 ? pD : pM);
    seg.position.y = -len / 2 + 0.02;
    seg.scale.z = 0.80;
    seg.castShadow = true;
    seg.receiveShadow = true;
    pg.add(seg);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(r0, 18, 12), i % 2 ? pD : pM);
    joint.scale.set(1, 0.82, 0.80);
    joint.castShadow = true;
    pg.add(joint);
    [-1, 1].forEach(s => {
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.020, len * 0.94, 8, 1), s < 0 ? pL : pD);
      strand.position.set(s * r0 * 0.44, -len / 2, -r0 * 0.66);
      strand.rotation.z = 0;
      pg.add(strand);
    });
    if (i === 4) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 16), pD);
      tip.position.y = -len - 0.06;
      tip.rotation.x = Math.PI;
      tip.scale.z = 0.80;
      tip.castShadow = true;
      pg.add(tip);
      R.trail.push([pg, 0, -len, 0]);
    }
    addSec(R, pg, { k: 52 - i * 5, d: 4.8, gx: 0.40 + i * 0.08, gb: 0.55 + i * 0.12, gf: 0.32, gd: 0.5, side: 1, imp: 1.0, lx: i === 0 ? 0.28 : 0.46, lxn: i === 0 ? 0.42 : 0.34, lz: 0.4 });
    parent = pg; prevLen = len;
  }
  [-1, 1].forEach(s => {
    const eg = new THREE.Group();
    eg.position.set(s * (c.hw / 2 + 0.07), c.hh * 0.5 - 0.14, 0.02);
    head.add(eg);
    const gm = mat(0xd9a441, 0.4);
    box(0.20, 0.025, 0.025, gm, 0, -0.02, 0, eg, false);
    box(0.20, 0.025, 0.025, gm, 0, -0.22, 0, eg, false);
    box(0.025, 0.20, 0.025, gm, -0.095, -0.12, 0, eg, false);
    box(0.025, 0.20, 0.025, gm, 0.095, -0.12, 0, eg, false);
    addSec(R, eg, { k: 40, d: 3, gb: 1.0, gf: 1.0, gd: 0.8, side: s, imp: 0.8 });
  });
};
cfgAria.decor = function (R) {
  const c = R.cfg, b = R.upper, H = R.H;
  box(1.12, 0.05, 0.68, aLegL, 0, H + 0.265, 0, b, false);
  box(0.12, 0.03, 0.04, mat(0xd9a441, 0.4), 0, H + 0.265, 0.34, b, false);
  [-1, 1].forEach(s => {
    const g = new THREE.Group();
    g.position.set(s * 0.17, H + 0.90, 0.15);
    b.add(g);
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), aTank);
    m.scale.set(1, 0.92, 0.82);
    m.castShadow = true;
    g.add(m);
    const hi = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(0xffffff));
    hi.position.set(-s * 0.05, 0.12, 0.19);
    hi.scale.set(1, 0.7, 0.45);
    g.add(hi);
    box(0.36, 0.03, 0.06, aTankD, 0, -0.27, 0.12, g, false);
    const w1 = box(0.18, 0.025, 0.05, aTankD, -s * 0.15, -0.10, 0.25, g, false);
    w1.rotation.z = s * 0.45;
    const w2 = box(0.14, 0.025, 0.05, aTankD, -s * 0.12, -0.18, 0.24, g, false);
    w2.rotation.z = s * 0.35;
    addBust(R, g, { side: s });
    box(0.06, 0.26, 0.04, mat(0x15151a), s * 0.23, H + 1.28, 0.20, b, false);
  });
  box(0.58, 0.18, 0.04, c.skinM, 0, H + 1.21, 0.285, b, false);
  box(0.04, 0.34, 0.03, aTankD, 0, H + 0.56, 0.225, b, false);
  [-1, 1].forEach(s => {
    box(0.03, 0.40, 0.03, aTankD, s * 0.30, H + 0.52, 0.12, b, false);
    const g = new THREE.Group();
    g.position.set(s * 0.57, H + 1.04, 0.02);
    g.rotation.z = -s * 0.14;
    b.add(g);
    box(0.09, 0.62, 0.46, aDen, 0, -0.31, 0, g);
    box(0.10, 0.05, 0.48, aDenD, 0, -0.62, 0, g, false);
    box(0.03, 0.50, 0.03, aDenL, s * 0.05, -0.30, 0.22, g, false);
    box(0.02, 0.12, 0.10, aDenD, 0, -0.18, 0.12, g, false);
    addSec(R, g, { cloth: true, k: 55, d: 5, gx: 0.2, gb: 0.35, gf: 0.45, gd: 0.5, side: s, imp: 0.8, lx: 0.4, lxn: 0.25, lz: 0.5 });
  });
  box(1.04, 0.42, 0.14, aDen, 0, H + 1.10, -0.30, b);
  const bk = new THREE.Group();
  bk.position.set(0, H + 0.90, -0.285);
  b.add(bk);
  box(0.98, 0.30, 0.12, aDen, 0, -0.15, 0, bk);
  box(0.98, 0.05, 0.14, aDenD, 0, -0.30, 0, bk, false);
  box(0.03, 0.26, 0.03, aDenL, -0.22, -0.15, -0.07, bk, false);
  box(0.03, 0.26, 0.03, aDenL, 0.22, -0.15, -0.07, bk, false);
  addSec(R, bk, { cloth: true, k: 52, d: 5, gx: 0.30, gb: 0.45, gf: 0.1, imp: 0.9, lx: 0.45, lxn: 0.25, lz: 0.2 });
  box(0.78, 0.13, 0.44, aDenL, 0, H + 1.34, -0.02, b, false);
  box(0.20, 0.04, 0.04, mat(0xd9a441, 0.4), 0, H + 1.12, 0.29, b, false);
  box(0.05, 0.11, 0.04, mat(0xd9a441, 0.4), 0, H + 1.05, 0.295, b, false);
  R.trail.push([R.armL.userData.hand, 0, -0.2, 0], [R.armR.userData.hand, 0, -0.2, 0]);
};

cfgLeo.hem = { y: 0.16, w: 0.94, d: 0.56, m: leoTee };
cfgLeo.belly = leoTeeL;
cfgKai.hem = { y: 0.16, w: 0.98, d: 0.58, m: kHoodD };
cfgAria.hem = { y: 0.30, w: 0.74, d: 0.48, m: aTank };
cfgLeo.expr = { sm: 0.05, bT: 0.14, bl: 0 };
cfgKai.expr = { sm: 0.30, bT: -0.05, bl: 0 };
cfgAria.expr = { sm: 0.28, bT: -0.10, bl: 1 };
cfgLeo.exprPose = (T) => { T.bT = 0.65; T.sm = 0.35; T.oL = T.oR = 0.78; T.bYL = 0.12; T.lx = 0.2; };
cfgKai.exprPose = (T) => { T.oL = 0.04; T.sm = 0.9; T.mo = 0.2; T.bYR = 0.25; T.bl = 0.25; T.bT = -0.1; };
cfgAria.exprPose = (T) => { T.oR = 0.04; T.sm = 0.85; T.mo = 0.22; T.bYL = 0.3; T.bl = 1.3; T.bT = -0.2; };
cfgLeo.pose = (t) => ({
  aLabd: 1.5, aRabd: 1.5, aLfz: -1.95, aRfz: -1.95, aLflex: 0.25, aRflex: 0.25, aLfwd: 0.05, aRfwd: 0.05,
  aLtw: 0.3, aRtw: 0.3, aLwz: 0.2, aRwz: 0.2, aLhd: 0.95, aRhd: 0.95, lLfwd: 0.14, lRfwd: -0.14, crouch: 0.06,
  bRy: Math.sin(t * 0.8) * 0.12, bRz: 0, bRx: 0.03, hRy: Math.sin(t * 0.8) * 0.1, hRz: 0, hRx: -0.05
});
cfgKai.pose = (t) => ({
  aRabd: 1.35, aRfz: -2.1, aRflex: 0.12, aRfwd: 0.05, aRwz: -0.3, aRtw: 0.2,
  aLabd: 0.38, aLflex: 0.95, aLfz: 0.95, aLfwd: 0.10, aLwr: 0.3,
  lLfwd: 0.22, lLknee: 0.10, lRfwd: -0.04, bRy: -0.22, bRz: 0.035, hRz: 0.12, hRy: 0.15
});
cfgAria.pose = (t) => ({
  aRabd: 1.85, aRfz: -2.4, aRflex: 0.35, aRfwd: 0.05, aRtw: 0.25, aRwz: -0.2,
  aLabd: 0.55, aLflex: 1.25, aLfz: 0.75, aLfwd: 0.05,
  lLfwd: 0.26, lLknee: 0.10, lRfwd: -0.05, bRy: -0.28, bRz: 0.05, hRz: 0.12, hRy: 0.18
});

// ================= ELFA · maga con capa =================
const eBlk = mat(0x0f5f56), eBlkL = mat(0x14857a), eBlkM = mat(0x117068);
const eGreen = mat(0x3fae4a), eGreenD = mat(0x2f8f3a), eGreenH = mat(0x35a047), eGreenL = mat(0x63c96e);
const ePat = mat(0x12b5a5), ePatD = mat(0x0d8a7d);
const eStock = mat(0x2a2326), eStockTop = mat(0x1d181a), eBoot = mat(0x16161c), eBootL = mat(0x2b2b35), eGold = mat(0xc9a14a, 0.5);
const ELF_KEYS = [[0.05, 1.02, 0.64], [0.28, 0.96, 0.60], [0.52, 0.70, 0.46], [0.76, 0.80, 0.50], [1.02, 0.94, 0.56], [1.16, 0.94, 0.52], [1.30, 0.86, 0.46]];
function keyAt(keys, y, i) {
  for (let k = 0; k < keys.length - 1; k++) if (y <= keys[k + 1][0]) { const a = keys[k], b = keys[k + 1]; return a[i] + (b[i] - a[i]) * ((y - a[0]) / (b[0] - a[0])); }
  return keys[keys.length - 1][i];
}
const cfgElf = Object.assign({
  name: 'ELFA · MÁGICA', camY: 2.5, scale: 1.0,
  thigh: 0.92, calf: 0.92, legX: 0.28, thighW: 0.46, thighD: 0.48, calfW: 0.34, calfD: 0.36, cuffW: 0.34, cuffD: 0.36, shoeH: 0.22, bulge: 0.10,
  pantM: eStock, calfM: eBoot, pantD: eStockTop, pantL: eBootL, folds: 0, cuffGain: 0,
  shoe: { w: 0.34, L: 0.62, up: eBoot, collar: eBoot, sole: mat(0x0c0c10), toe: eBoot, lace: eBootL, accent: eBootL },
  pelW: 1.0, pelD: 0.62, torsoH: 1.30,
  torso: loft(ELF_KEYS, eGreen, 12), trapM: eBlk,
  neckW: 0.30, neckD: 0.30,
  shX: 0.62, shY: 1.12, up: 0.70, upW: 0.22, upD: 0.24, sleeve: 0.70, sleeveM: eBlk, sleeveD: eBlkM, shM: eBlkL, puff: 0.10, cuffM: mat(0x6b6f7f),
  fore: 0.64, foreW: 0.21, foreD: 0.23, hs: 0.92, muscle: false, longSleeve: true,
  hw: 0.98, hh: 0.92, hd: 0.88, blushM: mat(0xee8f93),
  face: { ew: 0.24, eh: 0.22, ex: 0.24, ey: 0.44, iw: 0.20, ih: 0.21, irisM: mat(0x22242d, 0.4), lidT: 0.05, lidM: mat(0x15161c),
    bw: 0.22, bt: 0.035, by: 0.68, btilt: -0.04, browM: mat(0x9a6a22), mw: 0.10, my: 0.17, lipM: mat(0xb9686c), lash: true },
  style: { stride: 1.0, arm: 0.9, sway: 1.4, bob: 1.0, armOut: 0.0 },
  expr: { sm: 0.05, bT: 0.0, bl: 1 }
}, skinSet(0xffd2c2, 0xf0b3a2, 0xffe4d8));
cfgElf.exprPose = (T) => { T.sm = 0.5; T.bl = 1.3; T.bYL = 0.2; T.bT = -0.1; };
cfgElf.pose = (t) => ({
  aRabd: 1.9, aRfz: -2.35, aRflex: 0.35, aRfwd: 0.05, aRtw: 0.25,
  aLabd: 0.55, aLflex: 1.25, aLfz: 0.75, aLfwd: 0.05,
  lLfwd: 0.26, lLknee: 0.10, lRfwd: -0.05, bRy: -0.28, bRz: 0.05, hRz: 0.12, hRy: 0.18
});
cfgElf.hair = function (R, head) {
  const c = R.cfg;
  const hm = mat(0xeeaa38), hl = mat(0xf9cf68), hd = mat(0xb97c2a);
  const g = new THREE.Group();
  head.add(g);
  box(1.06, 0.30, 0.96, hm, 0, c.hh + 0.02, -0.02, g);
  box(1.04, 0.80, 0.16, hm, 0, 0.52, -0.40, g);
  [0.28, 0.36, 0.30, 0.34, 0.27].forEach((l, i) => box(0.21, l, 0.10, i % 2 ? hm : hl, -0.42 + i * 0.21, 0.76 - l / 2 + 0.04, 0.47, g, false));
  box(1.02, 0.10, 0.10, hm, 0, 0.84, 0.46, g, false);
  [-1, 1].forEach(s => {
    const lg = new THREE.Group();
    lg.position.set(s * 0.55, 0.86, 0.10);
    head.add(lg);
    box(0.14, 0.95, 0.52, hm, 0, -0.47, 0, lg);
    box(0.18, 0.15, 0.52, hd, s * 0.02, -0.98, 0, lg, false);
    box(0.05, 0.80, 0.06, hl, -s * 0.04, -0.45, 0.28, lg, false);
    addSec(R, lg, { k: 60, d: 5, gx: 0.10, gb: 0.35, gf: 0.5, gd: 0.5, side: s, lx: 0.28, lxn: 0.12, lz: 0.4 });
  });
  const bk = new THREE.Group();
  bk.position.set(0, 0.88, -0.46);
  head.add(bk);
  box(1.00, 1.00, 0.18, hm, 0, -0.50, 0, bk);
  box(1.06, 0.16, 0.20, hd, 0, -1.02, 0, bk, false);
  box(0.06, 0.8, 0.04, hl, -0.25, -0.50, -0.10, bk, false);
  box(0.06, 0.8, 0.04, hl, 0.25, -0.50, -0.10, bk, false);
  addSec(R, bk, { k: 45, d: 4.5, gx: 0.35, gb: 0.6, lx: 0.35, lxn: 0.2, lz: 0.1 });
  const horn = mat(0x1c1b22), hornL = mat(0x34323d);
  [-1, 1].forEach(s => {
    box(0.18, 0.18, 0.18, horn, s * 0.34, 1.00, -0.02, head, false);
    const h2 = box(0.14, 0.22, 0.14, horn, s * 0.40, 1.16, -0.02, head, false);
    h2.rotation.z = -s * 0.25;
    const h3 = box(0.09, 0.16, 0.09, hornL, s * 0.45, 1.32, -0.02, head, false);
    h3.rotation.z = -s * 0.35;
    const ear = mat(0xeaa3a0);
    const eg = new THREE.Group();
    eg.position.set(s * 0.50, 0.46, 0);
    head.add(eg);
    const e1 = box(0.30, 0.11, 0.12, ear, s * 0.12, 0, 0, eg, false);
    e1.rotation.z = s * 0.32;
    const e2 = box(0.18, 0.08, 0.10, ear, s * 0.30, 0.08, 0, eg, false);
    e2.rotation.z = s * 0.38;
    box(0.06, 0.06, 0.08, ear, s * 0.40, 0.12, 0, eg, false);
    box(0.12, 0.04, 0.06, c.skinShadeM, s * 0.14, 0.01, 0.04, eg, false);
    addSec(R, eg, { k: 80, d: 4, gf: 1.0, gd: 0.6, side: -s, imp: 0.6, lz: 0.5, lx: 0.2, lxn: 0.2 });
  });
};
cfgElf.decor = function (R) {
  const c = R.cfg, b = R.upper, H = R.H;
  [R.legL, R.legR].forEach(leg => {
    box(c.thighW * 1.03, 0.34, c.thighD * 1.03, c.skinM, 0, -0.17, 0, leg);
    box(c.thighW * 0.4, 0.26, 0.02, c.skinLightM, 0, -0.17, c.thighD * 0.52, leg, false);
    box(c.thighW * 1.07, 0.07, c.thighD * 1.07, eStockTop, 0, -0.37, 0, leg, false);
    const calf = leg.userData.calf;
    [0.2, 0.4, 0.6].forEach(y => box(0.12, 0.05, 0.05, eGold, 0, -y, c.calfD / 2 + 0.01, calf, false));
    box(0.06, 0.5, 0.04, eBootL, 0, -0.38, c.calfD / 2 + 0.005, calf, false);
    box(c.calfW + 0.02, 0.07, c.calfD + 0.02, eBootL, 0, -0.02, 0, calf, false);
  });
  box(1.0, 0.30, 0.64, c.skinM, 0, H - 0.06, 0, b, false);
  const hem = new THREE.Group();
  hem.position.set(0, H + 0.16, 0);
  b.add(hem);
  // Falda cerrada y opaca en 360 grados (correccion urgente de Yumi):
  // la anterior quedaba dentro de la pelvis al frente (radio z 0.319
  // contra 0.32 de la pelvis) y se veia la piel. Ahora es una
  // superelipse que supera pelvis (semiancho 0.50, semifondo 0.32),
  // torso bajo (0.51 x 0.32) y muslos (exterior 0.51, frente 0.25)
  // en toda su altura, esquinas incluidas, con doble cara.
  const skirtMat = (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.92, metalness: 0.02, flatShading: false, side: THREE.DoubleSide });
  const skirtH = 0.48;
  const shapeSkirt = (geo, h, rx0, rx1, rz0, rz1, pleats) => {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), yy = pos.getY(i), z = pos.getZ(i);
      const t = Math.min(1, Math.max(0, (h / 2 - yy) / h));
      if (Math.hypot(x, z) < 0.01) continue; // centro de la tapa de cintura
      const ang = Math.atan2(z, x);
      const rx = rx0 + (rx1 - rx0) * Math.pow(t, 1.6);
      const rz = rz0 + (rz1 - rz0) * Math.pow(t, 1.6);
      const pleat = 1 + Math.sin(ang * 14) * pleats * (0.25 + 0.75 * t);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      pos.setX(i, Math.sign(ca) * Math.pow(Math.abs(ca), 0.38) * rx * pleat);
      pos.setZ(i, Math.sign(sa) * Math.pow(Math.abs(sa), 0.38) * rz * pleat);
      pos.setY(i, yy);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const geo = shapeSkirt(new THREE.CylinderGeometry(1, 1, skirtH, 64, 10, true), skirtH, 0.58, 0.68, 0.40, 0.47, 0.02);
  const skirt = new THREE.Mesh(geo, skirtMat(0x3fae4a));
  skirt.position.y = -skirtH / 2;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  hem.add(skirt);
  const waistGeo = shapeSkirt(new THREE.CylinderGeometry(1, 1, 0.10, 64, 1, false), 0.10, 0.585, 0.59, 0.405, 0.41, 0);
  const waist = new THREE.Mesh(waistGeo, skirtMat(0x2f8f3a));
  waist.position.y = H + 0.13;
  waist.castShadow = true;
  b.add(waist); // cintura fija al cuerpo: nunca se desplaza de lado
  // Falda anclada (Yumi: al moverla un poco se iba de lado): resorte
  // duro y topes cortos, gira solo tantito desde la cintura y el
  // dobladillo se balancea sin salirse de sitio; vuelve sola al centro.
  addSec(R, hem, { cloth: true, anchor: true, k: 85, d: 8.5, gx: 0.08, gb: 0.10, gf: 0.10, gd: 0.10, lx: 0.11, lxn: 0.11, lz: 0.11, imp: 0.3 });
  const dz = (y) => keyAt(ELF_KEYS, y, 2) / 2 + 0.006;
  [0.45, 0.50, 0.55, 0.60, 0.65].forEach((y, i) => box(keyAt(ELF_KEYS, y, 1) * 0.92, 0.012, 0.02, eGreenD, 0, H + y, dz(y), b, false));
  [0.85, 0.90, 0.95].forEach(y => box(keyAt(ELF_KEYS, y, 1) * 0.9, 0.012, 0.02, eGreenD, 0, H + y - 0.3, dz(y - 0.3) + 0.01, b, false));
  box(0.30, 0.10, 0.04, ePat, 0, H + 0.62, dz(0.62) + 0.01, b, false);
  box(0.06, 0.40, 0.03, eGreenD, 0, H + 0.45, dz(0.5), b, false);
  box(0.03, 0.9, 0.02, eGreenD, -0.46, H + 0.55, 0.0, b, false);
  box(0.03, 0.9, 0.02, eGreenD, 0.46, H + 0.55, 0.0, b, false);
  box(0.84, 0.28, 0.50, eBlk, 0, H + 1.24, 0, b);
  box(0.34, 0.28, 0.34, eBlk, 0, H + 1.43, 0, b);
  box(0.38, 0.06, 0.38, eBlkL, 0, H + 1.55, 0, b, false);
  for (let i = 0; i < 4; i++) box(0.36, 0.018, 0.02, eBlkL, 0, H + 1.36 + i * 0.05, 0.175, b, false);
  [-1, 1].forEach(s => {
    const g = new THREE.Group();
    g.position.set(s * 0.19, H + 0.90, 0.16);
    b.add(g);
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), eGreen);
    m.scale.set(1, 0.92, 0.82);
    m.castShadow = true;
    g.add(m);
    const hi = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), eGreenL);
    hi.position.set(-s * 0.05, 0.12, 0.19);
    hi.scale.set(1, 0.7, 0.45);
    g.add(hi);
    box(0.36, 0.035, 0.08, eGreenD, 0, -0.27, 0.12, g, false);
    addBust(R, g, { side: s });
  });
  box(0.56, 0.12, 0.10, eBlk, 0, H + 1.12, 0.33, b, false);
  box(0.30, 0.12, 0.10, eBlk, 0, H + 1.02, 0.33, b, false);
  box(0.12, 0.12, 0.10, eBlk, 0, H + 0.92, 0.33, b, false);
  function tail(x, z, w, len, thick, o) {
    const g = new THREE.Group();
    g.position.set(x, H + 1.05, z);
    b.add(g);
    box(w, len, thick, eBlk, 0, -len / 2, 0, g);
    box(w * 0.55, 0.22, thick, eBlkM, -w * 0.18, -len - 0.08, 0, g);
    box(w * 0.40, 0.14, thick, eBlkM, w * 0.28, -len - 0.04, 0, g);
    box(w * 0.2, len * 0.8, thick + 0.02, eBlkL, w * 0.3, -len * 0.45, 0, g, false);
    o.cloth = true; addSec(R, g, o);
    return g;
  }
  const tL = tail(-0.27, -0.42, 0.56, 1.46, 0.13, { k: 55, d: 5, gx: 1.0, gb: 1.0, gf: 1.0, gd: 1.0, gw: 1.0, side: -1, lx: 1.1, lxn: 0.6, lz: 0.8 });
  const tR = tail(0.27, -0.42, 0.56, 1.46, 0.13, { k: 55, d: 5, gx: 1.0, gb: 1.0, gf: 1.0, gd: 1.0, gw: -1.0, side: 1, lx: 1.1, lxn: 0.6, lz: 0.8 });
  tail(-0.72, -0.12, 0.16, 1.10, 0.40, { k: 70, d: 6, gx: 0.5, gb: 0.7, gf: 0.6, gd: 0.6, side: -1, lx: 0.8, lxn: 0.5, lz: 0.5 });
  tail(0.72, -0.12, 0.16, 1.10, 0.40, { k: 70, d: 6, gx: 0.5, gb: 0.7, gf: 0.6, gd: 0.6, side: 1, lx: 0.8, lxn: 0.5, lz: 0.5 });
  tail(0, -0.52, 0.62, 1.42, 0.08, { k: 50, d: 5, gx: 1.0, gb: 1.0, lx: 1.1, lxn: 0.6, lz: 0.1 });
  box(1.04, 0.38, 0.16, eBlk, 0, H + 0.93, -0.34, b);
  box(0.90, 0.10, 0.18, eBlkL, 0, H + 1.15, -0.34, b, false);
  R.trail.push([tL, 0, -1.45, 0], [tR, 0, -1.45, 0], [R.armL.userData.hand, 0, -0.2, 0], [R.armR.userData.hand, 0, -0.2, 0]);
};

// ================= FISICAS EXTRA =================
function addExtras(R) {
  const c = R.cfg, H = R.H;
  if (c.hem) {
    const g = new THREE.Group();
    g.position.set(0, H + c.hem.y, 0);
    R.upper.add(g);
    box(c.hem.w, 0.14, c.hem.d, c.hem.m, 0, -0.07, 0, g);
    box(c.hem.w + 0.02, 0.025, c.hem.d + 0.02, c.hem.m, 0, -0.145, 0, g, false);
    addSec(R, g, { cloth: true, k: 50, d: 4.5, gx: 0.2, gb: 0.5, gf: 0.4, gd: 0.4, lx: 0.3, lxn: 0.3, lz: 0.3, imp: 0.8 });
  }
  if (c.belly) {
    const g = new THREE.Group();
    g.position.set(0, H + 0.52, 0.29);
    R.upper.add(g);
    box(0.50, 0.30, 0.05, c.belly, 0, 0, 0, g, false);
    addJig(R, g, { gain: 0.45, amp: 0.3, sc: 0.35, k: 110, d: 5 });
  }
}

const CFGS={leo:cfgLeo,kai:cfgKai,aria:cfgAria,elfa:cfgElf};
export function createV7Survivor(kind){
 const R=makeRig(CFGS[kind]||cfgLeo);
 R.root.visible=true;
 R.root.scale.setScalar(0.4);
 curlHand(R.armR.userData.hand,0.12); curlHand(R.armL.userData.hand,0.12);
 R.root.userData.parts={torso:R.pivot,head:R.head,hair:null,arms:[R.armL,R.armR],legs:[R.legL,R.legR],handL:R.armL.userData.hand,handR:R.armR.userData.hand,foreL:R.armL.userData.fore,foreR:R.armR.userData.fore,calfL:R.legL.userData.calf,calfR:R.legR.userData.calf,shoeL:R.legL.userData.shoe,shoeR:R.legR.userData.shoe,pack:null,pecs:null,gender:kind,v7:true,rig:R};
 R.root.userData.noRecolor=true;
 return R.root;
}

// v62.206 FISICAS: los resortes (pelo/capa/coleta/busto/ropa) existian en el
// rig pero nadie los actualizaba: el personaje se veia rigido. Este
// actualizador los mueve con el movimiento real del modelo + respiracion
// + parpadeo. Barato: solo resortes ya creados, sin escaneos.
export function updateV7Physics(root, dt, t, imp) {
  const parts = root && root.userData && root.userData.parts;
  const R = parts && parts.rig;
  if (!R || !(dt > 0)) return;
  dt = Math.min(dt, 0.05);
  if (!R._phys) R._phys = { px: root.position.x, py: root.position.y, pz: root.position.z, ry: root.rotation.y, vx: 0, vy: 0, vz: 0, w: 0 };
  const P = R._phys;
  const ivx = (root.position.x - P.px) / dt, ivy = (root.position.y - P.py) / dt, ivz = (root.position.z - P.pz) / dt;
  let dry = root.rotation.y - P.ry; while (dry > Math.PI) dry -= Math.PI * 2; while (dry < -Math.PI) dry += Math.PI * 2;
  const iw = dry / dt;
  const k = Math.min(1, dt * 10);
  P.vx += (ivx - P.vx) * k; P.vy += (ivy - P.vy) * k; P.vz += (ivz - P.vz) * k; P.w += (iw - P.w) * k;
  P.px = root.position.x; P.py = root.position.y; P.pz = root.position.z; P.ry = root.rotation.y;
  const sy = Math.sin(root.rotation.y), cy = Math.cos(root.rotation.y);
  const fwd = clamp((P.vx * sy + P.vz * cy) * 0.14, -0.7, 0.7);   // avance: pelo/capa hacia atras
  const lat = clamp((P.vx * cy - P.vz * sy) * 0.14, -0.7, 0.7);
  const vert = clamp(P.vy * 0.10, -0.6, 0.6);
  const spin = clamp(P.w * 0.16 + (imp?imp.spin||0:0), -0.8, 0.8);
  const fwdI = imp?imp.fwd||0:0, latI = imp?imp.lat||0:0, vertI = imp?imp.vert||0:0;
  const breath = Math.sin(t * 1.7) * 0.012;
  for (const e of R.sec) {
    step(e.sx, soft(((fwd+fwdI) * (e.gf || e.gx || 0.6) - (vert+vertI) * 0.5) * e.imp, e.lx), dt);
    step(e.sz, soft(((lat+latI) * (e.gx || 0.6) + spin * e.side * 0.7) * e.imp, e.lz), dt);
    e.sx.x = clamp(e.sx.x, -(e.lxn||0.4)*0.55, (e.lx||0.4)*0.55); e.sx.v = clamp(e.sx.v, -3, 3);
    e.sz.x = clamp(e.sz.x, -(e.lz||0.4)*0.55, (e.lz||0.4)*0.55); e.sz.v = clamp(e.sz.v, -3, 3);
    e.g.rotation.x = e.bx + e.sx.x;
    e.g.rotation.z = e.bz + e.sz.x;
  }
  for (const b of R.bust) {
    // Mas fisica (pedido de Yumi, otro nivel) pero sin separarse:
    // resorte mas blando y menos amortiguado = mas recorrido, rebote
    // con varias oscilaciones que se apagan y retraso (lag) respecto
    // al cuerpo. Topes que mantienen la pieza solapada con el torso
    // aunque el rebote sea mayor. Ambos lados con el mismo resorte y
    // el mismo objetivo: rebota parejo, no se deforma desparejo.
    step(b.y, soft(-(vert+vertI) * 0.27 + breath * 2.0, 0.155), dt);
    step(b.y2, soft((fwd+fwdI) * 0.075, 0.065), dt);
    step(b.x, soft((lat+latI) * 0.08 + spin * 0.05 * b.side, 0.075), dt);
    step(b.z, soft((fwd+fwdI) * 0.095 - (vert+vertI) * 0.05, 0.09), dt);
    b.y.x = clamp(b.y.x, -0.165, 0.165); b.y.v = clamp(b.y.v, -3.4, 3.4);
    b.x.x = clamp(b.x.x, -0.08, 0.08); b.z.x = clamp(b.z.x, -0.05, 0.10);
    // Contencion firme sin bajar el rebote: el resorte conserva su
    // recorrido interno, pero la posicion final se satura dentro del
    // torso. Asi nunca se sale por arriba, por los lados ni hacia
    // adelante, y la parte trasera siempre queda solapada al cuerpo.
    const rawY = b.y.x + b.y2.x * 0.5;
    const dy = rawY >= 0 ? 0.075 * Math.tanh(rawY / 0.075)
                         : 0.115 * Math.tanh(rawY / 0.115);
    const dx = 0.018 * Math.tanh(b.x.x / 0.018);
    const dz = b.z.x >= 0 ? 0.035 * Math.tanh(b.z.x / 0.035)
                          : 0.025 * Math.tanh(b.z.x / 0.025);
    b.g.position.set(b.bx + dx, b.by + dy, b.bz + dz);
    b.g.scale.set(1, 1, 1); // nunca se estira ni se aplasta
  }
  for (const j of R.jig) {
    step(j.s, soft(-(vert+vertI) * j.gain + breath * j.amp, j.amp), dt);
    j.g.position.y = j.by + j.s.x * 0.25;
    const sc = clamp(1 + j.s.x * j.sc * 0.35, 0.9, 1.1); j.g.scale.set(sc, 2 - sc > 0.6 ? 1 - j.s.x * j.sc * 0.25 : 1, sc);
  }
  step(R.sp.squash, soft(-(vert+vertI) * 0.5, 0.35), dt);
  const sq = clamp(1 + R.sp.squash.x * 0.02, 0.985, 1.015);
  R.body.scale.set(1 - R.sp.squash.x * 0.012, sq, 1 - R.sp.squash.x * 0.012);
  if (R.face && R.blink) {
    R.blink.clock += dt;
    if (R.blink.ph < 0 && R.blink.clock > R.blink.next) { R.blink.ph = 0; R.blink.clock = 0; R.blink.next = 2.2 + Math.random() * 2.6; }
    let open = 1;
    if (R.blink.ph >= 0) { R.blink.ph += dt / 0.22; if (R.blink.ph >= 1) R.blink.ph = -1; else open = 1 - Math.sin(R.blink.ph * Math.PI) * 0.92; }
    for (const e of R.face.eyes) { if (e.lid) e.lid.scale.y = 1 + (1 - open) * 5; }
  }
}

/* ===== Escena ===== */
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(36,innerWidth/innerHeight,.1,100);
camera.position.set(0,1.0,innerWidth<innerHeight?6.3:4.6);camera.lookAt(0,.84,0);
let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch(e){renderer=new THREE.WebGLRenderer({antialias:false,alpha:true})}
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
