const test = require('node:test');
const assert = require('node:assert/strict');

test('una respuesta de sincronización A en vuelo no escribe en B tras cambiar de cuenta', async () => {
  const { createSessionGuard } = await import('../js/session-scope-guard.mjs');
  let session = { token: 'token-A', scope: 'u101', stats: { kills: 11 } };
  const getToken = () => session.token;
  const getScope = () => session.scope;
  let resolvePending;
  const pending = new Promise((resolve) => { resolvePending = resolve; });
  const guardA = createSessionGuard(getToken, getScope, session.token, session.scope);
  const applyA = pending.then((remote) => {
    if (!guardA()) return false;
    session.stats = remote;
    return true;
  });

  session = { token: 'token-B', scope: 'u202', stats: { kills: 2 } };
  resolvePending({ kills: 999 });
  assert.equal(await applyA, false);
  assert.deepEqual(session.stats, { kills: 2 });
});

test('el ciclo A → B → A invalida las operaciones anteriores y permite la sesión nueva', async () => {
  const { createSessionGuard } = await import('../js/session-scope-guard.mjs');
  let session = { token: 'token-A', scope: 'u101' };
  const getToken = () => session.token;
  const getScope = () => session.scope;
  const oldA = createSessionGuard(getToken, getScope, session.token, session.scope);

  session = { token: 'token-B', scope: 'u202' };
  const currentB = createSessionGuard(getToken, getScope, session.token, session.scope);
  assert.equal(oldA(), false);
  assert.equal(currentB(), true);

  session = { token: 'token-A2', scope: 'u101' };
  const currentAAgain = createSessionGuard(getToken, getScope, session.token, session.scope);
  assert.equal(currentB(), false);
  assert.equal(oldA(), false);
  assert.equal(currentAAgain(), true);
});
