'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { assertDatabaseScope } = require('../js/database-scope.mjs');

test('permite operaciones mientras la base pertenece a la sesión actual', () => {
  assert.equal(assertDatabaseScope('u12', 'u12'), true);
});

test('bloquea operaciones si la cuenta cambia sin recargar el juego', () => {
  assert.throws(
    () => assertDatabaseScope('u12', 'u34'),
    /La cuenta cambió mientras el juego estaba abierto/
  );
});

test('también detecta el cierre de sesión', () => {
  assert.throws(
    () => assertDatabaseScope('u12', ''),
    /Recarga la página/
  );
});

test('guest save storage never opens the unowned legacy database', () => {
  const { scopedDatabaseName, scopedFallbackKey } = require('../js/database-scope.mjs');
  assert.equal(scopedDatabaseName('u12'), 'deadHorizonDB_u12');
  assert.equal(scopedDatabaseName(''), 'deadHorizonDB_guest');
  assert.equal(scopedFallbackKey('u12'), 'deadHorizon.saves.fallback.v1');
  assert.equal(scopedFallbackKey(''), 'deadHorizon.saves.fallback.guest.v1');
});
