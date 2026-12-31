import { canAdoptLegacy, collectLegacyCopies } from './legacy-adoption-guard.mjs';

// CLONE XIT - Datos separados por cuenta: cada cuenta guarda su propio perfil, ID, amigos, progreso e inventario.
// Debe ser el PRIMER módulo que se carga: reemplaza las lecturas/escrituras de localStorage antes de que nadie las use.
const orig = {
  get: Storage.prototype.getItem,
  set: Storage.prototype.setItem,
  del: Storage.prototype.removeItem
};
const raw = (k) => { try { return orig.get.call(localStorage, k); } catch (e) { return null; } };
const put = (k, v) => { try { orig.set.call(localStorage, k, v); } catch (e) { /* sin almacenamiento */ } };

// Claves que pertenecen a la cuenta (todo lo demás son ajustes del dispositivo y se comparte)
const PER_ACCOUNT = new Set([
  'cloneXit.savedRoomAt.v1', 'cloneXit.savedRoomFrozen.v1', 'cloneXit.savedRoomRemain.v1', 'cloneXit.savedRoom.v1', 'cloneXit.map.v1', 'cloneXit.eco.v1', 'cloneXit.identity.v1', 'cloneXit.autoAccept.v1', 'cloneXit.stats.v1', 'cloneXit.matchLedger.v1', 'cloneXit.statsUpdatedAt.v1', 'cloneXit.weaponsSeen.v1', 'cloneXit.armory.v1', 'cloneXit.loadout.v1', 'cloneXit.weaponLevels.v1', 'cloneXit.friends.v1', 'cloneXit.leaderboard.v2', 'cloneXit.globalLeaderboardPending.v1',
  'cloneXit.streaks.v1', 'cloneXit.achievements.v1', 'cloneXit.achv95.v1', 'deadHorizon.stash.v1', 'cloneXit.bosses.v1', 'cloneXit.nvUnlocked.v1', 'cloneXit.suppressor.v1', 'cloneXit.suppressorOn.v1', 'cloneXit.peerAchievements.v1', 'cloneXit.profileExtra.v1', 'cloneXit.squadLeader.v1', 'cloneXit.clanChat.v1', 'cloneXit.myClan.v1', 'cloneXit.coins.v1', 'cloneXit.rewardWallet.v1', 'cloneXit.unlockedBanners.v1', 'cloneXit.lastRankSeen', 'cloneXit.clans.v1', 'cloneXit.myClan.v1', 'cloneXit.dailyCoinsClaim.v1', 'cloneXit.squadRewardWeek.v1', 'cloneXit.stash.v1',
  'cloneXit.duoProgress.v1', 'dh.shopOwned', 'dh.statLevels', 'cloneXit.avatar.v1', 'cloneXit.bonusXp', 'cloneXit.daily.v1', 'cloneXit.weekXpCap.v1', 'cloneXit.achTrack.v1', 'cloneXit.skills.v1',
  'cloneXit.status.v1', 'cloneXit.profession.v1', 'cloneXit.power.v1', 'cloneXit.loot.v1',
  'deadHorizon.cloudPending', 'deadHorizon.lastSyncAt', 'deadHorizon.userProfile.v1', 'deadHorizon.inventory.v2',
  'deadHorizon.loot.v1', 'deadHorizon.equipment.v1', 'deadHorizon.weaponmods.v1', 'deadHorizon.saves.fallback.v1',
  'dead-horizon-save', 'cloneXit.matchLog.v1', 'cloneXit.matchLog.v1.at', 'cloneXit.rankPts.v1'
]);
const OWNER_KEY = 'cloneXit.scopeOwner';

function currentUser() {
  // Un perfil almacenado sin credencial no representa una sesión autenticada.
  const token = raw('deadHorizon.authToken');
  if (!token || token === 'test-local') return null;
  try { return JSON.parse(raw('deadHorizon.authUser')) || null; } catch (e) { return null; }
}
export function scopeOf(user) {
  if (!user) return '';
  const id = user.id != null ? user.id : user.username;
  return id != null ? 'u' + String(id).toLowerCase() : '';
}

