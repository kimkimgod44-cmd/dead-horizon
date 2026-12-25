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


test('counts each distinct death once, including after respawns', async () => {
  const { claimRunDeath } = await import('../js/match-reward-guard.mjs');
  const run = { _runDeathIds: new Set() };
  assert.equal(claimRunDeath(run, false, 'run-1:1'), false);
  assert.equal(claimRunDeath(run, true, 'run-1:1'), true);
  assert.equal(claimRunDeath(run, true, 'run-1:1'), false);
  assert.equal(claimRunDeath(run, true, 'run-1:2'), true);
  assert.equal(claimRunDeath(run, true, 'run-1:3'), true);
});


test('counts completed matches once and ignores periodic progress saves', async () => {
  const { claimRunCompletion } = await import('../js/match-reward-guard.mjs');
  const run = { _runCounted: false };
  assert.equal(claimRunCompletion(run, false), false);
  assert.equal(run._runCounted, false);
  assert.equal(claimRunCompletion(run, true), true);
  assert.equal(claimRunCompletion(run, true), false);
  assert.equal(run._runCounted, true);
  run._runCounted = false;
  assert.equal(claimRunCompletion(run, true), true);
});
