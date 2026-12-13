import { Pool } from 'pg';
import { assertDatabaseConfiguration, env, loadDatabaseCa } from '../config/env.js';

assertDatabaseConfiguration();

const databaseCa = loadDatabaseCa();

function connectionStringWithExplicitCa(connectionString: string): string {
  const queryStart = connectionString.indexOf('?');
  if (queryStart < 0) return connectionString;

  const base = connectionString.slice(0, queryStart);
  const parameters = connectionString.slice(queryStart + 1).split('&').filter((parameter) => {
    const name = parameter.split('=', 1)[0] ?? '';
    return decodeURIComponent(name.replace(/\+/g, ' ')).toLowerCase() !== 'sslmode';
  });
  return parameters.length ? `${base}?${parameters.join('&')}` : base;
}

export const pool = new Pool({
  // pg-connection-string lets `sslmode` replace the explicit SSL options. Remove
  // it when a CA file is supplied so the certificate is checked against that CA.
  connectionString: databaseCa ? connectionStringWithExplicitCa(env.DATABASE_URL!) : env.DATABASE_URL,
  ssl: databaseCa ? { ca: databaseCa, rejectUnauthorized: true } : undefined,
  max: 4,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 8_000,
  application_name: 'numcrunch-api',
});

pool.on('error', (error) => {
  // Deliberately omit connection details from logs.
  console.error('Unexpected idle PostgreSQL client error:', error.message);
});
