import { Pool } from 'pg';
import { assertDatabaseConfiguration, env, loadDatabaseCa } from '../config/env.js';

assertDatabaseConfiguration();

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: loadDatabaseCa() ? { ca: loadDatabaseCa(), rejectUnauthorized: true } : undefined,
  max: 4,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 8_000,
  application_name: 'numcrunch-api',
});

pool.on('error', (error) => {
  // Deliberately omit connection details from logs.
  console.error('Unexpected idle PostgreSQL client error:', error.message);
});
