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
  '\nglobalThis.__accountScopeTest = { accountScope, adoptLegacy };';

// Un dispositivo real tiene un solo localStorage y una sola sesión activa.
// Cambiar de cuenta modifica deadHorizon.authUser en ese mismo almacenamiento.
function bootDevice(shared, initialUser) {
  if (initialUser) { shared.set('deadHorizon.authToken', 'test-token'); shared.set('deadHorizon.authUser', JSON.stringify(initialUser)); }
  class Storage {
    getItem(key) { return shared.has(key) ? shared.get(key) : null; }
    setItem(key, value) { shared.set(key, String(value)); }
    removeItem(key) { shared.delete(key); }
  }
  const localStorage = new Storage();
  const context = {
    Storage, localStorage, sessionStorage: new Storage(),
    document: { addEventListener() {} },
    window: { confirm() { return false; }, addEventListener() {} },
    location: { reload() {} }, console, JSON, Set, String
  };
  vm.runInNewContext(source, context, { filename: 'account-scope.js' });
  return {
    localStorage,
    scope: context.__accountScopeTest.accountScope,
    adoptLegacy: context.__accountScopeTest.adoptLegacy,
    login(user) { shared.set('deadHorizon.authToken', 'test-token'); shared.set('deadHorizon.authUser', JSON.stringify(user)); },
    logout() { shared.delete('deadHorizon.authToken'); shared.delete('deadHorizon.authUser'); }
  };
}

const A = { id: 101, username: 'JugadorA' };
const B = { id: 202, username: 'JugadorB' };

test('separa estadísticas y datos al cambiar de cuenta en el mismo dispositivo', () => {
  const device = bootDevice(new Map(), A);
  assert.equal(device.scope(), 'u101');
  device.localStorage.setItem('cloneXit.stats.v1', JSON.stringify({ kills: 12 }));

  device.logout();
  device.login(B);
  assert.equal(device.scope(), 'u202');
  assert.equal(device.localStorage.getItem('cloneXit.stats.v1'), null);
  device.localStorage.setItem('cloneXit.stats.v1', JSON.stringify({ kills: 3 }));

  device.logout();
  device.login(A);
  assert.deepEqual(JSON.parse(device.localStorage.getItem('cloneXit.stats.v1')), { kills: 12 });
  device.logout();
  device.login(B);
  assert.deepEqual(JSON.parse(device.localStorage.getItem('cloneXit.stats.v1')), { kills: 3 });
});

test('una cuenta nueva no hereda las partidas locales de la cuenta propietaria', () => {
  const device = bootDevice(new Map(), A);
  device.localStorage.setItem('deadHorizon.inventory.v2', JSON.stringify(['objeto-a']));
  device.logout();
  device.login(B);
  assert.equal(device.localStorage.getItem('deadHorizon.inventory.v2'), null);
});

test('separa progreso de logros y límite semanal de XP entre cuentas', () => {
  const device = bootDevice(new Map(), A);
  device.localStorage.setItem('cloneXit.achTrack.v1', JSON.stringify({ shots: 50 }));
  device.localStorage.setItem('cloneXit.weekXpCap.v1', JSON.stringify({ week: '2026-W52', earned: 1200 }));
  device.logout(); device.login(B);
  assert.equal(device.localStorage.getItem('cloneXit.achTrack.v1'), null);
  assert.equal(device.localStorage.getItem('cloneXit.weekXpCap.v1'), null);
  device.localStorage.setItem('cloneXit.achTrack.v1', JSON.stringify({ shots: 3 }));
  device.localStorage.setItem('cloneXit.weekXpCap.v1', JSON.stringify({ week: '2026-W52', earned: 100 }));
  device.logout(); device.login(A);
  assert.deepEqual(JSON.parse(device.localStorage.getItem('cloneXit.achTrack.v1')), { shots: 50 });
  assert.deepEqual(JSON.parse(device.localStorage.getItem('cloneXit.weekXpCap.v1')), { week: '2026-W52', earned: 1200 });
});

