'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createScopedLock } = require('../js/scoped-lock.mjs');

test('deduplicates concurrent syncs for the same account', () => {
  const lock = createScopedLock();
  assert.equal(lock.acquire('account-A'), true);
  assert.equal(lock.acquire('account-A'), false);
  assert.equal(lock.isLocked('account-A'), true);
  assert.equal(lock.release('account-A'), true);
  assert.equal(lock.acquire('account-A'), true);
});

test('allows account B to sync while account A is still pending', () => {
  const lock = createScopedLock();
  assert.equal(lock.acquire('account-A'), true);
  assert.equal(lock.acquire('account-B'), true);
  assert.equal(lock.isLocked('account-A'), true);
  assert.equal(lock.isLocked('account-B'), true);
  lock.release('account-A');
  assert.equal(lock.isLocked('account-A'), false);
  assert.equal(lock.isLocked('account-B'), true);
});

test('does not create a lock without an account scope', () => {
  const lock = createScopedLock();
  assert.equal(lock.acquire(''), false);
  assert.equal(lock.isLocked(''), false);
});
