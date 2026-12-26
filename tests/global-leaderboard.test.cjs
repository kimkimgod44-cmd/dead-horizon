const test = require('node:test');
const assert = require('node:assert/strict');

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
