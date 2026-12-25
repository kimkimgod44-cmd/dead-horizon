// Evita otorgar la recompensa de una partida más de una vez.
export function claimMatchReward(state, isFinalResult) {
  if (!isFinalResult || state.rewarded) return false;
  state.rewarded = true;
  return true;
}
