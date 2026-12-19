import { NextResponse } from 'next/server';
import { getAppPool } from '@/lib/db/pool';

export async function GET() {
  try {
    const pool = getAppPool();
    const res = await pool.query<{
      ok: number;
      current_role: string;
      db_name: string;
    }>(`SELECT 1 AS ok, current_user AS current_role, current_database() AS db_name`);

    return NextResponse.json({
      status: 'healthy',
      database: res.rows[0]?.db_name,
      role: res.rows[0]?.current_role,
      neonBranch: process.env.NEON_BRANCH || 'unknown',
      authSecretConfigured: Boolean(process.env.BETTER_AUTH_SECRET),
      restrictedAppPoolConfigured: Boolean(process.env.DATABASE_APP_URL),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: 'unhealthy',
        error: err instanceof Error ? err.message : 'Database connection error',
      },
      { status: 500 }
    );
  }
}
