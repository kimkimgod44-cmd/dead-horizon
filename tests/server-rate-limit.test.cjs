'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createRateLimiter } = require('../server-rate-limit.cjs');

function request(ip = '203.0.113.10') {
  return { ip, socket: { remoteAddress: ip } };
}

function response() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    set(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('permite hasta el máximo y bloquea solicitudes adicionales', () => {
  const limit = createRateLimiter({ windowMs: 60_000, max: 2 });
  let passed = 0;
  for (let i = 0; i < 2; i++) limit(request(), response(), () => passed++);
  const res = response();
  limit(request(), res, () => passed++);
  assert.equal(passed, 2);
  assert.equal(res.statusCode, 429);
  assert.equal(res.headers['Retry-After'], '60');
  assert.equal(res.body.retryAfter, 60);
});

test('mantiene contadores separados por IP', () => {
  const limit = createRateLimiter({ windowMs: 60_000, max: 1 });
  let passed = 0;
  limit(request('192.0.2.1'), response(), () => passed++);
  limit(request('192.0.2.2'), response(), () => passed++);
  assert.equal(passed, 2);
});

test('reinicia el contador al vencer la ventana', () => {
  const originalNow = Date.now;
  let now = 1_000;
  Date.now = () => now;
  try {
    const limit = createRateLimiter({ windowMs: 1_000, max: 1 });
    let passed = 0;
    limit(request(), response(), () => passed++);
    now += 1_001;
    limit(request(), response(), () => passed++);
    assert.equal(passed, 2);
  } finally {
    Date.now = originalNow;
  }
});

test('rechaza configuraciones inválidas', () => {
  assert.throws(() => createRateLimiter({ windowMs: 0, max: 1 }), TypeError);
  assert.throws(() => createRateLimiter({ windowMs: 1000, max: 0 }), TypeError);
});
