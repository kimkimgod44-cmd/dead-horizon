'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');

test('staging backend keeps the client-required routes available', () => {
  for (const route of [
    "app.get('/api/auth/me'",
    "app.get('/api/shop/catalog'",
    "app.post('/api/gold/spend'",
    "app.post('/api/telemetry'"
  ]) assert.ok(server.includes(route), `missing route: ${route}`);
});

test('backend defaults to the existing public account schema', () => {
  assert.match(server, /const APP_DB_SCHEMA = process\.env\.DB_SCHEMA \|\| 'public'/);
  assert.match(server, /createDatabaseConfig\(process\.env\.DATABASE_URL, APP_DB_SCHEMA, false\)/);
});
