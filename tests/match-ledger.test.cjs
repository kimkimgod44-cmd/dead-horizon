const test = require('node:test');
const assert = require('node:assert/strict');

test('repeated delivery of one run snapshot is idempotent', async () => {
  const { createMatchLedger, mergeMatchLedgers, aggregateMatchLedger } = await import('../js/match-ledger.mjs');
  const snapshot = { version: 1, legacy: {}, runs: { 'run-a': {
    runId: 'run-a', kills: 8, days: 2, timeSeconds: 900, distance: 120,
    deathIds: ['run-a:1'], completed: true, victory: true, endedAt: 100
  } } };
  const once = mergeMatchLedgers(createMatchLedger(), snapshot);
  const twice = mergeMatchLedgers(once, snapshot);
  assert.deepEqual(aggregateMatchLedger(twice), {
    kills: 8, days: 2, timeTotal: 900, distance: 120, deaths: 1,
    matches: 1, victories: 1, bestStreak: 0, victoryStreak: 0, bestKills: 8, maxDays: 2, maxTime: 900
  });
});

test('independent offline runs from two devices are added, not maxed', async () => {
  const { createMatchLedger, mergeMatchLedgers, aggregateMatchLedger } = await import('../js/match-ledger.mjs');
  const a = { version: 1, legacy: {}, runs: { A: { runId: 'A', kills: 10, days: 1, timeSeconds: 300, distance: 40, deathIds: [], completed: true } } };
  const b = { version: 1, legacy: {}, runs: { B: { runId: 'B', kills: 5, days: 2, timeSeconds: 500, distance: 70, deathIds: ['B:1'], completed: true } } };
  const merged = mergeMatchLedgers(mergeMatchLedgers(createMatchLedger(), a), b);
  assert.equal(aggregateMatchLedger(merged).kills, 15);
  assert.equal(aggregateMatchLedger(merged).matches, 2);
  assert.equal(aggregateMatchLedger(merged).deaths, 1);
});

test('same run snapshots use high-water marks and union unique death IDs', async () => {
  const { mergeMatchLedgers, aggregateMatchLedger } = await import('../js/match-ledger.mjs');
  const a = { version: 1, legacy: {}, runs: { A: { runId: 'A', kills: 4, days: 1, timeSeconds: 100, distance: 10, deathIds: ['A:1'], completed: false } } };
  const b = { version: 1, legacy: {}, runs: { A: { runId: 'A', kills: 7, days: 2, timeSeconds: 150, distance: 25, deathIds: ['A:1', 'A:2'], completed: true } } };
  const merged = mergeMatchLedgers(a, b);
  assert.equal(aggregateMatchLedger(merged).kills, 7);
  assert.equal(aggregateMatchLedger(merged).deaths, 2);
  assert.equal(aggregateMatchLedger(merged).matches, 1);
});

test('a newer streak event can reset the current victory streak', async () => {
  const { mergeMatchLedgers } = await import('../js/match-ledger.mjs');
  const older = { version: 1, legacy: { victoryStreak: 4 }, streakUpdatedAt: 100, streakEventId: 'run-a:victory', runs: {} };
  const newer = { version: 1, legacy: { victoryStreak: 0 }, streakUpdatedAt: 200, streakEventId: 'run-b:death', runs: {} };
  const merged = mergeMatchLedgers(older, newer);
  assert.equal(merged.legacy.victoryStreak, 0);
  assert.equal(merged.streakEventId, 'run-b:death');
});

test('resuming a saved match records only post-resume progress', async () => {
  const { mergeMatchLedgers, aggregateMatchLedger } = await import('../js/match-ledger.mjs');
  const beforeResume = {
    version: 1, legacy: {}, runs: {
      'segment-a': { runId: 'segment-a', kills: 10, days: 1, timeSeconds: 120, distance: 30, deathIds: ['segment-a:d1'], completed: false }
    }
  };
  // The resumed segment starts with zero ledger deltas even though the game counters
  // already contain the previous segment's totals.
  const afterResume = {
    version: 1, legacy: {}, runs: {
      'segment-b': { runId: 'segment-b', kills: 2, days: 1, timeSeconds: 60, distance: 10, deathIds: ['segment-b:d2'], completed: true, victory: true }
    }
  };
  const stats = aggregateMatchLedger(mergeMatchLedgers(beforeResume, afterResume));
  assert.equal(stats.kills, 12);
  assert.equal(stats.days, 2);
  assert.equal(stats.timeTotal, 180);
  assert.equal(stats.distance, 40);
  assert.equal(stats.deaths, 2);
  assert.equal(stats.matches, 1);
  assert.equal(stats.victories, 1);
});

