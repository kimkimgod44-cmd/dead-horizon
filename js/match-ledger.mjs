const COUNTERS = Object.freeze(['kills', 'days', 'timeSeconds', 'distance']);
const LEGACY_COUNTERS = Object.freeze(['kills', 'days', 'timeTotal', 'distance', 'deaths', 'matches', 'victories', 'bestStreak', 'victoryStreak']);
const MAX_RUNS = 5000;
const MAX_DEATH_IDS = 1000;
const MAX_SERIALIZED = 900_000;
const MAX_COUNTER = 1_000_000_000_000;

function serializedBytes(value) {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

function count(value) {
  if (value === undefined) return 0;
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_COUNTER) {
    throw new TypeError('Un contador del registro de partidas no es válido.');
  }
  return value;
}

function timestamp(value) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 0 || n > 8_640_000_000_000_000) {
    throw new RangeError('La fecha del registro no es válida.');
  }
  return n;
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

function cleanRun(input, expectedId) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Cada partida debe ser un objeto válido.');
  }
  const runId = String(input.runId || '').trim();
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(runId) || ['__proto__', 'constructor', 'prototype'].includes(runId) || runId !== expectedId) {
    throw new TypeError('El identificador de partida no es válido.');
  }
  if (input.completed !== undefined && typeof input.completed !== 'boolean') {
    throw new TypeError('El estado de partida no es válido.');
  }
  if (input.victory !== undefined && typeof input.victory !== 'boolean') {
    throw new TypeError('El resultado de victoria no es válido.');
  }
  if (input.deathIds !== undefined && !Array.isArray(input.deathIds)) {
    throw new TypeError('Los identificadores de muerte deben ser una lista.');
  }
  const rawDeaths = input.deathIds || [];
  if (rawDeaths.length > MAX_DEATH_IDS) throw new RangeError('La lista de muertes supera el límite permitido.');
  if (rawDeaths.some((id) => typeof id !== 'string' || !id.length || id.length > 160)) {
    throw new TypeError('Hay un identificador de muerte no válido.');
  }
  const deaths = [...new Set(rawDeaths)].sort();
  if (deaths.length > MAX_DEATH_IDS) {
    throw new RangeError('La partida supera el límite de eventos de muerte.');
  }
  const run = {
    runId,
    deathIds: deaths,
    completed: input.completed === true || input.victory === true,
    victory: input.victory === true
  };
  for (const key of COUNTERS) run[key] = count(input[key]);
  run.endedAt = timestamp(input.endedAt || 0);
  return run;
}

function normalizeLedger(input) {
  if (input == null) return createMatchLedger();
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.version !== 1 ||
      !input.runs || typeof input.runs !== 'object' || Array.isArray(input.runs)) {
    throw new TypeError('El formato del registro de partidas no es compatible.');
  }
  const ids = Object.keys(input.runs);
  if (ids.length > MAX_RUNS) throw new RangeError('El registro supera el máximo de partidas.');
  const runs = {};
  for (const id of ids.sort()) runs[id] = cleanRun(input.runs[id], id);
  const streakUpdatedAt = input.streakUpdatedAt === undefined ? 0 : timestamp(input.streakUpdatedAt);
  const streakEventId = input.streakEventId === undefined ? '' : input.streakEventId;
  if (typeof streakEventId !== 'string' || streakEventId.length > 160) throw new TypeError('El identificador de racha no es válido.');
  const normalized = { version: 1, legacy: cleanLegacy(input.legacy), streakUpdatedAt, streakEventId, runs };
  if (serializedBytes(normalized) > MAX_SERIALIZED) throw new RangeError('El registro supera el tamaño permitido.');
  return normalized;
}

export function createMatchLedger(legacyStats = {}) {
  return { version: 1, legacy: cleanLegacy(legacyStats), streakUpdatedAt: 0, streakEventId: '', runs: {} };
}

// Same-run snapshots are high-water marks; distinct run IDs remain independent.
// Invalid/oversized ledgers are rejected instead of silently dropping progress.
export function mergeMatchLedgers(left, right) {
  const a = normalizeLedger(left);
  const b = normalizeLedger(right);
  const legacy = {};
  for (const key of [...LEGACY_COUNTERS, 'bestKills', 'maxDays', 'maxTime']) {
    if (key !== 'victoryStreak') legacy[key] = Math.max(a.legacy[key], b.legacy[key]);
  }
  const aWinsStreak = a.streakUpdatedAt > b.streakUpdatedAt ||
    (a.streakUpdatedAt === b.streakUpdatedAt && a.streakEventId > b.streakEventId);
  const sameStreakEvent = a.streakUpdatedAt === b.streakUpdatedAt && a.streakEventId === b.streakEventId;
  legacy.victoryStreak = sameStreakEvent
    ? Math.max(a.legacy.victoryStreak, b.legacy.victoryStreak)
    : (aWinsStreak ? a.legacy.victoryStreak : b.legacy.victoryStreak);
  const streakUpdatedAt = Math.max(a.streakUpdatedAt, b.streakUpdatedAt);
  const streakEventId = aWinsStreak || sameStreakEvent ? a.streakEventId : b.streakEventId;

  const runs = {};
  const ids = [...new Set([...Object.keys(a.runs), ...Object.keys(b.runs)])].sort();
  if (ids.length > MAX_RUNS) throw new RangeError('La combinación supera el máximo de partidas.');
  for (const id of ids) {
    const runA = a.runs[id];
    const runB = b.runs[id];
    if (!runA || !runB) {
      runs[id] = runA || runB;
      continue;
    }
    runs[id] = {
      runId: id,
      deathIds: [...new Set([...runA.deathIds, ...runB.deathIds])].sort(),
      completed: runA.completed || runB.completed,
      victory: runA.victory || runB.victory,
      kills: Math.max(runA.kills, runB.kills),
      days: Math.max(runA.days, runB.days),
      timeSeconds: Math.max(runA.timeSeconds, runB.timeSeconds),
      distance: Math.max(runA.distance, runB.distance),
      endedAt: Math.max(runA.endedAt, runB.endedAt)
    };
    if (runs[id].deathIds.length > MAX_DEATH_IDS) {
      throw new RangeError('La combinación supera el máximo de eventos de muerte por partida.');
    }
  }
  const merged = { version: 1, legacy, streakUpdatedAt, streakEventId, runs };
  if (serializedBytes(merged) > MAX_SERIALIZED) throw new RangeError('La combinación supera el tamaño permitido.');
  return merged;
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
