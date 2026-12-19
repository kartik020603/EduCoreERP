import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Pool } from 'pg';

function normalizePgUrl(rawUrl) {
  if (!rawUrl) return rawUrl;
  try {
    const u = new URL(rawUrl);
    if (u.searchParams.get('sslmode') === 'require' && !u.searchParams.get('uselibpqcompat')) {
      u.searchParams.set('sslmode', 'verify-full');
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const map = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    map[k] = v;
  }
  return map;
}

function upsertEnvKeys(filePath, additions) {
  let content = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
  const lines = content ? content.split(/\r?\n/) : [];
  for (const [key, val] of Object.entries(additions)) {
    const idx = lines.findIndex(l => l.startsWith(`${key}=`));
    const formatted = `${key}=${JSON.stringify(val)}`;
    if (idx >= 0) {
      lines[idx] = formatted;
    } else {
      lines.push(formatted);
    }
  }
  fs.writeFileSync(filePath, lines.filter((l, i) => !(i === lines.length - 1 && l === '')).join('\n') + '\n', 'utf8');
}

async function main() {
  const rootDir = process.cwd();
  const envPath = path.join(rootDir, '.env.local');
  const fileEnv = loadEnvFile(envPath);

  const unpooledUrl = normalizePgUrl(process.env.DATABASE_URL_UNPOOLED || fileEnv.DATABASE_URL_UNPOOLED);
  const pooledUrl = normalizePgUrl(process.env.DATABASE_URL || fileEnv.DATABASE_URL || unpooledUrl);

  if (!unpooledUrl) {
    throw new Error('Missing DATABASE_URL_UNPOOLED in environment or .env.local');
  }

  const ownerPool = new Pool({ connectionString: unpooledUrl, max: 3 });

  try {
    const migrationsDir = path.join(rootDir, 'migrations');
    const files = fs
      .readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql'))
      .sort();

    // Ensure migration tracking table exists before querying
    await ownerPool.query(`
      CREATE TABLE IF NOT EXISTS _schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const appliedRes = await ownerPool.query('SELECT filename FROM _schema_migrations');
    const appliedSet = new Set(appliedRes.rows.map(r => r.filename));

    for (const file of files) {
      if (appliedSet.has(file)) {
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      console.log(`Applying migration: ${file}...`);
      const client = await ownerPool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO _schema_migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING', [file]);
        await client.query('COMMIT');
        console.log(`Applied migration: ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    // Ensure restricted educore_app role has a local credential & Better Auth secret exists
    const appPassword =
      process.env.EDUCORE_APP_DB_PASSWORD ||
      fileEnv.EDUCORE_APP_DB_PASSWORD ||
      crypto.randomBytes(24).toString('base64url');

    const betterAuthSecret =
      process.env.BETTER_AUTH_SECRET ||
      fileEnv.BETTER_AUTH_SECRET ||
      crypto.randomBytes(32).toString('base64url');

    const betterAuthUrl =
      process.env.BETTER_AUTH_URL ||
      fileEnv.BETTER_AUTH_URL ||
      'http://localhost:3000';

    // Escape single quotes cleanly when setting Postgres role password
    const safePassLiteral = appPassword.replace(/'/g, "''");
    await ownerPool.query(`ALTER ROLE educore_app WITH LOGIN PASSWORD '${safePassLiteral}';`);

    const appUrlObj = new URL(pooledUrl);
    appUrlObj.username = 'educore_app';
    appUrlObj.password = appPassword;
    const derivedAppUrl = appUrlObj.toString();

    if (fs.existsSync(envPath) && process.env.SKIP_ENV_FILE_WRITE !== '1') {
      upsertEnvKeys(envPath, {
        EDUCORE_APP_DB_PASSWORD: appPassword,
        DATABASE_APP_URL: derivedAppUrl,
        BETTER_AUTH_SECRET: betterAuthSecret,
        BETTER_AUTH_URL: betterAuthUrl,
      });
    }

    // Test direct restricted role login cleanly
    const appTestPool = new Pool({ connectionString: derivedAppUrl, max: 1 });
    try {
      const roleCheck = await appTestPool.query(
        `SELECT current_user AS role_name, rolbypassrls, rolsuper
         FROM pg_roles WHERE rolname = current_user;`
      );
      console.log('Restricted role check:', JSON.stringify(roleCheck.rows[0]));
    } finally {
      await appTestPool.end();
    }

    console.log('All migrations and restricted DB role checks complete.');
  } finally {
    await ownerPool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
