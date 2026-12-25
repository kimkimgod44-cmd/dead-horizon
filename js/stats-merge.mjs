// Combina solo contadores acumulativos por máximo. La racha actual no es acumulativa:
// debe venir del estado más reciente, porque una derrota puede reiniciarla.
export const MONOTONIC_STAT_KEYS = Object.freeze([
  'kills', 'deaths', 'victories', 'matches', 'days', 'timeTotal', 'distance',
  'bestKills', 'maxDays', 'maxTime', 'bestStreak'
]);

export function mergeStats(local = {}, cloud = {}, localUpdatedAt = 0, cloudUpdatedAt = 0) {
  const left = local && typeof local === 'object' ? local : {};
  const right = cloud && typeof cloud === 'object' ? cloud : {};
  const merged = { ...left };
  const cloudAhead = MONOTONIC_STAT_KEYS.some((key) => (Number(right[key]) || 0) > (Number(left[key]) || 0));
  const localAhead = MONOTONIC_STAT_KEYS.some((key) => (Number(left[key]) || 0) > (Number(right[key]) || 0));
  for (const key of MONOTONIC_STAT_KEYS) {
    merged[key] = Math.max(Number(left[key]) || 0, Number(right[key]) || 0);
  }
  const useCloudCurrentStreak = Number(cloudUpdatedAt) > Number(localUpdatedAt);
  merged.victoryStreak = Math.max(0, Math.floor(Number(useCloudCurrentStreak ? right.victoryStreak : left.victoryStreak) || 0));
  return { stats: merged, cloudAhead, localAhead, useCloudCurrentStreak };
}
