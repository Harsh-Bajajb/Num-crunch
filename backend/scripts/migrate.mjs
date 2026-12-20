import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { readFileSync } from 'node:fs';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required. Copy .env.example to .env and configure the values in .env.');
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
  const migrationsUrl = new URL('../migrations/', import.meta.url);
  const files = (await readdir(migrationsUrl))
    .filter((file) => /^\d+_[a-z0-9_-]+\.sql$/i.test(file))
    .sort();

  for (const file of files) {
    const version = Number.parseInt(file, 10);
    const sql = await readFile(new URL(file, migrationsUrl), 'utf8');
    const schemaTable = await pool.query("SELECT to_regclass('public.schema_migrations') AS table_name");
    const hasMigrationTable = schemaTable.rows[0]?.table_name != null;
    if (hasMigrationTable) {
      const applied = await pool.query('SELECT 1 FROM schema_migrations WHERE version = $1', [version]);
      if (applied.rowCount) {
        console.log(`NumCrunch schema migration ${version} already applied.`);
        continue;
      }
    }

    if (version === 1) {
      await pool.query(sql);
    } else {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const applied = await client.query('SELECT 1 FROM schema_migrations WHERE version = $1', [version]);
        if (!applied.rowCount) await client.query(sql);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    }
    console.log(`NumCrunch schema migration ${version} applied.`);
  }
} finally {
  await pool.end();
}
