// Recompensa final de partida: solo se marca como entregada si el guardado tuvo éxito.
export function claimMatchReward(state, isFinalResult, deliver = () => true) {
  if (!isFinalResult || state._runRewarded || typeof deliver !== 'function') return false;
  let result;
  try { result = deliver(); } catch (_) { return false; }
  if (result === false || result?.ok === false) return false;
  state._runRewarded = true;
  return true;
}

export function claimRunDeath(state, isDeath) {
  if (!isDeath || state._runDeathRecorded) return false;
  state._runDeathRecorded = true;
  return true;
}

// Una partida solo entra en el total cuando llega su resultado final.
export function claimRunCompletion(state, isFinalResult) {
  if (!isFinalResult || state._runCounted) return false;
  state._runCounted = true;
  return true;
}