test('separa la preferencia de autoaceptar solicitudes entre cuentas', () => {
  const device = bootDevice(new Map(), A);
  device.localStorage.setItem('cloneXit.autoAccept.v1', '1');
  device.logout(); device.login(B);
  assert.equal(device.localStorage.getItem('cloneXit.autoAccept.v1'), null);
  device.localStorage.setItem('cloneXit.autoAccept.v1', '0');
  device.logout(); device.login(A);
  assert.equal(device.localStorage.getItem('cloneXit.autoAccept.v1'), '1');
  device.logout(); device.login(B);
  assert.equal(device.localStorage.getItem('cloneXit.autoAccept.v1'), '0');
});

test('una cuenta distinta no puede adoptar datos cuyo propietario ya está registrado', () => {
  const shared = new Map([
    ['cloneXit.scopeOwner', 'u101'],
    ['cloneXit.stats.v1', JSON.stringify({ kills: 99 })]
  ]);
  const device = bootDevice(shared, B);
  assert.equal(device.adoptLegacy(), false);
  assert.equal(shared.has('cloneXit.stats.v1@u202'), false);
  assert.equal(shared.get('cloneXit.scopeOwner'), 'u101');
});

test('la recuperación de la misma cuenta no sobrescribe su progreso separado', () => {
  const shared = new Map([
    ['cloneXit.scopeOwner', 'u101'],
    ['cloneXit.stats.v1', JSON.stringify({ kills: 99 })],
    ['cloneXit.stats.v1@u101', JSON.stringify({ kills: 120 })]
  ]);
  const device = bootDevice(shared, A);
  assert.equal(device.adoptLegacy(), false);
  assert.deepEqual(JSON.parse(shared.get('cloneXit.stats.v1@u101')), { kills: 120 });
});

test('separa economía, mapa y sala guardada entre cuentas', () => {
  const device = bootDevice(new Map(), A);
  const keys = ['cloneXit.savedRoomAt.v1', 'cloneXit.savedRoomFrozen.v1',
    'cloneXit.savedRoomRemain.v1', 'cloneXit.savedRoom.v1',
    'cloneXit.map.v1', 'cloneXit.eco.v1'];
  for (const key of keys) device.localStorage.setItem(key, 'A:' + key);
  device.logout(); device.login(B);
  for (const key of keys) {
    assert.equal(device.localStorage.getItem(key), null, key + ' no debe heredarse');
    device.localStorage.setItem(key, 'B:' + key);
  }
  device.logout(); device.login(A);
  for (const key of keys) assert.equal(device.localStorage.getItem(key), 'A:' + key);
  device.logout(); device.login(B);
  for (const key of keys) assert.equal(device.localStorage.getItem(key), 'B:' + key);
});

test('separa amigos, avatar, misiones y maestría de armas entre cuentas', () => {
  const device = bootDevice(new Map(), A);
  const keys = ['cloneXit.friends.v1', 'cloneXit.avatar.v1',
    'cloneXit.daily.v1', 'cloneXit.weaponLevels.v1'];
  for (const key of keys) device.localStorage.setItem(key, 'A:' + key);
  device.logout(); device.login(B);
  for (const key of keys) {
    assert.equal(device.localStorage.getItem(key), null, key + ' no debe filtrarse');
    device.localStorage.setItem(key, 'B:' + key);
  }
  device.logout(); device.login(A);
  for (const key of keys) assert.equal(device.localStorage.getItem(key), 'A:' + key);
  device.logout(); device.login(B);
  for (const key of keys) assert.equal(device.localStorage.getItem(key), 'B:' + key);
});

test('separa registro de partidas, fecha de sincronización y ranking local', () => {
  const device = bootDevice(new Map(), A);
  const keys = ['cloneXit.matchLedger.v1', 'cloneXit.statsUpdatedAt.v1', 'cloneXit.leaderboard.v2'];
  for (const key of keys) device.localStorage.setItem(key, 'A:' + key);
  device.logout(); device.login(B);
  for (const key of keys) {
    assert.equal(device.localStorage.getItem(key), null, key + ' no debe filtrarse');
    device.localStorage.setItem(key, 'B:' + key);
  }
  device.logout(); device.login(A);
  for (const key of keys) assert.equal(device.localStorage.getItem(key), 'A:' + key);
  device.logout(); device.login(B);
  for (const key of keys) assert.equal(device.localStorage.getItem(key), 'B:' + key);
});

