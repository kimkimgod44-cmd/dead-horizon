'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lobby = fs.readFileSync(path.join(__dirname, '..', 'js', 'lobby-system.js'), 'utf8');
const ids = fs.readFileSync(path.join(__dirname, '..', 'js', 'player-id.mjs'), 'utf8');

test('lobby identity generator imports the alphabet it uses', () => {
  assert.match(ids, /export const ID_ALPHABET\s*=/);
  assert.match(lobby, /import\s*\{[^}]*\bID_ALPHABET\b[^}]*\}\s*from\s*['"]\.\/player-id\.mjs['"]/);
  assert.match(lobby, /function generateId\s*\(/);
  const start = lobby.indexOf('function generateId');
  const end = lobby.indexOf('\n}', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  assert.match(lobby.slice(start, end), /ID_ALPHABET/);
});
