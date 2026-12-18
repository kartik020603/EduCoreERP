import { getAppPool, getOwnerPool, isUsingDedicatedRestrictedRole, DbClient } from '@/lib/db/pool';
import { getAuth } from '@/lib/auth';

export interface VerifiedMembership {
  membershipId: string;
  institutionId: string;
  institutionSlug: string;
  institutionName: string;
  academicSession: string;
  roleCode: string;
  portalLoginId: string | null;
  studentId: string | null;
  permissions: string[];
}

export interface VerifiedTenantContext {
  userId: string;
  email: string;
  username: string | null;
  loginId: string | null;
  fullName: string;
  isSuperAdmin: boolean;
  institutionId: string | null;
  institutionSlug: string | null;
  institutionName: string | null;
  roleCode: string;
  permissions: string[];
  memberships: VerifiedMembership[];
  studentId: string | null;
}

export type TenantResolutionResult =
  | { ok: true; context: VerifiedTenantContext }
  | { ok: false; status: 401 | 403 | 404; error: string };

interface ProfileRow {
  user_id: string;
  login_id: string | null;
  full_name: string;
  default_institution_id: string | null;
  is_super_admin: boolean;
  is_active: boolean;
}

interface MembershipRow {
  membership_id: string;
  institution_id: string;
  institution_slug: string;
  institution_name: string;
  academic_session: string;
  institution_active: boolean;
  subscription_status: string | null;
  role_code: string;
  portal_login_id: string | null;
  student_id: string | null;
  permissions: string[] | null;
}

/**
 * Resolves and verifies user identity + institution membership strictly on the server.
 * Never trusts client-supplied institution_id without verifying active membership in PostgreSQL.
 */
