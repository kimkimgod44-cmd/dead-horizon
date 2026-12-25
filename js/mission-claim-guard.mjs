// Marca una misión como reclamada exactamente una vez en la sesión actual.
export function markMissionClaimed(mission) {
  if (!mission || typeof mission !== 'object' || mission.done === true) return false;
  const need = Number(mission.need);
  if (!Number.isFinite(need) || need < 0) return false;
  mission.done = true;
  mission.prog = need;
  return true;
}
