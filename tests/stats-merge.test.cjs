const test = require('node:test');
const assert = require('node:assert/strict');

test('merges cumulative counters by maximum, including deaths', async () => {
  const { mergeStats } = await import('../js/stats-merge.mjs');
  const result = mergeStats({ kills: 10, deaths: 2, matches: 4 }, { kills: 8, deaths: 5, matches: 3 });
  assert.equal(result.stats.kills, 10);
  assert.equal(result.stats.deaths, 5);
  assert.equal(result.stats.matches, 4);
  assert.equal(result.cloudAhead, true);
  assert.equal(result.localAhead, true);
});

test('a newer cloud state can reset current victory streak', async () => {
  const { mergeStats } = await import('../js/stats-merge.mjs');
  const result = mergeStats({ victoryStreak: 7, bestStreak: 7 }, { victoryStreak: 0, bestStreak: 7 }, 100, 200);
  assert.equal(result.stats.victoryStreak, 0);
  assert.equal(result.stats.bestStreak, 7);
});

test('an older cloud state cannot restore an obsolete current streak', async () => {
  const { mergeStats } = await import('../js/stats-merge.mjs');
  const result = mergeStats({ victoryStreak: 0, bestStreak: 9 }, { victoryStreak: 6, bestStreak: 8 }, 300, 200);
  assert.equal(result.stats.victoryStreak, 0);
  assert.equal(result.stats.bestStreak, 9);
});
