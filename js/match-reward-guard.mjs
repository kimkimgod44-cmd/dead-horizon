// Recompensa final de partida: solo se marca como entregada si el guardado tuvo éxito.
export function claimMatchReward(state, isFinalResult, deliver = () => true) {
  if (!isFinalResult || state._runRewarded || typeof deliver !== 'function') return false;
  let result;
  try { result = deliver(); } catch (_) { return false; }
  if (result === false || result?.ok === false) return false;
  state._runRewarded = true;
  return true;
}
