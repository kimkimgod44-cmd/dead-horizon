// Pure guards for safely recovering legacy local data.
export function canAdoptLegacy(owner, scope, identityMatches) {
  if (!scope) return false;
  if (owner) return owner === scope;
  return identityMatches === true;
}

export function collectLegacyCopies(keys, getLegacy, getScoped, scope) {
  if (!scope) return [];
  const copies = [];
  for (const key of keys) {
    const value = getLegacy(key);
    if (value !== null && getScoped(key + '@' + scope) === null) {
      copies.push({ key, destination: key + '@' + scope, value });
    }
  }
  return copies;
}
