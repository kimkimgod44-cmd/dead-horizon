// Dead Horizon - Rangos y puntos de rango (PR) al estilo Free Fire
export const RP_START = 1000;
export const RP_MIN = 1000;
export const MAX_GAIN = 95;
export const MAX_LOSS = 35;

const T = [
  ['Bronce', '🥉', [['I', 1000], ['II', 1100], ['III', 1200]]],
  ['Plata', '🥈', [['I', 1300], ['II', 1400], ['III', 1500]]],
  ['Oro', '🥇', [['I', 1600], ['II', 1725], ['III', 1850], ['IV', 1975]]],
  ['Platino', '🔷', [['I', 2100], ['II', 2225], ['III', 2350], ['IV', 2475]]],
  ['Diamante', '💎', [['I', 2600], ['II', 2750], ['III', 2900], ['IV', 3050]]],
  ['Heroico', '🔥', [['', 3200]]],
  ['Élite Heroico', '🌋', [['', 3600]]],
  ['Maestro', '👑', [['', 4000]]],
  ['Maestro Élite', '⚜️', [['', 4300]]],
  ['Gran Maestro', '🏆', [['', 4500]]]
];

export const RANK_STEPS = Object.freeze(T.flatMap(([tier, icon, divs]) => divs.map(([div, rp]) => Object.freeze({
  id: (tier + (div ? '-' + div : '')).toLowerCase().replace(/\s+/g, '-'),
  tier, division: div, name: div ? `${tier} ${div}` : tier, icon, xp: rp, rp
}))));

export function rankFromRp(rp) {
  const v = Math.max(0, Math.floor(Number(rp) || 0));
  let index = 0;
  RANK_STEPS.forEach((r, i) => { if (v >= r.rp) index = i; });
  return { ...RANK_STEPS[index], index, next: RANK_STEPS[index + 1] || null };
}

const clamp01 = (n) => Math.max(0, Math.min(1, n));

// Puntuación de una partida: partes 0..95 y resultado final -35..-1 o +1..+95
export function scoreMatch(m) {
  const minutes = Math.max(0, Number(m.time) || 0) / 60;
  const kills = Math.max(0, Number(m.kills) || 0);
  const km = Math.max(0, Number(m.distance) || 0) / 1000;
  const cells = Math.max(0, Number(m.explored) || 0);
  const day = Math.max(1, Math.floor(Number(m.days) || 1));
  const victory = !!m.victory;
  const parts = {
    tiempo: 25 * clamp01(minutes / 45),
    bajas: 30 * clamp01(kills / 50),
    recorrido: 15 * clamp01(km / 3),
    exploracion: 15 * clamp01(cells / 120),
    batalla: Math.min(10, (day - 1) * 2 + (victory ? 4 : 0))
  };
  const total = parts.tiempo + parts.bajas + parts.recorrido + parts.exploracion + parts.batalla;
  const gain = Math.max(1, Math.min(MAX_GAIN, Math.round(total)));
  const diedDayOne = !victory && !!m.died && day <= 1;
  let delta = gain;
  if (diedDayOne) {
    // Morir el primer día resta, pero menos si se sobrevivió bien las primeras horas
    delta = -Math.max(1, Math.min(MAX_LOSS, Math.round(MAX_LOSS * (1 - clamp01(total / 50)))));
  }
  return { delta, gain, total: Math.round(total * 10) / 10, parts: Object.fromEntries(Object.entries(parts).map(([k, x]) => [k, Math.round(x * 10) / 10])), diedDayOne };
}

export function applyDelta(rp, delta) {
  return Math.max(RP_MIN, Math.floor(Number(rp) || RP_START) + Math.trunc(delta));
}
