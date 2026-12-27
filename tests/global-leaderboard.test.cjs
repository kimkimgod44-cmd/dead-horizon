const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('normaliza resultados válidos y rechaza valores fuera de los límites del servidor', async () => {
  const { normalizeLeaderboardSubmission } = await import('../js/global-leaderboard.mjs');
  assert.deepEqual(normalizeLeaderboardSubmission({ kills: 20, wave_reached: 3, survived_time: 120 }), {
    kills: 20, wave_reached: 3, survived_time: 120
  });
  assert.equal(normalizeLeaderboardSubmission({ kills: -1, wave_reached: 3, survived_time: 120 }), null);
  assert.equal(normalizeLeaderboardSubmission({ kills: 1, wave_reached: 0, survived_time: 120 }), null);
  assert.equal(normalizeLeaderboardSubmission({ kills: 1.5, wave_reached: 3, survived_time: 120 }), null);
  assert.equal(normalizeLeaderboardSubmission({ kills: 1, wave_reached: 3, survived_time: 1_000_000_001 }), null);
});

test('compara resultados con el mismo orden lexicográfico que usa el upsert SQL', async () => {
  const { isBetterLeaderboardSubmission } = await import('../js/global-leaderboard.mjs');
  const base = { kills: 20, wave_reached: 3, survived_time: 120 };
  assert.equal(isBetterLeaderboardSubmission({ kills: 21, wave_reached: 1, survived_time: 1 }, base), true);
  assert.equal(isBetterLeaderboardSubmission({ kills: 20, wave_reached: 4, survived_time: 1 }, base), true);
  assert.equal(isBetterLeaderboardSubmission({ kills: 20, wave_reached: 3, survived_time: 121 }, base), true);
  assert.equal(isBetterLeaderboardSubmission(base, { kills: 20, wave_reached: 3, survived_time: 120 }), false);
  assert.equal(isBetterLeaderboardSubmission({ kills: 19, wave_reached: 99, survived_time: 999 }, base), false);
});

test('reconoce exactamente el resultado pendiente que puede eliminarse tras sincronizar', async () => {
  const { sameLeaderboardSubmission } = await import('../js/global-leaderboard.mjs');
  assert.equal(sameLeaderboardSubmission(
    { kills: 4, wave_reached: 2, survived_time: 90 },
    { kills: 4, wave_reached: 2, survived_time: 90 }
  ), true);
  assert.equal(sameLeaderboardSubmission(
    { kills: 5, wave_reached: 2, survived_time: 90 },
    { kills: 4, wave_reached: 2, survived_time: 90 }
  ), false);
});

test('stops retrying client scores explicitly held for server validation', () => {
  const lobby = fs.readFileSync(path.join(__dirname, '..', 'js', 'lobby-system.js'), 'utf8');
  const start = lobby.indexOf("if (response?.ok) {", lobby.indexOf('async _syncGlobalLeaderboardPending'));
  const end = lobby.indexOf("if (attempt < 2)", start);
  const handler = lobby.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(handler, /response\.status === 202/);
  assert.match(handler, /data\?\.pendingServerValidation === true/);
  assert.match(handler, /localStorage\.removeItem\(K_GLOBAL_LEADER_PENDING\)/);
  assert.match(handler, /Tu puntuación queda pendiente de validación del servidor/);
});


test('explains that competitive ranking is hidden while server validation is unavailable', () => {
  const lobby = fs.readFileSync(path.join(__dirname, '..', 'js', 'lobby-system.js'), 'utf8');
  const start = lobby.indexOf('async _loadGlobalLeaderboard()');
  const end = lobby.indexOf('\n  async ', start + 10);
  const handler = lobby.slice(start, end > start ? end : start + 5000);
  assert.notEqual(start, -1);
  assert.match(handler, /payload\?\.pendingServerValidation === true/);
  assert.match(handler, /El ranking competitivo está temporalmente oculto/);
  assert.match(handler, /Tu progreso personal sigue guardado/);
});
