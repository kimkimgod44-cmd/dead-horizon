const COUNTERS = Object.freeze(['kills', 'days', 'timeSeconds', 'distance']);
const LEGACY_COUNTERS = Object.freeze(['kills', 'days', 'timeTotal', 'distance', 'deaths', 'matches', 'victories']);
const MAX_RUNS = 5000;
const MAX_DEATH_IDS = 1000;

function count(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

function cleanLegacy(input = {}) {
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const out = {};
  for (const key of LEGACY_COUNTERS) out[key] = count(source[key]);
  out.bestKills = count(source.bestKills);
  out.maxDays = count(source.maxDays);
  out.maxTime = count(source.maxTime);
  return out;
}

function cleanRun(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const runId = String(input.runId || '').trim();
  if (!runId || runId.length > 128) return null;
  const deaths = Array.isArray(input.deathIds)
    ? [...new Set(input.deathIds.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 160))].slice(0, MAX_DEATH_IDS)
    : [];
  const run = { runId, deathIds: deaths, completed: input.completed === true, victory: input.victory === true };
  for (const key of COUNTERS) run[key] = count(input[key]);
  run.endedAt = count(input.endedAt);
  return run;
}

export function createMatchLedger(legacyStats = {}) {
  return { version: 1, legacy: cleanLegacy(legacyStats), runs: {} };
}

// Merge is commutative and idempotent for valid run snapshots. Repeated snapshots
// for one run update its high-water counters; distinct run IDs remain independent.
export function mergeMatchLedgers(left, right) {
  const a = left && left.version === 1 && left.runs && typeof left.runs === 'object' ? left : createMatchLedger();
  const b = right && right.version === 1 && right.runs && typeof right.runs === 'object' ? right : createMatchLedger();
  const legacyA = cleanLegacy(a.legacy);
  const legacyB = cleanLegacy(b.legacy);
  const legacy = {};
  for (const key of [...LEGACY_COUNTERS, 'bestKills', 'maxDays', 'maxTime']) {
    legacy[key] = Math.max(legacyA[key], legacyB[key]);
  }

  const runs = {};
  const ids = new Set([...Object.keys(a.runs), ...Object.keys(b.runs)]);
  for (const id of [...ids].slice(0, MAX_RUNS)) {
    const runA = cleanRun(a.runs[id]);
    const runB = cleanRun(b.runs[id]);
    if (!runA && !runB) continue;
    const base = runA || runB;
    const other = runB || runA;
    const merged = { ...base };
    for (const key of COUNTERS) merged[key] = Math.max(base[key], other[key]);
    merged.deathIds = [...new Set([...base.deathIds, ...other.deathIds])].slice(0, MAX_DEATH_IDS);
    merged.completed = base.completed || other.completed;
    merged.victory = base.victory || other.victory;
    merged.endedAt = Math.max(base.endedAt, other.endedAt);
    runs[id] = merged;
  }
  return { version: 1, legacy, runs };
}

export function aggregateMatchLedger(ledger) {
  const safe = mergeMatchLedgers(createMatchLedger(), ledger);
  const stats = { ...safe.legacy };
  for (const key of LEGACY_COUNTERS) stats[key] = count(stats[key]);
  stats.bestKills = count(stats.bestKills);
  stats.maxDays = count(stats.maxDays);
  stats.maxTime = count(stats.maxTime);

  for (const run of Object.values(safe.runs)) {
    stats.kills += run.kills;
    stats.days += run.days;
    stats.timeTotal += run.timeSeconds;
    stats.distance += run.distance;
    stats.deaths += run.deathIds.length;
    if (run.completed) stats.matches += 1;
    if (run.victory) stats.victories += 1;
    stats.bestKills = Math.max(stats.bestKills, run.kills);
    stats.maxDays = Math.max(stats.maxDays, run.days);
    stats.maxTime = Math.max(stats.maxTime, run.timeSeconds);
  }
  return stats;
}
