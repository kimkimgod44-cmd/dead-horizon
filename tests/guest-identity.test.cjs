'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lobby = fs.readFileSync(path.join(__dirname, '..', 'js', 'lobby-system.js'), 'utf8');

test('cached account profile is ignored when no authentication token exists', () => {
  assert.ok(lobby.includes("const u = this._token() ? (JSON.parse(localStorage.getItem('deadHorizon.authUser')) || null) : null;"));
});

test('guest sessions do not run account identity availability checks', () => {
  assert.ok(lobby.includes("async verifyPending() {\n    if (!this._token()) return;"));
});
