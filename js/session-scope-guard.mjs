// Cierra una operación asíncrona sobre la sesión que la inició.
// La respuesta solo puede aplicarse si siguen activos el mismo token y propietario.
export function createSessionGuard(getToken, getScope, token, scope) {
  return () => !!token && token === getToken() && scope === getScope();
}
