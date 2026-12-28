// Dead Horizon - Vibración al disparar y al recibir daño
import { WEAPONS } from './config.js';

const CLS = new Map(WEAPONS.map((w) => [w.id, w.class]));
const SHOT_MS = { Pistola: 20, Subfusil: 11, Fusil: 26, Escopeta: 60, Francotirador: 75, Ametralladora: 15 };

export function initHaptics(game) {
  const enabled = () => {
    try { return !(game.extras && game.extras.cfg && game.extras.cfg.vibrate === false); } catch (_) { return true; }
  };
  const buzz = (p) => {
    if (!enabled() || !navigator.vibrate) return;
    try { navigator.vibrate(p); } catch (_) {}
  };

  const A = game.audio;
  let lastShot = 0;
  if (A) {
    const prev = A.shot ? A.shot.bind(A) : null;
    A.shot = (...a) => {
      if (prev) prev(...a);
      try {
        const now = performance.now();
        if (now - lastShot < 40) return;
        lastShot = now;
        const cur = game.weapons && game.weapons.current;
        const k = cur ? CLS.get(cur.id) : 'Pistola';
        const ms = SHOT_MS[k] || 20;
        const mag = game.weapons && game.weapons.currentStats ? game.weapons.currentStats.magazine : 0;
        const last = cur && cur.ammo === 0;
        buzz(last ? [ms, 30, 18] : ms);
      } catch (_) {}
    };
  }

  const prevEmpty = A && A.emptyClick ? A.emptyClick.bind(A) : null;
  if (A && prevEmpty) A.emptyClick = (...a) => { prevEmpty(...a); buzz(9); };

  // Daño recibido: patrón según la fuerza del golpe
  const hurt = (amount) => {
    const dmg = Number(amount) || 5;
    const hp = game.player ? game.player.health : 100;
    if (hp <= 0) return buzz([220, 70, 160, 70, 420]);
    if (dmg >= 28) return buzz([110, 40, 140]);
    if (dmg >= 14) return buzz([70, 35, 70]);
    if (hp <= 25) return buzz([40, 30, 40]);
    return buzz(Math.max(28, Math.min(60, Math.round(24 + dmg * 2))));
  };
  if (game.extras) game.extras.onHurt = hurt;

  // Saltar y caer
  const pl = game.player;
  let lastImpact = 0;
  if (pl) {
    let v = pl.landImpact || 0;
    try {
      Object.defineProperty(pl, 'landImpact', {
        configurable: true, enumerable: true,
        get() { return v; },
        set(n) { if (n > 0) lastImpact = n; v = n; },
      });
    } catch (_) {}
  }
  const SOFT = new Set(['grass', 'mud', 'dirt']);
  if (A && A.jumpTakeoff) {
    const prevJump = A.jumpTakeoff.bind(A);
    A.jumpTakeoff = (surface, ...a) => {
      prevJump(surface, ...a);
      buzz(SOFT.has(surface) ? [14] : [20]);
    };
  }
  if (A && A.stepSurface) {
    const prevStep = A.stepSurface.bind(A);
    A.stepSurface = (surface, opts = {}) => {
      prevStep(surface, opts);
      if (!opts.land) return;
      try {
        const imp = lastImpact || 6;
        const soft = SOFT.has(surface) ? 0.75 : 1;
        if (imp >= 16) buzz([130, 40, 90, 30, 60]);
        else if (imp >= 11) buzz(Math.round(95 * soft));
        else if (imp >= 7) buzz(Math.round(55 * soft));
        else buzz(Math.round(30 * soft));
        lastImpact = 0;
      } catch (_) {}
    };
  }
  window.DHHaptics = { buzz, hurt };
}
