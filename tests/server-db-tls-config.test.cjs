const test = require('node:test');
const assert = require('node:assert/strict');
const { createDatabaseConfig } = require('../server-db-config.cjs');

test('requires certificate validation for configured PostgreSQL connections', () => {
  const config = createDatabaseConfig('postgresql://example.invalid/db');
  assert.deepEqual(config.ssl, { rejectUnauthorized: true });
  assert.equal(config.options, '-c search_path=dead_horizon_app,public');
});

test('disables TLS only when no database URL is configured', () => {
  assert.equal(createDatabaseConfig('').ssl, false);
});

test('rejects unsafe schema names before building PostgreSQL options', () => {
  assert.throws(() => createDatabaseConfig('postgresql://example.invalid/db', 'app; DROP SCHEMA public'), TypeError);
});
