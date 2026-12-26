import { getApiBase } from './api-config.js';

const EVENTS = new Set(['game_load_error', 'save_failure', 'first_match_started', 'match_abandoned']);
const CATEGORIES = new Set(['runtime', 'resource', 'promise', 'offline', 'server', 'manual']);

function hasConsent() {
  try { return localStorage.getItem('deadHorizon.telemetryConsent') === '1'; }
  catch (_) { return false; }
}

export function trackTelemetry(event, fields = {}) {
  if (!EVENTS.has(event) || !hasConsent()) return false;
  const payload = { event };
  const durationMs = Number(fields.durationMs);
  if (Number.isFinite(durationMs)) payload.durationMs = Math.max(0, Math.min(86_400_000, Math.round(durationMs)));
  if (CATEGORIES.has(fields.category)) payload.category = fields.category;
  const body = JSON.stringify(payload);
  const url = `${getApiBase()}/api/telemetry`;
  try {
    if (typeof navigator !== 'undefined' && navigator.sendBeacon && typeof Blob !== 'undefined') {
      if (navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }))) return true;
    }
  } catch (_) {}
  try {
    fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body, keepalive: true, credentials: 'omit'
    }).catch(() => {});
    return true;
  } catch (_) { return false; }
}

if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    const category = event.target && event.target !== window ? 'resource' : 'runtime';
    trackTelemetry('game_load_error', { category });
  }, true);
  window.addEventListener('unhandledrejection', () => {
    trackTelemetry('game_load_error', { category: 'promise' });
  });
}
