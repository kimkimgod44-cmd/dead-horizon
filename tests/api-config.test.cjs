'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/api-config.js'), 'utf8')
  .replace(/^export /gm, '') + '\nglobalThis.__getApiBase = getApiBase; globalThis.__getWebSocketBase = getWebSocketBase; globalThis.__getWebSocketBase = getWebSocketBase;';

function resolve(hostname, override = null) {
  const values = new Map();
  if (override) values.set('deadHorizon.apiUrl', override);
  const localStorage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; }
  };
  const context = { localStorage, window: { location: { hostname } }, String };
  vm.runInNewContext(source, context, { filename: 'api-config.js' });
  return context.__getApiBase();
}

test('routes every staging frontend to the isolated backend', () => {
  assert.equal(resolve('dead-horizon-isolated-web.onrender.com'), 'https://zombi-servidor-isolated-test.onrender.com');
  assert.equal(resolve('dead-horizon-auth-staging.onrender.com'), 'https://zombi-servidor-isolated-test.onrender.com');
  assert.equal(resolve('dead-horizon-pr40-preview.onrender.com'), 'https://zombi-servidor-isolated-test.onrender.com');
  assert.equal(resolve('dead-horizon-auth-staging.onrender.com', 'https://zombi-servidor.onrender.com'), 'https://zombi-servidor-isolated-test.onrender.com');
  assert.equal(resolve('dead-horizon-web.onrender.com'), 'https://zombi-servidor.onrender.com');
  assert.equal(resolve('example.com'), 'https://zombi-servidor.onrender.com');
});

test('explicit API override takes precedence and removes trailing slash', () => {
  assert.equal(resolve('dead-horizon-web.onrender.com', 'https://api.example.test/'), 'https://api.example.test');
});

test('routes isolated frontend WebSockets to isolated server only', () => {
  const values = new Map();
  const localStorage = { getItem(key) { return values.get(key) || null; } };
  const context = { localStorage, window: { location: { hostname: 'dead-horizon-isolated-web.onrender.com' } }, String };
  vm.runInNewContext(source, context, { filename: 'api-config.js' });
  assert.equal(context.__getWebSocketBase(), 'wss://zombi-servidor-isolated-test.onrender.com');
  context.window.location.hostname = 'dead-horizon-auth-staging.onrender.com';
  assert.equal(context.__getWebSocketBase(), 'wss://zombi-servidor-isolated-test.onrender.com');
  context.window.location.hostname = 'dead-horizon-pr40-preview.onrender.com';
  assert.equal(context.__getWebSocketBase(), 'wss://zombi-servidor-isolated-test.onrender.com');
  values.set('deadHorizon.wsUrl', 'wss://zombi-servidor.onrender.com');
  assert.equal(context.__getWebSocketBase(), 'wss://zombi-servidor-isolated-test.onrender.com');
  values.delete('deadHorizon.wsUrl');
  context.window.location.hostname = 'dead-horizon-isolated-web.onrender.com';
  context.window.location.hostname = 'dead-horizon-web.onrender.com';
  assert.equal(context.__getWebSocketBase(), 'wss://zombi-servidor.onrender.com');
  values.set('deadHorizon.wsUrl', 'wss://custom.example.test/');
  assert.equal(context.__getWebSocketBase(), 'wss://custom.example.test');
});
