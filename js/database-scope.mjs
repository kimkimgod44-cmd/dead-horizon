export function assertDatabaseScope(expectedScope, currentScope) {
  if (expectedScope !== currentScope) {
    throw new Error('La cuenta cambió mientras el juego estaba abierto. Recarga la página antes de usar las partidas.');
  }
  return true;
}

// Las partidas heredadas sin propietario quedan reservadas para la migración
// del dueño original. Los invitados usan un almacén separado.
export function scopedDatabaseName(scope) {
  return scope ? 'deadHorizonDB_' + scope : 'deadHorizonDB_guest';
}

export function scopedFallbackKey(scope) {
  return scope ? 'deadHorizon.saves.fallback.v1' : 'deadHorizon.saves.fallback.guest.v1';
}
