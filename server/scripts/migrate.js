// Usage: npm run db:migrate
// Optionally creates the database (if DB_ADMIN_USER is set), applies db/schema.sql,
// then applies any numbered files in db/migrations/ that have not run yet.
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.resolve(here, '../db');
const env = process.env;
const database = env.DB_NAME || 'nestora';

function connect(withDb, admin) {
  return mysql.createConnection({
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: admin ? env.DB_ADMIN_USER : env.DB_USER,
    password: (admin ? env.DB_ADMIN_PASSWORD : env.DB_PASSWORD) || '',
    database: withDb ? database : undefined,
    multipleStatements: true,
    charset: 'utf8mb4',
  });
}

try {
  if (env.DB_ADMIN_USER) {
    const root = await connect(false, true);
    await root.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    console.log(`✓ database "${database}" ready (via admin account)`);
    await root.end();
  }
  const conn = await connect(true, false);
  await conn.query(fs.readFileSync(path.join(dbDir, 'schema.sql'), 'utf8'));
  console.log('✓ baseline schema applied');

  const migDir = path.join(dbDir, 'migrations');
  const files = fs.readdirSync(migDir).filter((f) => /^\d+_.*\.sql$/.test(f)).sort();
  const [done] = await conn.query('SELECT name FROM schema_migrations');
  const applied = new Set(done.map((r) => r.name));
  for (const f of files) {
    if (applied.has(f)) continue;
    await conn.query(fs.readFileSync(path.join(migDir, f), 'utf8'));
    await conn.query('INSERT INTO schema_migrations (name) VALUES (?)', [f]);
    console.log(`✓ migration ${f}`);
  }
  console.log('Migrations complete.');
  await conn.end();
} catch (err) {
  console.error('\n✗ Migration failed:', err.code || '', err.message);
  if (err.code === 'ECONNREFUSED') console.error('  MySQL is not running, or DB_HOST/DB_PORT are wrong.');
  if (err.code === 'ER_ACCESS_DENIED_ERROR') console.error('  Check DB_USER / DB_PASSWORD in server/.env');
  if (err.code === 'ER_BAD_DB_ERROR') console.error(`  Database "${database}" does not exist. Create it (see README) or set DB_ADMIN_USER/DB_ADMIN_PASSWORD.`);
  process.exit(1);
}
