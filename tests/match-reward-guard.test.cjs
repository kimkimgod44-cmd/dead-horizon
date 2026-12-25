const test = require('node:test');
const assert = require('node:assert/strict');

test('does not reward periodic progress saves', async () => {
  const { claimMatchReward } = await import('../js/match-reward-guard.mjs');
  const run = { _runRewarded: false };
  assert.equal(claimMatchReward(run, false), false);
  assert.equal(run._runRewarded, false);
});

test('rewards a final result only once', async () => {
  const { claimMatchReward } = await import('../js/match-reward-guard.mjs');
  const run = { _runRewarded: false };
  assert.equal(claimMatchReward(run, true), true);
  assert.equal(claimMatchReward(run, true), false);
  assert.equal(run._runRewarded, true);
});

test('allows a new match after its reward flag is reset', async () => {
  const { claimMatchReward } = await import('../js/match-reward-guard.mjs');
  const run = { _runRewarded: false };
  assert.equal(claimMatchReward(run, true), true);
  run._runRewarded = false;
  assert.equal(claimMatchReward(run, true), true);
});