test('accepts current Unix-millisecond timestamps for victory and streak events', async () => {
  const { mergeMatchLedgers } = await import('../js/match-ledger.mjs');
  const timestamp = 1_800_000_000_000;
  const ledger = {
    version: 1, legacy: { victoryStreak: 3 },
    streakUpdatedAt: timestamp, streakEventId: 'run-A:victory',
    runs: { A: { runId: 'A', completed: true, victory: true, endedAt: timestamp } }
  };
  const merged = mergeMatchLedgers({ version: 1, legacy: {}, runs: {} }, ledger);
  assert.equal(merged.streakUpdatedAt, timestamp);
  assert.equal(merged.runs.A.endedAt, timestamp);
});

test('rejects unsafe or out-of-range client timestamps', async () => {
  const { mergeMatchLedgers } = await import('../js/match-ledger.mjs');
  assert.throws(() => mergeMatchLedgers(
    { version: 1, legacy: {}, runs: {} },
    { version: 1, legacy: {}, streakUpdatedAt: Number.MAX_SAFE_INTEGER + 1, streakEventId: 'bad', runs: {} }
  ));
  assert.throws(() => mergeMatchLedgers(
    { version: 1, legacy: {}, runs: {} },
    { version: 1, legacy: {}, runs: { A: { runId: 'A', endedAt: 8_640_000_000_000_001 } } }
  ));
});

test('enforces the server-compatible UTF-8 serialized size limit', async () => {
  const { mergeMatchLedgers } = await import('../js/match-ledger.mjs');
  const runs = {};
  for (let r = 0; r < 4; r++) {
    const runId = `utf8-${r}`;
    const deathIds = Array.from({ length: 1000 }, (_, i) => `☃${r}-${i}-${'🧟'.repeat(70)}`);
    runs[runId] = { runId, deathIds };
  }
  assert.throws(() => mergeMatchLedgers(
    { version: 1, legacy: {}, runs: {} },
    { version: 1, legacy: {}, runs }
  ), /tamaño permitido|tamaño/);
});

test('legacy totals are preserved as a baseline', async () => {
  const { createMatchLedger, aggregateMatchLedger } = await import('../js/match-ledger.mjs');
  const ledger = createMatchLedger({ kills: 20, matches: 3, deaths: 4, timeTotal: 600 });
  assert.equal(aggregateMatchLedger(ledger).kills, 20);
  assert.equal(aggregateMatchLedger(ledger).matches, 3);
  assert.equal(aggregateMatchLedger(ledger).deaths, 4);
  assert.equal(aggregateMatchLedger(ledger).timeTotal, 600);
});

test('merge is commutative and associative for independent snapshots', async () => {
  const { mergeMatchLedgers } = await import('../js/match-ledger.mjs');
  const a = { version: 1, legacy: { kills: 10 }, runs: { A: { runId: 'A', kills: 3, deathIds: ['A:2'] } } };
  const b = { version: 1, legacy: { kills: 8 }, runs: { B: { runId: 'B', kills: 4, deathIds: ['B:1'] } } };
  const c = { version: 1, legacy: { kills: 9 }, runs: { C: { runId: 'C', kills: 5, deathIds: [] } } };
  assert.deepEqual(mergeMatchLedgers(a, b), mergeMatchLedgers(b, a));
  assert.deepEqual(mergeMatchLedgers(mergeMatchLedgers(a, b), c), mergeMatchLedgers(a, mergeMatchLedgers(b, c)));
});

test('invalid run identifiers, mismatched keys, and malformed runs are rejected', async () => {
  const { aggregateMatchLedger } = await import('../js/match-ledger.mjs');
  const ledger = { version: 1, legacy: {}, runs: { bad: { runId: '', kills: 999 }, mismatched: { runId: 'different', kills: 999 }, good: null } };
  assert.throws(() => aggregateMatchLedger(ledger), /identificador|objeto válido/i);
});

test('prototype-sensitive run keys are rejected', async () => {
  const { aggregateMatchLedger } = await import('../js/match-ledger.mjs');
  const ledger = JSON.parse('{"version":1,"legacy":{},"runs":{"__proto__":{"runId":"__proto__"}}}');
  assert.throws(() => aggregateMatchLedger(ledger));
});

