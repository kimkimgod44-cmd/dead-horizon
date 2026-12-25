const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/account-scope.js'), 'utf8')
  .replace(/^export /gm, '') +
  '\nglobalThis.__accountScopeTest = { accountScope };';

function bootAccount(shared, user) {
  class Storage {
    getItem(key) { return shared.has(key) ? shared.get(key) : null; }
    setItem(key, value) { shared.set(key, String(value)); }
    removeItem(key) { shared.delete(key); }
  }
  const localStorage = new Storage();
  const sessionStorage = new Storage();
  shared.set('deadHorizon.authUser', JSON.stringify(user));
  const context = {
    Storage,
    localStorage,
    sessionStorage,
    document: { addEventListener() {} },
    window: { confirm() { return false; } },
    location: { reload() {} },
    console,
    JSON,
    Set,
    String
  };
  vm.runInNewContext(source, context, { filename: 'account-scope.js' });
  return { localStorage, scope: context.__accountScopeTest.accountScope() };
}

test('separa estadísticas y datos de dos cuentas en el mismo dispositivo', () => {
  const shared = new Map();
  const accountA = bootAccount(shared, { id: 101, username: 'JugadorA' });
  assert.equal(accountA.scope, 'u101');
  accountA.localStorage.setItem('cloneXit.stats.v1', JSON.stringify({ kills: 12 }));

  const accountB = bootAccount(shared, { id: 202, username: 'JugadorB' });
  assert.equal(accountB.scope, 'u202');
  assert.equal(accountB.localStorage.getItem('cloneXit.stats.v1'), null);
  accountB.localStorage.setItem('cloneXit.stats.v1', JSON.stringify({ kills: 3 }));

  const accountAReloaded = bootAccount(shared, { id: 101, username: 'JugadorA' });
  assert.deepEqual(
    JSON.parse(accountAReloaded.localStorage.getItem('cloneXit.stats.v1')),
    { kills: 12 }
  );
  assert.deepEqual(
    JSON.parse(accountB.localStorage.getItem('cloneXit.stats.v1')),
    { kills: 3 }
  );
});

test('no permite que una cuenta nueva herede las partidas locales de la cuenta propietaria', () => {
  const shared = new Map();
  const owner = bootAccount(shared, { id: 101, username: 'Propietario' });
  owner.localStorage.setItem('deadHorizon.inventory.v2', JSON.stringify(['objeto-a']));

  const fresh = bootAccount(shared, { id: 202, username: 'NuevaCuenta' });
  assert.equal(fresh.localStorage.getItem('deadHorizon.inventory.v2'), null);
});
