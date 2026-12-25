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


test('retries a final match reward when persistent delivery fails', async () => {
  const { claimMatchReward } = await import('../js/match-reward-guard.mjs');
  const run = { _runRewarded: false };
  assert.equal(claimMatchReward(run, true, () => false), false);
  assert.equal(run._runRewarded, false);
  assert.equal(claimMatchReward(run, true, () => true), true);
  assert.equal(run._runRewarded, true);
  assert.equal(claimMatchReward(run, true, () => true), false);
});


test('counts a death only once for the same run', async () => {
  const { claimRunDeath } = await import('../js/match-reward-guard.mjs');
  const run = { _runDeathRecorded: false };
  assert.equal(claimRunDeath(run, false), false);
  assert.equal(claimRunDeath(run, true), true);
  assert.equal(claimRunDeath(run, true), false);
  assert.equal(run._runDeathRecorded, true);
  run._runDeathRecorded = false;
  assert.equal(claimRunDeath(run, true), true);
});
