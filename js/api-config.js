// Selección de API por entorno: staging nunca debe usar el backend de producción.
export function getApiBase() {
  const override = localStorage.getItem('deadHorizon.apiUrl');
  if (override) return String(override).replace(/\/$/, '');
  const host = String(window.location.hostname || '').toLowerCase();
  const stagingHosts = new Set([
    'dead-horizon-isolated-web.onrender.com',
    'dead-horizon-auth-staging.onrender.com'
  ]);
  if (stagingHosts.has(host)) {
    return 'https://zombi-servidor-isolated-test.onrender.com';
  }
  return 'https://zombi-servidor.onrender.com';
}

export function getWebSocketBase() {
  const override = localStorage.getItem('deadHorizon.wsUrl');
  if (override) return String(override).replace(/\/$/, '');
  const host = String(window.location.hostname || '').toLowerCase();
  const stagingHosts = new Set([
    'dead-horizon-isolated-web.onrender.com',
    'dead-horizon-auth-staging.onrender.com'
  ]);
  if (stagingHosts.has(host)) {
    return 'wss://zombi-servidor-isolated-test.onrender.com';
  }
  return 'wss://zombi-servidor.onrender.com';
}
