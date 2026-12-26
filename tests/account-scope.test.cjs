const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const helperSource = fs.readFileSync(path.join(__dirname, '../js/legacy-adoption-guard.mjs'), 'utf8')
  .replace(/^export /gm, '');
const source = helperSource + '\n' +
  fs.readFileSync(path.join(__dirname, '../js/account-scope.js'), 'utf8')
    .replace(/^import .*legacy-adoption-guard.*;\r?\n/m, '')
    .replace(/^export /gm, '') +
  '\nglobalThis.__accountScopeTest = { accountScope };';

function bootAccount(shared, user) {
  // Cada contexto de prueba representa una sesión/pestaña distinta. Los datos
  // persistentes se comparten, pero el usuario autenticado pertenece al contexto
  // para que una instancia antigua no cambie de identidad al crear otra sesión.
  let sessionUser = JSON.stringify(user);
  class Storage {
    getItem(key) {
      if (key === 'deadHorizon.authUser') return sessionUser;
      return shared.has(key) ? shared.get(key) : null;
    }
    setItem(key, value) {
      if (key === 'deadHorizon.authUser') { sessionUser = String(value); return; }
      shared.set(key, String(value));
    }
    removeItem(key) {
      if (key === 'deadHorizon.authUser') { sessionUser = null; return; }
      shared.delete(key);
    }
  }
  const localStorage = new Storage();
  const sessionStorage = new Storage();
  const context = {
    Storage,
    localStorage,
    sessionStorage,
    document: { addEventListener() {} },
    window: { confirm() { return false; }, addEventListener() {} },
    location: { reload() {} },
    console,
    JSON,
    Set,
    String
  };
  vm.runInNewContext(source, context, { filename: 'account-scope.js' });
  return { localStorage, scope: context.__accountScopeTest.accountScope(), adoptLegacy: context.window.__cxAdoptLegacy };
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

test('separa progreso de logros y límite semanal de XP entre cuentas', () => {
  const shared = new Map();
  const accountA = bootAccount(shared, { id: 101, username: 'JugadorA' });
  accountA.localStorage.setItem('cloneXit.achTrack.v1', JSON.stringify({ shots: 50 }));
  accountA.localStorage.setItem('cloneXit.weekXpCap.v1', JSON.stringify({ week: '2026-W52', earned: 1200 }));

  const accountB = bootAccount(shared, { id: 202, username: 'JugadorB' });
  assert.equal(accountB.localStorage.getItem('cloneXit.achTrack.v1'), null);
  assert.equal(accountB.localStorage.getItem('cloneXit.weekXpCap.v1'), null);
  accountB.localStorage.setItem('cloneXit.achTrack.v1', JSON.stringify({ shots: 3 }));
  accountB.localStorage.setItem('cloneXit.weekXpCap.v1', JSON.stringify({ week: '2026-W52', earned: 100 }));

  const accountAReloaded = bootAccount(shared, { id: 101, username: 'JugadorA' });
  assert.deepEqual(JSON.parse(accountAReloaded.localStorage.getItem('cloneXit.achTrack.v1')), { shots: 50 });
  assert.deepEqual(JSON.parse(accountAReloaded.localStorage.getItem('cloneXit.weekXpCap.v1')), { week: '2026-W52', earned: 1200 });
});

test('separa la preferencia de autoaceptar solicitudes entre cuentas', () => {
  const shared = new Map();
  const accountA = bootAccount(shared, { id: 101, username: 'JugadorA' });
  accountA.localStorage.setItem('cloneXit.autoAccept.v1', '1');

  const accountB = bootAccount(shared, { id: 202, username: 'JugadorB' });
  assert.equal(accountB.localStorage.getItem('cloneXit.autoAccept.v1'), null);
  accountB.localStorage.setItem('cloneXit.autoAccept.v1', '0');

  const accountAReloaded = bootAccount(shared, { id: 101, username: 'JugadorA' });
  assert.equal(accountAReloaded.localStorage.getItem('cloneXit.autoAccept.v1'), '1');
  assert.equal(accountB.localStorage.getItem('cloneXit.autoAccept.v1'), '0');
});


test('una cuenta distinta no puede adoptar datos cuyo propietario ya está registrado', () => {
  const shared = new Map();
  shared.set('cloneXit.scopeOwner', 'u101');
  shared.set('cloneXit.stats.v1', JSON.stringify({ kills: 99 }));
  const other = bootAccount(shared, { id: 202, username: 'Kary305' });
  assert.equal(other.adoptLegacy(), false);
  assert.equal(shared.has('cloneXit.stats.v1@u202'), false);
  assert.equal(shared.get('cloneXit.scopeOwner'), 'u101');
});

test('la recuperación de la misma cuenta no sobrescribe su progreso separado', () => {
  const shared = new Map();
  shared.set('cloneXit.scopeOwner', 'u101');
  shared.set('cloneXit.stats.v1', JSON.stringify({ kills: 99 }));
  shared.set('cloneXit.stats.v1@u101', JSON.stringify({ kills: 120 }));
  const owner = bootAccount(shared, { id: 101, username: 'YumiTikt' });
  assert.equal(owner.adoptLegacy(), false);
  assert.deepEqual(JSON.parse(shared.get('cloneXit.stats.v1@u101')), { kills: 120 });
});


test('separa economía, mapa y sala guardada entre cuentas', () => {
  const shared = new Map();
  const keys = [
    'cloneXit.savedRoomAt.v1',
    'cloneXit.savedRoomFrozen.v1',
    'cloneXit.savedRoomRemain.v1',
    'cloneXit.savedRoom.v1',
    'cloneXit.map.v1',
    'cloneXit.eco.v1'
  ];
  const accountA = bootAccount(shared, { id: 101, username: 'JugadorA' });
  for (const key of keys) accountA.localStorage.setItem(key, 'A:' + key);

  const accountB = bootAccount(shared, { id: 202, username: 'JugadorB' });
  for (const key of keys) {
    assert.equal(accountB.localStorage.getItem(key), null, key + ' no debe heredarse');
    accountB.localStorage.setItem(key, 'B:' + key);
  }

  const accountAReloaded = bootAccount(shared, { id: 101, username: 'JugadorA' });
  for (const key of keys) {
    assert.equal(accountAReloaded.localStorage.getItem(key), 'A:' + key, key + ' debe conservar A');
    assert.equal(accountB.localStorage.getItem(key), 'B:' + key, key + ' debe conservar B');
  }
});

test('separa amigos, avatar, misiones y maestría de armas entre cuentas', () => {
  const shared = new Map();
  const keys = [
    'cloneXit.friends.v1',
    'cloneXit.avatar.v1',
    'cloneXit.daily.v1',
    'cloneXit.weaponLevels.v1'
  ];
  const accountA = bootAccount(shared, { id: 101, username: 'JugadorA' });
  for (const key of keys) accountA.localStorage.setItem(key, 'A:' + key);

  const accountB = bootAccount(shared, { id: 202, username: 'JugadorB' });
  for (const key of keys) {
    assert.equal(accountB.localStorage.getItem(key), null, key + ' no debe filtrarse');
    accountB.localStorage.setItem(key, 'B:' + key);
  }

  const accountAReloaded = bootAccount(shared, { id: 101, username: 'JugadorA' });
  for (const key of keys) {
    assert.equal(accountAReloaded.localStorage.getItem(key), 'A:' + key, key + ' debe conservar A');
    assert.equal(accountB.localStorage.getItem(key), 'B:' + key, key + ' debe conservar B');
  }
});

test('separa el registro de partidas, fecha de sincronización y ranking local entre cuentas', () => {
  const shared = new Map();
  const keys = [
    'cloneXit.matchLedger.v1',
    'cloneXit.statsUpdatedAt.v1',
    'cloneXit.leaderboard.v2'
  ];
  const accountA = bootAccount(shared, { id: 101, username: 'JugadorA' });
  for (const key of keys) accountA.localStorage.setItem(key, 'A:' + key);

  const accountB = bootAccount(shared, { id: 202, username: 'JugadorB' });
  for (const key of keys) {
    assert.equal(accountB.localStorage.getItem(key), null, key + ' no debe filtrarse');
    accountB.localStorage.setItem(key, 'B:' + key);
  }

  const accountAReloaded = bootAccount(shared, { id: 101, username: 'JugadorA' });
  for (const key of keys) {
    assert.equal(accountAReloaded.localStorage.getItem(key), 'A:' + key, key + ' debe conservar A');
    assert.equal(accountB.localStorage.getItem(key), 'B:' + key, key + ' debe conservar B');
  }
});


test('separa el clan seleccionado entre cuentas', () => {
  const shared = new Map();
  const accountA = bootAccount(shared, { id: 101, username: 'JugadorA' });
  accountA.localStorage.setItem('cloneXit.myClan.v1', 'clan-alpha');

  const accountB = bootAccount(shared, { id: 202, username: 'JugadorB' });
  assert.equal(accountB.localStorage.getItem('cloneXit.myClan.v1'), null);
  accountB.localStorage.setItem('cloneXit.myClan.v1', 'clan-beta');

  const accountAReloaded = bootAccount(shared, { id: 101, username: 'JugadorA' });
  assert.equal(accountAReloaded.localStorage.getItem('cloneXit.myClan.v1'), 'clan-alpha');
  assert.equal(accountB.localStorage.getItem('cloneXit.myClan.v1'), 'clan-beta');
});


test('actualiza el aislamiento si cambia la cuenta sin recargar la página', () => {
  const shared = new Map();
  const accountA = bootAccount(shared, { id: 101, username: 'JugadorA' });
  accountA.localStorage.setItem('cloneXit.stats.v1', JSON.stringify({ kills: 12 }));

  accountA.localStorage.setItem('deadHorizon.authUser', JSON.stringify({ id: 202, username: 'JugadorB' }));
  assert.equal(accountA.scope, 'u101', 'el contexto inicial del test sigue siendo el de A');
  assert.equal(accountA.localStorage.getItem('cloneXit.stats.v1'), null, 'B no debe leer las estadísticas de A');
  accountA.localStorage.setItem('cloneXit.stats.v1', JSON.stringify({ kills: 3 }));

  accountA.localStorage.setItem('deadHorizon.authUser', JSON.stringify({ id: 101, username: 'JugadorA' }));
  assert.deepEqual(JSON.parse(accountA.localStorage.getItem('cloneXit.stats.v1')), { kills: 12 });
  accountA.localStorage.setItem('deadHorizon.authUser', JSON.stringify({ id: 202, username: 'JugadorB' }));
  assert.deepEqual(JSON.parse(accountA.localStorage.getItem('cloneXit.stats.v1')), { kills: 3 });
});
