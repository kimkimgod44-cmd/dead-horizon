const LIMITS = Object.freeze({ kills: 1_000_000_000, wave_reached: 1_000_000, survived_time: 1_000_000_000 });

export function normalizeLeaderboardSubmission(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const values = {};
  for (const [key, minimum] of [['kills', 0], ['wave_reached', 1], ['survived_time', 0]]) {
    const value = input[key];
    if (!Number.isSafeInteger(value) || value < minimum || value > LIMITS[key]) return null;
    values[key] = value;
  }
  return values;
}

export function isBetterLeaderboardSubmission(candidate, current) {
  const next = normalizeLeaderboardSubmission(candidate);
  if (!next) return false;
  const previous = normalizeLeaderboardSubmission(current);
  if (!previous) return true;
  if (next.kills !== previous.kills) return next.kills > previous.kills;
  if (next.wave_reached !== previous.wave_reached) return next.wave_reached > previous.wave_reached;
  return next.survived_time > previous.survived_time;
}

export function sameLeaderboardSubmission(left, right) {
  const a = normalizeLeaderboardSubmission(left);
  const b = normalizeLeaderboardSubmission(right);
  return !!a && !!b && a.kills === b.kills &&
    a.wave_reached === b.wave_reached && a.survived_time === b.survived_time;
}
