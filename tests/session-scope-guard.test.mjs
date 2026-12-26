import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionGuard } from '../js/session-scope-guard.mjs';

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

test('una respuesta de sincronización A en vuelo no escribe en B tras cambiar de cuenta', async () => {
  let session = { token: 'token-A', scope: 'u101', stats: { kills: 11 } };
  const getToken = () => session.token;
  const getScope = () => session.scope;
  const pendingA = deferred();
  const guardA = createSessionGuard(getToken, getScope, session.token, session.scope);
  const applied = [];
  const applyA = pendingA.promise.then((remote) => {
    if (!guardA()) return false;
    session.stats = remote;
    applied.push('A');
    return true;
  });

  // Cierra sesión A y abre B en el mismo dispositivo mientras la petición A espera.
  session = { token: 'token-B', scope: 'u202', stats: { kills: 2 } };
  pendingA.resolve({ kills: 999 });
  assert.equal(await applyA, false);
  assert.deepEqual(session.stats, { kills: 2 });
  assert.deepEqual(applied, []);
});

test('el ciclo A → B → A conserva el aislamiento y permite sincronizar la sesión vigente', () => {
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
