'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('mobile devices use conservative presets based on reported resources', async () => {
  const { recommendGraphicsPreset } = await import('../js/graphics-preset.mjs');
  assert.equal(recommendGraphicsPreset({ cores: 8, memory: 4, mobile: true }), 'low');
  assert.equal(recommendGraphicsPreset({ cores: 6, memory: 6, mobile: true }), 'soft');
  assert.equal(recommendGraphicsPreset({ cores: 8, memory: 8, mobile: true }), 'medium');
});

test('desktop recommendations retain medium and high tiers', async () => {
  const { recommendGraphicsPreset } = await import('../js/graphics-preset.mjs');
  assert.equal(recommendGraphicsPreset({ cores: 6, memory: 4, mobile: false }), 'medium');
  assert.equal(recommendGraphicsPreset({ cores: 8, memory: 8, mobile: false }), 'high');
  assert.equal(recommendGraphicsPreset({ cores: 2, memory: 2, mobile: false }), 'low');
});

test('invalid hardware hints fall back safely', async () => {
  const { recommendGraphicsPreset } = await import('../js/graphics-preset.mjs');
  assert.equal(recommendGraphicsPreset({ cores: NaN, memory: 0, mobile: true }), 'low');
});
