const test = require('node:test');
const assert = require('node:assert/strict');

test('a mission can be claimed only once', async () => {
  const { markMissionClaimed } = await import('../js/mission-claim-guard.mjs');
  const mission = { id: 'kills', need: 30, prog: 30, done: false };
  assert.equal(markMissionClaimed(mission), true);
  assert.deepEqual(mission, { id: 'kills', need: 30, prog: 30, done: true });
  assert.equal(markMissionClaimed(mission), false);
});

test('invalid mission records are not claimable', async () => {
  const { markMissionClaimed } = await import('../js/mission-claim-guard.mjs');
  assert.equal(markMissionClaimed(null), false);
  assert.equal(markMissionClaimed({ need: 'invalid', done: false }), false);
  assert.equal(markMissionClaimed({ need: 5, done: true }), false);
});
