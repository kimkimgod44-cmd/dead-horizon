// Selección de API por entorno: staging nunca debe usar el backend de producción.
export function getApiBase() {
  const host = String(window.location.hostname || '').toLowerCase();
  const stagingHosts = new Set([
    'dead-horizon-isolated-web.onrender.com',
    'dead-horizon-auth-staging.onrender.com',
    'dead-horizon-pr40-preview.onrender.com'
  ]);
  // El host de staging siempre queda aislado; un override antiguo no puede
  // redirigir accidentalmente sus escrituras al backend de producción.
  if (stagingHosts.has(host)) return 'https://zombi-servidor-isolated-test.onrender.com';
  const override = localStorage.getItem('deadHorizon.apiUrl');
  if (override) return String(override).replace(/\/$/, '');
  return 'https://zombi-servidor.onrender.com';
}

export function getWebSocketBase() {
  const host = String(window.location.hostname || '').toLowerCase();
  const stagingHosts = new Set([
    'dead-horizon-isolated-web.onrender.com',
    'dead-horizon-auth-staging.onrender.com',
    'dead-horizon-pr40-preview.onrender.com'
  ]);
  if (stagingHosts.has(host)) return 'wss://zombi-servidor-isolated-test.onrender.com';
  const override = localStorage.getItem('deadHorizon.wsUrl');
  if (override) return String(override).replace(/\/$/, '');
  return 'wss://zombi-servidor.onrender.com';
}
