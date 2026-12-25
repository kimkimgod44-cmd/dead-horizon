// Construye la configuración de PostgreSQL sin desactivar la validación TLS.
function createDatabaseConfig(connectionString, schema = 'dead_horizon_app') {
  if (typeof schema !== 'string' || !/^[a-z_][a-z0-9_]*$/.test(schema)) {
    throw new TypeError('Invalid PostgreSQL schema name');
  }
  return {
    connectionString,
    ssl: connectionString ? { rejectUnauthorized: true } : false,
    options: `-c search_path=${schema},public`
  };
}

module.exports = { createDatabaseConfig };
