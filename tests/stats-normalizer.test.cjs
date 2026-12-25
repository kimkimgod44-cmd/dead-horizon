const test = require('node:test');
const assert = require('node:assert/strict');

test('converts numeric strings to numbers and prevents string concatenation', async () => {
  const { normalizeStats } = await import('../js/stats-normalizer.mjs');
  const stats = normalizeStats({ kills: '120', matches: '4', deaths: '2' });
  assert.equal(stats.kills + 3, 123);
  assert.equal(stats.matches, 4);
});

test('replaces invalid, negative and non-finite counters with safe values', async () => {
  const { normalizeStats } = await import('../js/stats-normalizer.mjs');
  const stats = normalizeStats({ kills: -9, victories: 'NaN', deaths: Infinity, maxDays: 0 });
  assert.equal(stats.kills, 0);
  assert.equal(stats.victories, 0);
  assert.equal(stats.deaths, 0);
  assert.equal(stats.maxDays, 1);
});

test('fills missing counters without discarding valid saved values', async () => {
  const { normalizeStats } = await import('../js/stats-normalizer.mjs');
  const stats = normalizeStats({ kills: 55, timeTotal: '90' });
  assert.equal(stats.kills, 55);
  assert.equal(stats.timeTotal, 90);
  assert.equal(stats.matches, 0);
});