test('separa el clan seleccionado entre cuentas', () => {
  const device = bootDevice(new Map(), A);
  device.localStorage.setItem('cloneXit.myClan.v1', 'clan-alpha');
  device.logout(); device.login(B);
  assert.equal(device.localStorage.getItem('cloneXit.myClan.v1'), null);
  device.localStorage.setItem('cloneXit.myClan.v1', 'clan-beta');
  device.logout(); device.login(A);
  assert.equal(device.localStorage.getItem('cloneXit.myClan.v1'), 'clan-alpha');
  device.logout(); device.login(B);
  assert.equal(device.localStorage.getItem('cloneXit.myClan.v1'), 'clan-beta');
});

test('actualiza el aislamiento si cambia la cuenta sin recargar la página', () => {
  const device = bootDevice(new Map(), A);
  device.localStorage.setItem('cloneXit.stats.v1', JSON.stringify({ kills: 12 }));
  device.login(B);
  assert.equal(device.scope(), 'u202');
  assert.equal(device.localStorage.getItem('cloneXit.stats.v1'), null);
  device.localStorage.setItem('cloneXit.stats.v1', JSON.stringify({ kills: 3 }));
  device.login(A);
  assert.equal(device.scope(), 'u101');
  assert.deepEqual(JSON.parse(device.localStorage.getItem('cloneXit.stats.v1')), { kills: 12 });
  device.login(B);
  assert.deepEqual(JSON.parse(device.localStorage.getItem('cloneXit.stats.v1')), { kills: 3 });
});

test('separa la lista de clanes y el historial del chat de clan entre cuentas', () => {
  const device = bootDevice(new Map(), A);
  const keys = ['cloneXit.clans.v1', 'cloneXit.clanChat.v1'];
  for (const key of keys) device.localStorage.setItem(key, 'A:' + key);
  device.logout(); device.login(B);
  for (const key of keys) {
    assert.equal(device.localStorage.getItem(key), null, key + ' no debe filtrarse');
    device.localStorage.setItem(key, 'B:' + key);
  }
  device.logout(); device.login(A);
  for (const key of keys) assert.equal(device.localStorage.getItem(key), 'A:' + key);
  device.logout(); device.login(B);
  for (const key of keys) assert.equal(device.localStorage.getItem(key), 'B:' + key);
});

test('guest scope cannot read legacy unowned account data or leak into a real account', () => {
  const shared = new Map([
    ['cloneXit.stats.v1', JSON.stringify({ kills: 77 })],
    ['cloneXit.identity.v1', JSON.stringify({ id: 'CX-AAAA-BBBB', nick: 'JugadorA', name: 'JugadorA' })]
  ]);
  const device = bootDevice(shared);
  assert.equal(device.localStorage.getItem('cloneXit.stats.v1'), null);
  device.localStorage.setItem('cloneXit.stats.v1', JSON.stringify({ kills: 2 }));
  assert.deepEqual(JSON.parse(shared.get('cloneXit.stats.v1@guest')), { kills: 2 });

  device.login({ id: 101, username: 'JugadorA', playerId: 'CX-AAAA-BBBB', handle: 'JugadorA' });
  assert.equal(device.scope(), 'u101');
  assert.deepEqual(JSON.parse(device.localStorage.getItem('cloneXit.stats.v1')), { kills: 77 });
  device.localStorage.setItem('cloneXit.stats.v1', JSON.stringify({ kills: 90 }));
  device.logout();
  assert.deepEqual(JSON.parse(device.localStorage.getItem('cloneXit.stats.v1')), { kills: 2 });
});


test('a cached profile without a token is treated as a guest session', () => {
  const shared = new Map([['deadHorizon.authUser', JSON.stringify(A)]]);
  const device = bootDevice(shared);
  assert.equal(device.scope(), '');
  device.localStorage.setItem('cloneXit.stats.v1', JSON.stringify({ kills: 1 }));
  assert.deepEqual(JSON.parse(shared.get('cloneXit.stats.v1@guest')), { kills: 1 });
});
