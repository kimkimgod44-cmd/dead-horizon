// Evita otorgar la recompensa de una partida más de una vez.
export function claimMatchReward(state, isFinalResult) {
  if (!isFinalResult || state._runRewarded) return false;
  state._runRewarded = true;
  return true;
}
