'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('frontend accepts standard IDs and the single reserved custom ID', async () => {
  const { isValidPlayerId, isValidGeneratedPlayerId, SPECIAL_PLAYER_ID } = await import('../js/player-id.mjs');
  assert.equal(SPECIAL_PLAYER_ID, 'CX-CAR0-LlNA--01');
  assert.equal(isValidPlayerId('CX-0000-0002'), true);
  assert.equal(isValidPlayerId('CX-0000-0003'), true);
  assert.equal(isValidGeneratedPlayerId('CX-0000-0002'), true);
  assert.equal(isValidGeneratedPlayerId('CX-0000-0003'), true);
  assert.equal(isValidPlayerId(SPECIAL_PLAYER_ID), true);
  assert.equal(isValidGeneratedPlayerId(SPECIAL_PLAYER_ID), false);
});

test('frontend rejects unapproved custom suffixes and malformed IDs', async () => {
  const { isValidPlayerId } = await import('../js/player-id.mjs');
  for (const value of ['CX-0000-0002--02', 'CX-CAR0-LlNA--02', 'cx-CAR0-LlNA--01', '', null, 42]) {
    assert.equal(isValidPlayerId(value), false);
  }
});
