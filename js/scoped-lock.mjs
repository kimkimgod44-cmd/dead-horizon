export function createScopedLock() {
  const active = new Set();
  return {
    acquire(scope) {
      if (!scope || active.has(scope)) return false;
      active.add(scope);
      return true;
    },
    release(scope) {
      return active.delete(scope);
    },
    isLocked(scope) {
      return active.has(scope);
    }
  };
}
