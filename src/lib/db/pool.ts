import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

declare global {
  // eslint-disable-next-line no-var
  var __educoreOwnerPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __educoreAppPool: Pool | undefined;
}

export function normalizePostgresUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.searchParams.get('sslmode') === 'require' &&
      !parsed.searchParams.get('uselibpqcompat')
    ) {
      parsed.searchParams.set('sslmode', 'verify-full');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Owner pool strictly reserved for Better Auth core session/account tables and platform migrations.
 * Tenant-scoped business queries MUST use getAppPool() + withTenantTransaction().
 */
export function getOwnerPool(): Pool {
  if (!globalThis.__educoreOwnerPool) {
    const raw = process.env.DATABASE_URL;
    if (!raw) {
      throw new Error('DATABASE_URL environment variable is not configured.');
    }
    globalThis.__educoreOwnerPool = new Pool({
      connectionString: normalizePostgresUrl(raw),
      max: 5,
      idleTimeoutMillis: 15000,
    });
  }
  return globalThis.__educoreOwnerPool;
}

/**
 * Restricted application role pool (`educore_app` with NOBYPASSRLS, NOSUPERUSER).
 * Enforces PostgreSQL Row Level Security on every tenant-scoped query.
 */
export function getAppPool(): Pool {
  if (!globalThis.__educoreAppPool) {
    const raw = process.env.DATABASE_APP_URL || process.env.DATABASE_URL;
    if (!raw) {
      throw new Error('DATABASE_APP_URL / DATABASE_URL environment variable is not configured.');
    }
    globalThis.__educoreAppPool = new Pool({
      connectionString: normalizePostgresUrl(raw),
      max: 5,
      idleTimeoutMillis: 15000,
    });
  }
  return globalThis.__educoreAppPool;
}

export function isUsingDedicatedRestrictedRole(): boolean {
  return Boolean(process.env.DATABASE_APP_URL);
}

export async function queryOwner<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return getOwnerPool().query<T>(text, params);
}

export type DbClient = PoolClient;