function legacyIdentity() {
  try { return JSON.parse(raw('cloneXit.identity.v1')) || null; } catch (e) { return null; }
}

// ¿Esta cuenta es la dueña de los datos antiguos (sin separar) de este dispositivo?
function shouldAdopt(user, scope) {
  const owner = raw(OWNER_KEY);
  if (owner) return owner === scope;
  let fresh = '';
  try { fresh = sessionStorage.getItem('cx.freshScope') || ''; } catch (e) { /* sin sesión */ }
  if (fresh === scope) return false;                 // cuenta recién creada: empieza limpia
  const old = legacyIdentity();
  if (!old) return false;                           // sin identidad verificable, no heredar datos antiguos
  const fold = (s) => String(s).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1');
  const same = (a, b) => a && b && fold(a) === fold(b);
  return same(old.id, user.playerId) || same(old.nick, user.username) || same(old.name, user.handle) || same(old.nick, user.handle);
}

let scope = '';
let adopted = false;
function resolve() {
  const user = currentUser();
  const nextScope = scopeOf(user);
  if (nextScope !== scope) adopted = false;
  scope = nextScope;
  if (!scope) return;
  if (shouldAdopt(user, scope)) {
    adopted = true;
    if (!raw(OWNER_KEY)) put(OWNER_KEY, scope);
  }
}
resolve();

// La sesión puede cambiar en otra pestaña sin recargar esta. Recalcular el
// propietario antes de cada acceso evita mezclar el token nuevo con datos viejos.
const scoped = (key) => {
  resolve();
  // Las claves antiguas sin sufijo se reservan para que su dueño pueda
  // recuperarlas; una sesión invitada nunca debe leerlas ni sobrescribirlas.
  return PER_ACCOUNT.has(key) ? key + '@' + (scope || 'guest') : key;
};

Storage.prototype.getItem = function (key) {
  if (this !== localStorage) return orig.get.call(this, key);
  const k = scoped(key);
  const v = orig.get.call(this, k);
  if (v === null && k !== key && adopted) {          // migración: copia el dato antiguo a la cuenta dueña
    const old = orig.get.call(this, key);
    if (old !== null) { orig.set.call(this, k, old); return old; }
  }
  return v;
};
Storage.prototype.setItem = function (key, value) {
  if (this !== localStorage) return orig.set.call(this, key, value);
  return orig.set.call(this, scoped(key), value);
};
Storage.prototype.removeItem = function (key) {
  if (this !== localStorage) return orig.del.call(this, key);
  return orig.del.call(this, scoped(key));
};

// Por si la cuenta no heredó sus datos: copia los datos antiguos del dispositivo a la cuenta actual
export function adoptLegacy() {
  resolve();
  if (!scope) return false;
  const owner = raw(OWNER_KEY);
  // Nunca permitir que una cuenta copie datos que ya pertenecen a otra.
  if (!canAdoptLegacy(owner, scope, shouldAdopt(currentUser(), scope))) return false;

  const copies = collectLegacyCopies(
    PER_ACCOUNT,
    (key) => orig.get.call(localStorage, key),
    (key) => orig.get.call(localStorage, key),
    scope
  );
  for (const copy of copies) orig.set.call(localStorage, copy.destination, copy.value);
  if (copies.length > 0 && !owner) put(OWNER_KEY, scope);
  return copies.length > 0;
}
window.__cxAdoptLegacy = adoptLegacy;
export const accountScope = () => { resolve(); return scope; };
export const ownsLegacyData = () => { resolve(); return !!(scope && adopted && raw(OWNER_KEY) === scope); };

window.addEventListener?.('storage', (event) => {
  if (!event || event.key === 'deadHorizon.authUser' || event.key === null) resolve();
});

document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('#btn-adopt-legacy');
  if (!b) return;
  if (!window.confirm('Esto recuperará únicamente datos antiguos cuya identidad coincida con esta cuenta. No sobrescribirá datos existentes ni copiará datos de otra cuenta. ¿Continuar?')) return;
  if (adoptLegacy()) { alert('Datos copiados. El juego se reiniciará.'); location.reload(); }
  else alert('No había datos antiguos que copiar.');
});
