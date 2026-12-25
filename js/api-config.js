// Selección de API por entorno: staging nunca debe usar el backend de producción.
export function getApiBase() {
  const override = localStorage.getItem('deadHorizon.apiUrl');
  if (override) return String(override).replace(/\/$/, '');
  const host = String(window.location.hostname || '').toLowerCase();
  if (host === 'dead-horizon-integration.onrender.com') {
    return 'https://zombi-servidor-integration.onrender.com';
  }
  if (host === 'dead-horizon-isolated-web.onrender.com') {
    return 'https://dead-horizon-isolated-test.onrender.com';
  }
  return 'https://zombi-servidor.onrender.com';
}

export function getWebSocketBase() {
  const override = localStorage.getItem('deadHorizon.wsUrl');
  if (override) return String(override).replace(/\/$/, '');
  const host = String(window.location.hostname || '').toLowerCase();
  if (host === 'dead-horizon-integration.onrender.com') {
    return 'wss://zombi-servidor-integration.onrender.com';
  }
  if (host === 'dead-horizon-isolated-web.onrender.com') {
    return 'wss://dead-horizon-isolated-test.onrender.com';
  }
  return 'wss://zombi-servidor.onrender.com';
}
