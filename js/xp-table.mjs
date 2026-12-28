// Dead Horizon - XP por nivel (tabla de niveles 1-100) y XP ganada solo en partidas
// XP total necesaria para LLEGAR a cada nivel (índice 0 = nivel 1)
export const XP_TABLE = Object.freeze([0, 48, 202, 544, 1012, 1844, 2792, 3800, 4870, 6004, 7192, 8448, 9760, 11140, 12566, 14060, 15610, 17224, 18902, 20632, 22424, 24278, 26192, 28166, 30200, 32294, 34448, 37804, 41274, 44870, 48582, 53394, 58566, 64096, 69994, 76260, 83506, 91128, 99322, 108092, 120144, 133266, 147472, 162760, 179126, 196572, 215368, 235316, 257010, 279860, 304056, 348318, 394982, 444044, 495508, 549364, 633756, 721744, 813336, 908522, 1041438, 1180352, 1325266, 1476184, 1634300, 1840946, 2056594, 2281242, 2514880, 2757530, 3059506, 3372284, 3699456, 4041030, 4397002, 4829104, 5282204, 5756304, 6251404, 6767502, 7381324, 8043154, 8752982, 9510808, 10316638, 11277190, 12291748, 13360304, 14482858, 15659418, 17026708, 18453990, 19941280, 21488570, 23095858, 24763138, 26490428, 28277708, 30124996, 32032284]);

// La XP sale solo de lo que ocurre en partidas: bajas, días, tiempo y victorias
export const XP_RATES = Object.freeze({ kill: 3, day: 30, minute: 1, victory: 150 });

export function xpFromStats(stats) {
  const s = stats || {};
  const n = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
  return Math.floor(
    n(s.kills) * XP_RATES.kill +
    n(s.days) * XP_RATES.day +
    Math.floor(n(s.timeTotal) / 60) * XP_RATES.minute +
    n(s.victories) * XP_RATES.victory
  );
}

export function levelFromXp(totalXp) {
  const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  let lvl = 1;
  while (lvl < 100 && xp >= XP_TABLE[lvl]) lvl++;
  if (lvl >= 100) return { level: 100, cur: xp - XP_TABLE[99], need: 0, pct: 100, isMax: true };
  const from = XP_TABLE[lvl - 1];
  const need = XP_TABLE[lvl] - from;
  const cur = xp - from;
  return { level: lvl, cur, need, pct: Math.min(100, (cur / need) * 100) };
}
