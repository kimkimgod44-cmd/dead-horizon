// Normaliza estadísticas leídas del almacenamiento local o de la nube.
const DEFAULTS = {
  matches: 0, deaths: 0, victories: 0, kills: 0, days: 0,
  maxDays: 1, bestKills: 0, timeTotal: 0, maxTime: 0, distance: 0,
  bestStreak: 0, victoryStreak: 0
};
const INTEGER_FIELDS = new Set(Object.keys(DEFAULTS));

export function normalizeStats(input, defaults = DEFAULTS) {
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const result = { ...defaults };
  for (const key of Object.keys(defaults)) {
    const raw = source[key];
    const value = raw === null || raw === undefined || raw === '' ? defaults[key] : Number(raw);
    result[key] = Number.isFinite(value) ? Math.max(0, INTEGER_FIELDS.has(key) ? Math.floor(value) : value) : defaults[key];
  }
  result.maxDays = Math.max(1, result.maxDays);
  return result;
}