test('oversized death event lists are rejected before deduplication', async () => {
  const { aggregateMatchLedger } = await import('../js/match-ledger.mjs');
  const repeated = Array.from({ length: 1001 }, () => 'same-death');
  assert.throws(() => aggregateMatchLedger({ version: 1, legacy: {}, runs: { A: { runId: 'A', deathIds: repeated } } }), /límite/i);
});

test('oversized ledgers are rejected instead of silently dropping runs', async () => {
  const { mergeMatchLedgers, createMatchLedger } = await import('../js/match-ledger.mjs');
  const runs = {};
  for (let i = 0; i < 5001; i++) {
    const id = 'r' + i;
    runs[id] = { runId: id, kills: 1, deathIds: [] };
  }
  assert.throws(() => mergeMatchLedgers(createMatchLedger(), { version: 1, legacy: {}, runs }), /máximo/i);
});


test('legacy recovery is denied when another account owns the device data', async () => {
  const { canAdoptLegacy, collectLegacyCopies } = await import('../js/legacy-adoption-guard.mjs');
  assert.equal(canAdoptLegacy('uYumiTikt', 'uKary305', true), false);
  const allowed = canAdoptLegacy('uYumiTikt', 'uKary305', true);
  const copies = allowed ? collectLegacyCopies(
    ['stats', 'inventory'],
    (key) => key === 'stats' ? 'YUMI_PROGRESS' : 'YUMI_ITEMS',
    () => null,
    'uKary305'
  ) : [];
  assert.deepEqual(copies, []);
});

test('legacy recovery requires matching identity when no owner is recorded', async () => {
  const { canAdoptLegacy } = await import('../js/legacy-adoption-guard.mjs');
  assert.equal(canAdoptLegacy('', 'uYumiTikt', false), false);
  assert.equal(canAdoptLegacy(null, 'uYumiTikt', true), true);
});

test('legacy recovery copies only missing account keys and never overwrites scoped progress', async () => {
  const { canAdoptLegacy, collectLegacyCopies } = await import('../js/legacy-adoption-guard.mjs');
  const legacy = new Map([['stats', 'OLD_STATS'], ['inventory', 'OLD_ITEMS']]);
  const scoped = new Map([['stats@uYumiTikt', 'CURRENT_STATS']]);
  assert.equal(canAdoptLegacy('uYumiTikt', 'uYumiTikt', true), true);
  const copies = collectLegacyCopies(
    ['stats', 'inventory'],
    (key) => legacy.has(key) ? legacy.get(key) : null,
    (key) => scoped.has(key) ? scoped.get(key) : null,
    'uYumiTikt'
  );
  assert.deepEqual(copies, [{ key: 'inventory', destination: 'inventory@uYumiTikt', value: 'OLD_ITEMS' }]);
});


test('client rejects counters above the server limit instead of silently accepting them', async () => {
  const { mergeMatchLedgers, createMatchLedger } = await import('../js/match-ledger.mjs');
  assert.throws(() => mergeMatchLedgers(createMatchLedger(), {
    version: 1, legacy: {}, runs: {
      A: { runId: 'A', kills: 1_000_000_000_001, deathIds: [] }
    }
  }), /contador/i);
  assert.throws(() => mergeMatchLedgers(createMatchLedger(), {
    version: 1, legacy: { kills: 1_000_000_000_001 }, runs: {}
  }), /contador/i);
});

test('client rejects string and fractional counters just like the server', async () => {
  const { mergeMatchLedgers, createMatchLedger } = await import('../js/match-ledger.mjs');
  assert.throws(() => mergeMatchLedgers(createMatchLedger(), {
    version: 1, legacy: {}, runs: { A: { runId: 'A', kills: '12', deathIds: [] } }
  }), /contador/i);
  assert.throws(() => mergeMatchLedgers(createMatchLedger(), {
    version: 1, legacy: { kills: 1.5 }, runs: {}
  }), /contador/i);
});

test('client rejects non-boolean match flags just like the server', async () => {
  const { mergeMatchLedgers, createMatchLedger } = await import('../js/match-ledger.mjs');
  for (const field of ['completed', 'victory']) {
    for (const invalid of ['true', 1, null]) {
      assert.throws(() => mergeMatchLedgers(createMatchLedger(), {
        version: 1, legacy: {}, runs: { A: { runId: 'A', deathIds: [], [field]: invalid } }
      }), /partida|victoria/i);
    }
  }
  assert.doesNotThrow(() => mergeMatchLedgers(createMatchLedger(), {
    version: 1, legacy: {}, runs: { A: { runId: 'A', deathIds: [], completed: true, victory: false } }
  }));
});
