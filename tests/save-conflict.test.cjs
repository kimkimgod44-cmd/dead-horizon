'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { compareSaveProgress } = require('../js/save-conflict.mjs');

test('prioriza progreso sobre una fecha más reciente', () => {
  const local = { horde: { wave: 8 }, stats: { kills: 90 }, playTime: 500, updatedAt: '2026-01-01T00:00:00Z' };
  const cloud = { horde: { wave: 7 }, stats: { kills: 200 }, playTime: 900, updatedAt: '2026-12-31T00:00:00Z' };
  assert.equal(compareSaveProgress(local, cloud), 1);
});

test('usa la fecha como desempate cuando el progreso es igual', () => {
  const local = { horde: { wave: 4 }, stats: { kills: 20 }, playTime: 300, updatedAt: '2026-12-02T00:00:00Z' };
  const cloud = { horde: { wave: 4 }, stats: { kills: 20 }, playTime: 300, updatedAt: '2026-12-03T00:00:00Z' };
  assert.equal(compareSaveProgress(local, cloud), -1);
});
