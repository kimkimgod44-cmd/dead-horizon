'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createCheckpointGate } = require('../js/checkpoint-gate.mjs');

test('coalesces duplicate pagehide and visibility checkpoints', async () => {
  let now = 5000;
  const gate = createCheckpointGate({ now: () => now });
  let calls = 0;
  let finish;
  const first = gate.run(() => {
    calls++;
    return new Promise((resolve) => { finish = resolve; });
  });
  const second = gate.run(() => { calls++; });
  await Promise.resolve();
  assert.equal(calls, 1);
  finish(true);
  assert.equal(await first, true);
  assert.equal(await second, true);
  assert.equal(calls, 1);
});

test('throttles repeated checkpoints shortly after a completed save', async () => {
  let now = 5000;
  const gate = createCheckpointGate({ now: () => now, minIntervalMs: 1500 });
  let calls = 0;
  assert.equal(await gate.run(() => { calls++; return true; }), true);
  now += 500;
  assert.equal(await gate.run(() => { calls++; return true; }), false);
  now += 1000;
  assert.equal(await gate.run(() => { calls++; return true; }), true);
  assert.equal(calls, 2);
});

test('allows another checkpoint after the previous one settles', async () => {
  let now = 0;
  const gate = createCheckpointGate({ now: () => now, minIntervalMs: 0 });
  assert.equal(await gate.run(() => 'saved'), 'saved');
  now++;
  assert.equal(await gate.run(() => 'saved-again'), 'saved-again');
});
