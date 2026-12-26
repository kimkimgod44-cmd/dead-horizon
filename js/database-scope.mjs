export function assertDatabaseScope(expectedScope, currentScope) {
  if (expectedScope !== currentScope) {
    throw new Error('La cuenta cambió mientras el juego estaba abierto. Recarga la página antes de usar las partidas.');
  }
  return true;
}
