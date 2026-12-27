export function createCheckpointGate({ now = () => Date.now(), minIntervalMs = 1500 } = {}) {
  let pending = null;
  let lastStartedAt = -Infinity;
  return {
    run(task) {
      if (pending) return pending;
      const current = now();
      if (current - lastStartedAt < minIntervalMs) return Promise.resolve(false);
      lastStartedAt = current;
      pending = Promise.resolve().then(task).finally(() => { pending = null; });
      return pending;
    }
  };
}
