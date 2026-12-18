import { NextResponse } from 'next/server';
import { getOwnerPool } from '@/lib/db/pool';

/**
 * Public unauthenticated directory for Student Portal institution selector.
 * Returns only non-sensitive active institution display metadata.
 */
export async function GET() {
  try {
    const pool = getOwnerPool();
    const res = await pool.query(
      `SELECT i.id, i.slug, i.name, i.institution_type, i.city,
              COALESCE(s.primary_color, '#1e40af') AS primary_color
       FROM institutions i
       LEFT JOIN institution_settings s ON s.institution_id = i.id
       LEFT JOIN LATERAL (
         SELECT status FROM institution_subscriptions sub
         WHERE sub.institution_id = i.id
         ORDER BY sub.current_period_end DESC
         LIMIT 1
       ) sub ON TRUE
       WHERE i.is_active = TRUE
         AND COALESCE(sub.status, 'ACTIVE') <> 'EXPIRED'
       ORDER BY i.name ASC`
    );

    return NextResponse.json({
      institutions: res.rows.map((r) => ({
        id: String(r.id),
        slug: String(r.slug),
        name: String(r.name),
        type: String(r.institution_type),
        city: String(r.city || ''),
        primaryColor: String(r.primary_color),
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to fetch institutions.' },
      { status: 500 }
    );
  }
}
