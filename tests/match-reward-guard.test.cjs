import test from 'node:test';
import assert from 'node:assert/strict';
import { claimMatchReward } from '../js/match-reward-guard.mjs';

test('does not reward periodic progress saves', () => {
  const run = { _runRewarded: false };
  assert.equal(claimMatchReward(run, false), false);
  assert.equal(run._runRewarded, false);
});

test('rewards a final result only once', () => {
  const run = { _runRewarded: false };
  assert.equal(claimMatchReward(run, true), true);
  assert.equal(claimMatchReward(run, true), false);
  assert.equal(run._runRewarded, true);
});

test('allows a new match after its reward flag is reset', () => {
  const run = { _runRewarded: false };
  assert.equal(claimMatchReward(run, true), true);
  run._runRewarded = false;
  assert.equal(claimMatchReward(run, true), true);
});