export async function resolveVerifiedTenantContext(params: {
  headers: Headers;
  requestedInstitutionId?: string | null;
  requiredPermission?: string;
}): Promise<TenantResolutionResult> {
  const sessionResult = await getAuth().api.getSession({
    headers: params.headers,
  });

  if (!sessionResult?.user) {
    return { ok: false, status: 401, error: 'Unauthorized: Valid session required.' };
  }

  const ownerPool = getOwnerPool();
  const userId = sessionResult.user.id;

  const profileRes = await ownerPool.query<ProfileRow>(
    `SELECT user_id, login_id, full_name, default_institution_id, is_super_admin, is_active
     FROM user_profiles
     WHERE user_id = $1`,
    [userId]
  );

  const profile = profileRes.rows[0];
  if (!profile || !profile.is_active) {
    return { ok: false, status: 403, error: 'Forbidden: User profile is inactive or missing.' };
  }

  const membershipRes = await ownerPool.query<MembershipRow>(
    `SELECT
       m.id AS membership_id,
       m.institution_id,
       i.slug AS institution_slug,
       i.name AS institution_name,
       i.academic_session,
       i.is_active AS institution_active,
       sub.status AS subscription_status,
       m.role_code,
       m.portal_login_id,
       m.student_id,
       COALESCE(
         ARRAY_AGG(p.code) FILTER (WHERE p.code IS NOT NULL),
         ARRAY[]::VARCHAR[]
       ) AS permissions
     FROM institution_memberships m
     JOIN institutions i ON i.id = m.institution_id
     LEFT JOIN LATERAL (
       SELECT status FROM institution_subscriptions s
       WHERE s.institution_id = i.id
       ORDER BY s.current_period_end DESC
       LIMIT 1
     ) sub ON TRUE
     LEFT JOIN role_permissions rp ON rp.role_id = m.role_id
     LEFT JOIN permissions p ON p.id = rp.permission_id
     WHERE m.user_id = $1
       AND m.is_active = TRUE
     GROUP BY m.id, i.id, sub.status`,
    [userId]
  );

  const activeMemberships: VerifiedMembership[] = membershipRes.rows
    .filter(r => r.institution_active && r.subscription_status !== 'EXPIRED')
    .map(r => ({
      membershipId: r.membership_id,
      institutionId: r.institution_id,
      institutionSlug: r.institution_slug,
      institutionName: r.institution_name,
      academicSession: r.academic_session,
      roleCode: r.role_code,
      portalLoginId: r.portal_login_id,
      studentId: r.student_id,
      permissions: r.permissions || [],
    }));

  const requestedId = params.requestedInstitutionId?.trim() || null;

  // Platform Owner (Super Admin) resolution
  if (profile.is_super_admin) {
    let targetInst: { id: string; slug: string; name: string } | null = null;
    if (requestedId) {
      const instCheck = await ownerPool.query<{ id: string; slug: string; name: string }>(
        `SELECT id, slug, name FROM institutions WHERE id = $1`,
        [requestedId]
      );
      if (instCheck.rows.length === 0) {
        return { ok: false, status: 404, error: 'Requested institution not found.' };
      }
      targetInst = instCheck.rows[0];
    }

    return {
      ok: true,
      context: {
        userId,
        email: sessionResult.user.email,
        username: (sessionResult.user as { username?: string | null }).username || null,
        loginId: profile.login_id,
        fullName: profile.full_name,
        isSuperAdmin: true,
        institutionId: targetInst?.id || null,
        institutionSlug: targetInst?.slug || null,
        institutionName: targetInst?.name || null,
        roleCode: 'SUPER_ADMIN',
        permissions: ['*'],
        memberships: activeMemberships,
        studentId: null,
      },
    };
  }

  // Non-Super Admin: must have at least one active membership
  if (activeMemberships.length === 0) {
    return {
      ok: false,
      status: 403,
      error: 'Forbidden: No active institution membership or subscription expired.',
    };
  }

  let selectedMembership: VerifiedMembership | undefined;

  if (requestedId) {
    selectedMembership = activeMemberships.find(m => m.institutionId === requestedId);
    if (!selectedMembership) {
      // Audit attempted cross-tenant tampering on user's verified institution
      const primaryInst = activeMemberships[0].institutionId;
      await ownerPool.query(
        `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
         VALUES ($1, $2, 'CROSS_TENANT_ACCESS_BLOCKED', 'institution', $3, $4::jsonb)`,
        [
          primaryInst,
          userId,
          requestedId,
          JSON.stringify({ attemptedInstitutionId: requestedId, verifiedInstitutionId: primaryInst }),
        ]
      );
      return {
        ok: false,
        status: 403,
        error: 'Forbidden: Requested institution is outside your verified membership.',
      };
    }
  } else {
    selectedMembership =
      activeMemberships.find(m => m.institutionId === profile.default_institution_id) ||
      activeMemberships[0];
  }

  if (
    params.requiredPermission &&
    !selectedMembership.permissions.includes(params.requiredPermission)
  ) {
    return {
      ok: false,
      status: 403,
      error: `Forbidden: Missing required permission "${params.requiredPermission}".`,
    };
  }

  return {
    ok: true,
    context: {
      userId,
      email: sessionResult.user.email,
      username: (sessionResult.user as { username?: string | null }).username || null,
      loginId: profile.login_id,
      fullName: profile.full_name,
      isSuperAdmin: false,
      institutionId: selectedMembership.institutionId,
      institutionSlug: selectedMembership.institutionSlug,
      institutionName: selectedMembership.institutionName,
      roleCode: selectedMembership.roleCode,
      permissions: selectedMembership.permissions,
      memberships: activeMemberships,
      studentId: selectedMembership.studentId,
    },
  };
}

/**
 * Executes database work inside an explicit transaction using the restricted `educore_app` role
 * with transaction-local PostgreSQL RLS context variables (`set_config(..., true)`).
 * Safe with pooled connections (`-pooler`) because SET LOCAL resets cleanly at COMMIT/ROLLBACK.
 */
export async function withTenantTransaction<T>(
  ctx: Pick<VerifiedTenantContext, 'institutionId' | 'userId' | 'isSuperAdmin'>,
  callback: (client: DbClient) => Promise<T>
): Promise<T> {
  const pool = getAppPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Enforce non-bypassable role if running via fallback pool URL
    if (!isUsingDedicatedRestrictedRole()) {
      await client.query('SET LOCAL ROLE educore_app');
    }

    await client.query(
      `SELECT
         set_config('app.current_institution_id', $1, TRUE),
         set_config('app.current_user_id', $2, TRUE),
         set_config('app.is_super_admin', $3, TRUE)`,
      [
        ctx.institutionId || '',
        ctx.userId || '',
        ctx.isSuperAdmin ? 'true' : 'false',
      ]
    );

    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
