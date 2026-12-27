'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('rotated AABB extents preserve dimensions without rotation', async () => {
  const { rotatedAabbExtents } = await import('../js/collider-aabb.mjs');
  assert.deepEqual(rotatedAabbExtents(4, 2, 0), { x: 2, z: 1 });
});

test('rotated AABB extents swap half-width and half-depth at 90 degrees', async () => {
  const { rotatedAabbExtents } = await import('../js/collider-aabb.mjs');
  const result = rotatedAabbExtents(4, 2, Math.PI / 2);
  assert.ok(Math.abs(result.x - 1) < 1e-10);
  assert.ok(Math.abs(result.z - 2) < 1e-10);
});

test('rotated AABB extents stay finite for invalid dimensions and angles', async () => {
  const { rotatedAabbExtents } = await import('../js/collider-aabb.mjs');
  assert.deepEqual(rotatedAabbExtents(NaN, -4, Infinity), { x: 0, z: 2 });
});
