const test = require('node:test');
const assert = require('node:assert/strict');
const { createDatabaseConfig, normalizeDatabaseUrl } = require('../server-db-config.cjs');

test('requires verify-full and certificate validation for configured PostgreSQL connections', () => {
  const config = createDatabaseConfig('postgresql://example.invalid/db?sslmode=require');
  assert.equal(new URL(config.connectionString).searchParams.get('sslmode'), 'verify-full');
  assert.deepEqual(config.ssl, { rejectUnauthorized: true });
  assert.equal(config.options, '-c search_path=public');
});

test('uses public by default and isolates an explicitly selected schema', () => {
  assert.equal(createDatabaseConfig('postgresql://example.invalid/db').options, '-c search_path=public');
  assert.equal(createDatabaseConfig('postgresql://example.invalid/db', 'dead_horizon_stage', false).options, '-c search_path=dead_horizon_stage');
});

test('disables TLS only when no database URL is configured', () => {
  assert.equal(createDatabaseConfig('').ssl, false);
});

test('rejects unsafe schema names before building PostgreSQL options', () => {
  assert.throws(() => createDatabaseConfig('postgresql://example.invalid/db', 'app; DROP SCHEMA public'), TypeError);
});

test('normalizes existing SSL modes without changing unrelated query parameters', () => {
  const normalized = new URL(normalizeDatabaseUrl('postgresql://example.invalid/db?sslmode=prefer&application_name=dead-horizon'));
  assert.equal(normalized.searchParams.get('sslmode'), 'verify-full');
  assert.equal(normalized.searchParams.get('application_name'), 'dead-horizon');
});

test('does not fall back to public tables in an explicitly isolated schema', () => {
  const config = createDatabaseConfig('postgresql://example.invalid/db', 'dead_horizon_stage', false);
  assert.equal(config.options, '-c search_path=dead_horizon_stage');
});
