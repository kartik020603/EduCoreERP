import { NextRequest, NextResponse } from 'next/server';
import { getOwnerPool } from '@/lib/db/pool';
import { getAuth } from '@/lib/auth';

interface StudentLookupRow {
  user_id: string;
  email: string;
  username: string | null;
  institution_name: string;
  institution_active: boolean;
  subscription_status: string | null;
}

/**
 * Institution-scoped Student/Parent sign-in endpoint backed by Better Auth scrypt verification.
 * Requires explicit institutionId selection and verifies membership in PostgreSQL before signing in.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      institutionId?: string;
      studentUserId?: string;
      password?: string;
    };

    const institutionId = body.institutionId?.trim();
    const studentUserId = body.studentUserId?.trim();
    const password = body.password || '';

    if (!institutionId || !studentUserId || !password) {
      return NextResponse.json(
        { error: 'Institution, Student User ID, and Password are required.' },
        { status: 400 }
      );
    }

    const ownerPool = getOwnerPool();
    const lookup = await ownerPool.query<StudentLookupRow>(
      `SELECT
         u."id" AS user_id,
         u."email" AS email,
         u."username" AS username,
         i.name AS institution_name,
         i.is_active AS institution_active,
         sub.status AS subscription_status
       FROM institution_memberships m
       JOIN institutions i ON i.id = m.institution_id
       JOIN "user" u ON u."id" = m.user_id
       JOIN user_profiles up ON up.user_id = u."id"
       LEFT JOIN LATERAL (
         SELECT status FROM institution_subscriptions s
         WHERE s.institution_id = i.id
         ORDER BY s.current_period_end DESC
         LIMIT 1
       ) sub ON TRUE
       WHERE m.institution_id = $1
         AND m.role_code = 'STUDENT'
         AND m.is_active = TRUE
         AND up.is_active = TRUE
         AND LOWER(m.portal_login_id) = LOWER($2)
       LIMIT 1`,
      [institutionId, studentUserId]
    );

    const record = lookup.rows[0];
    if (!record) {
      return NextResponse.json(
        { error: 'Invalid Student User ID or Password for the selected institution.' },
        { status: 401 }
      );
    }

    if (!record.institution_active || record.subscription_status === 'EXPIRED') {
      return NextResponse.json(
        { error: `${record.institution_name} student portal is currently unavailable.` },
        { status: 403 }
      );
    }

    // Verify password hash and mint HTTP-only session cookie via Better Auth
    const authRes = await getAuth().api.signInEmail({
      body: {
        email: record.email,
        password,
      },
      headers: req.headers,
      asResponse: true,
    });

    if (!authRes.ok) {
      return NextResponse.json(
        { error: `Invalid Student User ID or Password for ${record.institution_name}.` },
        { status: 401 }
      );
    }

    return authRes;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Student authentication error.' },
      { status: 500 }
    );
  }
}
