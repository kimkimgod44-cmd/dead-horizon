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
