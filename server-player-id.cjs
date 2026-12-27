'use strict';

async function createNextPlayerId(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('Se requiere una conexión PostgreSQL válida.');
  const result = await pool.query("SELECT nextval('player_id_seq') AS n");
  const n = Number(result.rows?.[0]?.n);
  if (!Number.isSafeInteger(n) || n < 4 || n > 9999) {
    throw new Error('Se agotó el rango de ID públicos.');
  }
  return `CX-0000-${String(n).padStart(4, '0')}`;
}

module.exports = { createNextPlayerId };
