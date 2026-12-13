import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { readFileSync } from 'node:fs';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required. Copy .env.example to .env and configure a database.');
if (process.env.NODE_ENV === 'production' && !process.env.PG_SSL_CA) throw new Error('PG_SSL_CA is required in production.');

const caFile = process.env.PG_SSL_CA_FILE;
const ca = process.env.PG_SSL_CA || (caFile ? readFileSync(caFile, 'utf8') : undefined);
if (!ca) throw new Error('PG_SSL_CA or PG_SSL_CA_FILE is required for verified PostgreSQL TLS.');

function connectionStringWithExplicitCa(connectionString) {
  const queryStart = connectionString.indexOf('?');
  if (queryStart < 0) return connectionString;
  const base = connectionString.slice(0, queryStart);
  const parameters = connectionString.slice(queryStart + 1).split('&').filter((parameter) => {
    const name = parameter.split('=', 1)[0] ?? '';
    return decodeURIComponent(name.replace(/\+/g, ' ')).toLowerCase() !== 'sslmode';
  });
  return parameters.length ? `${base}?${parameters.join('&')}` : base;
}

const pool = new Pool({
  connectionString: connectionStringWithExplicitCa(process.env.DATABASE_URL),
  ssl: { ca, rejectUnauthorized: true },
  max: 1,
  application_name: 'numcrunch-migrations',
});

try {
  const sql = await readFile(new URL('../migrations/001_core.sql', import.meta.url), 'utf8');
  await pool.query(sql);
  console.log('NumCrunch schema migration 001 applied.');
} finally {
  await pool.end();
}
